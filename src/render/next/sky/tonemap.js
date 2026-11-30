// APEX DROP next — display-referred colour authoring for the sky (owned by WS1).
//
// Sky, cloud and haze colours in sky/params.js are written as the colour they should have ON
// SCREEN (picked from the targets). The scene is linear HDR and goes through WS2's tone map, which
// desaturates and compresses (AgX turns #1a7ce7 into a grey-blue unless the input is far outside
// sRGB). So at load we numerically invert the active display curve per colour and feed the
// shaders the linear radiance that lands on the authored colour (as closely as the curve allows).
//
// The curve is read from renderer.toneMapping at exposure 1 (AgX, Neutral, Linear and None are
// implemented; exposure belongs to WS2's per-biome grade). If the post chain uses its own curve, WS2 can register its forward
// function with setDisplayCurve(fn) where fn(linearRGBArray3) -> displaySRGBArray3 (0..1).
// Load-time only: about 0.05 ms per colour.

import * as THREE from 'three';

let customCurve = null;
/** Register a custom forward display transform (linear scene RGB -> display sRGB 0..1). */
export function setDisplayCurve(fn) {
  customCurve = fn;
}

const srgbEncode = (l) => {
  l = Math.min(1, Math.max(0, l));
  return l <= 0.0031308 ? 12.92 * l : 1.055 * Math.pow(l, 1 / 2.4) - 0.055;
};
const srgbDecode = (s) => (s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4));

// three's AgX (tonemapping_pars_fragment), matrices as row-major arrays.
const SRGB_TO_2020 = [0.6274, 0.3293, 0.0433, 0.0691, 0.9195, 0.0113, 0.0164, 0.088, 0.8956];
const R2020_TO_SRGB = [1.6605, -0.5876, -0.0728, -0.1246, 1.1329, -0.0083, -0.0182, -0.1006, 1.1187];
const AGX_IN = [
  0.856627153315983, 0.0951212405381588, 0.0482516061458583,
  0.137318972929847, 0.761241990602591, 0.101439036467562,
  0.11189821299995, 0.0767994186031903, 0.811302368396859,
];
const AGX_OUT = [
  1.1271005818144368, -0.11060664309660323, -0.016493938717834573,
  -0.1413297634984383, 1.157823702216272, -0.016493938717834257,
  -0.14132976349843826, -0.11060664309660294, 1.2519364065950405,
];
function mul(m, v, o) {
  const a = v[0], b = v[1], c = v[2];
  o[0] = m[0] * a + m[1] * b + m[2] * c;
  o[1] = m[3] * a + m[4] * b + m[5] * c;
  o[2] = m[6] * a + m[7] * b + m[8] * c;
  return o;
}
const _t = [0, 0, 0];
const _u = [0, 0, 0];
function agx(c, out) {
  mul(SRGB_TO_2020, c, _t);
  mul(AGX_IN, _t, _u);
  for (let i = 0; i < 3; i++) {
    let x = Math.log2(Math.max(_u[i], 1e-10));
    x = Math.min(1, Math.max(0, (x + 12.47393) / (4.026069 + 12.47393)));
    const x2 = x * x;
    const x4 = x2 * x2;
    _u[i] = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
  }
  mul(AGX_OUT, _u, _t);
  for (let i = 0; i < 3; i++) _t[i] = Math.pow(Math.max(0, _t[i]), 2.2);
  mul(R2020_TO_SRGB, _t, out);
  for (let i = 0; i < 3; i++) out[i] = srgbEncode(out[i]);
  return out;
}
function neutral(c, out) {
  let r = c[0], g = c[1], b = c[2];
  const x = Math.min(r, g, b);
  const off = x < 0.08 ? x - 6.25 * x * x : 0.04;
  r -= off; g -= off; b -= off;
  const peak = Math.max(r, g, b);
  const sc = 0.76;
  if (peak >= sc) {
    const d = 1 - sc;
    const np = 1 - (d * d) / (peak + d - sc);
    r *= np / peak; g *= np / peak; b *= np / peak;
    const k = 1 - 1 / (0.15 * (peak - np) + 1);
    r += (np - r) * k; g += (np - g) * k; b += (np - b) * k;
  }
  out[0] = srgbEncode(r); out[1] = srgbEncode(g); out[2] = srgbEncode(b);
  return out;
}
function linear(c, out) {
  for (let i = 0; i < 3; i++) out[i] = srgbEncode(c[i]);
  return out;
}

