// APEX DROP next — graffiti decal helpers for the course (WS4).
//
// A decal is a small conforming grid a few centimetres off a surface whose uvs span one cell of
// the course graffiti atlas (atlas.js). It goes into the same Part (merged layer) as the surface
// it sits on, so it costs no draw call; the shared material's alpha test cuts the shape out.
// Builders run at spawn time only.

import * as THREE from 'three';
import { cellUv } from './atlas.js';

const _n = new THREE.Vector3();
const _U = new THREE.Vector3();
const _V = new THREE.Vector3();

/**
 * Conforming decal. pos(a, b, out) writes the world point for cell coords a (cell u, across)
 * and b (cell v, up), both in [0, 1], already lifted off the surface. inside(out) writes a point
 * behind the surface (orients the faces), or null for a ground decal (faces look up).
 */
export function decal(part, cell, col, pos, inside, rows = 2, cols = 2) {
  part.grid(
    rows,
    cols,
    (i, j, out) => pos(j / (cols - 1), i / (rows - 1), out),
    () => col,
    inside ? (i, out) => inside(out) : null,
    (i, j) => cellUv(cell, j / (cols - 1), i / (rows - 1), [0, 0])
  );
}

/**
 * Flat decal in a local frame B (Matrix4): centre (cx, cy, cz), cell u along (ux, uy, uz), cell v
 * along (vx, vy, vz), size w x h. The face looks along U x V.
 */
export function planeDecal(part, B, cell, col, cx, cy, cz, ux, uy, uz, vx, vy, vz, w, h) {
  _U.set(ux, uy, uz).normalize();
  _V.set(vx, vy, vz).normalize();
  _n.crossVectors(_U, _V);
  const ox = cx;
  const oy = cy;
  const oz = cz;
  decal(
    part,
    cell,
    col,
    (a, b, out) =>
      out
        .set(ox + _U.x * (a - 0.5) * w + _V.x * (b - 0.5) * h, oy + _U.y * (a - 0.5) * w + _V.y * (b - 0.5) * h, oz + _U.z * (a - 0.5) * w + _V.z * (b - 0.5) * h)
        .applyMatrix4(B),
    (out) => out.set(ox - _n.x, oy - _n.y, oz - _n.z).applyMatrix4(B)
  );
}

/**
 * Decal on one face of an axis-aligned box in frame B. face: '+x' '-x' '+z' '-z' '+y'. The cell
 * reads upright and unmirrored for a viewer looking at that face. (x, y, z) is the box centre,
 * (hx, hy, hz) its half extents; (du, dv) offsets the decal centre on the face; lift off the face.
 */
export function boxFaceDecal(part, B, cell, col, face, x, y, z, hx, hy, hz, w, h, du = 0, dv = 0, lift = 0.025) {
  switch (face) {
    case '+z':
      return planeDecal(part, B, cell, col, x + du, y + dv, z + hz + lift, 1, 0, 0, 0, 1, 0, w, h);
    case '-z':
      return planeDecal(part, B, cell, col, x - du, y + dv, z - hz - lift, -1, 0, 0, 0, 1, 0, w, h);
    case '+x':
      return planeDecal(part, B, cell, col, x + hx + lift, y + dv, z - du, 0, 0, -1, 0, 1, 0, w, h);
    case '-x':
      return planeDecal(part, B, cell, col, x - hx - lift, y + dv, z + du, 0, 0, 1, 0, 1, 0, w, h);
    case '+y':
      return planeDecal(part, B, cell, col, x + du, y + hy + lift, z - dv, 1, 0, 0, 0, 0, -1, w, h);
  }
}

/**
 * Ground decal following the sim ground: centre (s, u), len along s (cell v = forward), wid
 * across (cell u = right), rotated by rot (radians, in the ground plane), lift off the ground.
 */
export function groundDecal(part, T, groundFn, cell, col, s, u, len, wid, lift, rot = 0, n = 3) {
  const cs = Math.cos(rot);
  const sn = Math.sin(rot);
  decal(
    part,
    cell,
    col,
    (a, b, out) => {
      const du = (a - 0.5) * wid;
      const ds = (b - 0.5) * len;
      const uu = u + du * cs - ds * sn;
      const ss = s + du * sn + ds * cs;
      return groundFn(T, ss, uu, lift, out);
    },
    null,
    n,
    n
  );
}

