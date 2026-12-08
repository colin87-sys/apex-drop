// Engine piece E2 (glacier-faithful PLAN 7.11): a height patch. A small rotated heightfield (0.25 m cells) whose top is added to the terrain.
// Pure, no three.js, allocation-free in the lookups.
//   makePatch({ id, ox, oz, fx, fz, lx, lz, s0, t0, ds, dt, ns, nt, y })
//       (ox, oz) the patch origin in the map frame; (fx, fz) the unit forward vector and (lx, lz) the LEFT vector of the patch in the map frame
//       (the images of the spec's forward_xz and its left (-fz, fx) under the world-to-map frame, so the spec's t-to-the-left, the engine's u = -t, is kept
//       whichever way the frame turns); s0, t0 = origin_s, origin_t; cell (i, j) centre at s = s0 + (i + 0.5) ds, t = t0 + (j + 0.5) dt;
//       y = Float32 [ns, nt] map-frame heights (NaN = no surface).
//   patchTopAt(o, px, pz)       bilinear between the four cell centres around the point; the nearest cell centre must be finite (NaN: -Infinity),
//                               a NaN corner contributes nothing (the weights of the finite corners are renormalised)
//   patchAddAt(o, px, pz, base) max(0, top - base)
//   patchOutline(o)             the plan hull of the finite cells (a convex polygon) for footprints.js
import { convexHull } from './meshSurface.js';

export function makePatch(p) {
  const { ns, nt, ds, dt, s0, t0, y } = p;
  // (s, t) -> map offset is the matrix [[fx, lx], [fz, lz]] (the images of the world unit vectors, which the frame need not keep exactly orthonormal);
  // the lookup inverts it, so a cell centre maps to the same point worldToMap gives
  const det = p.fx * p.lz - p.lx * p.fz;
  const o = { det, isx: p.lz / det, isz: -p.lx / det, itx: -p.fz / det, itz: p.fx / det, id: p.id, ox: p.ox, oz: p.oz, fx: p.fx, fz: p.fz, lx: p.lx, lz: p.lz, s0, t0, ds, dt, ns, nt, y };
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < ns; i++) for (let j = 0; j < nt; j++) {
    if (!(y[i * nt + j] === y[i * nt + j])) continue;
    const s = s0 + (i + 0.5) * ds, t = t0 + (j + 0.5) * dt;
    const x = o.ox + s * o.fx + t * o.lx, z = o.oz + s * o.fz + t * o.lz;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z;
  }
  const h = Math.max(ds, dt);
  o.x0 = x0 - h; o.x1 = x1 + h; o.z0 = z0 - h; o.z1 = z1 + h;
  return o;
}

const f = (o, i, j) => { const v = o.y[i * o.nt + j]; return v === v ? v : NaN; };

export function patchTopAt(o, px, pz) {
  const dx = px - o.ox, dz = pz - o.oz;
  const s = dx * o.isx + dz * o.isz, t = dx * o.itx + dz * o.itz;
  const a = (s - o.s0) / o.ds - 0.5, b = (t - o.t0) / o.dt - 0.5; // fractional cell-centre indices
  const i0 = Math.floor(a), j0 = Math.floor(b);
  const ni = Math.round(a), nj = Math.round(b);
  if (ni < 0 || nj < 0 || ni >= o.ns || nj >= o.nt) return -Infinity;
  if (!(o.y[ni * o.nt + nj] === o.y[ni * o.nt + nj])) return -Infinity;
  const fa = a - i0, fb = b - j0;
  let sw = 0, sv = 0;
  for (let di = 0; di < 2; di++) for (let dj = 0; dj < 2; dj++) {
    const i = i0 + di, j = j0 + dj;
    if (i < 0 || j < 0 || i >= o.ns || j >= o.nt) continue;
    const v = o.y[i * o.nt + j];
    if (v !== v) continue;
    const w = (di ? fa : 1 - fa) * (dj ? fb : 1 - fb);
    sw += w; sv += w * v;
  }
  return sw > 0 ? sv / sw : -Infinity;
}

export function patchAddAt(o, px, pz, base) {
  const top = patchTopAt(o, px, pz);
  return top > base ? top - base : 0;
}

/** Convex hull in plan (counter-clockwise) of the finite cell centres more than `minAbove` over the terrain `baseAt`, for footprints.js. */
export function patchOutline(o, baseAt, minAbove = 0.2) {
  const pts = [];
  for (let i = 0; i < o.ns; i++) for (let j = 0; j < o.nt; j++) {
    const v = o.y[i * o.nt + j];
    if (!(v === v)) continue;
    const s = o.s0 + (i + 0.5) * o.ds, t = o.t0 + (j + 0.5) * o.dt, x = o.ox + s * o.fx + t * o.lx, z = o.oz + s * o.fz + t * o.lz;
    if (v - baseAt(x, z) > minAbove) pts.push([x, z]);
  }
  return convexHull(pts);
}
