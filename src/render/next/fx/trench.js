// APEX DROP next — carve trenches and tyre ruts (WS10): a flat darker band pressed into the track.
//
// Same stamping as the legacy TrailTracks (terrain-conforming quads in a ring buffer, one or two
// lanes per vehicle, sub-stepped on fast frames), restyled: no texture, no soft edges, and a
// MULTIPLY blend, so the band darkens whatever the terrain shader lit there (lit snow -> lit
// lavender band, shaded snow -> deeper band, the toon bands and shadows carry through) instead of
// being a painted strip on top. Each quad's tint is pre-mixed toward white as it ages, so the
// band fades without alpha. Custom ShaderMaterial (no fog: a multiplier must not be fogged; it
// fades to 1.0 with distance instead). One draw, ~1.1k triangles at the cap.
//
// Interface (src/main.js, shots.js): update(game, riderPos, dt), clear().

import * as THREE from 'three';
import { surfaceFx } from './palette.js';

const MAX_QUADS = 480;
const VPQ = 6;
const LIFE = 3.0; // s; at 45 m/s that is ~135 m, all of what the chase camera can see behind it
const MIN_STAMP = 0.3;
const LIFT = 0.06;

const VS = /* glsl */ `
attribute vec4 aTint;
varying vec4 vTint;
varying float vDist;
void main() {
  vTint = aTint;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vDist = length(wp.xyz - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const FS = /* glsl */ `
