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
import { track, assetUrl, loadTexture } from '../core/assets.js';
import { atmosphere } from '../core/atmosphere.js';
import { terrainNoiseTexture, strataTexture } from './material.js';

const BIOMES = ['alpine', 'canyon', 'chasm', 'sunset'];
/** The vista's base plane sits this far below the camera (per biome). */
export const VISTA_BASE = { alpine: 420, canyon: 260, chasm: 420, sunset: 420 };

const VERT_PARS = /* glsl */ `
attribute vec4 aVA;
attribute vec4 aVB;
uniform float uVHaze;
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
uniform sampler2D uVDetail;
uniform vec2 uVSnowLine;
uniform float uVAmb;
uniform vec3 uVGlowTint;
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
  // per-pixel detail baked at 12.5 m: world normal (x, z) and the biome sun's cast shadows
  vec2 vUV = vec2(vVLocal.x, -vVLocal.z) * (1.0 / 12800.0) + 0.5;
  vec3 vDet = texture2D(uVDetail, vUV).rgb;
  vec2 vNxz = vDet.rg * 2.0 - 1.0;
  vec3 vN = normalize(vec3(vNxz.x, sqrt(max(0.03, 1.0 - dot(vNxz, vNxz))), vNxz.y));
  float vSunVis = vDet.b;
  vec4 n1 = texture2D(uVNoise, vVLocal.xz * 0.0011);
  vec4 n2 = texture2D(uVNoise, vVLocal.xz * 0.0047 + vec2(0.3, 0.7));
  vec4 n3 = texture2D(uVNoise, vec2((vVLocal.x + vVLocal.z) * 0.009, vVLocal.y * 0.0022));
  vec4 n4 = texture2D(uVNoise, vec2((vVLocal.x - vVLocal.z) * 0.028, vVLocal.y * 0.0065));
  float snow = vVA.x;
  float veg = vVA.z;
  float flow = vVB.y;
  // snow clings to facets flatter than ~45 deg, gullies hold it, ribs shed it
  float streak = texture2D(uVNoise, vec2((vVLocal.x + vVLocal.z) * 0.021, vVLocal.y * 0.004)).r;
  float sb = vN.y + (n2.r - 0.5) * 0.16 + (n3.g - 0.5) * 0.08 + flow * 0.22 + (snow - 0.5) * 0.06
    + smoothstep(0.55, 0.8, streak) * 0.22 * (1.0 - vN.y);   // snow-filled couloirs on the faces
  float snowC = smoothstep(uVSnowLine.x, uVSnowLine.y, sb) * (1.0 - veg);
  vec3 rockCol = uVRock * (0.55 + 0.6 * n3.r + 0.25 * n4.g) * (0.85 + 0.3 * n1.g);
  vec3 col = rockCol;
  if (uVKind > 0.5 && uVKind < 1.5) {
    // canyon: bedding strata by height on the walls, sage and juniper on the benches
    float band = vVLocal.y * 0.0075 + (n3.g - 0.5) * 0.04 + vVB.z * 0.1;
    vec3 st = texture2D(uVStrata, vec2(band, 0.5)).rgb * (0.75 + 0.5 * n3.r);
    float bench = smoothstep(0.8, 0.92, vN.y);
    vec3 vegCol = uVVeg * (0.55 + 0.8 * n2.g) * (0.8 + 0.4 * n4.r);
    vec3 flatC = mix(st * 1.08, vegCol, smoothstep(0.45, 0.7, n2.g + veg * 0.5) * 0.8);
    col = mix(st, flatC, max(bench, veg * 0.8));
    snowC = 0.0;
  } else {
    vec3 vegCol = uVVeg * (0.55 + 0.9 * n2.g * n1.r);
    vegCol = mix(vegCol, uVSnow * 0.55, smoothstep(0.55, 0.8, n2.a) * 0.4);
    col = mix(col, vegCol, veg);
  }
  col = mix(col, uVSnow * (0.9 + 0.1 * n1.r), snowC);
  float glacier = vVB.x;
  if (uVKind > 0.5 && uVKind < 1.5) {
    // canyon river: blue-green water with a sky sheen
    float fl = texture2D(uVNoise, vec2(vVLocal.x * 0.004, vVLocal.z * 0.004)).g;
    col = mix(col, mix(vec3(0.05, 0.22, 0.26), vec3(0.55, 0.75, 0.85), smoothstep(0.55, 0.85, fl)), smoothstep(0.2, 0.6, glacier));
    glacier = 0.0;
  }
  if (glacier > 0.01) {
    // glacier tongue: flow-aligned ogives, medial moraine stripes, blue crevasse fields
    vec2 gp = vVLocal.xz;
    float og = texture2D(uVNoise, vec2(gp.x * 0.0012 + gp.y * 0.0009, gp.y * 0.0002 - gp.x * 0.0003)).g;
    float mor = smoothstep(0.62, 0.7, texture2D(uVNoise, vec2((gp.x - gp.y * 0.4) * 0.0035, gp.y * 0.0006)).r);
    float crev = smoothstep(0.55, 0.8, n4.a) * (1.0 - smoothstep(0.88, 0.97, vN.y));
    vec3 gcol = mix(uVSnow * 0.97, vec3(0.62, 0.72, 0.9), crev * 0.6 + og * 0.15);
    gcol = mix(gcol, uVRock * 0.8, mor * 0.65);
    col = mix(col, gcol, glacier);
    snowC = max(snowC, glacier * (1.0 - mor));
  }
  diffuseColor.rgb = col;
  float vSnowAmt = snowC;
`;

