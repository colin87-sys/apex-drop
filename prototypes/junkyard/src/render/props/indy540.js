// 540 INDY's own dressing, in the code-made flat colours of the other maps (PropBuilder). Terrain-class surfaces (the kickers, the jump, the quarter) are drawn by
// the snow tiles; here are the things the tiles do not hold: the roof bodies (elevated snow, bridges, boxes, stairs, the ball), every solid (oblique boxes, hulls,
// poles), the soft objects (nets, flags, fence panels), the paint stamps and the markers. One builder per 160 m of pz so a region out of view is culled whole.
// No third-party artwork, no logos: shapes from the spec's colliders only.
import * as THREE from 'three';
import { PropBuilder, lin } from './builder.js';
import { ROOFS, SOLIDS3D, SOFTS, STAMP_LINES, MARKERS, FLAGS, KICKERS } from '../../park/layout.js';
import { kickerPaint } from './paint.js';
import { snowAt } from '../../park/terrain.js';
import { BOX_FACES } from '../../park/layout/indy540/build.js';
import { obbCorners } from '../../sim/convex.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const COL = { snow: '#EAF0FA', box: '#8EC5FF', box2: '#FFC27A', bigx: '#FFC27A', ball: '#F4F8FF', solid: '#C9D0DE', rock: '#B3A99F', post: '#FF9E94', over: '#8EBBFF', net: '#8EBBFF', flag: '#D8332A', fence: '#F2A33A', pole: '#2c2f36', paint: '#E0359E', lift: '#FFD060', mark: '#F26B1D' };
/** (The house toon material shades a face to 72 % and a violet 27 % of its colour, so the colours here are light.)
 *  The ad props (blocks, cylinders, circles, curved blocks) in the 540 event's colours, one colour per prop; the big billboards have a steel post and a coloured board. */
const AD = ['#8EC5FF', '#FF9E94', '#FFFFFF', '#FFC27A', '#8FE8F0', '#FFE66E'];
const adColour = (id) => AD[(parseInt(id.replace(/\D/g, ''), 10) || 0) % AD.length];
const BILLBOARD = /^PROP(04|07|17)\./;
/** The colour of a solid, by what it is (spec names: ad props, billboards, boxes, the big X, gates, lifts, rocks). */
function solidColour(s) {
  if (s.cls === 'overhead' && /^GATE/.test(s.id)) return COL.over;
  if (/^GATE/.test(s.id)) return COL.post;
  if (/^RK/.test(s.id)) return COL.rock;
  if (/^PROP/.test(s.id)) return BILLBOARD.test(s.id) && s.cls !== 'overhead' ? COL.solid : adColour(s.id.split('.')[0]);
  if (/^BX/.test(s.id)) return parseInt(s.id.replace(/\D/g, ''), 10) % 2 ? COL.box : COL.box2;
  if (/^BIGX/.test(s.id)) return COL.bigx;
  if (/^LIFT/.test(s.id)) return COL.lift;
  return COL.solid;
}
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
/** Orient every triangle of a convex solid (an obb, a cooked hull, a ball) outward from its centre, in the map frame: the obb corner table and the hulls are not wound one way
 *  (half of a box's faces were culled: the ink hull showed through as black faces). `global` (a non-convex mesh): one flip for the whole solid, by `outward`. */
