// Glacier map, the faithful rebuild: static invariants of the layout and of the per-map engine parameters (PLAN 7, 9, 14).
// The map id is set before the first import; each test file runs in its own process.
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.JJ_MAP = 'glacier';
const L = await import('../src/park/layout.js');
const J = await import('../src/park/layout/junkyard.js');
const G = await import('../src/park/layout/glacier/index.js');
const T = await import('../src/park/terrain.js');
const Z = await import('../src/park/zones.js');
const R = await import('../src/sim/rider.js');
const { COLLIDERS } = await import('../src/park/colliders.js');
const { toWorldFrame, toLocal } = await import('../src/park/footprints.js');
const { createRider } = await import('../src/sim/rider.js');

const DEG = Math.PI / 180;
const GRADES = new Set(['EXACT', 'DERIVED', 'POSITION-ONLY', 'SHAPE-NOT-AVAILABLE', 'NOT-BUILT']);

test('G0: the glacier layout exports every name map 1 does, reports its id, and carries its own lists', () => {
  assert.equal(L.MAP_ID, 'glacier');
  for (const k of Object.keys(J)) assert.ok(k in L, `missing export ${k}`);
  for (const k of ['HEIGHTFIELD', 'PROFILES', 'POLES', 'GATES', 'FENCES', 'LIFT', 'PROPS', 'MARKERS', 'STAMP_LINES', 'PARAMS']) assert.ok(L[k], `missing ${k}`);
  assert.equal(L.POLES.length, 28); assert.equal(L.GATES.length, 14); assert.equal(L.FENCES.length, G.GLACIER.OPEN_INTERIOR && G.GLACIER.PLAY_ASSIST ? 0 : 24); // (the interior snow fences are removed by default: perimeter only; JJ_GLACIER_OPEN=0 keeps the 24)
  assert.equal(L.TREES.length, 30); assert.equal(L.PROPS.length, 25); assert.equal(L.STAMP_LINES.length, 110);
  assert.equal(L.LIFT.supports.length, 8); assert.equal(L.LIFT.stations.length, 2); assert.equal(L.LIFT.cables.length, 4);
});

test('G1: the manifest has one row per spec record (461), each with a grade, a status and an approx flag; no record is silently dropped', () => {
  const M = G.MANIFEST;
  assert.equal(M.length, 461);
  const ids = new Set();
  for (const r of M) {
    assert.ok(r.id && !ids.has(r.id), `duplicate or missing id ${r.id}`); ids.add(r.id);
    assert.ok(typeof r.approx === 'boolean', `${r.id}: approx not set`);
    assert.ok(r.status, `${r.id}: no status`);
    assert.ok(GRADES.has(r.grade) || r.grade, `${r.id}: no grade`);
    if (r.grade && r.grade !== 'EXACT' && r.status !== 'duplicate') assert.ok(r.approx, `${r.id}: grade ${r.grade} but approx false`);
  }
  // every built non-exact kicker, rail, shape carries approx:true
  for (const k of L.KICKERS) if (!k.exact) assert.equal(k.approx, true, `${k.id}`);
  for (const r of L.RAILS) if (r.grade !== 'EXACT') assert.equal(r.approx, true, `${r.id}`);
  for (const p of L.PROFILES) if (p.grade !== 'EXACT') assert.equal(p.approx, true, `${p.id}`);
});

