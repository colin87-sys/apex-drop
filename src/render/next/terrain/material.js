// APEX DROP next — the Terrain material family (WS3), toy-world restyle.
//
// Stylised vinyl-toy diorama: every surface is a flat matte palette block (2-3 colours per
// object), each palette entry a (lit, shadow) pair, shadows coloured (lavender on snow, plum on
// rock, deep blue in shade). No texture detail, no grain, no specular.
//
// Built on MeshStandardMaterial through core/materials.js (so fog/aerial and CSM chain in), with
// one 'terrain' hook. Per-vertex inputs (see build.js): aSU (s, u), aTCol (material weights:
// rock, vegetation, ice, + one large soft tone value), aTMat (track mask, baked AO, baked sun
// visibility, abyss amount). The ground under them is the biome's base (snow / sand / snow).
// Per pixel: groomed piste vs berm band vs off-piste by |u| (antialiased edges), canyon rock in
// broad world-height bands, chasm ice walls in a few big Voronoi facets.
//
// Lighting is a soft two-band toon ramp done here (TOON_LIGHT, shared with vista and water):
// the sun term of the standard lighting (incl. CSM shadow) becomes the band selector, the lit
// colour is lit-albedo x (sun + sky), the shadow colour is the palette's shadow albedo at a level
// tied to the lit level, so the shadow/lit contrast is set by the palette, not by the light rig.
// The materials set userData.noToon (they already are toon-lit) for a future global toon pass.
// One tiny baked noise texture (128 px) remains, for the abyss clouds and water bands only.

import * as THREE from 'three';
import { makeMaterial, chainHook } from '../core/materials.js';
import { atmosphere } from '../core/atmosphere.js';

// ---------------------------------------------------------------------------- baked textures

function tileValueNoise(size, cells, octaves, seed) {
  const out = new Float32Array(size * size);
  let amp = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    const n = cells << o;
    const lat = new Float32Array(n * n);
    let st = (seed * 9781 + o * 6271) >>> 0;
    for (let i = 0; i < n * n; i++) {
      st = (st * 1664525 + 1013904223) >>> 0;
      lat[i] = st / 4294967296;
    }
    for (let y = 0; y < size; y++) {
      const fy = (y / size) * n;
      const iy = Math.floor(fy);
      let ty = fy - iy;
      ty = ty * ty * (3 - 2 * ty);
      const y0 = iy % n;
      const y1 = (iy + 1) % n;
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * n;
        const ix = Math.floor(fx);
        let tx = fx - ix;
        tx = tx * tx * (3 - 2 * tx);
        const x0 = ix % n;
        const x1 = (ix + 1) % n;
        const a = lat[y0 * n + x0] + (lat[y0 * n + x1] - lat[y0 * n + x0]) * tx;
        const b = lat[y1 * n + x0] + (lat[y1 * n + x1] - lat[y1 * n + x0]) * tx;
        out[y * size + x] += (a + (b - a) * ty) * amp;
      }
    }
    norm += amp;
    amp *= 0.5;
  }
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < out.length; i++) {
    out[i] /= norm;
    lo = Math.min(lo, out[i]);
    hi = Math.max(hi, out[i]);
  }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo);
  return out;
}

function tileWorley(size, cells, seed) {
  const pts = new Float32Array(cells * cells * 2);
  let st = (seed * 7919 + 13) >>> 0;
  for (let i = 0; i < cells * cells * 2; i++) {
    st = (st * 1664525 + 1013904223) >>> 0;
    pts[i] = st / 4294967296;
  }
  const out = new Float32Array(size * size);
  const cs = size / cells;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const gx = Math.floor(x / cs);
      const gy = Math.floor(y / cs);
      let best = 1e9;
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const cx = gx + ox;
          const cy = gy + oy;
          const wx = ((cx % cells) + cells) % cells;
          const wy = ((cy % cells) + cells) % cells;
          const px = (cx + pts[(wy * cells + wx) * 2]) * cs;
          const py = (cy + pts[(wy * cells + wx) * 2 + 1]) * cs;
          const d = Math.hypot(px - x, py - y) / cs;
          if (d < best) best = d;
        }
      }
      out[y * size + x] = Math.min(1, best / 1.1);
    }
  }
  return out;
}

