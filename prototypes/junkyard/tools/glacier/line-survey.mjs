// D12: every run line sampled every 2 m; each stretch where the built ground stands more than 0.5 m above the bare terrain
// (groundAt - baseAt) is listed with the mesh or patch that makes it, plus the rails and obstacles within 2 m of the line.
//   node tools/glacier/line-survey.mjs [--json out.json]
process.env.JJ_MAP = 'glacier';
const L = await import('../../src/park/layout.js');
const T = await import('../../src/park/terrain.js');
const names = process.argv.includes('--lines') ? process.argv[process.argv.indexOf('--lines') + 1].split(',') : ['A', 'B', 'C', 'D', 'E', 'F', 'fall', 'sbx'];
const surf = [...L.MESH_SURFACES.map((m) => ({ id: m.id, box: [m.x0, m.x1, m.z0, m.z1], top: (x, z) => T.meshTopOf(m.id, x, z) })), ...L.PATCH_SURFACES.map((p) => ({ id: p.id, box: [p.x0, p.x1, p.z0, p.z1], top: (x, z) => T.patchTopOf(p.id, x, z) }))];
const res = {};
function densify(pts, step) { const o = []; let acc = 0; o.push([pts[0][0], pts[0][1], 0]); let s = 0; for (let i = 1; i < pts.length; i++) { const dx = pts[i][0] - pts[i - 1][0], dz = pts[i][1] - pts[i - 1][1], l = Math.hypot(dx, dz); for (let d = step - acc; d <= l; d += step) { o.push([pts[i - 1][0] + dx * d / l, pts[i - 1][1] + dz * d / l, s + d]); acc = l - d; } if (!o.length) acc += l; s += l; acc = (acc % step); } return o; }
for (const n of names) {
  const pts = L.LINES[n === 'A' ? 'A' : n]; if (!pts) continue;
  const dp = densify(pts, 2), stretches = []; let cur = null;
  for (const [x, z, s] of dp) {
    const h = T.groundAt(x, z) - T.baseAt(x, z);
    if (h > 0.5) {
      let id = null, best = -Infinity; for (const m of surf) if (x >= m.box[0] && x <= m.box[1] && z >= m.box[2] && z <= m.box[3]) { const t = m.top(x, z); if (t > best) { best = t; id = m.id; } }
      if (!cur || cur.id !== id) { cur = { id, s0: s, s1: s, z0: z, z1: z, x0: x, max: h }; stretches.push(cur); } else { cur.s1 = s; cur.z1 = z; cur.max = Math.max(cur.max, h); }
    } else cur = null;
  }
  const rails = new Set();
  for (const q of L.RAILS) for (const [x, z] of dp.filter((_, i) => i % 2 === 0)) { const near = q.pts.some((p) => Math.hypot(p[0] - x, p[1] - z) < 2.5); if (near) { rails.add(q.id); break; } }
  const obs = L.OBSTACLES.filter((o) => dp.some(([x, z]) => x > o.x0 - 2 && x < o.x1 + 2 && z > o.z0 - 2 && z < o.z1 + 2)).map((o) => o.id);
  res[n] = { length: dp.at(-1)[2], stretches, railsWithin2_5m: [...rails], obstacles: obs };
}
for (const [n, r] of Object.entries(res)) {
  console.log(`\n${n}: ${r.length.toFixed(0)} m, ${r.stretches.length} stretches over 0.5 m; rails within 2.5 m of a sample/vertex: ${r.railsWithin2_5m.join(' ') || '-'}; obstacle boxes: ${r.obstacles.join(' ') || '-'}`);
  for (const s of r.stretches) console.log(`  ${s.id}  s ${s.s0.toFixed(0)}-${s.s1.toFixed(0)}  pz ${s.z0.toFixed(0)}-${s.z1.toFixed(0)}  px ${s.x0.toFixed(0)}  max ${s.max.toFixed(2)} m`);
}
if (process.argv.includes('--json')) (await import('node:fs')).writeFileSync(process.argv[process.argv.indexOf('--json') + 1], JSON.stringify(res));
