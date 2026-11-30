// APEX DROP next — SBandPool: instanced kit items ordered along the track distance s.
//
// The world is a ribbon along s. For one kit item a pool holds up to three InstancedMesh
// objects (LOD0, LOD1, impostor/LOD2). Instances are stored once, sorted by s, in a master
// matrix buffer. Each frame the pool finds the contiguous index range that falls in each LOD's
// s-band around the camera with two binary searches and copies that slice into the LOD's
// instance buffer (a memcpy only when the range changed). No per-instance frustum tests, no
// scene-graph churn, no allocation while streaming.
//
// Usage:
//   const pool = new SBandPool({
//     name: 'spruce', category: 'scenery', capacity: 4000,
//     lods: [
//       { geometry: g0, material: m0, until: 140, castShadow: false },
//       { geometry: g1, material: m1, until: 420 },
//       { geometry: g2, material: m2, until: 1200 },     // impostor
//     ],
//     shadowProxy: { geometry: gp, material: mp, until: 90 }, // optional opaque caster
//     behind: 40,                                         // metres kept behind the camera
//   });
//   pool.add(s, matrix4, color?)  ... pool.commit()       (sorts once)
//   scene.add(pool.object);  each frame: pool.update(cameraS)

import * as THREE from 'three';

/** Layer for shadow-only casters. Shadow cameras enable it; the main camera never does. */
export const SHADOW_ONLY_LAYER = 1;

export class SBandPool {
  constructor({ name = 'pool', category = 'scenery', capacity = 1024, lods, shadowProxy = null, behind = 40 }) {
    this.name = name;
    this.capacity = capacity;
    this.behind = behind;
    this.object = new THREE.Group();
    this.object.name = `pool:${name}`;
    this.object.userData.budget = category;
    this._s = new Float32Array(capacity);
    this._m = new Float32Array(capacity * 16);
    this._c = new Float32Array(capacity * 3);
    this._hasColor = false;
    this.count = 0;
    this._pending = [];
    this.lods = lods.map((l, i) => this._makeLod(l, i, false));
    this.proxy = shadowProxy ? this._makeLod(shadowProxy, 99, true) : null;
  }

  _makeLod(l, i, isProxy) {
    const mesh = new THREE.InstancedMesh(l.geometry, l.material, this.capacity);
    mesh.name = `${this.name}:${isProxy ? 'shadow' : 'lod' + i}`;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.castShadow = isProxy ? true : Boolean(l.castShadow);
    mesh.receiveShadow = !isProxy && l.receiveShadow !== false;
    if (isProxy) {
      // Shadow-only: lives on SHADOW_ONLY_LAYER, which the main camera does not render and
      // every shadow camera enables (lighting/ does that), so it costs no main-pass draw.
      mesh.layers.set(SHADOW_ONLY_LAYER);
      mesh.userData.shadowOnly = true;
    }
    this.object.add(mesh);
    return { mesh, until: l.until, from: 0, a: -1, b: -1 };
  }

  /** Queue one instance. color is optional (THREE.Color). Call commit() after a batch. */
  add(s, matrix, color = null) {
    this._pending.push({ s, e: matrix.elements.slice(), c: color ? [color.r, color.g, color.b] : null });
  }

  /** Remove every instance with s < minS (cheap: shifts the sorted arrays). */
  pruneBefore(minS) {
    let k = 0;
    while (k < this.count && this._s[k] < minS) k++;
    if (!k) return;
    this._s.copyWithin(0, k, this.count);
    this._m.copyWithin(0, k * 16, this.count * 16);
    this._c.copyWithin(0, k * 3, this.count * 3);
    this.count -= k;
    this._invalidate();
  }

  clear() {
    this.count = 0;
    this._pending.length = 0;
    this._invalidate();
  }

  /** Merge pending instances into the sorted store. */
  commit() {
    if (!this._pending.length) return;
    const all = [];
    for (let i = 0; i < this.count; i++) {
      all.push({ s: this._s[i], e: this._m.subarray(i * 16, i * 16 + 16).slice(), c: this._c.subarray(i * 3, i * 3 + 3).slice() });
    }
    for (const p of this._pending) {
      if (p.c) this._hasColor = true;
      all.push({ s: p.s, e: p.e, c: p.c || [1, 1, 1] });
    }
    this._pending.length = 0;
    all.sort((x, y) => x.s - y.s);
    const n = Math.min(all.length, this.capacity);
    if (all.length > this.capacity) console.warn(`[SBandPool:${this.name}] capacity ${this.capacity} exceeded (${all.length})`);
    for (let i = 0; i < n; i++) {
      this._s[i] = all[i].s;
      this._m.set(all[i].e, i * 16);
      this._c.set(all[i].c, i * 3);
    }
    this.count = n;
    this._invalidate();
  }

  _invalidate() {
    for (const l of this.lods) l.a = l.b = -1;
    if (this.proxy) this.proxy.a = this.proxy.b = -1;
  }

  _lower(s) {
    let lo = 0;
    let hi = this.count;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this._s[mid] < s) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  _fill(l, a, b) {
    if (l.a === a && l.b === b) return;
    l.a = a;
    l.b = b;
    const mesh = l.mesh;
    const n = Math.max(0, b - a);
    if (n) {
      mesh.instanceMatrix.array.set(this._m.subarray(a * 16, b * 16), 0);
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, n * 16);
      mesh.instanceMatrix.needsUpdate = true;
      if (this._hasColor) {
        if (!mesh.instanceColor) {
          mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.capacity * 3), 3);
          mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
        }
        mesh.instanceColor.array.set(this._c.subarray(a * 3, b * 3), 0);
        mesh.instanceColor.clearUpdateRanges();
        mesh.instanceColor.addUpdateRange(0, n * 3);
        mesh.instanceColor.needsUpdate = true;
      }
    }
    mesh.count = n;
    mesh.visible = n > 0;
  }

  /**
   * Distribute instances into LOD bands around the camera's track distance.
   * LOD0 covers [camS - behind, camS + until0); LOD k covers [camS + until(k-1), camS + until k).
   */
  update(cameraS, scale = 1) {
    let prevEnd = this._lower(cameraS - this.behind);
    for (let i = 0; i < this.lods.length; i++) {
      const l = this.lods[i];
      const end = this._lower(cameraS + l.until * scale);
      this._fill(l, prevEnd, Math.max(prevEnd, end));
      prevEnd = Math.max(prevEnd, end);
    }
    if (this.proxy) {
      const a = this._lower(cameraS - this.behind);
      const b = this._lower(cameraS + this.proxy.until * scale);
      this._fill(this.proxy, a, b);
    }
  }

  dispose() {
    for (const l of [...this.lods, this.proxy].filter(Boolean)) l.mesh.dispose();
  }
}
