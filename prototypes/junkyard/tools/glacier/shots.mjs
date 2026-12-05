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
const gp = pole('GT23'), gq = pole('GT25');
const SH = [
  ['01_wide_park_lower', at([-120, 1350], 70, [-60, 1200], -5, 60)],
  ['02_exact_kicker_MK4', kick('MK4', 15, 9, 3.5)],
  ['03_exact_kicker_LK42_turned', kick('LK42', 16, 8, 4)],
  ['04_exact_kicker_MK25', kick('MK25', 18, 10, 4)],
  ['05_placeholder_jump_MJ4', kick('MJ4', 16, 10, 5)],
  ['06_gate_poles_GT23_GT25', at([(gp.px + gq.px) / 2 + 22, (gp.pz + gq.pz) / 2 - 34], 16, [(gp.px + gq.px) / 2, (gp.pz + gq.pz) / 2], 3, 55)],
  ['07_rail_LR21', rail('LR21')],
  ['08_halfpipe_UP2', (() => { const p = L.PROFILES.find((x) => /^UP1|^UP2|UP1-W/.test(x.id)); const c = p.profile.c; return at([c[0] + 22, c[1] - 30], 12, [c[0], c[1] + 20], 0, 70); })()],
  ['09_lift_supports', (() => { const s = L.LIFT.supports; const a = s[2], b = s[3]; return at([a.px + 24, a.pz - 18], 8, [(a.px + b.px) / 2, (a.pz + b.pz) / 2], 8, 60); })()],
  ['10_net_fence', (() => { const p = L.FENCES[0].posts[2]; return at([p[0] + 10, p[1] - 12], 3.5, [p[0], p[1]], 1); })()],
  ['11_summit_icefall', (() => { const st = L.LIFT.stations.slice().sort((a, b) => b.py - a.py)[0]; return at([st.px - 6, st.pz - 22], 7, [st.px + 10, st.pz + 70], -14, 70); })()],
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
