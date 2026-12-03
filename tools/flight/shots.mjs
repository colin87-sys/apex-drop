// Flight stills (plans/flight-paths): stage the rider and a free camera in the flight biome and
// capture at phone sizes on the legacy renderer.
//   node tools/flight/shots.mjs [--out dir] [--ids lookdown,midface] [--extra "a=1"] [--hud 0|1]
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { arg, launch, startServer } from '../visual/lib/harness.mjs';
import { MountainTerrain } from '../../src/sim/terrain.js';
import { flightFor } from '../../src/sim/flight.js';

const SEED = 229;
const t = new MountainTerrain(SEED, { flight: true });
const b0 = t.layout.biomeStart(0, 2);
const F = flightFor(0);
const lineAt = (x) => t.riftLine(b0 + x)?.h ?? 0;
const deg = Math.PI / 180;
// camera: [right, up, back] from the rider; look: pitch down in degrees, distance
const SHOTS = {
  runin: { x: F.lip - 60, h: 0, mode: 'ground', vehicle: 'board', cam: [0, 2.6, 7], pitch: 8 },
  lookdown: { x: F.lip + 30, cam: [0, 4.5, 3.2], pitch: 57, vehicle: 'board', mode: 'air' },
  lookdown70: { x: F.lip + 30, cam: [0, 4.5, 3.2], pitch: 72, vehicle: 'board', mode: 'air' },
  profile: { x: F.lip + 300, prof: true, vehicle: 'wing' },
  middive: { x: F.lip + 110, cam: [0, 2.2, 6.5], pitch: 70, vehicle: 'wing' },
  midface: { x: F.sJoin + 150, cam: [0, 2.4, 6.8], pitch: 58, vehicle: 'wing' },
  lowline: { x: F.sJoin + 200, cam: [0, 2.4, 6.8], pitch: 58, vehicle: 'wing', off: -4.5 },
  pullout: { x: (F.sPull + F.sSlip) / 2, cam: [0, 2.2, 6.8], pitch: 30, vehicle: 'wing' },
  slipstart: { x: F.sSlip + 40, cam: [0, 2.0, 7.2], pitch: 12, vehicle: 'wing' },
  slipend: { x: F.sThread - 60, cam: [0, 2.0, 7.2], pitch: 12, vehicle: 'wing' },
  out: { x: F.sOut + 60, cam: [0, 2.0, 7.0], pitch: 10, vehicle: 'wing' },
  side: { x: F.lip + 150, side: true, vehicle: 'wing' },
  // (lap 0's half rings: the floor ring on the skim and the slot ring, from 70 and 35 m out)
  archskim: { x: 789 - 70, cam: [0, 2.2, 6.8], pitch: 14, vehicle: 'wing', off: -3.5 },
  archskimnear: { x: 789 - 35, cam: [0, 2.2, 6.8], pitch: 14, vehicle: 'wing', off: -3.5 },
  archslot: { x: 1534 - 60, cam: [0, 2.2, 6.8], pitch: 14, vehicle: 'wing', off: -3.5 },
};

const ids = String(arg('ids', Object.keys(SHOTS).join(','))).split(',');
const out = path.resolve(arg('out', '/tmp/flight-shots'));
const extra = arg('extra', '');
const hud = arg('hud', '0');
mkdirSync(out, { recursive: true });
const { server, url } = await startServer();
const browser = await launch();
const errors = [];
const meta = {};
try {
  for (const vp of [{ width: 844, height: 390 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text().slice(0, 300)}`); });
    await page.goto(`${url}?gfx=legacy&tier=high&shot=1&hud=${hud}&flight=1&bots=2${extra ? `&${extra}` : ''}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__apexDrop && window.__apexDrop.shot, null, { timeout: 120000 });
    await page.waitForTimeout(1200);
    if (arg('far', '')) await page.evaluate((f) => { window.__apexDrop.camera.far = f; }, Number(arg('far', 0)));
    for (const id of ids) {
      const S = SHOTS[id];
      const s = b0 + S.x;
      const lineN = lineAt(S.x);
      const h = S.h ?? lineN + (S.off || 0) * Math.hypot(1, t.baseYSlope(s));
      let camera;
      if (S.prof) camera = { mode: 'free', positionRel: [-900, -150, -100], lookAtRel: [0, -250, -150], fov: 60 };
      else if (S.side) camera = { mode: 'free', positionRel: [-260, -40, -40], lookAtRel: [0, -60, -60], fov: 60 };
      else {
        const p = S.pitch * deg;
        camera = { mode: 'free', positionRel: S.cam, lookAtRel: [0, S.cam[1] - Math.sin(p) * 20, S.cam[2] * -1 + 0 - Math.cos(p) * 20 + S.cam[2] * 2 - S.cam[2]], fov: 68 };
        // look from the camera, pitched down S.pitch: target = cam + (0, -sin p, ahead cos p) * 20
        camera.lookAtRel = [S.cam[0], S.cam[1] - Math.sin(p) * 20, -(Math.cos(p) * 20 - S.cam[2])];
      }
      const r = await page.evaluate(async ([id, ov]) => window.__apexDrop.shot(id, ov), ['G-chasm-c', { seed: SEED, s, rider: { s, u: 0, h, mode: S.mode || 'air', speed: 60, pitch: 0 }, vehicle: S.vehicle, riders: 'none', camera }]);
      const file = path.join(out, `${id}-${vp.width > vp.height ? 'land' : 'port'}.png`);
      await page.screenshot({ path: file });
      meta[`${id}-${vp.width}`] = r;
      console.log(file);
    }
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
writeFileSync(path.join(out, 'meta.json'), JSON.stringify({ meta, errors }, null, 2));
if (errors.length) console.log(errors.slice(0, 10).join('\n'));
