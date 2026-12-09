import { fetchBinary } from './textures.js';
// PEAK PARK AAA look: the terrain shadow baked offline at 1.5 m as a SIGNED margin (PLAN.md 2.3, PLAN_REV2.md R2.3.3; owner: WP2).
// Today's runtime field (terrainShadow.js) stores max(ceiling - ground, 0) on a 3 m grid, blurred: the zero clamp makes the lit/shadow edge the
// boundary of a 0/positive field, so the bilinear filter draws it as the grid (3 m stair steps on every kicker wall). Here the field keeps its sign:
// m = (upwind ceiling - ground + half a row's drop), clamped to [LO, HI] m, NOT clamped at zero and NOT blurred, so the shadow edge is the bilinearly interpolated zero
// crossing of a smooth field and lands between texels. Shader decode (snowMaterial.js, define JJ_TSHADOW_SIGNED):
//   m = tex * (HI - LO) + LO;  lit = 1 - smoothstep(-0.05, 0.20 + 0.08 * max(m, 0), m)
// Pure compute (Node: tools/peakpark/bake-tshadow.mjs, tests/peakSnow.test.mjs) plus the browser loader. The file is tiny-headed binary:
//   bytes 0-3 'TSH2', u32 version 1, u32 nx, u32 nz, f32 cell, f32 x0 z0 x1 z1, f32 sun x y z, f32 lo, f32 hi, (64-byte header, little endian), R8 data.
export const TSHADOW_SIGNED = { LO: -4, HI: 12, MAGIC: 0x32485354, VERSION: 1, HEADER: 64 }; // 'TSH2'

/** Signed terrain shadow margin. groundAt(px, pz) -> y; rect { x0, z0, x1, z1 } park m; sun [x, y, z] unit, park axes (toward the sun).
 *  ss: ground samples per cell side (box mean). Returns { data: Uint8Array (row j = pz z0 + (j + 0.5) cell, column i = px x0 + (i + 0.5) cell), nx, nz, cell, rect, encoding: 'signed', lo, hi }. */
export function computeSignedTShadow(groundAt, rect, sun, cell = 1.5, ss = 1) {
  const { LO, HI } = TSHADOW_SIGNED;
  const nx = Math.ceil((rect.x1 - rect.x0) / cell), nz = Math.ceil((rect.z1 - rect.z0) / cell);
  const G = new Float32Array(nx * nz), S = new Float32Array(nx * nz), U = new Float32Array(nx * nz);
  // the ground as each cell's mean (ss x ss samples): a wall's foot then lands at its true sub-cell position instead of snapping to a cell, so the
  // shadow it throws keeps a straight edge across the grid
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    let g = 0;
    for (let b = 0; b < ss; b++) for (let a = 0; a < ss; a++) g += groundAt(rect.x0 + (i + (a + 0.5) / ss) * cell, rect.z0 + (j + (b + 0.5) / ss) * cell);
    G[j * nx + i] = g / (ss * ss);
  }
  const hl = Math.hypot(sun[0], sun[2]), hx = sun[0] / hl, hz = sun[2] / hl, tanE = sun[1] / hl;
  // sweep in sun order: each row reads the row one step toward the sun, shifted sideways by the sun's x drift (as terrainShadow.js)
  const dz = Math.sign(hz) || 1, drop = (cell / Math.abs(hz)) * tanE, shift = hx / Math.abs(hz);
  const jStart = dz > 0 ? nz - 1 : 0, jEnd = dz > 0 ? -1 : nz;
  for (let j = jStart; j !== jEnd; j -= dz) {
    const ju = j + dz;
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i, g = G[k];
      let up = -1e9;
      if (ju >= 0 && ju < nz) {
        const fx = Math.min(nx - 1, Math.max(0, i + shift)), i0 = Math.floor(fx), i1 = Math.min(nx - 1, i0 + 1), t = fx - i0;
        up = S[ju * nx + i0] * (1 - t) + S[ju * nx + i1] * t - drop;
      } else up = g - 1e3; // the edge toward the sun: open sky
      U[k] = up;
      S[k] = up > g ? up : g;
    }
  }
  const data = new Uint8Array(nx * nz), span = HI - LO;
  for (let k = 0; k < data.length; k++) {
    // biased by half a row's drop: the sweep starts each wall's ceiling at its front cell's centre, on average half a cell behind its true foot
    const m = Math.min(HI, Math.max(LO, U[k] - G[k] + 0.5 * drop));
    data[k] = Math.round(((m - LO) / span) * 255);
  }
  return { data, nx, nz, cell, rect, encoding: 'signed', lo: LO, hi: HI };
}

