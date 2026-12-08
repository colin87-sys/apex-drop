// The glacier's playable region (play layer): where features, run lines and gates are, plus a margin; the rest is dead space (no feature within MARGIN m, on no run line).
// Prints the keys (pz, left, right) that go into src/park/layout/glacier/play.js (REGION) and the dead-space share. usage: node tools/glacier/play-region.mjs [--check]
process.env.JJ_MAP = 'glacier';
const L = await import('../../src/park/layout.js');
const { RAILS_Q, railAt } = await import('../../src/sim/railQuery.js');
const MARGIN = +(process.env.MARGIN || 60), STEP = 20, WIN = 60;
const pts = [];
for (const k of L.KICKERS) { const hd = k.rot * Math.PI / 180; for (const d of [-k.L, 0, k.after || 0]) pts.push([k.c[0] + Math.sin(hd) * d, k.c[1] + Math.cos(hd) * d]); }
for (const q of RAILS_Q) for (let s = 0; s <= q.length; s += 3) { const p = railAt(q, s, {}); pts.push([p.x, p.z]); }
for (const m of L.MESH_SURFACES.filter((m) => /^(LH|MH|LB|MB|UB|UP|MP|LP|LC)\d+$/.test(m.id))) for (let x = m.x0; x <= m.x1; x += 6) for (let z = m.z0; z <= m.z1; z += 6) pts.push([x, z]);
for (const n of ['A', 'B', 'C', 'D', 'E', 'fall', 'sbx', ...(L.LINES.V ? ['V'] : [])]) for (const p of L.LINES[n]) pts.push([p[0], p[1]]); // (F is a fragment from the lift top into the right bound: no)
for (const p of L.POLES) pts.push([p.px, p.pz]);
for (const s of L.LIFT.stations) pts.push([s.px, s.pz]);
const K = L.LIMIT_KEYS, lerp = (a, b, t) => a + (b - a) * t;
const band = (z) => { let i = 0; while (i + 2 < K.pz.length && z > K.pz[i + 1]) i++; const t = Math.max(0, Math.min(1, (z - K.pz[i]) / (K.pz[i + 1] - K.pz[i]))); return [lerp(K.left[i], K.left[i + 1], t), lerp(K.right[i], K.right[i + 1], t)]; };
const rows = [];
for (let z = K.pz[0]; z <= K.pz[K.pz.length - 1]; z += STEP) {
  let lo = Infinity, hi = -Infinity;
  for (const [x, pz] of pts) if (Math.abs(pz - z) <= WIN + MARGIN) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
  const [bl, br] = band(z);
  rows.push([z, Math.max(bl, lo - MARGIN), Math.min(br, hi + MARGIN)]);
}
// keys every 60 m: the outer envelope of the rows in the 60 m around each key (the polygon always contains the dense one)
const zs = new Set(); for (let z = K.pz[0]; z <= K.pz[K.pz.length - 1] + 1e-6; z += 60) zs.add(z); for (const z of K.pz) zs.add(z); // (and the band's own break points, so the clip to the band is exact)
const keys = [];
for (const z of [...zs].sort((a, b) => a - b)) {
  const near = rows.filter((r) => Math.abs(r[0] - z) <= 40), [bl, br] = band(z);
  keys.push([z, Math.round(Math.max(bl, Math.min(...near.map((r) => r[1])))), Math.round(Math.min(br, Math.max(...near.map((r) => r[2]))))]);
}
// cliff guard (S1): no point of the left edge (the polyline between the keys, every 4 m) within 15 m of ground steeper than 45 degrees that faces away from the park
// (bearing 140..230). A failing key is pulled in by 5 m (toward the right) until the edge is clear; the line V points must stay inside the region by 20 m.
const { cliffDistance } = await import('./cliff-guard.mjs');
const CLEAR = 15;
const GUARD = [700, 1190]; // the opened backcountry (the old edge elsewhere is not this guard's business)
const edgeFails = (ks) => { const bad = new Set(); for (let i = 0; i + 1 < ks.length; i++) { if (ks[i][0] < GUARD[0] || ks[i + 1][0] > GUARD[1]) continue; const [z0, l0] = ks[i], [z1, l1] = ks[i + 1], n = Math.max(1, Math.ceil(Math.hypot(z1 - z0, l1 - l0) / 4)); for (let j = 0; j <= n; j++) { const t = j / n; if (cliffDistance(l0 + (l1 - l0) * t, z0 + (z1 - z0) * t, CLEAR) < CLEAR) { bad.add(i); bad.add(i + 1); } } } return bad; };
const lk = keys.map((k) => [k[0], k[1]]);
for (let it = 0; it < 80; it++) { const bad = edgeFails(lk); if (!bad.size) break; for (const i of bad) lk[i][1] += 5; }
let pulled = 0; keys.forEach((k, i) => { if (lk[i][1] !== k[1]) { pulled++; k[1] = lk[i][1]; } });
if (L.LINES.V) for (const [x, z] of L.LINES.V) { const k = keys.findIndex((q, i) => i + 1 < keys.length && z <= keys[i + 1][0] && z >= q[0]); const a = keys[k], b = keys[k + 1] || a, t = b[0] === a[0] ? 0 : (z - a[0]) / (b[0] - a[0]); const left = a[1] + (b[1] - a[1]) * t; if (x - left < 20) console.log(`WARNING: line V point (${x}, ${z}) is only ${(x - left).toFixed(1)} m inside the left edge ${left.toFixed(1)}`); }
console.log(`cliff guard: ${pulled} left keys pulled in`);
const area = (f) => { let a = 0; for (let i = 0; i + 1 < f.length; i++) a += ((f[i][2] - f[i][1]) + (f[i + 1][2] - f[i + 1][1])) / 2 * (f[i + 1][0] - f[i][0]); return a; };
const bandKeys = keys.map(([z]) => [z, ...band(z)]);
console.log('pz   :', JSON.stringify(keys.map((k) => k[0])));
console.log('left :', JSON.stringify(keys.map((k) => k[1])));
console.log('right:', JSON.stringify(keys.map((k) => k[2])));
console.log(`region ${(area(keys) / 1e4).toFixed(1)} ha of the band's ${(area(bandKeys) / 1e4).toFixed(1)} ha: dead space ${(100 - 100 * area(keys) / area(bandKeys)).toFixed(0)}%`);
