// TRAIL map (plan, PR 1): a top-down picture of each line: the path, its features, the side options, the stretches that are not plain snow, the drift tracks of the
// census and the leave zones. Later PRs add the trail pieces to the same picture (lane, paint, banners, fences, forks).
//   node tools/trail/map.mjs <map> [line ...] --out dir [--census file] [--pieces]     writes <line>.svg and <line>.png (PNG through headless Chromium)
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { loadMap } from './maps.mjs';

/** The picture of one line as an SVG string. north is up; px east is right. */
export function trailMapSVG(T, census, line, { pieces = false, width = 1600 } = {}) {
  const G = T.graph.lines[line], R = G.R, I = T.input;
  const pts = [], add = (x, z) => pts.push([x, z]);
  for (let i = 0; i < R.n; i++) add(R.x[i], R.z[i]);
  const C = census?.lines?.[line];
  for (const r of C?.runs || []) for (const p of r.track || []) add(p[0], p[1]);
  for (const f of [...G.features, ...G.options]) { add(...f.entry); add(...f.exit); }
  const pad = 40; let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  x0 -= pad; x1 += pad; z0 -= pad; z1 += pad;
  const sc = width / (x1 - x0), H = Math.round((z1 - z0) * sc), X = (x) => ((x - x0) * sc).toFixed(1), Z = (z) => ((z1 - z) * sc).toFixed(1);
  const poly = (a) => a.map(([x, z]) => `${X(x)},${Z(z)}`).join(' ');
  const o = [`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${H}" viewBox="0 0 ${width} ${H}"><rect width="100%" height="100%" fill="#eef3f8"/>`];
  // 100 m grid
  for (let x = Math.ceil(x0 / 100) * 100; x < x1; x += 100) o.push(`<line x1="${X(x)}" y1="0" x2="${X(x)}" y2="${H}" stroke="#d5dde6"/><text x="${+X(x) + 3}" y="12" font-size="11" fill="#8a97a6">${x}</text>`);
  for (let z = Math.ceil(z0 / 100) * 100; z < z1; z += 100) o.push(`<line x1="0" y1="${Z(z)}" x2="${width}" y2="${Z(z)}" stroke="#d5dde6"/><text x="3" y="${+Z(z) - 3}" font-size="11" fill="#8a97a6">${z}</text>`);
  const lp = []; for (let i = 0; i < R.n; i++) lp.push([R.x[i], R.z[i]]);
  o.push(`<polyline points="${poly(lp)}" fill="none" stroke="${G.hex}" stroke-width="3"/>`);
  // the non-snow stretches (ramp, flight, rail, deck) in navy over the path
  for (const [a, b] of G.noLane) o.push(`<polyline points="${poly(lp.slice(Math.floor(a), Math.ceil(b) + 1))}" fill="none" stroke="#1b1f3b" stroke-width="5" stroke-opacity="0.55"/>`);
  // metre marks every 100 m
  for (let s = 100; s < G.len; s += 100) { const i = Math.round(s); o.push(`<circle cx="${X(R.x[i])}" cy="${Z(R.z[i])}" r="3.5" fill="#fff" stroke="#1b1f3b"/><text x="${+X(R.x[i]) + 6}" y="${+Z(R.z[i]) - 6}" font-size="12" fill="#1b1f3b">${s} m</text>`); }
  // features: kickers as a ramp-to-landing bar, rails as their polyline; options paler
  const feat = (f, main) => {
    const col = main ? '#1b1f3b' : '#6f7b8c';
    if (f.kind === 'kicker') o.push(`<line x1="${X(f.entry[0])}" y1="${Z(f.entry[1])}" x2="${X(f.exit[0])}" y2="${Z(f.exit[1])}" stroke="${col}" stroke-width="${main ? 4 : 2.5}" stroke-linecap="round"/><circle cx="${X(f.lip[0])}" cy="${Z(f.lip[1])}" r="3" fill="${col}"/>`);
    else o.push(`<line x1="${X(f.entry[0])}" y1="${Z(f.entry[1])}" x2="${X(f.exit[0])}" y2="${Z(f.exit[1])}" stroke="${col}" stroke-width="${main ? 4 : 2.5}" stroke-dasharray="6 3"/>`);
    o.push(`<text x="${+X(f.entry[0]) + 4}" y="${+Z(f.entry[1]) + 12}" font-size="10" fill="${col}">${String(f.id).split('-').pop()}${f.reach < 0.6 && !main ? ' (no reach)' : ''}</text>`);
  };
  const byId = Object.fromEntries(I.features.map((f) => [f.id, f]));
  for (const f of G.options) feat({ ...f, ...byId[f.id], reach: f.reach }, false);
  for (const f of G.features) feat({ ...f, ...byId[f.id], reach: 1 }, true);
  // the census: every drift track and the end of every run over the leave distance
  for (const r of C?.runs || []) {
    if (!r.track || !r.track.length) continue;
    const f = byId[r.feature], col = r.steer === 0 ? '#d4351c' : r.steer > 0 ? '#e08a00' : '#7a3fd0';
    const n = G.nodes.find((q) => q.id === r.feature), i = Math.min(R.n - 1, Math.round(n ? n.exit + 2 : 0));
    o.push(`<polyline points="${poly([[R.x[i], R.z[i]], ...r.track])}" fill="none" stroke="${col}" stroke-width="1.4" stroke-opacity="0.8"/>`);
    if (r.dist > T.P.census.leaveDist) o.push(`<circle cx="${X(r.end[0])}" cy="${Z(r.end[1])}" r="4" fill="${col}"/>`);
    void f;
  }
  if (pieces) {
    const pc = T.pieces[line], hex = G.hex, W = (m) => (m * sc).toFixed(1);
    for (const l of pc.lane || []) o.push(`<polyline points="${poly(l.pts)}" fill="none" stroke="#9db3cc" stroke-opacity="0.35" stroke-width="${W(T.P.lane.width)}" stroke-linecap="butt"/>`);
    const seg = (a, b, col, w) => o.push(`<line x1="${X(a[0])}" y1="${Z(a[1])}" x2="${X(b[0])}" y2="${Z(b[1])}" stroke="${col}" stroke-width="${w}"/>`);
    for (let i = 0; i < (pc.dashes || []).length; i += 4) seg([pc.dashes[i], pc.dashes[i + 1]], [pc.dashes[i + 2], pc.dashes[i + 3]], hex, 2);
    for (const b of pc.bars || []) seg(b.a, b.b, hex, 2.5);
    for (const c of pc.chevrons || []) seg(c.a, c.b, hex, 2);
    for (const g of pc.gates || []) o.push(`<circle cx="${X(g.x)}" cy="${Z(g.z)}" r="2.2" fill="${hex}" stroke="#1b1f3b" stroke-width="0.6"/>`);
    for (const b of pc.banners || []) o.push(`<rect x="${+X(b.x) - 3.5}" y="${+Z(b.z) - 3.5}" width="7" height="7" fill="${b.hex}" stroke="#1b1f3b" stroke-width="1.2"/>`);
    for (const b of pc.boards || []) o.push(`<polygon points="${+X(b.x) - 3},${+Z(b.z) + 3} ${+X(b.x) + 3},${+Z(b.z) + 3} ${X(b.x)},${+Z(b.z) - 4}" fill="#ffd24a" stroke="#1b1f3b" stroke-width="0.8"/>`);
    for (const f of pc.fences || []) { const pp = f.posts.filter(Boolean); o.push(`<polyline points="${poly(pp)}" fill="none" stroke="#1b1f3b" stroke-width="2" stroke-dasharray="3 2"/>`); }
    for (const f of pc.forks || []) for (const o of f.options) for (const d of [o.out, o.back]) for (let i = 0; i < d.length; i += 4) seg([d[i], d[i + 1]], [d[i + 2], d[i + 3]], '#e88a2e', 1.8);
    for (const r of pc.returns || []) for (let i = 0; i < r.dashes.length; i += 4) seg([r.dashes[i], r.dashes[i + 1]], [r.dashes[i + 2], r.dashes[i + 3]], '#b58bd0', 1.6);
  }
  const s = G.len;
  o.push(`<text x="10" y="${H - 28}" font-size="14" fill="#1b1f3b" font-weight="700">${G.name} (${line}) ${s} m. Navy: ramp, flight, rail or deck. Dots: where a rider who lets go for ${T.P.census.letGo} s ends over ${T.P.census.leaveDist} m off (red: no steer, orange: 30% right, purple: 30% left)</text></svg>`);
  return o.join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2), arg = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
  const map = args[0] || 'threelines', out = arg('--out', 'trailmap'), censusFile = arg('--census', null);
  const M = await loadMap(map), T = M.adapter.getTrail();
  const census = censusFile ? JSON.parse(fs.readFileSync(censusFile, 'utf8')) : null;
  const lines = args.slice(1).filter((a) => M.lines.includes(a)); if (!lines.length) lines.push(...M.lines);
  fs.mkdirSync(out, { recursive: true });
  const require = createRequire(new URL('../x.mjs', import.meta.url)); const { chromium } = require('playwright');
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  for (const line of lines) {
    const svg = trailMapSVG(T, census, line, { pieces: args.includes('--pieces') });
    fs.writeFileSync(`${out}/${line}.svg`, svg);
    const w = +svg.match(/width="(\d+)"/)[1], h = +svg.match(/height="(\d+)"/)[1];
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.setContent(`<body style="margin:0">${svg}</body>`); await p.screenshot({ path: `${out}/${line}.png` }); await p.close();
    console.log('wrote', `${out}/${line}.png`);
  }
  await b.close();
}
