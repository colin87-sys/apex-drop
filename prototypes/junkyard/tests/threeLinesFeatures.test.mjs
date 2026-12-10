// THREE LINES (PLAN 9.2, 9.4): the features built so far (records with step <= BUILT_STEP). Re-run in every feature PR as BUILT_STEP grows.
//   G1 identity: every part is built from its own mesh (triangle count of the pack mesh, its own matrix) or its own capsule chain (ends within 1 mm of
//      the spec); no record is drawn or ridden by a generic generator.
//   G2 take-offs (line features with a pack speed): the passive autopilot set to the pack's take-off speed and to plus and minus 2 m/s takes off from its
//      own kicker within 2 m/s of it, flies within 3 m and 0.3 real seconds of the pack's flight model at its take-off speed (Shredders: g 10, drag
//      0.01914 v^2; tools/threelines/ride.mjs reference()) and rides away without a respawn.
//   G3 safety: a rider 1.5 m to either side of the line, no input, ends on the snow, moving, with no respawn.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'threelines';
const L = await import('../src/park/layout.js');
const B = await import('../src/park/layout/threelines/build.js');
const { MESHES } = await import('../src/park/layout/threelines/data/meshes.js');
const R = await import('../tools/threelines/ride.mjs');
const recs = B.builtRecords();
const mm = 1e-3;

test('G1: every built part is its own mesh or capsule chain; nothing generic', () => {
  assert.ok(recs.length > 0);
  const ids = new Set([...L.MESH_SURFACES.map((s) => s.id), ...L.ROOFS.map((s) => s.id)]);
  for (const r of recs) {
    r.parts.forEach((p, i) => {
      if (p.shape === 'mesh') assert.ok(MESHES[p.mesh] && MESHES[p.mesh].nt > 0, `${r.id} part ${i}: ${p.mesh}`);
      if (p.role === 'ground' || p.role === 'roof') assert.ok(ids.has(i ? `${r.id}.${i}` : r.id), `${r.id} part ${i} not built`);
    });
    const caps = r.parts.filter((p) => p.role === 'rail');
    // (a pipe that starts inside its kicker is ridden from 1 m past the lip, build.js trimInKicker: its capsules lie on the whole pipe, ptsFull)
    if (caps.length) {
      let rails = L.RAILS.filter((q) => q.src === r.src && q.line === r.line);
      // (a record whose pipe is another's to the millimetre, Petrov's R8 Pipe 2886 on WallRAIL 2881, is ridden as that rail: build.js keeps one)
      if (!rails.length && L.MANIFEST.find((m) => m.id === r.id)?.as.includes('the same as another rail')) rails = L.RAILS.filter((q) => q.line === r.line);
      assert.ok(rails.length, `${r.id}: no rail`);
      for (const c of caps) {
        const a = B.toMap(...c.capsule.a), b = B.toMap(...c.capsule.b);
        for (const P of [a, b]) assert.ok(rails.some((q) => (q.ptsFull || q.pts).some((p) => Math.hypot(p[0] - P[0], p[1] - P[2], p[2] - P[1]) < mm)), `${r.id}: capsule end ${P.map((v) => v.toFixed(3))} not on its rail`);
        assert.ok(rails.some((q) => q.rs.includes(c.capsule.r)), `${r.id}: radius`);
      }
    }
    // (build.js NOT_KICKERS: the two Rounded QPs and QP Takeoff 06 Large Right are built as ground with no kicker record)
    if (r.takeoff && !B.NOT_KICKERS.has(r.id)) { const k = L.KICKERS.find((q) => q.id === r.id); assert.ok(k && k.mesh === true && (k.exact === true || k.rederived === true), `${r.id}: kicker record`); }
    // (build.js kicker(): a derived take-off whose run read across the ramp, PEAK-go7619, is re-derived from its mesh's uphill axis: mesh, not exact)
  }
  for (const k of L.KICKERS) assert.ok(recs.some((r) => r.id === k.id), `${k.id}: a kicker with no record`);
});

