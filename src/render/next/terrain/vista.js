// APEX DROP next — far vista: camera-relative graffiti panoramas, one per biome (WS3).
//
// tools/envgen/terrain-vista.mjs bakes public/assets/env/<biome>/vista.bin: a polar mesh (dense
// toward the forward view) sampled from a few big forms (faceted peaks with bevelled aretes,
// rounded clay domes, stepped mesas, ice spires) with normals, soft AO, sun visibility, a
// per-facet tone and a depth layer (near hills / middle range / back range). Here each biome
// becomes one Mesh (one draw) with a Vista material (MeshStandardMaterial + 'vista' hook, the
// shared toon ramp TOON_LIGHT, the shared sun and aerial fog). Each depth layer gets its own
// flat step of sky-coloured haze, so the panorama reads as 2-3 clear layers. No textures.
// Exactly one vista is drawn at any time (1 draw). Across a biome border the WS11 weather front
// (core/transition.js) fades the outgoing range into its own sky-coloured haze (uVVeil), swaps
// the meshes at the densest point of the front, and fades the incoming range back out of the
// haze (optionally sinking/rising like a diorama flat: params.vistaSink). No dither, no
// transparency, never two ranges at once.
// Streaming: a biome's vista.bin is fetched only when that biome is wanted (core/assets.js
// onBiomeAssets: current + next biome), then decoded and uploaded in small time-sliced steps.

import * as THREE from 'three';
import { chainHook } from '../core/materials.js';
import { track, assetUrl, onBiomeAssets, sliceJob } from '../core/assets.js';
import { TOON_LIGHT, TOON_PARS, TOON_UNIFORMS, CANYON_BANDS, makeToonStandard } from './material.js';

const BIOMES = ['alpine', 'canyon', 'chasm', 'sunset'];
/** How far a vista sinks below the horizon when it is swapped out (m, above its tallest peak). */
const SINK = 2200;
/** The vista's base plane sits this far below the camera (per biome). */
export const VISTA_BASE = { alpine: 420, canyon: 260, chasm: 420, sunset: 420 };

const VERT_PARS = /* glsl */ `
attribute vec4 aVA;
attribute vec4 aVB;
uniform float uVHaze;
varying vec4 vVA;
varying vec4 vVB;
varying vec3 vVLocal;
`;
const VERT_MAIN = /* glsl */ `
  vVA = aVA;
  vVB = aVB;
  vVLocal = position;
`;

// palette slots (lit, shadow): 0 ground, 1 rock, 2 snow, 3 water / glacier, 4 vegetation
const FRAG_PARS = /* glsl */ `
uniform vec3 uVLit[5];
uniform vec3 uVShd[5];
uniform vec3 uVBands[8];
uniform float uVKind;
uniform vec3 uVLayer;
uniform float uVLowAmt;
uniform float uVVeil;
uniform float uVInk;
varying vec4 vVA;
varying vec4 vVB;
varying vec3 vVLocal;
float vHash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
`;

const FRAG_SURFACE = /* glsl */ `
  // firmer material edges than a soft vertex blend (a fully hard step on per-vertex values
  // draws grid teeth on the coarse polar mesh); water and snow lines inked
  vec4 vM = vec4(vVA.x, vVA.y, vVA.z, vVB.x);
  vec4 vMw = max(fwidth(vM), vec4(0.06));
  vec4 vMs = smoothstep(0.5 - vMw, 0.5 + vMw, vM);
  float vSnow = vMs.x;
  float vRock = vMs.y;
  float vVeg = vMs.z;
  float vWater = vMs.w;
  vec4 vMi = 1.0 - smoothstep(vec4(0.0), max(fwidth(vM), vec4(1e-3)) * 1.6, abs(vM - 0.5));
  float vEdgeInk = max(vMi.w, vMi.x * 0.5) * uVInk * 0.8;
  vec3 tLit = uVLit[0];
  vec3 tShd = uVShd[0];
  vec3 rl = uVLit[1];
  vec3 rs = uVShd[1];
  if (uVKind > 0.5 && uVKind < 1.5) {
    // canyon: broad horizontal rock bands (the same four colours as the near canyon walls)
    float by = vVLocal.y / 42.0;
    float bw = max(fwidth(by), 1e-4);
    float bi = floor(by);
    float e = smoothstep(1.0 - bw, 1.0, fract(by));
    int i0 = int(floor(vHash(bi + 3.1) * 3.999));
    int i1 = int(floor(vHash(bi + 4.1) * 3.999));
    rl = mix(uVBands[i0 * 2], uVBands[i1 * 2], e);
    rs = mix(uVBands[i0 * 2 + 1], uVBands[i1 * 2 + 1], e);
  }
  tLit = mix(tLit, uVLit[4], vVeg);  tShd = mix(tShd, uVShd[4], vVeg);
  tLit = mix(tLit, rl, vRock);       tShd = mix(tShd, rs, vRock);
  tLit = mix(tLit, uVLit[2], vSnow); tShd = mix(tShd, uVShd[2], vSnow);
  tLit = mix(tLit, uVLit[3], vWater); tShd = mix(tShd, uVShd[3], vWater);
  // one tone per big facet
  float vTone = 0.95 + 0.1 * vVB.z;
  tLit *= vTone;
  tShd *= vTone;
  // crease ink: where the surface turns fast per metre (ridges, mesa rims, facet aretes);
  // the post ink fades out long before the vista, so the far ranges ink themselves
  {
    float vCurv = length(fwidth(normalize(vNormal))) / max(length(fwidth(vVLocal)), 1e-3);
    float vInk = max(smoothstep(0.018, 0.04, vCurv) * uVInk, vEdgeInk);
    tLit = mix(tLit, vec3(0.03, 0.015, 0.06), vInk);
    tShd = mix(tShd, vec3(0.02, 0.01, 0.05), vInk);
  }
  float tVis = vVB.w;
  float tAO = vVA.w;
  float tLevel = 1.0;
  float tHT = 1.0;
  vec3 tHi = mix(tLit * 1.1, uVLit[2] * 1.06, vSnow);
  float tMidK = 0.8;
  float tBrush = 0.0;
  vec2 tBandE = vec2(0.14, 0.26);
  diffuseColor.rgb = tLit;
`;

