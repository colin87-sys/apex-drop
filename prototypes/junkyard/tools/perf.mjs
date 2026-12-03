// Performance budget check (plan, "Performance and scope"): draw calls and triangles from each of the 12 fixed
// cameras, and from the chase camera every 0.5 s of a full lap on each autopilot line (the views a player
// actually sees), in headless Chromium as a phone (844 x 390, scale 2, touch: the phone tier). Fails when any
// view is over 120 draw calls or 250,000 triangles. Headless frame rates mean nothing (software rendering), so
// none are reported.
//
//   cd tools && node perf.mjs --out <folder>          (writes perf.json there; add --shots to save the worst view)
import { createRequire } from 'node:module';
import { createServer } from 'vite';
import path from 'node:path';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const BUDGET = { calls: 120, triangles: 250000 };
const CAMS = ['start', 'd1', 'd1close', 'r1', 'sun', 'bank', 'leftLine', 'terraceB', 'bus', 'hoop', 'pit', 'overview'];
const arg = (n, d) => (process.argv.includes(`--${n}`) ? process.argv[process.argv.indexOf(`--${n}`) + 1] : d);
const out = arg('out', 'shots/perf');
const shots = process.argv.includes('--shots');
fs.mkdirSync(out, { recursive: true });

const server = await createServer({ configFile: '../vite.config.js', root: '..', server: { port: 5195, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const base = 'http://127.0.0.1:5195/';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const newPage = async () => {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e)));
  return page;
};
const report = { budget: BUDGET, fixed: [], laps: {}, worst: null, errors: [] };
const consider = (v) => { if (!report.worst || v.triangles > report.worst.triangles) report.worst = v; };

try {
  for (const cam of CAMS) {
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
  for (const line of ['centre', 'left', 'right']) {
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
} catch (e) {
  report.failure = String(e);
}
const all = [...report.fixed, ...Object.values(report.laps).map((l) => ({ calls: l.maxCalls, triangles: l.maxTriangles }))];
report.ok = !report.failure && !report.errors.length && all.length === CAMS.length + 3
  && all.every((v) => v.calls <= BUDGET.calls && v.triangles <= BUDGET.triangles);
fs.writeFileSync(path.join(out, 'perf.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ok: report.ok, worst: report.worst, failure: report.failure, errors: report.errors }, null, 1));
await browser.close();
await server.close();
process.exit(report.ok ? 0 : 1);
