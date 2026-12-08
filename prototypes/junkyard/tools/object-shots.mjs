// World objects, stage W2 (FABLE-WORLD-OBJECTS-PLAN.md 6.2, rule O2 "sight"): a chase-camera still of every drawn
// object as a rider on its line sees it on the approach. For each object the line that reaches it (its first `auto`
// line, else the line whose seed-0 ride passes nearest) is ridden in Node to find the moment the rider is LEAD
// metres before it; the game is then opened at that moment (?t=..&freeze=1) in headless Chromium and saved.
//
//   cd tools && node object-shots.mjs --out <folder> [--only R-PL1,K-YD1] [--lead 22]
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const arg = (n, d) => (process.argv.includes(`--${n}`) ? process.argv[process.argv.indexOf(`--${n}`) + 1] : d);
const out = path.resolve(arg('out', 'shots/objects'));
const only = arg('only', null)?.split(',');
const LEAD = Number(arg('lead', 16));
const mode = arg('mode', 'near'); // near: a free camera at the approach; ride: the chase camera on the line
fs.mkdirSync(out, { recursive: true });

process.chdir(path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'));
const { OBJECTS } = await import('../src/park/objects.js');
const { drawnHere } = await import('../src/render/props/objectIds.js');
const { rideTrace, LINES } = await import('../tests/objects.mjs');

const rides = Object.fromEntries(LINES.map((l) => [l, rideTrace(l, 0)]));
const wanted = OBJECTS.filter((o) => (drawnHere(o) || o.verb === 'knock' || o.verb === 'scrap') && (!only || only.includes(o.id)));
const plan = [];
for (const o of wanted) {
  const [ox, oz] = o.at;
  let best = null;
  for (const line of (o.auto?.length ? [o.auto[0]] : LINES)) {
    const s = rides[line].s;
    // nearest pass of the ride, then the moment LEAD m before it
    let k = -1, d = Infinity;
    s.forEach((p, i) => { const q = Math.hypot(p.x - ox, p.z - oz); if (q < d) { d = q; k = i; } });
    if (k < 0) continue;
    let j = k;
    while (j > 0 && s[k].z - s[j].z < LEAD) j--;
    if (!best || d < best.d) best = { line, d, t: s[j].t, from: [s[j].x, s[j].z] };
  }
  const lookH = o.verb === 'ring' ? o.h : o.verb === 'portal' ? (o.h0 + (o.h1 ?? o.h0 + 3)) / 2 : o.verb === 'tap' ? (o.h0 + o.h1) / 2 : o.verb === 'scrap' ? o.pts[2][2] : 1.4;
  if (best && best.d < 40) plan.push({ id: o.id, verb: o.verb, lookH, at: o.verb === 'scrap' ? [o.pts[2][0], o.pts[2][1]] : o.at, ...best });
  else console.log(`${o.id}: no line passes within 40 m`);
}

const server = await createServer({ configFile: path.resolve('vite.config.js'), root: path.resolve('.'), server: { port: 5197, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const report = [];
for (const p of plan) {
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  // knock pieces and scrap tokens live in the game (render/effects.js): the chase view; the rest: a free camera on
  // the approach, 3 m up, LEAD m before the object, looking at it
  const dyn = p.verb === 'knock' || p.verb === 'scrap';
  const cam = `at:${p.from[0].toFixed(1)},${dyn ? 3 : 3},${p.from[1].toFixed(1)},${p.at[0]},${p.lookH},${p.at[1]}`;
  await page.goto(mode === 'ride' ? `http://127.0.0.1:5197/?view=look&line=${p.line}&t=${p.t.toFixed(2)}&freeze=1&guide=0&tricks=0`
    : dyn ? `http://127.0.0.1:5197/?view=look&line=${p.line}&t=0.5&freeze=1&guide=0&tricks=0` : `http://127.0.0.1:5197/?view=look&cam=${cam}`);
  if (dyn && mode !== 'ride') {
    // stand the (frozen) rider on the approach, facing the object, and let the chase camera settle behind
    await page.waitForFunction(() => window.__game, null, { timeout: 120000 });
    await page.evaluate(async ({ from, at }) => {
      const { snowAt } = await import('/src/park/terrain.js');
      const g = window.__game, r = g.rider;
      r.x = from[0]; r.z = from[1]; r.y = snowAt(from[0], from[1]); r.mode = 'RIDE';
      r.heading = Math.atan2(at[0] - from[0], at[1] - from[1]); r.speed = 0.1;
      // a step to the side, so the rider does not hide the object
      r.x += Math.cos(r.heading) * 2.2; r.z -= Math.sin(r.heading) * 2.2; r.y = snowAt(r.x, r.z);
      r.vx = 0; r.vz = 0; r.vy = 0;
      g.chase.reset(r);
    }, { from: p.from, at: p.at });
  }
  await page.waitForFunction(() => window.__shotReady || window.__ready, null, { timeout: 120000 }).catch(() => errors.push('not ready'));
  await page.waitForTimeout(Number(arg('settle', 1200)));
  await page.waitForFunction(() => !/--/.test(document.getElementById('fps')?.textContent || ''), null, { timeout: 30000 }).catch(() => errors.push('no frame'));
  const stats = await page.evaluate(() => (window.__stats ? window.__stats() : null)).catch(() => null);
  await page.screenshot({ path: path.join(out, `${p.id}.png`) });
  report.push({ ...p, stats, errors });
  console.log(p.id, p.line, p.t.toFixed(1), `${p.d.toFixed(1)} m`, errors.length ? errors : '');
  await page.close();
}
fs.writeFileSync(path.join(out, 'object-shots.json'), JSON.stringify(report, null, 1));
await browser.close();
await server.close();
