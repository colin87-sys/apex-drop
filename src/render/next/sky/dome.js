// APEX DROP next — the sky-dome shader (owned by WS1). Street-graffiti cel style.
//
// One draw per frame: a camera-centred sphere at the far plane. Paints, in linear HDR:
//   - a deep saturated per-biome gradient (shared apexSkyBase, also the fog colour),
//   - god-ray WEDGES fanning from the sun (hard-edged alternating light wedges of random width
//     and length, drawn in the dome: no extra pass), behind the clouds and faintly over them,
//   - big SCULPTED CUMULUS in two bands (A far/low, B near/huge): each cloud is a stack of 10 round
//     puffs (a front base row, a middle row, a crown) plus an optional wind-streaked base sheet.
//     Hard cel bands (cream highlight / gold lit / violet shade), a halftone dot screen across the
//     terminator and in the shade, heavy ink on the silhouette (heavier on the shaded underside),
//     thinner ink where a front puff overlaps the puff behind it, a hard rim on the sun side,
//   - the baked far ranges (sky/pano.js: cel-shaded jagged layers with ink and halftone),
//   - below the horizon, a cloud sea in 3 receding rows of inked puffs,
//   - the sun: a hard disc (hot core for the post's sun tap, display-referred rim colour, a
//     halftone lower half) with a flat halo and a ring of halftone dots,
//   - across a biome border, the WS11 weather-front veil (uFront) toward the horizon haze.
// Halftone dots are anchored to the dome (azimuth / elevation), not the screen, so they do not
// swim when the camera turns; the cell size is set from the camera FOV and the viewport height
// (sky/index.js, quantised) so dots stay a few pixels wide. Everything is an analytic signed
// distance: no texture taps except the far-range strip.
// Defines: SKY_ENV (environment-map capture: no disc, no clouds, no rays), SKY_LQ (medium/low
// tier: the far cloud band and the farthest sea row are skipped, 6 puffs per cloud instead of 10).

import * as THREE from 'three';
import { atmosphere } from '../core/atmosphere.js';
import { AERIAL_SKY_PARS } from './aerial.js';
import { PANO_GLSL, makePanoUniforms } from './pano.js';

