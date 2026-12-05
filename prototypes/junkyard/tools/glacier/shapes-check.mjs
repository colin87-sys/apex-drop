// Height of each placeholder shape over the terrain (max, and on the centre line) and what stands in it: poles, rails.
process.env.JJ_MAP = 'glacier';
const L = await import('../../src/park/layout.js');
const T = await import('../../src/park/terrain.js');
const G = await import('../../src/park/layout/glacier/index.js');
const rows = [];
for (const p of L.PROFILES || []) {
  if (p.kind === 'pipe_wall') continue;
  let mx = 0; const o = p.profile;
  const r = o.rot * Math.PI / 180, sn = Math.sin(r), cs = Math.cos(r);
  for (let s = -40; s <= 40; s += 1) for (let u = -45; u <= 45; u += 1.5) { const x = o.c[0] + s * sn + u * cs, z = o.c[1] + s * cs - u * sn; mx = Math.max(mx, T.shapesAt(x, z)); }
  rows.push([p.id, +mx.toFixed(1)]);
}
console.log('shape max heights', JSON.stringify(rows));
let buried = [];
for (const q of L.POLES || []) { const h = T.shapesAt(q.px, q.pz); if (h > 0.05) buried.push([q.id, +h.toFixed(2)]); }
console.log('poles standing in shapes', JSON.stringify(buried));
let under = [];
for (const rl of L.RAILS) for (const p of rl.pts) { const g = T.groundAt(p[0], p[1]); if (p[2] < g - 0.3) under.push([rl.id, +(p[2] - g).toFixed(2)]); }
console.log('rail points >0.3 m under terrain', JSON.stringify(under));
