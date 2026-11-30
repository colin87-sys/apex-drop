// APEX DROP next — the Terrain material family (WS3), graffiti cel restyle.
//
// Street-graffiti cel shading: hard two-tone bands, deep saturated shadow colours (blue-violet on
// snow, plum on dirt / rock, violet at sunset) with a screen-space halftone dot screen, cool pure
// white lit snow, painted carve streaks and sweep strokes along the fall line, neon paint splats at
// the lane splits, hard rock / ice facets with in-shader ink. No textures (one tiny 128 px noise for
// the abyss and water), no specular, no extra draws.
//
// Built on MeshStandardMaterial through core/materials.js (so fog/aerial and CSM chain in), with
// one 'terrain' hook. Per-vertex inputs (see build.js): aSU (s, u), aTCol (material weights:
// rock, vegetation, ice, + one large soft tone value), aTMat (track mask, baked AO, baked sun
// visibility, abyss amount). The ground under them is the biome's base (snow / dirt / snow).
//
// Lighting is the shared cel ramp TOON_LIGHT (terrain, vista, water): the sun term of the standard
// lighting (incl. CSM shadow) picks between the palette's lit and shadow albedo at one hard,
// antialiased edge; halftone dots fill the shadow and the lit side just past the terminator.
// The materials set userData.noToon (they already are cel-lit) so the global toon pass skips them.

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
 * Shared cel + halftone uniforms (terrain, vista, water). Updated once per frame by
 * NextTerrain.frame(): x = halftone cell size in buffer pixels (scaled with the render height, so
 * the screen stays the same at any resolution scale), y = halftone strength, z = carve-streak
 * strength, w = ink strength (in-shader ink on rock bands / ice facets).
 */
export const TOON_UNIFORMS = {
  uTDot: { value: new THREE.Vector4(6.0, 1.0, 1.0, 1.0) },
  // x = lit gain (lit snow lands on screen as a cool near-white), y = shadow gain
  uTLook: { value: new THREE.Vector4(1.4, 1.0, 0.0, 0.0) },
};

/** GLSL for the fragment prelude: the uniform and the screen-space halftone dot screen. */
export const TOON_PARS = /* glsl */ `
uniform vec4 uTDot;
uniform vec4 uTLook;
// comic dot screen in screen space, 45 degree grid; r = dot radius in cells (0 .. 0.62)
float tDots(float r) {
  vec2 p = gl_FragCoord.xy / uTDot.x;
  p = vec2(p.x + p.y, p.y - p.x) * 0.70710678;
  float d = length(fract(p) - 0.5);
  float aa = 0.9 / uTDot.x;
  return (1.0 - smoothstep(r - aa, r + aa, d)) * step(0.03, r);
}
`;

/**
 * Shared cel ramp (graffiti cel shading). Paste after #include <lights_fragment_end>. Needs, in scope:
 *   vec3 tLit, tShd   lit / shadow albedo (linear), with diffuseColor.rgb == tLit
 *   float tVis        extra sun visibility (baked cast shadows), 1 = none
 *   float tAO         ambient occlusion, 1 = none
 *   float tHT         halftone weight for this surface (0 = none)
 *   float tLevel      (out) the lit light level, for unlit overlays drawn after it
 *   vec2 tBandE       x: the hard cel edge on (N.L x shadow), y: width of the lit-side dot ramp
 * Two hard bands: lit = lit albedo x light level (the sun hue only lightly), shadow = the deep
 * saturated shadow albedo; a dot screen of a deeper shadow colour inside the shadow (bigger dots
 * on faces turned further from the sun and in creases), and shadow-coloured dots on the lit side
 * just past the terminator. No specular, no grey.
 */
