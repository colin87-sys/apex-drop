// APEX DROP next — abyss cloud layers in the ice chasm gaps (WS3). One draw.
//
// The two sky-chasm gaps of each chasm biome instance (local s 125-315 and 505-695) drop the
// track 42 m into an open trench. Looking down into it, the trench must read deep, foggy and violet
// rather than as a floor: LAYERS stacked translucent sheets per gap (top: lit pink-lavender
// billows; deeper: violet, darker), drifting slowly, faded at the trench walls and gap ends so they
// never show a hard intersection line. Built once per chasm instance (no per-frame vertex work),
// unlit (MeshBasicMaterial + 'abyss' hook) so the aerial chunk still applies on top.
// Graffiti restyle: painted cumulus (three low-frequency lookups) with crisp edges and a dark ink
// rim, pink lit caps, violet halftone bodies, deep indigo lower layers.
// PR #7 terrain (riftAt present): the gaps are gone and the Rift is flown down to its floor, so
// the sheets are hidden there (the Rift's depth haze is in the terrain shader instead).

import * as THREE from 'three';
import { makeMaterial, chainHook } from '../core/materials.js';
import { atmosphere } from '../core/atmosphere.js';
import { terrainNoiseTexture } from './material.js';
import { BIOME_LEN, BIOME_IDS, LIP_U } from './heights.js';

const CYCLE = BIOME_LEN * BIOME_IDS.length;
const GAPS = [
  [125, 315],
  [505, 695],
];
/** [depth below the deck (m), half width (m), opacity, tone 0 = lit top .. 1 = deep] */
const LAYERS = [
  [8, 27, 0.8, 0.0],
  [20, 28, 0.85, 0.4],
  [34, 30, 0.9, 0.75],
  [70, 34, 0.98, 1.0],
];
const DS = 5;
const COLS = 9;

const VERT_PARS = /* glsl */ `
attribute vec4 aAb; // x: across (-1..1), y: along the gap (0..1), z: tone, w: opacity
varying vec4 vAb;
varying vec3 vAbW;
`;
const VERT_MAIN = /* glsl */ `
  vAb = aAb;
  vAbW = (modelMatrix * vec4(transformed, 1.0)).xyz;
`;
const FRAG_PARS = /* glsl */ `
uniform sampler2D uAbNoise;
uniform float uAbTime;
uniform vec3 uAbTop;
uniform vec3 uAbMid;
uniform vec3 uAbDeep;
uniform vec3 uAbSunCol;
uniform float uAbLevel;
varying vec4 vAb;
varying vec3 vAbW;
`;
const FRAG_SURFACE = /* glsl */ `
  {
    // a sea of painted cumulus: crisp billow edges with a dark ink rim, a pink lit cap on each
    // billow (upper layers), violet bodies with a halftone dot screen, deep indigo further down
    float tone = vAb.z;
    vec2 q = vAbW.xz + vec2(tone * 37.0, tone * 113.0);
    vec2 drift = vec2(uAbTime * 0.25, -uAbTime * 0.4) * (1.0 - 0.5 * tone);
    float b1 = texture2D(uAbNoise, (q + drift) / 140.0).r;                // large heaps
    float b2 = texture2D(uAbNoise, (q - drift * 0.6) / 220.0).a;          // worley: round billows
    float b3 = texture2D(uAbNoise, (q + drift * 0.3) / 70.0).a;           // small lobes on the rims
    float dens = b1 * 0.75 + (1.0 - b2) * 0.55 + (1.0 - b3) * 0.12 - 0.5;
    float fw = max(fwidth(dens), 1e-3);
    float c0 = mix(0.36, 0.05, tone);
    float cov = smoothstep(c0 - fw, c0 + fw, dens);
    // soft against the walls and at the gap ends
    float edge = (1.0 - smoothstep(0.55, 1.0, abs(vAb.x))) * smoothstep(0.0, 0.12, vAb.y) * smoothstep(1.0, 0.88, vAb.y);
    float a = cov * edge * vAb.w;
    float lit = smoothstep(c0 + 0.18 - fw, c0 + 0.18 + fw, dens) * (1.0 - tone);
    vec3 c = mix(uAbMid, uAbTop, lit);
    c = mix(c, uAbDeep, tone * 0.8);
    // halftone dots on the shaded bodies (not on the lit caps)
    vec2 hp = gl_FragCoord.xy / 6.5;
    hp = vec2(hp.x + hp.y, hp.y - hp.x) * 0.70710678;
    float hd = length(fract(hp) - 0.5);
    float hr = 0.32 * (1.0 - lit) * (0.6 + 0.4 * tone);
    c = mix(c, c * vec3(0.55, 0.42, 0.8), (1.0 - smoothstep(hr - 0.1, hr + 0.1, hd)) * 0.8);
    // ink rim just inside each billow edge (thinning with depth)
    float rim = 1.0 - smoothstep(0.0, fw * (2.2 - tone), dens - c0);
    c = mix(c, vec3(0.08, 0.02, 0.2), rim * 0.85 * (1.0 - 0.5 * tone));
    diffuseColor = vec4(c * uAbLevel, a);
  }
`;

