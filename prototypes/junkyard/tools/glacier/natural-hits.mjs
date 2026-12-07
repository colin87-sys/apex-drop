// S4 (backcountry flow): natural hits found in the real terrain. Writes src/park/layout/glacier/data/natural.real.js (pure data). usage: node tools/glacier/natural-hits.mjs [--check] [--print]
// Method (PLAN S4): the height grid read on a 1 m map grid (hfAt, bilinear on the native 0.977 m raster), Gaussian blur sigma 2 m, profile curvature k < -0.035 per m, cells within 18 m of a kicker, jump, rail,
// pad or gate and 35 m of a hip, pipe, combo or snow body removed, and 25 m from the region edge; 8-connected components of 25 cells or more; a lip longer than SEG m is cut into pieces (each has its own fall line ).
// Needs process.env.JJ_MAP = 'glacier' (set here). Deterministic.
process.env.JJ_MAP = 'glacier';
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const L = await import('../../src/park/layout.js');
const { hfAt } = await import('../../src/park/heightfield.js');
const { RAILS_Q, railAt } = await import('../../src/sim/railQuery.js');
const { regionAt } = await import('../../src/park/layout/glacier/play.js');
const OUT = new URL('../../src/park/layout/glacier/data/natural.real.js', import.meta.url);
const DEG = 180 / Math.PI;
export const RULE = { sigma: 2, kMax: -0.028, minCells: 12, link: 1, shift: 3, clearFeature: 18, clearBody: 35, edge: 25, seg: 16, step: 4 };
export const WINDOW = { px0: -560, px1: -230, pz0: 700, pz1: 1262 }; // the backcountry: the shelf, the bowl and the tent (the park's own features take over from pz 1262)

