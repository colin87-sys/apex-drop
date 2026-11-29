// APEX DROP next — water (WS3): the canyon river and the resort stream. One draw each.
//
// Each is a ribbon following the channel carved into the height field (heights.js riverD /
// streamD), built once when a new biome instance comes into range (no per-frame vertex work).
// Shading: MeshStandardMaterial + 'water' hook: two scrolling normal layers from the shared noise
// texture, Fresnel sky tint, turquoise body that deepens toward the channel centre, bank foam.
// Opaque: no transmission, no extra pass.

import * as THREE from 'three';
import { makeMaterial, chainHook } from '../core/materials.js';
import { atmosphere } from '../core/atmosphere.js';
import { terrainNoiseTexture } from './material.js';
import { LIP_U, BIOME_LEN, BIOME_IDS } from './heights.js';
import { smoothstep } from './noise.js';

const CYCLE = BIOME_LEN * BIOME_IDS.length;

const VERT_PARS = /* glsl */ `
attribute vec2 aW; // x: across (-1..1), y: along (m)
varying vec2 vW;
varying vec3 vWWorld;
`;
const VERT_MAIN = /* glsl */ `
  vW = aW;
  vWWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
`;
const FRAG_PARS = /* glsl */ `
uniform sampler2D uWNoise;
uniform float uWTime;
uniform float uWSpeed;
uniform vec3 uWDeep;
uniform vec3 uWShallow;
uniform vec3 uWSky;
uniform vec3 uWHorizon;
varying vec2 vW;
varying vec3 vWWorld;
`;
const FRAG_SURFACE = /* glsl */ `
  float wt = uWTime * uWSpeed;
  vec2 wp = vec2(vW.x * 4.0, vW.y);
  vec4 w1 = texture2D(uWNoise, wp * vec2(0.09, 0.035) + vec2(0.0, -wt * 0.05));
  vec4 w2 = texture2D(uWNoise, wp * vec2(0.23, 0.11) + vec2(0.31, -wt * 0.13));
  vec2 wn = (w1.rg - 0.5) * 0.55 + (w2.gr - 0.5) * 0.35;
  float across = abs(vW.x);
  float depthK = 1.0 - smoothstep(0.1, 0.95, across);
  vec3 wcol = mix(uWShallow, uWDeep, depthK);
  float foam = smoothstep(0.62, 0.95, across + (w2.r - 0.5) * 0.35);
  foam += smoothstep(0.78, 0.92, w1.r * 0.6 + w2.g * 0.6) * 0.5;
  wcol = mix(wcol, vec3(0.85, 0.92, 0.95), clamp(foam, 0.0, 1.0));
  diffuseColor.rgb = wcol;
  vec3 wN = normalize(vec3(wn.x, 1.0, -wn.y));
  float wFoam = clamp(foam, 0.0, 1.0);
`;
const FRAG_NORMAL = /* glsl */ `
  normal = normalize((viewMatrix * vec4(wN, 0.0)).xyz);
`;
const FRAG_LIGHT = /* glsl */ `
  {
    vec3 V = normalize(cameraPosition - vWWorld);
    float fres = 0.03 + 0.97 * pow(1.0 - max(dot(wN, V), 0.0), 5.0);
    vec3 R = reflect(-V, wN);
    vec3 sky = mix(uWHorizon, uWSky, smoothstep(0.0, 0.5, R.y));
    reflectedLight.indirectSpecular += sky * fres * (1.0 - wFoam) * 1.6;
  }
`;

function createWaterMaterial(params) {
  const mat = makeMaterial('standard', { roughness: 0.07, metalness: 0.0 });
  mat.name = 'water';
  mat.userData.family = 'Water';
  const uniforms = {
    uWNoise: { value: terrainNoiseTexture() },
    uWTime: atmosphere.uTime,
    uWSpeed: { value: params.speed },
    uWDeep: { value: new THREE.Color(params.deep) },
    uWShallow: { value: new THREE.Color(params.shallow) },
    uWSky: { value: new THREE.Color(params.sky) },
    uWHorizon: atmosphere.uFogColor,
  };
  chainHook(mat, 'water', (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + VERT_PARS)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_MAIN);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_PARS)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG_SURFACE)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + FRAG_NORMAL)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + FRAG_LIGHT);
  });
  return mat;
}

/**
 * A ribbon of `rows` x `cols` vertices spanning one biome instance, rebuilt only when the
 * instance in range changes.
 */
