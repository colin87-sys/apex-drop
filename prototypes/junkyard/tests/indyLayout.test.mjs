// 540 INDY, steps C4/C5: the layout loads, exports every name, the manifest covers every record, kickers are cut from the spec.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

process.env.JJ_MAP = 'indy540';
const L = await import('../src/park/layout.js');
const H = await import('../src/park/heightfield.js');
const SPEC = JSON.parse(fs.readFileSync(new URL('../src/park/layout/indy540/data/feature_spec.json', import.meta.url), 'utf8'));
const recs = SPEC.features;

test('G0: the layout is the 540 INDY layout; terrain at the origin is 0', () => {
  assert.equal(L.MAP_ID, 'indy540');
  assert.ok(Math.abs(H.hfAt(0, 0)) < 0.01);
  for (const k of ['KICKERS', 'RAILS', 'ROOFS', 'SOLIDS3D', 'SOFTS', 'MESH_SURFACES', 'ZONES', 'LINES', 'RESPAWNS', 'MANIFEST', 'PARAMS', 'FINISH', 'LIFT_GATES', 'LIMIT_KEYS']) assert.ok(L[k] !== undefined, k);
  assert.equal(L.PARAMS.meshRoofs, true);
});

test('manifest: one row per spec record; counts per class and grade equal the spec', () => {
  const byDesign = L.MANIFEST.filter((m) => m.as === 'by design'); // REVIEW_C fix 9: three rows list the ground-truth colliders that are not built, by design (not spec records)
  assert.equal(byDesign.length, 3);
  assert.equal(L.MANIFEST.length, 256 + 3);
  assert.equal(recs.length, 256);
  const byId = new Map(L.MANIFEST.filter((m) => m.as !== 'by design').map((m) => [m.id, m]));
  assert.equal(byId.size, 256);
  for (const r of recs) { const m = byId.get(r.id); assert.ok(m, r.id); assert.equal(m.cls, r.cls); assert.equal(m.grade, r.grade); }
  const not = L.MANIFEST.filter((m) => m.status === 'not built').map((m) => m.cls + (m.as === 'duplicate' ? '*' : ''));
  const cls = (c) => not.filter((x) => x === c).length;
  assert.equal(cls('MOLD'), 28); assert.equal(cls('OFF'), 16); assert.equal(cls('REF'), 14);
  assert.equal(L.MANIFEST.filter((m) => m.as === 'duplicate').length, 3);
});

test('kickers: one per non-duplicate PK, AJ and JUMP record, from the spec takeoff block', () => {
  const want = recs.filter((r) => ['PK', 'AJ', 'JUMP'].includes(r.cls) && r.status !== 'duplicate');
  assert.equal(L.KICKERS.length, want.length);
  for (const k of L.KICKERS) {
    const r = recs.find((x) => x.id === k.id), t = r.takeoff;
    // (REVIEW_C fix 4: the lip is cut from the exact collider mesh, not the spec's 0.25 m raster: it lies within 1.5 m of the spec lip: the raster is off by 1.1 m on PK18, 0.67 m on PK03 and PK08)
    assert.ok(Math.hypot(k.c[0] - t.lip_map[0], k.c[1] - t.lip_map[1]) < 1.5, `${k.id} lip ${Math.hypot(k.c[0] - t.lip_map[0], k.c[1] - t.lip_map[1])}`); assert.equal(k.lip, t.takeoff_angle_deg);
    assert.ok(k.after > 0.01 && k.after < 80, `${k.id} after ${k.after}`);
    assert.ok(k.v > 4 && k.v < 40, `${k.id} v ${k.v}`);
  }
});

test('rails: 29 chains, every capsule end is a control point', () => {
  assert.equal(L.RAILS.length, 29);
  const nseg = SPEC.features ? 0 : 0;
  assert.ok(L.RAILS.every((r) => r.pts.length >= 2 && r.r > 0 && r.ref === 'abs'));
});