export function findHits() {
  const { px0, px1, pz0, pz1 } = WINDOW, W = px1 - px0 + 1, H = pz1 - pz0 + 1, N = W * H;
  const at = (i, j) => hfAt(px0 + i, pz0 + j);
  const h0 = new Float64Array((W + 40) * (H + 40)); const W2 = W + 40;
  for (let j = -20; j < H + 20; j++) for (let i = -20; i < W + 20; i++) h0[(j + 20) * W2 + i + 20] = at(i, j);
  // separable gaussian blur
  const R = Math.ceil(3 * RULE.sigma), ker = []; let ks = 0;
  for (let d = -R; d <= R; d++) { const v = Math.exp(-(d * d) / (2 * RULE.sigma * RULE.sigma)); ker.push(v); ks += v; } for (let d = 0; d < ker.length; d++) ker[d] /= ks;
  const H2 = H + 40, tmp = new Float64Array(h0.length), bl = new Float64Array(h0.length);
  for (let j = 0; j < H2; j++) for (let i = 0; i < W2; i++) { let s = 0; for (let d = -R; d <= R; d++) { const ii = Math.min(W2 - 1, Math.max(0, i + d)); s += ker[d + R] * h0[j * W2 + ii]; } tmp[j * W2 + i] = s; }
  for (let j = 0; j < H2; j++) for (let i = 0; i < W2; i++) { let s = 0; for (let d = -R; d <= R; d++) { const jj = Math.min(H2 - 1, Math.max(0, j + d)); s += ker[d + R] * tmp[jj * W2 + i]; } bl[j * W2 + i] = s; }
  const B = (i, j) => bl[(j + 20) * W2 + i + 20];
  const k = new Float64Array(N);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const gx = (B(i + 1, j) - B(i - 1, j)) / 2, gz = (B(i, j + 1) - B(i, j - 1)) / 2;
    const hxx = B(i + 1, j) - 2 * B(i, j) + B(i - 1, j), hzz = B(i, j + 1) - 2 * B(i, j) + B(i, j - 1);
    const hxz = (B(i + 1, j + 1) - B(i + 1, j - 1) - B(i - 1, j + 1) + B(i - 1, j - 1)) / 4, g2 = gx * gx + gz * gz;
    k[j * W + i] = g2 < 1e-6 ? 0 : (hxx * gx * gx + 2 * hxz * gx * gz + hzz * gz * gz) / (g2 * Math.pow(1 + g2, 1.5));
  }
  // features to keep clear of
  const fpts = [], bpts = [];
  for (const q of L.KICKERS) { const hd = (q.rot || 0) / DEG; for (let d = -q.L; d <= (q.after || q.H || 0); d += 2) for (let w = -q.W / 2; w <= q.W / 2; w += 2) fpts.push([q.c[0] + Math.sin(hd) * d + Math.cos(hd) * w, q.c[1] + Math.cos(hd) * d - Math.sin(hd) * w]); }
  for (const q of RAILS_Q) for (let s = 0; s <= q.length; s += 2) { const p = railAt(q, s, {}); fpts.push([p.x, p.z]); }
  for (const p of L.POLES) fpts.push([p.px, p.pz]);
  for (const m of L.MESH_SURFACES) { const body = /^(LH|MH|UH|LB|MB|UB|UP|MP|LP|LC|MC|UC)\d+$/.test(m.id); for (let x = m.x0; x <= m.x1; x += 4) for (let z = m.z0; z <= m.z1; z += 4) (body ? bpts : fpts).push([x, z]); }
  const near = (x, z, pts, r) => { const r2 = r * r; for (const p of pts) { const dx = p[0] - x, dz = p[1] - z; if (dx * dx + dz * dz < r2) return true; } return false; };
  const mask = new Uint8Array(N), re = [0, 0];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    if (!(k[j * W + i] < RULE.kMax)) continue;
    { // thin to the ridge of the curvature across the lip: not larger than the cells 2 m either way along the fall line
      const gx = (B(i + 1, j) - B(i - 1, j)) / 2, gz = (B(i, j + 1) - B(i, j - 1)) / 2, gl = Math.hypot(gx, gz) || 1, ux = gx / gl, uz = gz / gl;
      let ok = true;
      for (const sg of [-2, 2]) { const ii = Math.round(i + ux * sg), jj = Math.round(j + uz * sg); if (ii >= 0 && jj >= 0 && ii < W && jj < H && k[jj * W + ii] < k[j * W + i]) ok = false; }
      if (!ok) continue;
    }
    const x = px0 + i, z = pz0 + j; regionAt(z, re);
    if (x < re[0] + RULE.edge || x > re[1] - RULE.edge) continue;
    if (near(x, z, fpts, RULE.clearFeature) || near(x, z, bpts, RULE.clearBody)) continue;
    mask[j * W + i] = 1;
  }
  if (process.env.DUMP) { for (let z = 996; z <= 1036; z += 2) { let row = z + ' '; for (let x = -450; x <= -400; x += 2) { const i = x - px0, j = z - pz0; row += mask[j * W + i] ? '#' : k[j * W + i] < RULE.kMax ? 'o' : '.'; } console.log(row); } }
  // components
  const seen = new Uint8Array(N), comps = [];
  for (let s = 0; s < N; s++) {
    if (!mask[s] || seen[s]) continue;
    const st = [s], cells = []; seen[s] = 1;
    while (st.length) { const c = st.pop(); cells.push(c); const ci = c % W, cj = (c / W) | 0; for (let dj = -RULE.link; dj <= RULE.link; dj++) for (let di = -RULE.link; di <= RULE.link; di++) { const ni = ci + di, nj = cj + dj; if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue; const n = nj * W + ni; if (mask[n] && !seen[n]) { seen[n] = 1; st.push(n); } } }
    if (cells.length >= RULE.minCells) comps.push(cells.map((c) => [px0 + (c % W), pz0 + ((c / W) | 0)]));
  }
  // per piece
  const recs = [];
  const fallAt = (x, z, r) => { const gx = (hfAt(x + r, z) - hfAt(x - r, z)) / (2 * r), gz = (hfAt(x, z + r) - hfAt(x, z - r)) / (2 * r); return [-gx, -gz]; };
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  for (const cells of comps) {
    // principal axis
    let mx = 0, mz = 0; for (const c of cells) { mx += c[0]; mz += c[1]; } mx /= cells.length; mz /= cells.length;
    let sxx = 0, szz = 0, sxz = 0; for (const c of cells) { const dx = c[0] - mx, dz = c[1] - mz; sxx += dx * dx; szz += dz * dz; sxz += dx * dz; }
    const ang = 0.5 * Math.atan2(2 * sxz, sxx - szz), ax = Math.sin(ang), az = Math.cos(ang);
    const t = cells.map((c) => (c[0] - mx) * ax + (c[1] - mz) * az), tmin = Math.min(...t), tmax = Math.max(...t);
    const nseg = Math.max(1, Math.ceil((tmax - tmin) / RULE.seg));
    for (let sgi = 0; sgi < nseg; sgi++) {
      const a = tmin + ((tmax - tmin) * sgi) / nseg, b = tmin + ((tmax - tmin) * (sgi + 1)) / nseg;
      const part = cells.filter((c, i) => t[i] >= a && (t[i] < b || (sgi === nseg - 1 && t[i] <= b)));
      if (part.length < RULE.minCells) continue;
      // the lip of a piece: its chord, the cells' own principal axis (a piece is short: it is straight enough; the cells may form parallel strands)
      let pmx = 0, pmz = 0; for (const c of part) { pmx += c[0]; pmz += c[1]; } pmx /= part.length; pmz /= part.length;
      let qxx = 0, qzz = 0, qxz = 0; for (const c of part) { const dx = c[0] - pmx, dz = c[1] - pmz; qxx += dx * dx; qzz += dz * dz; qxz += dx * dz; }
      const pa = 0.5 * Math.atan2(2 * qxz, qxx - qzz), pax = Math.sin(pa), paz = Math.cos(pa);
      let lo = 1e9, hi = -1e9; for (const c of part) { const tt = (c[0] - pmx) * pax + (c[1] - pmz) * paz; lo = Math.min(lo, tt); hi = Math.max(hi, tt); }
      const bins = new Map();
      for (const c of part) { const tt = (c[0] - pmx) * pax + (c[1] - pmz) * paz, bi = Math.round(tt / RULE.step), e = bins.get(bi) || [0, 0, 0]; e[0] += c[0]; e[1] += c[1]; e[2]++; bins.set(bi, e); }
      let lip = [...bins.entries()].sort((p, q) => p[0] - q[0]).map(([, e]) => [+(e[0] / e[2]).toFixed(1), +(e[1] / e[2]).toFixed(1)]);
      if (lip.length < 2) lip = [[+(pmx + pax * lo).toFixed(1), +(pmz + paz * lo).toFixed(1)], [+(pmx + pax * hi).toFixed(1), +(pmz + paz * hi).toFixed(1)]];
      const cx = pmx, cz = pmz;
      const len = Math.max(RULE.step, hi - lo);
      // fall direction at the 12 m scale, perpendicular to the lip's axis, pointing the way the ground falls
      let [fx, fz] = fallAt(cx, cz, 12); const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
      // the curvature ridge lies past the point where a rider at speed leaves the snow (measured: 3 to 5 m at 19 m/s): the lip line sits RULE.shift m uphill of the ridge, where a tap should come
      for (const q of lip) { q[0] = +(q[0] - fx * RULE.shift).toFixed(1); q[1] = +(q[1] - fz * RULE.shift).toFixed(1); }
      const f40 = fallAt(cx, cz, 40), off = Math.abs(wrap(Math.atan2(fx, fz) - Math.atan2(f40[0], f40[1]))) * DEG;
      const hh = (d) => hfAt(cx + fx * d, cz + fz * d);
      const above = Math.atan((hh(-12) - hh(-3)) / 9) * DEG, below = Math.atan((hh(3) - hh(12)) / 9) * DEG, drop = hh(0) - hh(15);
      const size = drop < 3 ? 'S' : drop <= 8 ? 'M' : 'L';
      let kind = null;
      if (above <= 8 && below >= 35 && drop >= 8) kind = 'cornice';
      else if (below >= 35 && drop >= 8) kind = 'drop';
      else if (off >= 50 && drop >= 2) kind = 'sidehit';
      else if (above <= -2 && drop >= 2 && drop <= 8) kind = 'windlip';
      else if (below - above >= 15 && drop >= 3) kind = 'roller';
      if (process.env.REJ && !kind) console.log('rejected', cx.toFixed(0), cz.toFixed(0), 'a', above.toFixed(1), 'b', below.toFixed(1), 'drop', drop.toFixed(1), 'off', off.toFixed(0), 'n', part.length);
      if (!kind) continue;
      recs.push({ kind, size, c: [+cx.toFixed(1), +cz.toFixed(1)], rot: +(Math.atan2(fx, fz) * DEG).toFixed(1), len: +len.toFixed(0), slopeAbove: +above.toFixed(1), slopeBelow: +below.toFixed(1), drop: +drop.toFixed(1), faces: +off.toFixed(0), lip });
    }
  }
  recs.sort((p, q) => p.c[1] - q.c[1] || p.c[0] - q.c[0]);
  recs.forEach((r, i) => { r.id = 'NH' + String(i + 1).padStart(3, '0'); });
  return recs;
}

