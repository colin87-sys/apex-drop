// PEAK PARK AAA deep snow in motion (Fable round 5): frame sequences of the autopilot ride through powder, in headless Chromium (SwiftShader).
//   node tools/peakpark/motion.mjs --out <dir> [--port 5422] [--tier medium] [--q "aaa=-spray"] [--only straight,carve,landing,exit] [--frames 30] [--nospray]
// Pass 1 rides the Peak line without drawing (a virtual clock, seeded Math.random: the ride repeats exactly) and logs every 60 Hz frame: the rider's
// mode, speed, steer, the powder weight under it, the drawn sink and pitch (game.deep, riderFrame.js) and the chase camera. From the log it picks four
// one-second windows: powder straight, a powder carve, the hardest powder landing, and leaving powder onto groomed snow.
// Pass 2 rides again and draws every second frame of each window (30 fps): <name>/f00.png .. f29.png, <name>.gif, <name>-strip.png (the board's
// surroundings, every third frame), and motion.json: per window the per-frame log and the worst frame-to-frame steps (sink, pitch, the board's
// height on screen against the camera) so a pop shows as a number as well as in the frames.
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => (process.argv.includes(`--${k}`) ? process.argv[process.argv.indexOf(`--${k}`) + 1] : d);
const root = path.resolve(path.join(here, '../..')), out = path.resolve(arg('out', 'motion'));
const port = Number(arg('port', 5422)), tier = arg('tier', 'medium'), extra = arg('q', ''), only = arg('only', 'straight,carve,landing,exit').split(','), NF = Number(arg('frames', 30));
process.env.JJ_MAP = 'peakpark';
const { startServer, launch, SEED, VCLOCK, blobShim } = await import(path.join(here, 'lib.mjs'));
fs.mkdirSync(out, { recursive: true });
const server = await startServer(root, port);
const browser = await launch();
const url = `http://127.0.0.1:${port}/?map=peakpark&hud=0&adapt=0&drive=1&tricks=0&tier=${tier}&line=peak&t=0.01${extra ? '&' + extra : ''}`;

async function open() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await blobShim(ctx);
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/vibrate|AudioContext/i.test(m.text())) errors.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => errors.push('PAGEERR ' + e.message));
  await page.addInitScript(SEED);
  await page.addInitScript(VCLOCK);
  await page.goto(url);
  await page.waitForFunction(() => window.__shotReady && window.__tick, null, { timeout: 300000, polling: 250 });
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.evaluate(async () => {
    const { powderAt } = await import('/src/render/peak/powder.js');
    const { snowAt } = await import('/src/park/terrain.js');
    // n frames, the last drawn when `draw`; one record per frame
    window.__motion = (n, draw) => {
      const rows = [];
      for (let i = 0; i < n; i++) {
        window.__tick(1, { render: draw && i === n - 1 });
        const g = window.__game, r = g.rider, p = powderAt(r.x, r.z), D = g.deep || {}, c = window.__camera.position;
        rows.push({ t: +r.time.toFixed(4), mode: r.mode, v: +r.speedNow.toFixed(2), steer: +(r.steer ?? 0).toFixed(3), lean: +(r.lean ?? 0).toFixed(3), d: +p.powder.toFixed(3),
          sink: +(D.sink ?? 0).toFixed(4), raw: +(D.raw ?? 0).toFixed(4), pitch: +((D.pitch ?? 0) * 57.2958).toFixed(3), trench: +(D.trench ?? 0).toFixed(3),
          y: +r.y.toFixed(3), snow: +snowAt(r.x, r.z).toFixed(3), cam: [+c.x.toFixed(3), +c.y.toFixed(3), +c.z.toFixed(3)], x: +r.x.toFixed(2), z: +r.z.toFixed(2) });
      }
      return rows;
    };
    // the board on screen (CSS px): the rider's snow point projected
    window.__boardPx = () => { const g = window.__game, r = g.rider, cam = window.__camera, v = new cam.position.constructor(r.x, r.y - (g.deep?.sink || 0), -r.z).project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
  });
  // --nospray: the spray pool not drawn (the board's edge and the trench on their own)
  if (process.argv.includes('--nospray')) await page.evaluate(() => { const m = window.__scene.getObjectByName('fx:spray'); if (m) m.onBeforeRender = () => {}, m.material.visible = false; });
  await page.addStyleTag({ content: 'body > *:not(#game) { display: none !important; }' });
  return { ctx, page, errors };
}

