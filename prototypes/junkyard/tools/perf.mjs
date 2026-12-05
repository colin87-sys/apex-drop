// Performance budget check (plan, "Performance and scope"): draw calls and triangles from each of the 12 fixed
// cameras, and from the chase camera every 0.5 s of a full lap on each autopilot line (the views a player
// actually sees), in headless Chromium as a phone (844 x 390, scale 2, touch: the phone tier). Fails when any
// view is over 120 draw calls or 250,000 triangles. Headless frame rates mean nothing (software rendering), so
// none are reported.
//
// Park v2 (PLAN-v2 section 7, "How it is measured"): the summit-to-finish ride on the `main` autopilot with the
// CPU slowed 4x (Chrome's CPU throttling), every frame run by the tool (?drive=1, 60 frames a second of game
// time). Per zone: the frame's main-thread time p50 and p95 and the longest (the JavaScript of a frame: the
// game, the tile streaming, the shadow re-render and three.js's side of the draw; the software GPU is not
// counted), draw calls and triangles, snow triangles, tiles built, the longest tile build slice and shadow
// re-renders. Fails when a frame after the title is over 50 ms, a slice over 6 ms, the snow over 110,000
// triangles, or a view over the draw-call and triangle budgets.
//
//   cd tools && node perf.mjs --out <folder>          (writes perf.json there; add --shots to save the worst view)
//   cd tools && node perf.mjs --out <folder> --ride   (the main-line ride only)
import { createRequire } from 'node:module';
import { createServer } from 'vite';
import path from 'node:path';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const BUDGET = { calls: 120, triangles: 250000, snowTriangles: 110000, frameMs: 50, sliceMs: 6 };
const rideOnly = process.argv.includes('--ride');
const { ZONES } = await import('../src/park/layout.js');
const zoneOf = (x, z) => (ZONES.find((q) => x >= q.px[0] && x < q.px[1] && z >= q.pz[0] && z < q.pz[1]) || { name: 'OUTSIDE' }).name;
const CAMS = ['start', 'd1', 'd1close', 'r1', 'sun', 'bank', 'leftLine', 'terraceB', 'bus', 'hoop', 'pit', 'overview'];
const arg = (n, d) => (process.argv.includes(`--${n}`) ? process.argv[process.argv.indexOf(`--${n}`) + 1] : d);
const out = arg('out', 'shots/perf');
const shots = process.argv.includes('--shots');
const rideLine = arg('line', null);
const until = Number(arg('until', 2289)); // --until <pz>: stop the ride there (a partial ride never passes)
fs.mkdirSync(out, { recursive: true });

// --port N (default 5195), strict: a stale server on the port fails here instead of loading the wrong page
const port = Number(arg('port', 5195));
const server = await createServer({ configFile: '../vite.config.js', root: '..', server: { port, strictPort: true, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const base = `http://127.0.0.1:${port}/`;
const tStart = Date.now();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const newPage = async () => {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e)));
  return page;
};
const report = { budget: BUDGET, fixed: [], laps: {}, worst: null, errors: [] };

