// APEX DROP next — canyon kit (WS6): flat-faceted mesh builder, convex solids and projected
// graffiti decals.
//
// Every canyon prop is a few chunky CONVEX solids (three's ConvexHull over a handful of points:
// chamfered blocks, jittered boulders, bevelled prism tiers). Faces are emitted flat shaded, so
// the global toon ramp lights each facet as its own band and the post ink picks the creases up:
// the faceted, hand-cut rock of the kit sheet. Colour is per vertex (a painted gradient from a
// light top to a deep foot, per-facet value jitter, hard tier bands); graffiti comes from the
// shared course atlas (course/atlas.js) through uvs, so decoration costs no extra draw:
//   - plain geometry points at the SOLID cell,
//   - a decal is a small grid PROJECTED onto the solid along a direction (a spray can aimed at
//     the rock): it wraps across facets like real paint, lifted a few cm, alpha-cut by the shared
//     material's alpha test.
// Output matches course/part.js build() ({ pos, nrm, col, uv, idx, nv, ni }) so the chunks go
// straight into a course/layer.js MergedLayer (one draw for the whole kit).

import * as THREE from 'three';
import { ConvexHull } from 'three/examples/jsm/math/ConvexHull.js';
import { SOLID_UV, cellUv } from '../../course/atlas.js';

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _n = new THREE.Vector3();
const _o = new THREE.Vector3();
const _x = new THREE.Vector3();
const _uv = [0, 0];

export class MeshBuilder {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.uv = [];
    this.i = [];
  }

  get vcount() {
    return this.p.length / 3;
  }
  get tris() {
    return this.i.length / 3;
  }

  v(x, y, z, nx, ny, nz, col, u = SOLID_UV[0], w = SOLID_UV[1]) {
    this.p.push(x, y, z);
    this.n.push(nx, ny, nz);
    this.c.push(col.r, col.g, col.b);
    this.uv.push(u, w);
    return this.p.length / 3 - 1;
  }

  /** Flat convex polygon (array of Vector3, counter-clockwise seen from outside). */
  poly(pts, n, colFn) {
    const v0 = this.vcount;
    for (const q of pts) {
      const col = colFn(q, n);
      this.v(q.x, q.y, q.z, n.x, n.y, n.z, col);
    }
    for (let k = 1; k < pts.length - 1; k++) this.i.push(v0, v0 + k, v0 + k + 1);
  }

  /** Append another builder's output. */
  append(o) {
    const v0 = this.vcount;
    for (let k = 0; k < o.p.length; k++) this.p.push(o.p[k]);
    for (let k = 0; k < o.n.length; k++) this.n.push(o.n[k]);
    for (let k = 0; k < o.c.length; k++) this.c.push(o.c[k]);
    for (let k = 0; k < o.uv.length; k++) this.uv.push(o.uv[k]);
    for (let k = 0; k < o.i.length; k++) this.i.push(o.i[k] + v0);
  }

  /**
   * Painterly normal cheat: bend every normal toward dir by k (renormalised). The cel key comes
   * from the left of the trail, so faces turned to the chase camera would sit in shade; a bend
   * lets them take the lit band (like the key art's rock) while trail-facing flanks stay plum.
   */
  bend(dir, k) {
    const n = this.n;
    for (let i = 0; i < n.length; i += 3) {
      const x = n[i] + dir.x * k;
      const y = n[i + 1] + dir.y * k;
      const z = n[i + 2] + dir.z * k;
      const l = Math.hypot(x, y, z) || 1;
      n[i] = x / l;
      n[i + 1] = y / l;
      n[i + 2] = z / l;
    }
    return this;
  }

  build() {
    return {
      pos: new Float32Array(this.p),
      nrm: new Float32Array(this.n),
      col: new Float32Array(this.c),
      uv: new Float32Array(this.uv),
      idx: new Uint32Array(this.i),
      nv: this.vcount,
      ni: this.i.length,
    };
  }

  get empty() {
    return this.i.length === 0;
  }
}

/**
 * A convex solid from points (world space). Returns { faces: [{ pts, n, w }], planes } or null.
 * Planes satisfy n . x <= w inside.
 */
