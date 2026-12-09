// TRAIL stills (headless Chromium): the same fixed camera with the trail off (before: ?trail=0) and on (after), same light, plus what the renderer drew in each.
//   node tools/trail/shots.mjs <map> <set: walk|landing|lost|fork> <out dir> [--port 5199] [--only peak,maple] [--stride 1] [--census file]
// (a dev server must run: npx vite --port 5199). Writes <out>/<name>_before.png, <name>_after.png, and stats.json: draw calls and triangles of each (read from the HUD).
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { loadMap } from './maps.mjs';
const args = process.argv.slice(2), arg = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const [map, set, out] = [args[0] || 'threelines', args[1] || 'walk', args[2] || 'trailshots'];
const port = arg('--port', '5199'), only = arg('--only', null)?.split(','), stride = +arg('--stride', 1), censusFile = arg('--census', null);
const M = await loadMap(map);
const { trailCams } = await import('./cams.mjs');
const census = censusFile ? JSON.parse(fs.readFileSync(censusFile, 'utf8')) : null;
const cams = trailCams(M.adapter.getTrail(), census?.lines ? { zones: Object.fromEntries(Object.entries(census.lines).map(([k, v]) => [k, v.zones])) } : null, set).filter((c) => !only || only.some((o) => c.name.startsWith(o))).filter((_, i) => i % stride === 0);
fs.mkdirSync(out, { recursive: true });
const require = createRequire(new URL('../x.mjs', import.meta.url)); const { chromium } = require('playwright');
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [], stats = {}; p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
for (const c of cams) {
  if (fs.existsSync(`${out}/${c.name}_after.png`) && fs.existsSync(`${out}/stats.part.${c.name}.json`)) { stats[c.name] = JSON.parse(fs.readFileSync(`${out}/stats.part.${c.name}.json`, 'utf8')); continue; } // (resumable)
  stats[c.name] = {};
  for (const [tag, q] of [['before', '&trail=0'], ['after', '']]) {
    for (let tryN = 0; ; tryN++) { try { await p.goto(`http://127.0.0.1:${port}/?map=${map}&hud=0&cam=${encodeURIComponent(c.cam)}${q}`, { timeout: 120000 }); break; } catch (e) { if (tryN >= 2) throw e; } }
    await p.waitForFunction(() => window.__shotReady || window.__ready, null, { timeout: 150000 }).catch(() => errs.push(c.name + ' not ready'));
    await p.waitForTimeout(2500);
    stats[c.name][tag] = await p.evaluate(() => { const e = document.getElementById('fps'); if (e) e.style.display = 'none'; const s = window.__jj || window.__shotStats || {}; return { dc: s.calls, tri: s.triangles }; });
    await p.screenshot({ path: `${out}/${c.name}_${tag}.png` });
  }
  fs.writeFileSync(`${out}/stats.part.${c.name}.json`, JSON.stringify(stats[c.name]));
  console.log(c.name, JSON.stringify(stats[c.name].before), JSON.stringify(stats[c.name].after));
}
fs.writeFileSync(`${out}/stats.json`, JSON.stringify({ cams: cams.map(({ name, cam }) => ({ name, cam })), stats }, null, 1));
await b.close();
if (errs.length) { console.log('ERRORS', errs.slice(0, 8)); process.exitCode = 1; }
