// APEX DROP next — the sky-dome shader (owned by WS1).
//
// One draw per frame: a camera-centred sphere at the far plane. Paints, in linear HDR:
//   gradient (shared apexSkyBase), high cirrus streaks, a cumulus bank on the horizon, a cloud
//   sea / valley haze below the horizon (ray-plane, world anchored so it parallaxes), the sun disc
//   with corona and an optional starburst for low suns. Clouds are lit by the sun direction and
//   under-lit by a low sun.
// Defines: SKY_ENV (environment-map capture: no disc/starburst), SKY_LQ (medium/low tier: fewer
// noise taps).

import * as THREE from 'three';
import { atmosphere } from '../core/atmosphere.js';
import { AERIAL_SKY_PARS } from './aerial.js';
import { NOISE_GLSL, getSkyNoise } from './noise.js';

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
    uSun: { value: new THREE.Vector4(60, 0.99995, 2.2, 0) }, // disc, cos(radius), tight, starburst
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
uniform vec3 uSeaLit;
uniform vec3 uSeaShade;
uniform vec3 uSeaGap;
uniform vec4 uSun;
uniform vec3 uEnvBelow;
varying vec3 vDir;
${NOISE_GLSL}

const float TAU_K = 2.546479; // 16 / (2 pi): azimuth -> uv, tiles seamlessly around the sky