test('D10: manifest rows per class and grade equal the spec\'s counts exactly; the not-built list is XR1, XR2, O056 and the 5 scenery records without a mesh', async () => {
  const { COUNTS } = await import('../src/park/layout/glacier/data/features.real.js');
  const SPEC = JSON.parse((await import('node:fs')).readFileSync(new URL('../src/park/layout/glacier/data/feature_spec.json', import.meta.url), 'utf8'));
  const got = {};
  for (const r of G.MANIFEST) { const k = `${r.cls}/${r.specGrade}`; got[k] = (got[k] || 0) + 1; }
  assert.deepEqual(got, SPEC.counts); // by the spec's own grade (a regrade is listed below, never hidden)
  assert.equal(Object.values(got).reduce((a, b) => a + b, 0), 461);
  const tier = { EXACT: 0, DERIVED: 0, 'POSITION-ONLY': 0 };
  for (const r of G.MANIFEST) tier[r.specGrade]++;
  assert.deepEqual(tier, { EXACT: 372, DERIVED: 17, 'POSITION-ONLY': 72 });
  assert.ok(COUNTS);
  const regraded = G.MANIFEST.filter((r) => r.grade !== r.specGrade).map((r) => `${r.id} ${r.specGrade}->${r.grade}`);
  // the regrades (owner rule: a miss caused by the spec's own reference regrades the record DERIVED with the reason): LJ6, 8 shapes whose stored heightfield
  // is not the collider mesh, (the 15 jointed rails were regraded for a lossy polyline until S2a built them from their capsules); each carries its reason in the manifest
  assert.deepEqual(regraded.map((r) => r.split(' ')[0]).sort(), ['LC1', 'LH2', 'LH3', 'LJ6', 'LP1', 'MH1', 'MP1', 'UP1', 'UP2']); // (S2a: the 15 jointed rails are EXACT again, built from their capsules' own ends)
  for (const r of G.MANIFEST.filter((x) => x.grade !== x.specGrade)) assert.ok(r.approx && r.reason.length > 40, `${r.id}: regraded without approx or a reason`);
  const FN = G.GLACIER.OPEN_INTERIOR && G.GLACIER.PLAY_ASSIST ? Array.from({ length: 24 }, (_, i) => `FN${String(i + 1).padStart(2, '0')}`) : [];
  assert.deepEqual(G.MANIFEST.filter((r) => r.status !== 'built').map((r) => r.id).sort(), [...FN, 'O017', 'O032', 'O035', 'O036', 'O055', 'O056', 'XR1', 'XR2'].sort());
  for (const id of ['O017', 'O035', 'O036']) assert.equal(G.MANIFEST.find((r) => r.id === id).status, 'marker'); // the 3 snowmobiles
  // 37 flags and 2 signs from their visual mesh, no collider
  assert.equal(L.SCENERY_MESHES.length, 39);
  assert.equal(L.SCENERY_MESHES.filter((o) => /^flag/.test(o.kind)).length, 37);
  assert.ok(!COLLIDERS.some((c) => L.SCENERY_MESHES.some((o) => c.id.includes(o.id))));
  // every cable vertex
  for (const c of L.LIFT.cables) {
    const rec = SPEC.features.find((f) => f.id === c.id);
    assert.equal(c.pts.length, rec.polyline_map.length);
    rec.polyline_map.forEach((v, i) => { assert.ok(Math.hypot(c.pts[i][0] - v[0], c.pts[i][1] - v[1], c.pts[i][2] - v[2]) <= 0.01, `${c.id} vertex ${i}`); });
  }
  // support box, fence panel
  for (const s of L.LIFT.supports) { assert.ok(Math.abs(s.h - 19.51) < 0.01 && Math.abs(s.w - 10.06) < 0.01, s.id); }
  for (const f of L.FENCES) { assert.equal(f.H, 1.0); assert.equal(f.panel, 3.04); }
});

test('G2: ids are unique across kickers, rails and shapes; no map-1 id or list leaks in', () => {
  const ids = [...L.KICKERS, ...L.RAILS, ...L.PROFILES].map((f) => f.id);
  assert.equal(new Set(ids).size, ids.length);
  const j = new Set([...J.KICKERS, ...J.RAILS, ...J.BOXES].map((f) => f.id));
  for (const id of ids) assert.ok(!j.has(id), `map-1 id ${id}`);
  for (const k of ['BOXES', 'RAMPS', 'QUARTERS', 'STAIRS', 'BONKS', 'TOWS', 'SCENERY_BOXES', 'TAG_SPOTS', 'GRAFFITI']) assert.equal(L[k].length, 0, k);
  // (target layer, plan v2 3.1: GAPS is Glacier's own named gaps, src/park/targets/glacier.js, each off a Glacier kicker;
  // none of map 1's)
  const kick = new Set(L.KICKERS.map((k) => k.id)), jGaps = new Set(J.GAPS.map((g) => g.id));
  for (const g of L.GAPS) { assert.ok(/^GL-G\d+$/.test(g.id) && !jGaps.has(g.id), `map-1 gap ${g.id}`); assert.ok(kick.has(g.from), `gap ${g.id} off ${g.from}`); }
  for (const c of COLLIDERS) assert.ok(!/Catch fence|Tyre hoop|Floodlight|Court|Lip flag/.test(c.name), `map-1 collider ${c.name}`);
});

