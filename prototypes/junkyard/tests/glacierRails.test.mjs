// Glacier rails after the accuracy pass: no scene piece built twice, extra rails from their piece transforms, and a stated
// tolerance on rails under the heightmap (known exceptions listed with the cause; a new one fails).
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'glacier';
const L = await import('../src/park/layout.js');
const T = await import('../src/park/terrain.js');
const G = await import('../src/park/layout/glacier/index.js');
const D = await import('../src/park/layout/glacier/data/features.real.js');

const TOL = 0.5; // m under the heightmap

test('R1: the scene has 11 LogRail pieces and 11 are built (the 11 duplicate records of the pack are not in the spec)', () => {
  const logs = D.FEATURES.filter((f) => f.prefab === 'LogRailLong');
  assert.equal(logs.length, 11);
  for (const id of ['MR22', 'LR4', 'LR27', 'LR6', 'MR23', 'LR12', 'LR10', 'MR4', 'LR8', 'LR25', 'MR17', 'XR9']) assert.ok(!D.FEATURES.some((f) => f.id === id), `${id} must not exist`);
  assert.equal(L.RAILS.filter((r) => r.kind === 'log').length, 11);
});

test('R2: the extra rails are built from their piece transform: real prefab length where measured, upright pieces are markers, every one flagged approx', () => {
  const xr = D.FEATURES.filter((f) => f.cls === 'RL_EXTRA');
  assert.equal(xr.length, 8);
  for (const f of xr) {
    assert.equal(f.src, 'piece'); assert.equal(f.grade, 'POSITION-ONLY');
    const m = G.MANIFEST.find((r) => r.id === f.id); assert.ok(m.approx && m.reason);
    if (/Rainbow - small/.test(f.prefab)) assert.ok(Math.abs(f.dims.path_length_m - 12.94) < 0.05, f.id);
    if (/Big Rainbow/.test(f.prefab)) assert.ok(Math.abs(f.dims.path_length_m - 25.05) < 0.05, f.id);
    if (/Pipe 22/.test(f.prefab)) { assert.ok(f.upright, f.id); assert.equal(m.status, 'marker'); assert.ok(!L.RAILS.some((r) => r.id === f.id)); }
    else assert.ok(L.RAILS.some((r) => r.id === f.id), `${f.id} built`);
  }
});

test('R3: the rainbow rails keep their ends from the piece transform (not the mesh extremes), position-only, approx', () => {
  for (const id of ['LR47', 'LR48', 'LR49', 'UR7']) {
    const f = D.FEATURES.find((x) => x.id === id);
    assert.equal(f.grade, 'POSITION-ONLY'); assert.ok(f.piece && f.mesh_measured_ends_discarded, id);
    assert.ok(Math.abs(f.dims.path_length_m - 25.05) < 0.05, id);
  }
  const s = (id) => D.FEATURES.find((x) => x.id === id);
  assert.notDeepEqual(s('LR47').end, s('LR48').end); // three different pieces
});

// Rails with an end under the heightmap by more than TOL. Each is the pack's own measurement or a placeholder on it; none is a
// mesh measured wrongly (those were rebuilt). Cause: the runtime stamps and the grind-align deformation are not in the data, rails
// that are mostly buried are rainbows/arches whose chord ends sit in the bank, and the position-only templates follow a two-point
// angle the pack measured on a rail whose ends are not those points.
// D1: LR33 is no longer under the corrected terrain (moved 0.78 m); KNOWN_UNDER is deleted in D7
const KNOWN_UNDER = new Set(['LR19', 'LR32', 'LR30', 'LR22', 'LR20', 'UR8', 'UR2', 'LR18', 'LR31', 'MR11', 'MR12', 'LR53', 'LR54', 'LR21', 'MR21', 'MR20', 'MR15', 'LR44', 'LR23', 'LR29',
  'MR14', 'MR13', 'MR5', 'MR6', 'LR14', 'LR47', 'LR48', 'LR49', 'UR7', 'LR28', 'XR4']);
test(`R4: no rail is under the heightmap by more than ${TOL} m except the ${KNOWN_UNDER.size} listed (new ones fail; listed ones must still be there)`, () => {
  const under = new Set();
  for (const r of L.RAILS) {
    let worst = 0;
    for (const p of r.pts) worst = Math.min(worst, p[2] - T.groundAt(p[0], p[1]));
    if (worst < -TOL) under.add(r.id);
  }
  const fresh = [...under].filter((i) => !KNOWN_UNDER.has(i));
  assert.deepEqual(fresh, [], `new rails under the snow: ${fresh}`);
  const stale = [...KNOWN_UNDER].filter((i) => !under.has(i));
  assert.deepEqual(stale, [], `listed but no longer under: ${stale}`);
});