let NOISE_TEX = null;
export function terrainNoiseTexture() {
  if (NOISE_TEX) return NOISE_TEX;
  // 128 px is plenty: the toy look samples it only at low frequency (abyss clouds, water bands)
  const N = 128;
  const r = tileValueNoise(N, 4, 3, 1);
  const g = tileValueNoise(N, 8, 2, 2);
  const w = tileWorley(N, 8, 3);
  const data = new Uint8Array(N * N * 4);
  let st = 12345;
  for (let i = 0; i < N * N; i++) {
    st = (st * 1664525 + 1013904223) >>> 0;
    data[i * 4] = Math.round(r[i] * 255);
    data[i * 4 + 1] = Math.round(g[i] * 255);
    data[i * 4 + 2] = st >>> 24;
    data[i * 4 + 3] = Math.round(w[i] * 255);
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  NOISE_TEX = t;
  return t;
}

// ---------------------------------------------------------------------------- GLSL

/**
 * Shared toon ramp. Paste after #include <lights_fragment_end>. Needs, in scope:
 *   vec3 tLit, tShd   lit / shadow albedo (linear), with diffuseColor.rgb == tLit
 *   float tVis        extra sun visibility (baked cast shadows), 1 = none
 *   float tAO         ambient occlusion, 1 = none
 *   float tLevel      (out) the lit light level, for unlit overlays drawn after it
 *   vec2 tBandE       the toon band edge (N.L x shadow from, to)
 * Rewrites reflectedLight so that outgoing = mix(shadow, lit, band), specular off.
 */
export const TOON_LIGHT = /* glsl */ `
  {
    const vec3 tLum = vec3(0.2126, 0.7152, 0.0722);
    #if NUM_DIR_LIGHTS > 0
      vec3 tSunE = directionalLights[ 0 ].color * RECIPROCAL_PI;
    #else
      vec3 tSunE = vec3(0.0);
    #endif
    float tRef = dot(diffuseColor.rgb * tSunE, tLum);
    // sun term of the standard lighting (N.L x CSM shadow) relative to a fully lit facing surface
    float tK = tRef > 1e-6 ? dot(reflectedLight.directDiffuse, tLum) / tRef : 0.0;
    tK *= tVis;
    vec3 tIrr = reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(1e-3));
    vec3 tLitE = tSunE * 0.72 + tIrr;
    float tLitL = max(dot(tLitE, tLum), 1e-4);
    tLevel = tLitL;
    vec3 tShE = tIrr / max(dot(tIrr, tLum), 1e-4);
    tShE = mix(vec3(1.0), tShE, 0.2);                        // a little sky hue in the shade
    float tBand = smoothstep(tBandE.x, tBandE.y, tK);        // one soft toon edge
    float tForm = mix(0.9, 1.04, smoothstep(0.15, 0.9, tK)); // a hint of form on the lit side
    vec3 tOut = mix(tShd * tShE * tLitL * 0.94, tLit * tLitE * tForm, tBand);
    tOut *= mix(1.0, tAO, 0.55);
    reflectedLight.directDiffuse = tOut;
    reflectedLight.indirectDiffuse = vec3(0.0);
    reflectedLight.directSpecular = vec3(0.0);
    reflectedLight.indirectSpecular = vec3(0.0);
  }
`;

const VERT_PARS = /* glsl */ `
attribute vec2 aSU;
attribute vec4 aTCol;
attribute vec4 aTMat;
uniform vec2 uTSink;
varying vec2 vSU;
varying vec4 vTCol;
varying vec4 vTMat;
varying vec4 vBio;
varying vec3 vTWorld;
varying vec3 vTNw;
vec4 tBiomeW(float s) {
  float c = mod(max(s, 0.0), 3360.0);
  float idx = floor(c / 840.0);
  float ls = c - idx * 840.0;
  float b = clamp((ls - 785.0) / 55.0, 0.0, 1.0);
  vec4 ids = vec4(0.0, 1.0, 2.0, 3.0);
  vec4 cur = vec4(equal(vec4(idx), ids));
  vec4 nxt = vec4(equal(vec4(mod(idx + 1.0, 4.0)), ids));
  return cur * (1.0 - b) + nxt * b;
}
`;

const VERT_MAIN = /* glsl */ `
  // far ring: sink rows already covered by the finer near ring (hidden under it)
  if (aSU.x > uTSink.x + 0.01 && aSU.x < uTSink.y - 0.01) transformed.y -= 45.0;
  vSU = vec2(mod(aSU.x, 2048.0), aSU.y);
  vTCol = aTCol;
  vTMat = aTMat;
  vBio = tBiomeW(aSU.x);
  vTWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vTNw = normalize(mat3(modelMatrix) * objectNormal);
`;

// Palette slots per biome (lit, shadow pairs): 0 off-piste ground, 1 groomed piste, 2 berm band,
// 3 rock, 4 vegetation, 5 ice. Index = (biome * 6 + slot) * 2 (+1 for the shadow colour).
const FRAG_PARS = /* glsl */ `
uniform sampler2D uTNoise;
uniform float uTTime;
uniform vec3 uTPal[48];
uniform vec3 uTBands[8];
uniform vec3 uTAbyssCol;
uniform vec3 uTAbyssHi;
varying vec2 vSU;
varying vec4 vTCol;
varying vec4 vTMat;
varying vec4 vBio;
varying vec3 vTWorld;
varying vec3 vTNw;

float tHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
// Voronoi: x = distance to the nearest cell border, y/z = per-cell random values.
vec3 tVoronoi(vec2 p) {
  vec2 ip = floor(p);
  vec2 fp = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  vec2 id = vec2(0.0);
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = 0.15 + 0.7 * vec2(tHash(ip + g), tHash(ip + g + 17.3));
      vec2 r = g + o - fp;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; id = ip + g; } else if (d < d2) { d2 = d; }
    }
  }
  return vec3(sqrt(d2) - sqrt(d1), tHash(id + 5.1), tHash(id + 9.7));
}
// antialiased step at edge e of x
float tStep(float e, float x, float fw) { return smoothstep(e - fw, e + fw, x); }

// one biome's (lit, shadow) albedo for this fragment. b = biome index 0..3 (constant per call).
void tBiomeAlb(int b, float groomed, float berm, float rockW, float vegW, float iceW, float slope,
               vec3 bandLit, vec3 bandShd, vec3 facetK, inout vec3 lit, inout vec3 shd, float w) {
  int o = b * 12;
  vec3 gl = uTPal[o + 0];
  vec3 gs = uTPal[o + 1];
  gl = mix(gl, uTPal[o + 2], groomed); gs = mix(gs, uTPal[o + 3], groomed);
  gl = mix(gl, uTPal[o + 4], berm);    gs = mix(gs, uTPal[o + 5], berm);
  // soft slope tint: steeper ground leans toward its shadow hue
  gl = mix(gl, gs, slope * 0.18);
  vec3 rl = uTPal[o + 6];
  vec3 rs = uTPal[o + 7];
  if (b == 1) { rl = bandLit; rs = bandShd; }
  gl = mix(gl, uTPal[o + 8], vegW); gs = mix(gs, uTPal[o + 9], vegW);
  gl = mix(gl, rl, rockW);          gs = mix(gs, rs, rockW);
  vec3 il = uTPal[o + 10] * facetK.x;
  vec3 is = uTPal[o + 11] * facetK.y;
  gl = mix(gl, il, iceW);           gs = mix(gs, is, iceW);
  lit += gl * w;
  shd += gs * w;
}
`;

const FRAG_SURFACE = /* glsl */ `
  vec3 tNw = normalize(vTNw);
  float tAU = abs(vSU.y);
  float tFwU = max(fwidth(tAU), 1e-4);
  // groomed piste | berm band | off-piste (crisp, antialiased; per pixel from u)
  float tGroomed = 1.0 - tStep(16.5, tAU, tFwU);
  float tBerm = tStep(16.5, tAU, tFwU) * (1.0 - tStep(18.7, tAU, tFwU));
  float tSlope = 1.0 - smoothstep(0.55, 0.95, tNw.y);
  // vertex weights -> crisper colour blocks
  float tRockW = smoothstep(0.42, 0.58, vTCol.r);
  float tVegW = smoothstep(0.4, 0.56, vTCol.g) * (1.0 - tRockW);
  float tIceW = smoothstep(0.4, 0.56, vTCol.b);
  // the piste itself stays piste
  tRockW *= 1.0 - tGroomed;
  tVegW *= 1.0 - tGroomed;

  // canyon rock: broad world-height bands (rust / ochre / cream / plum), gently wavy
  vec3 tBandL = vec3(0.0);
  vec3 tBandS = vec3(0.0);
  if (vBio.y > 0.001) {
    float by = (vTWorld.y + 3.5 * sin(vTWorld.x * 0.011 + vTWorld.z * 0.007)) / 7.5;
    float bi = floor(by);
    float bf = fract(by);
    float bw = max(fwidth(by), 1e-4);
    float h0 = tHash(vec2(bi, 3.1));
    float h1 = tHash(vec2(bi + 1.0, 3.1));
    int i0 = int(floor(h0 * 3.999));
    int i1 = int(floor(h1 * 3.999));
    float e = smoothstep(1.0 - bw, 1.0, bf);
    tBandL = mix(uTBands[i0 * 2], uTBands[i1 * 2], e);
    tBandS = mix(uTBands[i0 * 2 + 1], uTBands[i1 * 2 + 1], e);
  }
  // chasm ice walls: a few big facets, each its own tilt and one of three tones
  vec3 tFacetN = vec3(0.0);
  vec3 tFacetK = vec3(1.0);
  if (tIceW > 0.01) {
    vec2 tSideUV = abs(tNw.x) > abs(tNw.z) ? vTWorld.zy : vTWorld.xy;
    vec2 vp = tSideUV * vec2(1.0 / 9.0, 1.0 / 13.0);
    float far = smoothstep(0.6, 2.5, length(fwidth(vp)) * 6.0); // facets resolve to flat ice far off
    vec3 vo = tVoronoi(vp);
    float tone = floor(vo.y * 2.999) - 1.0; // -1, 0, 1
    tFacetK = vec3(1.0 + tone * 0.06 * (1.0 - far), 1.0 + tone * 0.08 * (1.0 - far), 1.0);
    tFacetN = (vec3(vo.y, 0.25, vo.z) - vec3(0.5, 0.0, 0.5)) * 0.9 * tIceW * (1.0 - far);
  }

  vec3 tLit = vec3(0.0);
  vec3 tShd = vec3(0.0);
  if (vBio.x > 0.001) tBiomeAlb(0, tGroomed, tBerm, tRockW, tVegW, tIceW, tSlope, tBandL, tBandS, tFacetK, tLit, tShd, vBio.x);
  if (vBio.y > 0.001) tBiomeAlb(1, tGroomed, tBerm, tRockW, tVegW, tIceW, tSlope, tBandL, tBandS, tFacetK, tLit, tShd, vBio.y);
  if (vBio.z > 0.001) tBiomeAlb(2, tGroomed, tBerm, tRockW, tVegW, tIceW, tSlope, tBandL, tBandS, tFacetK, tLit, tShd, vBio.z);
  if (vBio.w > 0.001) tBiomeAlb(3, tGroomed, tBerm, tRockW, tVegW, tIceW, tSlope, tBandL, tBandS, tFacetK, tLit, tShd, vBio.w);
  // big soft tone patches (vertex-rate: no texture detail)
  float tTone = 0.965 + 0.07 * vTCol.a;
  tLit *= tTone;
  tShd *= tTone;
  vec3 tNf = normalize(tNw + tFacetN);
  float tVis = vTMat.z;
  float tAO = mix(vTMat.y, 1.0, tIceW * 0.6); // ice walls stay luminous in their creases
  float tLevel = 1.0;
  vec2 tBandE = vec2(0.035, 0.13);
  diffuseColor.rgb = tLit;
`;

const FRAG_ABYSS = /* glsl */ `
  if (vTMat.w > 0.002) {
    // the void below the chasm deck: flat violet depth layers with soft painted cloud shapes
    vec2 wp = vTWorld.xz * 0.0016 + vec2(uTTime * 0.003, uTTime * 0.002);
    float wisp = texture2D(uTNoise, wp).r;
    float depthK = smoothstep(0.35, 1.0, vTMat.w);
    float cloud = smoothstep(0.55, 0.62, wisp);
    vec3 ab = mix(uTAbyssHi, uTAbyssCol, depthK);
    ab = mix(ab, uTAbyssHi * 1.12, cloud * (1.0 - depthK) * 0.6);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, ab * tLevel * uTAbyssLevel, vTMat.w);
  }
`;

/**
 * A registered MeshStandardMaterial for the toon-lit terrain family. noRim / noToon are set
 * BEFORE registration so the lighting module's onCreate hooks see them: the ground gets no
 * fresnel rim (it smeared warm bands over slopes) and a future global toon pass leaves it alone.
 */
export function makeToonStandard(params) {
  return makeMaterial((p) => {
    const m = new THREE.MeshStandardMaterial(p);
    m.userData.noRim = true;
    m.userData.noToon = true; // toon-lit here already (TOON_LIGHT)
    return m;
  }, params);
}

function lin(h) {
  return new THREE.Color(h);
}

/** Toy palette: [lit, shadow] per slot, sRGB hex. Slots: ground, groomed, berm, rock, veg, ice. */
export const TERRAIN_PALETTE = {
  alpine: {
    ground: ['#e5e0ee', '#b2a3d8'],
    groomed: ['#f6eee2', '#c3b1dd'],
    berm: ['#d4cdea', '#9f8fcb'],
    rock: ['#7f80ae', '#463f7a'],
    veg: ['#4f8f7a', '#2c4c88'],
    ice: ['#cde7f2', '#8e9ee0'],
  },
  canyon: {
    ground: ['#d9783e', '#8e4766'],
    groomed: ['#ecb072', '#a8647a'],
    berm: ['#bf5a30', '#7c3a5a'],
    rock: ['#d74f19', '#7a2f55'], // (bands replace it)
    veg: ['#98a75e', '#4d5a82'],
    ice: ['#7fd0d8', '#3f6fb8'],
  },
  chasm: {
    ground: ['#edeff5', '#b2aee4'],
    groomed: ['#c6ebf2', '#90b0ea'],
    berm: ['#dfe4f2', '#a19fdc'],
    rock: ['#7a76b4', '#4a4590'],
    veg: ['#6c8ea0', '#384a82'],
    ice: ['#a6e3ef', '#8aaced'],
  },
  sunset: {
    ground: ['#f3ddd6', '#ae90d6'],
    groomed: ['#f9e6da', '#b99fdd'],
    berm: ['#e8cfd2', '#9f81cb'],
    rock: ['#9a5a6c', '#4a2c64'],
    veg: ['#4a7468', '#3a3174'],
    ice: ['#d0e3f4', '#8c8ede'],
  },
};
/** Canyon rock bands [lit, shadow]: rust, ochre, cream, plum. */
export const CANYON_BANDS = [
  ['#d2531f', '#7a2c55'],
  ['#e39a3b', '#8e4a62'],
  ['#efd6b6', '#9c7aa4'],
  ['#8e4a6e', '#4a2652'],
];

const ORDER = ['alpine', 'canyon', 'chasm', 'sunset'];
const SLOTS = ['ground', 'groomed', 'berm', 'rock', 'veg', 'ice'];

/** Shared (by reference) uniform values; per-material uTSink. */
const SHARED = {
  uTNoise: null,
  uTTime: atmosphere.uTime,
  uTPal: { value: ORDER.flatMap((b) => SLOTS.flatMap((k) => TERRAIN_PALETTE[b][k].map(lin))) },
  uTBands: { value: CANYON_BANDS.flatMap((p) => p.map(lin)) },
  uTAbyssCol: { value: lin('#5a3f9e') },
  uTAbyssHi: { value: lin('#ac7bdb') },
  uTAbyssLevel: { value: 0.9 },
};

/**
 * Create one Terrain material. Several instances share the program (same hooks); each has its
 * own uTSink (s range in which vertices are sunk out of sight, for the far LOD ring).
 */
export function createTerrainMaterial({ name = 'terrain' } = {}) {
  if (!SHARED.uTNoise) SHARED.uTNoise = { value: terrainNoiseTexture() };
  const mat = makeToonStandard({ roughness: 1.0, metalness: 0.0 });
  mat.name = name;
  mat.userData.family = 'Terrain';
  const uniforms = { ...SHARED, uTSink: { value: new THREE.Vector2(1e9, -1e9) } };
  mat.userData.terrainUniforms = uniforms;
  chainHook(mat, 'terrain', (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + VERT_PARS)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_MAIN);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTAbyssLevel;\n' + FRAG_PARS)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG_SURFACE)
      .replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(tNf, 0.0)).xyz);'
      )
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + TOON_LIGHT)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + FRAG_ABYSS);
  });
  return mat;
}

export { SHARED as TERRAIN_UNIFORMS };
