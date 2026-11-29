// APEX DROP next — far vista: camera-relative eroded mountain panoramas, one per biome (WS3).
//
// tools/envgen/terrain-vista.mjs bakes public/assets/env/<biome>/vista.bin: a polar mesh (dense
// toward the forward view) sampled from an eroded heightfield, with normals, AO and snow / rock /
// vegetation / glacier masks. Here each biome becomes one Mesh (one draw) with a Vista material
// (MeshStandardMaterial + 'vista' hook, so the shared sun, sky light and aerial fog apply and the
// alpenglow and haze are real lighting). The current biome's vista is drawn; across the 55 m
// transition both are drawn with a dithered cross-fade (2 draws at most).

import * as THREE from 'three';
import { makeMaterial, chainHook } from '../core/materials.js';
import { track, assetUrl } from '../core/assets.js';
import { atmosphere } from '../core/atmosphere.js';
import { terrainNoiseTexture, strataTexture } from './material.js';

const BIOMES = ['alpine', 'canyon', 'chasm', 'sunset'];
/** The vista's base plane sits this far below the camera (per biome). */
export const VISTA_BASE = { alpine: 420, canyon: 260, chasm: 420, sunset: 420 };

const VERT_PARS = /* glsl */ `
attribute vec4 aVA;
attribute vec4 aVB;
varying vec4 vVA;
varying vec4 vVB;
varying vec3 vVLocal;
varying vec3 vVNw;
`;
const VERT_MAIN = /* glsl */ `
  vVA = aVA;
  vVB = aVB;
  vVLocal = position;
  vVNw = normalize(mat3(modelMatrix) * objectNormal);
`;

const FRAG_PARS = /* glsl */ `
uniform sampler2D uVNoise;
uniform sampler2D uVStrata;
uniform float uVFade;
uniform float uVKind;
uniform vec3 uVSnow;
uniform vec3 uVRock;
uniform vec3 uVVeg;
uniform vec3 uVShadowTint;
uniform vec3 uVLowCol;
uniform float uVLowAmt;
uniform vec3 uVSunDir;
uniform vec3 uVSunCol;
uniform float uVGlow;
uniform vec2 uVGlowAlt;
varying vec4 vVA;
varying vec4 vVB;
varying vec3 vVLocal;
varying vec3 vVNw;
// 4x4 ordered (Bayer) threshold: a transition cross-fade that reads as an even blend
float vBayer(vec2 p) {
  vec2 q = mod(floor(p), 4.0);
  float a = mod(q.x, 2.0);
  float b = mod(q.y, 2.0);
  float c = floor(q.x * 0.5);
  float d = floor(q.y * 0.5);
  float i = 2.0 * mod(a + b, 2.0) + b + 0.0;
  float j = 2.0 * mod(c + d, 2.0) + d;
  return (4.0 * i + j + 0.5) / 16.0;
}
`;

const FRAG_SURFACE = /* glsl */ `
  if (uVFade < 0.999 && vBayer(gl_FragCoord.xy) > uVFade) discard;
  vec3 vN = normalize(vVNw);
  vec4 n1 = texture2D(uVNoise, vVLocal.xz * 0.0011);
  vec4 n2 = texture2D(uVNoise, vVLocal.xz * 0.0047 + vec2(0.3, 0.7));
  vec4 n3 = texture2D(uVNoise, vec2(vVLocal.x + vVLocal.z, vVLocal.y * 2.5) * 0.004);
  float snow = vVA.x;
  float rock = vVA.y;
  float veg = vVA.z;
  // crisp snow/rock breakup below mesh resolution: snow clings to flatter facets
  float sb = snow + (n2.r - 0.5) * 0.7 + (vN.y - 0.75) * 1.2;
  float snowC = smoothstep(0.42, 0.58, sb) * (1.0 - veg);
  vec3 rockCol = uVRock * (0.65 + 0.7 * n3.r) * (0.85 + 0.3 * n1.g);
  vec3 col = rockCol;
  if (uVKind > 0.5 && uVKind < 1.5) {
    // canyon: bedding strata by height, pale caps, sage flats
    float band = vVLocal.y * 0.006 + (n3.g - 0.5) * 0.05 + vVB.z * 0.1;
    vec3 st = texture2D(uVStrata, vec2(band, 0.5)).rgb;
    col = mix(st * (0.8 + 0.4 * n3.r), uVVeg * (0.7 + 0.6 * n2.g), veg);
    snowC = 0.0;
  } else {
    vec3 vegCol = uVVeg * (0.55 + 0.9 * n2.g * n1.r);
    vegCol = mix(vegCol, uVSnow * 0.5, smoothstep(0.6, 0.8, n2.a) * 0.35);
    col = mix(col, vegCol, veg);
  }
  col = mix(col, uVSnow * (0.92 + 0.08 * n1.r), snowC);
  float glacier = vVB.x;
  if (uVKind > 0.5 && uVKind < 1.5) {
    // canyon river: blue-white water with sky sheen
    float flow = texture2D(uVNoise, vec2(vVLocal.x * 0.004, vVLocal.z * 0.004)).g;
    col = mix(col, mix(vec3(0.18, 0.42, 0.55), vec3(0.75, 0.88, 0.95), smoothstep(0.55, 0.8, flow)), smoothstep(0.2, 0.6, glacier));
    glacier = 0.0;
  }
  if (glacier > 0.01) {
    float flow = texture2D(uVNoise, vec2(vVLocal.x * 0.0015, vVLocal.z * 0.008)).g;
    vec3 gcol = mix(vec3(0.55, 0.66, 0.85), vec3(0.85, 0.9, 0.98), flow);
    col = mix(col, gcol, glacier);
    snowC = max(snowC, glacier);
  }
  diffuseColor.rgb = col;
  float vSnowAmt = snowC;
`;

