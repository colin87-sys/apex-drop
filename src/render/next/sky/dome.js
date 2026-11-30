// APEX DROP next — the sky-dome shader (owned by WS1). Street-graffiti cel style.
//
// One draw per frame: a camera-centred sphere at the far plane. Paints, in linear HDR:
//   - a deep saturated per-biome gradient (shared apexSkyBase, also the fog colour) with a faint
//     brushed-paint streak texture (one noise tap, uBrush),
//   - god-ray SHAFTS from the sun: solid hot gold near the disc, farther out they only lighten
//     the sky in its own hue (no gold-over-blue greying); drawn behind the clouds and ranges,
//   - swept CIRRUS brushstrokes (pointed both ends, lit leading edge, companion stroke),
//   - billowing CUMULUS in two bands (A far/low or a horizon bank, B near/huge): lobes of many
//     sizes (skirt billows, shoulders, crown) on a flattish wavy base; per-lobe cel terminators on
//     the upper body, one shaded mass underneath; warm-to-cool shade; two-scale graded halftone;
//     broken, tapered ink (heavy under, none on lit tops); hard rim on the sun side,
//   - the baked far ranges (sky/pano.js: cel-shaded jagged layers with ink, halftone, gold crests),
//   - below the horizon, a cloud sea in 3 receding rows of inked puffs,
//   - the sun: a solid blown-out disc (hot core in the disc colour for the post's sun tap, an
//     optional halftone lower half), an exponential gold halo and optional halftone corona,
//   - across a biome border, the WS11 weather-front veil (uFront) toward the horizon haze.
// Halftone dots are anchored to the dome (azimuth / elevation), not the screen, so they do not
// swim when the camera turns; the cell size is set from the camera FOV and the viewport height
// (sky/index.js, quantised) so dots stay a few pixels wide. Everything is an analytic signed
// distance: no texture taps except the far-range strip.
// Defines: SKY_ENV (environment-map capture: no disc, no clouds, no rays), SKY_LQ (medium/low
// tier: the far cloud band and the farthest sea row are skipped, 9 lobes per cloud instead of 15).

