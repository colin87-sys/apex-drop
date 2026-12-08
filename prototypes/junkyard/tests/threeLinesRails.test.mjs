// THREE LINES (PLAN 9.4, each rail): every built rail of a feature step from Maple Acres on, ridden from its own axis 10 m before its first point at the
// pack's speed (or 8.5 m/s, the stair-rail speed of the video, where the pack has none), no steering; a neighbour, which the automatic hop-on leaves to
// the player as in Shredders, with a tap timed as a player would (the tap distance, 1 to 8 m before the entry, that locks nearest its start).
//   R1 the rider locks within 3.5 m of the first point, rides the whole chain to its last point (within 0.5 m) and leaves at the end, and the speed it
//      gains or loses on the rail is within 1 m/s of Shredders' rail law from the same lock speed (g 10, mu 0.04, the ground's v^2 drag;
//      tools/threelines/ride.mjs railReference). A rail that continues into the next (the stair rail 136 into 134) hands over to it.
//   R2 Maple Acres from the hub (PLAN 2.2, features 1 and 2): the autopilot rides the top-deck rail 138 from its entry at 8 to 9.5 m/s (the pack's
//      assumed 8.0, the video's 8.5), and the stair rail 134 next.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'threelines';
const L = await import('../src/park/layout.js');
const R = await import('../tools/threelines/ride.mjs');
const { createRider } = await import('../src/sim/rider.js');
const { createAutopilot } = await import('../src/sim/autopilot.js');
const { ADAPT } = await import('../src/park/layout/threelines/adapt.js');
const { hfAt } = await import('../src/park/heightfield.js');

// pack speeds into a rail (maple_lower_datapack/line.json speed_in_mps)
const PACK_V = { 'MAPLE-cat138': 8.0, 'MAPLE-cat134': 9.41 };
const rails = L.RAILS.filter((q) => q.line === 'maple' && !q.scenery); // (the scenery rails: R3)
/** Plan metres at the end of a rail's chain whose top is under the snow + 0.05 m. */
function buriedTail(id) {
  const P = L.RAILS.find((o) => o.id === id).pts, rr = L.RAILS.find((o) => o.id === id).r;
  let d = 0;
  for (let i = P.length - 1; i > 0; i--) {
    const a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let u = 1; u >= 0; u -= 0.05) { const x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u, y = a[2] + (b[2] - a[2]) * u; if (y + rr > hfAt(x, z) + 0.05) return d + l * (1 - u); }
    d += l;
  }
  return d;
}

// the step 17 fill-in (the scene's neighbours along the line) rails that are reported, not failed: three stand too high to hop onto from the snow and no
// kicker in the scene feeds them; two keep more speed than Shredders' rail law (an elbow and a wall pipe ridden against the fall line)
const STEP17_REPORTED = {
  'MAPLE-cat54': 'starts 4.25 m above the snow (a down rail off a deck)', 'MAPLE-cat70': 'a banana 1.6 to 2.4 m above the snow',
  'MAPLE-cat137': '1.8 to 2.3 m above the snow', 'MAPLE-cat132': 'elbow, keeps more speed than the law', 'MAPLE-cat127': 'wall pipe, keeps more speed than the law',
};
test('R1: each rail is ridden end to end at the Shredders rail law', () => {
  assert.ok(rails.length > 0);
  for (const q of rails) {
    if (q.id === 'MAPLE-cat134') continue; // (its axis back runs up the stair rail 136: checked as 136's hand-over)
    if (STEP17_REPORTED[q.id]) { const o = R.railRide(q.id, 8.5, { tap: true }); console.log(`R1 reported ${q.id}: ${STEP17_REPORTED[q.id]}; ` + (o.own ? o.rails.map((h) => `${h.rail} ${h.vIn.toFixed(2)} -> ${h.vOut.toFixed(2)}, Shredders ${h.ref.toFixed(2)}`).join(', ') : 'no lock from the snow')); continue; }
    const o = R.railRide(q.id, PACK_V[q.id] ?? 8.5, { tap: q.alt });
    const g = o.own;
    assert.ok(g, `${q.id}: no lock (${JSON.stringify(o.rails)})`);
    assert.ok(g.atEntry < 3.5, `${q.id}: locked ${g.atEntry.toFixed(1)} m along`);
    for (const h of o.rails) {
      assert.equal(h.how, 'end', `${h.rail}: left by ${h.how}`);
      // (the end: its last point, or where the chain goes into the snow, top under the snow + 0.05 m, as C rail 149's last 1.2 m does)
      assert.ok(h.toExit < 0.5 + buriedTail(h.rail), `${h.rail}: left ${h.toExit.toFixed(2)} m before its end`);
      assert.ok(Math.abs((h.vOut - h.vIn) - (h.ref - h.vIn)) <= 1, `${h.rail}: ${h.vIn.toFixed(2)} -> ${h.vOut.toFixed(2)}, Shredders ${h.ref.toFixed(2)}`);
    }
    if (q.id === 'MAPLE-cat136') assert.deepEqual(o.rails.map((h) => h.rail), ['MAPLE-cat136', 'MAPLE-cat134'], '136 hands over to 134');
  }
});

