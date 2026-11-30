// APEX DROP next — wingsuit jet trails (WS10): clean flat ribbons that taper and fade.
//
// All trails (local rider's two wingtips + the nearest remote wingsuits) live in ONE dynamic
// geometry drawn in one call. Each trail is a ring of QUADS quads with their own 4 vertices
// (no shared vertices, so a broken trail never bridges its newest and oldest points). Every
// frame only the trail's head quad (last stamped point -> wingtip now) is rewritten; when the
// head is longer than SEG metres it becomes permanent and a new head starts. Ageing, taper,
// fade and camera-facing are done in the vertex shader from the birth time stored per vertex,
// so old quads cost no CPU and no upload. Interleaved buffer, one small update range per trail.
//
// Look: a flat band in the rider's accent colour with a cream core stripe, tapering to a point
// and fading toward the tail; it shrinks away close to the camera. Unlit, aerial fog applied,
// colours at or under 1.0 so bloom stays small.

import * as THREE from 'three';
import { AERIAL_PARS, AERIAL_FRAGMENT, atmosphereUniforms } from '../core/materials.js';
import { CREAM } from './palette.js';

const QUADS = 32;
const SEG = 1.6; // metres per permanent segment
const STRIDE = 13; // pos3 dir3 info4 (birth, side, width, life scale) col3