export const TOON_LIGHT = /* glsl */ `
  {
    const vec3 tLum = vec3(0.2126, 0.7152, 0.0722);
    #if NUM_DIR_LIGHTS > 0
      vec3 tSunE = directionalLights[ 0 ].color * RECIPROCAL_PI;
      float tNdl = dot(normal, directionalLights[ 0 ].direction);
    #else
      vec3 tSunE = vec3(0.0);
      float tNdl = 1.0;
    #endif
    float tRef = dot(diffuseColor.rgb * tSunE, tLum);
    // sun term of the standard lighting (N.L x CSM shadow) relative to a fully lit facing surface
    float tK = tRef > 1e-6 ? dot(reflectedLight.directDiffuse, tLum) / tRef : 0.0;
    tK *= tVis;
    vec3 tIrr = reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(1e-3));
    vec3 tLitE = tSunE * 0.72 + tIrr;
    float tLitL = max(dot(tLitE, tLum), 1e-4);
    tLevel = tLitL;
    vec3 tHue = mix(vec3(1.0), tLitE / tLitL, 0.3);           // the key's hue, lightly
    float tFw = clamp(fwidth(tK) * 0.7, 0.003, 0.05);
    float tBand = smoothstep(tBandE.x - tFw, tBandE.x + tFw, tK); // one hard cel edge
    float tRamp = 1.0 - smoothstep(tBandE.x, tBandE.x + tBandE.y, tK);
    float tDeepK = clamp(0.45 - 0.55 * tNdl, 0.0, 1.0);        // turned away from the sun
    tDeepK = max(tDeepK, (1.0 - tAO) * 1.6);
    vec3 tLitC = tLit * tLitL * tHue * uTLook.x;
    vec3 tShC = tShd * tLitL * 0.96 * uTLook.y;
    vec3 tDeepC = tShC * tShd * 1.25;                          // deeper and more saturated
    // dot screen: deep dots in the shadow, shadow dots on the lit side past the terminator
    float tDS = tDots(mix(0.2, 0.5, clamp(tDeepK, 0.0, 1.0))) * tHT * uTDot.y;
    float tFar = smoothstep(120.0, 700.0, length(vViewPosition));  // fewer lit-side dots far off
    float tDL = tDots(0.44 * tRamp * tRamp * (1.0 - 0.6 * tFar)) * tHT * uTDot.y;
    vec3 tShOut = mix(tShC, tDeepC, tDS * 0.85);
    vec3 tLitOut = mix(tLitC, mix(tLitC, tShC, 0.85), tDL);
    vec3 tOut = mix(tShOut, tLitOut, tBand);
    tOut *= mix(1.0, tAO, 0.3);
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

// Palette slots per biome (lit, shadow pairs): 0 off-piste ground, 1 groomed piste, 2 bank (steep
// ground), 3 rock, 4 vegetation, 5 ice, 6 streak (carve / dry-brush strokes).
// Index = (biome * 7 + slot) * 2 (+1 for the shadow colour).
const FRAG_PARS = /* glsl */ `
uniform sampler2D uTNoise;
uniform float uTTime;
uniform vec3 uTPal[56];
uniform vec3 uTBands[8];
uniform vec3 uTAbyssCol;
uniform vec3 uTAbyssHi;
uniform vec4 uTSplat[16];
uniform int uTSplatN;
uniform vec3 uTNeon[5];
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
vec3 tVoronoi(vec2 p, float wantBorder) {
  vec2 ip = floor(p);
  vec2 fp = fract(p);
  float d1 = 8.0;
  vec2 mr = vec2(0.0);
  vec2 id = vec2(0.0);
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = 0.15 + 0.7 * vec2(tHash(ip + g), tHash(ip + g + 17.3));
      vec2 r = g + o - fp;
      float d = dot(r, r);
      if (d < d1) { d1 = d; mr = r; id = ip + g; }
    }
  }
  // exact distance to the border (second pass, as in the classic facet-edge Voronoi); skipped
  // when no ink is drawn (low tier)
  if (wantBorder < 0.5) return vec3(1.0, tHash(id + 5.1), tHash(id + 9.7));
  float bd = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = 0.15 + 0.7 * vec2(tHash(ip + g), tHash(ip + g + 17.3));
      vec2 r = g + o - fp;
      vec2 dd = r - mr;
      if (dot(dd, dd) > 1e-5) bd = min(bd, dot(0.5 * (mr + r), normalize(dd)));
    }
  }
  return vec3(bd, tHash(id + 5.1), tHash(id + 9.7));
}
// antialiased step at edge e of x
float tStep(float e, float x, float fw) { return smoothstep(e - fw, e + fw, x); }

