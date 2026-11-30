// APEX DROP next — post chain (owned by WS2).
//
//   scene      -> HalfFloat target (MSAA 4x on high), linear HDR
//   bloom      -> prefilter to 1/2 res (exposure, soft threshold, Karis-weighted 4 taps), dual
//                 filter downsample chain, tent upsample chain that sums each level back in
//   shafts     -> (high, only if a biome enables them; all 0 in the toy style) one quarter-res
//                 radial blur of the bright pass toward the sun's screen position
//   final      -> ONE pass: bloom + shafts, sun starburst + halo (one scene tap tests the disc),
//                 exposure, parametric Neutral tone map with a white point (or AgX for
//                 comparison), split-tone, saturation, contrast/pivot, lift/gamma/gain,
//                 vignette, light sharpen (off) or FXAA (medium/low), screen-space coloured rim
//                 and weight-varied ink outlines from the scene depth (high: 8 full-width + 4
//                 thin + 4 crease + 2 rim taps, medium: 4 + 4 + 1, low: 4 + 1), dither, out
//
// Draws: high 1 + 3 + 3 + 1 = 8 (<= 13; + 1 with shafts), medium 1 + 2 + 1 + 1 = 5, low 1.
// Full-res-equivalent pixels: high ~1.7, medium ~1.39, low 1.0 (budgets: 3.0 / 1.75 / 1.25).
// The ink adds no pass: the scene target's depth goes to a DepthTexture (resolved from MSAA on
// high) and the final pass reads it (9 / 5 nearest taps per pixel).

import * as THREE from 'three';

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const PREFILTER = /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 uTexel;     // source texel
uniform float uExposure;
uniform vec3 uThreshold; // threshold, knee, clamp
varying vec2 vUv;
float gL = 0.0; // running sum of unthresholded luma (alpha channel: local average for clarity)
vec3 pick(vec2 uv) {
  vec3 c = min(texture2D(tSrc, uv).rgb * uExposure, vec3(uThreshold.z));
  gL += min(dot(c, vec3(0.2126, 0.7152, 0.0722)), 2.0);
  float br = max(c.r, max(c.g, c.b));
  float k = uThreshold.y;
  float rq = clamp(br - uThreshold.x + k, 0.0, 2.0 * k);
  rq = rq * rq / (4.0 * k + 1e-4);
  float w = max(rq, br - uThreshold.x) / max(br, 1e-4);
  return c * w;
}
float kw(vec3 c) { return 1.0 / (1.0 + max(c.r, max(c.g, c.b))); }
void main() {
  vec3 a = pick(vUv + uTexel * vec2(-1.0, -1.0));
  vec3 b = pick(vUv + uTexel * vec2( 1.0, -1.0));
  vec3 c = pick(vUv + uTexel * vec2(-1.0,  1.0));
  vec3 d = pick(vUv + uTexel * vec2( 1.0,  1.0));
  float wa = kw(a), wb = kw(b), wc = kw(c), wd = kw(d);
  gl_FragColor = vec4((a * wa + b * wb + c * wc + d * wd) / (wa + wb + wc + wd), gL * 0.25);
}`;

const DOWN = /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 uTexel; // source texel
varying vec2 vUv;
void main() {
  vec4 s = texture2D(tSrc, vUv) * 4.0;
  s += texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0));
  s += texture2D(tSrc, vUv + uTexel * vec2( 1.0, -1.0));
  s += texture2D(tSrc, vUv + uTexel * vec2(-1.0,  1.0));
  s += texture2D(tSrc, vUv + uTexel * vec2( 1.0,  1.0));
  gl_FragColor = s * 0.125;
}`;

