// APEX DROP next — toy puffs (WS10): carve spray, powder, dust roost, landing rings.
//
// One InstancedMesh of camera-facing quads (2 triangles each), cut to a round disc in the
// fragment shader, with a sphere normal rebuilt from the disc coordinate. The material is a
// registry 'lambert' (makeMaterial), so the global toon ramp gives every puff a flat lit side and
// the biome's cool shade hue (lavender on snow, plum in the canyon) on the other, and the aerial
// fog applies. Opaque and depth-writing: the final pass's depth ink outlines them like clay
// blobs. No alpha, no sorting, no soft-particle depth reads. A puff pops in with a small
// overshoot, swells and shrinks to nothing; puffs close to the camera shrink away so spray never
// fills the lens, and each disc is pulled toward the camera by half its radius so it does not
// cut a hard line into the snow it sits on.
//
// Pool: structure-of-arrays, round-robin spawn (oldest overwritten when full). Each frame the
// live puffs are compacted to the front of the instance buffers and mesh.count = live, so the
// cost is 2 triangles x live puffs. One draw, no shadow pass.

import * as THREE from 'three';
import { chainHook, makeMaterial } from '../core/materials.js';

function injectDisc(shader) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec2 vPuffUv;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPuffUv = uv * 2.0 - 1.0;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec2 vPuffUv;')
    .replace(
      '#include <clipping_planes_fragment>',
      '#include <clipping_planes_fragment>\nfloat puffR2 = dot( vPuffUv, vPuffUv );\nif ( puffR2 > 1.0 ) discard;'
    )
    .replace(
      '#include <normal_fragment_maps>',
      // view-space sphere normal, bent toward the sun and up: a toy puff is a lit cream ball with
      // a cool shaded crescent on the far side, even when seen against the light
      '#include <normal_fragment_maps>\n' +
        'normal = vec3( vPuffUv.x, vPuffUv.y, sqrt( max( 1.0 - puffR2, 0.0 ) ) );\n' +
        'normal = normalize( normal + normalize( ( viewMatrix * vec4( uSunDir, 0.0 ) ).xyz ) * 0.85 + vec3( 0.0, 0.25, 0.0 ) );'
    );
}

export class PuffPool {
  constructor(scene, capacity = 400) {
    this.cap = capacity;
    const n = capacity;
    this.px = new Float32Array(n); this.py = new Float32Array(n); this.pz = new Float32Array(n);
    this.vx = new Float32Array(n); this.vy = new Float32Array(n); this.vz = new Float32Array(n);
    this.age = new Float32Array(n); this.life = new Float32Array(n);
    this.size = new Float32Array(n); this.grow = new Float32Array(n);
    this.drag = new Float32Array(n); this.grav = new Float32Array(n);
    this.squash = new Float32Array(n);
    this.cr = new Float32Array(n); this.cg = new Float32Array(n); this.cb = new Float32Array(n);
    this.alive = new Uint8Array(n);
    this.cursor = 0;
    this.live = 0;

    const geo = new THREE.PlaneGeometry(2, 2);
    geo.deleteAttribute('normal');
    geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    const mat = makeMaterial('lambert', { color: 0xffffff });
    mat.name = 'fx:puff';
    mat.userData.noRim = true; // the banded rim reads as a white halo on small discs
    chainHook(mat, 'fxPuff', injectDisc);
    this.mesh = new THREE.InstancedMesh(geo, mat, capacity);
    this.mesh.name = 'fx:puffs';
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0; // stays visible: count 0 issues no GL draw, and precompile still sees it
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

  /** Spawn one puff. color is a THREE.Color (linear). */
  spawn(x, y, z, vx, vy, vz, size, life, color, grow = 0.5, drag = 1.6, grav = 3) {
    const i = this.cursor;
    this.cursor = (i + 1) % this.cap;
    this.alive[i] = 1;
    this.px[i] = x; this.py[i] = y; this.pz[i] = z;
    this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz;
    this.age[i] = 0; this.life[i] = Math.max(0.05, life);
    this.size[i] = size; this.grow[i] = grow;
    this.drag[i] = drag; this.grav[i] = grav;
    this.squash[i] = 0.84 + Math.random() * 0.16;
    this.cr[i] = color.r; this.cg[i] = color.g; this.cb[i] = color.b;
  }

  /** cam: THREE.Camera (world matrix current). */
  update(dt, cam) {
    const e = cam.matrixWorld.elements;
    const rx = e[0], ry = e[1], rz = e[2];
    const ux = e[4], uy = e[5], uz = e[6];
    const bx = e[8], by = e[9], bz = e[10];
    const cx = e[12], cy = e[13], cz = e[14];
    const m = this.mesh.instanceMatrix.array;
    const c = this.mesh.instanceColor.array;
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
      // pop in (ease-out-back, ~5% overshoot), swell, shrink away over the last 40%
      const t = a / L;
      let pop = 1;
      if (t < 0.16) {
        const q = t / 0.16 - 1;
        pop = 1 + 2.2 * q * q * q + 1.2 * q * q;
      }
      const tail = t > 0.6 ? (t - 0.6) / 0.4 : 0;
      const shrink = 1 - tail * tail * (3 - 2 * tail);
      const ddx = x - cx, ddy = y - cy, ddz = z - cz;
      const dc = Math.sqrt(ddx * ddx + ddy * ddy + ddz * ddz);
      const nf = dc < 2 ? 0 : dc > 7 ? 1 : (dc - 2) / 5;
      const s = this.size[i] * pop * (1 + this.grow[i] * t) * shrink * nf * nf * (3 - 2 * nf);
      if (s < 0.01) continue;
      const sy = s * this.squash[i];
      const pull = (0.5 * s) / Math.max(dc, 1e-3);
      const o = k * 16;
      m[o] = rx * s; m[o + 1] = ry * s; m[o + 2] = rz * s; m[o + 3] = 0;
      m[o + 4] = ux * sy; m[o + 5] = uy * sy; m[o + 6] = uz * sy; m[o + 7] = 0;
      m[o + 8] = bx * s; m[o + 9] = by * s; m[o + 10] = bz * s; m[o + 11] = 0;
      m[o + 12] = x - ddx * pull; m[o + 13] = y - ddy * pull; m[o + 14] = z - ddz * pull; m[o + 15] = 1;
      const oc = k * 3;
      c[oc] = this.cr[i]; c[oc + 1] = this.cg[i]; c[oc + 2] = this.cb[i];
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
    }
  }
}
