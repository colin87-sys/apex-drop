// APEX DROP next — deterministic 2D noise for the terrain shell (WS3).
//
// Pure functions, no allocation. Gradient noise with a hashed gradient table, fBm, ridged
// multifractal and a smooth terrace helper. Shared by the height functions (heights.js) and the
// load-time texture bakers (material.js). Node generators in tools/envgen/ have their own copy.

const GRAD_N = 256;
const GX = new Float32Array(GRAD_N);
const GY = new Float32Array(GRAD_N);
for (let i = 0; i < GRAD_N; i++) {
  const a = (i / GRAD_N) * Math.PI * 2 + 0.37;
  GX[i] = Math.cos(a);
  GY[i] = Math.sin(a);
}

export function hash2i(ix, iy) {
  let h = (Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return h >>> 0;
}

/** White noise in [0,1) for an integer lattice point. */
export function hash01(ix, iy) {
  return (hash2i(ix, iy) & 0xffffff) / 0x1000000;
}

/** Gradient noise in roughly [-1, 1]. */
export function gnoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const h00 = hash2i(ix, iy) & 255;
  const h10 = hash2i(ix + 1, iy) & 255;
  const h01 = hash2i(ix, iy + 1) & 255;
  const h11 = hash2i(ix + 1, iy + 1) & 255;
  const d00 = GX[h00] * fx + GY[h00] * fy;
  const d10 = GX[h10] * (fx - 1) + GY[h10] * fy;
  const d01 = GX[h01] * fx + GY[h01] * (fy - 1);
  const d11 = GX[h11] * (fx - 1) + GY[h11] * (fy - 1);
  const a = d00 + (d10 - d00) * ux;
  const b = d01 + (d11 - d01) * ux;
  return (a + (b - a) * uy) * 1.414;
}

/** fBm of gradient noise, roughly [-1, 1]. Octaves are rotated to hide lattice alignment. */
export function fbm(x, y, oct = 4, lac = 2.03, gain = 0.5) {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += gnoise(x, y) * amp;
    norm += amp;
    amp *= gain;
    const nx = x * 0.8 - y * 0.6;
    const ny = x * 0.6 + y * 0.8;
    x = nx * lac + 17.3;
    y = ny * lac - 9.1;
  }
  return sum / norm;
}

/** Ridged multifractal in [0, 1]: sharp crests, used for ridges, outcrops and spires. */
export function ridged(x, y, oct = 4, lac = 2.1, gain = 0.55) {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let prev = 1;
  for (let i = 0; i < oct; i++) {
    let n = 1 - Math.abs(gnoise(x, y));
    n *= n;
    sum += n * amp * prev;
    norm += amp;
    prev = Math.min(1, n * 1.6);
    amp *= gain;
    const nx = x * 0.8 - y * 0.6;
    const ny = x * 0.6 + y * 0.8;
    x = nx * lac + 5.7;
    y = ny * lac + 13.1;
  }
  return sum / norm;
}

export function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function clamp(x, a, b) {
  return x < a ? a : x > b ? b : x;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Soft terrace: flat treads, steep risers. sharp in [0,1]. */
export function terrace(h, step, sharp = 0.8) {
  const k = h / step;
  const f = Math.floor(k);
  const t = k - f;
  const e = smoothstep(0.5 - 0.5 * (1 - sharp), 0.5 + 0.5 * (1 - sharp), t);
  return (f + lerp(t, e, sharp)) * step;
}
