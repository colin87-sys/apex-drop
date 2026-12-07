// FROZEN WOOD F1/F15: the take-off records (PLAN D1, gate G3). Every kicker record is re-measured on its own collider mesh with tools/realmap/takeoff-measure.mjs, from the state the layout
// builds (c, lipY, rot, W, lip, H), and must return those numbers: heading skew <= 0.05 deg, lip ends <= 0.005 m, launch point <= 0.005 m, angle <= 0.05 deg, H <= 0.01 m.
// The measure is the reviewer's r3 verifier (V2 lip ends against the lip's own tilted line, V1 drop edge for a lip with a negative angle); NO record is exempt from any of the five numbers.
// The measure reads the built mesh (Float64, matrix rounding of the spec: 1e-5 m); the reviewer reads the exact mesh. The fit keeps only states that hold when the mesh is moved by 2e-5 m.
// The crest-line "lip line" (tools/realmap/takeoff-lipline.mjs) is only a sanity check of the fit (below): it is not what G3 measures, and a hip's lip is bent (exempt).
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'frozenwood';
const { FEATURES, B, H, Y0, frame, terrainW, isTakeoff, recordInputs } = await import('../tools/realmap/takeoff-records.mjs');
const { measure, g3Of } = await import('../tools/realmap/takeoff-measure.mjs');
const { lipLine } = await import('../tools/realmap/takeoff-lipline.mjs');
const { TAKEOFFS } = await import('../src/park/layout/frozenwood/data/takeoffs.real.js');
const FW = await import('../src/park/layout/frozenwood/index.js');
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
    const m = measure({ c: [tmp[0], tmp[1]], rot: k.rot, W: k.W }, frame, V, others, terrainW);
    const g = g3Of({ c: [tmp[0], tmp[1]], lcy: k.lipY + Y0, rot: k.rot, W: k.W, lip: k.lip, H: k.H }, m || { headErr: NaN, lc: [NaN, NaN], lcy: NaN, ang: NaN, ep: NaN, em: NaN, H: NaN });
    checked++;
    if (g.fails.length) bad.push(`${r.id}: ${g.fails.join(',')}`);
  }
  assert.equal(checked, 166);
  assert.deepEqual(bad, []);
});

test('take-offs: sanity, the fit sits on the record\'s lip line (centre within 0.5 m, width within max(1 m, 15 %)) except hips, drop edges and PK-COSY-18', () => {
  // exempt: the hips (a bent lip: the crest line is not the lip G3 measures), the V1 drop edges (no crest), PK-COSY-18 (no crest the lip line can read)
  const bad = [], exempt = [];
  for (const r of FEATURES.filter(isTakeoff)) {
    const k = KICK.get(r.id), inp = recordInputs(r); if (!inp) continue;
    const tmp = [0, 0]; H.mapToWorld(k.c[0], k.c[1], tmp);
    const m = measure({ c: [tmp[0], tmp[1]], rot: k.rot, W: k.W }, frame, inp.V, inp.others, terrainW);
    const L = lipLine(inp.V, [tmp[0], tmp[1]], m.hb), off = !L || Math.abs(L.centre) > 0.5 || Math.abs(k.W - L.len) > Math.max(1, 0.15 * L.len);
    if (!off) continue;
    if (r.cls === 'HIP' || m.mode === 'V1' || r.id === 'PK-COSY-18') exempt.push(r.id); else bad.push(`${r.id}: ${L ? `centre ${L.centre.toFixed(2)} W ${k.W.toFixed(2)} lip ${L.len.toFixed(2)}` : 'no lip line'}`);
  }
  assert.deepEqual(bad, []);
  assert.deepEqual(exempt.sort(), ['HIP-BIGPARK-01', 'HIP-BIGPARK-03', 'HIP-BIGPARK-04', 'HIP-SOFTPEAK_PARK-01', 'HIP-SOFTPEAK_PARK-02', 'PK-COSY-18', 'PK-SOFTPEAK_TOP-01', 'PK-SOFTPEAK_TOP-02']);
});

test('take-offs: PK-SOFTPEAK_TOP-01 and -02 (a slab that falls away) are launched from their drop edge (V1)', () => {
  for (const id of ['PK-SOFTPEAK_TOP-01', 'PK-SOFTPEAK_TOP-02']) {
    const r = FEATURES.find((q) => q.id === id), k = KICK.get(id), inp = recordInputs(r), tmp = [0, 0]; H.mapToWorld(k.c[0], k.c[1], tmp);
    const m = measure({ c: [tmp[0], tmp[1]], rot: k.rot, W: k.W }, frame, inp.V, inp.others, terrainW);
    assert.equal(m.mode, 'V1');
  }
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
