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
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const COL = { snow: '#EAF0FA', box: '#A3ABBB', stair: '#B9C0CE', ball: '#F4F8FF', solid: '#9097A6', rock: '#868B96', post: '#B5432F', over: '#2F6DB5', net: '#F26B1D', flag: '#D8332A', fence: '#F2A33A', pole: '#2c2f36', paint: '#E0359E', lift: '#F26B1D' };
const m = (hex, o = {}) => ({ colour: lin(hex), rust: 0, chip: 0.12, cap: 0, ink: false, ...o });

/** World-axes position array of triangles [x, y, z] (map frame): (x, y, -z). Negating z reverses the winding, so the 2nd and 3rd vertex are swapped. */
function toWorld(tri) {
  const n = tri.length, pos = new Float32Array(n), o = [0, 1, 2, 6, 7, 8, 3, 4, 5];
  for (let i = 0; i < n; i += 9) for (let j = 0; j < 9; j++) pos[i + j] = (j % 3 === 2 ? -1 : 1) * tri[i + o[j]];
  return pos;
}
/** Does a closed solid's winding (in world axes) face outward on balance? The source windings are not all one way (obb corner tables, cooked hulls). */
function outward(pos) {
  const n = pos.length;
  let cx = 0, cy = 0, cz = 0, s = 0;
  for (let i = 0; i < n; i += 3) { cx += pos[i]; cy += pos[i + 1]; cz += pos[i + 2]; }
  cx /= n / 3; cy /= n / 3; cz /= n / 3;
  for (let i = 0; i + 8 < n; i += 9) {
    const ax = pos[i + 3] - pos[i], ay = pos[i + 4] - pos[i + 1], az = pos[i + 5] - pos[i + 2], bx = pos[i + 6] - pos[i], by = pos[i + 7] - pos[i + 1], bz = pos[i + 8] - pos[i + 2];
    s += (ay * bz - az * by) * ((pos[i] + pos[i + 3] + pos[i + 6]) / 3 - cx) + (az * bx - ax * bz) * ((pos[i + 1] + pos[i + 4] + pos[i + 7]) / 3 - cy) + (ax * by - ay * bx) * ((pos[i + 2] + pos[i + 5] + pos[i + 8]) / 3 - cz);
  }
  return s >= 0;
}
/** A flat-shaded geometry from world-axes triangles; `flip` swaps the 2nd and 3rd vertex (a solid whose source winding was inward). */
function geo(pos, flip = false) {
  const p = flip ? pos.slice() : pos;
  if (flip) for (let i = 0; i + 8 < p.length; i += 9) for (let k = 0; k < 3; k++) { const t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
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

/** The elevated snow of the course (snow bodies, bridges, the AJ roofs, the pillows, the panel): the roof meshes that are not boxes. They are drawn with the terrain's own snow
 *  material (render/snow.js), not as props: snow shading, corduroy on the faces that face up, the sun/shadow tones and sparkle of the groomed terrain. One geometry per 160 m of pz
 *  (culled whole); the attributes are the snow tiles' (position, normal, groom, ao, surface). Normals are creased at 38 degrees so a pillow or the ball reads round and a
 *  kicker edge or a bridge deck edge stays sharp. */
export const isSnowRoof = (r) => !r.solid && !!r.tri;
export function buildIndySnowRoofs() {
  const tri = [];
  for (const r of ROOFS) if (isSnowRoof(r)) for (let i = 0; i < r.tri.length; i++) tri.push(r.tri[i]);
  const out = [];
  for (const [k, a] of [...bins(tri)].sort((x, y) => x[0] - y[0])) {
    const n = a.length, pos = new Float32Array(n);
    for (let i = 0; i < n; i += 9) { // (x, y, z) -> (x, y, -z) reverses the winding: swap the 2nd and 3rd vertex, so the front face is the surface's outer side
      const o = [0, 1, 2, 6, 7, 8, 3, 4, 5];
      for (let j = 0; j < 9; j++) pos[i + j] = (j % 3 === 2 ? -1 : 1) * a[i + o[j]];
    }
    let g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g = toCreasedNormals(g, 38 * Math.PI / 180);
    const nv = g.getAttribute('position').count, nrm = g.getAttribute('normal');
    const groom = new Float32Array(nv), ao = new Float32Array(nv).fill(1), surface = new Float32Array(nv);
    for (let i = 0; i < nv; i++) groom[i] = THREE.MathUtils.smoothstep(nrm.getY(i), 0.35, 0.8) * 0.9; // corduroy on the faces that face up, none on a wall
    g.setAttribute('groom', new THREE.BufferAttribute(groom, 1));
    g.setAttribute('ao', new THREE.BufferAttribute(ao, 1));
    g.setAttribute('surface', new THREE.BufferAttribute(surface, 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    out.push({ name: `indy:${k}`, geo: g });
  }
  return out;
}

export function buildIndyProps() {
  const builders = {};
  const pick = (z) => (builders[`indy:${Math.floor(z / 160)}`] ||= new PropBuilder());
  const draw = (tri, hex, o = {}, open = false) => { const flip = open ? false : !outward(toWorld(tri)); for (const [k, a] of bins(tri)) pick(k * 160 + 80).add(geo(toWorld(a), flip), m(hex, o)); };
  for (const r of ROOFS) if (r.tri && !isSnowRoof(r)) draw(Array.from(r.tri), r.solid ? (/^ST/.test(r.id) ? COL.stair : /^BA|^BALL/.test(r.id) ? COL.ball : COL.box) : COL.snow, r.solid ? { cap: 1, ink: true } : {}, true);
  for (const s of SOLIDS3D) {
    if (s.extra?.ceil) continue; // a ceiling is the roof's own surface seen from below: collision only
    if (s.shape === 'sphere' || s.body?.shape === 'capsule') {
      const b = s.body;
      if (s.shape === 'sphere') { const g = new THREE.SphereGeometry(s.r, 32, 16); g.translate(s.c[0], s.c[1], -s.c[2]); pick(s.c[2]).add(g, m(COL.ball, { ink: true })); }
      else if (b) pick(b.a[2]).rod(new THREE.Vector3(b.a[0], b.a[1], -b.a[2]), new THREE.Vector3(b.b[0], b.b[1], -b.b[2]), b.r, m(COL.pole, { ink: true }), 6);
      continue;
    }
    const t = solidTri(s);
    if (t) draw(t, s.cls === 'overhead' ? COL.over : /^GATE/.test(s.id) ? COL.post : /^RK/.test(s.id) ? COL.rock : COL.solid, { cap: /^RK|^PL/.test(s.id) ? 0.9 : 0.6, ink: true });
  }
  for (const s of SOFTS) { const t = solidTri(s); if (t) draw(t, /flag/.test(s.name) ? COL.flag : /net/.test(s.name) ? COL.net : COL.fence, { sway: 0.4 }); }
  for (const l of STAMP_LINES) for (const [a, b] of l.conn || []) {
    const p = l.nodes[a], q = l.nodes[b]; if (!p || !q) continue;
    const dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz) || 1, nx = -dz / L * 0.1, nz = dx / L * 0.1, y0 = snowAt(p[0], p[1]) + 0.07, y1 = snowAt(q[0], q[1]) + 0.07;
    const t = [p[0] + nx, y0, p[1] + nz, p[0] - nx, y0, p[1] - nz, q[0] - nx, y1, q[1] - nz, p[0] + nx, y0, p[1] + nz, q[0] - nx, y1, q[1] - nz, q[0] + nx, y1, q[1] + nz];
    pick(p[1]).add(geo(toWorld(t)), m(COL.paint, { chip: 0.05 }));
  }
  for (const k of MARKERS) { const y = snowAt(k.px, k.pz); pick(k.pz).rod(new THREE.Vector3(k.px, y, -k.pz), new THREE.Vector3(k.px, y + 3, -k.pz), 0.5, m(COL.lift, { ink: true }), 6); }
  for (const k of Object.keys(builders)) if (!builders[k].parts.length) delete builders[k];
  return { builders };
}