const FRAG_LAYERS = /* glsl */ `
  {
    // depth layers: a flat step of sky-coloured haze per layer (near hills / middle / back range),
    // and low valleys sinking into it; the aerial fog still adds its own distance fade on top
    vec3 vDir = normalize(vVLocal);
    vec3 vHz = apexSkyBase(vDir);
    float lay = vVB.y;
    // (interpolated, not thresholded: a hard step on a per-vertex value draws grid teeth)
    float amt = lay < 0.5 ? mix(uVLayer.x, uVLayer.y, lay * 2.0) : mix(uVLayer.y, uVLayer.z, lay * 2.0 - 1.0);
    float low = (1.0 - smoothstep(-330.0, -150.0, vVLocal.y)) * uVLowAmt;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vHz, clamp(max(amt, low), 0.0, 1.0));
    // WS11 weather front: the whole range fades into the horizon haze while it is swapped (the
    // same horizontal-direction sky colour the dome's front veil uses, so a fully veiled range
    // has no silhouette against the veiled sky behind it)
    if (uVVeil > 0.0) {
      vec3 vHz0 = apexSkyBase(normalize(vec3(vDir.x, 0.0, vDir.z) + vec3(1e-4, 0.0, 0.0)));
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vHz0, uVVeil);
    }
  }
`;

/** Graffiti palette per biome: [lit, shadow] per slot (sRGB hex), haze per depth layer. */
const PALETTE = {
  alpine: {
    kind: 0, haze: 0.3, layer: [0.03, 0.12, 0.24], lowAmt: 0.35,
    ground: ['#3a56c0', '#22207a'], rock: ['#5560cc', '#2a2490'], snow: ['#fff3d6', '#6a6ade'], water: ['#7ad8ff', '#4a52c8'], veg: ['#3550b8', '#201c70'],
  },
  canyon: {
    kind: 1, haze: 0.035, layer: [0.0, 0.03, 0.08], lowAmt: 0.0,
    ground: ['#f09048', '#8a3070'], rock: ['#d74f19', '#6e2258'], snow: ['#f6e4c8', '#a05a9c'], water: ['#2ad0e0', '#2a60c0'], veg: ['#d99a3a', '#7a2f66'],
  },
  chasm: {
    kind: 2, haze: 0.35, layer: [0.04, 0.16, 0.3], lowAmt: 0.75,
    ground: ['#d8f0ff', '#5a4ad8'], rock: ['#3d8bff', '#4a2ac0'], snow: ['#f2f6ff', '#6a5ae6'], water: ['#d8f0ff', '#5a4ad8'], veg: ['#3d8bff', '#4a2ac0'],
  },
  sunset: {
    kind: 3, haze: 0.28, layer: [0.03, 0.1, 0.22], lowAmt: 0.4,
    ground: ['#6a3ab0', '#2c1a6a'], rock: ['#f59a48', '#4e2486'], snow: ['#ffd49a', '#8a48d8'], water: ['#f0c0e0', '#8a5ae0'], veg: ['#4a3590', '#2a1866'],
  },
};
const SLOTS = ['ground', 'rock', 'snow', 'water', 'veg'];

