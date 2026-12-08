// TRAIL phone pass (plan PR 7): an autopilot ride down each line with the trail off and on, headless Chromium as a phone (844 x 390), the CPU slowed 4x (CDP), every frame run by the
// tool (?drive=1, 60 frames of game time a second). Every 6th frame is timed (the whole of __tick: the game, the camera, three.js's side of the draw; the software GPU is not a phone's GPU
// and not counted as one) and counted (draw calls and triangles, which include the shadow pass). Same rider path with the trail on and off, so sample i is the same place in both:
// the extra draw calls and triangles are the differences at each sample.
//   node tools/trail/perf.mjs <out.json> [--lines peak,maple,petrov] [--port 5199] [--every 6] [--frames 9000]
// Fails (exit 1) when a trail frame is over 50 ms at 4x, the trail adds over 4 draw calls or over 12,000 triangles at any sample, or p95 is over 1.5x the trail-off p95 + 4 ms.
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../x.mjs', import.meta.url)); const { chromium } = require('playwright');
const args = process.argv.slice(2), arg = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const outFile = args[0] && !args[0].startsWith('--') ? args[0] : 'trail-perf.json', lines = arg('--lines', 'peak,maple,petrov').split(','), port = arg('--port', '5199'), every = +arg('--every', 6), maxFrames = +arg('--frames', 9000);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const pct = (a, q) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : 0; };
async function ride(line, trail) {
  const p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  const cdp = await p.context().newCDPSession(p);
  await p.goto(`http://127.0.0.1:${port}/?map=threelines&drive=1&line=${line}&tier=medium&hints=1&tileworker=1${trail ? '' : '&trail=0'}`, { timeout: 120000 });
  await p.waitForFunction(() => window.__shotReady && window.__game && window.__tick, null, { timeout: 300000, polling: 500 });
  await p.evaluate(() => window.__tick(3, { render: true }));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const S = [];
  for (let f = 0; f < maxFrames; f += every * 10) {
    const part = await p.evaluate(async ({ every }) => {
      const o = [];
      for (let i = 0; i < 10; i++) {
        window.__tick(every - 1, { render: false });
        const t0 = performance.now(); const j = window.__tick(1, { render: true }); const ms = performance.now() - t0, r = window.__game.rider;
        o.push({ ms, calls: j.calls, tris: j.triangles, x: r.x, z: r.z, mode: r.mode, t: r.time });
        await new Promise((res) => setTimeout(res, 0));
      }
      return o;
    }, { every });
    S.push(...part);
    const last = part[part.length - 1];
    if (last.t > 1 && (last.mode === 'STOP' || last.mode === 'DONE')) break;
  }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }); await p.close();
  return { S, errs };
}
const res = {}; let fail = false;
for (const line of lines) {
  const off = await ride(line, false), on = await ride(line, true), n = Math.min(off.S.length, on.S.length);
  const dc = [], tr = []; for (let i = 0; i < n; i++) { dc.push(on.S[i].calls - off.S[i].calls); tr.push(on.S[i].tris - off.S[i].tris); }
  const ms = (r) => ({ p50: +pct(r.S.map((s) => s.ms), 0.5).toFixed(1), p95: +pct(r.S.map((s) => s.ms), 0.95).toFixed(1), max: +Math.max(...r.S.map((s) => s.ms)).toFixed(1) });
  const R = { samples: n, offMs: ms(off), onMs: ms(on), extraDrawCallsMax: Math.max(...dc), extraDrawCallsMedian: pct(dc, 0.5), extraTrisMax: Math.max(...tr), extraTrisMedian: pct(tr, 0.5), endOff: [off.S.at(-1).x | 0, off.S.at(-1).z | 0], endOn: [on.S.at(-1).x | 0, on.S.at(-1).z | 0], errors: [...off.errs, ...on.errs].slice(0, 3) };
  R.pass = R.onMs.max <= 50 && R.extraDrawCallsMax <= 4 && R.extraTrisMax <= 12000 && R.onMs.p95 <= R.offMs.p95 * 1.5 + 4 && !R.errors.length;
  if (!R.pass) fail = true; res[line] = R; console.log(line, JSON.stringify(R));
}
fs.writeFileSync(outFile, JSON.stringify(res, null, 1)); await b.close(); process.exitCode = fail ? 1 : 0;
