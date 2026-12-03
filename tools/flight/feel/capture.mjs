// The checkpoint capture (FEEL section 7): fly lap 2's flight in the real game in portrait, with
// the canyon pilot (it pops the balloon bunches and flares), and save one frame per 1/30 s of game
// time from the run-in to past touchdown. ffmpeg turns them into the 30 s clip.
//   node tools/flight/feel/capture.mjs --out dir [--lap 1] [--secs 30] [--from -150] [--boost f0,f1]
// Note: --from N starts a new flight there, so the flight camera replays its lip reveal (about
// 3.5 s looking down). Start 4 s early and skip those frames when judging cruise.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { arg, launch, startServer } from '../../visual/lib/harness.mjs';

const out = path.resolve(arg('out', '/tmp/flight-capture'));
const lap = Number(arg('lap', 1));
const secs = Number(arg('secs', 30));
const from = Number(arg('from', -150));
const fps = Number(arg('fps', 30));
// --boost 110,150: hold boost on frames 110 to 149 (the tank is topped up first)
const boostF = String(arg('boost', '')).split(',').filter(Boolean).map(Number);
mkdirSync(out, { recursive: true });
const { server, url } = await startServer();
const browser = await launch();
const meta = [];
const errors = [];
try {
  const mob = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1', hasTouch: true, isMobile: true };
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: Number(arg('dsf', 1)), ...mob });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  await page.goto(`${url}?gfx=legacy&tier=high&hud=1&flight=1&bots=2${arg('extra', '') ? '&' + arg('extra', '') : ''}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__apexDrop && window.__apexDrop.startRun, null, { timeout: 120000 });
  await page.evaluate(() => window.__apexDrop.startRun('board'));
  await page.evaluate(([lap, from, boostF]) => {
    const A = window.__apexDrop;
    const g = A.game;
    const rift = g.terrain.flightAt(g.terrain.layout.biomeStart(lap, 2) + 10);
    window.__ride = { lip: rift.s0, touch: rift.s1 };
    g.s = rift.s0 + from;
    g.u = 0; g.h = 0; g.speed = 46; g.mode = 'ground'; g.vehicle = 'board';
    g.rivals.forEach((r, i) => { r.s = g.s + 15 + (i % 8) * 9; r.u = ((i % 5) - 2) * 7; r.h = 0; });
    // the canyon pilot (tools/flight/ride.mjs): the centre 0.35 s ahead, dive under arches,
    // through each balloon bunch where it will be, a flare 0.35 s before touchdown
    const sample = A.controls.sample.bind(A.controls);
    const cor = { uc: 0, w: 0 };
    A.controls.sample = () => {
      const i = sample();
      const fl = g.fl;
      const bf = window.__capBoost, f = window.__capF || 0;
      if (bf) {
        if (f < bf[0]) g.boost = 1;
        if (f >= bf[0] && f < bf[1]) i.boost = true;
      }
      if (fl && fl.phase === 'float' && fl.prompt) i.deployPressed = true;
      if (fl && fl.phase === 'wing') {
        const x = g.s - fl.b0;
        let tu = A.flightCorridor(x + g.speed * 0.35, fl.lap, cor).uc;
        let p = null;
        for (let k = fl.pkNext; k < fl.pk.length; k++) if (!fl.got[k] && fl.pk[k].kind !== 'shard') { p = fl.pk[k]; break; }
        if (p && (p.kind === 'arch' || p.kind === 'bridge') && p.x - x < g.speed * 1.0) i.pitch = -1;
        if (p && p.kind === 'balloon' && p.x - x < g.speed * 1.6) tu = p.u + 4 * Math.sin((2 * Math.PI * (g.time + (p.x - x) / g.speed)) / 4 + (p.ph || 0));
        // the face: hold a skim
        if (x > fl.F.sJoin - 40 && x < fl.F.sPull) i.pitch = -1;
        i.steer = Math.max(-1, Math.min(1, (tu - g.u) * 0.35));
        if (fl.flarePrompt && fl.flared == null && ((fl.landS ?? fl.touchS) - g.s) / g.speed < 0.35) i.deployPressed = true;
      }
      return i;
    };
    A.snapCamera();
    A.setFixedDt(1e-6);
    window.__capBoost = boostF.length === 2 ? boostF : null;
  }, [lap, from, boostF]);
  const ride = await page.evaluate(() => window.__ride);
  for (let f = 0; f < secs * fps; f++) {
    await page.evaluate((f) => { window.__capF = f; }, f);
    await page.evaluate((dt) => new Promise((res) => { const A = window.__apexDrop; A.setFixedDt(dt); requestAnimationFrame(() => { A.setFixedDt(1e-6); requestAnimationFrame(() => res()); }); }), 1 / fps);
    const file = path.join(out, `f${String(f).padStart(4, '0')}.png`);
    await page.screenshot({ path: file });
    const st = await page.evaluate(() => {
      const A = window.__apexDrop, g = A.game, cam = A.camera;
      return { s: g.s, phase: g.fl ? g.fl.phase : null, tier: g.fl ? g.fl.tier : null, boosting: !!g.boosting, rush: g.fl ? +(g.fl.rush || 0).toFixed(3) : null, fov: +cam.fov.toFixed(2), h: +(g.h || 0).toFixed(2), real: g.fl && A.flightSec ? +(g.speed * A.flightSec(g.s - g.fl.b0, g.fl.lap)).toFixed(1) : +g.speed.toFixed(1) };
    });
    meta.push({ f, local: st.s - ride.lip, toTouch: st.s - ride.touch, phase: st.phase, tier: st.tier, boosting: st.boosting, rush: st.rush, fov: st.fov, h: st.h, real: st.real });
  }
} finally {
  await browser.close();
  await server.close();
}
writeFileSync(path.join(out, 'meta.json'), JSON.stringify({ meta, errors }, null, 1));
console.log('frames', meta.length, 'errors', errors.length, errors.slice(0, 3).join(' | '));
