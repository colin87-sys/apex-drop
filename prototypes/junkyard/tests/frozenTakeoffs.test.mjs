// FROZEN WOOD F1: the take-off records (PLAN D1, gate G3). Every kicker record is re-measured on its own collider mesh with tools/realmap/takeoff-measure.mjs, from the state the layout
// builds (c, lipY, rot, W, lip, H), and must return those numbers: heading skew <= 0.05 deg, lip ends <= 0.005 m, launch point <= 0.005 m, angle <= 0.05 deg, H <= 0.01 m.
// The measure reads the built mesh (Float64, matrix rounding of the spec: 1e-5 m); the reviewer reads the exact mesh. The fit keeps only states that hold when the mesh is moved by 2e-5 m.
// Two records have no state the measure can settle on and keep the spec's fields: PK-SOFTPEAK_TOP-01 and -02, a slab falling away from its first metre (see PHASE_C.md F1).
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'frozenwood';
const { FEATURES, B, H, Y0, frame, terrainW, isTakeoff, recordInputs } = await import('../tools/realmap/takeoff-records.mjs');
const { measure, g3Of } = await import('../tools/realmap/takeoff-measure.mjs');
const { TAKEOFFS } = await import('../src/park/layout/frozenwood/data/takeoffs.real.js');
const FW = await import('../src/park/layout/frozenwood/index.js');
const UNSETTLED = new Set(['PK-SOFTPEAK_TOP-01', 'PK-SOFTPEAK_TOP-02']);
const KICK = new Map(FW.KICKERS.map((k) => [k.id, k]));

test('take-offs: every built kicker returns its own numbers when measured on its collider (G3)', () => {
  const recs = FEATURES.filter((r) => isTakeoff(r) && recordInputs(r));
  assert.equal(recs.length, 166);
  const bad = [], tmp = [0, 0];
  let checked = 0;
  for (const r of recs) {
    const k = KICK.get(r.id); assert.ok(k, `${r.id} has a kicker record`);
    if (UNSETTLED.has(r.id)) { assert.equal(k.fitted, false); continue; }
    assert.equal(k.fitted, true, `${r.id} is built from the fitted table`);
    const { V, others } = recordInputs(r);
    H.mapToWorld(k.c[0], k.c[1], tmp);
    const m = measure({ c: [tmp[0], tmp[1]], rot: k.rot, W: k.W }, frame, V, others, terrainW);
    const g = g3Of({ c: [tmp[0], tmp[1]], lcy: k.lipY + Y0, rot: k.rot, W: k.W, lip: k.lip, H: k.H }, m || { headErr: NaN, lc: [NaN, NaN], lcy: NaN, ang: NaN, ep: NaN, em: NaN, H: NaN });
    checked++;
    if (!g.ok) bad.push(`${r.id}: ${g.fails.join(',')}`);
  }
  assert.equal(checked, 164);
  assert.deepEqual(bad, []);
});

test('take-offs: the launch point stays near the spec point except where the spec fields were off the mesh', () => {
  const far = [];
  for (const r of FEATURES.filter(isTakeoff)) {
    const t = TAKEOFFS[r.id]; if (!t) continue;
    const lp = r.takeoff.launch_point_map, d = Math.hypot(t.c[0] - lp[0], t.c[1] - lp[1]);
    if (d > 3) far.push(`${r.id} ${d.toFixed(1)} m`);
  }
  // the hips (a long diagonal lip: the measure's transition top sits at the back of the mesh), PK-COSY-16 and the GAP pair: listed so a change is seen
  assert.ok(far.length <= 11, far.join('; '));
});
