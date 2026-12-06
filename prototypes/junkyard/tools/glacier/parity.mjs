// Glacier parity: the built map against feature_spec.json (PLAN section 10). One row per record and check:
//   { id, cls, check, quantity, spec, built, diff, tol, pass, gated, approx, note }
// `gated: false` rows are reported, not gated (the spec says so: curvature of placeholders, take-off angle of placeholders).
// The built values are measured by probing the engine's own surface (groundAt, the profile shapes, the rail paths), so
// the check does not read back its own input where the surface can be probed. Needs JJ_MAP=glacier set before import.
//   import { runParity } from './parity.mjs'; const { rows, summary } = await runParity();
import fs from 'node:fs';
import crypto from 'node:crypto';

const DEG = Math.PI / 180;
const dataDir = new URL('../../src/park/layout/glacier/data/', import.meta.url);
export const SPEC = JSON.parse(fs.readFileSync(new URL('feature_spec.json', dataDir), 'utf8'));
const PACK = JSON.parse(fs.readFileSync(new URL('pk_pack_bins.json', dataDir), 'utf8'));
// feature_spec.json v3 terrain.source_native.sample_sha256 (D1: the native raster at x0 2199.21875)
const NATIVE_SHA = '66e026e670d956e725ce3c33edbcc5db304212046e4518e93c0aa7d9facaed02';
const hyp = Math.hypot;
const stat = (a) => { const s = [...a].sort((x, y) => x - y); const n = s.length; return { n, rms: Math.sqrt(a.reduce((t, v) => t + v * v, 0) / n), p99: s[Math.floor(0.99 * (n - 1))], max: s[n - 1] }; };