function forwardFor(renderer) {
  if (customCurve) return customCurve;
  const tm = renderer ? renderer.toneMapping : THREE.NoToneMapping;
  if (tm === THREE.AgXToneMapping) return agx;
  if (tm === THREE.NeutralToneMapping) return neutral;
  return linear;
}

/**
 * Linear scene colour whose display (through the active curve) best matches the sRGB hex.
 * Gauss-Newton in log space with a numeric Jacobian; colours outside the curve's gamut land on
 * the nearest reachable one.
 */
export function displayToScene(hex, renderer, out = new THREE.Color()) {
  const fwd = forwardFor(renderer);
  const tc = new THREE.Color(hex);
  const t = [srgbEncode(tc.r), srgbEncode(tc.g), srgbEncode(tc.b)];
  const x = t.map((s) => Math.log(Math.max(srgbDecode(s), 1e-3)));
  const f0 = [0, 0, 0];
  const f1 = [0, 0, 0];
  const lin = [0, 0, 0];
  const J = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  const e = 1e-3;
  for (let it = 0; it < 60; it++) {
    for (let i = 0; i < 3; i++) lin[i] = Math.exp(x[i]);
    fwd(lin, f0);
    const r0 = f0[0] - t[0], r1 = f0[1] - t[1], r2 = f0[2] - t[2];
    if (r0 * r0 + r1 * r1 + r2 * r2 < 1e-9) break;
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 3; i++) lin[i] = Math.exp(x[i] + (i === j ? e : 0));
      fwd(lin, f1);
      for (let i = 0; i < 3; i++) J[i * 3 + j] = (f1[i] - f0[i]) / e;
    }
    // Solve (J^T J + l I) s = J^T r
    const l = 1e-5;
    const A = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    const bv = [0, 0, 0];
    const rr = [r0, r1, r2];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        let s = 0;
        for (let k = 0; k < 3; k++) s += J[k * 3 + i] * J[k * 3 + j];
        A[i * 3 + j] = s + (i === j ? l : 0);
      }
      let s = 0;
      for (let k = 0; k < 3; k++) s += J[k * 3 + i] * rr[k];
      bv[i] = s;
    }
    const det =
      A[0] * (A[4] * A[8] - A[5] * A[7]) - A[1] * (A[3] * A[8] - A[5] * A[6]) + A[2] * (A[3] * A[7] - A[4] * A[6]);
    if (Math.abs(det) < 1e-14) break;
    const inv = [
      (A[4] * A[8] - A[5] * A[7]) / det, (A[2] * A[7] - A[1] * A[8]) / det, (A[1] * A[5] - A[2] * A[4]) / det,
      (A[5] * A[6] - A[3] * A[8]) / det, (A[0] * A[8] - A[2] * A[6]) / det, (A[2] * A[3] - A[0] * A[5]) / det,
      (A[3] * A[7] - A[4] * A[6]) / det, (A[1] * A[6] - A[0] * A[7]) / det, (A[0] * A[4] - A[1] * A[3]) / det,
    ];
    for (let i = 0; i < 3; i++) {
      const s = inv[i * 3] * bv[0] + inv[i * 3 + 1] * bv[1] + inv[i * 3 + 2] * bv[2];
      x[i] = Math.min(4.1, Math.max(-9, x[i] - Math.max(-1, Math.min(1, s))));
    }
  }
  return out.setRGB(Math.exp(x[0]), Math.exp(x[1]), Math.exp(x[2]), THREE.LinearSRGBColorSpace);
}