const FRAG_LIGHT = /* glsl */ `
  // sky light from above: faces turned up are brighter, so shadowed walls keep their relief
  reflectedLight.indirectDiffuse *= vVA.w * uVAmb * (0.55 + 0.55 * vN.y) * mix(vec3(1.0), uVShadowTint, vSnowAmt);
  reflectedLight.directDiffuse *= vSunVis;
  reflectedLight.directSpecular *= vSunVis;
  {
    // alpenglow: the same sun, an art-directed extra warm gain on high sun-facing faces
    // wrapped lobe: a low sun grazes the faces turned toward it and the whole crest catches it.
    // The sun light itself is shifted toward the glow hue (a hue shift, not just more light, so
    // the tone map's path to white does not bleach it), plus a small additive glow.
    float ndl = smoothstep(-0.25, 0.7, dot(vN, uVSunDir));
    float high = smoothstep(uVGlowAlt.x, uVGlowAlt.y, vVLocal.y);
    float vis = mix(vSunVis, 1.0, 0.35 * high);
    float gk = clamp(uVGlow * 0.25, 0.0, 1.0) * high;
    reflectedLight.directDiffuse *= mix(vec3(1.0), uVGlowTint * 1.5, gk);
    // where the glow lands the low sun dominates: let the lavender sky fill recede there
    reflectedLight.indirectDiffuse *= 1.0 - 0.85 * gk * ndl * vis;
    reflectedLight.directDiffuse += diffuseColor.rgb * uVGlowTint * dot(uVSunCol, vec3(0.3, 0.5, 0.2)) * uVGlow * 0.3 * ndl * vis * high;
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
  alpine: { kind: 0, snow: '#f3f6fc', rock: '#4f4741', veg: '#14301f', shadow: [0.96, 0.98, 1.04], amb: 1.35, haze: 0.7, low: '#c9dcf2', lowAmt: 0.4, snowLine: [0.54, 0.66], glow: 0.35, glowTint: [1.0, 0.92, 0.8], glowAlt: [200, 1100] },
  canyon: { kind: 1, snow: '#ffffff', rock: '#a8502a', veg: '#5f7040', shadow: [0.95, 0.92, 1.1], haze: 0.5, low: '#b9a7c8', lowAmt: 0.12, snowLine: [2, 3] },
  chasm: { kind: 2, snow: '#f2f5fc', rock: '#3a4c6e', veg: '#3a4a40', shadow: [0.8, 0.84, 1.25], low: '#eedcef', lowAmt: 0.9, snowLine: [0.48, 0.6], amb: 1.2, haze: 0.85, glow: 0.8, glowTint: [1.0, 0.78, 0.6], glowAlt: [0, 700] },
  sunset: { kind: 3, snow: '#f2e2dc', rock: '#7a4c3c', veg: '#122019', shadow: [0.9, 0.68, 1.3], low: '#d8a4c8', lowAmt: 0.45, snowLine: [0.55, 0.66], amb: 1.0, haze: 0.4, glow: 5.5, glowTint: [1.0, 0.42, 0.06], glowAlt: [-100, 900] },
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
    uVDetail: { value: null },
    uVSnowLine: { value: new THREE.Vector2(...p.snowLine) },
    uVAmb: { value: p.amb ?? 1 },
    uVHaze: { value: p.haze ?? 1 },
    uVGlowTint: { value: new THREE.Vector3(...(p.glowTint || [1, 1, 1])) },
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
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_MAIN)
      // haze distance: the aerial chunk sees the vista at uVHaze of its distance (direction kept),
      // so the far range keeps its colour through the biome's fog (art-directed, per biome)
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvApWorldPos = cameraPosition + (vApWorldPos - cameraPosition) * uVHaze;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_PARS)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG_SURFACE)
      .replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(vN, 0.0)).xyz);'
      )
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
            const mat = createVistaMaterial(b);
            const mesh = new THREE.Mesh(geo, mat);
            loadTexture(`assets/env/${b}/vista-detail.png`, { srgb: false, repeat: false }).then((t) => {
              t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
              t.anisotropy = 8;
              mat.userData.vistaUniforms.uVDetail.value = t;
            });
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
      m.visible = fade > 0.001 && !!m.material.userData.vistaUniforms.uVDetail.value;
      m.material.userData.vistaUniforms.uVFade.value = fade;
    }
  }
}
