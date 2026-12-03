// APEX DROP next — the Terrain material family (WS3), graffiti cel restyle.
//
// Street-graffiti cel shading: hard bands (highlight / lit / painted mid tone / shadow) with brushy
// edges, deep saturated shadow colours (blue-violet on snow, plum on dirt / rock, violet at sunset)
// with a screen-space halftone dot screen, cool pure white lit snow, painted brush sweeps, navy
// slashes and carve lines along the fall line, canyon tyre ruts and inked pebbles, neon paint
// splats + crown tags / X stickers at the lane splits, rock strata with broken ink strokes, ice
// facets with cyan bevels, a painted sea of cumulus in the abyss. No textures (one tiny 128 px
// noise), no specular, no extra draws.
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
import { TRACK } from '../../../sim/constants.js';

// GLSL float literals for the biome length (plans/course-pacing Phase B: 1120 m biomes)
const BL = TRACK.biomeLength.toFixed(1);
const CYC = (4 * TRACK.biomeLength).toFixed(1);
const BLEND0 = (TRACK.biomeLength - 55).toFixed(1);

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
 * NextTerrain.frame(): x = halftone cell size in buffer pixels (WS2's dot cell, so terrain dots
 * and the rest of the scene share one screen), y = halftone strength, z = brush-stroke detail
 * (0 on low: no slashes / carve lines / pebbles), w = ink strength (in-shader ink on rock strata,
 * ice facets, ruts and pebbles).
 */
