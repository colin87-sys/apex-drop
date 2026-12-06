// D20 stills in play mode (the gold zones exist only in the game scene, not the ?cam= look scenes): the rider is put 12 m before a rail's entry (the end opposite its exit), facing along it,
// and the game runs until the rider is grinding it; no HUD.   node tools/glacier/start-rail-shots.mjs <out dir> [--port 5199] [ids...]
import { createRequire } from 'node:module';
import fs from 'node:fs';
process.env.JJ_MAP = 'glacier';
const require = createRequire(new URL('../x.mjs', import.meta.url));
const { chromium } = require('playwright');
const L = await import('../../src/park/layout.js');
const out = process.argv[2] || 'shots', port = process.argv.includes('--port') ? process.argv[process.argv.indexOf('--port') + 1] : '5199';
const ids = process.argv.slice(3).filter((a) => /^[A-Z]/.test(a)); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; p.on('console', (m) => { if (m.type() === 'error' && !/vibrate/.test(m.text())) errs.push(m.text().slice(0, 300)); });
p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
await p.goto(`http://127.0.0.1:${port}/?map=glacier&hud=0&drive=1`);
await p.waitForFunction(() => window.__game && window.__tick, null, { timeout: 120000 });
await p.waitForTimeout(3000);
for (const id of ids) {
  const r = L.RAILS.find((x) => x.id === id), pts = r.pts, exit = r.exit === 'start' ? 0 : pts.length - 1, ent = exit ? 0 : pts.length - 1;
  const e = pts[ent], n = pts[ent ? 1 : pts.length - 2], dx = n[0] - e[0], dz = n[1] - e[1], l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
  // entering from the high end: the heading goes along the rail toward the exit
  const hx = r.exit === 'start' ? pts[1][0] - pts[0][0] : pts[pts.length - 2][0] - pts[pts.length - 1][0];
  void hx;
  const A = pts[ent], B = pts[exit], ddx = B[0] - A[0], ddz = B[1] - A[1], dl = Math.hypot(ddx, ddz), sx = A[0] - (ddx / dl) * 12, sz = A[1] - (ddz / dl) * 12, hd = Math.atan2(ddx, ddz);
  void ux; void uz;
  const res = await p.evaluate(async ([sx, sz, hd]) => {
    const g = window.__game, rd = g.rider; g.playing = true;
    const { groundAt } = await import('/src/park/terrain.js');
    rd.respawn('restart', { x: sx, z: sz, y: groundAt(sx, sz), heading: hd });
    let grind = false;
    for (let i = 0; i < 400 && !grind; i++) { window.__tick(1, { dt: 1 / 60, render: false }); grind = rd.mode === 'GRIND'; }
    let n = 0; // until the rider is in the gold zone at the exit end (then a few frames more, for the glow to settle)
    while (grind && rd.mode === 'GRIND' && !rd.railZone && n++ < 900) window.__tick(1, { dt: 1 / 60, render: false });
    for (let i = 0; i < 10; i++) window.__tick(1, { dt: 1 / 60, render: false });
    window.__tick(1, { dt: 1 / 60, render: true });
    return { grind, mode: rd.mode, zone: rd.railZone, rail: rd.grind?.q?.id };
  }, [sx, sz, hd]);
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${out}/rail_${id}.png` });
  console.log(id, r.kind, r.exit, JSON.stringify(res));
}
await b.close();
if (errs.length) { console.log('ERRORS', errs.slice(0, 8)); process.exitCode = 1; }