void main() {
  vec3 d = normalize(vDir);
  vec3 col = apexSkyBase(d);
  float mu = dot(d, uSunDir);
  float muc = max(mu, 0.0);
  float yc = max(d.y, 0.0);
  vec3 hzDir = normalize(vec3(d.x, 0.0, d.z) + vec3(1e-4, 0.0, 0.0));
  vec3 hz = apexSkyBase(hzDir);
  float occl = 0.0;

  // Azimuthal closeness to the sun (0 opposite .. 1 under the sun) for under-lighting.
  vec2 sxz = normalize(uSunDir.xz + vec2(1e-4, 0.0));
  float sunAz = dot(hzDir.xz, sxz) * 0.5 + 0.5;
  float sunAz2 = sunAz * sunAz;
  float lowSun = 1.0 - smoothstep(0.05, 0.45, uSunDir.y);

  // ---- cloud sea / valley haze below the horizon: ray-plane at uSea.y below the camera ----
  if (d.y < 0.0 && uSea.x > 0.001) {
    float t = uSea.y / max(-d.y, 0.006);
    vec2 wp = uCameraPos.xz + d.xz * t;
    vec2 p = wp * (0.00042 * uSea.w) + vec2(uTime * 0.0006, 0.0);
    vec2 sOff = sxz * 0.012;
    float n = skyFbm(p);
    float m = skyFbm(p * 3.3 + vec2(0.37, 0.11));
    float h = n * 0.72 + m * 0.28;
    #ifdef SKY_LQ
    float hs = skyFbmLo(p + sOff) * 0.72 + m * 0.28;
    #else
    float hs = skyFbm(p + sOff) * 0.72 + skyFbm((p + sOff) * 3.3 + vec2(0.37, 0.11)) * 0.28;
    #endif
    float cov = smoothstep(uSea.z, uSea.z + 0.16, h);
    float relief = clamp(0.5 + (h - hs) * 14.0 + (h - uSea.z) * 1.5, 0.0, 1.0);
    relief = relief * relief * (3.0 - 2.0 * relief);
    vec3 lit = uSeaLit * mix(vec3(1.0), uSunColor, 0.35);
    vec3 c = mix(uSeaShade, lit, relief);
    c += uCloudUnder * (uCloudFx.x * 0.35 * lowSun * sunAz2 * relief);
    c = mix(uSeaGap, c, cov);
    float far = 1.0 - exp(-t * 0.00022);
    c = mix(c, hz, far * 0.85);
    col = mix(col, c * uSkyGlow.w, uSea.x * smoothstep(-0.0, -0.02, d.y));
  }

  // ---- cumulus bank on the horizon: noise in (azimuth, elevation) with a domed profile ----
  if (uCumulus.y > 0.001 && d.y > -0.03 && d.y < uCumulus.z * 1.8) {
    float az = atan(d.x, -d.z);
    vec2 p = vec2(az * TAU_K, d.y * TAU_K * 1.15) * uCumulus.w;
    float warp = skyFbmLo(p * 0.5 + vec2(0.31, 0.77));
    p.x += (warp - 0.5) * 0.25;
    float hgt = clamp(d.y / uCumulus.z, -0.5, 2.0);
    float n = skyFbmLo(p) * 0.78 + skyFbm(p * 2.7 + vec2(0.5, 0.2)) * 0.22;
    // Large-scale clustering along the horizon so the bank breaks into groups with clear gaps.
    float cluster = texture2D(uNoise, vec2(az * 0.3183 + 0.13, 0.71)).r;
    float dens = n - uCumulus.x + 0.22 - 0.38 * hgt * hgt + (cluster - 0.5) * 0.9;
    float a = smoothstep(0.0, 0.11, dens);
    // Light from above and from the sun's side: compare with a sample offset toward the sun.
    float sAz = atan(uSunDir.x, -uSunDir.z);
    float dAz = sAz - az;
    dAz = dAz - 6.2831853 * floor((dAz + 3.1415927) / 6.2831853);
    vec2 toSun = normalize(vec2(clamp(dAz, -1.0, 1.0) * 0.6, 0.35 + max(uSunDir.y - d.y, 0.0)));
    #ifdef SKY_LQ
    float ns = skyFbmLo(p + toSun * 0.06) * 0.78 + 0.22 * 0.5;
    #else
    float ns = skyFbmLo(p + toSun * 0.06) * 0.78 + skyFbm((p + toSun * 0.06) * 2.7 + vec2(0.5, 0.2)) * 0.22;
    #endif
    // Directional derivative toward the sun + height in the cloud: tops and sun-facing
    // billows lit, bases and the far side shaded; deep cores a touch darker.
    float lit = clamp(0.42 + (n - ns) * 9.0 + hgt * 0.35 - smoothstep(0.05, 0.3, dens) * 0.15, 0.0, 1.0);
    lit = lit * lit * (3.0 - 2.0 * lit);
    vec3 cc = mix(uCloudShade, uCloudLit * mix(vec3(1.0), uSunColor, 0.5), lit);
    // Under-light from a low sun, strongest at the base and under the sun.
    cc += uCloudUnder * (uCloudFx.x * lowSun * (1.0 - clamp(hgt, 0.0, 1.0)) * (0.25 + 0.75 * sunAz2));
    // Silver lining on thin edges toward the sun.
    cc += uSunColor * (uCloudFx.y * pow(muc, 10.0) * (1.0 - a) * 1.5);
    cc = mix(cc, hz, (1.0 - smoothstep(-0.01, 0.035, d.y)) * 0.55);
    float ca = a * uCumulus.y;
    col = mix(col, cc * uSkyGlow.w, ca);
    occl = max(occl, ca);
  }

  // ---- high cirrus / stratus streaks: plane projection stretched along the wind ----
  if (uCirrus.y > 0.001 && d.y > 0.0) {
    vec2 pp = d.xz / (d.y + 0.12);
    vec2 w = uCirrusDir;
    vec2 q = vec2(dot(pp, w) / uCirrus.w, dot(pp, vec2(-w.y, w.x))) * (0.9 * uCirrus.z);
    q += vec2(uTime * 0.0015, 0.0);
    float n = skyFbm(q);
    #ifdef SKY_LQ
    float f = n;
    #else
    float f = n * 0.6 + skyFbm(q * vec2(1.3, 4.1) + n * 0.35) * 0.4;
    #endif
    float c = smoothstep(uCirrus.x, uCirrus.x + 0.22, f);
    c *= smoothstep(0.0, 0.08, d.y);
    float thick = smoothstep(uCirrus.x + 0.05, uCirrus.x + 0.3, f);
    // Thin edges glow (sun behind / near), thick cores carry the shade colour.
    float glow = pow(muc, 6.0);
    vec3 cc = mix(uCloudLit * mix(vec3(1.0), uSunColor, 0.6), uCloudShade, thick * (1.0 - 0.6 * glow));
    float horizonBand = 1.0 - smoothstep(0.0, 0.45, d.y);
    cc += uCloudUnder * (uCloudFx.x * lowSun * horizonBand * (0.2 + 0.8 * sunAz2) * (1.2 - thick * 0.6));
    cc += uSunColor * (uCloudFx.y * glow * 0.8);
    float ca = c * uCirrus.y;
    col = mix(col, cc * uSkyGlow.w, ca);
    occl = max(occl, ca * 0.7);
  }

#ifndef SKY_ENV
  // ---- sun disc, tight halo, starburst ----
  float vis = 1.0 - occl * 0.85;
  float disc = smoothstep(uSun.y - 0.000015, uSun.y + 0.000015, mu);
  col += uSunColor * (uSun.x * disc * vis);
  col += uSunColor * (uSun.z * pow(muc, 900.0) * (1.0 - occl * 0.5));
  if (uSun.w > 0.001 && mu > 0.8) {
    vec3 t1 = normalize(cross(uSunDir, vec3(0.0, 1.0, 0.0)));
    vec3 t2 = cross(t1, uSunDir);
    float phi = atan(dot(d, t2), dot(d, t1));
    float ang = sqrt(max(0.0, 2.0 - 2.0 * mu));
    float rays = pow(abs(cos(phi * 4.0)), 80.0) * 1.0 + pow(abs(cos(phi * 9.0 + 0.6)), 120.0) * 0.5
               + pow(abs(cos(phi * 15.0 + 1.3)), 160.0) * 0.3;
    float burst = rays * exp(-ang * 16.0) * 2.5 + exp(-ang * 45.0) * 2.5;
    col += uSunColor * (uSun.w * burst * (1.0 - occl * 0.7));
  }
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
