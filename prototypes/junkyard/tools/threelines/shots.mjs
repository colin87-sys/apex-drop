// THREE LINES stills (headless Chromium): node tools/threelines/shots.mjs <out dir> [--port 5199] [--set hub|<record id>,...]   (a dev server must run: npx vite --port 5199)
// --set hub: the hub and the three starts. --set <record ids>: PLAN 9.3's three fixed cameras per feature (rider's eye 25 m back up its line at 1.6 m, the side
// at 15 m, straight down from 40 m), the same poses tools/threelines/render_original.py uses for the original.
import { createRequire } from 'node:module';
import fs from 'node:fs';
process.env.JJ_MAP = 'threelines';
const require = createRequire(new URL('../x.mjs', import.meta.url));
const { chromium } = require('playwright');
const L = await import('../../src/park/layout.js');
const { cams } = await import('./cams.mjs');
const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const out = process.argv[2] || 'shots', port = arg('--port', '5199'), set = arg('--set', 'hub');
fs.mkdirSync(out, { recursive: true });
const SH = cams(L, set);
fs.writeFileSync(`${out}/cams.json`, JSON.stringify(SH.map(({ name, eye, look, fov }) => ({ name, eye, look, fov }))));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; p.on('console', (m) => { if (m.type() === 'error' && !/vibrate/.test(m.text())) errs.push(m.text().slice(0, 300)); });
p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
for (const s of SH) {
  await p.goto(`http://127.0.0.1:${port}/?map=threelines&hud=0&cam=${encodeURIComponent(s.cam)}`);
  await p.waitForFunction(() => window.__shotReady || window.__ready, null, { timeout: 150000 }).catch(() => errs.push(s.name + ' not ready'));
  await p.waitForTimeout(4000);
  await p.evaluate(() => { const e = document.getElementById('fps'); if (e) e.style.display = 'none'; });
  await p.screenshot({ path: `${out}/${s.name}.png` });
  console.log(s.name, s.cam);
}
await b.close();
if (errs.length) { console.log('ERRORS', errs.slice(0, 8)); process.exitCode = 1; }