export async function runParity(opts = {}) {
  process.env.JJ_MAP = 'glacier';
  const L = { ...(await import('../../src/park/layout.js')), ...(await import('../../src/park/layout/glacier/index.js')) };
  const T = await import('../../src/park/terrain.js');
  const H = await import('../../src/park/heightfield.js');
  const Rl = await import('../../src/park/rails.js');
  const { ZONE } = {};
  void ZONE;
  const Y0 = H.HF.y0, BEAR = SPEC.terrain.frame.bearing_deg;
  const rows = [];
  const add = (r) => { const diff = r.diff ?? (typeof r.spec === 'number' && typeof r.built === 'number' ? Math.abs(r.built - r.spec) : null); rows.push({ gated: true, approx: false, note: '', ...r, diff, pass: r.pass ?? (diff !== null && diff <= r.tol + 1e-9) }); };
  const REC = Object.fromEntries(SPEC.features.map((f) => [f.id, f]));
  const KB = Object.fromEntries(L.KICKERS.map((k) => [k.id, k]));
  const PB = Object.fromEntries(L.PROFILES.map((p) => [p.id, p]));
  const man = Object.fromEntries(L.MANIFEST.map((m) => [m.id, m]));
  const rotOf = (h) => ((((h - BEAR) + 180) % 360 + 360) % 360) - 180;
  const base = T.baseAt;
  /** the spec's terrain-derived numbers (lip above the heightmap, landings) were measured on the bilinear reading of the 2 m grid (PLAN AD4), so those checks probe it with the switch set to bilinear */
  const baseBil = (x, z) => { const o = H.HF_CFG.INTERP; H.HF_CFG.INTERP = 'bilinear'; try { return T.baseAt(x, z); } finally { H.HF_CFG.INTERP = o; } };

  // ------------------------------------------------------------------ terrain
  const S = H.samples(), NX = H.HF.nx, NZ = H.HF.nz, SC = H.HF.scale, tmp = [0, 0];
  {
    // P1: at every stored sample inside the bounds
    let n = 0, worst = 0;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const x = H.HF.x0 + i * H.HF.spacing, z = H.HF.z0 + j * H.HF.spacing;
      H.worldToMap(x, z, tmp);
      if (!T.insideLimits(tmp[0], tmp[1], -2)) continue;
      const d = Math.abs(base(tmp[0], tmp[1]) + Y0 - S[j * NX + i] * SC);
      if (d > worst) worst = d;
      n++;
    }
    add({ id: 'terrain', cls: 'TERRAIN', check: 'P1', quantity: `baseAt at ${n} stored samples inside the bounds (max error)`, spec: 0, built: worst, tol: 0.002 });
    // P1b: random points against bilinear of the data
    let seed = 12345;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const e = [];
    for (let k = 0; k < 200000; k++) {
      const px = -700 + rnd() * 1000, pz = -90 + rnd() * 1820;
      if (!T.insideLimits(px, pz, -3)) { k--; continue; }
      H.mapToWorld(px, pz, tmp);
      const fx = (tmp[0] - H.HF.x0) / H.HF.spacing, fz = (tmp[1] - H.HF.z0) / H.HF.spacing, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
      const a = S[j * NX + i], b = S[j * NX + i + 1], c = S[(j + 1) * NX + i], d = S[(j + 1) * NX + i + 1];
      const bil = (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * SC;
      e.push(Math.abs(base(px, pz) + Y0 - bil));
    }
    const st = stat(e);
    add({ id: 'terrain', cls: 'TERRAIN', check: 'P1b', quantity: 'baseAt against bilinear of the data, 200,000 random points: rms', spec: 0, built: st.rms, tol: 0.06 });
    add({ id: 'terrain', cls: 'TERRAIN', check: 'P1b', quantity: '... p99', spec: 0, built: st.p99, tol: 0.25 });
    add({ id: 'terrain', cls: 'TERRAIN', check: 'P1b', quantity: '... max', spec: 0, built: st.max, tol: 1.2 });
    // P1d: the hash
    const sha = crypto.createHash('sha256').update(Buffer.from(S.buffer, S.byteOffset, S.byteLength)).digest('hex');
    add({ id: 'terrain', cls: 'TERRAIN', check: 'P1d', quantity: 'sha256 of the decoded samples', spec: NATIVE_SHA.slice(0, 12), built: sha.slice(0, 12), diff: 0, tol: 0, pass: sha === NATIVE_SHA && H.HF.x0 === 2199.21875 && H.HF.spacing === 0.9765625 });
    // P1c: groundAt against an independent bicubic of the data on a 4 m grid, outside feature footprints + 2 m
    const cr = (p0, p1, p2, p3, t) => p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
    const bic = (x, z) => {
      const fx = (x - H.HF.x0) / H.HF.spacing, fz = (z - H.HF.z0) / H.HF.spacing, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
      const col = [];
      for (let r = -1; r <= 2; r++) { const row = (j + r) * NX; col.push(cr(S[row + i - 1], S[row + i], S[row + i + 1], S[row + i + 2], u)); }
      return cr(col[0], col[1], col[2], col[3], v) * SC;
    };
    const e2 = [];
    let skipped = 0;
    for (let pz = -90; pz <= 1730; pz += 4) for (let px = -730; px <= 330; px += 4) {
      if (!T.insideLimits(px, pz, -3)) continue;
      if (T.shapesAt(px, pz) > 0 || nearShape(px, pz)) { skipped++; continue; }
      H.mapToWorld(px, pz, tmp);
      e2.push(Math.abs(T.groundAt(px, pz) + Y0 - bic(tmp[0], tmp[1])));
    }
    const s2 = stat(e2);
    add({ id: 'terrain', cls: 'TERRAIN', check: 'P1c', quantity: `groundAt against the data (independent bicubic), ${e2.length} grid points outside footprints: rms`, spec: 0, built: s2.rms, tol: 0.02 });
    add({ id: 'terrain', cls: 'TERRAIN', check: 'P1c', quantity: '... max', spec: 0, built: s2.max, tol: 0.10 });
  }
  function nearShape(px, pz) {
    for (let dz = -2; dz <= 2; dz += 2) for (let dx = -2; dx <= 2; dx += 2) if (T.shapesAt(px + dx, pz + dz) > 0) return true;
    return false;
  }
  void nearShape;

  const out = { rows, add, L, T, H, Rl, SPEC, REC, KB, PB, man, rotOf, base, baseBil, PACK, Y0, DEG, stat };
  const { checkKickers } = await import('./parity-kickers.mjs');
  await checkKickers(out);
  const more = ['parity-rails.mjs', 'parity-rest.mjs'];
  for (const f of more) {
    if (!fs.existsSync(new URL(f, import.meta.url))) continue;
    const m = await import('./' + f);
    await m.check(out);
  }
  // stamps and manifest
  const summary = summarize(rows, L.MANIFEST);
  return { rows, summary, manifest: L.MANIFEST };
}

function summarize(rows, manifest) {
  const byCheck = {};
  for (const r of rows) { const k = r.check; (byCheck[k] ||= { rows: 0, pass: 0, fail: 0, notGated: 0 }); const c = byCheck[k]; c.rows++; if (!r.gated) c.notGated++; else if (r.pass) c.pass++; else c.fail++; }
  return { byCheck, failed: rows.filter((r) => r.gated && !r.pass), total: rows.length, manifest: manifest.length };
}