// The main line from the summit, every frame driven, the CPU slowed 4x.
async function rideMain() {
  const page = await newPage();
  // --line <name>: ride a side line (park v2 step 6) instead of the main line
  await page.goto(`${base}?start=summit&t=0.01&drive=1&tier=medium${rideLine ? `&line=${rideLine}` : ''}`);
  await page.waitForFunction(() => window.__shotReady && window.__game && window.__tick, null, { timeout: 240000 });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const frames = [];
  for (let chunk = 0; chunk < 200; chunk++) {
    const part = await page.evaluate(() => {
      const outF = [];
      for (let i = 0; i < 60; i++) {
        const before = window.__jj.snow.built, sh = window.__jj.shadow.renders;
        const j = window.__tick(1, { render: true });
        outF.push([j.workMs, j.snow.sliceLast ?? 0, j.calls, j.triangles, j.snow.tris, j.snow.built - before, j.shadow.renders - sh, j.rider.x, j.rider.z, j.rider.time, j.snow.byLevel ? j.snow.byLevel.tris.join('/') : '']);
      }
      return outF;
    });
    frames.push(...part);
    const last = part[part.length - 1];
    // a progress line every 600 frames, so a slow run and a hung run do not look the same
    if (frames.length % 600 === 0) console.log(`[${((Date.now() - tStart) / 1000).toFixed(0)} s] ride: ${frames.length} frames, pz ${last[8].toFixed(0)}`);
    if (last[8] >= until) break;
  }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const jj = await page.evaluate(() => window.__jj);
  report.errors.push(...page.errors);
  await page.context().close();
  const pct = (a, q) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.ceil(q * s.length) - 1)] : 0; };
  const zones = {};
  // the first frames after the load are the title's (the plan's "after the title"): from the 4th frame on
  for (const [k, f] of frames.entries()) {
    if (k < 3) continue;
    const [ms, slice, calls, tris, snow, built, shadows, x, z] = f;
    const name = zoneOf(x, z);
    const q = zones[name] ||= { frames: 0, ms: [], slices: [], sliceMax: 0, maxCalls: 0, maxTriangles: 0, maxSnow: 0, tiles: 0, shadows: 0 };
    q.frames++; q.ms.push(ms); if (built || slice) q.slices.push(slice); q.sliceMax = Math.max(q.sliceMax, slice); q.maxCalls = Math.max(q.maxCalls, calls);
    q.maxTriangles = Math.max(q.maxTriangles, tris); if (snow > q.maxSnow) { q.maxSnow = snow; q.maxSnowAt = [Math.round(x), Math.round(z), k, f[10]]; } q.tiles += built; q.shadows += shadows;
  }
  for (const q of Object.values(zones)) { q.p50 = pct(q.ms, 0.5); q.p95 = pct(q.ms, 0.95); q.max = Math.max(...q.ms); delete q.ms;
    // a reading, not a check: how many frames' last slice went over the budget, and the 99th percentile
    q.slicesOver = q.slices.filter((v) => v > BUDGET.sliceMs).length; q.sliceP99 = q.slices.length ? pct(q.slices, 0.99) : 0; delete q.slices; }
  const zs = Object.values(zones);
  const last = frames[frames.length - 1];
  return {
    cpuSlowdown: 4, frames: frames.length, finished: last[8] >= 2289, time: last[9], zones,
    worstFrameMs: Math.max(...zs.map((q) => q.max)), sliceMaxMs: Math.max(jj.snow.sliceMax, ...zs.map((q) => q.sliceMax)),
    maxSnowTriangles: Math.max(...zs.map((q) => q.maxSnow)), maxCalls: Math.max(...zs.map((q) => q.maxCalls)), maxTriangles: Math.max(...zs.map((q) => q.maxTriangles)),
    tileBuildMsMax: jj.snow.buildMsMax, tilesBuilt: jj.snow.built, shadowRenders: jj.shadow.renders,
  };
}
const consider = (v) => { if (!report.worst || v.triangles > report.worst.triangles) report.worst = v; };