export function convexSolid(points) {
  if (points.length < 4) return null;
  const hull = new ConvexHull();
  try {
    hull.setFromPoints(points);
  } catch (_) {
    return null;
  }
  const faces = [];
  for (const f of hull.faces) {
    const pts = [];
    let e = f.edge;
    do {
      pts.push(e.head().point.clone());
      e = e.next;
    } while (e !== f.edge);
    // three's ConvexHull: the edge loop's head order is counter-clockwise seen from outside
    const n = f.normal.clone();
    if (!Number.isFinite(n.x) || n.lengthSq() < 0.5) continue;
    faces.push({ pts, n, w: n.dot(pts[0]) });
  }
  if (faces.length < 4) return null;
  let cx = 0;
  let cy = 0;
  let cz = 0;
  let k = 0;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const f of faces)
    for (const q of f.pts) {
      cx += q.x;
      cy += q.y;
      cz += q.z;
      k++;
      if (q.y < y0) y0 = q.y;
      if (q.y > y1) y1 = q.y;
    }
  return { faces, center: new THREE.Vector3(cx / k, cy / k, cz / k), y0, y1 };
}

/** Emit a solid. colFn(point, normal, faceIndex) -> THREE.Color. skipDown drops faces looking down. */
export function emitSolid(mb, solid, colFn, skipDown = true) {
  if (!solid) return;
  solid.faces.forEach((f, fi) => {
    if (skipDown && f.n.y < -0.92) return; // buried bottoms: never seen
    mb.poly(f.pts, f.n, (q, n) => colFn(q, n, fi));
  });
}

/**
 * Entry point of the ray o + t * dir (t >= 0) into a convex solid. Writes the point to out and
 * returns the entry face normal, or null on a miss.
 */
function rayEnter(solid, o, dir, out) {
  let tIn = -Infinity;
  let tOut = Infinity;
  let nIn = null;
  for (const f of solid.faces) {
    const dn = f.n.dot(dir);
    const dist = f.w - f.n.dot(o); // >= 0 inside
    if (Math.abs(dn) < 1e-6) {
      if (dist < 0) return null;
      continue;
    }
    const t = dist / dn;
    if (dn < 0) {
      if (t > tIn) {
        tIn = t;
        nIn = f.n;
      }
    } else if (t < tOut) tOut = t;
  }
  if (!nIn || tIn > tOut || tIn < 0) return null;
  out.copy(o).addScaledVector(dir, tIn);
  return nIn;
}

/**
 * Spray a decal onto a convex solid (or several: the nearest hit wins). center: a point on or
 * near the surface; face: outward direction the decal faces (spray comes from there); up: the
 * decal's up hint; w x h metres; cell: atlas cell; col: THREE.Color tint. Grid n x n.
 */
