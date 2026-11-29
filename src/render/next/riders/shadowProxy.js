// APEX DROP next — low-poly shadow caster for the local rider (quality.js riderShadowProxy).
//
// The local rider is 55-80k triangles over ~12 meshes; drawing all of it again into the shadow
// map costs as much as the main pass. On tiers with riderShadowProxy the rider's meshes stop
// casting and each one gets a shadow-only child (core/instancing SHADOW_ONLY_LAYER: shadow
// cameras render it, the main camera never does) whose geometry is the source mesh clustered
// on a ~4 cm grid. That is well under one shadow texel on those tiers (1024 px over ~55 m), so
// the cast shadow keeps the rider's silhouette at a few percent of the triangles. The proxy is
// a child with an identity transform, so it follows every slot, pivot and squash the rig
// applies, and it hides with its source mesh. Rider meshes are not skinned (rigid slots).
//
// The rig lives in src/render/rider.js (not ours): meshes appear when the modular outfit or
// vehicle finishes loading, so sync() runs every frame (one traverse of the rider tree) and
// picks new meshes up; turning the knob off restores every source mesh's castShadow.

import * as THREE from 'three';
import { SHADOW_ONLY_LAYER } from '../core/instancing.js';

/** Cluster cell edge in world metres. */
const CELL_M = 0.07;
/** Keep at least this many cells across a mesh's longest side (small parts keep a shape). */
const MIN_CELLS = 6;

const _s = new THREE.Vector3();
const _t = new THREE.Vector3();
const _q = new THREE.Quaternion();
const EMPTY = new THREE.BufferGeometry();

/**
 * Vertex clustering: snap every vertex to a grid cell, put one vertex per occupied cell (the
 * mean of its members), keep the triangles whose three corners land in three different cells,
 * once each. Returns a position-only indexed BufferGeometry in the source's local space.
 */
export function clusterGeometry(geo, cell) {
  const pos = geo.attributes.position;
  if (!pos) return null;
  if (!geo.boundingBox) geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const ext = Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z, 1e-6);
  const c = Math.max(1e-5, Math.min(cell, ext / MIN_CELLS));
  const K = Math.ceil(ext / c) + 2;
  const n = pos.count;
  const cid = new Int32Array(n);
  const cells = new Map();
  const sum = [];
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const key = Math.floor((x - bb.min.x) / c) + K * (Math.floor((y - bb.min.y) / c) + K * Math.floor((z - bb.min.z) / c));
    let id = cells.get(key);
    if (id === undefined) {
      id = cells.size;
      cells.set(key, id);
      sum.push(0, 0, 0, 0);
    }
    cid[i] = id;
    sum[id * 4] += x;
    sum[id * 4 + 1] += y;
    sum[id * 4 + 2] += z;
    sum[id * 4 + 3]++;
  }
  const nc = cells.size;
  const out = new Float32Array(nc * 3);
  for (let k = 0; k < nc; k++) {
    const w = sum[k * 4 + 3];
    out[k * 3] = sum[k * 4] / w;
    out[k * 3 + 1] = sum[k * 4 + 1] / w;
    out[k * 3 + 2] = sum[k * 4 + 2] / w;
  }
  const index = geo.index;
  const start = Math.max(0, geo.drawRange.start);
  const total = index ? index.count : n;
  const end = Math.min(total, start + geo.drawRange.count);
  const tris = [];
  const seen = new Set();
  for (let t = start; t + 2 < end; t += 3) {
    const a = cid[index ? index.getX(t) : t];
    const b = cid[index ? index.getX(t + 1) : t + 1];
    const d = cid[index ? index.getX(t + 2) : t + 2];
    if (a === b || b === d || a === d) continue;
    // orientation-free key (the proxy draws both sides): sorted corner ids
    const lo = Math.min(a, b, d);
    const hi = Math.max(a, b, d);
    const mid = a + b + d - lo - hi;
    const key = (lo * nc + mid) * nc + hi;
    if (seen.has(key)) continue;
    seen.add(key);
    tris.push(a, b, d);
  }
  if (!tris.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(out, 3));
  g.setIndex(nc > 65535 ? new THREE.Uint32BufferAttribute(tris, 1) : new THREE.Uint16BufferAttribute(tris, 1));
  g.computeBoundingSphere();
  return g;
}

