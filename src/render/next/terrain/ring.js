// APEX DROP next — a ring buffer of terrain chunks inside ONE geometry (one draw call) (WS3).
//
// Chunk c lives in slot c mod slots. Committing a chunk copies the builder's finished vertex
// data into its slot and marks only that range for upload (addUpdateRange); nothing is rewritten
// per frame. Slots never committed (or cleared) hold degenerate triangles at the origin.

import * as THREE from 'three';

export class ChunkRing {
  constructor({ name, builder, slots, holeAfter = -1, material, budget }) {
    this.name = name;
    this.slots = slots;
    this.vps = builder.nv; // vertices per slot
    this.builder = builder;
    const nv = slots * this.vps;
    const geo = new THREE.BufferGeometry();
    const mk = (arr, size, norm = false) => {
      const a = new THREE.BufferAttribute(arr, size, norm);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    geo.setAttribute('position', mk(new Float32Array(nv * 3), 3));
    geo.setAttribute('normal', mk(new Float32Array(nv * 3), 3));
    geo.setAttribute('aSU', mk(new Float32Array(nv * 2), 2));
    geo.setAttribute('aTCol', mk(new Uint8Array(nv * 4), 4, true));
    geo.setAttribute('aTMat', mk(new Uint8Array(nv * 4), 4, true));
    const tpl = builder.indexTemplate(holeAfter);
    const idx = new Uint32Array(tpl.length * slots);
    for (let k = 0; k < slots; k++) {
      const off = k * this.vps;
      for (let i = 0; i < tpl.length; i++) idx[k * tpl.length + i] = tpl[i] + off;
    }
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
    this.geometry = geo;
    this.mesh = new THREE.Mesh(geo, material);
    this.mesh.name = name;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = true;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.userData.budget = budget;
    this.resident = new Float64Array(slots).fill(NaN);
  }

  slotOf(c) {
    return ((c % this.slots) + this.slots) % this.slots;
  }

  has(c) {
    return this.resident[this.slotOf(c)] === c;
  }

  /** Copy the builder's finished chunk c into its slot. */
  commit(c, b = this.builder) {
    const k = this.slotOf(c);
    const v0 = k * this.vps;
    const g = this.geometry.attributes;
    this._put(g.position, b.pos, 3, v0);
    this._put(g.normal, b.nrm, 3, v0);
    this._put(g.aSU, b.su, 2, v0);
    this._put(g.aTCol, b.col, 4, v0);
    this._put(g.aTMat, b.mat, 4, v0);
    this.resident[k] = c;
  }

  _put(attr, src, size, v0) {
    attr.array.set(src, v0 * size);
    attr.addUpdateRange(v0 * size, this.vps * size);
    attr.needsUpdate = true;
  }

  clear() {
    const g = this.geometry.attributes;
    g.position.array.fill(0);
    g.position.clearUpdateRanges();
    g.position.needsUpdate = true;
    this.resident.fill(NaN);
  }
}
