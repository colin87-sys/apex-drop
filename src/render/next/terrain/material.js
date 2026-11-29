// APEX DROP next — the Terrain material family (WS3): snow / dirt / ice / sunset snow in one
// program, plus the shell's rock, strata, ice-wall and forest detail.
//
// Built on MeshStandardMaterial through core/materials.js (so fog/aerial and CSM chain in), with
// one 'terrain' hook. Per-vertex inputs (see build.js): aSU (s, u), aTCol (albedo rgb + ground
// surface coverage), aTMat (track mask, baked AO, baked sun visibility, abyss amount).
// Textures are baked at load in JS (no files): a 256 px tileable RGBA noise and a 256 px bedding
// strip for the canyon.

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
  const N = 256;
  const r = tileValueNoise(N, 4, 5, 1);
  const g = tileValueNoise(N, 16, 3, 2);
  const w = tileWorley(N, 16, 3);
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

let STRATA_TEX = null;
/** Canyon bedding: red/orange/cream/dark bands with rare turquoise mineral bands. */
export function strataTexture() {
  if (STRATA_TEX) return STRATA_TEX;
  const N = 256;
  const data = new Uint8Array(N * 4);
  const pal = [
    [178, 74, 38],
    [196, 96, 52],
    [150, 56, 30],
    [214, 128, 78],
    [120, 44, 24],
    [226, 168, 118],
    [168, 64, 34],
    [190, 84, 44],
  ];
  let st = 777;
  const rnd = () => ((st = (st * 1664525 + 1013904223) >>> 0) / 4294967296);
  let i = 0;
  while (i < N) {
    const len = 3 + Math.floor(rnd() * 14);
    let c = pal[Math.floor(rnd() * pal.length)];
    if (rnd() < 0.09) c = [64, 168, 150]; // turquoise mineral band
    for (let k = 0; k < len && i < N; k++, i++) {
      const j = 0.92 + rnd() * 0.12;
      data[i * 4] = Math.min(255, c[0] * j);
      data[i * 4 + 1] = Math.min(255, c[1] * j);
      data[i * 4 + 2] = Math.min(255, c[2] * j);
      data[i * 4 + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, N, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  STRATA_TEX = t;
  return t;
}

// ---------------------------------------------------------------------------- GLSL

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

const FRAG_PARS = /* glsl */ `
uniform sampler2D uTNoise;
uniform sampler2D uTStrata;
uniform float uTTime;
uniform vec3 uTSunDir;
uniform vec3 uTSunCol;
uniform vec3 uTShadowTint[4];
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
vec4 tTex(vec2 p) { return texture2D(uTNoise, p); }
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
      vec2 o = vec2(tHash(ip + g), tHash(ip + g + 17.3));
      vec2 r = g + o - fp;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; id = ip + g; } else if (d < d2) { d2 = d; }
    }
  }
  return vec3(sqrt(d2) - sqrt(d1), tHash(id + 5.1), tHash(id + 9.7));
}

// Groomed / natural snow. dn: (tilt across track, tilt along track). Returns albedo.
// Corduroy is relief only (normal tilt, faded by its screen footprint so it converges cleanly);
// wobbling groomer passes, crossing carve lines from riders and wind-scoured patches break it up.
vec3 tSnow(vec2 su, float groom, float fwu, vec3 tint, inout vec2 dn, inout float rough) {
  vec4 nA = tTex(su * vec2(0.0045, 0.011));
  vec4 nB = tTex(su * vec2(0.021, 0.06));
  vec4 nC = tTex(su * vec2(0.09, 0.03));
  float pu = su.y + 0.45 * sin(su.x * 0.012) + 0.06 * sin(su.x * 0.21 + su.y * 0.3) + (nC.r - 0.5) * 0.05;
  float pw = 4.3;
  float pid = floor(pu / pw);
  float pf = fract(pu / pw);
  float ph = tHash(vec2(pid, 3.7)) * 6.2832;
  // carve lines: riders' turns sweeping across the corduroy (erase the grooves, leave a trench)
  float carve = 0.0;
  float cside = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float c = -11.0 + fi * 7.0 + 4.5 * sin(su.x * (0.09 + 0.023 * fi) + fi * 2.3) + 1.2 * sin(su.x * 0.31 + fi);
    float dd = su.y - c;
    float k = 1.0 - smoothstep(0.03, 0.16, abs(dd));
    if (k > carve) { carve = k; cside = sign(dd); }
  }
  carve *= groom * step(0.35, fract(su.x * 0.013 + 0.37 * pid)) ;
  float wear = smoothstep(0.38, 0.78, nB.r);             // ridden patches: grooves softened
  float g = groom * (0.65 + 0.35 * nA.g) * (1.0 - 0.6 * wear) * (1.0 - carve);
  // corduroy: fine ribs (6.5 cm) with a weaker 21 cm swell, both footprint-faded
  float l1 = 0.065;
  float f1 = 1.0 - smoothstep(0.2, 0.55, fwu / l1);
  float a1 = pu * (6.2832 / l1) + ph;
  float sa = sin(a1);
  float c1 = cos(a1) * (0.6 + 0.4 * sa);                 // sharp crests, narrow troughs
  float l2 = 0.21;
  float f2 = 1.0 - smoothstep(0.2, 0.55, fwu / l2);
  float a2 = pu * (6.2832 / l2) + ph * 1.7 + nC.g * 2.0;
  float c2 = cos(a2);
  dn.x += g * (c1 * 0.42 * f1 + c2 * 0.22 * f2);
  // far field: the ribs resolve into a soft directional sheen (aniso-ish roughness), no stripes
  float far = 1.0 - f2;
  // groomer pass seams: a faint raised lip
  float sd = min(pf, 1.0 - pf) * pw;
  float fs = 1.0 - smoothstep(0.03, 0.12, fwu);
  float seam = (1.0 - smoothstep(0.0, 0.07, sd)) * groom * (1.0 - carve);
  dn.x += (pf < 0.5 ? 0.3 : -0.3) * seam * fs;
  dn.x += cside * carve * 0.35 * (1.0 - smoothstep(0.05, 0.2, fwu));
  // wind texture / sastrugi on natural snow, chatter in the worn patches
  float nat = 1.0 - groom;
  dn += (nB.gr - 0.5) * (0.12 * nat + 0.08 * wear * groom);
  dn += (tTex(su * 0.37).gr - 0.5) * 0.10 * (1.0 - smoothstep(0.05, 0.3, fwu));
  // groomed swell: soft 3-8 m undulations so the piste catches light and shade in broad patches
  dn += (tTex(su * vec2(0.03, 0.05) + 0.6).gr - 0.5) * 0.22 * groom;
  // albedo: soft large-scale variation only (no stripes in the albedo)
  float tone = 0.95 + 0.05 * nA.r;
  tone *= 1.0 - 0.035 * carve;
  rough = mix(0.62, 0.78, max(wear, far * 0.5));
  return tint * tone;
}

// Packed orange dirt: braided tyre lines, damp ruts, cracked clods, pebbles and stones, grit.
vec3 tDirt(vec2 su, float groom, float fwu, inout vec2 dn, inout float rough) {
  vec4 nA = tTex(su * vec2(0.012, 0.02));
  vec4 nB = tTex(su * vec2(0.07, 0.11));
  vec4 nC = tTex(su * vec2(0.42, 0.42));
  vec4 nD = tTex(su * vec2(0.19, 0.23) + 0.37);
  // packed tan-orange with sun-bleached and red patches
  vec3 base = mix(vec3(0.42, 0.17, 0.065), vec3(0.64, 0.34, 0.15), nA.r);
  base = mix(base, vec3(0.66, 0.42, 0.24), smoothstep(0.55, 0.85, nA.g) * 0.5 * groom);
  base = mix(base, vec3(0.36, 0.1, 0.04), smoothstep(0.6, 0.9, nB.a) * 0.35);
  base *= 0.82 + 0.36 * nB.g;
  // braking bumps / washboard across the line, faded with distance
  float fW = 1.0 - smoothstep(0.05, 0.25, fwu);
  float wb = sin(su.x * 6.2832 / 1.3 + nB.r * 3.0) * groom * fW * (0.4 + 0.6 * nA.b);
  dn.y += wb * 0.16;
  // tyre streaks along the trail: they survive into the distance and converge
  float streak = tTex(su * vec2(0.02, 0.9)).g * 0.6 + tTex(su * vec2(0.05, 2.3)).r * 0.4;
  base *= 0.84 + 0.32 * mix(0.5, streak, groom);
  // braided ruts and tyre prints
  float rut = 0.0;
  float rside = 0.0;
  float tread = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float c = -12.0 + fi * 3.9 + 1.8 * sin(su.x * 0.027 + fi * 2.1) + 0.6 * sin(su.x * 0.087 + fi * 4.0);
    float dd = su.y - c;
    float a = abs(dd);
    float r = (1.0 - smoothstep(0.08, 0.38, a)) * step(0.3, fract(fi * 0.618 + 0.2));
    if (r > rut) { rut = r; rside = sign(dd) * smoothstep(0.05, 0.35, a); }
    float off = 0.1 * sin(su.x * 0.21 + fi) + 0.04 * sin(su.x * 0.9 + fi * 3.0);
    float tb = 1.0 - smoothstep(0.03, 0.055, abs(dd - off));
    tread = max(tread, tb * step(0.25, fract(su.x * 0.011 + fi * 0.37)));
  }
  rut *= groom * (0.5 + 0.5 * nB.b);
  tread *= groom;
  float fT = 1.0 - smoothstep(0.02, 0.06, fwu);
  float knob = step(0.5, fract(su.x * 9.0 + abs(su.y) * 4.0));
  base *= mix(1.0, 0.58, rut);                            // damp ruts are darker
  base *= 1.0 - tread * (0.22 + 0.16 * knob * fT);
  dn.x -= rside * 0.45 * rut;
  dn.y += (knob - 0.5) * 0.35 * tread * fT;
  // cracked clods: darker seams between dried plates (off the main line)
  float fK = 1.0 - smoothstep(0.03, 0.09, fwu);
  float seamK = 1.0 - smoothstep(0.0, 0.08, nD.a);
  float clodW = smoothstep(0.35, 0.65, nA.b) * (1.0 - rut);
  base *= 1.0 - seamK * 0.28 * clodW * fK;
  dn += (nD.gr - 0.5) * 0.25 * clodW * fK;
  // pebbles and small stones with contact shadows
  float fP = 1.0 - smoothstep(0.012, 0.035, fwu);
  float gate = smoothstep(0.35, 0.6, nB.b + nA.g * 0.3);
  float wv = nC.a;
  float cellRnd = tHash(floor(su * 2.4));
  gate *= step(0.62, cellRnd);
  float wvi = wv + (nD.r - 0.5) * 0.14 + (tTex(su * 1.3).g - 0.5) * 0.08;   // irregular outlines
  float peb = (1.0 - smoothstep(0.05, 0.085, wvi)) * gate;
  float rim = (1.0 - smoothstep(0.11, 0.17, wvi)) * gate - peb;
  vec3 pc = mix(vec3(0.36, 0.11, 0.045), vec3(0.48, 0.25, 0.12), step(0.6, fract(cellRnd * 7.3)));
  pc = mix(pc, vec3(0.2, 0.09, 0.05), step(0.88, fract(cellRnd * 3.1)));
  pc *= 0.75 + 0.4 * fract(cellRnd * 13.7);
  pc *= 0.85 + 0.3 * nC.g;
  base *= 1.0 - rim * 0.12 * fP;                         // faint contact shadow
  base = mix(base, pc, peb * mix(0.3, 0.95, fP));
  dn += (nC.gr - 0.5) * 0.7 * peb * fP;
  // grit
  base *= 0.8 + 0.4 * mix(0.5, tTex(su * 1.7).g, fP);
  base *= 0.88 + 0.24 * mix(0.5, tTex(su * 4.3).b, fP * fP);
  rough = mix(0.94, 0.62, rut);
  return base;
}

// Wind-polished ice with snow drifts: hard specular, parallax inner tint, crack lines.
vec3 tIce(vec2 su, float iceAmt, float fwu, vec3 V, inout vec2 dn, inout float rough, inout float snowAmt) {
  vec4 nA = tTex(su * vec2(0.011, 0.017) + 0.21);
  vec4 nB = tTex(su * vec2(0.035, 0.05));
  // wind-scoured windows of polished ice inside the snow drifts (isotropic, not streaks)
  float drift = smoothstep(0.36, 0.46, nA.r * 0.75 + nB.g * 0.35 + (1.0 - iceAmt) * 0.6 - 0.05);
  vec2 vsu = vec2(-V.z, V.x) / max(V.y, 0.22);
  vec4 nI = tTex(su * 0.05 - vsu * 0.03);
  vec4 nJ = tTex(su * 0.13 - vsu * 0.09);
  float crack = 1.0 - smoothstep(0.0, 0.035, abs(nJ.g - 0.5));
  vec3 deep = vec3(0.015, 0.12, 0.2);
  vec3 midc = vec3(0.10, 0.42, 0.52);
  vec3 ice = mix(deep, midc, nI.r * 0.8 + 0.2 * nJ.r);
  ice += vec3(0.35, 0.55, 0.6) * crack * 0.35;
  float fC = 1.0 - smoothstep(0.03, 0.2, fwu);
  ice += vec3(0.5, 0.65, 0.7) * (1.0 - smoothstep(0.0, 0.02, abs(tTex(su * 0.31).g - 0.5))) * 0.25 * fC;
  vec3 snow = vec3(0.84, 0.9, 0.97) * (0.94 + 0.06 * nB.r);
  dn += (nB.rg - 0.5) * 0.12 * drift;
  rough = mix(0.05, 0.62, drift);
  snowAmt = drift;
  return mix(ice, snow, drift);
}

vec3 tPerturb(vec3 N, vec3 P, float h, float k) {
  vec3 dpx = dFdx(P);
  vec3 dpy = dFdy(P);
  float dhx = dFdx(h);
  float dhy = dFdy(h);
  vec3 r1 = cross(dpy, N);
  vec3 r2 = cross(N, dpx);
  float det = dot(dpx, r1);
  vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
  return normalize(abs(det) * N - grad * k);
}
`;

const FRAG_SURFACE = /* glsl */ `
  vec3 tNw = normalize(vTNw);
  vec3 tV = normalize(cameraPosition - vTWorld);
  float tFwu = length(vec2(dFdx(vSU.y), dFdy(vSU.y)));
  float tTrackM = vTMat.x;
  float tCover = max(tTrackM, vTCol.a);
  vec2 tDn = vec2(0.0);
  float tRough = 0.9;
  float tSnowAmt = 0.0;
  float tSpec = 0.0;

  // --- shell: baked albedo with biplanar rock detail, bedding, ice walls, forest crowns
  float tSteep = 1.0 - smoothstep(0.5, 0.82, tNw.y);
  vec2 tSideUV = abs(tNw.x) > abs(tNw.z) ? vTWorld.zy : vTWorld.xy;
  vec4 tNt = tTex(vTWorld.xz * 0.0055);
  vec4 tNs = tTex(tSideUV * vec2(0.006, 0.018));
  float tDet = mix(tNt.r, tNs.r, tSteep);
  vec3 tShell = vTCol.rgb * (0.72 + 0.56 * tDet);
  float tBumpH = 0.0;
  if (vBio.y > 0.001) {
    float band = vTWorld.y * 0.0115 + (tNs.r - 0.5) * 0.05 + (tNt.g - 0.5) * 0.02;
    vec3 st = texture2D(uTStrata, vec2(band, 0.5)).rgb * (0.82 + 0.36 * tNs.g);
    float rockW = vBio.y * (0.45 + 0.55 * smoothstep(0.1, 0.5, tSteep)) * (1.0 - vTCol.a);
    tShell = mix(tShell, st, rockW * 0.9);
    tBumpH += rockW * (tNs.g * 1.2 + fract(band * 256.0 / 5.0) * 0.0);
  }
  vec3 tFacetN = vec3(0.0);
  if (vBio.z > 0.001) {
    // ice walls: columnar Voronoi facets (each its own tilt and depth tint), bright fracture
    // seams, a parallax-shifted inner layer; hard specular
    float wallW = vBio.z * smoothstep(0.2, 0.7, tSteep) * smoothstep(0.25, 0.45, vTCol.b - vTCol.r);
    if (wallW > 0.01) {
      vec2 vp = tSideUV * vec2(1.0 / 6.5, 1.0 / 18.0);
      float pixK = 1.0 - smoothstep(0.08, 0.45, length(fwidth(vTWorld)));
      vec3 vo = tVoronoi(vp);
      vec3 vo2 = tVoronoi(vp * 2.7 + 3.1);
      float crack = 1.0 - smoothstep(0.0, 0.05, vo.x);
      float crack2 = (1.0 - smoothstep(0.0, 0.04, vo2.x)) * 0.5;
      vec4 inner = tTex(tSideUV * vec2(0.02, 0.008) - tV.xz * 0.06 + vo.yz * 0.3);
      vec3 deep = vec3(0.01, 0.16, 0.24);
      vec3 midc = vec3(0.06, 0.5, 0.58);
      vec3 hi = vec3(0.45, 0.86, 0.88);
      vec3 ice = mix(deep, midc, vo.y * 0.75 + inner.r * 0.35);
      ice = mix(ice, hi, smoothstep(0.62, 0.95, vo.z * 0.6 + inner.g * 0.5) * 0.6);
      ice += vec3(0.6, 0.85, 0.85) * max(crack, crack2) * 0.45 * pixK;
      // melt streaks / icicle drips running down each facet
      float drip = tTex(vec2(tSideUV.x * 0.15 + vo.y, tSideUV.y * 0.012)).g;
      ice *= 0.85 + 0.3 * smoothstep(0.4, 0.8, drip);
      tShell = mix(tShell, ice, wallW);
      tFacetN = (vec3(vo.y, vo2.y * 0.6, vo.z) - vec3(0.5, 0.3, 0.5)) * 0.75 * wallW;
      tSpec = max(tSpec, wallW);
    }
  }
  float tForest = (1.0 - vTCol.a) * smoothstep(0.08, 0.02, max(vTCol.r, vTCol.b)) * (1.0 - tSteep);
  if (tForest > 0.01) {
    float crowns = tTex(vTWorld.xz * 0.011).g;
    float crowns2 = tTex(vTWorld.xz * 0.037).a;
    tShell *= mix(1.0, 0.45 + 1.1 * crowns * (0.5 + crowns2), tForest);
    tShell += vec3(0.05, 0.055, 0.06) * smoothstep(0.62, 0.8, crowns) * tForest; // snow on crowns
  }
  tBumpH += tSteep * tDet * 0.8;
  // alpine / sunset: granite outcrops and wind-scoured rock bands breaking up the snow slopes
  float tSnowy = vBio.x + vBio.w;
  if (tSnowy > 0.01) {
    float oc = tTex(vTWorld.xz * 0.017 + 0.3).r * 0.6 + tNt.r * 0.3 + tSteep * 0.5 + (tNs.g - 0.5) * 0.15;
    float rockX = smoothstep(0.64, 0.69, oc) * tSnowy * (1.0 - tTrackM) * smoothstep(0.3, 0.6, min(vTCol.r, vTCol.b));
    vec3 granite = mix(vec3(0.13, 0.12, 0.12), vec3(0.2, 0.13, 0.11), vBio.w) * (0.7 + 0.6 * tNs.r);
    // snow dusting on the flatter tops of the outcrops
    granite = mix(granite, vTCol.rgb, smoothstep(0.82, 0.95, tNw.y) * 0.6);
    tShell = mix(tShell, granite, rockX);
    tBumpH += rockX * 0.8;
    tCover = min(tCover, 1.0 - rockX);
  }

  // --- biome ground surfaces (track and natural ground cover)
  vec3 tSurf = vec3(0.0);
  float tSurfRough = 0.0;
  vec2 tSurfDn = vec2(0.0);
  float tSurfSnow = 0.0;
  float tSurfSpec = 0.0;
  if (vBio.x > 0.001) {
    vec2 dn = vec2(0.0); float r = 0.7;
    vec3 a = tSnow(vSU, tTrackM, tFwu, vec3(0.93, 0.93, 0.96), dn, r);
    tSurf += a * vBio.x; tSurfDn += dn * vBio.x; tSurfRough += r * vBio.x; tSurfSnow += vBio.x;
  }
  if (vBio.y > 0.001) {
    vec2 dn = vec2(0.0); float r = 0.9;
    vec3 a = tDirt(vSU, tTrackM, tFwu, dn, r);
    tSurf += a * vBio.y; tSurfDn += dn * vBio.y; tSurfRough += r * vBio.y;
  }
  if (vBio.z > 0.001) {
    vec2 dn = vec2(0.0); float r = 0.3; float sa = 0.0;
    vec3 a = tIce(vSU, tTrackM, tFwu, tV, dn, r, sa);
    tSurf += a * vBio.z; tSurfDn += dn * vBio.z; tSurfRough += r * vBio.z;
    tSurfSnow += sa * vBio.z; tSurfSpec += (1.0 - sa) * vBio.z;
  }
  if (vBio.w > 0.001) {
    vec2 dn = vec2(0.0); float r = 0.7;
    vec3 a = tSnow(vSU, tTrackM, tFwu, vec3(0.95, 0.9, 0.95), dn, r);
    tSurf += a * vBio.w; tSurfDn += dn * vBio.w; tSurfRough += r * vBio.w; tSurfSnow += vBio.w;
  }

  vec3 tAlb = mix(tShell, tSurf, tCover);
  tRough = mix(mix(0.88, 0.25, tSpec), tSurfRough, tCover);
  tDn = tSurfDn * tCover;
  // snow amount: ground cover snow, plus bright baked snow on the shell
  float tShellSnow = smoothstep(0.55, 0.8, min(vTCol.r, vTCol.b)) * (1.0 - tSteep * 0.5);
  tSnowAmt = mix(tShellSnow, tSurfSnow, tCover);
  tSpec = mix(tSpec, tSurfSpec, tCover);

  // final world normal: geometric + surface tilt (x across, y along = -z) + shell bump
  vec3 tNf = normalize(tNw + vec3(tDn.x, 0.0, -tDn.y) + tFacetN);
  // shell relief from noise gradients (no screen-derivative bump: it went blocky at grazing angles)
  tNf = normalize(tNf + vec3(tNs.g - 0.5, (tNt.g - 0.5) * 0.5, tNs.r - 0.5) * min(tBumpH, 1.2) * 0.55 * (1.0 - tCover));

  // snow sparkle: sparse crystal facets that flash only when they mirror the sun, near only
  float tGlint = 0.0;
  {
    float dist = length(cameraPosition - vTWorld);
    float fade = 1.0 - smoothstep(3.0, 14.0, dist);
    if (fade > 0.0 && tSnowAmt > 0.05) {
      vec2 cell = floor(vSU * 36.0);
      float h = tHash(cell);
      vec3 fn = normalize(tNf + (vec3(tHash(cell + 7.1), 0.0, tHash(cell + 3.3)) - 0.5) * 0.9);
      float mir = max(dot(reflect(-tV, fn), uTSunDir), 0.0);
      tGlint = step(0.93, h) * smoothstep(0.96, 0.995, mir) * fade * tSnowAmt;
    }
  }

  diffuseColor.rgb = tAlb;
`;

const FRAG_LIGHT = /* glsl */ `
  {
    vec3 tint = vBio.x * uTShadowTint[0] + vBio.y * uTShadowTint[1] + vBio.z * uTShadowTint[2] + vBio.w * uTShadowTint[3];
    reflectedLight.indirectDiffuse *= vTMat.y * mix(vec3(1.0), tint, tSnowAmt);
    reflectedLight.directDiffuse *= vTMat.z;
    reflectedLight.directSpecular *= vTMat.z;
    float ndl = dot(tNf, uTSunDir);
    float wrap = max(0.0, (ndl + 0.45) / 1.45) - max(0.0, ndl);
    reflectedLight.directDiffuse += diffuseColor.rgb * uTSunCol * wrap * 1.6 * tSnowAmt * vTMat.z;
    reflectedLight.directSpecular += tGlint * reflectedLight.directDiffuse * 3.0;
  }
`;

const FRAG_ABYSS = /* glsl */ `
  if (vTMat.w > 0.002) {
    vec2 wp = vTWorld.xz * 0.0019 + vec2(uTTime * 0.003, uTTime * 0.002);
    float wisp = tTex(wp).r * 0.7 + tTex(wp * 2.7 - uTTime * 0.004).g * 0.3;
    float depthK = smoothstep(0.35, 1.0, vTMat.w);
    float cloud = smoothstep(0.6, 0.95, wisp);
    vec3 ab = mix(uTAbyssCol, uTAbyssHi, cloud * (0.45 + 0.55 * depthK));
    float amt = vTMat.w * mix(0.8, 1.0, cloud);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, ab, amt);
  }
`;

function hexLin(h) {
  return new THREE.Color(h);
}

/** Shared (by reference) uniform values; per-material uTSink. */
const SHARED = {
  uTNoise: null,
  uTStrata: null,
  uTTime: atmosphere.uTime,
  uTSunDir: atmosphere.uSunDir,
  uTSunCol: atmosphere.uSunColor,
  uTShadowTint: {
    value: [
      new THREE.Vector3(0.82, 0.9, 1.16), // alpine: blue shadows on snow
      new THREE.Vector3(1.0, 1.0, 1.0), // canyon
      new THREE.Vector3(0.86, 0.9, 1.12), // chasm
      new THREE.Vector3(0.95, 0.76, 1.18), // sunset: violet shadows
    ],
  },
  uTAbyssCol: { value: hexLin('#22104c') },
  uTAbyssHi: { value: hexLin('#9068c8') },
};

/**
 * Create one Terrain material. Several instances share the program (same hooks); each has its
 * own uTSink (s range in which vertices are sunk out of sight, for the far LOD ring).
 */
export function createTerrainMaterial({ name = 'terrain' } = {}) {
  if (!SHARED.uTNoise) {
    SHARED.uTNoise = { value: terrainNoiseTexture() };
    SHARED.uTStrata = { value: strataTexture() };
  }
  const mat = makeMaterial('standard', { roughness: 0.9, metalness: 0.0 });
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
      .replace('#include <common>', '#include <common>\n' + FRAG_PARS)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG_SURFACE)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = tRough;')
      .replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(tNf, 0.0)).xyz);'
      )
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + FRAG_LIGHT)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + FRAG_ABYSS);
  });
  return mat;
}

export { SHARED as TERRAIN_UNIFORMS };