export const ANCHORS = [ // PLAN 2.3 (map px, pz)
  ['cornice', -512, 1026], ['drop', -424, 1047], ['roller', -362, 936], ['shelf roller', -412, 870], ['shelf roller', -398, 851], ['shelf roller', -421, 857], ['wind lip', -434, 858],
  ['bowl roller', -325, 1118], ['bowl roller', -332, 1124], ['tent wind lip', -315, 1185], ['wind lip', -347, 1203],
];
const fmt = (r) => `{ id: '${r.id}', kind: '${r.kind}', size: '${r.size}', c: [${r.c}], rot: ${r.rot}, len: ${r.len}, slopeAbove: ${r.slopeAbove}, slopeBelow: ${r.slopeBelow}, drop: ${r.drop}, faces: ${r.faces}, grade: 'DERIVED', approx: true, lip: ${JSON.stringify(r.lip)} }`;
export function render(recs) {
  const rule = `lip = profile curvature under ${RULE.kMax} per m on a 1 m grid blurred ${RULE.sigma} m; clear of features ${RULE.clearFeature} m, bodies ${RULE.clearBody} m, region edge ${RULE.edge} m; pieces of at most ${RULE.seg} m`;
  return `// S4 (backcountry flow): natural hits derived from the real heightmap. Generated by tools/glacier/natural-hits.mjs: do not edit.
// Map frame (px, pz). rot: map degrees of travel over the lip (the way the ground falls); lip: the lip line, ${RULE.step} m steps. grade DERIVED, approx: not records of the game's data, found in its terrain.
export const NATURAL_RULE = ${JSON.stringify(rule)};
export const NATURAL_MANIFEST = { cls: 'NAT', grade: 'DERIVED', approx: true, status: 'built', reason: NATURAL_RULE };
export const NATURAL = [
${recs.map((r) => '  ' + fmt(r)).join(',\n')},
];
`;
}
if (process.argv[1] && process.argv[1].endsWith('natural-hits.mjs')) {
  const recs = findHits(), txt = render(recs);
  const by = {}; for (const r of recs) by[r.kind + '/' + r.size] = (by[r.kind + '/' + r.size] || 0) + 1;
  console.log(`${recs.length} hits`, JSON.stringify(by), `${(txt.length / 1024).toFixed(1)} KB`);
  for (const [n, px, pz] of ANCHORS) { let best = null, bd = 1e9; for (const r of recs) for (const p of r.lip) { const d = Math.hypot(p[0] - px, p[1] - pz); if (d < bd) { bd = d; best = r; } } console.log(`anchor ${n} (${px}, ${pz}): ${best ? best.id + ' ' + best.kind + ' ' + best.size : '-'} at ${bd.toFixed(1)} m`); }
  if (process.argv.includes('--print')) for (const r of recs) console.log(r.id, r.kind, r.size, r.c.join(','), 'rot', r.rot, 'len', r.len, 'a/b', r.slopeAbove, r.slopeBelow, 'drop', r.drop, 'off', r.faces);
  if (!process.argv.includes('--check')) { writeFileSync(OUT, txt); console.log('wrote', OUT.pathname, 'sha', createHash('sha1').update(txt).digest('hex').slice(0, 10)); }
}