const VS = /* glsl */ `
attribute vec3 aDir;
attribute vec4 aInfo;
attribute vec3 aColor;
uniform float uNow;
uniform float uLife;
varying vec3 vCol;
varying float vAlpha;
varying float vSide;
varying vec3 vApWorldPos;
void main() {
  float age = (uNow - aInfo.x) / (uLife * max(aInfo.w, 0.05));
  float live = step(age, 1.0) * step(-0.01, age);
  float k = clamp(1.0 - age, 0.0, 1.0);
  vec3 wp = position;
  vec3 toCam = cameraPosition - wp;
  float dc = length(toCam);
  vec3 side = cross(aDir, toCam);
  float sl = length(side);
  side = sl > 1e-5 ? side / sl : vec3(1.0, 0.0, 0.0);
  float nearF = smoothstep(1.2, 6.0, dc);
  float w = aInfo.z * pow(k, 0.65) * live * (0.35 + 0.65 * nearF);
  wp += side * aInfo.y * w * 0.5;
  vCol = aColor;
  vSide = aInfo.y;
  vAlpha = live * pow(k, 0.9) * nearF;
  vApWorldPos = wp;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;

const FS = /* glsl */ `
uniform vec3 uCream;
varying vec3 vCol;
varying float vAlpha;
varying float vSide;
${AERIAL_PARS}
void main() {
  if (vAlpha < 0.01) discard;
  float core = 1.0 - smoothstep(0.26, 0.36, abs(vSide));
  gl_FragColor = vec4(mix(vCol, uCream, core * 0.85), min(1.0, vAlpha * 1.15));
  ${AERIAL_FRAGMENT}
}
`;

export class RibbonTrails {
  constructor(scene, trails = 14, life = 0.6) {
    this.trails = trails;
    this.life = life;
    const nq = trails * QUADS;
    this.data = new Float32Array(nq * 4 * STRIDE);
    for (let q = 0; q < nq * 4; q++) {
      this.data[q * STRIDE + 6] = -1e6; // birth far in the past
      this.data[q * STRIDE + 9] = 1;
    }
    const ib = new THREE.InterleavedBuffer(this.data, STRIDE);
    ib.setUsage(THREE.DynamicDrawUsage);
    this.ib = ib;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0));
    g.setAttribute('aDir', new THREE.InterleavedBufferAttribute(ib, 3, 3));
    g.setAttribute('aInfo', new THREE.InterleavedBufferAttribute(ib, 4, 6));
    g.setAttribute('aColor', new THREE.InterleavedBufferAttribute(ib, 3, 10));
    const idx = new (nq * 4 > 65535 ? Uint32Array : Uint16Array)(nq * 6);
    for (let q = 0; q < nq; q++) {
      const v = q * 4;
      idx.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], q * 6);
    }
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
    this.uniforms = {
      ...atmosphereUniforms(),
      uNow: { value: 0 },
      uLife: { value: life },
      uCream: { value: CREAM.clone() },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: VS,
      fragmentShader: FS,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    mat.name = 'fx:ribbon';
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.name = 'fx:ribbons';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.userData.budget = 'fx';
    scene.add(this.mesh);

    this.cursor = new Int32Array(trails);
    this.has = new Uint8Array(trails); // trail has a last point
    this.lx = new Float32Array(trails); this.ly = new Float32Array(trails); this.lz = new Float32Array(trails);
    this.lt = new Float32Array(trails);
    this.now = 0;
    this._dirty = false;
    this._lastTouched = new Float32Array(trails).fill(-1e6);
  }

  clear() {
    for (let q = 0; q < this.data.length / STRIDE; q++) this.data[q * STRIDE + 6] = -1e6;
    this.has.fill(0);
    this.ib.clearUpdateRanges();
    this.ib.needsUpdate = true;
  }

  /** End trail t: the next point starts a new strip. */
  breakTrail(t) {
    this.has[t] = 0;
  }

  /** Is trail t still showing quads (touched within its life)? */
  busy(t) {
    return this.now - this._lastTouched[t] < this.life;
  }

  _writeQuad(t, q, ax, ay, az, at, bx, by, bz, bt, w, col, lk) {
    let dx = bx - ax, dy = by - ay, dz = bz - az;
    const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    dx /= l; dy /= l; dz /= l;
    const base = (t * QUADS + q) * 4;
    const D = this.data;
    for (let v = 0; v < 4; v++) {
      const o = (base + v) * STRIDE;
      const isB = v >= 2;
      D[o] = isB ? bx : ax; D[o + 1] = isB ? by : ay; D[o + 2] = isB ? bz : az;
      D[o + 3] = dx; D[o + 4] = dy; D[o + 5] = dz;
      D[o + 6] = isB ? bt : at; D[o + 7] = v & 1 ? 1 : -1; D[o + 8] = w; D[o + 9] = lk;
      D[o + 10] = col.r; D[o + 11] = col.g; D[o + 12] = col.b;
    }
    this.ib.addUpdateRange(base * STRIDE, 4 * STRIDE);
    this._dirty = true;
  }

  /** Feed trail t its emitter position this frame. */
  point(t, x, y, z, width, col, lifeK = 1) {
    this._lastTouched[t] = this.now;
    if (!this.has[t]) {
      this.has[t] = 1;
      this.lx[t] = x; this.ly[t] = y; this.lz[t] = z; this.lt[t] = this.now;
      return;
    }
    const dx = x - this.lx[t], dy = y - this.ly[t], dz = z - this.lz[t];
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > 400) {
      // teleport: restart the strip
      this.lx[t] = x; this.ly[t] = y; this.lz[t] = z; this.lt[t] = this.now;
      return;
    }
    if (d2 < 1e-6) return;
    this._writeQuad(t, this.cursor[t], this.lx[t], this.ly[t], this.lz[t], this.lt[t], x, y, z, this.now, width, col, lifeK);
    if (d2 >= SEG * SEG) {
      this.cursor[t] = (this.cursor[t] + 1) % QUADS;
      this.lx[t] = x; this.ly[t] = y; this.lz[t] = z; this.lt[t] = this.now;
    }
  }

  /** Advance time; call once per frame before point() calls. */
  tick(dt) {
    this.now += dt;
    this.uniforms.uNow.value = this.now;
  }

  flush() {
    // no trail touched within a life: nothing visible, skip the draw entirely
    let last = -1e9;
    for (let t = 0; t < this.trails; t++) last = Math.max(last, this._lastTouched[t]);
    this.mesh.visible = this.now - last < this.life * 1.05;
    if (this._dirty) {
      this.ib.needsUpdate = true;
      this._dirty = false;
    }
  }
}
