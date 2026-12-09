// The real terrain of the chosen real map (Glacier or 540 INDY, realmap.js): the real heightmap, sample for sample (docs: glacier-faithful PLAN 3.3 and 7.1). Pure, no three.js.
//   decode()        base64 -> inflate -> un-planes -> un-zigzag -> 2-D prefix sum: the stored uint16 samples, lossless
//   hfAt(px, pz)    height above the lift top (py) at a map point: rotate to world, find the cell, interpolate.
//                   Bicubic Catmull-Rom (exact at every sample, continuous slope); 'tri' (two triangles per cell, diagonal from
//                   sample (i, j) to (i + 1, j + 1), the reading the fence posts fit best) and bilinear behind HF_CFG.INTERP.
// The grid stays axis-aligned in world x, z; nothing is resampled. Nothing else touches the height: no smoothing,
// no noise, no terraform. Decoding is lazy (first call), so map 1's load does not pay for it.
import { inflateZlib } from './inflate.js';
import { REAL_OR_DEFAULT } from './realmap.js';

const { HF, HF_B64 } = REAL_OR_DEFAULT;
export { HF };
// The glacier's terrain read is BILINEAR: the spec's terrain_under_lip_y (all 132 jumps) and its clearance/landing numbers were measured on it
// (v3_jumps.py h_bil; checked to 0.0007 m). 'tri' (Unity's triangle collider) leaves 6 lip rows over 0.01 m (max 0.024), 'bicubic' 16 (max 0.043).
// All three are exact at the samples (P1). The fence posts (P1e) fit tri best but all three pass.
export const HF_CFG = { ...REAL_OR_DEFAULT.cfg }; // 'bicubic' or 'tri' to compare (540 INDY: 'tri' with its diagonal, DIAG 'a' or 'b')

let S = null; // Uint16Array(nx * nz), row 0 south
export function samples() {
  if (S) return S;
  const n = HF.nx * HF.nz;
  const bin = atob(HF_B64), z = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) z[i] = bin.charCodeAt(i);
  const p = inflateZlib(z, n * 2);
  const out = new Uint16Array(n), nx = HF.nx, nz = HF.nz;
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      const zz = p[k] | (p[n + k] << 8);
      const r = (zz >>> 1) ^ -(zz & 1);
      let pred = 0;
      if (i > 0) pred += out[k - 1];
      if (j > 0) pred += out[k - nx];
      if (i > 0 && j > 0) pred -= out[k - nx - 1];
      out[k] = (pred + r) & 0xFFFF;
    }
  }
  S = out;
  return S;
}

// THREE LINES: a map built from blocks turned by quarter turns carries one diagonal per cell (a quarter turn swaps Unity's split); HF_CFG.DIAG 'mask' reads it
// from HF_CFG.MASK_B64 (deflated bytes, one per cell, 1 = diagonal 'b'). Decoded once, lazily. Every other map keeps its single diagonal.
let DM = null;
function diagMask() {
  if (DM) return DM;
  const bin = atob(HF_CFG.MASK_B64), z = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) z[i] = bin.charCodeAt(i);
  DM = new Uint8Array(inflateZlib(z, HF.nx * HF.nz));
  return DM;
}

const OX = HF.origin[0], OZ = HF.origin[1], UX = HF.u[0], UZ = HF.u[1], RX = HF.r[0], RZ = HF.r[1];
const INV = 1 / HF.spacing, SC = HF.scale;

/** World (x east, z north) of a map point. */
export const mapToWorld = (px, pz, out = [0, 0]) => { out[0] = OX + RX * px + UX * pz; out[1] = OZ + RZ * px + UZ * pz; return out; };
/** Map (px, pz) of a world point. */
export const worldToMap = (x, z, out = [0, 0]) => { const dx = x - OX, dz = z - OZ; out[0] = dx * RX + dz * RZ; out[1] = dx * UX + dz * UZ; return out; };

const NX = HF.nx, NZ = HF.nz, CI = HF.crop ? HF.crop[0] : 0, CJ = HF.crop ? HF.crop[1] : 0;
// Catmull-Rom weights (tension 0.5) for t in 0..1
const cr = (p0, p1, p2, p3, t) => p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
const _s = new Float64Array(4);

/** Raw stored sample (i east, j north) in metres, clamped to the raster. */
export function sampleAt(i, j) {
  const s = samples();
  i = i < 0 ? 0 : i >= NX ? NX - 1 : i; j = j < 0 ? 0 : j >= NZ ? NZ - 1 : j;
  return s[j * NX + i] * SC;
}

/** Elevation (m, absolute) at a world point. */
export function elevationAtWorld(x, z) {
  const s = samples();
  // (a cut map, HF.crop: its samples start at cell (CI, CJ) of the whole map's grid, whose frame it keeps; the cell and its fractions are found in the
  // whole grid, exactly as there, and only the index into the cut is shifted, so every height reads the same to the last bit)
  let fx = (x - HF.x0) * INV, fz = (z - HF.z0) * INV;
  fx = fx < CI ? CI : fx > CI + NX - 1 ? CI + NX - 1 : fx; fz = fz < CJ ? CJ : fz > CJ + NZ - 1 ? CJ + NZ - 1 : fz;
  let i = Math.floor(fx), j = Math.floor(fz);
  if (i > CI + NX - 2) i = CI + NX - 2; if (j > CJ + NZ - 2) j = CJ + NZ - 2;
  const u = fx - i, v = fz - j;
  i -= CI; j -= CJ;
  if (HF_CFG.INTERP === 'tri') {
    const k = j * NX + i, a = s[k], b = s[k + 1], c = s[k + NX], d = s[k + NX + 1];
    if (HF_CFG.DIAG === 'mask' ? diagMask()[k] === 1 : HF_CFG.DIAG === 'b') return (u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v)) * SC; // diagonal (i + 1, j) - (i, j + 1)
    return (u >= v ? a + (b - a) * u + (d - b) * v : a + (d - c) * u + (c - a) * v) * SC; // diagonal (i, j) - (i + 1, j + 1)
  }
  if (HF_CFG.INTERP === 'bilinear') {
    const k = j * NX + i, a = s[k], b = s[k + 1], c = s[k + NX], d = s[k + NX + 1];
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * SC;
  }
  for (let r = 0; r < 4; r++) {
    let jj = j + r - 1; jj = jj < 0 ? 0 : jj >= NZ ? NZ - 1 : jj;
    const row = jj * NX;
    let i0 = i - 1, i3 = i + 2; i0 = i0 < 0 ? 0 : i0; i3 = i3 >= NX ? NX - 1 : i3;
    _s[r] = cr(s[row + i0], s[row + i], s[row + i + 1], s[row + i3], u);
  }
  return cr(_s[0], _s[1], _s[2], _s[3], v) * SC;
}

/** Height above the lift top at a map point (the engine's y). */
export function hfAt(px, pz) {
  return elevationAtWorld(OX + RX * px + UX * pz, OZ + RZ * px + UZ * pz) - HF.y0;
}
