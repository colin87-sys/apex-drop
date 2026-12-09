// Every collider of the chosen map (JJ_MAP) as { id: hash } by kind, and the snow and ground heights every 2 m along every guide it rides: what
// tests/mapSplit.test.mjs compares between THREE LINES and its two cut maps. Prints JSON.
import crypto from 'node:crypto';
const L = await import('../../src/park/layout.js');
const { snowAt, groundAt } = await import('../../src/park/terrain.js');
const h = (v) => crypto.createHash('sha1').update(JSON.stringify(v, (k, x) => (ArrayBuffer.isView(x) ? Array.from(x) : x))).digest('hex').slice(0, 16);
const by = (list, key = (o) => o.id, val = (o) => o) => Object.fromEntries(list.map((o) => [String(key(o)), h(val(o))]));
const out = {
  kickers: by(L.KICKERS),
  rails: by(L.RAILS, undefined, (r) => ({ pts: r.pts, r: r.r, rs: r.rs, gapTo: r.gapTo, targetAngle: r.targetAngle, alt: r.alt, role: r.role })),
  roofs: by(L.ROOFS, undefined, (r) => r.tri),
  meshes: by((await import('../../src/park/layout/threelines/index.js')).MESH_SURFACES, undefined, (s) => [s.x0, s.x1, s.z0, s.z1, s.tri]),
  solids: by((await import('../../src/park/layout/threelines/index.js')).SOLIDS3D, undefined, (s) => s.body.verts),
  obstacles: by((await import('../../src/park/layout/threelines/index.js')).OBSTACLES),
  heights: {},
};
for (const [k, pts] of Object.entries(L.LINES)) if (k !== 'main') {
  const hs = []; for (let i = 0; i < pts.length; i += 2) hs.push(snowAt(pts[i][0], pts[i][1]), groundAt(pts[i][0], pts[i][1]));
  out.heights[k] = h(hs);
}
process.stdout.write(JSON.stringify(out));
