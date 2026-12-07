// FROZEN WOOD stills (headless Chromium): node tools/realmap/frozen-shots.mjs <out dir> [--port 5199]   (a dev server must run: npx vite --port 5199)
import { createRequire } from 'node:module';
import fs from 'node:fs';
process.env.JJ_MAP = 'frozenwood';
const require = createRequire(new URL('../x.mjs', import.meta.url));
const { chromium } = require('playwright');
const L = await import('../../src/park/layout.js');
const out = process.argv[2] || 'shots', port = process.argv.includes('--port') ? process.argv[process.argv.indexOf('--port') + 1] : '5199';
fs.mkdirSync(out, { recursive: true });
const DEG = Math.PI / 180, f1 = (v) => +v.toFixed(2);
const at = (c, h, l, lh, fov = 0) => `at:${f1(c[0])},${h},${f1(c[1])},${f1(l[0])},${lh},${f1(l[1])}${fov ? ',' + fov : ''}`;
const S = L.SPAWNS;
const sp = (lab) => S.find((s) => s.label === lab);
const SH = [
  ['01_spawn_lift2_top', (() => { const s = sp('default'); return at([s.x + 4, s.z - 12], s.y + 4, [s.x, s.z + 40], s.y, 70); })()],
  ['02_village_park', (() => { const s = sp('VILLAGE_PARK'); return at([s.x + 6, s.z - 20], s.y + 6, [s.x, s.z + 20], s.y, 70); })()],
  ['03_chalets', (() => { const s = sp('CHALETS'); return at([s.x + 8, s.z - 20], s.y + 7, [s.x, s.z + 10], s.y, 70); })()],
  ['04_kings_low', (() => { const s = sp('KINGS_LOW'); return at([s.x + 8, s.z - 20], s.y + 7, [s.x, s.z + 10], s.y, 70); })()],
  ['05_overview', at([300, 600], 500, [400, 800], 0, 70)],
];
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; p.on('console', (m) => { if (m.type() === 'error' && !/vibrate/.test(m.text())) errs.push(m.text().slice(0, 300)); });
p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
for (const [name, cam] of SH) {
  await p.goto(`http://127.0.0.1:${port}/?map=frozenwood&hud=0&cam=${encodeURIComponent(cam)}`);
  await p.waitForFunction(() => window.__shotReady || window.__ready, null, { timeout: 150000 }).catch(() => errs.push(name + ' not ready'));
  await p.waitForTimeout(5000);
  await p.evaluate(() => { const e = document.getElementById('fps'); if (e) e.style.display = 'none'; });
  await p.screenshot({ path: `${out}/${name}.png` });
  console.log(name, cam);
}
await b.close();
if (errs.length) { console.log('ERRORS', errs.slice(0, 8)); process.exitCode = 1; }
