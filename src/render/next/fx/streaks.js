// APEX DROP next — speed lines (WS10): a few flat streaks at the screen edge at high speed.
//
// One InstancedMesh of a long thin diamond (4 vertices, 2 triangles), in camera space (a group
// that copies the camera transform each frame), drawn last with no depth test. Each streak sits
// on an ellipse just inside the screen border, points at the centre and slides outward while it
// grows and shrinks, then respawns. Count, length and opacity follow the speed intensity; at
// intensity 0 the mesh count is 0 (no draw). Flat cream, no texture, normal blending.

import * as THREE from 'three';
import { makeMaterial } from '../core/materials.js';
import { STREAK } from './palette.js';

const DEPTH = 2.0; // metres in front of the camera

function streakGeometry() {
  const g = new THREE.BufferGeometry();
  // along +X from 0 (outer tip) to 1 (inner tip), widest at 0.3
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.3, 0.5, 0, 0.3, -0.5, 0, 1, 0, 0], 3));
  g.setIndex([0, 2, 1, 1, 2, 3]);
  return g;
}

export class SpeedLines {
  constructor(scene, count = 12) {
    this.n = count;
    this.group = new THREE.Group();
    this.group.name = 'fx:speedLines';
    this.group.userData.budget = 'fx';
    const mat = makeMaterial('basic', {
      color: STREAK,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    mat.name = 'fx:streak';
    this.mat = mat;
    this.mesh = new THREE.InstancedMesh(streakGeometry(), mat, count);
    this.mesh.name = 'fx:streaks';
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
    this.group.add(this.mesh);
    scene.add(this.group);
    this.ang = new Float32Array(count);
    this.ph = new Float32Array(count);
    this.rate = new Float32Array(count);
    this.len = new Float32Array(count);
    for (let i = 0; i < count; i++) this._respawn(i, Math.random());
    this.intensity = 0;
    this.target = 0;
  }

  _respawn(i, ph = 0) {
    // keep them off the top and bottom centre (HUD, horizon) -> sides and corners
    const side = i & 1 ? 0 : Math.PI;
    this.ang[i] = side + (Math.random() - 0.5) * 1.9;
    this.ph[i] = ph;
    this.rate[i] = 2.2 + Math.random() * 1.6;
    this.len[i] = 0.55 + Math.random() * 0.5;
  }

  setTarget(v) {
    this.target = v;
  }

  clear() {
    this.intensity = 0;
    this.target = 0;
    this.mesh.count = 0;
  }

  update(dt, camera) {
    this.intensity += (this.target - this.intensity) * Math.min(1, dt * 6);
    const I = this.intensity;
    if (!camera || I < 0.03) {
      this.mesh.count = 0;
      return;
    }
    this.group.position.copy(camera.position);
    this.group.quaternion.copy(camera.quaternion);
    this.group.updateMatrixWorld(true);
    const halfH = DEPTH * Math.tan((camera.fov * Math.PI) / 360);
    const halfW = halfH * camera.aspect;
    const show = Math.max(2, Math.round(this.n * Math.min(1, 0.35 + I)));
    const m = this.mesh.instanceMatrix.array;
    let k = 0;
    for (let i = 0; i < show; i++) {
      this.ph[i] += dt * this.rate[i] * (0.7 + I);
      if (this.ph[i] >= 1) this._respawn(i);
      const p = this.ph[i];
      const a = this.ang[i];
      const ca = Math.cos(a), sa = Math.sin(a);
      // ellipse radius 0.80 -> 1.0 of the screen half-extent as it slides out
      const r = 0.8 + 0.22 * p;
      const x = ca * halfW * r, y = sa * halfH * r;
      const env = Math.sin(Math.PI * p);
      const L = this.len[i] * halfH * 0.55 * env * (0.6 + 0.6 * I);
      const W = halfH * 0.012 * (0.6 + 0.6 * I) * env;
      if (L < 1e-3) continue;
      // local +X points from the outer tip toward the screen centre (direction -(ca, sa))
      const o = k * 16;
      m[o] = -ca * L; m[o + 1] = -sa * L; m[o + 2] = 0; m[o + 3] = 0;
      m[o + 4] = sa * W; m[o + 5] = -ca * W; m[o + 6] = 0; m[o + 7] = 0;
      m[o + 8] = 0; m[o + 9] = 0; m[o + 10] = 1; m[o + 11] = 0;
      m[o + 12] = x; m[o + 13] = y; m[o + 14] = -DEPTH; m[o + 15] = 1;
      k++;
    }
    this.mesh.count = k;
    this.mat.opacity = Math.min(0.75, 0.25 + I * 0.6);
    const im = this.mesh.instanceMatrix;
    im.clearUpdateRanges();
    im.addUpdateRange(0, k * 16);
    im.needsUpdate = true;
  }
}