/** Sky-specific uniforms (not shared with other materials). One object shared by all domes. */
export function makeSkyUniforms() {
  const v4 = (x, y, z, w) => ({ value: new THREE.Vector4(x, y, z, w) });
  const col = () => ({ value: new THREE.Color() });
  return {
    uTime: atmosphere.uTime,
    // cloud bands: A = far band hugging the horizon, B = nearer, bigger, higher.
    // x: base elevation (rad), y: spread (rad), z: cell width (rad, 2 pi / cells), w: cover
    uCloudA: v4(0.03, 0.03, 0.3, 0.4),
    uCloudB: v4(0.15, 0.1, 0.5, 0.3),
    // x: height squash, y: half width / cell width, z: haze toward the horizon colour, w: opacity
    uCloudA2: v4(0.8, 0.4, 0.4, 1),
    uCloudB2: v4(0.9, 0.42, 0.15, 1),
    // x: tower (height of the upper rows), y: wind-streaked base sheet length (0 off),
    // z: puff sculpt (share of each puff's own sphere normal), w: unused
    uCloudShape: v4(1, 0, 0.5, 0),
    uCloudHi: col(),
    uCloudLit: col(),
    uCloudShade: col(),
    uCloudDeep: col(),
    uCloudRim: col(),
    uCloudFx: v4(0.5, 0.5, 1.0, 0.12), // top bias, rim amount, edge softness (px), toon step width
    uCloudFx2: v4(0.45, 0.55, 0.8, 0.0), // x: front light, y: highlight threshold, z: halftone amount, w: terminator offset
    // ink: x outer width (px), y inner width (px), z far-range ink amount, w pixel scale (viewport height / 941)
    uInk: col(),
    uInkFx: v4(2.6, 1.3, 1, 1),
    // halftone: x dot cell (rad), y sky dot amount, z unused, w unused
    uHalf: v4(0.004, 1, 0, 0),
    // god-ray wedges: x count, y strength, z length (rad), w strength over clouds / ranges
    uRays: v4(14, 0, 0.6, 0.3),
    uRaysCol: col(),
    // x amount, y depth below camera (m), z row cover, w puff radius (m)
    uSea: v4(0, 600, 0.9, 450),
    // rows: x far, y mid, z near distance (m), w puffiness (0 flat haze bands .. 1 round puffs)
    uSeaRows: v4(16000, 6500, 2600, 1),
    uSeaLit: col(),
    uSeaShade: col(),
    uSeaGap: col(),
    uSeaShape: v4(0.00008, 0.5, 0, 0), // haze per m, rim amount
    uSun: v4(18, 0.0096, 0.35, 3.2), // core radiance, radius (rad), halo strength, halo radius (disc radii)
    uSun2: v4(0.45, 0.6, 0.5, 0), // x: hot core share of the radius, y: disc halftone, z: halftone ring amount
    uSunDiscCol: col(),
    uSunDiscShade: col(),
    uSunGlowCol: { value: new THREE.Color(1, 0.8, 0.5) },
    ...makePanoUniforms(),
    uEnvBelow: col(), // env capture: lower hemisphere (ground bounce)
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

// Shared helpers (also used by the far-range strip): dome-anchored halftone dots.
export const HALFTONE_GLSL = /* glsl */ `
uniform vec4 uHalf;
uniform vec3 uInk;
uniform vec4 uInkFx;
// Halftone dot coverage for a density 0..1. g = dome coordinates in dot cells; aa = one pixel in
// cells. 45 degree screen, round dots growing into each other at full density.
float apexDots(vec2 g, float dens, float aa) {
  if (dens < 0.01) return 0.0;
  vec2 p = vec2(g.x + g.y, g.y - g.x) * 0.70710678;
  vec2 f = fract(p) - 0.5;
  float r = sqrt(min(dens, 1.0)) * 0.64;
  return 1.0 - smoothstep(r - aa, r + aa, length(f));
}
`;

const FRAG = /* glsl */ `
${AERIAL_SKY_PARS}
${HALFTONE_GLSL}
uniform float uTime;
uniform vec4 uCloudA;
uniform vec4 uCloudB;
uniform vec4 uCloudA2;
uniform vec4 uCloudB2;
uniform vec4 uCloudShape;
uniform vec3 uCloudHi;
uniform vec3 uCloudLit;
uniform vec3 uCloudShade;
uniform vec3 uCloudDeep;
uniform vec3 uCloudRim;
uniform vec4 uCloudFx;
uniform vec4 uCloudFx2;
uniform vec4 uRays;
uniform vec3 uRaysCol;
uniform vec4 uSea;
uniform vec4 uSeaRows;
uniform vec4 uSeaShape;
uniform vec3 uSeaLit;
uniform vec3 uSeaShade;
uniform vec3 uSeaGap;
uniform vec4 uSun;
uniform vec4 uSun2;
uniform vec3 uSunDiscCol;
uniform vec3 uSunDiscShade;
uniform vec3 uSunGlowCol;
uniform vec3 uEnvBelow;
uniform vec4 uFront;
varying vec3 vDir;
${PANO_GLSL}

const float PI = 3.14159265;
const float TAU = 6.2831853;
#ifdef SKY_LQ
const int NPUFF = 6;
#else
const int NPUFF = 10;
#endif

float hsh(float n) { return fract(sin(n * 91.3458 + 17.137) * 47453.5453); }
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float wrapA(float a) { return a - TAU * floor((a + PI) / TAU); }

// Light direction in the local frame of something seen at azimuth az (x right, y up, z toward
// the viewer).
vec3 localLight(float az) {
  float sAz = atan(uSunDir.x, -uSunDir.z);
  float dA = sAz - az;
  float ch = length(uSunDir.xz);
  return vec3(sin(dA) * ch, uSunDir.y, -cos(dA) * ch);
}

// Painted light term of a normal: always partly from the front (a backlit cloud still shows a
// lit side), tops biased lit (alpine) or under-lit (sunset) by uCloudFx.x.
float paintLight(vec3 n3, vec3 L) {
  vec3 Lp = normalize(vec3(L.x, L.y + uCloudFx.x, max(L.z, 0.0) + uCloudFx2.x));
  return dot(n3, Lp);
}

// Cel colour of a cloud surface: t = light term, g = halftone coords, aa = pixel in cells,
// low = 0 top .. 1 bottom of the cloud. Hard bands: highlight / lit / shade, a halftone screen
// of shade over the lit side of the terminator and of deep colour inside the shade.
vec3 celCloud(float t, vec2 g, float aa, float low, out float litOut) {
  float tw = uCloudFx.w;
  float th = uCloudFx2.w;
  float lit = smoothstep(th - tw, th + tw, t);
  float hi = smoothstep(uCloudFx2.y - tw, uCloudFx2.y + tw, t);
  vec3 c = mix(uCloudShade, mix(uCloudLit, uCloudHi, hi), lit);
  float ht = uCloudFx2.z;
  // terminator screen: shade dots on the lit side, fading out toward the light
  float d1 = (1.0 - smoothstep(th, th + 0.34, t)) * lit * 0.85;
  c = mix(c, uCloudShade, apexDots(g, d1 * ht, aa));
  // core screen: deep dots in the shade, denser toward the underside
  float d2 = (1.0 - lit) * 0.7 * smoothstep(th - 0.1, th - 0.8, t) * (0.4 + 0.6 * low);
  c = mix(c, uCloudDeep, apexDots(g + 0.5, d2 * ht, aa));
  litOut = lit;
  return c;
}

// One band of sculpted cumulus. az/el in radians, px = pixel angle. Returns premultiplied colour
// + alpha. occ (out): how much the cloud blocks the sun at this pixel (for the over-cloud rays).
vec4 cloudBand(float az, float el, float px, vec4 B, vec4 B2, float seed, vec3 hz, vec2 g, float aa, float inkScale) {
  float cw = B.z;
  float hwMax = cw * B2.y;
  float tail = uCloudShape.y;
  float tower = uCloudShape.x;
  float top = (1.0 + 0.8 * tower) * B2.x;
  if (el < B.x - B.y * 0.5 - hwMax * 0.15 || el > B.x + B.y * 0.5 + hwMax * top) return vec4(0.0);
  float f = az / cw;
  float k0 = floor(f);
  float k1 = k0 + (fract(f) < 0.5 ? -1.0 : 1.0);
  float best = 1e5;
  float bInner = 1e5;
  vec3 bn = vec3(0.0, 0.0, 1.0);
  float bAz = 0.0;
  float bLow = 0.0;
  for (int j = 0; j < 2; j++) {
    float k = j == 0 ? k0 : k1;
    float s = mod(k, floor(TAU / cw + 0.5)) * 1.618 + seed;
    if (hsh(s) > B.w) continue;
    float cAz = (k + 0.5 + (hsh(s + 1.3) - 0.5) * 0.3) * cw;
    float hw = hwMax * (0.6 + 0.4 * hsh(s + 2.7));
    float baseEl = B.x + (hsh(s + 3.9) - 0.5) * B.y;
    float tw = tower * (0.7 + 0.6 * hsh(s + 4.4));
    vec2 q = vec2(wrapA(az - cAz) * cos(el), (el - baseEl) / B2.x) / hw;
    if (abs(q.x) > 1.25 + tail || q.y > 1.3 + 0.6 * tw || q.y < -0.25) continue;
    // stacked puffs: base row (front), middle row, crown (back). The first puff that contains
    // the pixel owns it; ink runs along the edge of any puff in front of the owner.
    float sd = 1e5;
    float own = 1e5;
    float frontMin = 1e5;
    float inner = 1e5;
    float nearD = 1e5;
    vec3 pc = vec3(0.0, 0.3, 0.4);
    vec3 pn0 = pc;
    for (int i = 0; i < NPUFF; i++) {
      float fi = float(i);
      float h1 = hsh(s + fi * 3.1);
      float h2 = hsh(s + fi * 7.3);
      vec2 c;
      float r;
      // rows: a wide flat-bottomed base (front), a middle row, an upper pair, a crown (back)
      #ifdef SKY_LQ
      if (i < 3) {
        c = vec2(-0.6 + fi * 0.6 + (h1 - 0.5) * 0.2, 0.12);
        r = 0.34 + 0.08 * h2;
      } else if (i < 5) {
        c = vec2(-0.32 + (fi - 3.0) * 0.64 + (h1 - 0.5) * 0.2, 0.3 + 0.3 * tw);
        r = 0.3 + 0.1 * h2;
      #else
      if (i < 4) {
        c = vec2(-0.72 + fi * 0.48 + (h1 - 0.5) * 0.16, 0.1 + 0.06 * h1);
        r = 0.3 + 0.1 * h2;
      } else if (i < 7) {
        c = vec2(-0.48 + (fi - 4.0) * 0.48 + (h1 - 0.5) * 0.24, 0.28 + 0.3 * tw * (0.6 + 0.8 * h1));
        r = 0.25 + 0.11 * h2;
      } else if (i < 9) {
        c = vec2(-0.24 + (fi - 7.0) * 0.48 + (h1 - 0.5) * 0.3, 0.45 + 0.42 * tw * (0.6 + 0.8 * h2));
        r = 0.2 + 0.1 * h2;
      #endif
      } else {
        c = vec2((h1 - 0.5) * 0.4, 0.6 + 0.55 * tw);
        r = 0.2 + 0.09 * h2;
      }
      r *= 1.0 - abs(c.x) * 0.25;
      vec2 dq = q - c;
      #ifdef SKY_LQ
      float d = length(dq) - r;
      #else
      // cauliflower: small scallops along the upper rim of each puff
      float bump = (0.5 + 0.5 * cos(atan(dq.y, dq.x) * 9.0 + h1 * 6.28)) * smoothstep(-0.3, 0.5, dq.y / r);
      float d = length(dq) - r * (1.0 + 0.075 * bump);
      #endif
      sd = smin(sd, d, 0.07);
      if (d < 0.0 && own >= 0.0) { own = d; pc = vec3(c, r); inner = frontMin; }
      if (d < nearD) { nearD = d; pn0 = vec3(c, r); }
      frontMin = min(frontMin, d);
    }
    if (own >= 0.0) {
      // in the smooth-union fillet between puffs: shade from the nearest puff (no inner ink)
      own = frontMin;
      pc = pn0;
    }
    // wind-streaked base sheet: a long flat ellipse trailing to one side
    if (tail > 0.001) {
      float dir = hsh(s + 6.1) < 0.5 ? -1.0 : 1.0;
      vec2 e = vec2(1.0 + tail, 0.17);
      vec2 pe = q - vec2(dir * tail * 0.55, 0.17);
      // ellipse distance (iq's approximation: no fat ink at the long ends)
      float k0 = length(pe / e);
      float k1 = length(pe / (e * e));
      float de = k0 * (k0 - 1.0) / max(k1, 1e-4);
      sd = smin(sd, de, 0.12);
    }
    sd = max(sd, -q.y + 0.04); // flat base
    sd *= hw; // back to radians
    if (sd < best) {
      best = sd;
      vec2 pn = clamp((q - pc.xy) / pc.z, -1.0, 1.0);
      if (dot(pn, pn) > 1.0) pn = normalize(pn);
      // whole-cloud dome normal, bumped by each puff's own sphere: sculpted bulges
      vec2 gn = vec2(q.x * 0.75, (q.y - 0.42 * (0.6 + 0.4 * tw)) / (0.55 + 0.25 * tw));
      vec2 n2 = mix(gn, pn, uCloudShape.z);
      float l2 = min(dot(n2, n2), 1.0);
      bn = vec3(n2, sqrt(1.0 - l2));
      bInner = inner * hw;
      bAz = cAz;
      bLow = 1.0 - smoothstep(0.0, 0.9, q.y);
    }
  }
  float soft = px * uCloudFx.z;
  float a = 1.0 - smoothstep(-soft, soft, best);
  if (a < 0.002) return vec4(0.0);
  vec3 L = localLight(bAz);
  float t = paintLight(bn, L) - bLow * 0.3;
  float lit;
  vec3 c = celCloud(t, g, aa, bLow, lit);
  // hard rim on the sun-facing silhouette, just inside the ink
  vec2 lxy = normalize(L.xy + vec2(0.0, 0.2));
  float facing = smoothstep(0.15, 0.55, dot(normalize(bn.xy + 1e-4), lxy));
  float rimW = px * inkScale * 5.5;
  float rim = (1.0 - smoothstep(rimW * 0.8, rimW, -best)) * facing * uCloudFx.y;
  c = mix(c, uCloudRim, rim);
  // ink: heavy on the silhouette (heavier on the shaded underside), thin where puffs overlap
  float wOut = px * inkScale * uInkFx.x * mix(1.35, 0.7, lit);
  float inkO = 1.0 - smoothstep(wOut - px * 0.7, wOut + px * 0.7, -best);
  float wIn = px * inkScale * uInkFx.y * mix(1.2, 0.6, lit);
  float inkI = (1.0 - smoothstep(wIn - px * 0.7, wIn + px * 0.7, bInner)) * smoothstep(0.0, px * 2.0, -best - wOut);
  c = mix(c, uInk, max(inkO, inkI * 0.9));
  c = mix(c, hz, B2.z);
  float al = a * B2.w;
  return vec4(c * uSkyGlow.w * al, al);
}

// One row of the cloud sea at distance D: a chain of round puffs on a horizontal line, everything
// below the line filled. Inked top edge, halftone body. Returns colour + alpha (straight).
vec4 seaRow(float az, float el, float px, float D, float seed, vec3 hz, float cover, vec2 g, float aa, float inkScale) {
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
  vec3 L = localLight(az);
  float lit = 0.0;
  if (own < 0.0) {
    vec2 n2 = vec2(wrapA(az - pc.x) * cos(el), (el - pc.y) / squash) / pc.z;
    float l2 = min(dot(n2, n2), 1.0);
    float t = paintLight(vec3(n2, sqrt(1.0 - l2)), L);
    lit = smoothstep(uCloudFx2.w - uCloudFx.w, uCloudFx2.w + uCloudFx.w, t) * smoothstep(0.0, -px * 2.0, own);
  }
  float body = clamp((rowEl - el) / max(R * 2.5, 1e-4), 0.0, 1.0);
  vec3 c = mix(uSeaShade, uSeaGap, step(0.45, body));
  c = mix(c, uSeaGap, apexDots(g, (0.25 + body) * uCloudFx2.z * 0.8, aa));
  c = mix(c, uSeaLit, lit);
  float rim = smoothstep(-px * 6.0, 0.0, sd) * (1.0 - body) * uSeaShape.y * smoothstep(-0.2, 0.6, -L.z + L.y);
  c = mix(c, uCloudRim, rim * 0.6);
  float wOut = px * inkScale * uInkFx.y * 1.2;
  float ink = 1.0 - smoothstep(wOut - px * 0.6, wOut + px * 0.6, -sd);
  c = mix(c, uInk, ink * (1.0 - body));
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
  float inkScale = uInkFx.w;
  // dome-anchored halftone coordinates
  vec2 g = vec2(az * cos(el), el) / uHalf.x;
  float aa = px / uHalf.x;

  // ---- sun position on the image plane (round at any FOV) ----
  vec3 vd = mat3(viewMatrix) * d;
  vec3 vs = mat3(viewMatrix) * uSunDir;
  float sang;
  vec2 ip = vec2(0.0);
  bool front = vs.z < -0.05 && vd.z < -0.05;
  if (front) {
    ip = vd.xy / -vd.z - vs.xy / -vs.z;
    sang = length(ip) * -vs.z;
  } else {
    sang = acos(clamp(mu, -1.0, 1.0));
  }
  float R = uSun.y;

  // ---- god-ray wedges (hard edged, random widths and lengths) ----
  float rays = 0.0;
  if (uRays.y > 0.001 && front && sang < uRays.z) {
    float th = atan(ip.y, ip.x) / TAU * uRays.x;
    float kc = floor(th);
    float kk = mod(kc, uRays.x);
    float fr = fract(th) - 0.5 - (hsh(kk + 2.2) - 0.5) * 0.3;
    float wdt = 0.12 + 0.24 * hsh(kk + 0.7);
    float waa = px / max(sang, 1e-4) * uRays.x / TAU;
    float wedge = 1.0 - smoothstep(wdt - waa, wdt + waa, abs(fr));
    float len = uRays.z * (0.45 + 0.55 * hsh(kk + 5.1));
    float fade = (1.0 - smoothstep(len * 0.25, len, sang)) * smoothstep(R * 1.1, R * 1.8, sang);
    rays = wedge * fade * step(0.25, hsh(kk + 9.3));
    col = mix(col, uRaysCol * uSkyGlow.w, rays * uRays.y);
  }

  // ---- halftone ring around the sun (sky dots) ----
  if (uSun2.z > 0.001 && front) {
    float x = sang / R;
    float dens = uSun2.z * smoothstep(1.0, 1.6, x) * (1.0 - smoothstep(1.6, uSun.w * 1.6, x));
    col = mix(col, uSunGlowCol * uSkyGlow.w, apexDots(g + 0.25, dens, aa));
  }

  // ---- sculpted cumulus: far band (A) under the near band (B) ----
  #ifndef SKY_LQ
  if (uCloudA.w > 0.001) {
    vec4 cA = cloudBand(az, el, px, uCloudA, uCloudA2, 3.17, hz, g, aa, inkScale * 0.7);
    col = col * (1.0 - cA.a) + cA.rgb;
    occl = max(occl, cA.a);
  }
  #endif
  if (uCloudB.w > 0.001) {
    vec4 cB = cloudBand(az, el, px, uCloudB, uCloudB2, 11.9, hz, g, aa, inkScale);
    col = col * (1.0 - cB.a) + cB.rgb;
    occl = max(occl, cB.a);
  }
  // rays cross in front of the clouds, fainter
  col = mix(col, uRaysCol * uSkyGlow.w, rays * uRays.y * uRays.w * occl);
#endif

  // ---- far ranges (baked cel layers), aerial haze ----
  float pAlt, pDist;
  vec4 pano = apexPano(d, pAlt, pDist);
  col = mix(col, pano.rgb, pano.a);
  occl = max(occl, pano.a);

#ifndef SKY_ENV
  col = mix(col, uRaysCol * uSkyGlow.w, rays * uRays.y * uRays.w * pano.a * 0.7);
  // ---- cloud sea / valley haze: 3 receding rows, each in front of the ranges behind it ----
  if (uSea.x > 0.001 && d.y < 0.03) {
    #ifndef SKY_LQ
    vec4 r0 = seaRow(az, el, px, uSeaRows.x, 5.3, hz, uSea.z, g, aa, inkScale * 0.6);
    r0.a *= uSea.x * (pDist > uSeaRows.x ? 1.0 : 1.0 - pano.a);
    col = mix(col, r0.rgb * uSkyGlow.w, r0.a);
    #endif
    vec4 r1 = seaRow(az, el, px, uSeaRows.y, 8.9, hz, uSea.z, g, aa, inkScale * 0.8);
    r1.a *= uSea.x * (pDist > uSeaRows.y ? 1.0 : 1.0 - pano.a);
    col = mix(col, r1.rgb * uSkyGlow.w, r1.a);
    vec4 r2 = seaRow(az, el, px, uSeaRows.z, 2.1, hz, uSea.z, g, aa, inkScale);
    r2.a *= uSea.x * (pDist > uSeaRows.z ? 1.0 : 1.0 - pano.a);
    col = mix(col, r2.rgb * uSkyGlow.w, r2.a);
  }

  // ---- sun: hard disc (hot core, display rim colour, halftone lower half) + flat halo ----
  float saa = max(fwidth(sang), 1e-5) * 1.2;
  float disc = 1.0 - smoothstep(R - saa, R + saa, sang);
  float vis = 1.0 - occl;
  if (disc > 0.0) {
    vec2 u = front ? ip * -vs.z / R : vec2(0.0);
    float lowSide = clamp(0.5 - 0.5 * (u.y * 0.8 - u.x * 0.6), 0.0, 1.0); // lower right half
    vec3 dc = mix(uSunDiscCol, uSunDiscShade, apexDots(g, smoothstep(0.35, 1.0, lowSide) * uSun2.y, aa));
    float core = (1.0 - smoothstep(uSun2.x * R - saa, uSun2.x * R + saa * 3.0, sang)) * step(0.001, uSun2.x);
    vec3 sc = mix(dc * uSkyGlow.w, uSunColor * uSun.x, core);
    col = mix(col, sc, disc * vis);
  }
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
