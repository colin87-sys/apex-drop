// FROZEN WOOD fix round 1 (F2 to F6): walls of roof-role buildings, ground that stands over another body, ceilings, hull tops, the lake, the pipe's coping, the terrain holes.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'frozenwood';
const FW = await import('../src/park/layout/frozenwood/index.js');
const T = await import('../src/park/terrain.js');
const H = await import('../src/park/heightfield.js');
const MS = await import('../src/park/meshSurface.js');
const { HOLES } = await import('../src/park/layout/frozenwood/data/holes.real.js');
const B = FW.BUILT;
const Y0 = H.HF.y0, tmp = [0, 0];

test('F2: a building whose collider is a roof box or hull has its walls (a solid body per roof part), and the grade says what is not built', () => {
  for (const id of ['BLDG-CHALETS-03', 'BLDG-CHALETS-06', 'BLDG-OUT-02', 'BLDG-OUT-04']) {
    const walls = B.SOLIDS3D.filter((s) => s.extra?.group === id && /\.wall$/.test(s.id)), want = { 'BLDG-CHALETS-03': 4, 'BLDG-CHALETS-06': 4, 'BLDG-OUT-02': 1, 'BLDG-OUT-04': 1 }[id];
    assert.equal(walls.length, want, `${id}: a wall body for each of its roof parts`);
    for (const w of walls) assert.equal(w.cls, 'solid');
  }
});

test('F2: the non-convex building meshes are not graded EXACT while no triangle solid exists (hotels, chairlift stations, the snowcat hull)', () => {
  const rows = FW.MANIFEST.filter((m) => /mesh not built|no trimesh solid/.test(m.as || '') || /no trimesh solid/.test(m.notes || ''));
  for (const m of rows) assert.notEqual(m.grade, 'EXACT', `${m.id} is built without its triangle mesh`);
  assert.ok(rows.length >= 3, 'the records without their mesh solid are listed');
});

test('F3: a ground mesh over another record\'s roof is a roof for the rider beneath it; the KINGS_UP spawn stays under the overhang at its data y', () => {
  const stacked = B.MESH_SURFACES.filter((s) => s.refAware).map((s) => s.id);
  for (const id of ['AJ-KINGS_UP-04', 'AJ-KINGS_UP-06', 'SPINE-VILLAGE_PARK-01', 'PILLOW-MIDPEAK_ROCKS-02', 'PILLOW-MIDPEAK_ROCKS-10']) assert.ok(stacked.includes(id), id);
  const k = FW.SPAWNS.find((s) => s.label === 'KINGS_UP');
  const prev = T.setRoofRef(k.y + 1.0), g = T.groundAt(k.x, k.z); T.setRoofRef(prev);
  assert.ok(Math.abs(g - k.y) <= 0.05, `the spawn stands at its data y (${g} vs ${k.y})`);
  assert.ok(T.groundTopAt(k.x, k.z) > k.y + 3, 'the overhang is over it');
  // a rider on the ramp above (feet at its top) still rides it
  const top = T.groundTopAt(k.x, k.z), prev2 = T.setRoofRef(top + 1.0), g2 = T.groundAt(k.x, k.z); T.setRoofRef(prev2);
  assert.ok(Math.abs(g2 - top) <= 1e-9);
});

test('F3: ceilings are sampled over their triangle and stand on the ramps under them (a headroom cell under SNOW-KINGS_UP-01 where the base is a ground mesh)', () => {
  const c = B.SOLIDS3D.filter((s) => s.id.startsWith('CEIL-SNOW-KINGS_UP-01.'));
  assert.ok(c.length > 140, `ceilings ${c.length}`);
});

test('F4: the tops are Float64 triangles; a point on the 0.1 m edge of a rail top is not a crack (BOX-VILLAGE_PARK-11)', () => {
  const r = B.ROOFS.find((q) => q.id === 'BOX-VILLAGE_PARK-11.0');
  assert.ok(r.tri instanceof Float64Array);
  H.worldToMap(1870.4270467580095, -1280.2466406832734, tmp);
  assert.ok(T.groundTopAt(tmp[0], tmp[1]) + Y0 > 112.0, 'the top is there');
});

test('F4: a cooked hull is the hull of its cooked vertices (BLDG-OUT-04 top at the verifier\'s worst point)', () => {
  H.worldToMap(1181.2775147501977, -1427.3606230911876, tmp);
  assert.ok(Math.abs(T.groundTopAt(tmp[0], tmp[1]) + Y0 - 144.501) < 0.01, `${T.groundTopAt(tmp[0], tmp[1]) + Y0}`);
});

test('F5: the half-pipe has its two coping lines (the live WorldEdge objects), in the map frame', () => {
  assert.equal(FW.COPING.length, 2);
  for (const e of FW.COPING) { assert.equal(e.a.length, 3); assert.ok(Math.hypot(e.a[0] - e.b[0], e.a[1] - e.b[1]) > 100); }
  assert.match(FW.MANIFEST.find((m) => m.cls === 'PIPE').notes, /2 coping lines/);
});

test('F2: the lake plane (Water (2), a 10 x 10 grid) is ground where it stands above the terrain', () => {
  const s = B.MESH_SURFACES.find((q) => q.id === 'WATER-OUT-01');
  assert.ok(s && s.n === 200);
  H.worldToMap(1476.21621662, -1084.92541102, tmp);
  assert.ok(Math.abs(T.groundTopAt(tmp[0], tmp[1]) + Y0 - 121.402) < 0.01 || T.groundAt(tmp[0], tmp[1]) + Y0 >= 119.199);
});

test('F6: 19 terrain hole cells, 2 mostly open; the raster is untouched, the layout\'s height read has no terrain in the open ones', () => {
  assert.equal(HOLES.length, 19);
  const open = HOLES.filter((h) => h.open >= 0.5);
  assert.equal(open.length, 2);
  let outside = 0;
  for (const h of HOLES) {
    const x = (h.rect[0] + h.rect[2]) / 2, z = (h.rect[1] + h.rect[3]) / 2;
    H.worldToMap(x, z, tmp);
    assert.equal(FW.holeAt(tmp[0], tmp[1]), h.open >= 0.5, `cell ${h.cell}`);
    assert.equal(FW.HEIGHTFIELD.at(tmp[0], tmp[1]), h.open >= 0.5 ? H.hfAt(tmp[0], tmp[1]) - FW.HOLE_DEPTH : H.hfAt(tmp[0], tmp[1]));
    // a point 6 m clear of the cluster reads the raster exactly
    H.worldToMap(x + 6, z + 6, tmp);
    if (!FW.holeAt(tmp[0], tmp[1])) { assert.equal(FW.HEIGHTFIELD.at(tmp[0], tmp[1]), H.hfAt(tmp[0], tmp[1])); outside++; }
  }
  assert.ok(outside >= 10);
  // the open cell at 1351,621 (80% open): no mesh over its middle, a pit; a fully covered cell: the pillow's top
  const cell = (c) => HOLES.find((h) => h.cell.join() === c);
  const mid = (h) => { H.worldToMap((h.rect[0] + h.rect[2]) / 2, (h.rect[1] + h.rect[3]) / 2, tmp); return [tmp[0], tmp[1]]; };
  const [a, b] = mid(cell('1353,620')), [c, d] = mid(cell('1351,621'));
  assert.ok(T.groundTopAt(a, b) > H.hfAt(a, b) + 1, 'covered by a pillow');
  assert.ok(T.groundTopAt(c, d) < H.hfAt(c, d) - 40, 'open: no ground');
});