const FRAG_LIGHT = /* glsl */ `
  reflectedLight.indirectDiffuse *= vVA.w * mix(vec3(1.0), uVShadowTint, vSnowAmt);
  reflectedLight.directDiffuse *= mix(1.0, vVA.w, 0.5);
  {
    // alpenglow: high, sun-facing slopes catch extra warm light (same sun, art-directed gain)
    vec2 Lh = normalize(uVSunDir.xz + vec2(1e-4));
    float facing = clamp(dot(normalize(vN.xz + vec2(1e-4)), Lh) * 0.65 + 0.35, 0.0, 1.0) * smoothstep(0.0, 0.35, length(vN.xz));
    float high = smoothstep(uVGlowAlt.x, uVGlowAlt.y, vVLocal.y);
    reflectedLight.directDiffuse += diffuseColor.rgb * uVSunCol * uVSunCol * uVGlow * facing * facing * high;
  }
`;

const FRAG_LOW = /* glsl */ `
  {
    // low valleys sink into haze / cloud sea (biome colour), applied before the aerial fog
    float low = (1.0 - smoothstep(-330.0, -120.0, vVLocal.y)) * uVLowAmt;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, uVLowCol, low);
  }
`;

const PALETTE = {
  alpine: { kind: 0, snow: '#eef3fb', rock: '#262a33', veg: '#0f2418', shadow: [0.75, 0.88, 1.25], low: '#c9dcf2', lowAmt: 0.45 },
  canyon: { kind: 1, snow: '#ffffff', rock: '#a8502a', veg: '#5c6640', shadow: [1.0, 0.95, 1.05], low: '#b9a7c8', lowAmt: 0.15 },
  chasm: { kind: 2, snow: '#f2f5fc', rock: '#3d4a66', veg: '#3a4a40', shadow: [0.85, 0.85, 1.2], low: '#eedcef', lowAmt: 0.9, glow: 0.6, glowAlt: [0, 700] },
  sunset: { kind: 3, snow: '#f6e6f0', rock: '#2e2230', veg: '#101c17', shadow: [0.95, 0.7, 1.25], low: '#d8a4c8', lowAmt: 0.5, glow: 2.8, glowAlt: [-100, 900] },
};

