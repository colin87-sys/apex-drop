// Shared by the real maps' prop renderers: map-frame (x, y, z) triangles to render axes (x, y, -z) with outward-facing windings, and the snow-roof geometries
// (the terrain's own snow material, render/snow.js) for the elevated snow a map's tiles do not hold.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** World-axes position array of triangles [x, y, z] (map frame): (x, y, -z). Negating z reverses the winding, so the 2nd and 3rd vertex are swapped. */
export function toWorld(tri) {
  const n = tri.length, pos = new Float32Array(n), o = [0, 1, 2, 6, 7, 8, 3, 4, 5];
  for (let i = 0; i < n; i += 9) for (let j = 0; j < 9; j++) pos[i + j] = (j % 3 === 2 ? -1 : 1) * tri[i + o[j]];
  return pos;
}
/** Does a closed solid's winding (in world axes) face outward on balance? The source windings are not all one way (obb corner tables, cooked hulls). */
export function outward(pos) {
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
export function orientMap(tri, global = false) {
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
/** A (possibly non-convex) closed mesh in the map frame, wound consistently and outward: triangles are made to agree with their neighbours across shared edges (a flood fill per connected piece),
 *  then each piece is flipped as a whole when its signed volume (render axes) is negative. An open piece (no closed volume) keeps its source winding. */
export function orientConsistent(tri) {
  const a = Array.from(tri), nt = a.length / 9, q = (i) => `${Math.round(a[i] * 1000)},${Math.round(a[i + 1] * 1000)},${Math.round(a[i + 2] * 1000)}`;
  const V = new Array(nt * 3), edges = new Map();
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) V[t * 3 + k] = q(t * 9 + k * 3);
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) {
    const u = V[t * 3 + k], v = V[t * 3 + (k + 1) % 3]; if (u === v) continue;
    const key = u < v ? `${u}|${v}` : `${v}|${u}`; let e = edges.get(key); if (!e) edges.set(key, e = []);
    e.push([t, u < v ? 1 : -1]);
  }
  const flip = new Int8Array(nt), seen = new Uint8Array(nt), comp = new Int32Array(nt);
  const dir = (t, e) => { const x = e.find((r) => r[0] === t); return x ? x[1] * (flip[t] ? -1 : 1) : 0; };
  let nc = 0;
  for (let s0 = 0; s0 < nt; s0++) {
    if (seen[s0]) continue; seen[s0] = 1; comp[s0] = nc; const stack = [s0];
    while (stack.length) {
      const t = stack.pop();
      for (let k = 0; k < 3; k++) {
        const u = V[t * 3 + k], v = V[t * 3 + (k + 1) % 3]; if (u === v) continue;
        const e = edges.get(u < v ? `${u}|${v}` : `${v}|${u}`); if (e.length !== 2) continue;
        const o = e[0][0] === t ? e[1] : e[0]; if (seen[o[0]]) continue;
        // a consistent pair traverses the shared edge in opposite directions
        flip[o[0]] = dir(t, e) === o[1] * 1 ? 1 : 0; seen[o[0]] = 1; comp[o[0]] = nc; stack.push(o[0]);
      }
    }
    nc++;
  }
  const vol = new Float64Array(nc), w = toWorld(a);
  for (let t = 0; t < nt; t++) {
    const i = t * 9, sgn = flip[t] ? -1 : 1;
    vol[comp[t]] += sgn * (w[i] * (w[i + 4] * w[i + 8] - w[i + 5] * w[i + 7]) - w[i + 1] * (w[i + 3] * w[i + 8] - w[i + 5] * w[i + 6]) + w[i + 2] * (w[i + 3] * w[i + 7] - w[i + 4] * w[i + 6]));
  }
  for (let t = 0; t < nt; t++) if (flip[t] !== (vol[comp[t]] < 0 ? 1 : 0)) for (let k = 0; k < 3; k++) { const i = t * 9; const x = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = x; }
  return a;
}

/** Snow-roof geometries from bins (Map of key -> map-frame triangles, already oriented): one per bin, sorted by key, with the snow tiles' attributes (position, normal, groom, ao, surface).
 *  Normals are creased at 38 degrees so a pillow or a ball reads round and a deck edge stays sharp. */
export function snowRoofGeos(bins, prefix) {
  const out = [];
  for (const [k, a] of [...bins].sort((x, y) => x[0] - y[0])) {
    let g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(toWorld(a), 3));
    g = toCreasedNormals(g, 38 * Math.PI / 180);
    const nv = g.getAttribute('position').count, nrm = g.getAttribute('normal');
    const groom = new Float32Array(nv), ao = new Float32Array(nv).fill(1), surface = new Float32Array(nv);
    for (let i = 0; i < nv; i++) groom[i] = THREE.MathUtils.smoothstep(nrm.getY(i), 0.35, 0.8) * 0.9; // corduroy on the faces that face up, none on a wall
    g.setAttribute('groom', new THREE.BufferAttribute(groom, 1));
    g.setAttribute('ao', new THREE.BufferAttribute(ao, 1));
    g.setAttribute('surface', new THREE.BufferAttribute(surface, 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    out.push({ name: `${prefix}:${k}`, geo: g });
  }
  return out;
}