const UP = /* glsl */ `
uniform sampler2D tLow;   // smaller level (being upsampled)
uniform sampler2D tHigh;  // this level's downsample, summed back in
uniform vec2 uTexel;      // low texel
uniform float uMix;
varying vec2 vUv;
void main() {
  vec2 t = uTexel;
  vec4 s = texture2D(tLow, vUv + vec2(-2.0 * t.x, 0.0));
  s += texture2D(tLow, vUv + vec2( 2.0 * t.x, 0.0));
  s += texture2D(tLow, vUv + vec2(0.0, -2.0 * t.y));
  s += texture2D(tLow, vUv + vec2(0.0,  2.0 * t.y));
  s += texture2D(tLow, vUv + vec2(-t.x, -t.y)) * 2.0;
  s += texture2D(tLow, vUv + vec2( t.x, -t.y)) * 2.0;
  s += texture2D(tLow, vUv + vec2(-t.x,  t.y)) * 2.0;
  s += texture2D(tLow, vUv + vec2( t.x,  t.y)) * 2.0;
  // rgb: bloom, the coarser levels scaled by uMix (< 1 keeps the glow tight: emissives get a
  // strong core, the sun no wide milky halo); a: plain sum of the levels' average luma
  vec4 h = texture2D(tHigh, vUv);
  s /= 12.0;
  gl_FragColor = vec4(s.rgb * uMix + h.rgb, s.a + h.a);
}`;

const SHAFTS = /* glsl */ `
uniform sampler2D tSrc;   // half-res bright pass
uniform vec2 uSun;        // sun position in uv
uniform float uAspect;
varying vec2 vUv;
#define N 28
void main() {
  vec2 d = (uSun - vUv);
  float len = length(d * vec2(uAspect, 1.0));
  vec2 stepUv = d * (0.92 / float(N));
  vec2 uv = vUv;
  float decay = 1.0;
  vec3 acc = vec3(0.0);
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  uv += stepUv * j;
  for (int i = 0; i < N; i++) {
    vec3 c = texture2D(tSrc, uv).rgb;
    acc += min(c, vec3(4.0)) * decay;
    decay *= 0.955;
    uv += stepUv;
  }
  acc /= float(N);
  float fall = 1.0 / (1.0 + len * len * 6.0);
  gl_FragColor = vec4(acc * fall, 1.0);
}`;

