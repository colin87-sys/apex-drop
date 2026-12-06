// Glacier parity: the built map against feature_spec.json v3 (PLAN section 10). One row per record and check:
//   { id, cls, check, quantity, spec, built, diff, tol, pass, gated, approx, note }
// Built values are probed on the engine's own surfaces (baseAt, groundAt, meshTopOf, patchTopOf, the rail paths, the tile worker's
// vertices, the built lists), at the points the spec gives in metres. Tolerances are absolute and are never loosened for a failing row; a
// row that fails for a cause in the spec's own reference is listed in tests/fixtures/glacier-known-parity-failures.json with its reason.
// Needs JJ_MAP=glacier (set here before the imports).  import { runParity } from './parity.mjs'; const { rows, summary, manifest } = await runParity();
import fs from 'node:fs';
import crypto from 'node:crypto';
import { readNpz } from './npz.mjs';

const dataDir = new URL('../../src/park/layout/glacier/data/', import.meta.url);
export const SPEC = JSON.parse(fs.readFileSync(new URL('feature_spec.json', dataDir), 'utf8'));
export const NPZ_PATH = process.env.GLACIER_GEOM_NPZ || '/mnt/project-files/glacier-faithful/feature_spec_geom.npz';
const NATIVE_SHA = SPEC.terrain.source_native.sample_sha256, SHA_2M = SPEC.terrain.source_2m.sample_sha256;
const stat = (a) => { const s = [...a].sort((x, y) => x - y); const n = s.length; return { n, rms: Math.sqrt(a.reduce((t, v) => t + v * v, 0) / n), p99: s[Math.floor(0.99 * (n - 1))], max: s[n - 1], median: s[Math.floor((n - 1) / 2)], p90: s[Math.floor(0.9 * (n - 1))] }; };

