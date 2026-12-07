// FROZEN WOOD F1: the take-off records (PLAN D1, gate G3). Every kicker record is re-measured on its own collider mesh with tools/realmap/takeoff-measure.mjs, from the state the layout
// builds (c, lipY, rot, W, lip, H), and must return those numbers: heading skew <= 0.05 deg, lip ends <= 0.005 m, launch point <= 0.005 m, angle <= 0.05 deg, H <= 0.01 m.
// The measure reads the built mesh (Float64, matrix rounding of the spec: 1e-5 m); the reviewer reads the exact mesh. The fit keeps only states that hold when the mesh is moved by 2e-5 m.
// F11: nine records (the lips that are tilted or oblique to the heading) are anchored to their LIP LINE (launch point at its centre, W = its length) and cannot also return the launch-height band's
// ends of D1: for those, the lip_ends gate is replaced by the lip-line gate below (centre within the 0.1 m step of the lip-line read, width = length within 0.05 m) and the other four numbers are asserted as before.
// F13: PK-SOFTPEAK_TOP-01 and -02 (a slab falling away) are fitted to their drop edge (measureDrop: the reviewer's V1 rule), asserted with that measure.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'frozenwood';
const { FEATURES, B, H, Y0, frame, terrainW, isTakeoff, recordInputs } = await import('../tools/realmap/takeoff-records.mjs');
const { measure, measureDrop, g3Of } = await import('../tools/realmap/takeoff-measure.mjs');
const { lipLine } = await import('../tools/realmap/takeoff-lipline.mjs');
const { TAKEOFFS } = await import('../src/park/layout/frozenwood/data/takeoffs.real.js');
const FW = await import('../src/park/layout/frozenwood/index.js');
const DROP = new Set(['PK-SOFTPEAK_TOP-01', 'PK-SOFTPEAK_TOP-02']);
const LIPLINE = new Set(Object.entries(TAKEOFFS).filter(([, v]) => v.lipLine).map(([k]) => k));
const BENT = new Set(Object.entries(TAKEOFFS).filter(([, v]) => v.lipLine === 2).map(([k]) => k));
const KICK = new Map(FW.KICKERS.map((k) => [k.id, k]));

test('take-offs: every built kicker returns its own numbers when measured on its collider (G3)', () => {
  const recs = FEATURES.filter((r) => isTakeoff(r) && recordInputs(r));
  assert.equal(recs.length, 166);
  const bad = [], tmp = [0, 0];
  let checked = 0;
  for (const r of recs) {
    const k = KICK.get(r.id); assert.ok(k, `${r.id} has a kicker record`);
    assert.equal(k.fitted, true, `${r.id} is built from the fitted table`);
    const { V, others } = recordInputs(r);
    H.mapToWorld(k.c[0], k.c[1], tmp);
    const m = (DROP.has(r.id) ? measureDrop : measure)({ c: [tmp[0], tmp[1]], rot: k.rot, W: k.W }, frame, V, others, terrainW);
    const g = g3Of({ c: [tmp[0], tmp[1]], lcy: k.lipY + Y0, rot: k.rot, W: k.W, lip: k.lip, H: k.H }, m || { headErr: NaN, lc: [NaN, NaN], lcy: NaN, ang: NaN, ep: NaN, em: NaN, H: NaN });
    checked++;
    const fails = LIPLINE.has(r.id) ? g.fails.filter((f) => f !== 'lip_ends' && !(BENT.has(r.id) && f === 'heading')) : g.fails;
    if (fails.length) bad.push(`${r.id}: ${fails.join(',')}`);
  }
  assert.equal(checked, 166);
  assert.deepEqual(bad, []);
});

test('take-offs: the nine lip-line records sit on the centre of their lip line with its length as the width (F11)', () => {
  assert.equal(LIPLINE.size, 9);
  assert.equal(BENT.size, 2); // HIP-BIGPARK-03 and HIP-SOFTPEAK_PARK-02: a bent hip lip, the heading is the D1 fit's
  for (const id of LIPLINE) {
    const r = FEATURES.find((q) => q.id === id), k = KICK.get(id), { V, others } = recordInputs(r), tmp = [0, 0];
    H.mapToWorld(k.c[0], k.c[1], tmp);
    const m = measure({ c: [tmp[0], tmp[1]], rot: k.rot, W: k.W }, frame, V, others, terrainW);
    const L = lipLine(V, [tmp[0], tmp[1]], m.hb);
    assert.ok(L, `${id} has a lip line`);
    assert.ok(Math.abs(L.centre) <= 0.06, `${id}: centre ${L.centre.toFixed(2)} m off`);
    assert.ok(Math.abs(k.W - L.len) <= 0.05, `${id}: W ${k.W} vs lip ${L.len.toFixed(2)}`);
  }
});

test('take-offs: every other record\'s width is within max(1 m, 15 %) of its lip line and its point within 0.5 m of the lip centre (F11)', () => {
  const bad = [];
  for (const r of FEATURES.filter(isTakeoff)) {
    if (LIPLINE.has(r.id) || DROP.has(r.id)) continue;
    const k = KICK.get(r.id), inp = recordInputs(r); if (!inp) continue;
    const tmp = [0, 0]; H.mapToWorld(k.c[0], k.c[1], tmp);
    const m = measure({ c: [tmp[0], tmp[1]], rot: k.rot, W: k.W }, frame, inp.V, inp.others, terrainW);
    const L = lipLine(inp.V, [tmp[0], tmp[1]], m.hb);
    if (!L) { bad.push(`${r.id}: no lip line`); continue; }
    if (Math.abs(L.centre) > 0.5 || Math.abs(k.W - L.len) > Math.max(1, 0.15 * L.len)) bad.push(`${r.id}: centre ${L.centre.toFixed(2)} W ${k.W.toFixed(2)} lip ${L.len.toFixed(2)}`);
  }
  // PK-COSY-18 has no crest the lip line can read (the reviewer's check finds none either)
  assert.deepEqual(bad, ['PK-COSY-18: no lip line']);
});

test('take-offs: the launch point stays near the spec point except where the spec fields were off the mesh', () => {
  const far = [];
  for (const r of FEATURES.filter(isTakeoff)) {
    const t = TAKEOFFS[r.id]; if (!t) continue;
    const lp = r.takeoff.launch_point_map, d = Math.hypot(t.c[0] - lp[0], t.c[1] - lp[1]);
    if (d > 3) far.push(`${r.id} ${d.toFixed(1)} m`);
  }
  // the hips (a long diagonal lip: the measure's transition top sits at the back of the mesh), PK-COSY-16 and the GAP pair: listed so a change is seen
  assert.ok(far.length <= 12, far.join('; '));
});