import * as THREE from 'three';
import { atmosphere } from '../core/atmosphere.js';
import { AERIAL_SKY_PARS } from './aerial.js';
import { PANO_GLSL, makePanoUniforms } from './pano.js';
import { getSkyNoise } from './noise.js';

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
    // cirrus streaks: x base elevation (rad), y spread (rad), z cell width (rad), w cover
    uCirrus: v4(0.2, 0.08, 0.4, 0),
    // x half length (cells), y thickness (rad), z slant (rad), w opacity
    uCirrus2: v4(0.6, 0.004, 0.2, 1),
    uCirrusTop: col(),
    uCirrusUnder: col(),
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
    // x: mode (0 = a few broad shafts falling away from the sun, 1 = a full radial fan of wedges
    // alternating uRaysCol / uRaysCol2), y: shaft spread (rad), z: shaft width scale, w: unused
    uRays2: v4(0, 1.2, 1, 0),
    uRaysCol2: col(),
    // warm wash around the sun in the dome gradient: x amount, y angular size (rad)
    uSunWarm: v4(0, 0.25, 0, 0),
    uSunWarmCol: col(),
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
    // brushed-paint texture over the gradient: x amount, y horizontal scale, z vertical scale
    uBrush: v4(0, 3, 14, 0),
    uNoise: { value: getSkyNoise() },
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
  // the tiniest dots fade out instead of stopping at a hard density edge
  return (1.0 - smoothstep(r - aa, r + aa, length(f))) * smoothstep(0.01, 0.08, dens);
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
uniform vec4 uCirrus;
uniform vec4 uCirrus2;
uniform vec3 uCirrusTop;
uniform vec3 uCirrusUnder;
uniform vec4 uCloudFx;
uniform vec4 uCloudFx2;
uniform vec4 uRays;
uniform vec3 uRaysCol;
uniform vec4 uRays2;
uniform vec3 uRaysCol2;
uniform vec4 uSunWarm;
uniform vec3 uSunWarmCol;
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
uniform vec4 uBrush;
uniform sampler2D uNoise;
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
// low = 0 top .. 1 bottom of the cloud, sunNear = closeness to the sun. A painted lit gradient
// (hot gold at the terminator to cream with a hard highlight step), a WARM-TO-COOL shade (peach-
// lilac bounce just under the terminator, lilac, then blue-violet toward the underside), and a
// TWO-SCALE GRADED halftone: fine dots grow from nothing just on the lit side of the terminator,
// and a coarser screen takes over in the core shadow and the underside where the dots merge.
vec3 celCloud(float t, vec2 g, float aa, float low, float sunNear, out float litOut) {
  float tw = uCloudFx.w;
  float th = uCloudFx2.w;
  float lit = smoothstep(th - tw, th + tw, t);
  float hiS = smoothstep(uCloudFx2.y - tw, uCloudFx2.y + tw, t);
  float grad = smoothstep(th, uCloudFx2.y + 0.25, t);
  vec3 litC = mix(uCloudLit, uCloudHi, max(hiS, grad * 0.55));
  litC = mix(litC, uCloudHi, sunNear * 0.5);
  float deep = clamp(smoothstep(th - 0.05, th - 0.75, t) * 0.6 + low * 0.7, 0.0, 1.0);
  vec3 warmSh = mix(uCloudShade, uCloudLit, 0.32);
  vec3 shC = mix(warmSh, uCloudShade, smoothstep(th - 0.02, th - 0.3, t));
  shC = mix(shC, mix(uCloudShade, uCloudDeep, 0.6), deep * deep);
  vec3 c = mix(shC, litC, lit);
  float densF = smoothstep(th + 0.22, th - 0.45, t) * (1.0 - deep) * uCloudFx2.z * 0.75;
  float densC = smoothstep(0.25, 1.0, deep) * uCloudFx2.z;
  float dF = apexDots(g, densF, aa);
  float dC = apexDots(g * 0.62 + 0.31, densC, aa * 0.62);
  vec3 dotC = mix(uCloudShade, uCloudDeep, 0.55 + 0.45 * (1.0 - lit));
  c = mix(c, dotC, max(dF * (1.0 - lit * 0.4), dC));
  litOut = lit;
  return c;
}