// one biome's (lit, shadow) albedo for this fragment. b = biome index 0..3 (constant per call).
void tBiomeAlb(int b, float groomed, float rockW, float vegW, float iceW, float slope,
               float streak, float sweep, vec3 bandLit, vec3 bandShd, vec3 iceL, vec3 iceS,
               inout vec3 lit, inout vec3 shd, float w) {
  int o = b * 14;
  vec3 gl = uTPal[o + 0];
  vec3 gs = uTPal[o + 1];
  gl = mix(gl, uTPal[o + 2], groomed); gs = mix(gs, uTPal[o + 3], groomed);
  // painted sweep strokes along the fall line, then the thin carve / dry-brush streaks
  // (negative sweeps lean to the darker bank colour, positive ones to the light streak colour)
  float swK = b == 1 ? 1.6 : 1.0; // dirt takes stronger dry-brush strokes than snow
  gl = mix(gl, uTPal[o + 4], clamp(-sweep * swK, 0.0, 1.0) * 0.45);
  gl = mix(gl, uTPal[o + 12], clamp(sweep * swK, 0.0, 1.0) * 0.25);
  gs = mix(gs, uTPal[o + 5], clamp(-sweep, 0.0, 1.0) * 0.3);
  gl = mix(gl, uTPal[o + 12], streak * 0.75);
  gs = mix(gs, uTPal[o + 13], streak * 0.6);
  // steeper ground leans toward the berm (bank) colour
  gl = mix(gl, uTPal[o + 4], slope * 0.5); gs = mix(gs, uTPal[o + 5], slope * 0.5);
  vec3 rl = uTPal[o + 6];
  vec3 rs = uTPal[o + 7];
  if (b == 1) { rl = bandLit; rs = bandShd; }
  gl = mix(gl, uTPal[o + 8], vegW); gs = mix(gs, uTPal[o + 9], vegW);
  gl = mix(gl, rl, rockW);          gs = mix(gs, rs, rockW);
  // ice: per-facet tone; iceS.x = how far the facet faces the sky (cyan lit tops)
  gl = mix(gl, mix(uTPal[o + 10] * iceL, vec3(0.2, 0.86, 1.0), iceS.x), iceW);
  gs = mix(gs, mix(uTPal[o + 11], vec3(0.22, 0.2, 0.85), iceS.x * 0.5), iceW);
  lit += gl * w;
  shd += gs * w;
}