/** Rows of the polar grid decoded per sliced step (each step is well under a millisecond). */
const ROWS_PER_STEP = 24;

/** Decode vista.bin into a BufferGeometry in small steps (a generator for core/assets sliceJob). */
function* decodeVista(buf, base) {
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
  const nrm = new Float32Array(nv * 3);
  const idx = new Uint32Array(A * (R - 1) * 6);
  const rad = new Float32Array(R);
  for (let r = 0; r < R; r++) rad[r] = r0 * Math.pow(r1 / r0, r / (R - 1));
  let k = 0;
  for (let a = 0; a < A; a++) {
    const t = a / A;
    const th0 = Math.PI * (2 * t - 1);
    const th = th0 - warp * Math.sin(th0);
    const sx = Math.sin(th);
    const cz = Math.cos(th);
    const a2 = (a + 1) % A;
    for (let r = 0; r < R; r++) {
      const v = a * R + r;
      pos[v * 3] = sx * rad[r];
      pos[v * 3 + 1] = hMin + h[v] * hStep - base;
      pos[v * 3 + 2] = -cz * rad[r];
      const x = n[v * 4] / 127;
      const y = n[v * 4 + 1] / 127;
      const z = n[v * 4 + 2] / 127;
      const l = 1 / Math.hypot(x, y, z);
      nrm[v * 3] = x * l;
      nrm[v * 3 + 1] = y * l;
      nrm[v * 3 + 2] = z * l;
      if (r < R - 1) {
        const p = v;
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
    if (a % ROWS_PER_STEP === ROWS_PER_STEP - 1) yield;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('aVA', new THREE.BufferAttribute(new Uint8Array(mA), 4, true));
  geo.setAttribute('aVB', new THREE.BufferAttribute(new Uint8Array(mB), 4, true));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), r1 + 3000);
  return geo;
}

function createVistaMaterial(biome) {
  const p = PALETTE[biome];
  const mat = makeToonStandard({ roughness: 1.0, metalness: 0.0 });
  mat.name = `vista-${biome}`;
  mat.userData.family = 'Vista';
  const c = (h) => new THREE.Color(h);
  const uniforms = {
    uVLit: { value: SLOTS.map((k) => c(p[k][0])) },
    uVShd: { value: SLOTS.map((k) => c(p[k][1])) },
    uVBands: { value: CANYON_BANDS.flatMap((b) => b.map(c)) },
    uVHaze: { value: p.haze },
    uVKind: { value: p.kind },
    uVLayer: { value: new THREE.Vector3(...p.layer) },
    uVLowAmt: { value: p.lowAmt },
    uVVeil: { value: 0 },
    uVInk: { value: 0.85 },
  };
  mat.userData.vistaUniforms = uniforms;
  chainHook(mat, 'vista', (shader) => {
    Object.assign(shader.uniforms, uniforms, TOON_UNIFORMS);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + VERT_PARS)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_MAIN)
      // haze distance: the aerial chunk sees the vista at uVHaze of its distance (direction kept);
      // the depth layers get their own flat haze steps instead (FRAG_LAYERS)
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvApWorldPos = cameraPosition + (vApWorldPos - cameraPosition) * uVHaze;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + TOON_PARS + FRAG_PARS)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG_SURFACE)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + TOON_LIGHT)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + FRAG_LAYERS);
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
    onBiomeAssets((b) => this._load(b));
  }

  _load(b) {
    if (!BIOMES.includes(b) || this.meshes[b] !== undefined) return null;
    this.meshes[b] = null;
    return track(
      fetch(assetUrl(`assets/env/${b}/vista.bin`))
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`vista ${b}: ${r.status}`))))
        .then((buf) => sliceJob(`vista:${b}`, decodeVista(buf, VISTA_BASE[b])))
        .then((geo) => {
          const mat = createVistaMaterial(b);
          const mesh = new THREE.Mesh(geo, mat);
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

  frame(frame) {
    const tr = frame.transition;
    if (!tr) return;
    const cam = frame.cameraPos;
    this.group.position.set(cam.x, cam.y, cam.z);
    const vis = tr.farVis;
    const sink = tr.params.vistaSink || 0;
    for (const id of BIOMES) {
      const m = this.meshes[id];
      if (!m) continue;
      const on = id === tr.farId && vis > 0.002;
      m.visible = on;
      if (!on) continue;
      m.material.userData.vistaUniforms.uVVeil.value = 1 - vis;
      const e = vis * vis * (3 - 2 * vis);
      m.position.y = -(1 - e) * SINK * sink;
    }
  }
}
