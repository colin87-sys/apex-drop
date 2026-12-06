// Stills of the glacier play layer (perimeter fence, NO RUN boards, rails and take-offs the assist serves), real look profile, fixed cameras, no HUD.
//   node tools/glacier/play-shots.mjs <out dir> [--port 5199]        (a dev server must be running: npx vite --port 5199)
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
const z1 = 700, [l1] = regionAt(z1), z2 = 900, [, r2] = regionAt(z2), z3 = 1000;
const SH = [
  ['01_perimeter_left_from_inside', at([l1 + 26, z1 - 40], 4.5, [l1, z1 + 40], 1.2, 66)],
  ['02_no_run_board_left', at([sgn[0] + 9, sgn[1] - 7], 2.6, [sgn[0], sgn[1]], 1.8, 56)],
  ['03_perimeter_right_from_inside', at([r2 - 26, z2 - 40], 4.5, [r2, z2 + 40], 1.2, 66)],
  ['04_no_run_board_right', at([sgr[0] - 9, sgr[1] - 7], 2.6, [sgr[0], sgr[1]], 1.8, 56)],
  ['05_perimeter_from_outside_dead_space', at([l1 - 70, z1 - 20], 60, [l1 + 10, z1 + 70], 0, 72)],
  ['06_top_fence_behind_start', at([-30, -40], 30, [-30, -130], -2, 72)],
  ['07_wide_left_edge_from_above', at([l1 + 45, z1 - 90], 45, [l1 - 5, z1 + 90], 0, 70)],
  ['08_rail_cluster_LR34_LR35_LR36', railCam('LR35', 11, 4, 0)],
  ['09_high_rail_LR42', railCam('LR42', 14, 4.5, 0)],
  ['10_kicker_into_rail_LK36', kickCam('LK36', 20, 8, 5)],
  ['11_rainbow_rails_LR47_LR49', at([-95, 1350], 7, [-66, 1364], 2, 62)],
  ['12_cross_slope_rail_LR33', railCam('LR33', 12, 4, 0)],
];
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; p.on('console', (m) => { if (m.type() === 'error' && !/vibrate/.test(m.text())) errs.push(m.text().slice(0, 300)); });
p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
for (const [name, cam] of SH) {
  await p.goto(`http://127.0.0.1:${port}/?map=glacier&hud=0&cam=${encodeURIComponent(cam)}`);
  await p.waitForFunction(() => window.__shotReady || window.__ready, null, { timeout: 120000 }).catch(() => errs.push(name + ' not ready'));
  await p.waitForTimeout(4000);
  await p.evaluate(() => { const e = document.getElementById('fps'); if (e) e.style.display = 'none'; });
  await p.screenshot({ path: `${out}/${name}.png` });
  console.log(name, cam);
}
await b.close();
if (errs.length) { console.log('ERRORS', errs.slice(0, 8)); process.exitCode = 1; }
