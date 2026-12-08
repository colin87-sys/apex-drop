// Step 10 check: tracks from a full lap are still in the track map after the next lap. Runs the game in headless
// Chromium, rides lap 1 on autopilot, samples the track map at 40 points of lap 1's path, rides lap 2 and samples
// again, and saves a chase-camera screenshot during lap 2.
//   cd tools && node track-check.mjs --out <folder>
import { createRequire } from 'node:module';
import { createServer } from 'vite';
import path from 'node:path';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const out = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : 'shots/track-check';
fs.mkdirSync(out, { recursive: true });
const server = await createServer({ configFile: '../vite.config.js', root: '..', server: { port: 5192, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://127.0.0.1:5192/?freeze=1');
await page.waitForFunction(() => window.__shotReady && window.__game, null, { timeout: 240000 });
const res = await page.evaluate(() => {
  const g = window.__game, r = g.rider;
  const pts = [];
  let n = 0;
  const lap0 = r.stats.laps;
  g.simulate(90, (rr) => {
    if (rr.mode === 'RIDE' && rr.z > 5 && rr.z < 190 && ++n % 40 === 0) pts.push([rr.x, rr.z]);
    return rr.stats.laps < lap0 + 1;
  });
  window.__trackPts = pts;
  const lap1 = g.tracks.sample(pts);
  const t1 = r.time;
  g.simulate(90, (rr) => rr.stats.laps < lap0 + 2 && !(rr.stats.laps === lap0 + 1 && rr.z > 60 && rr.z < 62));
  const mid = { x: r.x, z: r.z, t: r.time };
  const lap2mid = g.tracks.sample(pts);
  return { points: pts.length, lap1, lap2mid, t1, mid, stamped: g.tracks.stamped };
});
await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(out, 'tracks-lap2.png') });
const res2 = await page.evaluate(() => {
  const g = window.__game, r = g.rider, lap0 = r.stats.laps;
  g.simulate(90, (rr) => rr.stats.laps < lap0 + 1);
  return { laps: r.stats.laps, t: r.time };
});
const after = await page.evaluate(() => window.__game.tracks.sample(window.__trackPts));
const visible = (a) => a.filter((v) => v > 0.3).length;
const report = { ...res, ...res2, afterLap2: after, visibleLap1: visible(res.lap1), visibleDuringLap2: visible(res.lap2mid), visibleAfterLap2: visible(after), errors };
report.ok = report.points >= 20 && report.visibleLap1 >= report.points * 0.9 && report.visibleDuringLap2 >= report.visibleLap1 && report.visibleAfterLap2 >= report.visibleLap1 && !errors.length;
fs.writeFileSync(path.join(out, 'track-check.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ok: report.ok, points: report.points, visibleLap1: report.visibleLap1, visibleDuringLap2: report.visibleDuringLap2, visibleAfterLap2: report.visibleAfterLap2, laps: report.laps, stamped: report.stamped, errors }));
await browser.close();
await server.close();
process.exit(report.ok ? 0 : 1);