const LINE_KICKS = recs.filter((r) => r.role === 'line' && r.takeoff && r.takeoff.v_real && r.line === 'peak').map((r) => r.id);
test('G2: line take-offs at the pack speed and plus and minus 2 m/s fly the pack\'s flight within 3 m and 0.3 s', () => {
  assert.ok(LINE_KICKS.length > 0);
  for (const id of LINE_KICKS) {
    const k = L.KICKERS.find((q) => q.id === id);
    for (const dv of [-2, 0, 2]) {
      const v = k.vReal + dv, o = R.takeoffRide(id, v);
      const tag = `${id} at ${v.toFixed(1)}`;
      assert.ok(o.took && o.took.from === id, `${tag}: took off from ${JSON.stringify(o.took)}`);
      assert.ok(o.land, `${tag}: no landing`);
      // the run-in governor brings the rider to the lip within 2 m/s of the set speed (a short run from a start on the slope); the flight is held to the
      // pack's model at the speed it actually took off with (the pack's own tables move by 10 m between 18 and 20 m/s where the landing changes)
      assert.ok(Math.abs(o.took.vReal - v) < 2, `${tag}: took off at ${o.took.vReal.toFixed(2)}`);
      // a flight that lands on one of the line's own rails (Jump Takeoff 03 Small (1) at 20 m/s comes down on the fallen tree, as the ghost does at 19) is
      // that rail's ride, not a snow landing the model can be held to
      if (o.land.rail) { assert.ok(recs.some((q) => q.role === 'line' && L.RAILS.some((x) => x.id === o.land.rail && x.src === q.src)), `${tag}: landed on ${o.land.rail}`); continue; }
      assert.ok(Math.abs(o.dist - o.ref.dist) < 3, `${tag}: distance ${o.dist.toFixed(2)} against ${o.ref.dist.toFixed(2)}`);
      assert.ok(Math.abs(o.land.airReal - o.ref.air) < 0.3, `${tag}: air ${o.land.airReal.toFixed(2)} against ${o.ref.air.toFixed(2)}`);
      assert.ok(!o.end.respawned && o.end.speedReal > 3, `${tag}: rides away ${JSON.stringify(o.end)}`);
    }
  }
});

test('G3: 1.5 m to either side, no input: on the snow, moving, no respawn', () => {
  for (const id of LINE_KICKS) for (const side of [-1.5, 1.5]) {
    const o = R.takeoffRide(id, L.KICKERS.find((q) => q.id === id).vReal, { side, passive: true });
    assert.ok(!o.end.respawned && o.end.speedReal > 2, `${id} ${side}: ${JSON.stringify(o.end)}`);
  }
});

// PLAN 2.1 row 4 and 9.4 (rails): the fallen tree (go7948, a bend rail on its capsule chain) is reached from Jump Takeoff 03 Small (1) with a tap at the lip,
// as the ghost does: the rider lands on it, rides the whole chain to its end and leaves; on the rail within 1 m/s of the ghost's 11.3 m/s
test('G4: the fallen tree: a tap at go7759 lands on it, rides it to its end', { skip: !recs.some((r) => r.id === 'PEAK-go7948') }, () => {
  const o = R.takeoffRide('PEAK-go7759', L.KICKERS.find((q) => q.id === 'PEAK-go7759').vReal, { pop: true });
  assert.ok(o.popped, 'popped');
  const g = o.grinds.find((q) => q.rail === 'PEAK-go7948');
  assert.ok(g, `grinds ${JSON.stringify(o.grinds)}`);
  assert.ok(Math.abs(g.vReal - 11.3) < 1, `on the rail at ${g.vReal.toFixed(2)}`);
  const q = L.RAILS.find((r) => r.id === 'PEAK-go7948'), e = q.pts[q.pts.length - 1];
  assert.ok(Math.hypot(g.x - e[0], g.z - e[1]) < 1, `left at ${g.x.toFixed(1)}, ${g.z.toFixed(1)}, the end is ${e[0].toFixed(1)}, ${e[1].toFixed(1)}`);
  assert.ok(!o.end.respawned && o.end.speedReal > 3, JSON.stringify(o.end));
});

test('G5: Peak Park terrain molders are not built (they shape the heightmap in Shredders; the ghost rides the terrain through them)', () => {
  const RAW = B.builtRecords(99).length; // (the filter is in builtRecords itself)
  assert.ok(RAW > 0);
  for (const s of L.MESH_SURFACES) assert.ok(!s.id.startsWith('PEAK-go785'), `${s.id}: the Gnarnia park molding is built`);
  for (const k of L.KICKERS) assert.ok(!B.NOT_KICKERS.has(k.id) && k.id !== 'PEAK-go1037', `${k.id}: should not be a kicker`);
  assert.equal(L.LIFT_GATES.find((g) => g.line === 'peak').r, 12);
});