// One band of towering cumulus. az/el in radians, px = pixel angle, sunNear = closeness of the
// pixel to the sun (0..1, backlit silver lining). Each cloud is a BILLOWING cauliflower built
// from lobes of many sizes: big skirt billows low on the flanks, shoulder lobes along the upper
// arc and small crown lobes riding on top, all irregularly placed per cloud and smooth-unioned,
// then cut by a gently wavy, flattish base. The first lobe (front to back) that holds a pixel
// owns its shading normal, so the cel terminator follows every billow; toward the underside the
// normals fade into one cloud-wide normal, so the base is one shaded mass (no row of lens
// shapes). Ink only on the outer silhouette, heavy and broken on the shaded underside, thinning
// to nothing on the lit tops. Returns premultiplied colour + alpha.
vec4 cloudBand(float az, float el, float px, vec4 B, vec4 B2, float seed, vec3 hz, vec2 g, float aa, float inkScale, float sunNear) {
  float cw = B.z;
  float hwMax = cw * B2.y;
  float tower = uCloudShape.x;
  float Hmax = 0.75 + 0.6 * tower * 1.4 + 0.5;
  if (el < B.x - B.y * 0.5 - hwMax * 0.3 * B2.x || el > B.x + B.y * 0.5 + hwMax * Hmax * B2.x) return vec4(0.0);
  float f = az / cw;
  float k0 = floor(f);
  float k1 = k0 + (fract(f) < 0.5 ? -1.0 : 1.0);
  float best = 1e5;
  vec3 bn = vec3(0.0, 0.0, 1.0);
  float bAz = 0.0;
  float bLow = 0.0;
  float bAng = 0.0;
  float bS = 0.0;
  for (int j = 0; j < 2; j++) {
    float k = j == 0 ? k0 : k1;
    float s = mod(k, floor(TAU / cw + 0.5)) * 1.618 + seed;
    if (hsh(s) > B.w) continue;
    float cAz = (k + 0.5 + (hsh(s + 1.3) - 0.5) * 0.3) * cw;
    float hw = hwMax * (0.6 + 0.4 * hsh(s + 2.7));
    float baseEl = B.x + (hsh(s + 3.9) - 0.5) * B.y;
    float tw = tower * (0.6 + 0.8 * hsh(s + 4.4));
    float H = 0.75 + 0.6 * tw; // cloud height in half widths
    vec2 q = vec2(wrapA(az - cAz) * cos(el), (el - baseEl) / B2.x) / hw;
    if (abs(q.x) > 1.35 || q.y > H + 0.5 || q.y < -0.25) continue;
    float lean = (hsh(s + 6.1) - 0.5) * 0.3; // the crown leans to one side
    // painted turbulence: a gentle domain warp so no lobe edge is a clean arc
    vec2 qw = q + vec2(0.03 * sin(q.y * 23.0 + s * 3.0) + 0.015 * sin(q.y * 51.0 + s),
                       0.025 * sin(q.x * 19.0 + s * 2.0) + 0.012 * sin(q.x * 47.0 + s * 5.0));
    // core body (fills the inside; it owns only what no lobe covers)
    vec2 cc = vec2(lean * 0.3, H * 0.4);
    vec2 ab = vec2(0.6, H * 0.38);
    vec2 dq = (qw - cc) / ab;
    float d0 = (length(dq) - 1.0) * min(ab.x, ab.y);
    float sd = d0;
    vec2 ownN = vec2(0.0);
    bool owned = false;
    float nearD = 1e5;
    vec2 nearN = dq;
    #ifdef SKY_LQ
    const int NL = 9;
    const float N0 = 3.0;
    const float N1 = 6.0;
    #else
    const int NL = 15;
    const float N0 = 4.0;
    const float N1 = 9.0;
    #endif
    for (int i = 0; i < NL; i++) {
      float fi = float(i);
      float h1 = hsh(s + fi * 3.1);
      float h2 = hsh(s + fi * 7.3);
      float h3 = hsh(s + fi * 5.7 + 0.4);
      vec2 c;
      float r;
      if (fi < N0) {
        // skirt billows: big, low on the flanks and the front, sizes varied
        float u = (fi + 0.5 + (h1 - 0.5) * 0.7) / N0 * 2.0 - 1.0;
        r = 0.2 + 0.18 * h2;
        c = vec2(u * 0.78, r * 0.7 + 0.04 + h3 * 0.08);
      } else if (fi < N1) {
        // shoulders along the upper arc: medium, irregular spacing
        float a = mix(0.08, 0.92, (fi - N0 + 0.5 + (h1 - 0.5) * 0.8) / (N1 - N0)) * PI;
        r = (0.17 + 0.17 * h2) * (0.75 + 0.45 * sin(a));
        c = cc + vec2(cos(a) * (0.55 + 0.12 * h3) + lean * sin(a) * 0.4, sin(a) * H * (0.4 + 0.08 * h3));
      } else {
        // crown: small lobes riding the top, some tiny
        float a = mix(0.22, 0.78, (fi - N1 + 0.5 + (h1 - 0.5) * 0.9) / (float(NL) - N1)) * PI;
        r = 0.08 + 0.13 * h2 * h2 + 0.03;
        c = cc + vec2(cos(a) * (0.38 + 0.1 * h3) + lean * 0.8, sin(a) * H * (0.62 + 0.1 * h3));
      }
      r *= 1.0 - abs(c.x) * 0.1;
      vec2 e = qw - c;
      float le = length(e);
      // break the perfect circle: each lobe carries its own ring of small sub-billows
      // (cauliflower), strongest on the upper side, flat toward the base
      float bumps = sin(atan(e.y, e.x) * (4.0 + floor(h2 * 4.0)) + h1 * 6.3) * (0.5 + 0.5 * e.y / max(le, 1e-4));
      float d = le - r * (1.0 + 0.09 * bumps);
      sd = smin(sd, d, 0.025 + 0.02 * h3);
      if (!owned && d < 0.0) { owned = true; ownN = e / r; }
      if (d < nearD) { nearD = d; nearN = e / r; }
    }
    // flattish, gently wavy base; the ends curl up into the skirt billows
    float yb = 0.03 * sin(q.x * 9.0 + s * 5.0) + 0.025 * sin(q.x * 4.3 + s) + 0.018 * sin(q.x * 21.0 + s * 3.0)
             + 0.3 * pow(abs(q.x), 3.0);
    float cut = yb - q.y;
    float hcut = clamp(0.5 + 0.5 * (cut - sd) / 0.05, 0.0, 1.0);
    sd = mix(sd, cut, hcut) + 0.05 * hcut * (1.0 - hcut);
    if (!owned) ownN = d0 < 0.0 ? dq * 0.85 : nearN;
    if (sd < best) {
      best = sd;
      vec2 pn = ownN;
      if (dot(pn, pn) > 1.0) pn = normalize(pn);
      // whole-cloud dome normal; lobes bulge it on the upper body, the underside stays one mass
      vec2 gn = vec2(q.x * 0.8, (q.y - H * 0.45) / (H * 0.6));
      float lowW = 1.0 - smoothstep(0.12, H * 0.42, q.y);
      vec2 n2 = mix(gn, pn, uCloudShape.z * (1.0 - 0.85 * lowW));
      float l2 = min(dot(n2, n2), 1.0);
      bn = vec3(n2, sqrt(1.0 - l2));
      bAz = cAz;
      bLow = 1.0 - smoothstep(0.0, H * 0.6, q.y);
      bAng = atan(q.y - H * 0.4, q.x);
      bS = s;
      best = sd * hw;
    }
  }
  float soft = px * uCloudFx.z;
  float a = 1.0 - smoothstep(-soft, soft, best);
  if (a < 0.002) return vec4(0.0);
  vec3 L = localLight(bAz);
  float t = paintLight(bn, L) - bLow * 0.3;
  float lit;
  vec3 c = celCloud(t, g, aa, bLow, sunNear, lit);
  // hard rim on the sun-facing silhouette, just inside the ink; wider and hotter near the sun
  vec2 lxy = normalize(L.xy + vec2(0.0, 0.2));
  float facing = smoothstep(0.1, 0.5, dot(normalize(bn.xy + 1e-4), lxy));
  float rimW = px * inkScale * (5.0 + 9.0 * sunNear);
  float rim = (1.0 - smoothstep(rimW * 0.75, rimW, -best)) * max(facing, sunNear) * min(uCloudFx.y + sunNear, 1.0);
  c = mix(c, uCloudRim, rim);
  // ink on the outer silhouette only: heavy on the shaded underside, varying along the edge like
  // a brush (thick / thin pulses), thinning to nothing on the lit tops (a broken line)
  float sl = smoothstep(-0.4, 0.55, dot(normalize(bn.xy + 1e-4), lxy));
  float pulse = 0.55 + 0.45 * sin(bAng * 9.0 + bS * 4.0) * sin(bAng * 4.0 + bS * 2.3 + 1.0);
  float wOut = px * inkScale * uInkFx.x * mix(1.5, 0.0, sl) * mix(1.0, pulse, 0.5 + 0.5 * sl) * (1.0 - 0.5 * sunNear);
  float inkO = (1.0 - smoothstep(wOut - px * 0.6, wOut + px * 0.6, -best)) * smoothstep(px * 0.3, px * 0.9, wOut);
  c = mix(c, uInk, inkO);
  c = mix(c, hz, B2.z);
  float al = a * B2.w;
  return vec4(c * uSkyGlow.w * al, al);
}

