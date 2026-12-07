// Painted strips on the snow shared by the real-map props (Glacier and 540 INDY): a ribbon along park points a few centimetres over the snow, a stroke (solid or dashed),
// and the take-off kicker's frame: the lip line and both top edges in the take-off paint's pink. Moved verbatim from glacier.js.
import * as THREE from 'three';
import { lin } from './builder.js';
import { snowAt } from '../../park/terrain.js';

const W = (x, y, z) => new THREE.Vector3(x, y, -z); // park axes -> world
const DEG = Math.PI / 180;
export const PAINT_COL = { approx: '#F2A33A', exactEdge: '#FF2E88' };
const COL = PAINT_COL;
const m = (hex, o = {}) => ({ colour: lin(hex), rust: 0, chip: 0.15, cap: 0, ink: false, ...o });

/** A painted strip along park points [[x, z], ...] a few centimetres over the snow. */
export function ribbon(pb, pts, width, hex, lift = 0.07) {
  const pos = [];
  const v = pts.map(([x, z], i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1, nx = -tz / l * width / 2, nz = tx / l * width / 2;
    return [[x + nx, snowAt(x + nx, z + nz) + lift, z + nz], [x - nx, snowAt(x - nx, z - nz) + lift, z - nz]];
  });
  for (let i = 0; i + 1 < v.length; i++) {
    const [l0, r0] = v[i], [l1, r1] = v[i + 1];
    for (const p of [l0, r0, r1, l0, r1, l1]) pos.push(p[0], p[1], -p[2]);
  }
  if (!pos.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  pb.add(g, m(hex, { chip: 0.1 }));
}
export const sample = (a, b, step) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); return Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); };
/** A line from a to b: solid, or dashed (1.2 m on, 0.8 m off) when `dashed` (an approximate record). */
export function stroke(pb, a, b, width, hex, dashed) {
  if (!dashed) return ribbon(pb, sample(a, b, 1.5), width, hex);
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / (L || 1), uz = (b[1] - a[1]) / (L || 1);
  for (let s = 0; s < L; s += 2) { const e = Math.min(L, s + 1.2); ribbon(pb, sample([a[0] + ux * s, a[1] + uz * s], [a[0] + ux * e, a[1] + uz * e], 1), width, hex); }
}
/** The kicker's frame: relative (u across to the right, v along the heading, lip at 0) -> park x, z. */
export const framed = (c, rot) => { const r = rot * DEG, cs = Math.cos(r), sn = Math.sin(r); return (u, v) => [c[0] + u * cs + v * sn, c[1] - u * sn + v * cs]; };

/** Lip line and both top edges of every take-off kicker or jump (V16: the 90 parametric kickers have no paint stamp). */
export function kickerPaint(pb, k) {
  const f = framed(k.c, k.rot), half = Math.max(0.3, k.W / 2 - 0.12), hex = k.approx ? COL.approx : COL.exactEdge, w = k.W >= 10 ? 0.22 : 0.16;
  stroke(pb, f(-half, -0.12), f(half, -0.12), w, hex, k.approx);
  if (k.jumpKind && k.approx && !k.profile?.pts) return; // a bare placeholder: the lip line only
  for (const s of [-1, 1]) stroke(pb, f(s * half, -k.L * 0.9), f(s * half, -0.12), w, hex, k.approx);
  // a flag pole at each end of the lip line of a placeholder, amber capped: it says "shape not available"
  if (k.approx) for (const s of [-1, 1]) { const [x, z] = f(s * (half + 0.4), -0.2), y = snowAt(x, z); pb.rod(W(x, y, z), W(x, y + 1.0, z), 0.03, m(COL.approx, { cap: 0 }), 5); }
}

