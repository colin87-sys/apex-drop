// S7 dense: stills of the invented backcountry shapes (static cameras) and a rider in the air off one. usage: node tools/glacier/bc-shots.mjs <out dir> [--port 5199]  (a dev server must be running: npx vite --port 5199)
import { createRequire } from 'node:module';
import fs from 'node:fs';
process.env.JJ_MAP = 'glacier';
const require = createRequire(new URL('../x.mjs', import.meta.url));
const { chromium } = require('playwright');
const { STAMPS } = await import('../../src/park/layout/glacier/data/stamps.real.js');
const { groundAt } = await import('../../src/park/terrain.js');
const out = process.argv[2] || 'shots', port = process.argv.includes('--port') ? process.argv[process.argv.indexOf('--port') + 1] : '5199';
fs.mkdirSync(out, { recursive: true });
const DEG = Math.PI / 180, f1 = (v) => +v.toFixed(2);
const S = (id) => STAMPS.find((s) => s.id === id);
const at = (c, h, l, lh, fov = 0) => `at:${f1(c[0])},${h},${f1(c[1])},${f1(l[0])},${lh},${f1(l[1])}${fov ? ',' + fov : ''}`;
/** a camera beside a stamp: `back` m before its first lip along its heading, `side` m to the side, looking at the point `ahead` m beyond it */
const cam = (id, back, side, h, ahead = 6, lh = 0.8, fov = 62) => { const s = S(id), r = s.rot * DEG, fx = Math.sin(r), fz = Math.cos(r), lx = Math.cos(r), lz = -Math.sin(r), h0 = s.hits[0].c; return at([h0[0] - fx * back + lx * side, h0[1] - fz * back + lz * side], h, [h0[0] + fx * ahead, h0[1] + fz * ahead], lh, fov); };
const WL = process.argv.find((a) => a.startsWith('--wl='))?.slice(5) || 'ST008', PI = process.argv.find((a) => a.startsWith('--pillow='))?.slice(9) || 'ST003', LG = process.argv.find((a) => a.startsWith('--ledge='))?.slice(8) || 'ST014';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const errs = []; p.on('console', (m) => { if (m.type() === 'error' && !/vibrate/.test(m.text())) errs.push(m.text().slice(0, 300)); });
p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
const SH = [['1_windlip_' + WL, cam(WL, 13, 9, 2.6, 4, 1.0, 60)], ['2_pillow_stack_' + PI, cam(PI, 10, 7, 2.6, 12, 0.6, 60)], ['3_ledge_' + LG, cam(LG, 12, 9, 2.8, 6, 0.2, 60)]];
for (const [name, c] of SH) {
  await p.goto(`http://127.0.0.1:${port}/?map=glacier&hud=0&cam=${encodeURIComponent(c)}`);
  await p.waitForFunction(() => window.__shotReady || window.__ready, null, { timeout: 120000 }).catch(() => errs.push(name + ' not ready'));
  await p.waitForTimeout(4000);
  await p.evaluate(() => { const e = document.getElementById('fps'); if (e) e.style.display = 'none'; });
  await p.screenshot({ path: `${out}/${name}.png` });
  console.log(name, c);
}
// a rider in the air off the wind lip: respawn 30 m before the lip, 20 m/s, a tap at the lip, a frame at the top of the air
{
  const s = S(WL), h = s.hits[0], mid = h.lip[h.lip.length >> 1], r = h.rot * DEG, fx = Math.sin(r), fz = Math.cos(r);
  await p.goto(`http://127.0.0.1:${port}/?map=glacier&play=1&hud=0&drive=1`);
  await p.waitForFunction(() => window.__ready, null, { timeout: 120000 });
  await p.waitForTimeout(3000);
  const res = await p.evaluate(async ({ x, z, y, hd, lip, fx, fz }) => {
    const g = window.__game, rd = g.rider;
    rd.respawn('restart', { x, z, y, heading: hd });
    rd.speed = 20;
    const log = [];
    let popped = false, shot = 0;
    for (let i = 0; i < 900; i++) {
      window.__tick(1, { dt: 1 / 60, render: false });
      const along = (lip[0] - rd.x) * fx + (lip[1] - rd.z) * fz;
      if (!popped && along < 3.5 && rd.mode !== 'AIR') { window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' })); window.dispatchEvent(new KeyboardEvent('keyup', { key: ' ' })); popped = true; log.push('pop at ' + along.toFixed(1)); }
      if (rd.mode === 'AIR' && popped) { shot++; if (shot === 30) { window.__tick(1, { dt: 1 / 60, render: true }); log.push('air frame ' + rd.y.toFixed(1)); return { log, ok: true, mode: rd.mode, speed: rd.speed }; } }
    }
    return { log, ok: false, mode: rd.mode };
  }, { x: mid[0] - fx * 32, z: mid[1] - fz * 32, y: groundAt(mid[0] - fx * 32, mid[1] - fz * 32), hd: r, lip: mid, fx, fz });
  console.log('air', JSON.stringify(res));
  await p.waitForTimeout(500);
  await p.evaluate(() => { const e = document.getElementById('fps'); if (e) e.style.display = 'none'; });
  await p.screenshot({ path: `${out}/4_rider_in_the_air_off_${WL}.png` });
}
await b.close();
if (errs.length) { console.log('ERRORS', errs.slice(0, 8)); process.exitCode = 1; }