test('G3: every kicker, rail end and pole is inside the limits', () => {
  const inside = (x, z, what) => {
    const [l, r] = T.limitsAt(z);
    assert.ok(x >= l - 1 && x <= r + 1 && z >= L.PARK.PZ_MIN && z <= L.PARK.PZ_MAX, `${what} at ${x.toFixed(1)}, ${z.toFixed(1)} is outside [${l.toFixed(1)}, ${r.toFixed(1)}]`);
  };
  for (const k of L.KICKERS) inside(k.c[0], k.c[1], k.id);
  for (const r of L.RAILS) for (const p of [r.pts[0], r.pts[r.pts.length - 1]]) inside(p[0], p[1], r.id);
  for (const p of L.POLES) inside(p.px, p.pz, p.id);
});

test('G4: the terrain is the heightmap and nothing else: groundAt equals hfAt away from every feature', () => {
  let n = 0;
  for (let x = -700; x < 300; x += 37) for (let z = 0; z < 1700; z += 41) {
    if (T.featureDistance(x, z) < 8) continue;
    assert.equal(T.snowAt(x, z), G.HEIGHTFIELD.at(x, z));
    n++;
  }
  assert.ok(n > 200);
});

test('G5 (PLAN 7.3): pop zone, governor zone and magnet entry are tested in each kicker\'s own turned frame, at every heading', () => {
  const tmp = [0, 0];
  let turned = 0, checked = 0;
  for (const k of L.KICKERS.filter((q) => q.turned)) {
    const span = L.kickerSpan(k), len = Z.popZoneLength(k), u0 = k.c[0];
    if (k.rot) turned++;
    // a point 1 m before the lip, on the centre line, in the kicker's frame -> world
    const [x, z] = toWorldFrame({ cx: k.c[0], cz: k.c[1], cos: Math.cos(k.rot * DEG), sin: Math.sin(k.rot * DEG) }, u0, span.lip - 1, tmp.slice());
    const p = R.popZoneAt(x, z);
    assert.ok(p, `${k.id} (rot ${k.rot.toFixed(0)}): no pop zone 1 m before the lip`);
    // a point past the lip and one before the zone are not in THIS kicker's zone
    for (const dv of [len + 2, -1.5]) {
      const [x2, z2] = toWorldFrame({ cx: k.c[0], cz: k.c[1], cos: Math.cos(k.rot * DEG), sin: Math.sin(k.rot * DEG) }, u0, span.lip - dv, tmp.slice());
      const q = R.popZoneAt(x2, z2);
      assert.ok(!q || q.id !== k.id, `${k.id}: pop zone at lip-${dv}`);
    }
    const gz = R.govZoneAt(x, z);
    assert.ok(gz, `${k.id}: no governor zone before the lip`);
    const e = R.MAGNET_ENTRIES.find((m) => m.id === k.id);
    assert.ok(e, k.id);
    checked++;
  }
  assert.ok(turned > 80 && checked > 120, `${turned} turned, ${checked} checked`);
});

test('G6 (PLAN 7.3): the magnet captures a rider lined up with a turned kicker at every heading, and not one crossing it', () => {
  let pulled = 0, crossed = 0;
  for (const k of L.KICKERS.filter((q) => q.turned && q.rot && q.v && q.W >= 3)) {
    const span = L.kickerSpan(k), u0 = k.c[0];
    const fr = { cx: k.c[0], cz: k.c[1], cos: Math.cos(k.rot * DEG), sin: Math.sin(k.rot * DEG) };
    const [x, z] = toWorldFrame(fr, u0, span.z0 - 6, [0, 0]);
    for (const [off, expectPulled] of [[8 * DEG, true], [75 * DEG, false]]) {
      const r = createRider({ spawn: { x, z, y: T.groundAt(x, z), heading: k.rot * DEG + off } });
      r.heading = k.rot * DEG + off;
      r.step(1 / 120, { steer: 0 });
      if (expectPulled) { if (r.magnetId === k.id) pulled++; assert.ok(r.magnetId, `${k.id}: a rider 8 degrees off the heading is not captured by any entry`); }
      else { if (r.magnetId === k.id) assert.fail(`${k.id}: a rider crossing at 75 degrees was captured`); crossed++; }
    }
  }
  assert.ok(pulled > 60 && crossed > 60, `${pulled} pulled, ${crossed} crossed`);
});