export async function runParity(opts = {}) {
  process.env.JJ_MAP = 'glacier';
  const L = { ...(await import('../../src/park/layout.js')), ...(await import('../../src/park/layout/glacier/index.js')) };
  const T = await import('../../src/park/terrain.js');
  const H = await import('../../src/park/heightfield.js');
  const Rl = await import('../../src/park/rails.js');
  const geom = fs.existsSync(NPZ_PATH) ? readNpz(NPZ_PATH) : null;
  const Y0 = H.HF.y0, DEG = Math.PI / 180;
  const rows = [];
  const add = (r) => { const diff = r.diff ?? (typeof r.spec === 'number' && typeof r.built === 'number' ? Math.abs(r.built - r.spec) : null); rows.push({ gated: true, approx: false, note: '', ...r, diff, pass: r.pass ?? (diff !== null && diff <= r.tol + 1e-9) }); };
  const REC = Object.fromEntries(SPEC.features.map((f) => [f.id, f]));
  const man = Object.fromEntries(L.MANIFEST.map((m) => [m.id, m]));
  const S = H.samples(), NX = H.HF.nx, NZ = H.HF.nz, SC = H.HF.scale, tmp = [0, 0];

  // ------------------------------------------------------------------ terrain
  {
    // P1: at every stored sample inside the bounds
    let n = 0, worst = 0;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      H.worldToMap(H.HF.x0 + i * H.HF.spacing, H.HF.z0 + j * H.HF.spacing, tmp);
      if (!T.insideLimits(tmp[0], tmp[1], -2)) continue;
      const d = Math.abs(T.baseAt(tmp[0], tmp[1]) + Y0 - S[j * NX + i] * SC);
      if (d > worst) worst = d;
      n++;
    }
    add({ id: 'terrain', cls: 'TERRAIN', check: 'P1', quantity: `baseAt at ${n} stored samples inside the bounds (max error)`, spec: 0, built: worst, tol: 0.002 });
    // P1b: 200,000 fixed random points against the two-triangle reading of the data (the diagonal from sample (i, j) to (i + 1, j + 1)) and the bilinear one
    let seed = 12345;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const eTri = [], eBil = [];
    for (let k = 0; k < 200000; k++) {
      const px = -700 + rnd() * 1000, pz = -90 + rnd() * 1820;
      if (!T.insideLimits(px, pz, -3)) { k--; continue; }
      H.mapToWorld(px, pz, tmp);
      const fx = (tmp[0] - H.HF.x0) / H.HF.spacing, fz = (tmp[1] - H.HF.z0) / H.HF.spacing, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
      const a = S[j * NX + i], b = S[j * NX + i + 1], c = S[(j + 1) * NX + i], d = S[(j + 1) * NX + i + 1];
      const tri = (u >= v ? a + (b - a) * u + (d - b) * v : a + (c - a) * v + (d - c) * u) * SC;
      const bil = (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * SC;
      const y = T.baseAt(px, pz) + Y0;
      eTri.push(Math.abs(y - tri)); eBil.push(Math.abs(y - bil));
    }
    const st = stat(eTri), sb = stat(eBil);
    add({ id: 'terrain', cls: 'TERRAIN', check: 'P1b', quantity: 'baseAt against the two-triangle reading, 200,000 fixed random points: rms', spec: 0, built: st.rms, tol: 0.03 });
    add({ id: 'terrain', cls: 'TERRAIN', check: 'P1b', quantity: '... p99 (two-triangle reading)', spec: 0, built: st.p99, tol: 0.12 });
    add({ id: 'terrain', cls: 'TERRAIN', check: 'P1b', quantity: '... max (two-triangle reading)', spec: 0, built: st.max, tol: 1.0 });
    add({ id: 'terrain', cls: 'TERRAIN', check: 'P1b', quantity: 'baseAt against the bilinear reading (the engine\'s own, D5): rms', spec: 0, built: sb.rms, tol: 1e-4, note: 'reported with the plan\'s tolerance replaced by the float noise: the build reads bilinear', gated: false });
    // P1c: groundAt against baseAt on a 4 m grid over the band, outside every mesh, patch and rail footprint + 2 m
    let worstC = 0, nC = 0;
    for (let pz = -130; pz <= 1740; pz += 4) for (let px = -740; px <= 340; px += 4) {
      if (!T.insideLimits(px, pz, -1)) continue;
      let near = false;
      for (let dz = -2; dz <= 2 && !near; dz += 2) for (let dx = -2; dx <= 2; dx += 2) if (T.shapesAt(px + dx, pz + dz) > 0 || T.featureDistance(px + dx, pz + dz) < 2) { near = true; break; }
      if (near) continue;
      worstC = Math.max(worstC, Math.abs(T.groundAt(px, pz) - T.baseAt(px, pz))); nC++;
    }
    add({ id: 'terrain', cls: 'TERRAIN', check: 'P1c', quantity: `groundAt against baseAt, ${nC} points of a 4 m grid outside every footprint + 2 m: max (m)`, spec: 0, built: worstC, tol: 0.001 });
    // P1d: the hashes, the origin and the spacing
    const sha = (a) => crypto.createHash('sha256').update(Buffer.from(a.buffer, a.byteOffset, a.byteLength)).digest('hex');
    add({ id: 'terrain', cls: 'TERRAIN', check: 'P1d', quantity: 'sha256 of the decoded native samples', spec: NATIVE_SHA.slice(0, 12), built: sha(S).slice(0, 12), diff: 0, tol: 0, pass: sha(S) === NATIVE_SHA });
    const two = new Uint16Array(Math.ceil(NZ / 2) * Math.ceil(NX / 2));
    { let k = 0; for (let j = 0; j < NZ; j += 2) for (let i = 0; i < NX; i += 2) two[k++] = S[j * NX + i]; }
    add({ id: 'terrain', cls: 'TERRAIN', check: 'P1d', quantity: 'sha256 of decoded[::2, ::2]', spec: SHA_2M.slice(0, 12), built: sha(two).slice(0, 12), diff: 0, tol: 0, pass: sha(two) === SHA_2M });
    add({ id: 'terrain', cls: 'TERRAIN', check: 'P1d', quantity: 'HF.x0 and HF.spacing', spec: 2199.21875, built: H.HF.x0, tol: 0, pass: H.HF.x0 === 2199.21875 && H.HF.spacing === 0.9765625 });
    // P1e: registration: the 505 fence posts
    const dz = [];
    for (const f of SPEC.features.filter((r) => r.cls === 'FENCE')) for (const [x, y, z] of f.posts) { H.worldToMap(x, z, tmp); dz.push(Math.abs(y - (T.baseAt(tmp[0], tmp[1]) + Y0))); }
    const sp = stat(dz);
    add({ id: 'terrain', cls: 'TERRAIN', check: 'P1e', quantity: `${dz.length} fence posts: median |post y - terrain| (m)`, spec: 0, built: sp.median, tol: 0.02 });
    add({ id: 'terrain', cls: 'TERRAIN', check: 'P1e', quantity: `${dz.length} fence posts: p90 (m)`, spec: 0, built: sp.p90, tol: 0.05 });
  }

  // ------------------------------------------------------------------ P2: the drawn mesh (the tile builders' own vertices)
  {
    const B = await import('../../src/render/tilebuild.js');
    const worstOf = (a, skirt) => {
      let sum = 0, n = 0;
      for (let v = 0; v < a.vertices; v++) {
        const x = a.position[v * 3], y = a.position[v * 3 + 1], pz = -a.position[v * 3 + 2], d = T.groundAt(x, pz) - y;
        if (d > skirt) continue; // a skirt vertex
        sum += d * d; n++;
      }
      return { rms: Math.sqrt(sum / Math.max(1, n)), n };
    };
    const TILES = [[-64, 0], [0, 64], [-192, 320], [-64, 448], [0, 576], [-64, 640], [-128, 1216], [-256, 1152], [-320, 1344], [-64, 1536], [0, 128], [-128, 960]];
    let sum = 0, n = 0;
    for (const [x, z] of TILES) { const w = worstOf(B.runToEnd(B.buildTile(x, z)), 1); sum += w.rms * w.rms * w.n; n += w.n; }
    add({ id: 'tiles', cls: 'DRAWN', check: 'P2', quantity: `level-0 tile vertices on ${TILES.length} fixed tiles (${n}) against groundAt: rms (m)`, spec: 0, built: Math.sqrt(sum / n), tol: 0.05 });
    let fs2 = 0, fn = 0;
    for (const [x, z] of [[-1024, 256], [512, 768], [-768, 1536]]) { const w = worstOf(B.runToEnd(B.buildCoarse(2, x, z, B.FAR_BLOCK)), 6); fs2 += w.rms * w.rms * w.n; fn += w.n; }
    add({ id: 'tiles', cls: 'DRAWN', check: 'P2', quantity: `far block vertices (${fn}) against groundAt: rms (m)`, spec: 0, built: Math.sqrt(fs2 / fn), tol: 0.20 });
  }

  const out = { rows, add, L, T, H, Rl, SPEC, REC, man, Y0, DEG, stat, geom, tmp };
  const { checkKickers } = await import('./parity-kickers.mjs');
  await checkKickers(out);
  const { checkShapes } = await import('./parity-shapes.mjs');
  await checkShapes(out);
  const { checkRails } = await import('./parity-rails.mjs');
  await checkRails(out);
  const { check } = await import('./parity-rest.mjs');
  await check(out);
  if (!opts.noOverlay) {
    const { runOverlay } = await import('./overlay.mjs');
    out.overlay = await runOverlay(out, { png: opts.png || null });
    for (const r of out.overlay.rows) add(r);
  }
  const summary = summarize(rows, L.MANIFEST);
  return { rows, summary, manifest: L.MANIFEST, overlay: out.overlay };
}

function summarize(rows, manifest) {
  const byCheck = {};
  for (const r of rows) { const k = r.check; (byCheck[k] ||= { rows: 0, pass: 0, fail: 0, notGated: 0 }); const c = byCheck[k]; c.rows++; if (!r.gated) c.notGated++; else if (r.pass) c.pass++; else c.fail++; }
  return { byCheck, failed: rows.filter((r) => r.gated && !r.pass), total: rows.length, manifest: manifest.length };
}