export const TOON_UNIFORMS = {
  uTDot: { value: new THREE.Vector4(6.0, 1.0, 1.0, 1.0) },
  // x = lit gain (lit snow lands on screen as a cool near-white), y = shadow gain,
  // z = mid band position between the lit and the shadow colour
  uTLook: { value: new THREE.Vector4(1.4, 1.0, 0.4, 0.0) },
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
 *   vec3 tHi          highlight albedo (faces turned to the sun; = tLit for none)
 *   float tMidK       mid band strength (faces turned away from the sun, relative to flat ground)
 *   float tBrush      -1..1 brush noise that roughens the band edges (0 = ruler edges)
 *   float tVis        extra sun visibility (baked cast shadows), 1 = none
 *   float tAO         ambient occlusion, 1 = none
 *   float tHT         halftone weight for this surface (0 = none)
 *   float tLevel      (out) the lit light level, for unlit overlays drawn after it
 *   vec2 tBandE       x: the hard cel edge on (N.L x shadow), y: width of the lit-side dot ramp
 * Up to four hard bands, all relative to how lit FLAT ground is at this sun height (so a low sun
 * does not turn every slope mid-tone): highlight (faces to the sun), lit, a painted mid tone
 * (lavender on snow, red-orange on dirt) on faces turned ~9 degrees away, and the deep saturated
 * shadow with a dot screen of a deeper shadow colour (bigger dots on faces turned further away
 * and in creases); shadow-coloured dots on the lit side just past the terminator. Brushy edges.
 */
export const TOON_LIGHT = /* glsl */ `
  {
    const vec3 tLum = vec3(0.2126, 0.7152, 0.0722);
    #if NUM_DIR_LIGHTS > 0
      vec3 tSunE = directionalLights[ 0 ].color * RECIPROCAL_PI;
      vec3 tSunD = directionalLights[ 0 ].direction;
    #else
      vec3 tSunE = vec3(0.0);
      vec3 tSunD = vec3(0.0, 1.0, 0.0);
    #endif
    float tNdl = dot(normal, tSunD);
    float tRef = dot(diffuseColor.rgb * tSunE, tLum);
    // sun term of the standard lighting (N.L x CSM shadow) relative to a fully lit facing surface
    float tK = tRef > 1e-6 ? dot(reflectedLight.directDiffuse, tLum) / tRef : 0.0;
    tK *= tVis;
    // how lit flat ground is at this sun height
    float tKf = max(dot(normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), tSunD), 0.12);
    vec3 tIrr = reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(1e-3));
    vec3 tLitE = tSunE * 0.72 + tIrr;
    float tLitL = max(dot(tLitE, tLum), 1e-4);
    tLevel = tLitL;
    vec3 tHue = mix(vec3(1.0), tLitE / tLitL, 0.3);           // the key's hue, lightly
    float tFw = clamp(fwidth(tK) * 0.7, 0.003, 0.05);
    float tE = max(tBandE.x + tBrush * 0.2 * tKf, 0.03);       // brushy terminator
    float tBand = smoothstep(tE - tFw, tE + tFw, tK);           // one hard cel edge
    float tRamp = 1.0 - smoothstep(tE, tE + tBandE.y, tK);
    float tMidE = max(tKf - 0.15 + tBrush * 0.07, tE + 0.05);
    float tMid = (1.0 - smoothstep(tMidE - tFw, tMidE + tFw, tK)) * tMidK;
    float tHiE = max(tKf + 0.22, 0.8) + tBrush * 0.04;
    float tHiB = smoothstep(tHiE - tFw, tHiE + tFw, tK);
    float tDeepK = clamp(0.45 - 0.55 * tNdl, 0.0, 1.0);        // turned away from the sun
    tDeepK = max(tDeepK, (1.0 - tAO) * 1.6);
    vec3 tLitC = tLit * tLitL * tHue * uTLook.x;
    vec3 tShC = tShd * tLitL * 0.96 * uTLook.y;
    vec3 tMidC = mix(tLitC, tShC, uTLook.z);
    tLitC = mix(mix(tLitC, tHi * tLitL * tHue * uTLook.x, tHiB), tMidC, tMid);
    vec3 tDeepC = tShC * tShd * 1.25;                          // deeper and more saturated
    // dot screen: deep dots in the shadow (denser in the core, thinner toward the lit edge),
    // shadow dots on the lit side past the terminator
    float tCore = smoothstep(tE, 0.0, tK);
    float tDS = tDots(mix(0.16, 0.5, clamp(max(tDeepK, tCore * 0.6), 0.0, 1.0))) * tHT * uTDot.y;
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
uniform vec4 uTHazeB;
varying vec2 vSU;
varying vec4 vTCol;
varying vec4 vTMat;
varying vec4 vBio;
varying vec3 vTWorld;
varying vec3 vTNw;
vec4 tBiomeW(float s) {
  float c = mod(max(s, 0.0), ${CYC});
  float idx = floor(c / ${BL});
  float ls = c - idx * ${BL};
  float b = clamp((ls - ${BLEND0}) / 55.0, 0.0, 1.0);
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

// Palette slots per biome (lit, shadow pairs): 0 off-piste ground, 1 groomed piste, 2 sweep (the
// painted mid-tone brush sweeps, steep ground), 3 rock, 4 vegetation, 5 ice, 6 streak (carve /
// dry-brush lines), 7 slash (dark brush slashes, ruts), 8 highlight (lit, faces to the sun; the
// shadow entry is unused). Index = (biome * 9 + slot) * 2 (+1 for the shadow colour).
const FRAG_PARS = /* glsl */ `
uniform sampler2D uTNoise;
uniform float uTTime;
uniform vec3 uTPal[72];
uniform vec3 uTBands[8];
uniform vec3 uTAbyssCol;
uniform vec3 uTAbyssHi;
uniform vec3 uTAbyssTop;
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
  // exact distance to the border (second pass, as in the classic facet-edge Voronoi); only on ice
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

// One field of tapered brush strokes along the fall line, in track space (su = (s, u), metres).
// The track is cut into columns W wide; each column into strokes L.x..L.y long, a fraction p of
// them painted, each with its own half width (hw.x..hw.y), a fat head, a thin tail, a slight
// slant (up to 'slant' x its length) and a wobbling edge. x = coverage, y = per-stroke hash.
vec2 tStroke(vec2 su, float W, vec2 L, vec2 hw, float p, float slant, float bend, float seed, float fwU) {
  float cu = floor(su.y / W);
  float h0 = tHash(vec2(cu, seed));
  float len = mix(L.x, L.y, tHash(vec2(cu, seed + 7.7)));
  float sp = (su.x + h0 * 311.0) / len;
  float si = floor(sp);
  float sf = fract(sp);
  float h2 = tHash(vec2(cu + si * 17.0, seed + 3.3));
  float h3 = tHash(vec2(cu - si * 13.0, seed + 5.1));
  float w = mix(hw.x, hw.y, h3);
  float room = max(W * 0.5 - w - abs(slant) * len * 0.5 - abs(bend) * len * 0.17, 0.0);
  float c = (cu + 0.5) * W + (h2 * 2.0 - 1.0) * room;
  c += slant * (sf - 0.5) * len * (h3 > 0.5 ? 1.0 : -1.0);
  c += bend * ((sf - 0.5) * (sf - 0.5) - 0.083) * len * (h0 - 0.5) * 2.0;  // a gentle arc
  float prof = pow(max(sin(3.14159 * sf), 0.0), 0.55) * (1.0 - 0.45 * sf);
  float hwid = w * prof * (0.86 + 0.14 * sin(su.x * 0.9 + h2 * 40.0));
  float d = abs(su.y - c);
  float on = step(1.0 - p, fract(h2 * 7.31 + h3 * 3.17));
  return vec2((1.0 - smoothstep(hwid - fwU, hwid + fwU, d)) * on, h3);
}

// one biome's (lit, shadow, highlight) albedo for this fragment. b = biome index 0..3.
void tBiomeAlb(int b, float groomed, float rockW, float vegW, float iceW, float slope,
               vec4 strokes, float rut, vec3 bandLit, vec3 bandShd, vec3 iceL, vec3 iceS,
               inout vec3 lit, inout vec3 shd, inout vec3 hi, float w) {
  int o = b * 18;
  vec3 gl = uTPal[o + 0];
  vec3 gs = uTPal[o + 1];
  vec3 gh = uTPal[o + 16];
  gl = mix(gl, uTPal[o + 2], groomed); gs = mix(gs, uTPal[o + 3], groomed);
  // steeper ground leans toward the sweep colour
  gl = mix(gl, uTPal[o + 4], slope * 0.6); gs = mix(gs, uTPal[o + 5], slope * 0.4);
  gh = mix(gh, uTPal[o + 4], slope * 0.6);
  // painted sweeps (mid tone, a few deeper), dark slashes, light carve / dry-brush lines
  // (the highlight band carries the same strokes, so they never vanish on sun-facing slopes)
  vec3 deep = mix(uTPal[o + 4], uTPal[o + 14], 0.4);
  gl = mix(gl, uTPal[o + 4], strokes.x * 0.9); gh = mix(gh, uTPal[o + 4], strokes.x * 0.9);
  gs = mix(gs, uTPal[o + 5], strokes.x * 0.5);
  gl = mix(gl, deep, strokes.y * 0.9); gh = mix(gh, deep, strokes.y * 0.9);
  gs = mix(gs, uTPal[o + 15], strokes.y * 0.4);
  gl = mix(gl, uTPal[o + 12], strokes.w * 0.85); gh = mix(gh, uTPal[o + 12], strokes.w * 0.85);
  gs = mix(gs, uTPal[o + 13], strokes.w * 0.6);
  float dk = max(strokes.z, rut * 0.85);
  gl = mix(gl, uTPal[o + 14], dk); gh = mix(gh, uTPal[o + 14], dk);
  gs = mix(gs, uTPal[o + 15], dk);
  vec3 rl = uTPal[o + 6];
  vec3 rs = uTPal[o + 7];
  if (b == 1) { rl = bandLit; rs = bandShd; }
  else { rl *= iceS.y; rs *= iceS.z; } // strata tone
  vec3 vl = uTPal[o + 8];
  gl = mix(gl, vl, vegW); gs = mix(gs, uTPal[o + 9], vegW); gh = mix(gh, vl * 1.2, vegW);
  gl = mix(gl, rl, rockW); gs = mix(gs, rs, rockW); gh = mix(gh, mix(rl, uTPal[o + 16], 0.45), rockW);
  // ice: per-facet tone; iceS.x = how far the facet faces the sky (cyan lit tops)
  vec3 il = mix(uTPal[o + 10] * iceL, vec3(0.2, 0.86, 1.0), iceS.x);
  gl = mix(gl, il, iceW);
  gs = mix(gs, mix(uTPal[o + 11], vec3(0.22, 0.2, 0.85), iceS.x * 0.5), iceW);
  gh = mix(gh, mix(il, vec3(0.55, 0.97, 1.0), 0.6), iceW);
  lit += gl * w;
  shd += gs * w;
  hi += gh * w;
}

float tSdBox(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
// spray-paint tag shapes in a unit frame (x across, y forward / 'up'): 0 crown outline with drips,
// 1 sticker X with a white rim. Returns the signed distance-ish field (< 0 inside).
float tTag(vec2 p, float kind, float seed, float fw) {
  if (kind < 0.5) {
    // crown: band + three spikes, drawn as a thick sprayed outline
    float t = p.x + 1.0;
    float tri = abs(fract(t) - 0.5) * 2.0;           // 1 at the spikes, 0 between
    float top = -0.02 + 0.8 * tri;
    float body = max(max(abs(p.x) - 1.0, -0.62 - p.y), (p.y - top) * 0.62);
    float th = 0.1 + 0.025 * sin(p.x * 5.0 + seed);
    float sd = abs(body) - th;
    // spike balls
    for (int k = 0; k < 3; k++) {
      vec2 c = vec2(float(k) - 1.0, 0.86);
      sd = min(sd, length(p - c) - 0.13);
    }
    // drips running back from the band
    float dx = p.x * 3.0 + 0.5 + seed;
    float di = floor(dx);
    float dh = tHash(vec2(di, seed));
    float dl = 0.25 + 0.6 * dh;
    float dw = 0.05 * step(0.35, dh) * step(abs(p.x), 1.0);
    float dc = abs(fract(dx) - 0.5) / 3.0;
    float dy = -0.62 - p.y;
    if (dw > 0.0) {
      sd = min(sd, max(dc - dw, max(-dy, dy - dl)));
      sd = min(sd, length(vec2(dc, dy - dl)) - dw * 1.7);
    }
    return sd;
  }
  // sticker X: two crossed bars
  vec2 q = vec2(p.x + p.y, p.y - p.x) * 0.7071;
  return min(tSdBox(q, vec2(0.95, 0.22)), tSdBox(q, vec2(0.22, 0.95)));
}

// neon paint splats at lane splits and landings, crown tags and X stickers between the lanes
// (course positions, NextTerrain._splats). z < 0 marks a tag of size -z.
// returns rgb = colour, a = coverage
vec4 tSplats(vec2 su, float fw) {
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 16; i++) {
    if (i >= uTSplatN) break;
    vec4 sp = uTSplat[i];
    vec2 d = vec2(su.x - sp.x, su.y - sp.y);
    d.x = mod(d.x + 1024.0, 2048.0) - 1024.0;
    float ci = floor(sp.w);
    float seed = fract(sp.w) * 61.0;
    float m;
    float ink = 0.0;
    if (sp.z < 0.0) {
      // tag: stretched 2.6x down the fall line so it reads upright from the chase camera
      float R = -sp.z;
      vec2 p = vec2(d.y, d.x / 2.6) / R;
      if (dot(p, p) > 4.0) continue;
      float kind = ci >= 5.0 ? 1.0 : 0.0;
      ci = mod(ci, 5.0);
      float tf = fw / R * 1.2;
      float sd = tTag(p, kind, seed, tf);
      // paint, a dark ink rim (crown) or a white sticker rim + ink (X)
      float rimW = kind > 0.5 ? 0.16 : 0.07;
      m = 1.0 - smoothstep(rimW - tf, rimW + tf, sd);
      ink = smoothstep(-tf, tf, sd);
      if (kind > 0.5) ink = mix(ink, 2.0, smoothstep(-tf, tf, sd - 0.09)); // 2 = ink outside white

    } else {
      d.x *= 0.55; // thrown down the fall line
      float R = sp.z;
      float r = length(d);
      if (r > R * 2.1) continue;
      float a = atan(d.y, d.x);
      float spike = pow(max(0.0, sin(a * 7.0 + seed * 3.1)), 10.0);
      float edge = R * (0.76 + 0.12 * sin(a * 5.0 + seed) + 0.07 * sin(a * 9.0 + seed * 2.3) + 0.05 * sin(a * 14.0 + seed * 1.7) + 0.3 * spike);
      m = 1.0 - smoothstep(edge - fw, edge + fw, r);
      // flung droplets: one small dot per angular sector (about half of them), stretched outward
      float sec = floor((a / 6.2831853 + 0.5) * 22.0);
      float hs = fract(sin(sec * 12.9898 + seed * 4.1) * 43758.5453);
      float ca = (sec + 0.5) / 22.0 * 6.2831853 - 3.14159265;
      vec2 dir = vec2(cos(ca), sin(ca));
      vec2 dq = d - dir * R * (1.02 + 0.55 * hs);
      dq = vec2(dot(dq, dir) * 0.6, dot(dq, vec2(-dir.y, dir.x)));
      float dr = R * (0.025 + 0.045 * fract(hs * 7.3)) * step(0.45, hs);
      m = max(m, 1.0 - smoothstep(dr - fw, dr + fw, length(dq)));
    }
    if (m > acc.a) {
      int k = int(ci);
      vec3 c = uTNeon[0];
      if (k == 1) c = uTNeon[1];
      else if (k == 2) c = uTNeon[2];
      else if (k == 3) c = uTNeon[3];
      else if (k == 4) c = uTNeon[4];
      if (ink > 0.0) {
        // crown: ink rim; X: white rim then ink
        vec3 rimC = ci >= 0.0 && ink <= 1.0 && sp.z < 0.0 && floor(sp.w) >= 5.0 ? vec3(1.0) : vec3(0.03, 0.01, 0.06);
        c = mix(c, rimC, min(ink, 1.0));
        c = mix(c, vec3(0.03, 0.01, 0.06), max(ink - 1.0, 0.0));
      }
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
  float tBare = (1.0 - tRockW) * (1.0 - tIceW) * (1.0 - tVegW);
  // brush noise for the band edges: long and streaky down the fall line
  float tBrush = (texture2D(uTNoise, vec2(vSU.y / 11.0, vSU.x / 80.0)).r - 0.5) * 2.4;

  // ---- painted brush strokes along the fall line, in track space: big mid-tone sweeps, a few
  // deeper ones, dark tapered slashes (fewer on the lane centre line), light carve lines
  vec4 tStr = vec4(0.0);
  float tRut = 0.0;
  float tRutHi = 0.0;
  {
    vec2 su = vec2(vSU.x, vSU.y + 1.3 * sin(vSU.x * 0.019 + 1.7) + 0.6 * sin(vSU.x * 0.047 + 0.4));
    float fade = 1.0 - smoothstep(0.25, 0.8, tFwU);
    tStr.x = tStroke(su, 8.0, vec2(16.0, 44.0), vec2(1.4, 3.4), 0.5, 0.03, 0.06, 1.0, tFwU).x * fade;
    tStr.y = tStroke(su + vec2(53.0, 3.5), 10.0, vec2(12.0, 30.0), vec2(0.9, 2.4), 0.26, 0.05, 0.06, 2.0, tFwU).x * fade;
    if (uTDot.z > 0.5) {
      float centre = mix(0.45, 1.0, smoothstep(2.5, 7.0, tAU));
      tStr.z = tStroke(su + vec2(17.0, 1.1), 4.2, vec2(6.0, 16.0), vec2(0.22, 0.55), 0.24, 0.1, 0.08, 3.0, tFwU).x
             * (1.0 - smoothstep(0.06, 0.2, tFwU)) * centre;
      tStr.w = tStroke(su + vec2(5.0, 0.2), 1.1, vec2(4.0, 14.0), vec2(0.05, 0.13) * (1.0 + 0.6 * vBio.y), 0.4 + 0.25 * vBio.y, 0.0, 0.1 * vBio.y, 4.0, tFwU).x
             * (1.0 - smoothstep(0.04, 0.12, tFwU));
      // canyon: tyre ruts wandering down the trail, each with a cream lip on one side
      if (vBio.y > 0.001) {
        float s = vSU.x;
        for (int k = 0; k < 4; k++) {
          float fk = float(k);
          float base = (fk - 1.5) * 3.4 + 0.4 * sin(fk * 2.1);
          float uc = base + 0.8 * sin(s * 0.021 + fk * 1.9) + 0.35 * sin(s * 0.067 + fk * 4.1);
          float on = smoothstep(-0.35, 0.05, sin(s * 0.013 + fk * 2.3) + 0.5 * sin(s * 0.041 + fk));
          float rw = 0.42 + 0.14 * sin(s * 0.05 + fk * 3.0);
          float dd = vSU.y - uc;
          tRut = max(tRut, (1.0 - smoothstep(rw - tFwU, rw + tFwU, abs(dd))) * on);
          tRutHi = max(tRutHi, (1.0 - smoothstep(0.09 - tFwU, 0.09 + tFwU, abs(dd - rw - 0.16))) * on);
        }
        float rf = (1.0 - smoothstep(0.08, 0.25, tFwU)) * (1.0 - smoothstep(10.0, 16.0, tAU)) * vBio.y;
        tRut *= rf;
        tRutHi *= rf;
      }
    }
    tStr *= tBare;
    tRut *= tBare;
    tRutHi *= tBare;
  }

  // ---- rock strata: broad world-height bands (canyon: rust / ochre / orange / plum; elsewhere
  // two tones of the biome rock), broken, tapered ink strokes along the band borders
  vec2 tSideUV = abs(tNw.y) > 0.75 ? vTWorld.xz : (abs(tNw.x) > abs(tNw.z) ? vTWorld.zy : vTWorld.xy);
  vec3 tBandL = vec3(1.0);
  vec3 tBandS = vec3(1.0);
  float tStrata = 1.0;
  float tInk = 0.0;
  if (tRockW > 0.01) {
    float H = mix(5.5, 7.5, vBio.y);
    float by = (vTWorld.y + 3.5 * sin(vTWorld.x * 0.011 + vTWorld.z * 0.007)) / H;
    float bi = floor(by);
    float bf = fract(by);
    float bw = max(fwidth(by), 1e-4);
    float h0 = tHash(vec2(bi, 3.1));
    float h1 = tHash(vec2(bi + 1.0, 3.1));
    float e = smoothstep(1.0 - bw, 1.0, bf);
    if (vBio.y > 0.001) {
      int i0 = int(floor(h0 * 3.999));
      int i1 = int(floor(h1 * 3.999));
      tBandL = mix(uTBands[i0 * 2], uTBands[i1 * 2], e);
      tBandS = mix(uTBands[i0 * 2 + 1], uTBands[i1 * 2 + 1], e);
    }
    tStrata = mix(h0 > 0.5 ? 1.0 : 0.82, h1 > 0.5 ? 1.0 : 0.82, e);
    float dB = min(bf, 1.0 - bf);
    // dashes along the face: 9-20 m long, ~60% drawn, tapered, each its own weight
    float hx = (tSideUV.x + tSideUV.y * 0.3) / mix(16.0, 11.0, vBio.y) + bi * 0.37;
    float di = floor(hx);
    float df = fract(hx);
    float dOn = step(mix(0.4, 0.25, vBio.y) + 0.5 * vBio.z, tHash(vec2(di, bi + 2.0)));
    float tp = smoothstep(0.0, 0.18, df) * smoothstep(1.0, 0.7, df);
    float wInk = (0.012 + 0.035 * tHash(vec2(di, bi + 5.0))) * tp * dOn;
    float inkB = 1.0 - smoothstep(wInk, wInk + bw * 1.5, dB);
    tInk = max(tInk, inkB * (1.0 - smoothstep(0.03, 0.1, bw)) * tRockW);
  }
  // ---- rock and ice: big hard facet planes (Voronoi), each its own tilt and tone; ice facets
  // carry cyan bevel highlights on some edges and thin ink on others
  vec3 tFacetN = vec3(0.0);
  vec3 tIceL = vec3(1.0);
  vec3 tIceS = vec3(0.0);
  float tIceHi = 0.0;
  float tFacW = max(tRockW, tIceW);
  if (tFacW > 0.01) {
    vec2 cell = mix(vec2(1.0 / 30.0, 1.0 / 36.0), vec2(1.0 / 24.0, 1.0 / 34.0), tIceW);
    vec2 vp = tSideUV * cell;
    float vfw = length(fwidth(vp));
    float far = smoothstep(0.08, 0.3, vfw); // facets resolve to flat colour far off
    vec3 vo = tVoronoi(vp, step(0.01, uTDot.w) * step(0.01, tIceW));
    float tone = floor(vo.y * 2.999) - 1.0; // -1, 0, 1
    tIceL = vec3(1.0 + tone * 0.2, 1.0 + tone * 0.14, 1.0) * (1.0 - far) + far;
    tFacetN = (vec3(vo.y, 0.3, vo.z) - vec3(0.5, 0.0, 0.5)) * 1.2 * tFacW * (1.0 - far);
    if (tIceW > 0.01) {
      float ew = 0.012 + 0.03 * vo.z;
      float edge = 1.0 - smoothstep(ew, ew + vfw * 1.2, vo.x);
      float hiOn = step(0.55, vo.y);
      tIceHi = edge * hiOn * (1.0 - far) * tIceW;
      tInk = max(tInk, edge * (1.0 - hiOn) * step(0.25, vo.z) * 0.85 * (1.0 - far) * tIceW);
      // vertical light streaks inside the crystal faces
      float sx = tSideUV.x / 7.0 + 0.25 * sin(tSideUV.y * 0.08 + vo.y * 6.0);
      float sfw = max(fwidth(sx), 1e-4);
      float sOn = step(0.62, tHash(vec2(floor(sx), floor(vo.z * 9.0))));
      float sd = abs(fract(sx) - 0.5);
      tIceHi = max(tIceHi, (1.0 - smoothstep(0.06 - sfw, 0.06 + sfw, sd)) * sOn * (1.0 - far) * tIceW * 0.8);
    }
  }
  vec3 tNf = normalize(tNw + tFacetN);
  // ice: electric blue, cyan on the faces turned up to the sky
  // (.y = the strata tone of non-canyon rock, lit / shadow)
  tIceS = vec3(smoothstep(0.5, 0.8, tNf.y), tStrata, 0.5 + 0.5 * tStrata);

  vec3 tLit = vec3(0.0);
  vec3 tShd = vec3(0.0);
  vec3 tHi = vec3(0.0);
  if (vBio.x > 0.001) tBiomeAlb(0, tGroomed, tRockW, tVegW, tIceW, tSlope, tStr, tRut, tBandL, tBandS, tIceL, tIceS, tLit, tShd, tHi, vBio.x);
  if (vBio.y > 0.001) tBiomeAlb(1, tGroomed, tRockW, tVegW, tIceW, tSlope, tStr, tRut, tBandL, tBandS, tIceL, tIceS, tLit, tShd, tHi, vBio.y);
  if (vBio.z > 0.001) tBiomeAlb(2, tGroomed, tRockW, tVegW, tIceW, tSlope, tStr, tRut, tBandL, tBandS, tIceL, tIceS, tLit, tShd, tHi, vBio.z);
  if (vBio.w > 0.001) tBiomeAlb(3, tGroomed, tRockW, tVegW, tIceW, tSlope, tStr, tRut, tBandL, tBandS, tIceL, tIceS, tLit, tShd, tHi, vBio.w);
  // ruts: cream lip on the lit side
  tLit = mix(tLit, tHi, tRutHi * 0.9);
  // ice bevel highlights
  tLit = mix(tLit, vec3(0.62, 1.0, 1.0), tIceHi);
  tHi = mix(tHi, vec3(0.8, 1.0, 1.0), tIceHi);
  tShd = mix(tShd, vec3(0.3, 0.42, 1.0), tIceHi * 0.7);
  // big soft tone patches (vertex-rate: no texture detail)
  float tTone = 0.975 + 0.05 * vTCol.a;
  tLit *= tTone;
  tShd *= tTone;
  // canyon pebbles: sparse, ink-outlined, a cream lit cap (off the lane centre)
  if (vBio.y > 0.001 && uTDot.z > 0.5 && tAU > 2.2) {
    vec2 pc = vSU.yx / vec2(2.3, 2.9);
    vec2 ip = floor(pc);
    vec2 fp = fract(pc);
    float ph = tHash(ip + 31.7);
    float pfw = max(tFwU / 2.3, tFwS / 2.9);
    if (ph > 0.8 && pfw < 0.06) {
      vec2 c = 0.3 + 0.4 * vec2(tHash(ip + 3.3), tHash(ip + 8.9));
      float r = 0.06 + 0.07 * tHash(ip + 5.5);
      vec2 d = (fp - c) * vec2(1.0, 0.75);
      float dl = length(d);
      float body = 1.0 - smoothstep(r - pfw, r + pfw, dl);
      float ink = body * smoothstep(r * 0.7 - pfw, r * 0.7 + pfw, dl);
      float cap = body * step(0.0, d.y + d.x * 0.3) * (1.0 - ink);
      float pw = body * vBio.y * tBare * (1.0 - smoothstep(0.03, 0.06, pfw));
      tLit = mix(tLit, mix(uTBands[2], tHi, cap), pw);
      tShd = mix(tShd, uTBands[7], pw);
      tHi = mix(tHi, mix(uTBands[2], tHi, cap), pw);
      tInk = max(tInk, ink * pw);
    }
  }
  // neon paint splats and tags on the track (gameplay lane colours)
  if (uTSplatN > 0 && tAU < 24.0) {
    vec4 spl = tSplats(vSU, max(tFwS * 0.55, tFwU) * 1.2);
    tLit = mix(tLit, spl.rgb, spl.a);
    tHi = mix(tHi, spl.rgb, spl.a);
    tShd = mix(tShd, spl.rgb * vec3(0.5, 0.42, 0.75), spl.a);
  }
  // in-shader ink (rock strata, ice facet edges, pebbles): near-black plum
  tInk *= uTDot.w;
  tLit = mix(tLit, vec3(0.012, 0.006, 0.02), tInk);
  tHi = mix(tHi, vec3(0.012, 0.006, 0.02), tInk);
  tShd = mix(tShd, vec3(0.008, 0.004, 0.016), tInk);
  float tVis = vTMat.z;
  float tAO = mix(vTMat.y, 1.0, tIceW * 0.6); // ice walls stay luminous in their creases
  float tHT = 1.0;
  float tLevel = 1.0;
  float tMidK = 1.0 - 0.4 * tIceW;
  vec2 tBandE = vec2(0.1, 0.17);
  diffuseColor.rgb = tLit;
`;

const FRAG_ABYSS = /* glsl */ `
  if (vTMat.w > 0.002) {
    // the void below the chasm deck / down the Rift: a sea of painted cumulus in layers going down
    // into depth: pink lit tops, violet bodies, deep indigo gaps, a dark ink rim on each layer's edge
    float depthK = smoothstep(0.35, 1.0, vTMat.w);
    vec2 wp = vTWorld.xz + vec2(uTTime * 0.6, uTTime * 0.4);
    float big = texture2D(uTNoise, wp / 520.0).r;
    float bil = 1.0 - texture2D(uTNoise, wp / 170.0 + 0.37).a;   // round billows (worley)
    float bil2 = 1.0 - texture2D(uTNoise, wp / 75.0 + 0.71).a;
    float v = big * 0.55 + bil * 0.45 + bil2 * 0.18 - depthK * 0.35;
    float vfw = max(fwidth(v), 1e-3);
    float l1 = smoothstep(0.42 - vfw, 0.42 + vfw, v);          // cloud body
    float l2 = smoothstep(0.62 - vfw, 0.62 + vfw, v);          // lit cap
    float rim = (1.0 - smoothstep(0.0, vfw * 1.6, abs(v - 0.42))) * 0.8 + (1.0 - smoothstep(0.0, vfw * 1.2, abs(v - 0.62))) * 0.35;
    vec3 ab = mix(uTAbyssCol, uTAbyssHi, l1);
    ab = mix(ab, uTAbyssTop, l2);
    // halftone in the gaps and on the shaded bodies
    float dts = tDots(mix(0.18, 0.42, 1.0 - l1) * (1.0 - l2));
    ab = mix(ab, ab * vec3(0.55, 0.45, 0.85), dts * 0.8);
    ab = mix(ab, vec3(0.06, 0.02, 0.16), rim * (1.0 - smoothstep(0.02, 0.08, vfw)));
    ab = mix(ab, uTAbyssCol * 0.8, depthK * 0.35);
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
    m.userData.noHalftone = true; // TOON_LIGHT draws its own dot screen (WS2's cell size)
    return m;
  }, params);
}

function lin(h) {
  return new THREE.Color(h);
}

/**
 * Graffiti cel palette: [lit, shadow] per slot, sRGB hex. Slots: ground, groomed, sweep (painted
 * mid-tone brush sweeps), rock, veg, ice, streak (light carve lines), slash (dark brush slashes,
 * canyon ruts), hi (highlight band: faces turned to the sun; shadow entry unused). Lit snow is a cool pure white, shadows are deep saturated colour (blue-violet on
 * snow, plum on dirt and rock, violet at sunset), never grey; the halftone dots in the shadow are
 * derived from the shadow colour (deeper, more saturated).
 */
export const TERRAIN_PALETTE = {
  alpine: {
    ground: ['#f2f3ff', '#6f6fe0'],
    groomed: ['#fafbff', '#7578e6'],
    sweep: ['#a3a0e8', '#5652cc'],
    rock: ['#7c84da', '#3a2f9a'],
    veg: ['#3f63c2', '#26216e'],
    ice: ['#5ab4ff', '#5a3fd0'],
    streak: ['#b8b8f0', '#5d5ccf'],
    slash: ['#2c2c9e', '#1c1670'],
    hi: ['#ffffff', '#ffffff'],
  },
  canyon: {
    ground: ['#f08a3c', '#8f3270'],
    groomed: ['#f39242', '#963a74'],
    sweep: ['#ffb45a', '#7a2a62'],
    rock: ['#d74f19', '#6e2258'], // (bands replace it)
    veg: ['#d99a3a', '#7a2f66'],
    ice: ['#5ad0e8', '#4a4ab8'],
    streak: ['#ffc988', '#b0508a'],
    slash: ['#8a2010', '#4c1450'],
    hi: ['#ffd9a0', '#ffd9a0'],
  },
  chasm: {
    ground: ['#f2f4ff', '#7466e8'],
    groomed: ['#eef6ff', '#6f74ea'],
    sweep: ['#a2aaee', '#5250cc'],
    rock: ['#4a6ae0', '#3a2aa8'],
    veg: ['#4a6ae0', '#2e2690'],
    ice: ['#2f7cff', '#5b36d0'],
    streak: ['#b2c0f4', '#5e58d8'],
    slash: ['#2a2aa8', '#1a1470'],
    hi: ['#ffffff', '#ffffff'],
  },
  sunset: {
    ground: ['#fbe8ee', '#8c4fd8'],
    groomed: ['#fff0f0', '#9656dc'],
    sweep: ['#d6a0dc', '#7038c0'],
    rock: ['#f39a4a', '#5a2a9e'],
    veg: ['#4a3f9a', '#2c1a66'],
    ice: ['#c0d8ff', '#7a5ae0'],
    streak: ['#e2aed6', '#7c46cc'],
    slash: ['#4a1e8e', '#2a0f5e'],
    hi: ['#fff6e8', '#fff6e8'],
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
const SLOTS = ['ground', 'groomed', 'sweep', 'rock', 'veg', 'ice', 'streak', 'slash', 'hi'];

/** Shared (by reference) uniform values; per-material uTSink. */
const SHARED = {
  uTNoise: null,
  uTTime: atmosphere.uTime,
  uTPal: { value: ORDER.flatMap((b) => SLOTS.flatMap((k) => TERRAIN_PALETTE[b][k].map(lin))) },
  uTBands: { value: CANYON_BANDS.flatMap((p) => p.map(lin)) },
  uTAbyssCol: { value: lin('#3a1f96') },
  uTAbyssHi: { value: lin('#9a4fe0') },
  uTAbyssTop: { value: lin('#ff8fd0') },
  uTAbyssLevel: { value: 0.9 },
  // aerial haze distance scale per biome (alpine, canyon, chasm, sunset)
  uTHazeB: { value: new THREE.Vector4(0.85, 0.4, 0.9, 0.85) },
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
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_MAIN)
      // per-biome aerial haze distance (canyon: far mesas stay saturated and crisp)
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvApWorldPos = cameraPosition + (vApWorldPos - cameraPosition) * dot(vBio, uTHazeB);');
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
