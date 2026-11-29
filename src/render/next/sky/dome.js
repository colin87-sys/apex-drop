// APEX DROP next — the sky-dome shader (owned by WS1).
//
// One draw per frame: a camera-centred sphere at the far plane. Paints, in linear HDR:
//   gradient (shared apexSkyBase), high cirrus / broken altocumulus (rim-lit toward the sun), a
//   cumulus bank on the horizon, the baked far ranges (sky/pano.js) with live aerial perspective,
//   a cloud sea / valley haze below the horizon (heightfield slab traced in 4-7 taps, world
//   anchored so it parallaxes; billow crowns lit warm, flanks shaded cool, gaps show the abyss),
//   and the sun disc + warm halo measured on the image plane (round at any FOV). The starburst is
//   WS2's (post). Clouds are lit by the sun direction and under-lit by a low sun.
// Defines: SKY_ENV (environment-map capture: no disc), SKY_LQ (medium/low tier: fewer taps).

import * as THREE from 'three';
import { atmosphere } from '../core/atmosphere.js';
import { AERIAL_SKY_PARS } from './aerial.js';
import { NOISE_GLSL, getSkyNoise } from './noise.js';
import { PANO_GLSL, makePanoUniforms } from './pano.js';

/** Sky-specific uniforms (not shared with other materials). One object shared by all domes. */
export function makeSkyUniforms() {
  return {
    uNoise: { value: getSkyNoise() },
    uTime: atmosphere.uTime,
    uCirrus: { value: new THREE.Vector4(0.62, 0.35, 1, 5) }, // cover, opacity, scale, stretch
    uCirrusDir: { value: new THREE.Vector2(1, 0) },
    uCumulus: { value: new THREE.Vector4(0.62, 0.9, 0.09, 1) }, // cover, opacity, top, scale
    uCloudLit: { value: new THREE.Color() },
    uCloudShade: { value: new THREE.Color() },
    uCloudUnder: { value: new THREE.Color() },
    uCloudFx: { value: new THREE.Vector2(0, 0.6) }, // underLight, silver
    uSea: { value: new THREE.Vector4(0, 160, 0.45, 1) }, // amount, depth, cover, scale
    uSeaLit: { value: new THREE.Color() },
    uSeaShade: { value: new THREE.Color() },
    uSeaGap: { value: new THREE.Color() },
    uSeaShape: { value: new THREE.Vector4(90, 0.5, 0.00012, 0) }, // slab thickness m, relief contrast, haze per m
    uSun: { value: new THREE.Vector4(60, 0.0096, 2.2, 0) }, // disc radiance, radius (rad), halo, unused
    uSunGlowCol: { value: new THREE.Color(1, 0.8, 0.5) },
    ...makePanoUniforms(),
    uEnvBelow: { value: new THREE.Color() }, // env capture: lower hemisphere (ground bounce)
  };
}

const VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}
`;

const FRAG = /* glsl */ `
${AERIAL_SKY_PARS}
uniform sampler2D uNoise;
uniform float uTime;
uniform vec4 uCirrus;
uniform vec2 uCirrusDir;
uniform vec4 uCumulus;
uniform vec3 uCloudLit;
uniform vec3 uCloudShade;
uniform vec3 uCloudUnder;
uniform vec2 uCloudFx;
uniform vec4 uSea;
uniform vec4 uSeaShape;
uniform vec3 uSeaLit;
uniform vec3 uSeaShade;
uniform vec3 uSeaGap;
uniform vec4 uSun;
uniform vec3 uSunGlowCol;
uniform vec3 uEnvBelow;
varying vec3 vDir;
${NOISE_GLSL}
${PANO_GLSL}

const float TAU_K = 2.546479; // 16 / (2 pi): azimuth -> uv, tiles seamlessly around the sky

// Cloud-sea billows: rounded cumulus crowns (0 gap .. 1 crown); two scales of heaps on high.
float seaBillow(vec2 p) {
  #ifdef SKY_LQ
  float n = skyFbm(p);
  #else
  float n = skyFbm(p) * 0.72 + skyFbm(p * 3.1 + vec2(0.37, 0.71)) * 0.28;
  #endif
  // domes everywhere (no plateau): convex heaps whose height keeps following the noise
  return sqrt(max(n - uSea.z, 0.0) / max(0.8 - uSea.z, 0.05));
}

