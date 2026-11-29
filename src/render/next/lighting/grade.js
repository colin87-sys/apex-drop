// APEX DROP next — CPU mirror of the final pass's display transform (owned by WS2).
//
// sky/ authors its colours display-referred and inverts the active display curve at load
// (sky/tonemap.js setDisplayCurve). The post chain tone-maps and grades on its own (the renderer
// runs with NoToneMapping), so we hand the sky a per-biome forward function that matches the
// FINAL shader in post.js: exposure -> parametric Neutral (white point) -> split tone -> saturation -> gamma
// 2.2 -> contrast/pivot -> gain/lift -> per-channel gamma. Bloom, clarity and vignette are local
// effects and left out. Load-time only (the sky caches compiled colours per biome).

const LUMA = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const sat01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => x * x * (3 - 2 * x);

/** Luma-normalised tint (linear Color), mixed toward white by (1 - amt), into out[3]. */
export function tintArr(out, col, amt) {
  const l = Math.max(1e-4, LUMA(col.r, col.g, col.b));
  out[0] = 1 + (col.r / l - 1) * amt;
  out[1] = 1 + (col.g / l - 1) * amt;
  out[2] = 1 + (col.b / l - 1) * amt;
  return out;
}

/** Neutral curve value of a peak (for the white-point normalisation). */
export function neutralPeak(peak, start) {
  if (peak < start) return peak;
  const d = 1 - start;
  return 1 - (d * d) / (peak + d - start);
}

function neutral(c, start, desat, white) {
  const x = Math.min(c[0], c[1], c[2]);
  const off = x < 0.08 ? x - 6.25 * x * x : 0.04;
  c[0] -= off; c[1] -= off; c[2] -= off;
  const peak = Math.max(c[0], c[1], c[2]);
  if (peak < start) return c;
  const d = 1 - start;
  const np = 1 - (d * d) / (peak + d - start);
  const s = np / peak;
  let g = 1 - 1 / (desat * Math.max(Math.min(peak, white) - np, 0) + 1);
  const t = Math.min(1, Math.max(0, (peak - white * 3) / (white * 13)));
  g = Math.max(g, t * t * (3 - 2 * t));
  for (let i = 0; i < 3; i++) c[i] = c[i] * s + (np - c[i] * s) * g;
  return c;
}

/**
 * Forward display function for compiled lighting params p (see lighting/index.js compile()):
 * fn(linearRGB[3], out[3]) -> display RGB 0..1 (what the canvas shows).
 */
export function makeDisplayCurve(p) {
  const st = tintArr([0, 0, 0], p.shadowTint, p.shadowAmt);
  const ht = tintArr([0, 0, 0], p.highTint, p.highAmt);
  const c = [0, 0, 0];
  const wn = 1 / neutralPeak(p.white, p.tone[0]);
  return (lin, out) => {
    for (let i = 0; i < 3; i++) c[i] = Math.max(0, lin[i] * p.exposure);
    neutral(c, p.tone[0], p.tone[1], p.white);
    for (let i = 0; i < 3; i++) c[i] = sat01(c[i] * wn);
    let l = LUMA(c[0], c[1], c[2]);
    const hw = smooth(sat01(l / Math.max(p.balance * 2, 1e-3)));
    for (let i = 0; i < 3; i++) c[i] *= st[i] + (ht[i] - st[i]) * hw;
    l = LUMA(c[0], c[1], c[2]);
    for (let i = 0; i < 3; i++) {
      let v = Math.max(c[i] * 0.25, l + (c[i] - l) * p.saturation);
      v = Math.pow(v, 1 / 2.2);
      const pv = p.pivot;
      v = v < pv
        ? pv * Math.pow(sat01(v / pv), p.contrast)
        : 1 - (1 - pv) * Math.pow(sat01((1 - v) / (1 - pv)), p.contrast);
      v = v * p.gain[i] + p.lift[i] * (1 - v);
      v = Math.pow(Math.max(v, 0), 1 / p.gamma[i]);
      out[i] = sat01(v);
    }
    return out;
  };
}