// ---- pass 1: the log ----
const A = await open();
const log = [];
for (let k = 0; k < 16; k++) log.push(...await A.page.evaluate(() => window.__motion(100, false))); // 26.7 s
await A.ctx.close();
const win = {}; // name -> first frame index
const run = (i, n, fn) => i >= n && log.slice(i - n, i).every(fn);
let bestLand = null;
for (let i = 60; i < log.length - 70; i++) {
  const s = log[i];
  if (!win.carve && run(i, 30, (h) => h.mode === 'RIDE' && h.d > 0.8) && s.v > 12 && Math.abs(s.steer) > 0.25) win.carve = i - 20;
  if (!win.straight && run(i, 40, (h) => h.mode === 'RIDE' && h.d > 0.9 && Math.abs(h.steer) < 0.25) && s.v > 15) win.straight = i - 40;
  if (log[i - 1].mode === 'AIR' && s.mode === 'RIDE' && s.d > 0.9) { const air = (() => { let n = 0; while (i - 1 - n >= 0 && log[i - 1 - n].mode === 'AIR') n++; return n; })(); if (!bestLand || air > bestLand.air) bestLand = { i, air }; }
  if (!win.exit && run(i, 45, (h) => h.mode === 'RIDE' && h.d > 0.9) && log.slice(i, i + 40).some((h) => h.mode === 'RIDE' && h.d < 0.05) && log.slice(i, i + 40).every((h) => h.mode === 'RIDE')) win.exit = i - 10;
}
if (bestLand) win.landing = bestLand.i - 16;
console.log('windows (frame)', JSON.stringify(win), 'landing air frames', bestLand?.air);

// ---- pass 2: the frames ----
let B = await open();
const report = { url: url.replace(/^http:\/\/[^/]+/, ''), tier, windows: {} };
let at = 0;
for (const [name, f0] of Object.entries(win).filter(([n]) => only.includes(n)).sort((a, b) => a[1] - b[1])) {
  if (f0 < at) { await B.ctx.close(); B = await open(); at = 0; } // a window that overlaps the one before it: the ride again from the start
  if (f0 > at) await B.page.evaluate((n) => { for (let k = 0; k < n; k += 50) window.__motion(Math.min(50, n - k), false); }, f0 - at);
  at = f0;
  const dir = path.join(out, name);
  fs.mkdirSync(dir, { recursive: true });
  const rows = [], px = [];
  for (let k = 0; k < NF; k++) {
    rows.push(...await B.page.evaluate(() => window.__motion(2, true))); at += 2;
    px.push(await B.page.evaluate(() => window.__boardPx()));
    await B.page.locator('#game').screenshot({ path: path.join(dir, `f${String(k).padStart(2, '0')}.png`) });
  }
  const step = (key) => { let m = 0, w = 0; for (let i = 1; i < rows.length; i++) { const d = Math.abs(rows[i][key] - rows[i - 1][key]); if (d > m) { m = d; w = i; } } return { max: +m.toFixed(4), atFrame: w }; };
  // the camera's second difference (jitter): the largest change of its per-frame vertical step
  let camJ = 0; for (let i = 2; i < rows.length; i++) camJ = Math.max(camJ, Math.abs(rows[i].cam[1] - 2 * rows[i - 1].cam[1] + rows[i - 2].cam[1]));
  let pxJ = 0; for (let i = 2; i < px.length; i++) pxJ = Math.max(pxJ, Math.abs(px[i][1] - 2 * px[i - 1][1] + px[i - 2][1]));
  report.windows[name] = { frame0: f0, t0: rows[0].t, t1: rows[rows.length - 1].t, sinkRange: [Math.min(...rows.map((r) => r.sink)), Math.max(...rows.map((r) => r.sink))], sinkStep60: step('sink'), pitchStep60: step('pitch'),
    camJitterY: +camJ.toFixed(4), boardPxJitterY30: +pxJ.toFixed(2), boardPx: px.map((p) => [Math.round(p[0]), Math.round(p[1])]), rows };
  console.log(name, JSON.stringify({ ...report.windows[name], rows: undefined, boardPx: undefined }));
  // the GIF (30 fps) and the strip: a 300 x 300 box round the board, every third frame
  const py = `
import sys, json, os
from PIL import Image
d, name, px = sys.argv[1], sys.argv[2], json.loads(sys.argv[3])
fr = [Image.open(os.path.join(d, 'f%02d.png' % i)).convert('RGB') for i in range(len(px))]
fr[0].save(os.path.join(os.path.dirname(d), name + '.gif'), save_all=True, append_images=fr[1:], duration=33, loop=0)
idx = list(range(0, len(fr), 3)); S = 300
strip = Image.new('RGB', (len(idx) // 2 * (S + 4) if len(idx) % 2 == 0 else (len(idx) + 1) // 2 * (S + 4), 2 * (S + 4)), (20, 20, 24))
for k, i in enumerate(idx):
    x, y = px[i]; x0 = int(min(max(x - S / 2, 0), fr[i].width - S)); y0 = int(min(max(y - S * 0.62, 0), fr[i].height - S))
    strip.paste(fr[i].crop((x0, y0, x0 + S, y0 + S)), ((k % ((len(idx) + 1) // 2)) * (S + 4), (k // ((len(idx) + 1) // 2)) * (S + 4)))
strip.save(os.path.join(os.path.dirname(d), name + '-strip.png'))
`;
  try { execFileSync('python3', ['-I', '-c', py, dir, name, JSON.stringify(px)]); } catch (e) { console.log('strip failed', String(e).slice(0, 300)); }
}
report.errors = [...A.errors, ...B.errors].slice(0, 5);
fs.writeFileSync(path.join(out, 'motion.json'), JSON.stringify(report));
await B.ctx.close(); await browser.close(); await server.close();
if (report.errors.length) { console.log('errors', report.errors); process.exitCode = 1; }