function decodeVista(buf, base) {
  const dv = new DataView(buf);
  const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
  if (magic !== 'VST2') throw new Error('bad vista file');
  const A = dv.getUint32(4, true);
  const R = dv.getUint32(8, true);
  const r0 = dv.getFloat32(12, true);
  const r1 = dv.getFloat32(16, true);
  const warp = dv.getFloat32(20, true);
  const hMin = dv.getFloat32(24, true);
  const hStep = dv.getFloat32(28, true);
  const nv = A * R;
  let o = 32;
  const h = new Uint16Array(buf, o, nv);
  o += nv * 2;
  const n = new Int8Array(buf, o, nv * 4);
  o += nv * 4;
  const mA = new Uint8Array(buf, o, nv * 4);
  o += nv * 4;
  const mB = new Uint8Array(buf, o, nv * 4);
  const pos = new Float32Array(nv * 3);
  for (let a = 0; a < A; a++) {
    const t = a / A;
    const th0 = Math.PI * (2 * t - 1);
    const th = th0 - warp * Math.sin(th0);
    const sx = Math.sin(th);
    const cz = Math.cos(th);
    for (let r = 0; r < R; r++) {
      const v = a * R + r;
      const rad = r0 * Math.pow(r1 / r0, r / (R - 1));
      pos[v * 3] = sx * rad;
      pos[v * 3 + 1] = hMin + h[v] * hStep - base;
      pos[v * 3 + 2] = -cz * rad;
    }
  }
  const idx = new Uint32Array(A * (R - 1) * 6);
  let k = 0;
  for (let a = 0; a < A; a++) {
    const a2 = (a + 1) % A;
    for (let r = 0; r < R - 1; r++) {
      const p = a * R + r;
      const q = a2 * R + r;
      // CCW seen from above (angle increases clockwise from above)
      idx[k++] = p;
      idx[k++] = q;
      idx[k++] = p + 1;
      idx[k++] = q;
      idx[k++] = q + 1;
      idx[k++] = p + 1;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals3(n, nv), 3));
  geo.setAttribute('aVA', new THREE.BufferAttribute(new Uint8Array(mA), 4, true));
  geo.setAttribute('aVB', new THREE.BufferAttribute(new Uint8Array(mB), 4, true));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), r1 + 3000);
  return geo;
}

function normals3(n, nv) {
  const out = new Float32Array(nv * 3);
  for (let v = 0; v < nv; v++) {
    const x = n[v * 4] / 127;
    const y = n[v * 4 + 1] / 127;
    const z = n[v * 4 + 2] / 127;
    const l = 1 / Math.hypot(x, y, z);
    out[v * 3] = x * l;
    out[v * 3 + 1] = y * l;
    out[v * 3 + 2] = z * l;
  }
  return out;
}

function createVistaMaterial(biome) {
  const p = PALETTE[biome];
  const mat = makeMaterial('standard', { roughness: 0.95, metalness: 0.0 });
  mat.name = `vista-${biome}`;
  mat.userData.family = 'Vista';
  const uniforms = {
    uVNoise: { value: terrainNoiseTexture() },
    uVStrata: { value: strataTexture() },
    uVFade: { value: 1 },
    uVKind: { value: p.kind },
    uVSnow: { value: new THREE.Color(p.snow) },
    uVRock: { value: new THREE.Color(p.rock) },
    uVVeg: { value: new THREE.Color(p.veg) },
    uVShadowTint: { value: new THREE.Vector3(...p.shadow) },
    uVLowCol: { value: new THREE.Color(p.low) },
    uVLowAmt: { value: p.lowAmt },
    uVSunDir: atmosphere.uSunDir,
    uVSunCol: atmosphere.uSunColor,
    uVGlow: { value: p.glow || 0 },
    uVGlowAlt: { value: new THREE.Vector2(...(p.glowAlt || [0, 600])) },
  };
  mat.userData.vistaUniforms = uniforms;
  chainHook(mat, 'vista', (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + VERT_PARS)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_MAIN);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_PARS)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG_SURFACE)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + FRAG_LIGHT)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + FRAG_LOW);
  });
  return mat;
}

export class NextVista {
  constructor(ctx, root) {
    this.ctx = ctx;
    this.group = new THREE.Group();
    this.group.name = 'terrain:vista';
    this.group.userData.budget = 'vista';
    root.add(this.group);
    this.meshes = {};
    for (const b of BIOMES) {
      track(
        fetch(assetUrl(`assets/env/${b}/vista.bin`))
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`vista ${b}: ${r.status}`))))
          .then((buf) => {
            const geo = decodeVista(buf, VISTA_BASE[b]);
            const mesh = new THREE.Mesh(geo, createVistaMaterial(b));
            mesh.name = `vista:${b}`;
            mesh.frustumCulled = false;
            mesh.castShadow = false;
            mesh.receiveShadow = false;
            mesh.visible = false;
            mesh.renderOrder = 1; // after the near terrain: most of it is hidden behind
            this.meshes[b] = mesh;
            this.group.add(mesh);
          })
      );
    }
    void atmosphere;
  }

  frame(frame) {
    const info = frame.biomeInfo;
    if (!info) return;
    const cam = frame.cameraPos;
    this.group.position.set(cam.x, cam.y, cam.z);
    const a = info.biome.id;
    const b = info.nextBiome.id;
    const t = info.blend;
    for (const id of BIOMES) {
      const m = this.meshes[id];
      if (!m) continue;
      let fade = 0;
      if (id === a) fade = 1 - t;
      if (id === b) fade = Math.max(fade, t);
      m.visible = fade > 0.001;
      m.material.userData.vistaUniforms.uVFade.value = fade;
    }
  }
}
