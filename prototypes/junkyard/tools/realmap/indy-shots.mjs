// 540 INDY stills (headless Chromium): node tools/realmap/indy-shots.mjs <out dir> [--port 5199]   (a dev server must run: npx vite --port 5199)
import { createRequire } from 'node:module';
import fs from 'node:fs';
process.env.JJ_MAP = 'indy540';
const require = createRequire(new URL('../x.mjs', import.meta.url));
const { chromium } = require('playwright');
const L = await import('../../src/park/layout.js');
const out = process.argv[2] || 'shots', port = process.argv.includes('--port') ? process.argv[process.argv.indexOf('--port') + 1] : '5199';
fs.mkdirSync(out, { recursive: true });
const DEG = Math.PI / 180, f1 = (v) => +v.toFixed(2);
const at = (c, h, l, lh, fov = 0) => `at:${f1(c[0])},${h},${f1(c[1])},${f1(l[0])},${lh},${f1(l[1])}${fov ? ',' + fov : ''}`;
const K = (id) => L.KICKERS.find((k) => k.id === id);
const kickCam = (id, back = 22, side = 8, h = 5) => { const k = K(id), r = k.rot * DEG, sn = Math.sin(r), cs = Math.cos(r); return at([k.c[0] - sn * back + cs * side, k.c[1] - cs * back - sn * side], h, [k.c[0] + sn * 8, k.c[1] + cs * 8], 2, 66); };
const F = L.FINISH, S = L.PARK.SPAWN;
const SH = [
  ['01_start', at([S.px + 5, S.pz - 14], 4, [S.px, S.pz + 40], 0, 70)],
  ['02_JUMP1_zone4', kickCam('JUMP1', 40, 14, 9)],
  ['03_AJ1_big_takeoff', kickCam('AJ1', 40, 14, 9)],
  ['04_AJ2_big_takeoff', kickCam('AJ2', 40, 14, 9)],
  ['05_finish_arch', at([-14, F.pz - 40], 7, [0, F.pz], 3, 66)],
  ['06_overview_mid', at([-60, 280], 90, [0, 420], 0, 70)],
  ['07_PK19', kickCam('PK19', 22, 9, 6)],
];
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; p.on('console', (m) => { if (m.type() === 'error' && !/vibrate/.test(m.text())) errs.push(m.text().slice(0, 300)); });
p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
for (const [name, cam] of SH) {
  await p.goto(`http://127.0.0.1:${port}/?map=indy540&hud=0&cam=${encodeURIComponent(cam)}`);
  await p.waitForFunction(() => window.__shotReady || window.__ready, null, { timeout: 150000 }).catch(() => errs.push(name + ' not ready'));
  await p.waitForTimeout(5000);
  await p.evaluate(() => { const e = document.getElementById('fps'); if (e) e.style.display = 'none'; });
  await p.screenshot({ path: `${out}/${name}.png` });
  console.log(name, cam);
}
await b.close();
if (errs.length) { console.log('ERRORS', errs.slice(0, 8)); process.exitCode = 1; }
