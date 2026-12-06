// D5 (PLAN 15, 10.2): the kickers and authored take-offs are built from their meshes. P4 (transition vertices, lip, take-off angle, radius)
// on the built surface; P4c (the stored 0.25 m heightfield) when the sidecar is on disk (GLACIER_GEOM_NPZ, default the plan folder).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

process.env.JJ_MAP = 'glacier';
const G = await import('../src/park/layout/glacier/index.js');
const T = await import('../src/park/terrain.js');
const H = await import('../src/park/heightfield.js');
const { checkKickers } = await import('../tools/glacier/parity-kickers.mjs');
const { readNpz } = await import('../tools/glacier/npz.mjs');
const SPEC = JSON.parse(fs.readFileSync(new URL('../src/park/layout/glacier/data/feature_spec.json', import.meta.url), 'utf8'));
const NPZ = process.env.GLACIER_GEOM_NPZ || '/mnt/project-files/glacier-faithful/feature_spec_geom.npz';
const geom = fs.existsSync(NPZ) ? readNpz(NPZ) : null;

const rows = [];
await checkKickers({ add: (r) => rows.push(r), T, H, SPEC, geom });
// the spec's own inconsistencies, recorded and run as todo (never loosened): see BUILD_NOTES D5
const LJ6_HF = 'the spec is internally inconsistent: its stored hf/LJ6 is the top of all THREE LOD meshes of the prefab (shared:594 Simplification 1, 615 Simplification 2, 669 full; authored_jumps_R2.json lists the three at one transform; the max of the three reproduces the stored field to rms 1.05e-5, max 3.2e-5 m) while the record\'s mesh_parts hold shared:669 only. Against 669 alone: 25,535 stored cells, 353 with no mesh under them, rms 0.0269, max 0.299 m, median -6e-6. The geometry is built from mesh_parts as stated; record regraded DERIVED/approx';
const KNOWN = new Map([
  ['LJ6|transition radius (m)', 'the spec circle_R_m 514.08 is not the circle through its own 3 vertices (469.8, 8.6%; the sagitta is 0.0007 m, so 4-decimal rounding of the vertices moves the radius by 7%). The vertices are the measurement and are asserted (row "transition vertices", 0.003 m: pass); the stated radius is not'],
]);
const keyOf = (r) => `${r.id}|${r.quantity}`;

test('D5: 134 mesh surfaces and 131 kicker records', () => {
  assert.equal(G.MESH_SURFACES.filter((m) => SPEC.features.some((f) => f.id === m.id && (f.cls === 'PK' || f.cls === 'AJ'))).length, 134);
  assert.equal(G.KICKERS.length, 131);
  const ids = new Set(G.KICKERS.map((k) => k.id));
  for (const id of ['MJ4', 'MJ25', 'LK31']) assert.ok(!ids.has(id), id);
  assert.ok(G.MANIFEST.find((m) => m.id === 'LK31').table);
  assert.equal(G.KICKERS.filter((k) => k.skewed).length, 11);
  for (const k of G.KICKERS) assert.ok(k.mesh && !k.profile && k.after > 0.1 && k.L > 0 && k.W > 0, k.id);
  assert.equal(rows.filter((r) => r.check === 'P4' && r.quantity.startsWith('transition vertices')).length, 132);
});

for (const [name, match] of [
  ['every transition vertex within 0.003 m', /^transition vertices/], ['lip height within 0.005 m', /^lip top height/], ['lip above terrain within 0.01 m', /^lip above the terrain/],
  ['take-off angle within 1% or 0.05 degrees', /^take-off angle/], ['transition radius within 1%', /^transition radius/],
]) {
  test(`D5 P4: ${name}`, () => {
    const mine = rows.filter((r) => match.test(r.quantity));
    assert.ok(mine.length >= 130, `${mine.length} rows`);
    const bad = mine.filter((r) => !(Math.abs(r.built - r.spec) <= r.tol) && !KNOWN.has(keyOf(r)));
    assert.equal(bad.length, 0, `${bad.length} fail, first: ${bad.slice(0, 6).map((r) => `${r.id} ${r.quantity}: built ${r.built}, spec ${r.spec}, tol ${r.tol}`).join(' | ')}`);
  });
}
for (const r of rows.filter((q) => KNOWN.has(keyOf(q)))) {
  test(`D5 P4 ${r.id}: ${r.quantity}`, { todo: `built ${r.built.toFixed(3)}, spec ${r.spec}, tolerance ${r.tol.toFixed(3)}: ${KNOWN.get(keyOf(r))}` }, () => assert.ok(Math.abs(r.built - r.spec) <= r.tol));
}

test('D5 P4c: the built surface equals the stored heightfield at interior cell centres (rms 0.005 m, max 0.03 m)', { skip: geom ? false : 'sidecar not on disk' }, () => {
  const mine = rows.filter((r) => r.check === 'P4c');
  assert.equal(mine.length, 268);
  const bad = mine.filter((r) => !(r.built <= r.tol) && r.id !== 'LJ6');
  assert.equal(bad.length, 0, `${bad.length} fail, first: ${bad.slice(0, 8).map((r) => `${r.id} ${r.quantity}: ${r.built.toFixed(4)} > ${r.tol}`).join(' | ')}`);
});

// LJ6 P4c: recorded known failure (todo) with the exact numbers; rms/max are over the cells the built mesh covers
for (const r of rows.filter((q) => q.check === 'P4c' && q.id === 'LJ6')) {
  test(`D5 P4c LJ6: ${r.quantity}`, { todo: `tolerance ${r.tol}; built ${r.built} (Infinity = stored cells with no mesh under them: 353 of 25,535; over the covered cells rms 0.0269, max 0.299). ${LJ6_HF}` }, () => assert.ok(r.built <= r.tol));
}