try {
  for (const cam of rideOnly ? [] : CAMS) {
    const page = await newPage();
    await page.goto(`${base}?view=look&cam=${cam}`);
    await page.waitForFunction(() => window.__shotReady, null, { timeout: 240000 });
    await page.waitForTimeout(300);
    const s = await page.evaluate(() => ({ calls: window.__jj.calls, triangles: window.__jj.triangles, tier: window.__jj.tier }));
    const v = { view: `cam:${cam}`, ...s };
    report.fixed.push(v); consider(v);
    console.log(v.view, v.calls, v.triangles);
    report.errors.push(...page.errors);
    await page.context().close();
  }
  for (const line of rideOnly ? [] : ['centre', 'left', 'right']) {
    const page = await newPage();
    await page.goto(`${base}?line=${line}&t=0.05&freeze=1`);
    await page.waitForFunction(() => window.__shotReady && window.__game, null, { timeout: 240000 });
    const samples = [];
    for (let i = 0; i < 160; i++) {
      const s = await page.evaluate(async () => {
        const g = window.__game;
        const laps = g.rider.stats.laps;
        g.simulate(0.5);
        g.chase.reset({ ...g.rider, heading: g.rider.mode === 'AIR' ? Math.atan2(g.rider.vx, g.rider.vz) : g.rider.heading });
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const r = g.rider;
        return { t: r.time, x: r.x, z: r.z, mode: r.mode, calls: window.__jj.calls, triangles: window.__jj.triangles, lap: r.stats.laps > laps || r.stats.laps > 0 };
      });
      samples.push(s);
      if (s.lap) break;
    }
    const worst = samples.reduce((a, b) => (b.triangles > a.triangles ? b : a));
    const most = samples.reduce((a, b) => (b.calls > a.calls ? b : a));
    report.laps[line] = { samples: samples.length, maxTriangles: worst.triangles, at: { t: worst.t, x: worst.x, z: worst.z }, maxCalls: most.calls, meanTriangles: Math.round(samples.reduce((a, b) => a + b.triangles, 0) / samples.length) };
    consider({ view: `chase:${line}@t=${worst.t.toFixed(1)}`, calls: worst.calls, triangles: worst.triangles, line, t: worst.t });
    console.log(line, JSON.stringify(report.laps[line]));
    if (shots && report.worst.line === line) {
      // replay to the worst moment for a picture
      await page.goto(`${base}?line=${line}&t=${worst.t.toFixed(2)}&freeze=1&stats=1`);
      await page.waitForFunction(() => window.__shotReady && window.__game, null, { timeout: 240000 });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(out, `worst-${line}.png`) });
    }
    report.errors.push(...page.errors);
    await page.context().close();
  }
  report.ride = await rideMain();
} catch (e) {
  report.failure = String(e);
}
const all = [...report.fixed, ...Object.values(report.laps).map((l) => ({ calls: l.maxCalls, triangles: l.maxTriangles }))];
const R = report.ride;
report.ok = !report.failure && !report.errors.length && all.length === (rideOnly ? 0 : CAMS.length + 3)
  && all.every((v) => v.calls <= BUDGET.calls && v.triangles <= BUDGET.triangles)
  && !!R && R.finished && R.worstFrameMs <= BUDGET.frameMs && R.sliceMaxMs <= BUDGET.sliceMs && R.maxSnowTriangles <= BUDGET.snowTriangles
  && R.maxCalls <= BUDGET.calls && R.maxTriangles <= BUDGET.triangles;
fs.writeFileSync(path.join(out, 'perf.json'), JSON.stringify(report, null, 2));
if (R) {
  console.log('zone                 frames  p50 ms  p95 ms  max ms  slice ms  >6ms  p99  calls  ktri  snow ktri  tiles  shadows');
  for (const [name, z] of Object.entries(R.zones)) console.log(`${name.padEnd(20)} ${String(z.frames).padStart(6)} ${z.p50.toFixed(1).padStart(7)} ${z.p95.toFixed(1).padStart(7)} ${z.max.toFixed(1).padStart(7)} ${z.sliceMax.toFixed(2).padStart(9)} ${String(z.slicesOver).padStart(5)} ${z.sliceP99.toFixed(1).padStart(4)} ${String(z.maxCalls).padStart(6)} ${(z.maxTriangles / 1000).toFixed(0).padStart(5)} ${(z.maxSnow / 1000).toFixed(0).padStart(10)} ${String(z.tiles).padStart(6)} ${String(z.shadows).padStart(8)}`);
}
console.log(JSON.stringify({ ok: report.ok, worst: report.worst, failure: report.failure, errors: report.errors }, null, 1));
await browser.close();
await server.close();
process.exit(report.ok ? 0 : 1);