// Swept cirrus: long tapered BRUSHSTROKE clouds, pointed at both ends (a fat belly just behind
// the head, a long tapering tail), gently bowed, each with a thinner companion stroke laid under
// it. Painted in 3 cel tones: a hard lit leading (upper) edge, the top colour, and the underside
// colour with a few halftone dots, plus a thin ink lick under the belly. Never a card edge and no
// ruled bristle lines. Returns premultiplied colour + alpha.
vec4 cirrusBand(float az, float el, float px, vec2 g, float aa, float inkScale) {
  float cw = uCirrus.z;
  float reach = cw * uCirrus2.x * 1.3;
  if (el < uCirrus.x - uCirrus.y - reach * 0.5 || el > uCirrus.x + uCirrus.y + reach * 0.5) return vec4(0.0);
  float f = az / cw;
  float k0 = floor(f);
  vec4 acc = vec4(0.0);
  for (int j = -1; j <= 1; j++) {
    float k = k0 + float(j);
    float s0 = mod(k, floor(TAU / cw + 0.5)) * 2.371 + 41.0;
    if (hsh(s0) > uCirrus.w) continue;
    float cAz0 = (k + 0.5 + (hsh(s0 + 1.1) - 0.5) * 0.6) * cw;
    float cEl0 = uCirrus.x + (hsh(s0 + 2.3) - 0.5) * 2.0 * uCirrus.y;
    float len0 = cw * uCirrus2.x * (0.55 + 0.6 * hsh(s0 + 3.7));
    float T0 = uCirrus2.y * (0.6 + 0.7 * hsh(s0 + 6.6));
    float ang = uCirrus2.z * (0.5 + hsh(s0 + 4.1)) + (hsh(s0 + 9.4) - 0.5) * 0.3;
    float ca = cos(ang);
    float sa = sin(ang);
    for (int m = 0; m < 2; m++) {
      // m = 0: the main stroke; m = 1: a thinner, shorter companion under it, shifted back
      float fm = float(m);
      float s = s0 + fm * 13.7;
      float len = len0 * (1.0 - 0.35 * fm);
      float T = T0 * (1.0 - 0.45 * fm);
      vec2 p = vec2(wrapA(az - cAz0) * cos(el), el - cEl0);
      vec2 r = vec2(p.x * ca + p.y * sa, -p.x * sa + p.y * ca);
      r += fm * vec2(len0 * (0.25 + 0.2 * hsh(s + 1.0)), T0 * 2.1);
      float u = r.x / len;
      if (abs(u) > 1.0) continue;
      float bend = len * 0.1 * (u * u - 0.33) * (hsh(s + 5.5) * 2.0 - 0.7) + len * 0.03 * sin(u * 3.0 + hsh(s + 7.7) * 6.0);
      float v = (r.y - bend) / T;
      // pointed both ends: belly just behind the head (u = -0.45), long tail to u = 1
      float uu = (u + 0.45) / (u < -0.45 ? 0.55 : 1.45);
      float prof = pow(max(1.0 - uu * uu, 0.0), 0.85);
      // feathered brush edge: the outline frays more toward the tail
      float fray = smoothstep(-0.2, 0.9, u);
      float wob = prof * (0.9 + 0.1 * sin(u * 17.0 + hsh(s + 8.1) * 6.0)
                  + fray * (0.18 * sin(u * 43.0 + hsh(s + 3.3) * 9.0) + 0.1 * sin(u * 97.0 + v * 2.0)));
      if (abs(v) > wob + 0.3) continue;
      float pxv = px / T;
      float al = 1.0 - smoothstep(wob - pxv, wob + pxv, abs(v));
      if (al < 0.002) continue;
      float vn = v / max(wob, 1e-3); // -1 underside .. 1 top edge
      vec3 c = mix(uCirrusUnder, uCirrusTop, smoothstep(-0.25, -0.05, vn));
      // hard lit leading edge along the top
      float rimW = min(0.35, pxv * 3.0 * inkScale);
      c = mix(c, uCloudRim, step(1.0 - rimW / max(wob, 1e-3), vn) * smoothstep(-0.9, -0.4, u) * smoothstep(0.9, 0.5, u));
      c = mix(c, mix(uCirrusUnder, uCloudDeep, 0.45), apexDots(g * 1.3, smoothstep(-0.1, -0.95, vn) * 0.5 * uCloudFx2.z, aa * 1.3));
      // a thin ink lick under the belly only
      float wI = pxv * inkScale * 1.2;
      float ink = (1.0 - smoothstep(wI * 0.5, wI * 1.2, wob - abs(v))) * step(v, 0.0) * smoothstep(0.45, 0.75, prof) * (1.0 - fm);
      c = mix(c, uInk, ink * 0.85);
      al *= uCirrus2.w;
      acc = acc * (1.0 - al) + vec4(c * uSkyGlow.w * al, al);
    }
  }
  return acc;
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

  // ---- brushed paint: long horizontal dry-brush streaks in the gradient (one noise tap),
  // strongest mid-sky, fading toward the horizon and the zenith
  if (uBrush.x > 0.001) {
    vec2 bu = vec2(az * uBrush.y / TAU + el * 0.35, el * uBrush.z / TAU);
    vec4 nz = texture2D(uNoise, bu);
    float br = dot(nz, vec4(0.25, 0.45, 0.3, 0.0)) - 0.5;
    float bw = smoothstep(0.02, 0.15, d.y) * (1.0 - smoothstep(0.55, 0.9, d.y));
    col *= 1.0 + uBrush.x * bw * clamp(br * 4.0, -1.0, 1.0);
  }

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

  // ---- god-ray shafts: additive warm gold wedges of random width and length, soft edged,
  // brightest at the sun and falling off along their length (no hard ends), behind the clouds
  // ---- warm wash around the sun: the deep blue warms to cream / peach toward the disc
  if (uSunWarm.x > 0.001) {
    float sa = acos(clamp(mu, -1.0, 1.0));
    float ww = exp(-sa / uSunWarm.y);
    // lighten through the sky's own light sun-side blue first, cream only close in (a straight
    // blue -> cream mix greys out in the middle)
    vec3 wc = mix(uSkyHorizonSun * uSkyGlow.w * 1.15, uSunWarmCol * uSkyGlow.w, smoothstep(0.35, 0.85, ww));
    col = mix(col, wc, uSunWarm.x * smoothstep(0.0, 0.7, ww));
  }

  float rays = 0.0;
  if (uRays.y > 0.001 && front && sang < uRays.z) {
    float ang = atan(ip.y, ip.x);
    float waA = px / max(sang, 1e-4); // one pixel, in radians of angle around the sun
    float nearS = exp(-sang / (R * 6.0));
    float start = smoothstep(R * 0.9, R * 1.5, sang);
    if (uRays2.x < 0.5) {
      // a FEW broad, uneven warm-gold shafts falling away from the sun (toward the screen centre
      // and down), each its own width, length and strength, a brighter spine, hard cel edges.
      // Drawn behind the clouds, so they show through the gaps between them.
      vec2 sIp = vs.xy / -vs.z;
      vec2 sdir = normalize(-sIp + vec2(1e-4, 0.0));
      float a0 = atan(sdir.y, sdir.x);
      float sh = 0.0;
      for (int k = 0; k < 6; k++) {
        float fk = float(k);
        if (fk >= uRays.x) break;
        float h1 = hsh(fk * 3.7 + 1.3);
        float h2 = hsh(fk * 5.3 + 2.9);
        float h3 = hsh(fk * 7.1 + 0.7);
        float ak = a0 + uRays2.y * ((fk + 0.5) / uRays.x - 0.5 + (h1 - 0.5) * 0.55 / uRays.x);
        float wk = mix(0.035, 0.11, h2) * uRays2.z;
        float da = abs(wrapA(ang - ak));
        float edge = 1.0 - smoothstep(wk * 0.7 - waA, wk + waA, da);
        float spine = 1.0 - 0.45 * smoothstep(0.0, wk, da);
        float lenk = uRays.z * (0.5 + 0.5 * h3);
        float fall = 1.0 - smoothstep(lenk * 0.25, lenk, sang);
        sh = min(sh + edge * spine * fall * (0.55 + 0.45 * hsh(fk * 9.7 + 4.0)), 1.0);
      }
      rays = sh * start * uRays.y;
      // hot core next to the disc: the shafts are solid warm gold there, fading to a light
      // cream-gold glaze over the sky farther out
      col = mix(col, uRaysCol * uSkyGlow.w * (1.0 + 1.2 * nearS), min(rays * (0.55 + 0.45 * nearS), 1.0));
    } else {
      // a FULL radial fan of wedges alternating two warm hues (sunset), uneven widths
      float th = (ang + 0.07 * sin(ang * 3.0 + 1.0) + 0.04 * sin(ang * 7.0 + 2.0)) / TAU * uRays.x;
      float pxTh = waA * uRays.x / TAU;
      float par = clamp(0.5 + sin(PI * th) / (PI * max(pxTh, 1e-4) * 2.0), 0.0, 1.0);
      float kc = floor(th);
      float lenk = uRays.z * (0.65 + 0.35 * hsh(mod(kc, uRays.x) + 5.1));
      float fall = 1.0 - smoothstep(lenk * 0.2, lenk, sang);
      vec3 wc = mix(uRaysCol2, uRaysCol, par);
      rays = fall * start * uRays.y;
      col = mix(col, wc * uSkyGlow.w * (1.0 + 0.6 * nearS), min(rays * mix(0.65, 1.0, par), 1.0));
      rays *= par;
    }
  }

  // ---- fine halftone glow around the sun: dot density fades smoothly outward (no ring edge)
  if (uSun2.z > 0.001 && front) {
    float x = sang / R;
    float dens = uSun2.z * exp(-max(x - 1.0, 0.0) / max(uSun.w * 0.4, 0.1));
    col = mix(col, uSunGlowCol * uSkyGlow.w, apexDots(g * 1.6 + 0.25, dens, aa * 1.6));
  }
  float sunNear = front ? exp(-sang / max(uRays.z * 0.22, R * 3.0)) : 0.0;

  // ---- swept cirrus streaks (behind the cumulus) ----
  if (uCirrus.w > 0.001) {
    vec4 ci = cirrusBand(az, el, px, g, aa, inkScale);
    col = col * (1.0 - ci.a) + ci.rgb;
  }

  // ---- sculpted cumulus: far band (A) under the near band (B) ----
  #ifndef SKY_LQ
  if (uCloudA.w > 0.001) {
    vec4 cA = cloudBand(az, el, px, uCloudA, uCloudA2, 3.17, hz, g, aa, inkScale * 0.7, sunNear);
    col = col * (1.0 - cA.a) + cA.rgb;
    occl = max(occl, cA.a);
  }
  #endif
  if (uCloudB.w > 0.001) {
    vec4 cB = cloudBand(az, el, px, uCloudB, uCloudB2, 11.9, hz, g, aa, inkScale, sunNear);
    col = col * (1.0 - cB.a) + cB.rgb;
    occl = max(occl, cB.a);
  }
  // rays cross in front of the clouds only faintly (they come from behind them)
  col *= 1.0 + rays * uRays.w * occl;
#endif

  // ---- far ranges (baked cel layers), aerial haze ----
  float pAlt, pDist;
  vec4 pano = apexPano(d, pAlt, pDist);
  col = mix(col, pano.rgb, pano.a);
  occl = max(occl, pano.a);

#ifndef SKY_ENV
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
    // solid, blown-out disc: the hot core is the disc colour pushed to high radiance (white-yellow
    // after the tone curve), never a darker or tinted centre
    float core = (1.0 - smoothstep(uSun2.x * R - saa, uSun2.x * R + saa * 4.0, sang)) * step(0.001, uSun2.x);
    float mx = max(max(uSunDiscCol.r, uSunDiscCol.g), max(uSunDiscCol.b, 1e-3));
    vec3 sc = mix(dc * uSkyGlow.w, uSunDiscCol / mx * uSun.x, core);
    col = mix(col, sc, disc * vis);
  }
  // flat halo: an even glow out to uSun.w disc radii with a soft edge
  float x = sang / R;
  // soft halo bleeding into the clouds: exponential falloff, no circular edge
  float halo = uSun.z * exp(-max(x - 1.0, 0.0) / max(uSun.w * 0.45, 0.1));
  col = mix(col, uSunGlowCol * uSkyGlow.w, halo * (1.0 - disc) * (1.0 - occl * 0.6));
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
