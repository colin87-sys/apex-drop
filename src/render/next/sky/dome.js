// APEX DROP next — the sky-dome shader (owned by WS1). Toy-world style.
//
// One draw per frame: a camera-centred sphere at the far plane. Paints, in linear HDR, a stylised
// toy-diorama sky with no noise or grain:
//   - a clean per-biome gradient (shared apexSkyBase, also the fog colour),
//   - PAINTED clouds: two bands of flat-shaded puff clusters in (azimuth, elevation). Each cloud
//     is a smooth union of 5 round puffs with a flat base and an anti-aliased silhouette, toon
//     lit (lit top / cool coloured underside, a rim tone on the sun-facing edge), hazed by band,
//   - the baked far ranges (sky/pano.js: 2-3 flat layered silhouettes) with live aerial haze,
//   - below the horizon, a cloud sea / valley haze in 3 receding rows of the same painted puffs
//     (rows at fixed distances, so they sort against the far-range layers by distance),
//   - a soft round sun disc with a flat soft halo, measured on the image plane (round at any FOV),
//   - across a biome border, the WS11 weather-front veil (uFront) toward the horizon haze.
// Every shape is an analytic signed distance (no texture taps except the far-range strip), so
// edges stay clean at any resolution and the cost is a few dozen ALU ops per pixel.
// Defines: SKY_ENV (environment-map capture: no disc, no clouds), SKY_LQ (medium/low tier: the
// far cloud band and the farthest sea row are skipped).

import * as THREE from 'three';
import { atmosphere } from '../core/atmosphere.js';
import { AERIAL_SKY_PARS } from './aerial.js';
import { PANO_GLSL, makePanoUniforms } from './pano.js';

