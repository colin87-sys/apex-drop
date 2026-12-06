// The glacier's stills with the real look profile, from fixed cameras (?cam=at:...), no title and no HUD (the page's static camera view has neither).
//   node tools/glacier/shots.mjs <out dir> [--port 5199]        (a dev server must be running: npx vite --port 5199)
import { createRequire } from 'node:module';
import fs from 'node:fs';
process.env.JJ_MAP = 'glacier';
const require = createRequire(new URL('../x.mjs', import.meta.url));
const { chromium } = require('playwright');
const L = await import('../../src/park/layout.js');
const T = await import('../../src/park/terrain.js');
const out = process.argv[2] || 'shots'; fs.mkdirSync(out, { recursive: true });
const port = process.argv.includes('--port') ? process.argv[process.argv.indexOf('--port') + 1] : '5199';
const DEG = Math.PI / 180, f1 = (v) => +v.toFixed(2);
const K = (id) => L.KICKERS.find((k) => k.id === id);
/** a camera beside a kicker: `back` m before its lip along the run, `side` m to its right, `h` m above the snow, looking at the lip */
function kick(id, back = 16, side = 9, h = 4, fov = 0) {
  const k = K(id), r = k.rot * DEG, sn = Math.sin(r), cs = Math.cos(r);
  const cx = k.c[0] - sn * back + cs * side, cz = k.c[1] - cs * back - sn * side;
  const lx = k.c[0] - sn * 2, lz = k.c[1] - cs * 2;
  return `at:${f1(cx)},${h},${f1(cz)},${f1(lx)},1.5,${f1(lz)}${fov ? ',' + fov : ''}`;
}
const at = (c, h, l, lh, fov = 0) => `at:${f1(c[0])},${h},${f1(c[1])},${f1(l[0])},${lh},${f1(l[1])}${fov ? ',' + fov : ''}`;
const rail = (id, d = 12, h = 3) => { const r = L.RAILS.find((x) => x.id === id), a = r.pts[0], b = r.pts[r.pts.length - 1]; const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return at([mx + dz / l * d, mz - dx / l * d], h, [mx, mz], 0.8); };
const pole = (id) => L.POLES.find((p) => p.id === id);
const mesh = (id) => L.MESH_SURFACES.find((m) => m.id === id);
const mid = (id) => { const m = mesh(id); return [(m.x0 + m.x1) / 2, (m.z0 + m.z1) / 2]; };
const g1 = L.GATES[0], ga = pole(g1.a), gb = pole(g1.b), gm = [(ga.px + gb.px) / 2, (ga.pz + gb.pz) / 2];
const sup = L.LIFT.supports, top = L.LIFT.stations.find((s) => s.id === 'LST_A'), bot = L.LIFT.stations.find((s) => s.id === 'LST_B');
// 16 fixed cameras (no title, no HUD, no fps counter): the start, a wide Park Mid view, three exact kickers, an authored take-off, a log rail,
// a rainbow rail, the superpipe, a hip, a timber pad, the gates, the lift, a kicker side wall and a pipe wall close up, the net fence, the summit
const SH = [
  ['01_start', at([-14, -48], 10, [0, 30], -3, 70)],
  ['02_wide_park_mid', at([-230, 560], 90, [-40, 760], -10, 62)],
  ['03_exact_kicker_MK4', kick('MK4', 15, 9, 3.5)],
  ['04_exact_kicker_LK42_turned', kick('LK42', 16, 8, 4)],
  ['05_exact_kicker_MK25', kick('MK25', 18, 10, 4)],
  ['06_authored_takeoff_MJ8', kick('MJ8', 16, 10, 5)],
  ['07_log_rail_LR9', rail('LR9', 9, 3)],
  ['08_rainbow_rails_LR47_LR49', at([-95, 1350], 7, [-66, 1364], 2, 62)],
  ['09_superpipe_UP1', at([-48, 40], 6, [-50, 120], 0, 70)],
  ['10_hip_MH1', at([mid('MH1')[0] - 30, mid('MH1')[1] - 34], 9, mid('MH1'), 3, 60)],
  ['11_timber_pad_LB1', at([22 + 16, 1060 - 18], 7, [22, 1067], 1, 60)],
  ['12_gates_GT25_GT23', at([gm[0] + 20, gm[1] - 30], 14, gm, 3, 55)],
  ['13_lift_supports', (() => { const a = sup[2], b = sup[3]; return at([a.px + 60, a.pz - 40], 22, [(a.px + b.px) / 2, (a.pz + b.pz) / 2], 6, 60); })()],
  ['14_kicker_side_wall_MK4', (() => { const k = K('MK4'), r = k.rot * DEG, sn = Math.sin(r), cs = Math.cos(r); const x = k.c[0] - sn * 2 + cs * (k.W / 2 + 4), z = k.c[1] - cs * 2 - sn * (k.W / 2 + 4); return at([x + cs * 8 - sn * 10, z - sn * 8 - cs * 10], 3.2, [k.c[0] - sn * 2 + cs * (k.W / 2), k.c[1] - cs * 2 - sn * (k.W / 2)], 1.6, 60); })()],
  ['15_pipe_wall_UP1_close', at([-80, 70], 2.2, [-41, 70], 6, 70)],
  ['16_net_fence', (() => { const p = L.FENCES[0].posts[2]; return at([p[0] + 10, p[1] - 12], 3.5, [p[0], p[1]], 1); })()],
  ['17_summit_icefall', (() => { return at([top.px - 30, top.pz - 60], 30, [top.px + 10, top.pz + 120], -20, 70); })()],
];
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; p.on('console', (m) => { if (m.type() === 'error' && !/vibrate/.test(m.text())) errs.push(m.text().slice(0, 300)); });
p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
for (const [name, cam] of SH) {
  await p.goto(`http://127.0.0.1:${port}/?map=glacier&hud=0&cam=${encodeURIComponent(cam)}`);
  await p.waitForFunction(() => window.__shotReady || window.__ready, null, { timeout: 120000 }).catch((e) => errs.push(name + ' not ready'));
  await p.waitForTimeout(4000);
  await p.evaluate(() => { const e = document.getElementById('fps'); if (e) e.style.display = 'none'; });
  await p.screenshot({ path: `${out}/${name}.png` });
  console.log(name, cam);
}
console.log(errs.join('\n') || 'no errors'); await b.close();
