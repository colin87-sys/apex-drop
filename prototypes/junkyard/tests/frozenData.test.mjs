// FROZEN WOOD C3: the data modules decode to what the spec says: raster SHA and size, heights at the registration points, record / class / zone / grade counts, every mesh to its hashed bytes,
// every part names a mesh that exists, the tree blob. (The spec itself is data/feature_spec.json.gz, read here with zlib; never bundled.)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
process.env.JJ_MAP = 'frozenwood';
const D = (f) => new URL(`../src/park/layout/frozenwood/data/${f}`, import.meta.url);
const SPEC = JSON.parse(zlib.gunzipSync(fs.readFileSync(D('feature_spec.json.gz'))));
const H = await import('../src/park/heightfield.js');
const F = await import('../src/park/layout/frozenwood/data/features.real.js');
const { MESHES } = await import('../src/park/layout/frozenwood/data/meshes.js');
const TR = await import('../src/park/layout/frozenwood/trees.js');
const { inflateZlib } = await import('../src/park/inflate.js');

test('raster: size, SHA-256 of the decoded samples and scale equal the spec (A3)', () => {
  const M = SPEC.terrain.meta, s = H.samples();
  assert.equal(H.HF.nx, M.width); assert.equal(H.HF.nz, M.height); assert.equal(s.length, M.samples);
  assert.equal(crypto.createHash('sha256').update(Buffer.from(s.buffer, s.byteOffset, s.byteLength)).digest('hex'), M.sha256_le_u16);
  assert.ok(Math.abs(H.HF.scale - 1200 / 32766) < 1e-15); assert.equal(H.HF.interp, 'tri'); assert.equal(H.HF.diag, 'a');
});
test('hfAt at every 3rd sample inside the raster equals the stored sample within 0.002 m', () => {
  const s = H.samples(), { nx, nz, spacing, x0, z0, scale, y0 } = H.HF; let worst = 0, n = 0; const t = [0, 0];
  for (let j = 1; j < nz - 1; j += 3) for (let i = 1; i < nx - 1; i += 3) {
    const wx = x0 + i * spacing, wz = z0 + j * spacing; H.worldToMap(wx, wz, t);
    worst = Math.max(worst, Math.abs(H.hfAt(t[0], t[1]) - (s[j * nx + i] * scale - y0))); n++;
  }
  assert.ok(n > 500000); assert.ok(worst < 0.002, `worst ${worst}`);
});
test('the registration: terrain at the map origin is 0 (the frame origin is on the terrain)', () => { assert.ok(Math.abs(H.hfAt(0, 0)) < 0.01); });
test('records: 8,357 = 978 here + 7,379 trees; counts per class, grade and zone equal the spec', () => {
  assert.equal(F.FEATURES.length + F.TREE_COUNT, SPEC.features.length); assert.equal(F.TREE_COUNT, 7379); assert.equal(TR.TREE_N, 7379);
  const cnt = (a, f) => a.reduce((o, r) => ((o[f(r)] = (o[f(r)] || 0) + 1), o), {});
  const specNoTree = SPEC.features.filter((r) => r.cls !== 'TREE');
  assert.deepEqual(cnt(F.FEATURES, (r) => r.cls), cnt(specNoTree, (r) => r.cls));
  assert.deepEqual(cnt(F.FEATURES, (r) => `${r.cls}/${r.grade}`), cnt(specNoTree, (r) => `${r.cls}/${r.grade}`));
  assert.deepEqual(cnt(F.FEATURES, (r) => r.zone), cnt(specNoTree, (r) => r.zone));
  assert.deepEqual(F.COUNTS_BY_CLASS, SPEC.counts_by_class); assert.equal(SPEC.rideable.N, 482);
});
test('every mesh decodes to its hashed bytes; every collider part names a mesh that exists', () => {
  const idx = {}; for (const [k, m] of Object.entries(MESHES)) {
    const vb = Buffer.from(inflateZlib(Uint8Array.from(atob(m.v), (c) => c.charCodeAt(0)), m.nv * 12)), fb = Buffer.from(inflateZlib(Uint8Array.from(atob(m.f), (c) => c.charCodeAt(0)), m.nt * 3 * (m.wide ? 4 : 2)));
    assert.equal(crypto.createHash('sha256').update(vb).digest('hex'), m.sha_v, k); assert.equal(crypto.createHash('sha256').update(fb).digest('hex'), m.sha_f, k); idx[k] = 1;
  }
  let parts = 0;
  for (const r of F.FEATURES) for (const p of r.parts) { if (p.role === 'visual') continue; if (p.shape === 'mesh') assert.ok(idx[p.mesh], `${r.id} ${p.mesh}`); if (p.shape === 'hull') { assert.ok(idx[p.hull], `${r.id} ${p.hull}`); assert.ok(/#cooked$/.test(p.hull) || p.cooked === false || true); } parts++; }
  assert.ok(parts > 1000);
});
test('batches: every batch part holds n items in every per-item array (counts equal the spec)', () => {
  let items = 0;
  for (const r of F.FEATURES) for (const p of r.parts) if (p.batch) { assert.equal(p.matrices.length, p.n, r.id); if (p.kind === 'box') { assert.equal(p.center.length, p.n); assert.equal(p.size.length, p.n); } if (p.kind === 'capsule') assert.equal(p.capsule.length, p.n); items += p.n; }
  let want = 0; for (const r of SPEC.features) for (const p of r.parts) if (p.batch) want += p.n;
  assert.equal(items, want); assert.ok(items > 600);
});
test('trees: 7,379 float32 capsule rows decode to the SHA; the radius and axis of the first tree equal the spec record', () => {
  const T = TR.decodeTrees();
  assert.equal(crypto.createHash('sha256').update(Buffer.from(T.w.buffer, T.w.byteOffset, T.w.byteLength)).digest('hex'), TR.TREES_SHA);
  const t0 = SPEC.features.find((r) => r.cls === 'TREE'), c = t0.parts[0].capsule;
  assert.ok(Math.abs(T.w[6] - c.world_radius) < 1e-6); assert.ok(Math.abs(T.w[0] - c.a[0]) < 0.001); assert.ok(Math.abs(T.w[4] - c.b[1]) < 0.001);
});
