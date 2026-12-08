// Carve camera check: the player takes the board on the main line and carves hard (held A / D steers), the real
// game renders through ?drive=1, and every frame records how far the view's yaw sits off the rider's travel and
// where the rider lands on screen. Frames can be saved for a before / after sheet.
//
//   node tools/carve-camera.mjs --q '&ride=feel1' --out /tmp/carve --shots 1
//   node tools/carve-camera.mjs --pattern 'R1.2,L1.2,R1.2,L1.2,R3' --from 8
// Prints the worst yaw offset (deg), the worst rider position on screen (NDC, |x| > 1 is off the side), and the
// share of frames with the rider's figure (hips) inside the middle 80% of the screen width.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const out = arg('--out', null), shots = arg('--shots', '0') === '1';
const from = +arg('--from', 6), fps = +arg('--fps', 30);
const extra = arg('--q', '');
const portrait = !process.argv.includes('--landscape');
const pattern = arg('--pattern', 'R1.0,L1.0,R1.0,L1.0,R2.5,L2.5').split(',').map((s) => ({ k: s[0], t: +s.slice(1) }));
const patch = arg('--patch', ''); // JSON merged into CAMERA in the page, e.g. '{"RAIL_APPROACH":null}'
const port = 5190 + Math.floor(Math.random() * 9);
const size = portrait ? { width: 390, height: 844 } : { width: 844, height: 390 };

const server = await createServer({ configFile: path.join(root, 'vite.config.js'), root, server: { port, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
if (out) fs.mkdirSync(out, { recursive: true });
try {
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${port}/?drive=1&line=main&t=${from}&adapt=0${extra}`);
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 240000 });
  if (patch) await page.evaluate(async (p) => { const m = await import('/src/config.js'); const deep = (d, s) => { for (const k in s) { if (s[k] && typeof s[k] === 'object' && d[k] && typeof d[k] === 'object') deep(d[k], s[k]); else d[k] = s[k]; } }; deep(m.CAMERA, JSON.parse(p)); }, patch);
  // take the board: a key press hands it to the player
  await page.keyboard.down('d'); await page.evaluate(() => window.__tick(2, { dt: 1 / 60, render: false })); await page.keyboard.up('d');
  const rows = [];
  let i = 0;
  const sample = () => page.evaluate(() => {
    const g = window.__game, r = g.rider, cam = window.__camera;
    const fwd = cam.getWorldDirection(new cam.position.constructor());
    const camYaw = Math.atan2(fwd.x, -fwd.z); // park heading convention (z = -world z)
    // the travel: the rider's own motion over the last frame (park axes), the heading until it has moved
    const pv = window.__carvePrev; window.__carvePrev = { x: r.x, z: r.z };
    const mv = pv ? Math.hypot(r.x - pv.x, r.z - pv.z) : 0;
    const trav = mv > 0.05 && mv < 3 ? Math.atan2(r.x - pv.x, r.z - pv.z) : r.mode === 'AIR' ? Math.atan2(r.vx, r.vz) : r.heading;
    let d = camYaw - trav; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    const hip = new cam.position.constructor(r.x, r.y + 0.9, -r.z).project(cam);
    // the point 25 m ahead along the travel, on screen?
    const ah = new cam.position.constructor(r.x + Math.sin(trav) * 25, r.y, -(r.z + Math.cos(trav) * 25)).project(cam);
    return { hd: r.heading * 180 / Math.PI, tr: trav * 180 / Math.PI, t: r.time, mode: r.mode, playing: g.playing, speed: r.speedNow, steer: r.steer, off: d * 180 / Math.PI, hx: hip.x, hy: hip.y, ax: ah.x, ap: !!g.chase.state.approach && g.chase.state.approach > 0.05 };
  });
  for (const seg of pattern) {
    const key = seg.k === 'R' ? 'd' : seg.k === 'L' ? 'a' : null;
    if (key) await page.keyboard.down(key);
    const n = Math.round(seg.t * fps);
    for (let j = 0; j < n; j++, i++) {
      await page.evaluate((dt) => window.__tick(1, { dt, render: false }), 1 / fps);
      const s = await sample(); s.seg = seg.k; rows.push(s);
      if (out && shots && i % 3 === 0) {
        await page.evaluate(() => window.__tick(1, { dt: 1e-4, render: true }));
        await page.screenshot({ path: path.join(out, `f${String(i).padStart(4, '0')}.png`) });
      }
    }
    if (key) await page.keyboard.up(key);
  }
  const ride = rows.filter((r) => r.playing && r.mode === 'RIDE');
  const worst = (f) => ride.reduce((m, r) => Math.max(m, Math.abs(f(r))), 0);
  const inMid = ride.filter((r) => Math.abs(r.hx) < 0.8 && r.hy > -1 && r.hy < 1).length / Math.max(1, ride.length);
  const aheadOn = ride.filter((r) => Math.abs(r.ax) < 1).length / Math.max(1, ride.length);
  const summary = { frames: rows.length, rideFrames: ride.length, worstYawOff: +worst((r) => r.off).toFixed(1), worstRiderX: +worst((r) => r.hx).toFixed(2), riderInMiddle: +inMid.toFixed(3), aheadOnScreen: +aheadOn.toFixed(3), approachFrames: ride.filter((r) => r.ap).length, maxSpeed: +Math.max(...ride.map((r) => r.speed)).toFixed(1), errors };
  console.log(JSON.stringify(summary));
  if (out) fs.writeFileSync(path.join(out, 'rows.json'), JSON.stringify(rows));
} finally {
  await browser.close();
  await server.close();
}
