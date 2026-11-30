// APEX DROP next — Part: a small CPU-side mesh builder for course features (WS4).
//
// A Part collects positions, normals, linear vertex colours (and optional uvs) for one feature in
// one merged layer. Three ways to add geometry:
//   grid(rows, cols, pos, col, inside)   a swept surface (rails, kicker decks, walls, decals);
//                                        normals are smoothed inside the grid, so separate grids
//                                        meet at hard edges (bevels are geometry, not shading)
//   fan(points, col, inside)             a flat cap (kicker lip face, wall ends)
//   geo(bufferGeometry, matrix, col)     a cached primitive (rounded boxes, capsules, stars)
// Winding is fixed from an inside point, so every face points outward and FrontSide culling
// works (a camera inside a kicker sees out instead of being trapped behind the deck).
// build() returns typed arrays; the arrays are allocated once per feature at spawn time.
// Every vertex carries a uv into the course graffiti atlas (atlas.js): plain geometry points at
// the SOLID cell, decals (grid with a uv function) span one cell.

import * as THREE from 'three';
import { SOLID_UV, cellUv } from './atlas.js';

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _n = new THREE.Vector3();
const _m3 = new THREE.Matrix3();
const _p = new THREE.Vector3();
const _uv = [0, 0];

export class Part {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.uv = [];
    this.i = [];
    this.auto = []; // [start, end) vertex ranges whose normals are accumulated from faces
    this.autoTris = []; // index ranges [start, end) into this.i
  }

  get vcount() {
    return this.p.length / 3;
  }

  _v(x, y, z, col, u = SOLID_UV[0], v = SOLID_UV[1]) {
    this.p.push(x, y, z);
    this.n.push(0, 0, 0);
    this.c.push(col.r, col.g, col.b);
    this.uv.push(u, v);
    return this.p.length / 3 - 1;
  }

  /**
   * Swept surface. pos(i, j, out) writes the world position of row i (along the sweep), column j
   * (across). col(i, j) returns a THREE.Color. inside(i, out) writes a point inside the solid near
   * row i (used to orient faces), or null for an open surface whose faces should look along
   * +up (decals). uv(i, j) optional.
   */
  grid(rows, cols, pos, col, inside, uv = null, wrap = false) {
    const v0 = this.vcount;
    const i0 = this.i.length;
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        pos(i, j, _p);
        const c = col(i, j);
        if (uv) {
          const t = uv(i, j);
          this._v(_p.x, _p.y, _p.z, c, t[0], t[1]);
        } else this._v(_p.x, _p.y, _p.z, c);
      }
    }
    const jn = wrap ? cols : cols - 1;
    for (let i = 0; i < rows - 1; i++) {
      for (let j = 0; j < jn; j++) {
        const j1 = (j + 1) % cols;
        const a = v0 + i * cols + j;
        const b = a + cols;
        const c = v0 + i * cols + j1;
        const d = c + cols;
        this.i.push(a, b, d, a, d, c);
      }
    }
    this._orient(i0, this.i.length, inside, rows, cols, v0);
    this.auto.push(v0, this.vcount);
    this.autoTris.push(i0, this.i.length);
    return this;
  }

  /** Flip the winding of a grid so its faces point away from the inside point. */
  _orient(i0, i1, inside, rows, cols, v0) {
    if (i1 <= i0) return;
    // test a few triangles spread over the grid; majority vote
    let score = 0;
    const nTri = (i1 - i0) / 3;
    const probes = Math.min(9, nTri);
    for (let k = 0; k < probes; k++) {
      const t = i0 + Math.floor(((k + 0.5) / probes) * nTri) * 3;
      const ia = this.i[t];
      const ib = this.i[t + 1];
      const ic = this.i[t + 2];
      _a.fromArray(this.p, ia * 3);
      _b.fromArray(this.p, ib * 3);
      _c.fromArray(this.p, ic * 3);
      _n.subVectors(_b, _a).cross(_c.sub(_a));
      if (_n.lengthSq() < 1e-12) continue;
      if (inside) {
        const row = Math.floor((ia - v0) / cols);
        inside(Math.min(rows - 1, Math.max(0, row)), _p);
        _b.fromArray(this.p, ia * 3).sub(_p);
        score += _n.dot(_b) >= 0 ? 1 : -1;
      } else score += _n.y >= 0 ? 1 : -1;
    }
    if (score < 0) {
      for (let t = i0; t < i1; t += 3) {
        const x = this.i[t + 1];
        this.i[t + 1] = this.i[t + 2];
        this.i[t + 2] = x;
      }
    }
  }

  /** Flat fan cap over an outline of THREE.Vector3 points (convex or star-shaped from points[0]). */
  fan(points, col, inside) {
    const v0 = this.vcount;
    const i0 = this.i.length;
    for (const q of points) this._v(q.x, q.y, q.z, col);
    for (let k = 1; k < points.length - 1; k++) {
      let a = v0;
      let b = v0 + k;
      let c = v0 + k + 1;
      _a.copy(points[0]);
      _b.copy(points[k]).sub(_a);
      _c.copy(points[k + 1]).sub(_a);
      _n.crossVectors(_b, _c);
      if (inside) {
        _b.copy(_a).sub(inside);
        if (_n.dot(_b) < 0) {
          const x = b;
          b = c;
          c = x;
        }
      }
      this.i.push(a, b, c);
    }
    this.auto.push(v0, this.vcount);
    this.autoTris.push(i0, this.i.length);
    return this;
  }

  /**
   * Append a cached primitive. If col is a THREE.Color it paints every vertex; if null, the
   * geometry's own 'color' attribute is used (multi-colour primitives). cell (atlas cell index)
   * maps the geometry's own uvs into that cell; otherwise it uses the SOLID cell.
   */
  geo(geometry, matrix, col = null, cell = -1) {
    const v0 = this.vcount;
    const pos = geometry.attributes.position;
    const nrm = geometry.attributes.normal;
    const gcol = geometry.attributes.color;
    const guv = geometry.attributes.uv;
    const gUvAtlas = !!geometry.userData.atlasUv; // uvs already point into the atlas (Part-made)
    _m3.getNormalMatrix(matrix);
    for (let k = 0; k < pos.count; k++) {
      _p.fromBufferAttribute(pos, k).applyMatrix4(matrix);
      _n.fromBufferAttribute(nrm, k).applyMatrix3(_m3).normalize();
      this.p.push(_p.x, _p.y, _p.z);
      this.n.push(_n.x, _n.y, _n.z);
      if (col) this.c.push(col.r, col.g, col.b);
      else if (gcol) this.c.push(gcol.getX(k), gcol.getY(k), gcol.getZ(k));
      else this.c.push(1, 1, 1);
      if (cell >= 0 && guv) {
        cellUv(cell, guv.getX(k), guv.getY(k), _uv);
        this.uv.push(_uv[0], _uv[1]);
      } else if (gUvAtlas && guv) this.uv.push(guv.getX(k), guv.getY(k));
      else this.uv.push(SOLID_UV[0], SOLID_UV[1]);
    }
    const flip = matrix.determinant() < 0;
    if (geometry.index) {
      const idx = geometry.index.array;
      for (let k = 0; k < idx.length; k += 3) {
        if (flip) this.i.push(v0 + idx[k], v0 + idx[k + 2], v0 + idx[k + 1]);
        else this.i.push(v0 + idx[k], v0 + idx[k + 1], v0 + idx[k + 2]);
      }
    } else {
      for (let k = 0; k < pos.count; k += 3) {
        if (flip) this.i.push(v0 + k, v0 + k + 2, v0 + k + 1);
        else this.i.push(v0 + k, v0 + k + 1, v0 + k + 2);
      }
    }
    return this;
  }

  /** Accumulate face normals for grid/fan vertices, then return packed typed arrays. */
  build() {
    const P = this.p;
    const N = this.n;
    const I = this.i;
    for (let r = 0; r < this.autoTris.length; r += 2) {
      for (let t = this.autoTris[r]; t < this.autoTris[r + 1]; t += 3) {
        const a = I[t] * 3;
        const b = I[t + 1] * 3;
        const c = I[t + 2] * 3;
        const ux = P[b] - P[a];
        const uy = P[b + 1] - P[a + 1];
        const uz = P[b + 2] - P[a + 2];
        const vx = P[c] - P[a];
        const vy = P[c + 1] - P[a + 1];
        const vz = P[c + 2] - P[a + 2];
        const nx = uy * vz - uz * vy;
        const ny = uz * vx - ux * vz;
        const nz = ux * vy - uy * vx;
        for (const o of [a, b, c]) {
          N[o] += nx;
          N[o + 1] += ny;
          N[o + 2] += nz;
        }
      }
    }
    for (let r = 0; r < this.auto.length; r += 2) {
      for (let v = this.auto[r]; v < this.auto[r + 1]; v++) {
        const o = v * 3;
        const l = Math.hypot(N[o], N[o + 1], N[o + 2]) || 1;
        N[o] /= l;
        N[o + 1] /= l;
        N[o + 2] /= l;
        if (N[o] === 0 && N[o + 1] === 0 && N[o + 2] === 0) N[o + 1] = 1;
      }
    }
    return {
      pos: new Float32Array(P),
      nrm: new Float32Array(N),
      col: new Float32Array(this.c),
      uv: new Float32Array(this.uv),
      idx: new Uint32Array(I),
      nv: this.vcount,
      ni: I.length,
    };
  }

  get empty() {
    return this.i.length === 0;
  }
}