class Ribbon {
  constructor(root, { name, biome, ds, cols, mat, path }) {
    this.biomeIdx = BIOME_IDS.indexOf(biome);
    this.ds = ds;
    this.cols = cols;
    this.path = path; // (hm, s, out[centerU, halfWidth, y]) for s in the biome instance
    this.rows = Math.round(BIOME_LEN / ds) + 1;
    const nv = this.rows * cols;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
    geo.setAttribute('aW', new THREE.BufferAttribute(new Float32Array(nv * 2), 2));
    const idx = [];
    for (let i = 0; i < this.rows - 1; i++)
      for (let j = 0; j < cols - 1; j++) {
        const a = i * cols + j;
        idx.push(a, a + 1, a + cols + 1, a, a + cols + 1, a + cols);
      }
    geo.setIndex(idx);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = name;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = true;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
    this.mesh.userData.budget = 'terrainShell';
    root.add(this.mesh);
    this.instance = NaN;
    this.tmp = new Float64Array(3);
  }

  reset() {
    this.instance = NaN;
    this.mesh.visible = false;
  }

  update(t, hm, s) {
    // biome instance whose range is within view (behind 100 m, ahead 1200 m)
    let want = NaN;
    const c0 = Math.floor((s - 100) / CYCLE);
    for (let c = c0; c <= c0 + 1 && Number.isNaN(want); c++) {
      const b0 = c * CYCLE + this.biomeIdx * BIOME_LEN;
      if (b0 + BIOME_LEN > s - 100 && b0 < s + 1200 && b0 >= 0) want = b0;
    }
    if (Number.isNaN(want)) {
      this.mesh.visible = false;
      return;
    }
    this.mesh.visible = true;
    if (want === this.instance) return;
    this.instance = want;
    const g = this.mesh.geometry.attributes;
    const P = g.position.array;
    const W = g.aW.array;
    const N = g.normal.array;
    const o = this.tmp;
    for (let i = 0; i < this.rows; i++) {
      const sr = want + i * this.ds;
      this.path(hm, sr, o);
      const cx = t.centerX(sr);
      for (let j = 0; j < this.cols; j++) {
        const a = (j / (this.cols - 1)) * 2 - 1;
        const v = i * this.cols + j;
        P[v * 3] = cx + o[0] + a * o[1];
        P[v * 3 + 1] = o[2];
        P[v * 3 + 2] = -sr;
        N[v * 3] = 0;
        N[v * 3 + 1] = 1;
        N[v * 3 + 2] = 0;
        W[v * 2] = a;
        W[v * 2 + 1] = sr - want;
      }
    }
    g.position.needsUpdate = true;
    g.normal.needsUpdate = true;
    g.aW.needsUpdate = true;
  }
}

export class NextWater {
  constructor(ctx, root) {
    this.ctx = ctx;
    this.group = new THREE.Group();
    this.group.name = 'terrain:water';
    this.group.userData.budget = 'terrainShell';
    root.add(this.group);
    this.t = null;
    this.hm = null;
    this.river = new Ribbon(this.group, {
      name: 'water:river',
      biome: 'canyon',
      ds: 6,
      cols: 6,
      mat: createWaterMaterial({ speed: 1.0, deep: '#0c5d6e', shallow: '#3aa6a0', sky: '#4f86d8' }),
      path: (hm, s, out) => {
        const d = hm.riverD(s);
        const u = LIP_U + d;
        // water level: channel floor + 2.2 m, sampled without the channel itself
        const bed = hm.heightAt(s, u);
        out[0] = u;
        out[1] = 13;
        out[2] = bed + 2.3 - 40 * smoothstep(770, 805, hm.localS(s));
      },
    });
    this.stream = new Ribbon(this.group, {
      name: 'water:stream',
      biome: 'alpine',
      ds: 3,
      cols: 4,
      mat: createWaterMaterial({ speed: 1.6, deep: '#0e6f84', shallow: '#47c9c4', sky: '#3f7fe0' }),
      path: (hm, s, out) => {
        const d = hm.streamD(s);
        const u = -(LIP_U + d);
        out[0] = u;
        out[1] = 2.4;
        out[2] = hm.heightAt(s, u) + 1.1 - 20 * smoothstep(770, 800, hm.localS(s));
      },
    });
  }

  setTerrain(terrain, hm) {
    this.t = terrain;
    this.hm = hm;
    this.river.reset();
    this.stream.reset();
  }

  update(s) {
    if (!this.hm) return;
    this.river.update(this.t, this.hm, s);
    this.stream.update(this.t, this.hm, s);
  }
}
