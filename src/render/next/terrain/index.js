// APEX DROP next — track surface, mid-ground shell, far vista and water (owned by WS3).
//
// WS0 placeholder: static chunks of the ground built once when they enter range (no per-frame
// vertex rewrites), matching terrain.groundY exactly inside the playable width. WS3 replaces the
// internals; keep the interface:
//   new NextTerrain(ctx)      ctx = { scene, renderer, camera, tier }
//   setTerrain(terrain)       new run / new seed: drop every chunk
//   update(game, dt)          stream chunks around game.s (time-sliced)
//   frame(frame)              per-frame, after the camera moved (optional)
//   heightAt(s, u)            visual ground height incl. flanks (for kits placing props)

import * as THREE from 'three';
import { TRACK } from '../../../sim/constants.js';
import { makeMaterial } from '../core/materials.js';

const CHUNK = 64; // metres of s per chunk
const DS = 2; // s resolution
const U_EDGE = 140;
const U_STEPS = (() => {
  const out = [];
  for (let u = -U_EDGE; u <= U_EDGE + 1e-6; ) {
    out.push(u);
    const a = Math.abs(u);
    u += a < TRACK.halfWidth + 2 ? 1 : a < 40 ? 3 : 8;
  }
  return out;
})();

export class NextTerrain {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = new THREE.Group();
    this.root.name = 'next:terrain';
    this.root.userData.budget = 'track';
    ctx.scene.add(this.root);
    this.terrain = null;
    this.chunks = new Map();
    this.mat = makeMaterial('standard', { vertexColors: true, roughness: 0.92, metalness: 0 });
    this._c = new THREE.Color();
    this._d = new THREE.Color();
  }

  setTerrain(terrain) {
    this.terrain = terrain;
    for (const m of this.chunks.values()) {
      this.root.remove(m);
      m.geometry.dispose();
    }
    this.chunks.clear();
  }

  heightAt(s, u) {
    const t = this.terrain;
    const a = Math.abs(u);
    if (a <= TRACK.halfWidth) return t.groundY(s, u);
    // Outside the playable width: start from the edge height, add the legacy flank rise and
    // rolling hills, then fall gently away into open valleys (no runaway parabolic bowl).
    const edgeU = Math.sign(u) * TRACK.halfWidth;
    let y = t.groundY(s, edgeU);
    const out = a - TRACK.halfWidth;
    const hillWave = Math.sin(s * 0.02 + u * 0.09) * 3.8 + Math.cos(s * 0.011 - u * 0.06) * 2.8;
    y += Math.min(5.5, out * 0.22) + hillWave * Math.min(1, out / 14) - Math.max(0, out - 24) * 0.16;
    return y;
  }

  _build(ci) {
    const t = this.terrain;
    const s0 = ci * CHUNK;
    const ns = CHUNK / DS + 1;
    const nu = U_STEPS.length;
    const pos = new Float32Array(ns * nu * 3);
    const col = new Float32Array(ns * nu * 3);
    let k = 0;
    for (let i = 0; i < ns; i++) {
      const s = s0 + i * DS;
      const cx = t.centerX(s);
      const info = t.getBiomeInfo(s);
      this._c.set(info.biome.groundBase).lerp(this._d.set(info.nextBiome.groundBase), info.blend);
      for (let j = 0; j < nu; j++) {
        const u = U_STEPS[j];
        pos[k * 3] = cx + u;
        pos[k * 3 + 1] = this.heightAt(s, u);
        pos[k * 3 + 2] = -s;
        col[k * 3] = this._c.r;
        col[k * 3 + 1] = this._c.g;
        col[k * 3 + 2] = this._c.b;
        k++;
      }
    }
    const idx = [];
    for (let i = 0; i < ns - 1; i++) {
      for (let j = 0; j < nu - 1; j++) {
        const a = i * nu + j;
        const b = a + 1;
        const c = a + nu;
        const d = c + 1;
        idx.push(a, b, d, a, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, this.mat);
    mesh.receiveShadow = true;
    mesh.name = `terrain:${ci}`;
    return mesh;
  }

  update(game) {
    if (!this.terrain) this.setTerrain(game.terrain);
    const s = game.s;
    const c0 = Math.floor((s - 80) / CHUNK);
    const c1 = Math.floor((s + 760) / CHUNK);
    let built = 0;
    for (let c = Math.max(0, c0); c <= c1; c++) {
      if (this.chunks.has(c)) continue;
      if (built >= 2 && this.chunks.size > 0 && c > Math.floor(s / CHUNK) + 2) break; // time-slice
      const m = this._build(c);
      this.chunks.set(c, m);
      this.root.add(m);
      built++;
    }
    for (const [c, m] of this.chunks) {
      if (c < c0 || c > c1 + 1) {
        this.root.remove(m);
        m.geometry.dispose();
        this.chunks.delete(c);
      }
    }
  }

  /** Build every chunk in range now (shot staging). */
  buildAllNow(game) {
    for (let i = 0; i < 40; i++) this.update(game);
  }

  frame() {}
}
