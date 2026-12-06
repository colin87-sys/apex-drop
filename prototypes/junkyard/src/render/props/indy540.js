// 540 INDY's own dressing, in the code-made flat colours of the other maps (PropBuilder). Terrain-class surfaces (the kickers, the jump, the quarter) are drawn by
// the snow tiles; here are the things the tiles do not hold: the roof bodies (elevated snow, bridges, boxes, stairs, the ball), every solid (oblique boxes, hulls,
// poles), the soft objects (nets, flags, fence panels), the paint stamps and the markers. One builder per 160 m of pz so a region out of view is culled whole.
// No third-party artwork, no logos: shapes from the spec's colliders only.
import * as THREE from 'three';
import { PropBuilder, lin } from './builder.js';
import { ROOFS, SOLIDS3D, SOFTS, STAMP_LINES, MARKERS, FLAGS } from '../../park/layout.js';
import { snowAt } from '../../park/terrain.js';
import { BOX_FACES } from '../../park/layout/indy540/build.js';
import { obbCorners } from '../../sim/convex.js';

const COL = { snow: '#EAF0FA', box: '#8C93A3', stair: '#B9C0CE', ball: '#F2A33A', solid: '#5d626c', over: '#2F6DB5', net: '#F26B1D', flag: '#D8332A', fence: '#F2A33A', pole: '#2c2f36', paint: '#E0359E', lift: '#F26B1D' };
const m = (hex, o = {}) => ({ colour: lin(hex), rust: 0, chip: 0.12, cap: 0, ink: false, ...o });

/** Triangles [x, y, z] (map frame) to a flat-shaded geometry in world axes (x, y, -z). */
function geo(tri) {
  const n = tri.length, pos = new Float32Array(n);
  for (let i = 0; i < n; i += 3) { pos[i] = tri[i]; pos[i + 1] = tri[i + 1]; pos[i + 2] = -tri[i + 2]; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
const triOf = (verts, idx) => { const t = []; for (const i of idx) t.push(verts[i][0], verts[i][1], verts[i][2]); return t; };
const meanZ = (t) => { let z = 0, n = 0; for (let i = 2; i < t.length; i += 3) { z += t[i]; n++; } return n ? z / n : 0; };
/** Split a big triangle list by 160 m bins of pz so far regions are culled. */
function bins(tri) {
  const out = new Map();
  for (let i = 0; i + 8 < tri.length; i += 9) {
    const k = Math.floor((tri[i + 2] + tri[i + 5] + tri[i + 8]) / 3 / 160);
    let a = out.get(k); if (!a) out.set(k, a = []);
    for (let j = 0; j < 9; j++) a.push(tri[i + j]);
  }
  return out;
}
const solidTri = (o) => {
  const b = o.body;
  if (b?.shape === 'obb') return triOf(obbCorners(b), BOX_FACES);
  if (b?.shape === 'hull') return Array.from(b.tv);
  return null;
};

export function buildIndyProps() {
  const builders = {};
  const pick = (z) => (builders[`indy:${Math.floor(z / 160)}`] ||= new PropBuilder());
  const draw = (tri, hex, o = {}) => { for (const [k, a] of bins(tri)) pick(k * 160 + 80).add(geo(a), m(hex, o)); };
  for (const r of ROOFS) if (r.tri) draw(Array.from(r.tri), r.solid ? (/^ST/.test(r.id) ? COL.stair : /^BA|^BALL/.test(r.id) ? COL.ball : COL.box) : COL.snow, r.solid ? { cap: 0.4, ink: true } : {});
  for (const s of SOLIDS3D) {
    if (s.extra?.ceil) continue; // a ceiling is the roof's own surface seen from below: collision only
    if (s.shape === 'sphere' || s.body?.shape === 'capsule') {
      const b = s.body;
      if (s.shape === 'sphere') { const g = new THREE.SphereGeometry(s.r, 32, 16); g.translate(s.c[0], s.c[1], -s.c[2]); pick(s.c[2]).add(g, m(COL.ball, { ink: true })); }
      else if (b) pick(b.a[2]).rod(new THREE.Vector3(b.a[0], b.a[1], -b.a[2]), new THREE.Vector3(b.b[0], b.b[1], -b.b[2]), b.r, m(COL.pole, { ink: true }), 6);
      continue;
    }
    const t = solidTri(s);
    if (t) draw(t, s.cls === 'overhead' ? COL.over : COL.solid, { cap: 0.3, ink: true });
  }
  for (const s of SOFTS) { const t = solidTri(s); if (t) draw(t, /flag/.test(s.name) ? COL.flag : /net/.test(s.name) ? COL.net : COL.fence, { sway: 0.4 }); }
  for (const l of STAMP_LINES) for (const [a, b] of l.conn || []) {
    const p = l.nodes[a], q = l.nodes[b]; if (!p || !q) continue;
    const dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz) || 1, nx = -dz / L * 0.1, nz = dx / L * 0.1, y0 = snowAt(p[0], p[1]) + 0.07, y1 = snowAt(q[0], q[1]) + 0.07;
    const t = [p[0] + nx, y0, p[1] + nz, p[0] - nx, y0, p[1] - nz, q[0] - nx, y1, q[1] - nz, p[0] + nx, y0, p[1] + nz, q[0] - nx, y1, q[1] - nz, q[0] + nx, y1, q[1] + nz];
    pick(p[1]).add(geo(t), m(COL.paint, { chip: 0.05 }));
  }
  for (const k of MARKERS) { const y = snowAt(k.px, k.pz); pick(k.pz).rod(new THREE.Vector3(k.px, y, -k.pz), new THREE.Vector3(k.px, y + 3, -k.pz), 0.5, m(COL.lift, { ink: true }), 6); }
  for (const k of Object.keys(builders)) if (!builders[k].parts.length) delete builders[k];
  return { builders };
}