export function sprayDecal(mb, solids, center, face, up, w, h, cell, col, n = 6, lift = 0.05) {
  const list = Array.isArray(solids) ? solids : [solids];
  const D = _a.copy(face).normalize();
  const U = _b.copy(up).cross(D).normalize(); // right
  if (U.lengthSq() < 1e-6) U.set(1, 0, 0);
  const V = _c.copy(D).cross(U).normalize(); // up
  const dir = D.clone().negate();
  const reach = Math.max(w, h) * 2 + 8;
  const grid = [];
  const nrm = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const a = j / (n - 1);
      const b = i / (n - 1);
      _o.copy(center)
        .addScaledVector(U, (a - 0.5) * w)
        .addScaledVector(V, (b - 0.5) * h)
        .addScaledVector(D, reach);
      let best = null;
      let bestT = Infinity;
      for (const s of list) {
        const hitN = rayEnter(s, _o, dir, _x);
        if (!hitN) continue;
        const t = _x.distanceToSquared(_o);
        if (t < bestT) {
          bestT = t;
          best = { p: _x.clone(), n: hitN };
        }
      }
      if (best) {
        nrm.copy(best.n);
        // lift along the face normal and the spray direction (chords across convex creases sag)
        best.p.addScaledVector(nrm, lift).addScaledVector(D, lift * 0.6 + (w / n) * 0.06);
      }
      grid.push(best ? { p: best.p, n: best.n.clone(), a, b } : null);
    }
  }
  const idx = new Array(n * n).fill(-1);
  for (let k = 0; k < grid.length; k++) {
    const g = grid[k];
    if (!g) continue;
    cellUv(cell, g.a, g.b, _uv);
    idx[k] = mb.v(g.p.x, g.p.y, g.p.z, g.n.x, g.n.y, g.n.z, col, _uv[0], _uv[1]);
  }
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < n - 1; j++) {
      const p00 = idx[i * n + j];
      const p01 = idx[i * n + j + 1];
      const p10 = idx[(i + 1) * n + j];
      const p11 = idx[(i + 1) * n + j + 1];
      // faces look along +D: (U, V) is right-handed with D, so (00, 01, 11) is CCW from outside
      if (p00 >= 0 && p01 >= 0 && p11 >= 0) mb.i.push(p00, p01, p11);
      if (p00 >= 0 && p11 >= 0 && p10 >= 0) mb.i.push(p00, p11, p10);
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Point sets for convex solids (local space; transform with a Matrix4 before convexSolid)

/** Chamfered box: 24 points (each corner cut by bevel b), optional jitter per point. */
export function chamferBoxPts(hx, hy, hz, b, R = null, jit = 0) {
  const out = [];
  const j = () => (R ? (R() - 0.5) * 2 * jit : 0);
  for (const sx of [-1, 1])
    for (const sy of [-1, 1])
      for (const sz of [-1, 1]) {
        out.push(new THREE.Vector3(sx * hx + j(), sy * (hy - b) + j(), sz * (hz - b) + j()));
        out.push(new THREE.Vector3(sx * (hx - b) + j(), sy * hy + j(), sz * (hz - b) + j()));
        out.push(new THREE.Vector3(sx * (hx - b) + j(), sy * (hy - b) + j(), sz * hz + j()));
      }
  return out;
}

/**
 * Bevelled prism tier: footprint polygon (array of [x, z]) from y0 to y1, top edge chamfered by
 * bevel (top ring inset by bevel, side ring stops bevel below the top), bottom inset by flare.
 */
export function prismPts(poly, y0, y1, bevel, topInset = 0, flare = 0) {
  const out = [];
  let cx = 0;
  let cz = 0;
  for (const [x, z] of poly) {
    cx += x;
    cz += z;
  }
  cx /= poly.length;
  cz /= poly.length;
  for (const [x, z] of poly) {
    const dx = x - cx;
    const dz = z - cz;
    const l = Math.hypot(dx, dz) || 1;
    out.push(new THREE.Vector3(x + (dx / l) * flare, y0, z + (dz / l) * flare));
    const ti = topInset;
    out.push(new THREE.Vector3(x - (dx / l) * ti, y1 - bevel, z - (dz / l) * ti));
    out.push(new THREE.Vector3(x - (dx / l) * (ti + bevel), y1, z - (dz / l) * (ti + bevel)));
  }
  return out;
}

/** Irregular convex-ish polygon of k corners, radii rx / rz with jitter. */
export function blobPoly(k, rx, rz, R, jit = 0.18, rot = 0) {
  const out = [];
  for (let i = 0; i < k; i++) {
    const t = rot + (i / k) * Math.PI * 2 + (R() - 0.5) * (0.5 / k) * Math.PI * 2;
    const r = 1 - jit + R() * jit * 2;
    out.push([Math.cos(t) * rx * r, Math.sin(t) * rz * r]);
  }
  return out;
}

/** Points of a jittered ellipsoid boulder (flat-ish base). */
export function boulderPts(rx, ry, rz, R, k = 11, flat = 0.25) {
  const out = [];
  for (let i = 0; i < k; i++) {
    // fibonacci-ish directions, jittered
    const y = 1 - ((i + 0.5) / k) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const t = i * 2.39996 + R() * 0.6;
    const s = 0.82 + R() * 0.3;
    out.push(new THREE.Vector3(Math.cos(t) * r * rx * s, Math.max(-flat, y) * ry * s, Math.sin(t) * r * rz * s));
  }
  // a broad base so it sits on the ground
  for (let i = 0; i < 4; i++) {
    const t = (i / 4) * Math.PI * 2 + R();
    out.push(new THREE.Vector3(Math.cos(t) * rx * 0.85, -ry * flat - 0.05 * ry, Math.sin(t) * rz * 0.85));
  }
  return out;
}

export function transformPts(pts, m) {
  for (const p of pts) p.applyMatrix4(m);
  return pts;
}

/** Face normal helper (unused by builders that already have one). */
export function triNormal(a, b, c, out = _n) {
  return out.subVectors(b, a).cross(_c.subVectors(c, a)).normalize();
}
