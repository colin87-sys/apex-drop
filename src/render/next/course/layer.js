// APEX DROP next — MergedLayer: one draw for every per-feature mesh of one material (WS4).
//
// The course streams along s: features spawn ahead (up to ~460 m) and are pruned ~90 m behind,
// so per-feature geometry arrives and leaves in roughly FIFO order. A MergedLayer is a fixed
// capacity BufferGeometry used as a ring of entries:
//   add(data)       copies a Part's arrays at the tail and uploads just that range
//   remove(entry)   pops dead entries off the head (moves the draw range start); an entry that
//                   dies out of order is collapsed to degenerate triangles (index range rewrite)
//   recolor(entry)  rewrites one entry's colour range (gates and pads flash when passed)
//   compact()       only when the tail hits capacity: re-pack the live entries from 0
// The mesh is drawn with one call (plus one per shadow cascade if it casts) regardless of how
// many features are alive. Nothing here runs per frame unless the feature set changes.

import * as THREE from 'three';

const HUGE = new THREE.Sphere(new THREE.Vector3(), 1e7);

export class MergedLayer {
  constructor({ name, maxVerts, maxIdx, material, uv = false, castShadow = false, receiveShadow = true }) {
    this.name = name;
    this.maxVerts = maxVerts;
    this.maxIdx = maxIdx;
    const g = new THREE.BufferGeometry();
    const mk = (n, size) => {
      const a = new THREE.BufferAttribute(new Float32Array(n * size), size);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    g.setAttribute('position', mk(maxVerts, 3));
    g.setAttribute('normal', mk(maxVerts, 3));
    g.setAttribute('color', mk(maxVerts, 3));
    if (uv) g.setAttribute('uv', mk(maxVerts, 2));
    const idx = new THREE.BufferAttribute(new Uint32Array(maxIdx), 1);
    idx.setUsage(THREE.DynamicDrawUsage);
    g.setIndex(idx);
    g.boundingSphere = HUGE; // never frustum-culled; shadow cascades still test it
    g.boundingBox = new THREE.Box3(new THREE.Vector3(-1e7, -1e7, -1e7), new THREE.Vector3(1e7, 1e7, 1e7));
    this.geometry = g;
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.name = `course:${name}`;
    this.mesh.castShadow = castShadow;
    this.mesh.receiveShadow = receiveShadow;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
    this.entries = [];
    this.vTail = 0;
    this.iTail = 0;
    this.deadIdx = 0; // indices of degenerate (dead, out-of-order) entries inside the draw range
    this.uv = uv;
  }

  get liveVerts() {
    let n = 0;
    for (const e of this.entries) if (e.alive) n += e.data.nv;
    return n;
  }

  get drawTris() {
    return this.geometry.drawRange.count / 3;
  }

  _write(e) {
    const g = this.geometry;
    const d = e.data;
    const A = g.attributes;
    A.position.array.set(d.pos, e.v0 * 3);
    A.normal.array.set(d.nrm, e.v0 * 3);
    A.color.array.set(d.col, e.v0 * 3);
    if (this.uv && d.uv) A.uv.array.set(d.uv, e.v0 * 2);
    const I = g.index.array;
    for (let k = 0; k < d.ni; k++) I[e.i0 + k] = d.idx[k] + e.v0;
    A.position.addUpdateRange(e.v0 * 3, d.nv * 3);
    A.normal.addUpdateRange(e.v0 * 3, d.nv * 3);
    A.color.addUpdateRange(e.v0 * 3, d.nv * 3);
    A.position.needsUpdate = A.normal.needsUpdate = A.color.needsUpdate = true;
    if (this.uv) {
      A.uv.addUpdateRange(e.v0 * 2, d.nv * 2);
      A.uv.needsUpdate = true;
    }
    g.index.addUpdateRange(e.i0, d.ni);
    g.index.needsUpdate = true;
  }

  /** Append one Part's built data. Returns the entry handle (or null when it cannot fit). */
  add(data) {
    if (!data || !data.ni) return null;
    if (this.vTail + data.nv > this.maxVerts || this.iTail + data.ni > this.maxIdx) this.compact();
    if (this.vTail + data.nv > this.maxVerts || this.iTail + data.ni > this.maxIdx) {
      console.warn(`[course:${this.name}] capacity exceeded (${this.liveVerts + data.nv} verts)`);
      return null;
    }
    const e = { data, v0: this.vTail, i0: this.iTail, alive: true };
    this.vTail += data.nv;
    this.iTail += data.ni;
    this.entries.push(e);
    this._write(e);
    this._range();
    return e;
  }

  remove(e) {
    if (!e || !e.alive) return;
    e.alive = false;
    let k = 0;
    while (k < this.entries.length && !this.entries[k].alive) {
      if (this.entries[k].hole) this.deadIdx -= this.entries[k].data.ni;
      k++;
    }
    if (k) this.entries.splice(0, k);
    if (!this.entries.length) {
      this.vTail = 0;
      this.iTail = 0;
      this.deadIdx = 0;
    } else if (this.entries.indexOf(e) >= 0) {
      // out-of-order death: collapse its triangles onto one vertex
      const I = this.geometry.index.array;
      I.fill(e.v0, e.i0, e.i0 + e.data.ni);
      this.geometry.index.addUpdateRange(e.i0, e.data.ni);
      this.geometry.index.needsUpdate = true;
      e.hole = true;
      this.deadIdx += e.data.ni;
      // a long-lived entry near the head (record arch, zone gate) pins the draw range start;
      // re-pack once holes are a large share of what is drawn
      const drawn = this.iTail - this.entries[0].i0;
      if (this.deadIdx > 3000 && this.deadIdx > drawn * 0.25) {
        this.compact();
        return;
      }
    }
    this._range();
  }

  /** Replace an entry's vertex colours (same length) and upload them. */
  recolor(e, col) {
    if (!e || !e.alive) return;
    e.data.col = col;
    const A = this.geometry.attributes.color;
    A.array.set(col, e.v0 * 3);
    A.addUpdateRange(e.v0 * 3, e.data.nv * 3);
    A.needsUpdate = true;
  }

  compact() {
    this.compactions = (this.compactions || 0) + 1;
    const live = this.entries.filter((e) => e.alive);
    this.entries = live;
    this.vTail = 0;
    this.iTail = 0;
    this.deadIdx = 0;
    const A = this.geometry.attributes;
    for (const k of Object.keys(A)) A[k].clearUpdateRanges();
    this.geometry.index.clearUpdateRanges();
    for (const e of live) {
      e.v0 = this.vTail;
      e.i0 = this.iTail;
      this.vTail += e.data.nv;
      this.iTail += e.data.ni;
      this._write(e);
    }
    this._range();
  }

  clear() {
    for (const e of this.entries) e.alive = false;
    this.entries = [];
    this.vTail = 0;
    this.iTail = 0;
    this.deadIdx = 0;
    this._range();
  }

  _range() {
    const start = this.entries.length ? this.entries[0].i0 : 0;
    const count = this.iTail - start;
    this.geometry.setDrawRange(start, count);
    this.mesh.visible = count > 0;
  }
}