// neon paint splats at lane splits and landings (course positions, NextTerrain._splats)
// returns rgb = neon colour index blend, a = coverage
vec4 tSplats(vec2 su, float fw) {
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 16; i++) {
    if (i >= uTSplatN) break;
    vec4 sp = uTSplat[i];
    vec2 d = vec2(su.x - sp.x, su.y - sp.y);
    d.x = mod(d.x + 1024.0, 2048.0) - 1024.0;
    d.x *= 0.55; // thrown down the fall line
    float R = sp.z;
    float r = length(d);
    if (r > R * 2.1) continue;
    float ci = floor(sp.w);
    float seed = fract(sp.w) * 61.0;
    float a = atan(d.y, d.x);
    float spike = pow(max(0.0, sin(a * 7.0 + seed * 3.1)), 10.0);
    float edge = R * (0.76 + 0.12 * sin(a * 5.0 + seed) + 0.07 * sin(a * 9.0 + seed * 2.3) + 0.05 * sin(a * 14.0 + seed * 1.7) + 0.3 * spike);
    float m = 1.0 - smoothstep(edge - fw, edge + fw, r);
    // flung droplets: one small dot per angular sector (about half of them), stretched outward
    float sec = floor((a / 6.2831853 + 0.5) * 22.0);
    float hs = fract(sin(sec * 12.9898 + seed * 4.1) * 43758.5453);
    float ca = (sec + 0.5) / 22.0 * 6.2831853 - 3.14159265;
    vec2 dir = vec2(cos(ca), sin(ca));
    vec2 dq = d - dir * R * (1.02 + 0.55 * hs);
    dq = vec2(dot(dq, dir) * 0.6, dot(dq, vec2(-dir.y, dir.x)));
    float dr = R * (0.025 + 0.045 * fract(hs * 7.3)) * step(0.45, hs);
    m = max(m, 1.0 - smoothstep(dr - fw, dr + fw, length(dq)));
    if (m > acc.a) {
      int k = int(ci);
      vec3 c = uTNeon[0];
      if (k == 1) c = uTNeon[1];
      else if (k == 2) c = uTNeon[2];
      else if (k == 3) c = uTNeon[3];
      else if (k == 4) c = uTNeon[4];
      acc = vec4(c, m);
    }
  }
  return acc;
}
`;

const FRAG_SURFACE = /* glsl */ `
  vec3 tNw = normalize(vTNw);
  float tAU = abs(vSU.y);
  float tFwU = max(fwidth(vSU.y), 1e-4);
  float tFwS = max(fwidth(vSU.x), 1e-4);
  // groomed piste fades into the off-piste snow over a wide painted gradient (no stripe)
  float tGroomed = 1.0 - smoothstep(13.0, 20.0, tAU);
  float tSlope = 1.0 - smoothstep(0.6, 0.92, tNw.y);
  // vertex weights -> crisper colour blocks
  float tRockW = smoothstep(0.42, 0.58, vTCol.r);
  float tVegW = smoothstep(0.4, 0.56, vTCol.g) * (1.0 - tRockW);
  float tIceW = smoothstep(0.4, 0.56, vTCol.b);
  // the piste itself stays piste
  tRockW *= 1.0 - tGroomed;
  tVegW *= 1.0 - tGroomed;

  // ---- painted carve streaks + sweep strokes along the fall line (s), in track space
  float tSt = 0.0;
  float tSw = 0.0;
  {
    float s = vSU.x;
    float uu = vSU.y + 1.3 * sin(s * 0.019 + 1.7) + 0.6 * sin(s * 0.047 + 0.4);
    float bu = uu / 3.4;
    float bi = floor(bu);
    float bf = fract(bu);
    float bh = tHash(vec2(bi, 4.2)) * 2.0 - 1.0;
    float bfw = tFwU / 3.4;
    float bandK = smoothstep(0.0, 0.3 + bfw, bf) * smoothstep(1.0, 0.7 - bfw, bf);
    tSw = bh * bandK * (0.55 + 0.45 * sin(s * 0.011 + bh * 6.3)) * (1.0 - smoothstep(0.08, 0.35, bfw)) * uTDot.z;
    float cu = uu / 0.75;
    float ci = floor(cu);
    float h1 = tHash(vec2(ci, 3.7));
    float h2 = tHash(vec2(ci, 8.1));
    float L = 3.0 + 9.0 * h2;
    float sp = (s + h1 * 97.0) / L;
    float si = floor(sp);
    float sf = fract(sp);
    float on = step(0.6, tHash(vec2(ci, si)));
    float taper = smoothstep(0.0, 0.3, sf) * smoothstep(1.0, 0.55, sf);
    float wdt = (0.03 + 0.06 * h2) * taper;
    float dl = abs(fract(cu) - (0.25 + 0.5 * h1)) * 0.75;
    float line = 1.0 - smoothstep(wdt - tFwU, wdt + tFwU, dl);
    tSt = line * on * (1.0 - smoothstep(0.025, 0.09, tFwU)) * uTDot.z;
    float bare = (1.0 - tRockW) * (1.0 - tIceW) * (1.0 - tVegW);
    tSt *= bare;
    tSw *= bare;
  }

  // ---- canyon rock: broad world-height bands (rust / ochre / cream / plum), ink at the borders
  vec3 tBandL = vec3(0.0);
  vec3 tBandS = vec3(0.0);
  float tInk = 0.0;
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
    float dB = min(bf, 1.0 - bf);
    float inkB = 1.0 - smoothstep(0.018, 0.018 + bw * 1.5, dB);
    tInk = max(tInk, inkB * (1.0 - smoothstep(0.02, 0.08, bw)) * tRockW * vBio.y);
  }
  // ---- rock and ice: big hard facets (Voronoi), each its own tilt and tone, inked borders
  vec3 tFacetN = vec3(0.0);
  vec3 tIceL = vec3(1.0);
  vec3 tIceS = vec3(0.0);
  float tFacW = max(tRockW, tIceW);
  if (tFacW > 0.01) {
    vec2 tSideUV = abs(tNw.y) > 0.75 ? vTWorld.xz : (abs(tNw.x) > abs(tNw.z) ? vTWorld.zy : vTWorld.xy);
    vec2 cell = mix(vec2(1.0 / 20.0, 1.0 / 24.0), vec2(1.0 / 15.0, 1.0 / 22.0), tIceW);
    vec2 vp = tSideUV * cell;
    float vfw = length(fwidth(vp));
    float far = smoothstep(0.08, 0.3, vfw); // facets resolve to flat colour far off
    vec3 vo = tVoronoi(vp, step(0.01, uTDot.w));
    float tone = floor(vo.y * 2.999) - 1.0; // -1, 0, 1
    tIceL = vec3(1.0 + tone * 0.1, 1.0 + tone * 0.07, 1.0) * (1.0 - far) + far;
    tFacetN = (vec3(vo.y, 0.35, vo.z) - vec3(0.5, 0.0, 0.5)) * 1.1 * tFacW * (1.0 - far);
    // varied, broken ink: each cell inks its own side of the border at its own weight (or not)
    // (ice: most cells; rock: a few big cracks only, the band borders carry the canyon ink)
    float inkOn = step(mix(0.62, 0.3, tIceW), vo.y);
    float inkW = (0.01 + 0.025 * vo.z) * inkOn;
    float inkF = 1.0 - smoothstep(inkW, inkW + vfw * 1.2, vo.x);
    tInk = max(tInk, inkF * (1.0 - far) * tFacW * 0.9);
  }
  vec3 tNf = normalize(tNw + tFacetN);
  // ice: electric blue, cyan on the faces turned up to the sky
  tIceS = vec3(smoothstep(0.5, 0.8, tNf.y));

  vec3 tLit = vec3(0.0);
  vec3 tShd = vec3(0.0);
  if (vBio.x > 0.001) tBiomeAlb(0, tGroomed, tRockW, tVegW, tIceW, tSlope, tSt, tSw, tBandL, tBandS, tIceL, tIceS, tLit, tShd, vBio.x);
  if (vBio.y > 0.001) tBiomeAlb(1, tGroomed, tRockW, tVegW, tIceW, tSlope, tSt, tSw, tBandL, tBandS, tIceL, tIceS, tLit, tShd, vBio.y);
  if (vBio.z > 0.001) tBiomeAlb(2, tGroomed, tRockW, tVegW, tIceW, tSlope, tSt, tSw, tBandL, tBandS, tIceL, tIceS, tLit, tShd, vBio.z);
  if (vBio.w > 0.001) tBiomeAlb(3, tGroomed, tRockW, tVegW, tIceW, tSlope, tSt, tSw, tBandL, tBandS, tIceL, tIceS, tLit, tShd, vBio.w);
  // big soft tone patches (vertex-rate: no texture detail)
  float tTone = 0.975 + 0.05 * vTCol.a;
  tLit *= tTone;
  tShd *= tTone;
  // neon paint splats on the track (gameplay lane colours)
  if (uTSplatN > 0 && tAU < 24.0) {
    vec4 spl = tSplats(vSU, max(tFwS * 0.55, tFwU) * 1.2);
    tLit = mix(tLit, spl.rgb, spl.a);
    tShd = mix(tShd, spl.rgb * vec3(0.5, 0.42, 0.75), spl.a);
  }
  // in-shader ink (rock band borders, facet edges): near-black plum
  tInk *= uTDot.w;
  tLit = mix(tLit, vec3(0.012, 0.006, 0.02), tInk);
  tShd = mix(tShd, vec3(0.008, 0.004, 0.016), tInk);
  float tVis = vTMat.z;
  float tAO = mix(vTMat.y, 1.0, tIceW * 0.6); // ice walls stay luminous in their creases
  float tHT = 1.0;
  float tLevel = 1.0;
  vec2 tBandE = vec2(0.1, 0.17);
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