const FINAL = /* glsl */ `
uniform sampler2D tScene;
uniform sampler2D tBloom;
uniform sampler2D tShafts;
uniform vec2 uTexel;
uniform float uExposure;
uniform float uBloom;
uniform vec3 uShaft;
uniform vec3 uTone;      // shoulder start, highlight desaturation, 1 / curve(white point)
uniform float uWhite;    // white point
uniform vec3 uLift;
uniform vec3 uGammaInv;
uniform vec3 uGain;
uniform float uSat;
uniform vec2 uContrast;
uniform vec3 uShadowTint;
uniform vec3 uHighTint;
uniform float uBalance;
uniform vec2 uVig;       // amount, aspect
uniform vec3 uVigColor;
uniform float uSharpen;
uniform vec4 uSun;       // sun uv (xy), starburst strength (z), aspect (w)
uniform vec3 uSunColor;
uniform float uSunHalo;  // soft halo around the visible sun
uniform vec2 uClarity;   // strength, 1 / number of summed levels
varying vec2 vUv;

#ifdef INK
// Ink outlines from the scene depth (no extra pass, no normal buffer). 1/z is affine in screen
// space on any plane, so its second difference is ~0 on flat and gently curved surfaces and
// large where the surface steps back (silhouettes) or folds away from the camera (convex
// creases: the normal reconstructed from depth changes). One-sided (only where the centre is
// NEARER than its neighbours' average), so the line sits on the front object and is as wide as
// the tap radius. Weight varies: silhouettes use a wide radius that tapers with view distance
// (near objects get the heavy line), creases (high tier) a 1-texel radius (thin line).
uniform sampler2D tDepth;
uniform vec4 uInk;       // strength, silhouette radius near (texels), fade start, fade end (view metres)
uniform vec4 uInkW;      // far radius factor, taper start, taper end (view metres), crease strength
uniform vec2 uInkThr;    // silhouette threshold low, high (relative second difference of 1/z)
uniform vec3 uInkThr2;   // full-width line threshold low, high; thin line radius factor
uniform vec2 uCreaseThr; // crease threshold low, high (1-texel second difference)
uniform vec2 uNearFar;   // camera near, far
uniform vec3 uInkCol;    // display-space ink colour
// Screen-space rim: a hard coloured band just inside silhouettes on the side facing away from
// the sun (and on top), one or two depth taps. Full strength on rim-class materials (scene alpha
// 0: riders, course, props), weak on terrain.
uniform vec4 uRim;       // radius (texels), strength, fade start, fade end (view metres)
uniform vec4 uRimDir;    // xy: screen direction away from the sun, z: terrain factor, w: top-rim weight
uniform vec3 uRimCol;    // display-space rim colour
float invZ(vec2 uv) {
  float d = texture2D(tDepth, uv).x;
  return (uNearFar.y - d * (uNearFar.y - uNearFar.x)) / (uNearFar.x * uNearFar.y);
}
// second difference of 1/z at radius o (cross; + diagonals on high)
float inkE(vec2 uv, float w0, vec2 o) {
  float wl = invZ(uv - vec2(o.x, 0.0));
  float wr = invZ(uv + vec2(o.x, 0.0));
  float wd = invZ(uv - vec2(0.0, o.y));
  float wu = invZ(uv + vec2(0.0, o.y));
  return max(2.0 * w0 - wl - wr, 2.0 * w0 - wd - wu);
}
// cls: 1 = rim class (riders, course, props), 0 = terrain
float inkMask(vec2 uv, float cls, out float z0) {
  float w0 = invZ(uv);
  z0 = 1.0 / w0;
  if (z0 > uInk.w) return 0.0;
  float rad = uInk.y * mix(1.0, uInkW.x, smoothstep(uInkW.y, uInkW.z, z0));
  vec2 o = uTexel * rad;
  float e = inkE(uv, w0, o);
#ifdef INK_DIAG
  vec2 q = o * 0.7071;
  float wa = invZ(uv + q);
  float wb = invZ(uv - q);
  float wc = invZ(uv + vec2(q.x, -q.y));
  float wdg = invZ(uv + vec2(-q.x, q.y));
  e = max(e, max(2.0 * w0 - wa - wb, 2.0 * w0 - wc - wdg));
#endif
#ifdef INK_INNER
  // weight varies with silhouette strength: the full-width line only where the surface behind
  // is much farther (outer silhouettes against the far ground / sky), a line about half as wide
  // on every other depth step (an arm over the torso, a feature's foot on the snow)
  float k = smoothstep(uInkThr2.x, uInkThr2.y, e / w0);
  vec2 oi = uTexel * max(1.0, rad * uInkThr2.z);
  k = max(k, smoothstep(uInkThr.x, uInkThr.y, inkE(uv, w0, oi) / w0));
#else
  float k = smoothstep(uInkThr.x, uInkThr.y, e / w0);
#endif
#ifdef INK_CREASE
  {
    vec2 t = uTexel;
    float ce = inkE(uv, w0, t);
    // creases only near the camera and never on the terrain (no scratches across open snow)
    float cf = (1.0 - smoothstep(uInk.z * 0.35, uInk.z * 0.8, z0)) * cls;
    k = max(k, smoothstep(uCreaseThr.x, uCreaseThr.y, ce / w0) * uInkW.w * cf);
  }
#endif
  return k * uInk.x * (1.0 - smoothstep(uInk.z, uInk.w, z0));
}
float rimTap(vec2 uv, vec2 dir, float z0) {
  float rad = uRim.x * mix(1.0, uInkW.x, smoothstep(uInkW.y, uInkW.z, z0));
  float zs = 1.0 / invZ(uv + dir * uTexel * rad);
  return smoothstep(0.1, 0.2, (zs - z0) / z0) * step(0.5, zs - z0);
}
float rimMask(vec2 uv, float z0, float cls) {
  if (z0 > uRim.w) return 0.0;
  float j = rimTap(uv, uRimDir.xy, z0);
#ifdef RIM_TOP
  j = max(j, rimTap(uv, vec2(0.0, 1.0), z0) * uRimDir.w);
#endif
  return j * mix(uRimDir.z, 1.0, cls) * uRim.y * (1.0 - smoothstep(uRim.z, uRim.w, z0));
}
#endif

float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

#ifdef FXAA
float lumaT(vec3 c) { float l = luma(c); return sqrt(l / (1.0 + l)); }
vec3 fxaa(vec2 uv, vec3 rgbM) {
  vec2 t = uTexel;
  float lNW = lumaT(texture2D(tScene, uv + vec2(-t.x, -t.y)).rgb);
  float lNE = lumaT(texture2D(tScene, uv + vec2( t.x, -t.y)).rgb);
  float lSW = lumaT(texture2D(tScene, uv + vec2(-t.x,  t.y)).rgb);
  float lSE = lumaT(texture2D(tScene, uv + vec2( t.x,  t.y)).rgb);
  float lM = lumaT(rgbM);
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
  float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  if (lMax - lMin < max(0.0312, lMax * 0.125)) return rgbM;
  vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), ((lNW + lSW) - (lNE + lSE)));
  float reduce = max((lNW + lNE + lSW + lSE) * 0.03125, 1.0 / 128.0);
  float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + reduce);
  dir = clamp(dir * rcp, -8.0, 8.0) * t;
  vec3 a = 0.5 * (texture2D(tScene, uv + dir * (1.0 / 3.0 - 0.5)).rgb + texture2D(tScene, uv + dir * (2.0 / 3.0 - 0.5)).rgb);
  vec3 b = a * 0.5 + 0.25 * (texture2D(tScene, uv - dir * 0.5).rgb + texture2D(tScene, uv + dir * 0.5).rgb);
  float lB = lumaT(b);
  return (lB < lMin || lB > lMax) ? a : b;
}
#endif

// Khronos PBR Neutral with tunable shoulder start, highlight desaturation and white point: hue-preserving,
// so saturated paint and emissives keep their colour instead of washing toward white.
vec3 neutralTone(vec3 color) {
  float x = min(color.r, min(color.g, color.b));
  float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  color -= offset;
  float peak = max(color.r, max(color.g, color.b));
  float start = uTone.x;
  if (peak < start) return color * uTone.z;
  float d = 1.0 - start;
  float newPeak = 1.0 - d * d / (peak + d - start);
  color *= newPeak / peak;
  // highlight desaturation stops growing at the white point (1 / uTone.z ~ curve(white)), so
  // emissives pushed past it keep their hue instead of washing to pastel
  float g = 1.0 - 1.0 / (uTone.y * max(min(peak, uWhite) - newPeak, 0.0) + 1.0);
  // ... but light sources far past it (the sun disc) still burn to white
  g = max(g, smoothstep(uWhite * 3.0, uWhite * 16.0, peak));
  // normalised so the white point maps to 1: display white is reachable at a finite radiance,
  // so the display-referred sky stays below it and below the bloom threshold
  return mix(color, vec3(newPeak), g) * uTone.z;
}

#ifdef TONE_AGX
vec3 agxContrast(vec3 x) {
  vec3 x2 = x * x; vec3 x4 = x2 * x2;
  return + 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}
vec3 agxTone(vec3 color) {
  const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(vec3(0.6274, 0.0691, 0.0164), vec3(0.3293, 0.9195, 0.0880), vec3(0.0433, 0.0113, 0.8956));
  const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(vec3(1.6605, -0.1246, -0.0182), vec3(-0.5876, 1.1329, -0.1006), vec3(-0.0728, -0.0083, 1.1187));
  const mat3 AgXInsetMatrix = mat3(vec3(0.856627153315983, 0.137318972929847, 0.11189821299995), vec3(0.0951212405381588, 0.761241990602591, 0.0767994186031903), vec3(0.0482516061458583, 0.101439036467562, 0.811302368396859));
  const mat3 AgXOutsetMatrix = mat3(vec3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826), vec3(-0.11060664309660323, 1.157823702216272, -0.11060664309660294), vec3(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405));
  const float AgxMinEv = -12.47393; const float AgxMaxEv = 4.026069;
  color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
  color = AgXInsetMatrix * color;
  color = max(color, 1e-10);
  color = log2(color);
  color = (color - AgxMinEv) / (AgxMaxEv - AgxMinEv);
  color = clamp(color, 0.0, 1.0);
  color = agxContrast(color);
  color = AgXOutsetMatrix * color;
  color = pow(max(vec3(0.0), color), vec3(2.2));
  color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
  return clamp(color, 0.0, 1.0);
}
#endif

void main() {
  vec2 uv = vUv;
  vec4 c0 = texture2D(tScene, uv);
  vec3 c = c0.rgb;
#ifdef FXAA
  c = fxaa(uv, c);
#endif
#ifdef SHARPEN
  {
    vec3 n = texture2D(tScene, uv + vec2(0.0, uTexel.y)).rgb + texture2D(tScene, uv - vec2(0.0, uTexel.y)).rgb
           + texture2D(tScene, uv + vec2(uTexel.x, 0.0)).rgb + texture2D(tScene, uv - vec2(uTexel.x, 0.0)).rgb;
    float lc = luma(c), la = luma(n) * 0.25;
    c *= 1.0 + uSharpen * clamp((lc - la) / (lc + la + 1e-3), -0.2, 0.2);
  }
#endif
  c *= uExposure;
#ifdef BLOOM
  vec4 bl = texture2D(tBloom, uv);
  {
    // clarity: local contrast against the bloom chain's multi-scale average luma, so gentle
    // form shading (sun vs shade sides, dips) reads stronger without crushing the range
    float lc = luma(c) + 0.02;
    float la = bl.a * uClarity.y + 0.02;
    c *= clamp(pow(lc / la, uClarity.x), 0.72, 1.3);
  }
  c += bl.rgb * uBloom;
#endif
#ifdef SHAFTS
  c += texture2D(tShafts, uv).rgb * uShaft;
#endif
#ifdef BLOOM
  if (uSun.z + uSunHalo > 0.0) {
    // starburst: thin streaks around the sun, scaled by whether the sun disc is actually
    // visible (so it fades when the sun goes behind a ridge or the ring)
    vec2 d = (uv - uSun.xy) * vec2(uSun.w, 1.0);
    float r = length(d);
    float a = atan(d.y, d.x);
    // one tap of the scene at the sun centre: the disc is ~50+ radiance, anything in front of
    // it (ridge, ring, rider) is far below, so this is a cheap exact occlusion test
    float seen = smoothstep(4.0, 16.0, luma(texture2D(tScene, uSun.xy).rgb));
    float rays = pow(abs(cos(a * 3.0)), 60.0) + 0.6 * pow(abs(cos(a * 3.0 + 0.5236)), 90.0) + 0.35 * pow(abs(cos(a * 8.0 + 0.3)), 30.0);
    float fall = exp(-r * 14.0) * 0.8 + exp(-r * 6.0) * 0.12;
    // plus a soft warm halo hugging the disc (the sky itself stays below the bloom threshold)
    float halo = uSunHalo * (exp(-r * 38.0) + 0.12 * exp(-r * 9.0));
    c += uSunColor * ((rays * fall * uSun.z + halo) * seen);
  }
#endif
  // vignette in HDR (bright things such as the sun stay bright), tinted
  {
    vec2 q = (uv - 0.5) * vec2(uVig.y, 1.0);
    float v = smoothstep(0.35, 1.05, length(q) * 1.1);
    c *= mix(vec3(1.0), uVigColor, v * uVig.x);
  }
#ifdef TONE_AGX
  c = agxTone(c);
#else
  c = clamp(neutralTone(max(c, 0.0)), 0.0, 1.0);
#endif
  // split tone: multiply by a tint that runs from shadow to highlight colour (luma-normalised)
  float l = luma(c);
  float hw = smoothstep(0.0, 1.0, clamp(l / max(uBalance * 2.0, 1e-3), 0.0, 1.0));
  c *= mix(uShadowTint, uHighTint, hw);
  l = luma(c);
  c = max(mix(vec3(l), c, uSat), c * 0.25); // saturation never pushes a channel to zero
  // to gamma space for contrast and lift/gamma/gain
  vec3 p = pow(c, vec3(1.0 / 2.2));
  // contrast as a two-sided power curve through the pivot: slope uContrast.x at the pivot, but
  // 0 and 1 stay put, so darks roll off instead of clipping to black (no crushed shadows)
  {
    float pv = uContrast.y;
    vec3 lo = pv * pow(clamp(p / pv, 0.0, 1.0), vec3(uContrast.x));
    vec3 hi = 1.0 - (1.0 - pv) * pow(clamp((1.0 - p) / (1.0 - pv), 0.0, 1.0), vec3(uContrast.x));
    p = mix(lo, hi, step(pv, p));
  }
  p = p * uGain + uLift * (1.0 - p);
  p = pow(max(p, 0.0), uGammaInv);
#ifdef INK
  {
    float z0;
    float cls = 1.0 - clamp(c0.a, 0.0, 1.0);
    float ink = inkMask(uv, cls, z0);
    p = mix(p, uRimCol, rimMask(uv, z0, cls));
    p = mix(p, uInkCol, ink);
  }
#endif
  // dither against banding in sky gradients
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  p += (ign - 0.5) / 255.0;
  gl_FragColor = vec4(clamp(p, 0.0, 1.0), 1.0);
}`;