function createAbyssMaterial() {
  const mat = makeMaterial('basic', { transparent: true, depthWrite: false, side: THREE.DoubleSide });
  mat.name = 'abyss-clouds';
  mat.userData.family = 'Cloud';
  const uniforms = {
    uAbNoise: { value: terrainNoiseTexture() },
    uAbTime: atmosphere.uTime,
    uAbTop: { value: new THREE.Color('#ffa6dc') },
    uAbMid: { value: new THREE.Color('#a45ae2') },
    uAbDeep: { value: new THREE.Color('#4a2aa8') },
    uAbSunCol: atmosphere.uSunColor,
    uAbLevel: { value: 1.1 },
  };
  chainHook(mat, 'abyss', (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + VERT_PARS)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_MAIN);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_PARS)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG_SURFACE);
  });
  return mat;
}

export class AbyssClouds {
  constructor(root) {
    this.biomeIdx = BIOME_IDS.indexOf('chasm');
    const rowsPer = GAPS.map(([a, b]) => Math.round((b - a) / DS) + 1);
    this.rowsPer = rowsPer;
    let nv = 0;
    for (const r of rowsPer) nv += r * COLS * LAYERS.length;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
    geo.setAttribute('aAb', new THREE.BufferAttribute(new Float32Array(nv * 4), 4));
    const idx = [];
    let base = 0;
    // deepest layer first in the index buffer: back-to-front when looking down
    for (let g = 0; g < GAPS.length; g++) {
      for (let l = LAYERS.length - 1; l >= 0; l--) {
        const rows = rowsPer[g];
        const b = base + l * rows * COLS;
        for (let i = 0; i < rows - 1; i++)
          for (let j = 0; j < COLS - 1; j++) {
            const a = b + i * COLS + j;
            idx.push(a, a + COLS, a + 1, a + 1, a + COLS, a + COLS + 1);
          }
      }
      base += LAYERS.length * rowsPer[g] * COLS;
    }
    geo.setIndex(idx);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
    this.mesh = new THREE.Mesh(geo, createAbyssMaterial());
    this.mesh.name = 'terrain:abyssClouds';
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 2;
    this.mesh.userData.budget = 'terrainShell';
    root.add(this.mesh);
    this.instance = NaN;
  }

  reset() {
    this.instance = NaN;
    this.mesh.visible = false;
  }

  update(t, s) {
    if (typeof t.riftAt === 'function') {
      this.mesh.visible = false;
      return;
    }
    let want = NaN;
    const c0 = Math.floor((s - 400) / CYCLE);
    for (let c = c0; c <= c0 + 1 && Number.isNaN(want); c++) {
      const b0 = c * CYCLE + this.biomeIdx * BIOME_LEN;
      if (b0 + 700 > s - 50 && b0 + 120 < s + 1300 && b0 >= 0) want = b0;
    }
    if (Number.isNaN(want)) {
      this.mesh.visible = false;
      return;
    }
    this.mesh.visible = true;
    if (want === this.instance) return;
    this.instance = want;
    const P = this.mesh.geometry.attributes.position.array;
    const A = this.mesh.geometry.attributes.aAb.array;
    let v = 0;
    for (let g = 0; g < GAPS.length; g++) {
      const [g0, g1] = GAPS[g];
      const rows = this.rowsPer[g];
      for (let l = 0; l < LAYERS.length; l++) {
        const [depth, half, op, tone] = LAYERS[l];
        for (let i = 0; i < rows; i++) {
          const sl = g0 + ((g1 - g0) * i) / (rows - 1);
          const sr = want + sl;
          const cx = t.centerX(sr);
          const y = t.baseY(sr) - depth;
          for (let j = 0; j < COLS; j++) {
            const a = (j / (COLS - 1)) * 2 - 1;
            const hw = depth < 40 ? Math.min(half, LIP_U + 9) : half;
            P[v * 3] = cx + a * hw;
            P[v * 3 + 1] = y;
            P[v * 3 + 2] = -sr;
            A[v * 4] = a;
            A[v * 4 + 1] = (sl - g0) / (g1 - g0);
            A[v * 4 + 2] = tone;
            A[v * 4 + 3] = op;
            v++;
          }
        }
      }
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.aAb.needsUpdate = true;
  }
}