export class RiderShadowProxy {
  constructor() {
    this.enabled = false;
    // never drawn in the main pass; the shadow pass only reads side (both: the clustered shell
    // is not reliably closed) and the absence of alpha maps
    this.material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
    this.material.name = 'riderShadowProxy';
    this.material.userData.__adopted = true; // no aerial/CSM hooks: it has no lit program
    this.proxies = new Map(); // source mesh -> proxy mesh
    this.geos = new WeakMap(); // source geometry -> clustered geometry (or null)
    this._stamp = 0;
  }

  /** Call once per frame before rendering. on = tier.riderShadowProxy. */
  sync(root, on) {
    if (!root) return;
    if (!on) {
      if (this.enabled) this._disable();
      return;
    }
    this.enabled = true;
    const stamp = ++this._stamp;
    root.traverse((o) => {
      if (!o.isMesh || o.userData.apexShadowProxy || o.isSkinnedMesh || o.isInstancedMesh) return;
      let p = this.proxies.get(o);
      if (o.castShadow) {
        // a new caster, or the rig re-enabled one we took over: cast from the proxy instead
        o.castShadow = false;
        if (!p) {
          p = this._makeProxy(o);
          this.proxies.set(o, p);
        }
        o.userData.apexShadowProxied = true;
      }
      if (!p) return;
      p.userData.stamp = stamp;
      if (p.userData.srcGeo !== o.geometry) this._setGeometry(p, o);
      if (p.parent !== o) o.add(p);
    });
    // meshes the rig dropped (outfit / vehicle swap): forget them and free their proxies
    for (const [src, p] of this.proxies) {
      if (p.userData.stamp === stamp) continue;
      this.proxies.delete(src);
      if (p.parent) p.parent.remove(p);
      this._release(p.geometry);
    }
  }

  _release(g) {
    if (g === EMPTY) return;
    for (const p of this.proxies.values()) if (p.geometry === g) return;
    g.dispose();
  }

  _makeProxy(src) {
    const p = new THREE.Mesh(EMPTY, this.material);
    p.name = `${src.name || 'mesh'}:shadowProxy`;
    p.layers.set(SHADOW_ONLY_LAYER);
    p.castShadow = true;
    p.receiveShadow = false;
    p.userData.apexShadowProxy = true;
    p.userData.shadowOnly = true;
    p.userData.stamp = this._stamp;
    this._setGeometry(p, src);
    src.add(p);
    return p;
  }

  _setGeometry(p, src) {
    const g = src.geometry;
    p.userData.srcGeo = g;
    let pg = this.geos.get(g);
    if (pg === undefined) {
      src.updateWorldMatrix(true, false);
      src.matrixWorld.decompose(_t, _q, _s);
      const scale = Math.max(1e-4, (Math.abs(_s.x) + Math.abs(_s.y) + Math.abs(_s.z)) / 3);
      pg = clusterGeometry(g, CELL_M / scale);
      this.geos.set(g, pg);
    }
    p.geometry = pg || EMPTY;
    p.visible = Boolean(pg);
  }

  _disable() {
    this.enabled = false;
    const geos = new Set();
    for (const [src, p] of this.proxies) {
      if (src.userData.apexShadowProxied) src.castShadow = true;
      src.userData.apexShadowProxied = false;
      if (p.parent) p.parent.remove(p);
      if (p.geometry !== EMPTY) geos.add(p.geometry);
    }
    this.proxies.clear();
    // free the GPU buffers; the clustered geometries stay cached (WeakMap by source) and upload
    // again if the tier drops back
    for (const g of geos) g.dispose();
  }

  /** Triangles the proxies cast (debug). */
  stats() {
    let tris = 0;
    let src = 0;
    for (const [s, p] of this.proxies) {
      if (!p.visible || !p.geometry.index) continue;
      tris += p.geometry.index.count / 3;
      const gi = s.geometry.index;
      src += (gi ? gi.count : s.geometry.attributes.position.count) / 3;
    }
    return { proxies: this.proxies.size, tris: Math.round(tris), sourceTris: Math.round(src) };
  }
}