void main() {
  vec3 d = normalize(vDir);
  vec3 col = apexSkyBase(d);
  float mu = dot(d, uSunDir);
  float muc = max(mu, 0.0);
  vec3 hzDir = normalize(vec3(d.x, 0.0, d.z) + vec3(1e-4, 0.0, 0.0));
  vec3 hz = apexSkyBase(hzDir);
  float occl = 0.0;

  // Azimuthal closeness to the sun (0 opposite .. 1 under the sun) for under-lighting.
  vec2 sxz = normalize(uSunDir.xz + vec2(1e-4, 0.0));
  float sunAz = dot(hzDir.xz, sxz) * 0.5 + 0.5;
  float sunAz2 = sunAz * sunAz;
  float lowSun = 1.0 - smoothstep(0.05, 0.45, uSunDir.y);
  vec3 sunTint = mix(vec3(1.0), uSunColor, 0.5);

  // ---- high cirrus / broken altocumulus: plane projection, rim-lit toward the sun ----
  if (uCirrus.y > 0.001 && d.y > 0.0) {
    vec2 pp = d.xz / (d.y + 0.1);
    vec2 w = uCirrusDir;
    vec2 q = vec2(dot(pp, w) / uCirrus.w, dot(pp, vec2(-w.y, w.x))) * (0.9 * uCirrus.z);
    q += vec2(uTime * 0.0015, 0.0);
    // low-frequency coverage variation so no two clumps match
    float big = texture2D(uNoise, q * 0.11 + vec2(0.21, 0.63)).r;
    float n = skyFbm(q + (big - 0.5) * 0.3);
    #ifdef SKY_LQ
    float f = n + (big - 0.5) * 0.35;
    float fs = skyFbmLo(q + vec2(0.035, 0.0) * mat2(w.x, -w.y, w.y, w.x)) + (big - 0.5) * 0.35;
    #else
    float f = n * 0.7 + skyFbm(q * vec2(2.3, 3.1) + n * 0.5) * 0.3 + (big - 0.5) * 0.35;
    vec2 sq = normalize(vec2(dot(uSunDir.xz, w), dot(uSunDir.xz, vec2(-w.y, w.x))) + vec2(1e-4, 0.0));
    float fs = skyFbm(q + sq * 0.035 + (big - 0.5) * 0.3) * 0.7 + skyFbm((q + sq * 0.035) * vec2(2.3, 3.1) + n * 0.5) * 0.3 + (big - 0.5) * 0.35;
    #endif
    float c = smoothstep(uCirrus.x, uCirrus.x + 0.12, f);
    c *= smoothstep(0.0, 0.06, d.y);
    float thick = smoothstep(uCirrus.x + 0.04, uCirrus.x + 0.24, f);
    // rim: density falls toward the sun -> sun-facing edge, lit hot
    float rim = clamp((f - fs) * 14.0 + 0.35, 0.0, 1.0) * (1.0 - thick * 0.6);
    float glow = pow(muc, 6.0);
    vec3 cc = mix(uCloudLit * sunTint, uCloudShade, thick * (1.0 - 0.5 * glow) * (1.0 - rim * 0.7));
    float horizonBand = 1.0 - smoothstep(0.0, 0.5, d.y);
    cc += uCloudUnder * (uCloudFx.x * lowSun * (0.25 + 0.75 * horizonBand) * (0.2 + 0.8 * sunAz2) * (0.35 + rim * 1.4));
    cc += uSunColor * (uCloudFx.y * glow * (0.5 + rim));
    float ca = c * uCirrus.y;
    col = mix(col, cc * uSkyGlow.w, ca);
    occl = max(occl, ca * 0.7);
  }

  // ---- cumulus bank on the horizon: noise in (azimuth, elevation) with a domed profile ----
  if (uCumulus.y > 0.001 && d.y > -0.01 && d.y < uCumulus.z * 1.8) {
    float az = atan(d.x, -d.z);
    vec2 p = vec2(az * TAU_K, d.y * TAU_K * 1.6) * uCumulus.w;
    float hgt = clamp(d.y / uCumulus.z, -0.5, 2.0);
    float n = skyFbmLo(p) * 0.8 + skyFbm(p * 2.3 + vec2(0.5, 0.2)) * 0.2;
    // Large-scale clustering along the horizon: a few big groups with clear sky between.
    float cluster = texture2D(uNoise, vec2(az * 0.24 + 0.13, 0.71)).r;
    float dens = n - uCumulus.x + 0.2 - 0.45 * hgt * hgt + (cluster - 0.5) * 1.1;
    dens *= smoothstep(-0.004, 0.012, d.y); // flat bases
    float a = smoothstep(0.0, 0.16, dens);
    float sAz = atan(uSunDir.x, -uSunDir.z);
    float dAz = sAz - az;
    dAz = dAz - 6.2831853 * floor((dAz + 3.1415927) / 6.2831853);
    vec2 toSun = normalize(vec2(clamp(dAz, -1.0, 1.0) * 0.6, 0.35 + max(uSunDir.y - d.y, 0.0)));
    float ns = skyFbmLo(p + toSun * 0.07) * 0.8 + 0.1;
    float lit = clamp(0.45 + (n - ns) * 7.0 + hgt * 0.45 - smoothstep(0.05, 0.3, dens) * 0.1, 0.0, 1.0);
    lit = lit * lit * (3.0 - 2.0 * lit);
    vec3 cc = mix(uCloudShade, uCloudLit * sunTint, lit);
    cc += uCloudUnder * (uCloudFx.x * lowSun * (1.0 - clamp(hgt, 0.0, 1.0)) * (0.25 + 0.75 * sunAz2));
    cc += uSunColor * (uCloudFx.y * pow(muc, 10.0) * (1.0 - a) * 1.5);
    cc = mix(cc, hz, (1.0 - smoothstep(-0.005, 0.04, d.y)) * 0.5);
    float ca = a * uCumulus.y;
    col = mix(col, cc * uSkyGlow.w, ca);
    occl = max(occl, ca);
  }

  // ---- far ranges (baked strip), aerial perspective + valley mist ----
  float pAlt, pDist;
  vec4 pano = apexPano(d, pAlt, pDist);
  col = mix(col, pano.rgb, pano.a);
  occl = max(occl, pano.a);

  // ---- cloud sea / valley haze below the horizon: heightfield slab traced in a few steps ----
  if (d.y < 0.0 && uSea.x > 0.001) {
    float dy = max(-d.y, 0.004);
    float top = uSea.y;                 // metres below the camera of the crowns
    float th = uSeaShape.x;             // slab thickness
    float t0 = top / dy;
    float t1 = (top + th) / dy;
    float sc = 0.00042 * uSea.w;
    vec2 drift = vec2(uTime * 0.0006, 0.0);
    #ifdef SKY_LQ
    const int STEPS = 4;
    #else
    const int STEPS = 7;
    #endif
    float tHit = -1.0;
    float fHit = 0.0;
    float prevGap = 0.0;
    float tPrev = t0;
    for (int i = 0; i <= STEPS; i++) {
      float t = mix(t0, t1, float(i) / float(STEPS));
      vec2 p = (uCameraPos.xz + d.xz * t) * sc + drift;
      float f = seaBillow(p);
      // cloud surface at depth top + th * (1 - f); the ray is at depth dy * t
      float gap = dy * t - (top + th * (1.0 - f));
      if (gap > 0.0 && tHit < 0.0) {
        float k = (i == 0) ? 0.0 : prevGap / (prevGap - gap);
        tHit = mix(tPrev, t, clamp(k, 0.0, 1.0));
        fHit = f;
      }
      prevGap = gap;
      tPrev = t;
    }
    vec3 c;
    float tSea = tHit > 0.0 ? tHit : t1;
    if (tHit > 0.0) {
      vec2 p = (uCameraPos.xz + d.xz * tHit) * sc + drift;
      float f = seaBillow(p);
      float e = 0.016;
      float fx = seaBillow(p + vec2(e, 0.0));
      float fz = seaBillow(p + vec2(0.0, e));
      // surface normal in metres: billow height th over e / sc metres
      float k = th * sc / e;
      vec3 nrm = normalize(vec3(-(fx - f) * k, 1.0, -(fz - f) * k));
      float ndl = dot(nrm, uSunDir);
      float lit = clamp(ndl * 1.5 + 0.12 + (f - 0.5) * 0.35, 0.0, 1.0);
      lit = clamp(mix(0.5, lit, 0.5 + uSeaShape.y), 0.0, 1.0);
      vec3 litCol = uSeaLit * mix(vec3(1.0), uSunColor, 0.45);
      c = mix(uSeaShade, litCol, lit);
      c *= 0.62 + 0.38 * sqrt(f); // deep crevices between heaps darker
      #ifndef SKY_LQ
      // cauliflower fluff on the heaps (fades with distance through the mips)
      float fl = skyFbm(p * 7.3 + vec2(0.13, 0.57));
      c *= 0.8 + 0.4 * fl;
      #endif
      c += uCloudUnder * (uCloudFx.x * 0.4 * lowSun * sunAz2 * lit);
      c += uSunColor * (uCloudFx.y * 0.35 * pow(max(dot(hzDir, uSunDir), 0.0), 8.0) * (0.3 + lit));
    } else {
      c = uSeaGap;
    }
    float far = 1.0 - exp(-tSea * uSeaShape.z);
    c = mix(c, hz, far * 0.9);
    float a = uSea.x * smoothstep(0.0, -0.012, d.y);
    // the sea only covers far ranges whose ground lies below the crowns
    a *= mix(1.0, smoothstep(-top + 50.0, -top - 60.0, pAlt + fHit * th), pano.a);
    col = mix(col, c * uSkyGlow.w, a);
  }

#ifndef SKY_ENV
  // ---- sun disc + halo, measured on the image plane so the disc stays round at any FOV ----
  vec3 vd = mat3(viewMatrix) * d;
  vec3 vs = mat3(viewMatrix) * uSunDir;
  float sang;
  if (vs.z < -0.05 && vd.z < -0.05) {
    sang = length(vd.xy / -vd.z - vs.xy / -vs.z) * -vs.z; // ~ angle near the sun, isotropic on screen
  } else {
    sang = acos(clamp(mu, -1.0, 1.0));
  }
  float R = uSun.y;
  float aa = max(fwidth(sang), 1e-5);
  float disc = 1.0 - smoothstep(R - aa, R + aa, sang);
  float limb = sqrt(max(0.0, 1.0 - (sang * sang) / (R * R)));
  float vis = 1.0 - occl * 0.92;
  col += uSunColor * (uSun.x * disc * (0.65 + 0.35 * limb) * vis);
  float x = sang / R;
  // warm halo: hot just outside the limb, golden falloff further out
  float halo = uSun.z * (exp(-x * 1.6) * 0.6 + exp(-x * 0.35) * 0.08);
  col += uSunGlowCol * (halo * (1.0 - occl * 0.6));
  // Dither to break 8-bit banding in the smooth gradients.
  float dn = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  col *= 1.0 + (dn - 0.5) * 0.015;
#else
  col = mix(col, uEnvBelow * uSkyGlow.w, smoothstep(-0.02, -0.25, d.y));
#endif
  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
}
`;

/** The dome material. opts: { env: environment capture variant, lq: medium/low tier }. */
export function makeSkyMaterial(skyUniforms, { env = false, lq = false } = {}) {
  const defines = {};
  if (env) defines.SKY_ENV = '';
  if (lq) defines.SKY_LQ = '';
  const mat = new THREE.ShaderMaterial({
    name: env ? 'sky:dome-env' : 'sky:dome',
    defines,
    uniforms: { ...atmosphere, ...skyUniforms },
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: !env,
    fog: false,
  });
  return mat;
}