/** Sky-specific uniforms (not shared with other materials). One object shared by all domes. */
export function makeSkyUniforms() {
  const v4 = (x, y, z, w) => ({ value: new THREE.Vector4(x, y, z, w) });
  return {
    uTime: atmosphere.uTime,
    // cloud bands: A = far band hugging the horizon, B = nearer, bigger, higher.
    // x: base elevation (rad), y: spread (rad), z: cell width (rad, 2 pi / cells), w: cover
    uCloudA: v4(0.03, 0.03, 0.3, 0.4),
    uCloudB: v4(0.15, 0.1, 0.5, 0.3),
    // x: height squash, y: half width / cell width, z: haze toward the horizon colour, w: opacity
    uCloudA2: v4(0.8, 0.4, 0.4, 1),
    uCloudB2: v4(0.9, 0.42, 0.15, 1),
    uCloudLit: { value: new THREE.Color() },
    uCloudShade: { value: new THREE.Color() },
    uCloudRim: { value: new THREE.Color() },
    uCloudFx: v4(0.5, 0.5, 1.2, 0.12), // top bias, rim amount, edge softness (px), toon step width
    uCloudFx2: v4(0.45, 0, 0, 0), // x: front light (how lit a backlit cloud stays)
    // x amount, y depth below camera (m), z row cover, w puff radius (m)
    uSea: v4(0, 600, 0.9, 450),
    // rows: x far, y mid, z near distance (m), w puffiness (0 flat haze bands .. 1 round puffs)
    uSeaRows: v4(16000, 6500, 2600, 1),
    uSeaLit: { value: new THREE.Color() },
    uSeaShade: { value: new THREE.Color() },
    uSeaGap: { value: new THREE.Color() },
    uSeaShape: v4(0.00008, 0.5, 0, 0), // haze per m, rim amount
    uSun: v4(18, 0.0096, 0.35, 3.2), // disc radiance, radius (rad), halo strength, halo radius (disc radii)
    uSunGlowCol: { value: new THREE.Color(1, 0.8, 0.5) },
    ...makePanoUniforms(),
    uEnvBelow: { value: new THREE.Color() }, // env capture: lower hemisphere (ground bounce)
    // WS11 weather front veil (core/transition.js): x amount at the horizon, y amount overhead,
    // z sin(elevation) where it reaches the overhead amount. Toward the dome's own horizon haze.
    uFront: v4(0, 0, 0.5, 0),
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
uniform float uTime;
uniform vec4 uCloudA;
uniform vec4 uCloudB;
uniform vec4 uCloudA2;
uniform vec4 uCloudB2;
uniform vec3 uCloudLit;
uniform vec3 uCloudShade;
uniform vec3 uCloudRim;
uniform vec4 uCloudFx;
uniform vec4 uCloudFx2;
uniform vec4 uSea;
uniform vec4 uSeaRows;
uniform vec4 uSeaShape;
uniform vec3 uSeaLit;
uniform vec3 uSeaShade;
uniform vec3 uSeaGap;
uniform vec4 uSun;
uniform vec3 uSunGlowCol;
uniform vec3 uEnvBelow;
uniform vec4 uFront;
varying vec3 vDir;
${PANO_GLSL}

const float PI = 3.14159265;
const float TAU = 6.2831853;

float hsh(float n) { return fract(sin(n * 91.3458 + 17.137) * 47453.5453); }
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float wrapA(float a) { return a - TAU * floor((a + PI) / TAU); }

// Toon shade of a puff: n2 = position inside the owning puff (unit disc), L = light in the
// cloud's local frame (x right, y up, z toward the viewer). Returns 0 shade .. 1 lit.
float puffLight(vec2 n2, vec3 L) {
  float l2 = min(dot(n2, n2), 1.0);
  vec3 n3 = vec3(n2, sqrt(1.0 - l2));
  // painted light: always partly from the front (a backlit cloud still shows a lit side), tops
  // biased lit (alpine) or under-lit (sunset) by uCloudFx.x
  vec3 Lp = normalize(vec3(L.x, L.y + uCloudFx.x, max(L.z, 0.0) + uCloudFx2.x));
  float t = dot(n3, Lp);
  return smoothstep(-uCloudFx.w, uCloudFx.w, t - 0.05);
}

// Light direction in the local frame of something seen at azimuth az.
vec3 localLight(float az) {
  float sAz = atan(uSunDir.x, -uSunDir.z);
  float dA = sAz - az;
  float ch = length(uSunDir.xz);
  return vec3(sin(dA) * ch, uSunDir.y, -cos(dA) * ch);
}

// One band of painted clouds. az/el in radians, px = pixel angle. Returns premultiplied colour + alpha.
vec4 cloudBand(float az, float el, float px, vec4 B, vec4 B2, float seed, vec3 hz) {
  float cw = B.z;
  float hwMax = cw * B2.y;
  if (el < B.x - B.y * 0.5 - hwMax * 0.1 || el > B.x + B.y * 0.5 + hwMax * 1.1 * B2.x) return vec4(0.0);
  float f = az / cw;
  float k0 = floor(f);
  float k1 = k0 + (fract(f) < 0.5 ? -1.0 : 1.0);
  float best = 1e5;
  vec2 bn = vec2(0.0);
  float bAz = 0.0;
  float bHw = 1.0;
  float bRim = 0.0;
  for (int j = 0; j < 2; j++) {
    float k = j == 0 ? k0 : k1;
    float s = mod(k, floor(TAU / cw + 0.5)) * 1.618 + seed;
    if (hsh(s) > B.w) continue;
    float cAz = (k + 0.5 + (hsh(s + 1.3) - 0.5) * 0.3) * cw;
    float hw = hwMax * (0.6 + 0.4 * hsh(s + 2.7));
    float baseEl = B.x + (hsh(s + 3.9) - 0.5) * B.y;
    vec2 q = vec2(wrapA(az - cAz) * cos(el), (el - baseEl) / B2.x) / hw;
    if (abs(q.x) > 1.2 || q.y > 1.3 || q.y < -0.2) continue;
    // smooth union of 5 round puffs, biggest in the middle, flat base
    float sd = 1e5;
    float own = 1e5;
    vec3 pc = vec3(0.0, 0.0, 1.0);
    for (int i = 0; i < 5; i++) {
      float fi = float(i);
      float x = -0.68 + fi * 0.34 + (hsh(s + fi * 3.1) - 0.5) * 0.14;
      float r = (0.22 + 0.26 * hsh(s + fi * 7.3)) * (1.0 - abs(x) * 0.6);
      vec2 c = vec2(x, r * 0.55 + 0.1 * hsh(s + fi * 1.7));
      float d = length(q - c) - r;
      sd = smin(sd, d, 0.08);
      if (d < own) { own = d; pc = vec3(c, r); }
    }
    sd = max(sd, -q.y);
    sd *= hw; // back to radians
    if (sd < best) {
      best = sd;
      // blend the puff's own sphere normal with a whole-cloud dome normal: one clean terminator
      // across the cloud, bumped by the puffs (not a stripe per puff)
      vec2 gn = vec2(q.x * 0.9, (q.y - 0.32) / 0.42);
      bn = mix((q - pc.xy) / pc.z, gn, 0.78);
      bAz = cAz;
      bHw = hw;
      bRim = pc.z * hw;
    }
  }
  float soft = px * uCloudFx.z;
  float a = 1.0 - smoothstep(-soft, soft, best);
  if (a < 0.002) return vec4(0.0);
  vec3 L = localLight(bAz);
  float lit = puffLight(bn, L);
  vec3 c = mix(uCloudShade, uCloudLit, lit);
  // rim tone on the sun-facing edge (pink at sunset)
  vec2 lxy = normalize(L.xy + vec2(0.0, 0.15));
  float edge = smoothstep(-0.28, -0.02, best / bRim);
  float rim = edge * smoothstep(0.1, 0.6, dot(normalize(bn + 1e-4), lxy)) * uCloudFx.y;
  c = mix(c, uCloudRim, rim);
  c = mix(c, hz, B2.z);
  float al = a * B2.w;
  return vec4(c * uSkyGlow.w * al, al);
}

// One row of the cloud sea at distance D: a chain of round puffs on a horizontal line, everything
// below the line filled. Returns colour + alpha (straight).
vec4 seaRow(float az, float el, float px, float D, float seed, vec3 hz, float cover) {
  float rowEl = -atan(uSea.y / D);
  float R = uSea.w / D; // puff radius (rad)
  float squash = 0.55;
  float cw = R * 1.6;
  float f = az / cw;
  float k0 = floor(f);
  float sd = (rowEl - el) / squash;
  float own = 1e5;
  vec3 pc = vec3(0.0, rowEl, R);
  float puffy = uSeaRows.w;
  if (puffy > 0.001 && el > rowEl - R && el < rowEl + R * 1.3 * squash) {
    for (int j = -1; j <= 1; j++) {
      float k = k0 + float(j);
      float s = k * 1.618 + seed;
      if (hsh(s) > cover) continue;
      float r = R * (0.65 + 0.55 * hsh(s + 2.1)) * puffy;
      float cAz = (k + 0.5 + (hsh(s + 1.3) - 0.5) * 0.5) * cw;
      vec2 c = vec2(cAz, rowEl + (hsh(s + 3.3) - 0.35) * r * 0.5);
      vec2 dq = vec2(wrapA(az - c.x) * cos(el), (el - c.y) / squash);
      float d = length(dq) - r;
      if (d < own) { own = d; pc = vec3(c, r); }
      sd = smin(sd, d, R * 0.12);
    }
  }
  float a = 1.0 - smoothstep(-px * 1.2, px * 1.2, sd);
  if (a < 0.002) return vec4(0.0);
  // lighting: inside a puff -> toon lit top; the body below the puff line -> shade, deeper = gap
  vec3 L = localLight(az);
  float lit = 0.0;
  if (own < 0.0) {
    vec2 n2 = vec2(wrapA(az - pc.x) * cos(el), (el - pc.y) / squash) / pc.z;
    lit = puffLight(n2, L) * smoothstep(0.0, -px * 2.0, own);
  }
  float body = clamp((rowEl - el) / max(R * 2.5, 1e-4), 0.0, 1.0);
  vec3 c = mix(uSeaShade, uSeaGap, body * 0.6);
  c = mix(c, uSeaLit, lit);
  // rim on the sun-facing top edge
  float rim = smoothstep(-px * 6.0, 0.0, sd) * (1.0 - body) * uSeaShape.y * smoothstep(-0.2, 0.6, -L.z + L.y);
  c = mix(c, uCloudRim, rim * 0.6);
  c = mix(c, hz, 1.0 - exp(-D * uSeaShape.x));
  return vec4(c, a);
}

void main() {
  vec3 d = normalize(vDir);
  vec3 col = apexSkyBase(d);
  float mu = dot(d, uSunDir);
  vec3 hzDir = normalize(vec3(d.x, 0.0, d.z) + vec3(1e-4, 0.0, 0.0));
  vec3 hz = apexSkyBase(hzDir);
  float occl = 0.0;

#ifndef SKY_ENV
  float az = atan(d.x, -d.z);
  float el = asin(clamp(d.y, -1.0, 1.0));
  float px = max(length(fwidth(d)), 1e-5) * 0.7;

  // ---- painted clouds: far band (A) under the nearer band (B) ----
  #ifndef SKY_LQ
  if (uCloudA.w > 0.001) {
    vec4 cA = cloudBand(az, el, px, uCloudA, uCloudA2, 3.17, hz);
    col = col * (1.0 - cA.a) + cA.rgb;
    occl = max(occl, cA.a);
  }
  #endif
  if (uCloudB.w > 0.001) {
    vec4 cB = cloudBand(az, el, px, uCloudB, uCloudB2, 11.9, hz);
    col = col * (1.0 - cB.a) + cB.rgb;
    occl = max(occl, cB.a);
  }
#endif

  // ---- far ranges (baked flat silhouette layers), aerial haze ----
  float pAlt, pDist;
  vec4 pano = apexPano(d, pAlt, pDist);
  col = mix(col, pano.rgb, pano.a);
  occl = max(occl, pano.a);

#ifndef SKY_ENV
  // ---- cloud sea / valley haze: 3 receding rows, each in front of the ranges behind it ----
  if (uSea.x > 0.001 && d.y < 0.03) {
    vec3 sh = hz * uSkyGlow.w;
    #ifndef SKY_LQ
    vec4 r0 = seaRow(az, el, px, uSeaRows.x, 5.3, hz, uSea.z);
    r0.a *= uSea.x * (pDist > uSeaRows.x ? 1.0 : 1.0 - pano.a);
    col = mix(col, r0.rgb * uSkyGlow.w, r0.a);
    #endif
    vec4 r1 = seaRow(az, el, px, uSeaRows.y, 8.9, hz, uSea.z);
    r1.a *= uSea.x * (pDist > uSeaRows.y ? 1.0 : 1.0 - pano.a);
    col = mix(col, r1.rgb * uSkyGlow.w, r1.a);
    vec4 r2 = seaRow(az, el, px, uSeaRows.z, 2.1, hz, uSea.z);
    r2.a *= uSea.x * (pDist > uSeaRows.z ? 1.0 : 1.0 - pano.a);
    col = mix(col, r2.rgb * uSkyGlow.w, r2.a);
  }

  // ---- sun: soft round disc + flat soft halo, on the image plane (round at any FOV) ----
  vec3 vd = mat3(viewMatrix) * d;
  vec3 vs = mat3(viewMatrix) * uSunDir;
  float sang;
  if (vs.z < -0.05 && vd.z < -0.05) {
    sang = length(vd.xy / -vd.z - vs.xy / -vs.z) * -vs.z;
  } else {
    sang = acos(clamp(mu, -1.0, 1.0));
  }
  float R = uSun.y;
  float aa = max(fwidth(sang), 1e-5) * 1.5;
  float disc = 1.0 - smoothstep(R - aa, R + aa, sang);
  float vis = 1.0 - occl;
  col += uSunColor * (uSun.x * disc * vis);
  // flat halo: an even glow out to uSun.w disc radii with a soft edge
  float x = sang / R;
  float halo = uSun.z * (1.0 - smoothstep(uSun.w * 0.55, uSun.w, x));
  col = mix(col, uSunGlowCol * uSkyGlow.w, halo * (1.0 - disc) * (1.0 - occl * 0.85));
  // weather front (biome hand-off): everything, sun included, sinks into the horizon haze
  if (uFront.x > 0.001) {
    float veil = mix(uFront.x, uFront.y, smoothstep(0.0, uFront.z, max(d.y, 0.0)));
    col = mix(col, hz, veil);
  }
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