function orientMap(tri, global = false) {
  const a = Array.from(tri), w = toWorld(a), n = w.length;
  let cx = 0, cy = 0, cz = 0;
  for (let i = 0; i < n; i += 3) { cx += w[i]; cy += w[i + 1]; cz += w[i + 2]; }
  cx /= n / 3; cy /= n / 3; cz /= n / 3;
  const flipAll = global && !outward(w);
  for (let i = 0; i + 8 < n; i += 9) {
    let inward = flipAll;
    if (!global) {
      const ax = w[i + 3] - w[i], ay = w[i + 4] - w[i + 1], az = w[i + 5] - w[i + 2], bx = w[i + 6] - w[i], by = w[i + 7] - w[i + 1], bz = w[i + 8] - w[i + 2];
      inward = (ay * bz - az * by) * ((w[i] + w[i + 3] + w[i + 6]) / 3 - cx) + (az * bx - ax * bz) * ((w[i + 1] + w[i + 4] + w[i + 7]) / 3 - cy) + (ax * by - ay * bx) * ((w[i + 2] + w[i + 5] + w[i + 8]) / 3 - cz) < 0;
    }
    if (inward) for (let k = 0; k < 3; k++) { const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; }
  }
  return a;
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
/** Drawn with the snow material: the open snow sheets, and the solid snow features (stairs, the panel, the ball), and the pillows (their cooked hulls, from SOLIDS3D). */
const SNOWY = /^(ST|PANEL|BALL)/;
export const isSnowRoof = (r) => !!r.tri && (r.solid ? SNOWY.test(r.id) : !/^PL/.test(r.id));
const outwardTri = (tri, global = false) => orientMap(tri, global);
export function buildIndySnowRoofs() {
  const tri = [];
  for (const r of ROOFS) if (isSnowRoof(r)) { const t = r.solid ? outwardTri(r.tri, /^PANEL/.test(r.id)) : r.tri; for (let i = 0; i < t.length; i++) tri.push(t[i]); }
  for (const s of SOLIDS3D) if (/^PL/.test(s.id) && !s.extra?.ceil) { const t = solidTri(s); if (t) for (const v of outwardTri(t)) tri.push(v); }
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
  const draw = (tri, hex, o = {}) => { for (const [k, a] of bins(orientMap(tri))) pick(k * 160 + 80).add(geo(toWorld(a)), m(hex, o)); };
  for (const k of KICKERS) kickerPaint(pick(k.c[1]), k); // the lip line and both top edges, in the take-off pink of Glacier's kickers
  // (the solid roofs that are not snow are drawn from SOLIDS3D below: boxes, the big X, props, rocks)
  for (const s of SOLIDS3D) {
    if (s.extra?.ceil) continue; // a ceiling is the roof's own surface seen from below: collision only
    if (/^(PL|ST)/.test(s.id) || (s.shape === 'sphere' && /^BALL/.test(s.id))) continue; // pillows, stairs and the ball are snow (buildIndySnowRoofs)
    if (s.shape === 'sphere' || s.body?.shape === 'capsule') {
      const b = s.body;
      if (s.shape === 'sphere') { const g = new THREE.SphereGeometry(s.r, 32, 16); g.translate(s.c[0], s.c[1], -s.c[2]); pick(s.c[2]).add(g, m(COL.ball, { ink: true })); }
      else if (b) pick(b.a[2]).rod(new THREE.Vector3(b.a[0], b.a[1], -b.a[2]), new THREE.Vector3(b.b[0], b.b[1], -b.b[2]), b.r, m(COL.pole, { ink: true }), 6);
      continue;
    }
    const t = solidTri(s);
    if (t) draw(t, solidColour(s), { cap: /^RK/.test(s.id) ? 0.9 : 0.6, ink: true, chip: /^RK/.test(s.id) ? 0.2 : 0.12 });
  }
  for (const s of SOFTS) { const t = solidTri(s); if (t) draw(t, /flag/.test(s.name) ? COL.flag : /net/.test(s.name) ? COL.net : COL.fence, { sway: 0.4 }); }
  for (const l of STAMP_LINES) for (const [a, b] of l.conn || []) {
    const p = l.nodes[a], q = l.nodes[b]; if (!p || !q) continue;
    const dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz) || 1, nx = -dz / L * 0.1, nz = dx / L * 0.1, y0 = snowAt(p[0], p[1]) + 0.07, y1 = snowAt(q[0], q[1]) + 0.07;
    const t = [p[0] + nx, y0, p[1] + nz, p[0] - nx, y0, p[1] - nz, q[0] - nx, y1, q[1] - nz, p[0] + nx, y0, p[1] + nz, q[0] - nx, y1, q[1] - nz, q[0] + nx, y1, q[1] + nz];
    pick(p[1]).add(geo(toWorld(t)), m(COL.paint, { chip: 0.05 }));
  }
  for (const k of MARKERS) { const y = snowAt(k.px, k.pz); pick(k.pz).rod(new THREE.Vector3(k.px, y, -k.pz), new THREE.Vector3(k.px, y + 3, -k.pz), 0.5, m(COL.mark, { ink: true }), 6); }
  for (const k of Object.keys(builders)) if (!builders[k].parts.length) delete builders[k];
  return { builders };
}