/**
 * Graffiti cel palette: [lit, shadow] per slot, sRGB hex. Slots: ground, groomed, bank, rock, veg,
 * ice, streak. Lit snow is a cool pure white, shadows are deep saturated colour (blue-violet on
 * snow, plum on dirt and rock, violet at sunset), never grey; the halftone dots in the shadow are
 * derived from the shadow colour (deeper, more saturated).
 */
export const TERRAIN_PALETTE = {
  alpine: {
    ground: ['#eef0ff', '#6f6fe0'],
    groomed: ['#f8f9ff', '#7578e6'],
    berm: ['#dfe2fb', '#5e5cd2'],
    rock: ['#7c84da', '#3a2f9a'],
    veg: ['#3f63c2', '#26216e'],
    ice: ['#5ab4ff', '#5a3fd0'],
    streak: ['#d0d5f7', '#5d5ccf'],
  },
  canyon: {
    ground: ['#f08a3c', '#8f3270'],
    groomed: ['#f2903f', '#963a74'],
    berm: ['#c4501f', '#7a2a62'],
    rock: ['#d74f19', '#6e2258'], // (bands replace it)
    veg: ['#a8b048', '#5a3a7a'],
    ice: ['#5ad0e8', '#4a4ab8'],
    streak: ['#ffc27a', '#b0508a'],
  },
  chasm: {
    ground: ['#f2f4ff', '#7466e8'],
    groomed: ['#eaf6ff', '#6f74ea'],
    berm: ['#d8e4ff', '#5a54d6'],
    rock: ['#4a6ae0', '#3a2aa8'],
    veg: ['#4a6ae0', '#2e2690'],
    ice: ['#3d8bff', '#5b36d0'],
    streak: ['#c0d0fa', '#5e58d8'],
  },
  sunset: {
    ground: ['#fbe8ee', '#8c4fd8'],
    groomed: ['#fff0f0', '#9656dc'],
    berm: ['#f0d2e4', '#7a40c8'],
    rock: ['#a85a7a', '#4a2276'],
    veg: ['#4a3f9a', '#2c1a66'],
    ice: ['#c0d8ff', '#7a5ae0'],
    streak: ['#f2c4e0', '#7c46cc'],
  },
};
/** Canyon rock bands [lit, shadow]: rust, ochre, cream, plum. */
export const CANYON_BANDS = [
  ['#d4501c', '#7a2258'],
  ['#f0a23a', '#9a3f66'],
  ['#e8702a', '#8a2a64'],
  ['#9a3d78', '#4e1a5a'],
];
/** Neon lane colours for the paint splats: rail, kicker, rings, smash, star wall. */
export const NEON = ['#22e6ff', '#ffd21f', '#c6ff2e', '#d74f19', '#ff2e88'];
export const NEON_INDEX = { rail: 0, kicker: 1, rings: 2, smash: 3, pipe: 4 };

const ORDER = ['alpine', 'canyon', 'chasm', 'sunset'];
const SLOTS = ['ground', 'groomed', 'berm', 'rock', 'veg', 'ice', 'streak'];

/** Shared (by reference) uniform values; per-material uTSink. */
const SHARED = {
  uTNoise: null,
  uTTime: atmosphere.uTime,
  uTPal: { value: ORDER.flatMap((b) => SLOTS.flatMap((k) => TERRAIN_PALETTE[b][k].map(lin))) },
  uTBands: { value: CANYON_BANDS.flatMap((p) => p.map(lin)) },
  uTAbyssCol: { value: lin('#4a2aa8') },
  uTAbyssHi: { value: lin('#9a5ae6') },
  uTAbyssLevel: { value: 0.9 },
  uTSplat: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) },
  uTSplatN: { value: 0 },
  uTNeon: { value: NEON.map(lin) },
  ...TOON_UNIFORMS,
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
      .replace('#include <common>', '#include <common>\nuniform float uTAbyssLevel;\n' + TOON_PARS + FRAG_PARS)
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