function makePass(frag, uniforms, defines = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: frag,
    uniforms,
    defines,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
}

function rt(w, h, opts = {}) {
  return new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    generateMipmaps: false,
    ...opts,
  });
}

export class PostChain {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.size = new THREE.Vector2(1, 1);
    this.cfg = null;
    this.samples = 0;
    this.levels = 0;
    this.toHalf = false;
    this.shaftsOn = false;
    this.sceneRT = null;
    this.down = [];
    this.up = [];
    this.shaftRT = null;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad = new THREE.Mesh(geo, null);
    this.quad.frustumCulled = false;
    this.quad.userData.budget = 'post';
    this.quadScene = new THREE.Scene();
    this.quadScene.add(this.quad);
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.uPre = { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uExposure: { value: 1 }, uThreshold: { value: new THREE.Vector3(1.2, 0.5, 40) } };
    this.preMat = makePass(PREFILTER, this.uPre);
    this.uDown = { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } };
    this.downMat = makePass(DOWN, this.uDown);
    this.uUp = { tLow: { value: null }, tHigh: { value: null }, uTexel: { value: new THREE.Vector2() }, uMix: { value: 1 } };
    this.upMat = makePass(UP, this.uUp);
    this.uShafts = { tSrc: { value: null }, uSun: { value: new THREE.Vector2(0.5, 0.5) }, uAspect: { value: 1 } };
    this.shaftMat = makePass(SHAFTS, this.uShafts);

    this.u = {
      tScene: { value: null },
      tBloom: { value: null },
      tShafts: { value: null },
      uTexel: { value: new THREE.Vector2() },
      uExposure: { value: 1 },
      uBloom: { value: 0.5 },
      uShaft: { value: new THREE.Vector3() },
      uTone: { value: new THREE.Vector3(0.76, 0.15, 1) },
      uWhite: { value: 2.5 },
      uLift: { value: new THREE.Vector3() },
      uGammaInv: { value: new THREE.Vector3(1, 1, 1) },
      uGain: { value: new THREE.Vector3(1, 1, 1) },
      uSat: { value: 1 },
      uContrast: { value: new THREE.Vector2(1, 0.45) },
      uShadowTint: { value: new THREE.Vector3(1, 1, 1) },
      uHighTint: { value: new THREE.Vector3(1, 1, 1) },
      uBalance: { value: 0.35 },
      uVig: { value: new THREE.Vector2(0.25, 1.78) },
      uVigColor: { value: new THREE.Vector3(0.1, 0.1, 0.2) },
      uSharpen: { value: 0.3 },
      uSun: { value: new THREE.Vector4(0.5, 0.5, 0, 1) },
      uSunColor: { value: new THREE.Vector3(1, 1, 1) },
      uSunHalo: { value: 0 },
      uClarity: { value: new THREE.Vector2(0, 1) },
      tDepth: { value: null },
      uInk: { value: new THREE.Vector4(0.85, 1, 80, 300) },
      uInkW: { value: new THREE.Vector4(0.4, 20, 140, 0.8) },
      uInkThr: { value: new THREE.Vector2(0.05, 0.14) },
      uInkThr2: { value: new THREE.Vector3(0.2, 0.36, 0.5) },
      uCreaseThr: { value: new THREE.Vector2(0.012, 0.03) },
      uRim: { value: new THREE.Vector4(5, 0.85, 50, 110) },
      uRimDir: { value: new THREE.Vector4(-1, 0, 0.2, 0.6) },
      uRimCol: { value: new THREE.Vector3(1, 0.3, 0.8) },
      uNearFar: { value: new THREE.Vector2(0.3, 6000) },
      uInkCol: { value: new THREE.Vector3() },
    };
    this.inkWidth = 5.8; // near silhouette line width in pixels at a 1080-pixel-high buffer (outer silhouettes; other depth steps get uInkThr2.z of it)
    this.rimWidth = 3.0; // rim band width inside the ink, pixels at 1080
    // ink #07080c in display space (the final pass works in gamma 2.2 after the grade)
    this.u.uInkCol.value.set(0x07 / 255, 0x08 / 255, 0x0c / 255);
    this.finalMat = makePass(FINAL, this.u);
    this.toneOverride = null;
    this.inkOn = false;
    this.scatter = 0.7;
    this.bloomStrength = 0.5;
  }

  /** cfg: { msaa, bloomLevels, bloomToHalf, fxaa, sharpen, shafts, ink (0 off, 1 cross, 2 + weight
   *  split: full width on strong silhouettes, thin elsewhere, 3 + diagonals, creases, top rim) } */
  configure(cfg) {
    this.cfg = cfg;
    const d = this.finalMat.defines;
    for (const k of Object.keys(d)) delete d[k];
    if (cfg.ink > 0) d.INK = '';
    if (cfg.ink > 1) d.INK_INNER = '';
    if (cfg.ink > 2) d.INK_DIAG = '';
    if (cfg.ink > 2) d.INK_CREASE = '';
    if (cfg.ink > 2) d.RIM_TOP = '';
    if (cfg.fxaa) d.FXAA = '';
    if (cfg.sharpen > 0 && !cfg.fxaa) d.SHARPEN = '';
    if (cfg.bloomLevels > 0) d.BLOOM = '';
    if (cfg.shafts) d.SHAFTS = '';
    if (this.toneOverride === 'agx') d.TONE_AGX = '';
    this.u.uSharpen.value = cfg.sharpen;
    this.finalMat.needsUpdate = true;
    const ink = cfg.ink > 0;
    const changed = cfg.msaa !== this.samples || cfg.bloomLevels !== this.levels || cfg.bloomToHalf !== this.toHalf || !!cfg.shafts !== this.shaftsOn || ink !== this.inkOn;
    this.inkOn = ink;
    this.samples = cfg.msaa;
    this.levels = cfg.bloomLevels;
    this.toHalf = cfg.bloomToHalf;
    this.shaftsOn = !!cfg.shafts;
    if (changed || !this.sceneRT) this._alloc();
  }

  _dispose() {
    if (this.sceneRT) {
      if (this.sceneRT.depthTexture) this.sceneRT.depthTexture.dispose();
      this.sceneRT.dispose();
    }
    for (const t of this.down) t.dispose();
    for (const t of this.up) if (t) t.dispose();
    if (this.shaftRT) this.shaftRT.dispose();
    this.down = [];
    this.up = [];
    this.shaftRT = null;
  }

  _alloc() {
    this._dispose();
    const w = this.size.x;
    const h = this.size.y;
    let depthTexture = null;
    if (this.inkOn) {
      // the ink outlines read the scene depth (resolved from the MSAA buffer on high)
      depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
      depthTexture.minFilter = THREE.NearestFilter;
      depthTexture.magFilter = THREE.NearestFilter;
    }
    this.sceneRT = rt(w, h, { depthBuffer: true, samples: this.samples, depthTexture });
    this.sceneRT.texture.name = 'post:scene';
    this.u.tDepth.value = depthTexture;
    for (let i = 0; i < this.levels; i++) {
      const s = 2 << i;
      this.down.push(rt(Math.ceil(w / s), Math.ceil(h / s)));
    }
    // up[i] has the size of down[i]; up chain runs from the second-smallest level to level 0
    // (high) or level 1 (medium).
    const lowest = this.toHalf ? 0 : 1;
    for (let i = 0; i < this.levels - 1; i++) {
      this.up.push(i >= lowest ? rt(Math.ceil(w / (2 << i)), Math.ceil(h / (2 << i))) : null);
    }
    if (this.shaftsOn) this.shaftRT = rt(Math.ceil(w / 4), Math.ceil(h / 4), { type: THREE.UnsignedByteType });
  }

  setSize(w, h) {
    w = Math.max(1, Math.floor(w));
    h = Math.max(1, Math.floor(h));
    if (w === this.size.x && h === this.size.y && this.sceneRT) return;
    this.size.set(w, h);
    if (this.cfg) this._alloc();
  }

  /** Ink strength and distance fade (view metres); widths stay constant on screen when the
   *  resolution scale changes (radii in texels follow the buffer height). ink: { strength,
   *  near, far, farWidth, taperStart, taperEnd, crease }, rim: { strength, near, far, terrain,
   *  top, dir: Vector2 (screen, away from the sun) }. */
  setInk(ink, rim, camera) {
    const u = this.u;
    const k = this.size.y / 1080;
    // single-width ink (low tier): a thinner line, between the thin and the full width
    const r = this.inkWidth * k * (this.cfg && this.cfg.ink === 1 ? 0.62 : 1);
    // below one texel a tap would land on the same texel: keep one texel, lighten the line
    u.uInk.value.set(ink.strength * Math.min(1, r), Math.max(1, r), ink.near, ink.far);
    u.uInkW.value.set(ink.farWidth, ink.taperStart, ink.taperEnd, ink.crease);
    u.uNearFar.value.set(camera.near, camera.far);
    u.uRim.value.set(Math.max(1.5, (this.inkWidth + this.rimWidth) * k), rim.strength, rim.near, rim.far);
    u.uRimDir.value.set(rim.dir.x, rim.dir.y, rim.terrain, rim.top);
  }

  _pass(mat, target) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.quadCam);
  }

  /** s: { sunUv: Vector2|null, sunVisible, shaftStrength } — uniforms already set by the owner. */
  render(sunUv, shaftStrength) {
    const r = this.renderer;
    r.setRenderTarget(this.sceneRT);
    r.render(this.scene, this.camera);
    const src = this.sceneRT.texture;
    const w = this.size.x;
    const h = this.size.y;
    const u = this.u;
    if (this.levels > 0) {
      this.uPre.tSrc.value = src;
      this.uPre.uTexel.value.set(1 / w, 1 / h);
      this.uPre.uExposure.value = u.uExposure.value;
      this._pass(this.preMat, this.down[0]);
      for (let i = 1; i < this.levels; i++) {
        const s = this.down[i - 1];
        this.uDown.tSrc.value = s.texture;
        this.uDown.uTexel.value.set(1 / s.width, 1 / s.height);
        this._pass(this.downMat, this.down[i]);
      }
      let low = this.down[this.levels - 1];
      const lowest = this.toHalf ? 0 : 1;
      for (let i = this.levels - 2; i >= lowest; i--) {
        this.uUp.tLow.value = low.texture;
        this.uUp.tHigh.value = this.down[i].texture;
        this.uUp.uTexel.value.set(0.5 / low.width, 0.5 / low.height);
        this.uUp.uMix.value = this.scatter;
        this._pass(this.upMat, this.up[i]);
        low = this.up[i];
      }
      u.tBloom.value = low.texture;
      const n = Math.max(1, this.levels - lowest);
      u.uClarity.value.y = 1 / n;
      let wsum = 0;
      for (let k = 0, w = 1; k < n; k++, w *= this.scatter) wsum += w;
      u.uBloom.value = this.bloomStrength / wsum;
      if (this.shaftsOn && shaftStrength > 0.001 && sunUv) {
        this.uShafts.tSrc.value = this.down[0].texture;
        this.uShafts.uSun.value.copy(sunUv);
        this.uShafts.uAspect.value = w / h;
        this._pass(this.shaftMat, this.shaftRT);
        u.tShafts.value = this.shaftRT.texture;
      } else {
        u.uShaft.value.set(0, 0, 0);
        u.tShafts.value = this.shaftRT ? this.shaftRT.texture : null;
      }
    }
    u.tScene.value = src;
    u.uTexel.value.set(1 / w, 1 / h);
    u.uVig.value.y = w / h;
    this._pass(this.finalMat, null);
  }
}
