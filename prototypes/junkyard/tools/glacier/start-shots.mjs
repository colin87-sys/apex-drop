// D20 stills: the wide start row, the left and right lines at the start, the rail with its gold zone at the exit end, two other rail kinds, the top perimeter. No HUD.
//   node tools/glacier/start-shots.mjs <out dir> [--port 5199]        (a dev server must be running: npx vite --port 5199)
import { createRequire } from 'node:module';
import fs from 'node:fs';
process.env.JJ_MAP = 'glacier';
const require = createRequire(new URL('../x.mjs', import.meta.url));
const { chromium } = require('playwright');
const L = await import('../../src/park/layout.js');
const { regionAt, PLAY } = await import('../../src/park/layout/glacier/play.js');
const out = process.argv[2] || 'shots', port = process.argv.includes('--port') ? process.argv[process.argv.indexOf('--port') + 1] : '5199';
fs.mkdirSync(out, { recursive: true });
const DEG = Math.PI / 180, f1 = (v) => +v.toFixed(2);
const at = (c, h, l, lh, fov = 0) => `at:${f1(c[0])},${h},${f1(c[1])},${f1(l[0])},${lh},${f1(l[1])}${fov ? ',' + fov : ''}`;
const K = (id) => L.KICKERS.find((k) => k.id === id);
const R = (id) => L.RAILS.find((x) => x.id === id);
const fl = PLAY.fences[0], fr = PLAY.fences[1];
const sgn = fl.signs[Math.floor(fl.signs.length / 2)], sgr = fr.signs[Math.floor(fr.signs.length / 2)];
const inward = (s, side) => [Math.cos(s[2]), -Math.sin(s[2])]; // the board's own across axis; the inward normal of a left sign is +x, a right one -x
const railCam = (id, back = 12, h = 3.5, side = 0) => { const r = R(id), a = r.pts[0], b = r.pts[r.pts.length - 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; return at([mx - dz / l * (back + side) - dx / l * 4, mz + dx / l * (back + side) - dz / l * 4], h, [mx, mz], 1.5, 62); };
const kickCam = (id, back = 18, side = 9, h = 4.5) => { const k = K(id), r = k.rot * DEG, sn = Math.sin(r), cs = Math.cos(r); return at([k.c[0] - sn * back + cs * side, k.c[1] - cs * back - sn * side], h, [k.c[0] + sn * 6, k.c[1] + cs * 6], 1.5, 66); };
const { START } = await import('../../src/park/layout/glacier/play.js');
const lookAtRail = (id, end, back = 9, h = 3) => { const r = R(id), pts = r.pts, a = end === 'start' ? pts[0] : pts[pts.length - 1], b = end === 'start' ? pts[1] : pts[pts.length - 2], dx = a[0] - b[0], dz = a[1] - b[1], l = Math.hypot(dx, dz) || 1; return at([a[0] - dz / l * back - dx / l * 3, a[1] + dx / l * back - dz / l * 3], h, [a[0] - dx / l * 3, a[1] - dz / l * 3], 0.8, 56); };
const SH = [
  ['01_wide_start_from_spawn_camera', ''],
  ['02_start_row_wide_from_behind', at([START.px + 10, START.row.pz - 34], 14, [START.px, START.row.pz + 20], -8, 84)],
  ['03_left_end_of_the_row_looking_along_it', at([START.row.px1 + 25, START.row.pz - 30], 22, [START.px - 20, START.row.pz + 5], -6, 80)],
  ['04_right_end_of_the_row_looking_along_it', at([START.row.px0 - 25, START.row.pz - 30], 22, [START.px + 20, START.row.pz + 5], -6, 80)],
  ['05_UR3_gold_at_the_exit_end', lookAtRail('UR3', 'start', 5, 1.8)],
  ['06_UR8_orange_gold_at_the_exit_end', lookAtRail('UR8', 'start', 5, 1.8)],
  ['07_log_rail_LR9', lookAtRail('LR9', R('LR9').pts[0][2] < R('LR9').pts[R('LR9').pts.length - 1][2] ? 'start' : 'end')],
  ['08_tube_MR21', lookAtRail('MR21', R('MR21').pts[0][2] < R('MR21').pts[R('MR21').pts.length - 1][2] ? 'start' : 'end')],
  ['09_top_perimeter_behind_start', at([START.px, -40], 34, [START.px, -130], -2, 76)],
];
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; p.on('console', (m) => { if (m.type() === 'error' && !/vibrate/.test(m.text())) errs.push(m.text().slice(0, 300)); });
p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
for (const [name, cam] of SH) {
  await p.goto(`http://127.0.0.1:${port}/?map=glacier&hud=0${cam ? '&cam=' + encodeURIComponent(cam) : ''}`);
  await p.waitForFunction(() => window.__shotReady || window.__ready, null, { timeout: 120000 }).catch(() => errs.push(name + ' not ready'));
  await p.waitForTimeout(4000);
  await p.evaluate(() => { const e = document.getElementById('fps'); if (e) e.style.display = 'none'; });
  await p.screenshot({ path: `${out}/${name}.png` });
  console.log(name, cam);
}
await b.close();
if (errs.length) { console.log('ERRORS', errs.slice(0, 8)); process.exitCode = 1; }