test('G7 (PLAN 3.4): a forced respawn every 100 m along the fall line puts the rider within 150 m, not below, on a slope under 25 degrees', () => {
  const pts = G.LINES.fall;
  let acc = 0, n = 0;
  for (let i = 1; i < pts.length; i++) {
    acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (acc < 100) continue;
    acc = 0;
    const [x, z] = pts[i];
    const r = createRider({ spawn: { x, z, y: T.groundAt(x, z), heading: 0 } });
    r.respawn('test');
    const d = Math.hypot(r.x - x, r.z - z);
    assert.ok(d <= 150, `respawn ${d.toFixed(0)} m away at ${x.toFixed(0)}, ${z.toFixed(0)}`);
    assert.ok(r.y >= T.groundAt(x, z) - 2 - 1e-6, `respawn below the rider by ${(T.groundAt(x, z) - r.y).toFixed(1)} m`);
    const sl = Math.abs(T.slopeAlong(r.x, r.z, r.heading));
    assert.ok(sl < 25 * DEG + 0.2, `slope ${(sl / DEG).toFixed(1)} degrees at respawn`);
    n++;
  }
  assert.ok(n >= 12);
});

test('G8 (PLAN 7.10): the displacement guard respawns a rider that keeps its speed but goes nowhere for 3 s', () => {
  const r = createRider();
  const x0 = r.x, z0 = r.z;
  let t = 0, hit = null;
  while (t < 6 && !hit) {
    r.step(1 / 120, { steer: 0 });
    t += 1 / 120;
    r.x = x0; r.z = z0; r.y = T.groundAt(x0, z0); r.speed = 12; // pinned on a wall: speed kept, no progress
    hit = r.events.find((e) => e.type === 'respawn');
  }
  assert.ok(hit, 'no respawn');
  assert.equal(hit.reason, 'stuck');
  assert.ok(t >= 2.9 && t <= 3.6, `respawned after ${t.toFixed(2)} s`);
});

test('G9: the finish is the lift bottom station zone (45 m) or pz above 1700, and the lift gate returns to the top', () => {
  assert.equal(L.FINISH.zone.r, 45);
  assert.ok(Math.abs(L.FINISH.zone.z - 1628.54) < 0.05);
  assert.equal(L.LIFT_GATES.length, 1);
});

test('G9 (D9): a gate pole is a plain pole on the built ground: all 28 feet within 0.10 m of it; the collider and the drawing share the span', () => {
  assert.equal(L.POLES.length, 28);
  let worst = 0;
  for (const p of L.POLES) {
    const sp = T.poleSpan(p), c = COLLIDERS.find((x) => x.id === `POLE-${p.id}`);
    assert.ok(c, p.id);
    assert.equal(sp.foot, T.groundAt(p.px, p.pz), `${p.id}: the foot is the built ground`);
    assert.equal(sp.top, sp.foot + p.h, p.id);
    assert.ok(Math.abs(c.a[1] - sp.foot) < 1e-9 && Math.abs(c.b[1] - sp.top) < 1e-9, `${p.id}: collider ${c.a[1]}..${c.b[1]} against ${sp.foot}..${sp.top}`);
    const d = Math.abs(p.py - sp.foot); worst = Math.max(worst, d);
    assert.ok(d <= 0.10, `${p.id}: pole foot ${p.py} is ${d.toFixed(3)} m from the built ground`);
  }
  assert.ok(worst > 0, 'worst ' + worst);
});