// (the video's order, VIDEO_CHECK.md V1 and V2: 138, then the stair rail 136 into 134. A pop at 138's end aims at 136: the autopilot's railPops)
test('R2: Maple Acres from the hub: the top-deck rail 138 from its entry, then the stair rail 136 into 134', () => {
  const sp = L.SPAWNS.find((s) => s.line === 'maple');
  const r = createRider({ spawn: sp }), ap = createAutopilot({ line: 'maple', railPops: true });
  const grinds = []; let t = 0, seen = 0;
  while (t < 14) {
    r.step(1 / 120, ap.input(r)); t += 1 / 120;
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'grind') { const g = L.RAILS.find((o) => o.id === e.rail); grinds.push({ rail: e.rail, v: r.speedNow / ADAPT.SPEED_FACTOR, at: Math.hypot(r.x - g.pts[0][0], r.z - g.pts[0][1]), t }); }
      if (e.type === 'respawn') assert.fail(`respawn at ${t.toFixed(1)} s`);
    }
  }
  assert.ok(grinds.length >= 2, JSON.stringify(grinds));
  assert.equal(grinds[0].rail, 'MAPLE-cat138');
  assert.ok(grinds[0].at < 0.5 && grinds[0].v >= 8 && grinds[0].v <= 9.5, JSON.stringify(grinds[0]));
  assert.equal(grinds[1].rail, 'MAPLE-cat136');
  assert.equal(grinds[2]?.rail, 'MAPLE-cat134');
});

// PLAN 7.4: the big volcano (186) is ridden on heading 290 as the real mesh; a rider arriving at 12 to 13 m/s gets 2 to 2.5 s of air (the video: about
// 2 s) and rides away. (Its pack lip angle, 85.7 degrees, is the crater hole's inner wall: the face ridden rises 5 m at 40 to 45 degrees.)
test('V1: the volcano at 12 and 13 m/s: 1.9 to 2.6 s of air, then riding on', () => {
  for (const v of [12, 13]) {
    const o = R.takeoffRide('MAPLE-cat186', v);
    assert.ok(o.took && o.land, `${v}: ${JSON.stringify(o.took)} ${JSON.stringify(o.land)}`);
    const air = o.land.air * ADAPT.SPEED_FACTOR; // (engine seconds to real: x 1.225)
    assert.ok(air >= 1.9 && air <= 2.6, `${v}: ${air.toFixed(2)} s of air`);
    assert.ok(!o.rideAway.respawn && o.end.speedReal > 3, `${v}: ${JSON.stringify(o.rideAway)}`);
  }
});

// R3 the rideable scenery (build.js addScenery, the scenes' own rail colliders beside the lines): ridden straight up its axis at 8.5 m/s with a tap, at
// least 90 percent lock and ride to their end (a few stand on roofs or in corners, reached only from a kicker or a roof)
test('R3: the scenery rails are rideable with a tap', async () => {
  const sc = L.RAILS.filter((q) => q.scenery);
  assert.ok(sc.length > 30, `${sc.length}`); // (35 since the step 17 fill-in built the scene's own neighbours that the scenery rails stood in for)
  // (reported, not counted: a rail whose run-up along its axis meets a solid side (a wall rail, a rail on a roof or behind a fence: reached from the
  // wall, the roof or a kicker), or that starts out of a hop's reach, over 1.8 m above the snow)
  const { GROUND_WALLS, wallDist } = await import('../src/park/colliders.js');
  const { snowAt } = await import('../src/park/terrain.js');
  const blocked = (q) => {
    const a = q.pts[0], b = q.pts[1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
    if (a[2] - snowAt(a[0], a[1]) > 1.8) return 'high';
    for (let d = 0.5; d <= 10; d += 0.5) { const x = a[0] - ux * d, z = a[1] - uz * d; if (GROUND_WALLS.some((w) => !w.ceil && x > w.px0 && x < w.px1 && z > w.pz0 && z < w.pz1 && wallDist(w, x, z).d <= 0)) return 'walled'; }
    return null;
  };
  const why = Object.fromEntries(sc.map((q) => [q.id, blocked(q)]));
  const open = sc.filter((q) => !why[q.id]);
  const ok = open.filter((q) => { const g = R.railRide(q.id, 8.5, { tap: true }).own; return g && g.how === 'end' && g.toExit < 1; });
  console.log(`R3 scenery rails ridden end to end: ${ok.length} of ${open.length} with an open run-up (${sc.length - open.length} reported: ${sc.filter((q) => why[q.id]).map((q) => `${q.id} ${why[q.id]}`).join(', ')})`);
  assert.ok(ok.length >= 0.9 * open.length, `${ok.length} of ${open.length}`);
});