varying vec4 vTint;
varying float vDist;
void main() {
  float a = vTint.a * (1.0 - smoothstep(90.0, 160.0, vDist));
  gl_FragColor = vec4(mix(vec3(1.0), vTint.rgb, a), 1.0);
}
`;

export class CarveTrench {
  constructor(scene, ground = null) {
    this.ground = ground; // optional visual height source (NextTerrain.heightAt)
    this.pos = new Float32Array(MAX_QUADS * VPQ * 3);
    this.tint = new Float32Array(MAX_QUADS * VPQ * 4);
    this.age = new Float32Array(MAX_QUADS);
    this.on = new Uint8Array(MAX_QUADS);
    this.base = new Float32Array(MAX_QUADS * 4); // tint rgb + strength at stamp time
    const g = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.tintAttr = new THREE.BufferAttribute(this.tint, 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.posAttr);
    g.setAttribute('aTint', this.tintAttr);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
    const mat = new THREE.ShaderMaterial({
      vertexShader: VS,
      fragmentShader: FS,
      transparent: true,
      depthWrite: false,
      blending: THREE.MultiplyBlending,
      premultipliedAlpha: true,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    mat.name = 'fx:trench';
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.name = 'fx:trench';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.userData.budget = 'fx';
    // visible until the first update so a precompile sees the program; hidden while empty after
    scene.add(this.mesh);
    this.cursor = 0;
    this.live = 0;
    this.hasPrev = false;
    this.prevS = 0;
    this.prevU = 0;
    this.prevVehicle = null;
    this.edges = [new Float32Array(6), new Float32Array(6)];
    this.edgeOk = [false, false];
    this._e = new Float32Array(6);
  }

  clear() {
    this.on.fill(0);
    this.pos.fill(0);
    this.tint.fill(0);
    this.posAttr.needsUpdate = true;
    this.tintAttr.needsUpdate = true;
    this.cursor = 0;
    this.live = 0;
    this.mesh.visible = false;
    this.hasPrev = false;
    this.prevVehicle = null;
    this.edgeOk[0] = this.edgeOk[1] = false;
  }

  _h(terrain, s, u) {
    const y = terrain.groundY(s, u);
    if (this.ground && this.ground.heightAt) {
      const v = this.ground.heightAt(s, u);
      if (Number.isFinite(v)) return Math.max(y, v);
    }
    return y;
  }

  _edge(terrain, s, laneU, halfW, out) {
    const cx = terrain.centerX(s);
    const yc = this._h(terrain, s, laneU);
    out[0] = cx + laneU - halfW;
    out[1] = Math.max(this._h(terrain, s, laneU - halfW), yc - 0.04) + LIFT;
    out[2] = -s;
    out[3] = cx + laneU + halfW;
    out[4] = Math.max(this._h(terrain, s, laneU + halfW), yc - 0.04) + LIFT;
    out[5] = -s;
  }

  _stamp(a, b, col, strength) {
    const i = this.cursor;
    this.cursor = (i + 1) % MAX_QUADS;
    const p = this.pos;
    const o = i * VPQ * 3;
    // prevL prevR currL | prevR currR currL
    p[o] = a[0]; p[o + 1] = a[1]; p[o + 2] = a[2];
    p[o + 3] = a[3]; p[o + 4] = a[4]; p[o + 5] = a[5];
    p[o + 6] = b[0]; p[o + 7] = b[1]; p[o + 8] = b[2];
    p[o + 9] = a[3]; p[o + 10] = a[4]; p[o + 11] = a[5];
    p[o + 12] = b[3]; p[o + 13] = b[4]; p[o + 14] = b[5];
    p[o + 15] = b[0]; p[o + 16] = b[1]; p[o + 17] = b[2];
    this.on[i] = 1;
    this.age[i] = 0;
    this.base[i * 4] = col.r; this.base[i * 4 + 1] = col.g; this.base[i * 4 + 2] = col.b; this.base[i * 4 + 3] = strength;
    const T = this.tint;
    for (let v = 0; v < VPQ; v++) {
      const ot = (i * VPQ + v) * 4;
      T[ot] = col.r; T[ot + 1] = col.g; T[ot + 2] = col.b; T[ot + 3] = strength;
    }
    this.live++;
    this._posDirty = true;
  }

  update(game, riderPos, dt) {
    if (this.hasPrev && (game.s < this.prevS - 5 || game.s > this.prevS + 30)) this.clear();
    let live = 0;
    const T = this.tint;
    for (let i = 0; i < MAX_QUADS; i++) {
      if (!this.on[i]) continue;
      const a = (this.age[i] += dt);
      const o = i * VPQ * 4;
      let k = 0;
      if (a >= LIFE) {
        this.on[i] = 0;
      } else {
        const f = Math.max(0, (a / LIFE - 0.5) / 0.5);
        k = this.base[i * 4 + 3] * (1 - f * f);
        live++;
      }
      for (let v = 0; v < VPQ; v++) {
        T[o + v * 4] = this.base[i * 4];
        T[o + v * 4 + 1] = this.base[i * 4 + 1];
        T[o + v * 4 + 2] = this.base[i * 4 + 2];
        T[o + v * 4 + 3] = k;
      }
    }
    if (live || this.live) this.tintAttr.needsUpdate = true;
    this.live = live;

    const chasm = game.terrain.getChasmInfo(game.s);
    const grounded = game.mode === 'ground' && game.h <= 0.25 && !chasm.inChasm;
    if (!grounded || this.prevVehicle !== game.vehicle) {
      this.hasPrev = false;
      this.edgeOk[0] = this.edgeOk[1] = false;
      this.prevVehicle = game.vehicle;
      if (!grounded) return this._finish();
    }
    const ds = game.s - this.prevS;
    if (this.hasPrev && ds < MIN_STAMP) return this._finish();

    const fx = surfaceFx(game.terrain.getBiomeInfo(game.s).biome);
    const carve = Math.min(1, game.carveIntensity || 0);
    const strength = fx.trenchA * (0.85 + 0.15 * carve);
    const v = game.vehicle;
    let n, off0, off1, hw;
    if (v === 'ski') { n = 2; off0 = -0.24; off1 = 0.24; hw = 0.12; }
    else if (v === 'bike') { n = 1; off0 = 0; off1 = 0; hw = 0.16; }
    else if (v === 'wing') { n = 2; off0 = -0.2; off1 = 0.2; hw = 0.1; }
    else { n = 1; off0 = 0; off1 = 0; hw = 0.36 - carve * 0.05; }

    const steps = this.hasPrev ? Math.min(8, Math.max(1, Math.ceil(ds / 1.1))) : 1;
    const s0 = this.hasPrev ? this.prevS : game.s;
    const u0 = this.hasPrev ? this.prevU : game.u;
    for (let st = 1; st <= steps; st++) {
      const f = st / steps;
      const s = s0 + (game.s - s0) * f;
      const u = u0 + (game.u - u0) * f;
      for (let l = 0; l < n; l++) {
        this._edge(game.terrain, s, u + (l ? off1 : off0), hw, this._e);
        if (this.hasPrev && this.edgeOk[l]) this._stamp(this.edges[l], this._e, fx.trench, strength);
        this.edges[l].set(this._e);
        this.edgeOk[l] = true;
      }
      if (n < 2) this.edgeOk[1] = false;
      this.hasPrev = true;
    }
    this.prevS = game.s;
    this.prevU = game.u;
    return this._finish();
  }

  _finish() {
    if (this._posDirty) {
      this.posAttr.needsUpdate = true;
      this._posDirty = false;
      this.tintAttr.needsUpdate = true;
    }
    this.mesh.visible = this.live > 0 || this.hasPrev;
  }
}