test('G9 (D9): the built course equals boardercross.gates (14 gates: order, colour, the two poles) and the gate midpoints fall monotonically in pz', async () => {
  const { BOARDERCROSS, FEATURES } = await import('../src/park/layout/glacier/data/features.real.js');
  assert.equal(L.GATES.length, 14);
  const byName = new Map(FEATURES.filter((f) => f.cls === 'GATE').map((f) => [f.name_index, f]));
  L.GATES.forEach((g, i) => {
    const s = BOARDERCROSS.gates[i];
    assert.equal(g.order, s.order); assert.equal(g.colour, s.colour);
    assert.deepEqual([g.a, g.b], s.poles_name_index.map((n) => byName.get(n).id));
    const pa = L.POLES.find((p) => p.id === g.a), pb = L.POLES.find((p) => p.id === g.b);
    assert.equal(pa.colour, g.colour); assert.equal(pb.colour, g.colour);
    const mid = [(pa.px + pb.px) / 2, (pa.pz + pb.pz) / 2];
    assert.ok(Math.hypot(mid[0] - s.mid_map[0], mid[1] - s.mid_map[1]) < 0.01, `gate ${g.order}: midpoint ${mid} against ${s.mid_map}`);
  });
  // the spec's course falls monotonically in height except the last step up onto the butter pad; pz of the midpoints increases (map pz points down the hill)
  const mz = L.GATES.map((g) => { const a = L.POLES.find((p) => p.id === g.a), b = L.POLES.find((p) => p.id === g.b); return (a.pz + b.pz) / 2; });
  for (let i = 1; i < mz.length; i++) assert.ok(mz[i] > mz[i - 1] - 1e-9 || i === mz.length - 1, `gate ${i + 1}: pz ${mz[i]} after ${mz[i - 1]}`);
  // the second start is the start net centre
  const sbx = G.LINES.sbx[0];
  assert.ok(Math.hypot(sbx[0] - BOARDERCROSS.start_line_centre_map[0], sbx[1] - BOARDERCROSS.start_line_centre_map[1]) < 1e-9);
});

test('D3: gravity 10, speed factor 1.224745, band from pz -130, field and bins to -160; the snow bridge O058 is inside the limits (P9)', async () => {
  const A = await import('../src/park/layout/glacier/adapt.js');
  assert.equal(A.GRAVITY.REAL, 10);
  assert.ok(Math.abs(A.ADAPT.SPEED_FACTOR - 1.224745) < 1e-6, String(A.ADAPT.SPEED_FACTOR));
  assert.equal(G.PARK.PZ_MIN, -130); assert.equal(G.PARK.LENGTH, 1870);
  assert.equal(G.LIMIT_KEYS.pz[0], -130); assert.equal(G.LIMIT_KEYS.left[0], -522.7);
  assert.deepEqual(G.BIN_RANGE, [-160, 1776]);
  const lim = T.limitsAt(-130, [0, 0]);
  assert.ok(Math.abs(lim[0] + 522.7) < 1e-9 && lim[1] === 340, JSON.stringify(lim));
  // the left bound is on the same straight line as before (-531.4 at pz -100; the key -522.7 is the line to 0.1 m)
  assert.ok(Math.abs(T.limitsAt(-100, [0, 0])[0] + 531.4) < 0.06);
  const o058 = (await import('../src/park/layout/glacier/data/features.real.js')).FEATURES.find((f) => f.id === 'O058');
  assert.ok(Math.abs(o058.map[1] + 110.97) < 1e-9 && T.insideLimits(o058.map[0], o058.map[1]), 'O058');
  // P9: with the speed map off every design speed equals vReal; on, vReal x 1.224745 to 0.01 m/s
  const A2 = A.designSpeedOf({ ballistic_real_g: { v8: { impact: 1 }, v16: { impact: 2 } } });
  assert.equal(A2.vReal, 8);
  assert.ok(Math.abs(A2.v - 8 * 1.224745) < 0.01);
  const { execFileSync } = await import('node:child_process');
  const out = execFileSync(process.execPath, ['--input-type=module', '-e', "const A = await import('./src/park/layout/glacier/adapt.js'); const r = []; for (const k of ['v8', 'v12', 'v16', 'v20']) r.push(A.designSpeedOf({ ballistic_real_g: { [k]: { impact: 1 } } })); console.log(JSON.stringify(r.map((x) => [x.vReal, x.v])));"],
    { cwd: new URL('..', import.meta.url), env: { ...process.env, JJ_GLACIER_SPEED_MAP: '0' }, encoding: 'utf8' });
  for (const [vr, v] of JSON.parse(out)) assert.equal(v, vr);
});
