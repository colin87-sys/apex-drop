// Phone-portrait (390x844) stills of a map at the start and at every zone / feature group: JJ_MAP=<junkyard|glacier|indy540> node tools/realmap/visual-shots.mjs <out dir> [--port 5199]
// (a dev server must run: npx vite --port 5199)
import { createRequire } from 'node:module';
import fs from 'node:fs';
const MAP = process.env.JJ_MAP || 'junkyard';
const require = createRequire(new URL('../x.mjs', import.meta.url));
const { chromium } = require('playwright');
const L = await import('../../src/park/layout.js');
const out = process.argv[2] || 'shots', port = process.argv.includes('--port') ? process.argv[process.argv.indexOf('--port') + 1] : '5199';
fs.mkdirSync(out, { recursive: true });
const DEG = Math.PI / 180, f1 = (v) => +v.toFixed(2);
const at = (c, h, l, lh, fov = 70) => `at:${f1(c[0])},${h},${f1(c[1])},${f1(l[0])},${lh},${f1(l[1])},${fov}`;
const view = (c, hd = 0, back = 20, side = 4, h = 5, fov = 75) => { const s = Math.sin(hd), co = Math.cos(hd); return at([c[0] - s * back + co * side, c[1] - co * back - s * side], h, [c[0], c[1]], 1, fov); };
const SH = [];
const S = L.PARK.SPAWN;
SH.push(['00_start', at([S.px, S.pz - 6], 2.6, [S.px + Math.sin(S.heading || 0) * 10, S.pz + 14], 1, 75)]);
for (const z of L.ZONES) { const a = Math.max(z.pz[0], S.pz), b = Math.min(z.pz[1], L.FINISH.pz || 1e9); if (b <= a) continue; const m = (a + b) / 2; SH.push([`zone_${z.name}`, at([S.px * 0 + 0, m - 25], 7, [0, m + 15], 0, 75)]); }
const seen = new Set();
const feat = (id, c, hd = 0, back = 20, side = 4, h = 5, fov = 75) => { if (!seen.has(id)) { seen.add(id); SH.push([`f_${id}`, view(c, hd, back, side, h, fov)]); } };
const ks = L.KICKERS.slice().sort((a, b) => a.c[1] - b.c[1]);
for (const k of ks.filter((_, i) => i % Math.max(1, Math.floor(ks.length / 6)) === 0 || false).slice(0, 8)) feat(k.id, k.c, k.rot * DEG, 20, 5, 5);
if (MAP === 'indy540') {
  for (const k of ks.filter((k) => /AJ|JUMP|PK03|PK10|PK14/.test(k.id))) feat(k.id, k.c, k.rot * DEG, 22, 6, 5);
  const grp = new Map();
  for (const r of L.ROOFS) { const k = r.id.split('.')[0]; const s = r.surface; if (!s) continue; const g = grp.get(k) || { id: k, x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }; g.x0 = Math.min(g.x0, s.x0); g.x1 = Math.max(g.x1, s.x1); g.z0 = Math.min(g.z0, s.z0); g.z1 = Math.max(g.z1, s.z1); grp.set(k, g); }
  const pick = (re, n) => [...grp.values()].filter((g) => re.test(g.id) && g.z1 > -600 && g.z0 < 1400).sort((a, b) => (a.z0 + a.z1) - (b.z0 + b.z1)).filter((_, i, a) => i % Math.max(1, Math.ceil(a.length / n)) === 0).slice(0, n);
  for (const [re, n] of [[/^SN-/, 3], [/^BR/, 2], [/^BX/, 2], [/^ST/, 1], [/^PANEL/, 1], [/^BIGX/, 1], [/^BALL/, 1], [/^PL/, 2], [/^RK/, 2], [/^GATE/, 3], [/^LIFT/, 2], [/^PROP/, 5]]) for (const g of pick(re, n)) feat(g.id, [(g.x0 + g.x1) / 2, (g.z0 + g.z1) / 2], 0, 26, 6, 7, 75);
  for (const r of L.RAILS.filter((_, i) => i % 7 === 0).slice(0, 4)) { const p = r.pts[0]; feat(r.id, [p[0], p[2]], 0, 14, 3, 4, 75); }
  const fe = L.FENCES?.[0] || null; const sf = L.SOFTS.find((s) => /net/.test(s.name)); if (sf?.body?.c) feat('net', [sf.body.c[0], sf.body.c[2]], 0, 16, 3, 4, 75);
  feat('finish', [0, L.FINISH.pz], 0, 40, 10, 7, 70);
} else {
  for (const r of L.RAILS.filter((_, i) => i % 5 === 0).slice(0, 3)) { const p = r.pts?.[0] || r.a; if (p) feat(r.id, [p[0], p[2] ?? p[1]], 0, 14, 3, 4, 75); }
}
if (process.env.CAMS) { SH.length = 0; SH.push(...JSON.parse(fs.readFileSync(process.env.CAMS, 'utf8'))); } // CAMS=file.json: [[name, cam], ...] instead of the default set
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
const errs = []; p.on('console', (m) => { if (m.type() === 'error' && !/vibrate/.test(m.text())) errs.push(m.text().slice(0, 300)); });
p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
for (const [name, cam] of SH) {
  await p.goto(`http://127.0.0.1:${port}/?map=${MAP}&hud=0&cam=${encodeURIComponent(cam)}`);
  await p.waitForFunction(() => window.__shotReady || window.__ready, null, { timeout: 150000 }).catch(() => errs.push(name + ' not ready'));
  await p.waitForTimeout(3500);
  await p.evaluate(() => { const e = document.getElementById('fps'); if (e) e.style.display = 'none'; });
  await p.screenshot({ path: `${out}/${MAP}_${name}.png` });
  console.log(name);
}
await b.close();
if (errs.length) { console.log('ERRORS', errs.slice(0, 8)); process.exitCode = 1; }
