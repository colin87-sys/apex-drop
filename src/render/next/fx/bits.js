// APEX DROP next — toy bits (WS10): flat stars and diamonds.
//
// Ambient sparkles (snow glints, canyon dust motes, ice glitter), rail grind sparks, boost and
// APEX embers, burst confetti and dirt pebbles all share ONE InstancedMesh of a flat 4-point
// star (9 vertices, 8 triangles). A per-instance shape value moves the four inner vertices: 0.3
// is a sharp star, 0.707 a diamond. Unlit 'basic' material from the registry (aerial fog applies),
// instance colour = flat bright colour; glowing bits go slightly over 1.0 for a small bloom only.
// Billboarded on the CPU from the camera basis, with a per-bit roll. Live bits are compacted to
// the front of the buffers each frame (mesh.count = live), one draw, no shadow.

import * as THREE from 'three';
import { chainHook, makeMaterial } from '../core/materials.js';

export const STAR = 0.34;
export const DIAMOND = 0.707;

function starGeometry() {
  const pos = [0, 0, 0];
  const inner = [0];
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    pos.push(Math.cos(a), Math.sin(a), 0);
    inner.push(k & 1 ? 1 : 0);
  }
  const idx = [];
  for (let k = 0; k < 8; k++) idx.push(0, 1 + k, 1 + ((k + 1) % 8));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aInner', new THREE.Float32BufferAttribute(inner, 1));
  g.setIndex(idx);
  return g;
}

function injectShape(shader) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float aInner;\nattribute float iShape;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.xy *= mix( 1.0, iShape, aInner );');
}

export class BitPool {
  constructor(scene, capacity = 420) {
    this.cap = capacity;
    const n = capacity;
    this.px = new Float32Array(n); this.py = new Float32Array(n); this.pz = new Float32Array(n);
    this.vx = new Float32Array(n); this.vy = new Float32Array(n); this.vz = new Float32Array(n);
    this.age = new Float32Array(n); this.life = new Float32Array(n);
    this.size = new Float32Array(n); this.grav = new Float32Array(n); this.drag = new Float32Array(n);
    this.roll = new Float32Array(n); this.spin = new Float32Array(n); this.shape = new Float32Array(n);
    this.twinkle = new Uint8Array(n); // 1 = grows and shrinks in place (sparkle), 0 = shrinks with age
    this.cr = new Float32Array(n); this.cg = new Float32Array(n); this.cb = new Float32Array(n);
    this.alive = new Uint8Array(n);
    this.cursor = 0;
    this.live = 0;

    const geo = starGeometry();
    this.shapeAttr = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
    this.shapeAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iShape', this.shapeAttr);
    const mat = makeMaterial('basic', { color: 0xffffff, side: THREE.DoubleSide });
    mat.name = 'fx:bits';
    chainHook(mat, 'fxStar', injectShape);
    this.mesh = new THREE.InstancedMesh(geo, mat, n);
    this.mesh.name = 'fx:bits';
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.userData.budget = 'fx';
    scene.add(this.mesh);
  }

  clear() {
    this.alive.fill(0);
    this.live = 0;
    this.mesh.count = 0;
  }

  /** Number of live sparkles (twinklers), for the ambient top-up. */
  countTwinkles() {
    let n = 0;
    for (let i = 0; i < this.cap; i++) if (this.alive[i] && this.twinkle[i]) n++;
    return n;
  }

  spawn(x, y, z, vx, vy, vz, size, life, color, gain = 1, shape = STAR, grav = 12, drag = 0.6, twinkle = 0) {
    const i = this.cursor;
    this.cursor = (i + 1) % this.cap;
    this.alive[i] = 1;
    this.px[i] = x; this.py[i] = y; this.pz[i] = z;
    this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz;
    this.age[i] = 0; this.life[i] = Math.max(0.05, life);
    this.size[i] = size; this.grav[i] = grav; this.drag[i] = drag;
    // stars tumble; diamonds stay upright (a rolled diamond reads as a square)
    const star = shape < 0.5;
    this.roll[i] = star ? Math.random() * 6.283 : 0;
    this.spin[i] = star ? (Math.random() - 0.5) * 9 : 0;
    this.shape[i] = shape;
    this.twinkle[i] = twinkle;
    this.cr[i] = color.r * gain; this.cg[i] = color.g * gain; this.cb[i] = color.b * gain;
  }

  /** cam: THREE.Camera (world matrix current). */
  update(dt, cam) {
    const e = cam.matrixWorld.elements;
    const rx = e[0], ry = e[1], rz = e[2]; // camera right
    const ux = e[4], uy = e[5], uz = e[6]; // camera up
    const bx = e[8], by = e[9], bz = e[10]; // camera back
    const cx = e[12], cy = e[13], cz = e[14];
    const m = this.mesh.instanceMatrix.array;
    const c = this.mesh.instanceColor.array;
    const sh = this.shapeAttr.array;
    let k = 0;
    for (let i = 0; i < this.cap; i++) {
      if (!this.alive[i]) continue;
      const a = (this.age[i] += dt);
      const L = this.life[i];
      if (a >= L) {
        this.alive[i] = 0;
        continue;
      }
      const d = Math.exp(-this.drag[i] * dt);
      this.vx[i] *= d;
      this.vz[i] *= d;
      this.vy[i] = this.vy[i] * d - this.grav[i] * dt;
      const x = (this.px[i] += this.vx[i] * dt);
      const y = (this.py[i] += this.vy[i] * dt);
      const z = (this.pz[i] += this.vz[i] * dt);
      const t = a / L;
      let env;
      if (this.twinkle[i]) {
        // grow, hold a moment, shrink: a glint that pops and goes
        env = Math.sin(Math.PI * Math.min(1, t * 1.15));
        env *= env;
      } else {
        const pop = t < 0.1 ? t / 0.1 : 1;
        env = pop * (1 - t * t);
      }
      const ddx = x - cx, ddy = y - cy, ddz = z - cz;
      const dc = Math.sqrt(ddx * ddx + ddy * ddy + ddz * ddz);
      const nf = dc < 0.8 ? 0 : dc > 2.5 ? 1 : (dc - 0.8) / 1.7;
      const s = this.size[i] * env * nf;
      if (s < 0.004) continue;
      const r = this.roll[i] + this.spin[i] * a;
      const co = Math.cos(r) * s, si = Math.sin(r) * s;
      const o = k * 16;
      m[o] = rx * co + ux * si; m[o + 1] = ry * co + uy * si; m[o + 2] = rz * co + uz * si; m[o + 3] = 0;
      m[o + 4] = ux * co - rx * si; m[o + 5] = uy * co - ry * si; m[o + 6] = uz * co - rz * si; m[o + 7] = 0;
      m[o + 8] = bx * s; m[o + 9] = by * s; m[o + 10] = bz * s; m[o + 11] = 0;
      m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
      const oc = k * 3;
      c[oc] = this.cr[i]; c[oc + 1] = this.cg[i]; c[oc + 2] = this.cb[i];
      sh[k] = this.shape[i];
      k++;
    }
    this.live = k;
    this.mesh.count = k;
    if (k) {
      const im = this.mesh.instanceMatrix;
      im.clearUpdateRanges();
      im.addUpdateRange(0, k * 16);
      im.needsUpdate = true;
      const ic = this.mesh.instanceColor;
      ic.clearUpdateRanges();
      ic.addUpdateRange(0, k * 3);
      ic.needsUpdate = true;
      const sa = this.shapeAttr;
      sa.clearUpdateRanges();
      sa.addUpdateRange(0, k);
      sa.needsUpdate = true;
    }
  }
}
