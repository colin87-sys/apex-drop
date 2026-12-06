// What stands in the snow shapes (D6: every shape is a mesh surface): poles and rail points under or inside a mesh top.
process.env.JJ_MAP = 'glacier';
const L = await import('../../src/park/layout.js');
const T = await import('../../src/park/terrain.js');
const rows = [];
for (const m of L.MESH_SURFACES) rows.push([m.id, m.n]);
console.log('mesh surfaces', rows.length, 'triangles', rows.reduce((a, r) => a + r[1], 0));
const buried = [];
for (const q of L.POLES || []) { const h = T.shapesAt(q.px, q.pz); if (h > 0.05) buried.push([q.id, +h.toFixed(2)]); }
console.log('poles standing in a mesh', JSON.stringify(buried));
const under = [];
for (const rl of L.RAILS) for (const p of rl.pts) { const g = T.groundAt(p[0], p[1]); if (p[2] < g - 0.3) under.push([rl.id, +(p[2] - g).toFixed(2)]); }
console.log('rail points >0.3 m under the ground', JSON.stringify(under));