/** The file bytes for a bake (header + data). */
export function encodeTShadow(ts, sun) {
  const { MAGIC, VERSION, HEADER } = TSHADOW_SIGNED;
  const buf = new ArrayBuffer(HEADER + ts.data.length), dv = new DataView(buf);
  dv.setUint32(0, MAGIC, true); dv.setUint32(4, VERSION, true); dv.setUint32(8, ts.nx, true); dv.setUint32(12, ts.nz, true);
  const f = [ts.cell, ts.rect.x0, ts.rect.z0, ts.rect.x1, ts.rect.z1, sun[0], sun[1], sun[2], ts.lo, ts.hi];
  f.forEach((v, n) => dv.setFloat32(16 + n * 4, v, true));
  new Uint8Array(buf, HEADER).set(ts.data);
  return new Uint8Array(buf);
}

/** Parse the file; null when it is not ours. */
export function decodeTShadow(bytes) {
  const { MAGIC, VERSION, HEADER } = TSHADOW_SIGNED;
  if (!bytes || bytes.byteLength < HEADER) return null;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dv.getUint32(0, true) !== MAGIC || dv.getUint32(4, true) !== VERSION) return null;
  const nx = dv.getUint32(8, true), nz = dv.getUint32(12, true), F = (n) => dv.getFloat32(16 + n * 4, true);
  if (bytes.byteLength !== HEADER + nx * nz) return null;
  return {
    nx, nz, cell: F(0), rect: { x0: F(1), z0: F(2), x1: F(3), z1: F(4) }, sun: [F(5), F(6), F(7)], lo: F(8), hi: F(9),
    data: new Uint8Array(bytes.buffer, bytes.byteOffset + HEADER, nx * nz), encoding: 'signed',
  };
}

/** Does a decoded header match the scene's rect and sun (float32 tolerance)? */
export function tshadowMatches(h, rect, sun) {
  const near = (a, b, e) => Math.abs(a - b) <= e;
  return !!h && near(h.rect.x0, rect.x0, 0.01) && near(h.rect.z0, rect.z0, 0.01) && near(h.rect.x1, rect.x1, 0.01) && near(h.rect.z1, rect.z1, 0.01)
    && near(h.sun[0], sun[0], 1e-4) && near(h.sun[1], sun[1], 1e-4) && near(h.sun[2], sun[2], 1e-4);
}

// the encoding now in SHARED.uTShadow: 'signed' after a baked file loaded, else null (lookScene.js computed today's field). The snow material is
// created after the shadow (lookScene.js order) and reads this once to pick its decode (a define, set before the first compile).
let loaded = null;
export const tshadowEncoding = () => loaded;

/** Load the baked terrain shadow. rect: { x0, z0, x1, z1 } (park m); sun: [x, y, z] (park axes, toward the sun).
 *  Resolves to { data: Uint8Array R8 (signed margin, see above), nx, nz, cell, encoding: 'signed', lo, hi } when the file's header matches rect and
 *  sun, else null (lookScene.js then computes today's unsigned field at run time, and the material keeps today's decode). */
export async function loadPeakTShadow({ rect, sun, url } = {}) {
  loaded = null;
  try {
    const h = decodeTShadow(new Uint8Array(await fetchBinary(url))); // (throws on a 404: caught below, runtime field)
    if (!tshadowMatches(h, rect, sun)) { console.warn('peak tshadow: baked header does not match the scene (re-run tools/peakpark/bake-tshadow.mjs); computing at run time'); return null; }
    loaded = 'signed';
    return h;
  } catch { return null; }
}
