// APEX DROP next — MergedLayer: one draw for every per-feature mesh of one material (WS4).
//
// The course streams along s: features spawn ahead (up to ~460 m) and are pruned ~90 m behind,
// so per-feature geometry arrives and leaves in roughly FIFO order. A MergedLayer is a fixed
// capacity BufferGeometry used as a ring of entries:
//   add(data)       copies a Part's arrays at the tail and uploads just that range
//   remove(entry)   pops dead entries off the head (moves the draw range start); an entry that
//                   dies out of order is collapsed to degenerate triangles (index range rewrite)
//   recolor(entry)  rewrites one entry's colour range (gates and pads flash when passed)
//   step(budget)    time-sliced repack: once the ring wastes a large share of its capacity
//                   (dead head space and holes), live entries are moved down toward 0 a few
//                   thousand vertices per frame. Every intermediate state draws correctly: a
//                   moved entry's old index range is overwritten or collapsed in the same step,
//                   and an entry is only ever moved down past ranges that were already moved.
//   compact()       synchronous repack, only when an add cannot fit at all (fallback)
// The mesh is drawn with one call (plus one per shadow cascade if it casts) regardless of how
// many features are alive. Nothing here runs per frame unless the feature set changes.

import * as THREE from 'three';

const HUGE = new THREE.Sphere(new THREE.Vector3(), 1e7);

export class MergedLayer {
  constructor({ name, maxVerts, maxIdx, material, uv = true, castShadow = false, receiveShadow = true }) {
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
    this.packing = null; // { k, v, i } while a sliced repack runs
    this.packThreshold = 0.25; // start a sliced repack when this share of capacity is wasted
  }

  /** Vertices in the draw range that belong to no live entry (head space + holes). */
  get wastedVerts() {
    return this.vTail - this.liveVerts;
  }

  _maybePack() {
    if (this.packing || !this.entries.length) return;
    const nearFull = this.vTail > this.maxVerts * 0.7 || this.iTail > this.maxIdx * 0.7;
    if (!nearFull && this.deadIdx < this.maxIdx * 0.1) return;
    if (this.wastedVerts < this.maxVerts * this.packThreshold && this.deadIdx < this.maxIdx * 0.1) return;
    this.packing = { k: 0, v: 0, i: 0, deg: 0 };
  }

  /** Move up to ~budget vertices of live entries down toward 0. Returns true while packing. */
  step(budget = 6000) {
    const P = this.packing;
    if (!P) return false;
    const I = this.geometry.index.array;
    const idx = this.geometry.index;
    // invariant: [P.i, P.deg) holds only degenerate triangles; everything between the moved block
    // and the next unmoved live entry is made degenerate before it can enter the draw range
    while (budget > 0 && P.k < this.entries.length) {
      const e = this.entries[P.k++];
      if (!e.alive) continue;
      const d = e.data;
      if (e.v0 !== P.v || e.i0 !== P.i) {
        e.v0 = P.v;
        e.i0 = P.i;
        this._write(e);
        e.hole = false;
        budget -= d.nv;
        // next live entry not yet moved (or the tail)
        let next = this.iTail;
        for (let q = P.k; q < this.entries.length; q++) {
          if (this.entries[q].alive) {
            next = this.entries[q].i0;
            break;
          }
        }
        const from = Math.max(e.i0 + d.ni, P.deg);
        if (next > from) {
          I.fill(0, from, next);
          idx.addUpdateRange(from, next - from);
          idx.needsUpdate = true;
          budget -= (next - from) / 12;
        }
        P.deg = Math.max(P.deg, next);
      }
      P.v += d.nv;
      P.i += d.ni;
      P.deg = Math.max(P.deg, P.i);
    }
    if (P.k >= this.entries.length) {
      this.entries = this.entries.filter((e) => e.alive);
      this.vTail = P.v;
      this.iTail = P.i;
      this.deadIdx = 0;
      this.packing = null;
      this.compactions = (this.compactions || 0) + 1;
    }
    this._range();
    return !!this.packing;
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
    if (this.vTail + data.nv > this.maxVerts || this.iTail + data.ni > this.maxIdx) {
      if (this.packing) this.step(Infinity);
      if (this.vTail + data.nv > this.maxVerts || this.iTail + data.ni > this.maxIdx) this.compact();
    }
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
    this._maybePack();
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
    if (k) {
      this.entries.splice(0, k);
      if (this.packing) this.packing.k = Math.max(0, this.packing.k - k);
    }
    if (!this.entries.length) {
      this.vTail = 0;
      this.iTail = 0;
      this.deadIdx = 0;
      this.packing = null;
    } else if (this.entries.indexOf(e) >= 0) {
      // out-of-order death: collapse its triangles onto one vertex
      const I = this.geometry.index.array;
      I.fill(e.v0, e.i0, e.i0 + e.data.ni);
      this.geometry.index.addUpdateRange(e.i0, e.data.ni);
      this.geometry.index.needsUpdate = true;
      e.hole = true;
      this.deadIdx += e.data.ni;
      // a long-lived entry near the head (record arch, zone gate) pins the draw range start;
      // a sliced repack starts once holes are a large share of what is drawn
      const drawn = this.iTail - this.entries[0].i0;
      if (!this.packing && this.deadIdx > 3000 && this.deadIdx > drawn * 0.25) this.packing = { k: 0, v: 0, i: 0, deg: 0 };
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
    this.packing = null;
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
    this.packing = null;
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
