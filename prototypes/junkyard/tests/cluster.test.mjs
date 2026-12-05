// Kicker clusters (FABLE-FEATURE-PLAN 3.1 and 3.5; layout/field.js `cluster`): kickers side by side that touch, each
// with its own height, length and lip angle. Stage A1, the primitive, on the fixture (tests/fixtures/
// cluster-fixture.js) on the bare lane, so no park feature is in the way and the park itself is unchanged:
// 1. Shape: members are contiguous on whole metres, 2 to 5, inside the limits; the helper refuses bad clusters.
//    The ground just inside both sides of each seam is each member's own height (no bleed, no gap of plain snow).
// - Footprints: one group per cluster, which also takes in a feature grouped with a member.
// - Render: the seam walls cover every seam where the members' heights differ.
// Stage A2, the sim (rider.js):
// 2. Each member launches: ridden straight at its centre and 0.4 m inside each edge, at two speeds, it takes off
//    with its own id and flies a sensible air for its size.
// 3. Each member lands on snow clear of the other members' ramps, an air of 1.2 s or more on 12 degrees or more,
//    and rides away without a respawn. The members ride differently: the biggest launch flies longest.
// 5. Seam fuzz: diagonal crossings of every seam and outer edge (3 speeds, 5 angles, 4 depths, both ways): no
//    respawn, no air longer than the cluster's longest straight air plus 0.5 s, no launch faster upward than its
//    fastest straight launch plus 1 m/s, never under the snow.
// 6. Naming: kickerAt on a 0.5 m grid over each cluster names the member whose strip holds the point.
// 7. Predictor: the predicted landing of a straight launch is within 3 m of the ridden one.
// Plus the seam rules: governor zones stop at a seam, the magnet never pulls across one, gold zones in frame.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FIXTURE_KICKERS } from './fixtures/cluster-fixture.js';
import { cluster, CLUSTER_LIMITS } from '../src/park/layout/field.js';

process.env.JJ_BARE_LANE = '1';
globalThis.JJ_FIXTURE_KICKERS = FIXTURE_KICKERS;
const L = await import('../src/park/layout.js');
const T = await import('../src/park/terrain.js');
const FOOTPRINTS_MOD = await import('../src/park/footprints.js');
const { FOOTPRINTS } = FOOTPRINTS_MOD;
const { kickerSpan } = L;

const CLUSTERS = {};
for (const k of L.KICKERS) if (k.cluster) (CLUSTERS[k.cluster] ||= []).push(k);
for (const ms of Object.values(CLUSTERS)) ms.sort((a, b) => a.slot - b.slot);

test('cluster: the fixture is in the layout, and only on the bare lane', () => {
  assert.deepEqual(Object.keys(CLUSTERS).sort(), ['FXECH', 'FXFAN', 'FXHIP']);
  assert.equal(L.KICKERS.filter((k) => k.cluster).length, 10);
});

test('cluster 1: members are contiguous on whole metres, inside the limits, with different launches', () => {
  const bad = [];
  for (const [id, ms] of Object.entries(CLUSTERS)) {
    if (ms.length < CLUSTER_LIMITS.MIN || ms.length > CLUSTER_LIMITS.MAX) bad.push(`${id}: ${ms.length} members`);
    ms.forEach((k, i) => {
      if (k.e0 !== Math.round(k.e0) || k.e1 !== Math.round(k.e1)) bad.push(`${k.id}: edges ${k.e0}, ${k.e1} not on whole metres`);
      if (k.e1 - k.e0 !== k.W) bad.push(`${k.id}: edges ${k.e0} to ${k.e1} for W ${k.W}`);
      if (k.seamL !== i > 0 || k.seamR !== i < ms.length - 1) bad.push(`${k.id}: seams ${k.seamL} ${k.seamR}`);
      if (k.group !== id || k.of !== ms.length || k.slot !== i) bad.push(`${k.id}: group ${k.group}, slot ${k.slot} of ${k.of}`);
      if (!k.rot && Math.abs(k.c[0] - (k.e0 + k.e1) / 2) > 1e-9) bad.push(`${k.id}: centre ${k.c[0]} off its strip`);
      if (i > 0 && ms[i - 1].e1 !== k.e0) bad.push(`${ms[i - 1].id} | ${k.id}: ${k.e0 - ms[i - 1].e1} m apart`);
    });
    if (new Set(ms.map((k) => `${k.H}/${k.lip}`)).size < 2) bad.push(`${id}: every member launches the same`);
  }
  assert.deepEqual(bad, []);
});

test('cluster 1: a turned outer member pivots about its inner lip corner (the seam is closed at the lip)', () => {
  const { rotFrame, toWorldFrame } = FOOTPRINTS_MOD;
  for (const k of L.KICKERS.filter((q) => q.cluster && q.rot)) {
    const inner = k.slot === 0 ? k.c[0] + k.W / 2 : k.c[0] - k.W / 2;
    const w = toWorldFrame(rotFrame(k), inner, k.c[1]);
    const lipRow = CLUSTERS[k.cluster].find((q) => !q.rot && !q.dz).c[1];
    assert.ok(Math.abs(w[0] - (k.slot === 0 ? k.e1 : k.e0)) < 1e-9 && Math.abs(w[1] - lipRow) < 1e-9, `${k.id}: inner corner at (${w[0]}, ${w[1]})`);
  }
});

test('cluster 1: the helper refuses clusters outside the limits', () => {
  const m = (id, o = {}) => ({ id, W: 6, H: 1.2, L: 6, lip: 18, ...o });
  assert.throws(() => cluster('X', 'B', 'x', 0, 0, [m('a')]), /1 members/);
  assert.throws(() => cluster('X', 'B', 'x', 0, 0, [m('a'), m('b'), m('c'), m('d'), m('e'), m('f')]), /6 members/);
  assert.throws(() => cluster('X', 'B', 'x', 0, 0, [m('a', { W: 3 }), m('b')]), /W 3/);
  assert.throws(() => cluster('X', 'B', 'x', 0, 0, [m('a'), m('b', { rot: 10 }), m('c')]), /outer/);
  assert.throws(() => cluster('X', 'B', 'x', 0, 0, [m('a', { rot: 25 }), m('b')]), /rot 25/);
  assert.throws(() => cluster('X', 'B', 'x', 0, 0, [m('a'), m('b', { H: 6 })]), /height step/);
  // a table or a governed giant may stand taller than its neighbour by more
  assert.equal(cluster('X', 'B', 'x', 0, 0, [m('a'), m('b', { H: 6, deck: 6 })]).length, 2);
  // a size key fills what is not given; members win over the cluster-wide options
  const [a, b] = cluster('X', 'B', 'x', 0.4, 0, [{ id: 'a', size: 'M' }, { id: 'b', size: 'S', v: 9 }], { v: 12 });
  assert.equal(a.H, 1.8); assert.equal(b.lip, 18); assert.equal(a.v, 12); assert.equal(b.v, 9);
  assert.equal(a.e0, -5); assert.equal(b.e1, 6); // 11 m wide about 0.4, snapped to whole metres
});

test('cluster 1: no bleed and no gap at a seam: just inside each side the snow is that member\'s own', () => {
  const bad = [];
  for (const ms of Object.values(CLUSTERS)) {
    for (let i = 0; i + 1 < ms.length; i++) {
      const a = ms[i], b = ms[i + 1];
      if (a.rot || b.rot) continue; // a turned member's strip leaves the seam uphill of the lip (test below)
      const x = a.e1, z0 = Math.max(kickerSpan(a).z0, kickerSpan(b).z0) + 0.2, z1 = Math.min(a.c[1], b.c[1]);
      for (let z = z0; z <= z1 + 1e-9; z += 0.25) {
        for (const [k, px] of [[a, x - 0.05], [b, x + 0.05]]) {
          const s = T.shapeInfo(px, z), want = T.shapeInfo(k.c[0], z).h;
          if (Math.abs(s.h - want) > 0.01) bad.push(`${k.id} at (${px}, ${z.toFixed(2)}): ${s.h.toFixed(3)} (${s.id}), its own ${want.toFixed(3)}`);
        }
      }
    }
    // a turned member and its neighbour: at the lip row the seam is closed (both sides at their own lip heights)
    for (const k of ms.filter((q) => q.rot)) {
      const nb = ms[k.slot === 0 ? 1 : k.slot - 1], x = k.slot === 0 ? k.e1 : k.e0, side = k.slot === 0 ? -1 : 1;
      const { rotFrame, toWorldFrame } = FOOTPRINTS_MOD;
      const zl = toWorldFrame(rotFrame(k), k.slot === 0 ? k.c[0] + k.W / 2 : k.c[0] - k.W / 2, k.c[1])[1] - 0.05; // just before its lip corner
      if (zl < kickerSpan(nb).z0 || zl > nb.c[1]) continue; // an echeloned neighbour's ramp may start after it
      const hk = T.shapeInfo(x + side * 0.1, zl), hn = T.shapeInfo(x - side * 0.1, zl);
      if (hk.id !== k.id || hn.id !== nb.id) bad.push(`${k.id} | ${nb.id} at the lip row: ${hk.id} and ${hn.id}`);
    }
  }
  assert.deepEqual(bad.slice(0, 12), []);
});

test('cluster 1: an outer edge keeps the crisp free side fall', () => {
  for (const ms of Object.values(CLUSTERS)) {
    const a = ms[0];
    if (a.rot) continue;
    const z = a.c[1] - a.L * 0.3, h = T.shapeInfo(a.c[0], z).h;
    const out = T.shapeInfo(a.e0 - 0.3, z).h;
    assert.ok(out > 0.05 * h && out < h, `${a.id}: ${out.toFixed(2)} of ${h.toFixed(2)} 0.3 m outside`);
    assert.equal(T.shapeInfo(a.e0 - 0.7, z).h, 0);
  }
});

test('cluster: one footprint group per cluster, which takes in features grouped with a member', () => {
  for (const [id, ms] of Object.entries(CLUSTERS)) {
    const groups = new Set(FOOTPRINTS.filter((f) => ms.some((k) => k.id === f.id)).map((f) => f.group));
    assert.deepEqual([...groups], [id]);
  }
});

test('cluster: the seam walls cover each seam where the heights differ, and only there', async () => {
  const { seamWalls } = await import('../src/park/seams.js');
  const W = seamWalls(L.KICKERS);
  const fan = W.filter((w) => w.cluster === 'FXFAN');
  assert.equal(new Set(fan.map((w) => w.x)).size, 2); // two seams
  for (const w of fan) {
    assert.ok(w.pts.length >= 4, `${w.x}: ${w.pts.length} points`);
    for (const [z, top, bot] of w.pts) {
      const l = T.snowAt(w.x - 0.05, z), r = T.snowAt(w.x + 0.05, z);
      assert.ok(Math.abs(top - Math.max(l, r)) < 0.02 && Math.abs(bot - Math.min(l, r)) < 0.02, `seam ${w.x} at ${z}: ${top} ${bot} for ${l} ${r}`);
      assert.ok(top - bot >= 0.05);
    }
  }
});

// ---- stage A2: the sim ----
const R = await import('../src/sim/rider.js');
const { createRider, MODE, kickerAt, clusterMemberAt, GOV_ZONES, govZoneAt, MAGNET_ENTRIES, popZoneAt } = R;
const { rotFrame, toWorldFrame, distanceTo } = FOOTPRINTS_MOD;
const DT = 1 / 120, DEG = Math.PI / 180;
const MEMBERS = L.KICKERS.filter((k) => k.cluster);
const AIR_RANGE = (k) => (k.H <= 1.2 ? [0.3, 2.2] : k.H <= 2.4 ? [0.5, 3.0] : [0.8, 4.0]);
const along = (k, u, d) => (k.rot ? toWorldFrame(rotFrame(k), u, k.c[1] - k.L - d) : [u, k.c[1] - k.L - d]);

/** Ride straight along a member at across-offset `du` from its centre, from `run` m before its foot at speed v. */
function rideMember(k, v, du = 0, run = 16) {
  const p = along(k, k.c[0] + du, run);
  const r = createRider({ spawn: { x: p[0], z: p[1], heading: (k.rot || 0) * DEG } });
  r.speed = v;
  let off = null, land = null, why = null, seen = 0;
  for (let t = 0; t < 8; t += DT) {
    r.step(DT, { steer: 0 });
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'respawn') why = `respawned (${e.reason})`;
      if (!off && e.type === 'takeoff' && e.z >= k.c[1] - k.L - 1) off = { ...e, predicted: r.landing ? { x: r.landing.x, z: r.landing.z } : null };
      else if (off && !land && e.type === 'land') land = { ...e, slope: Math.atan2(T.snowAt(e.x, e.z - 0.5) - T.snowAt(e.x, e.z + 0.5), 1) / DEG };
    }
    if (why || (land && r.mode === MODE.RIDE && t > (land.t ?? 0) + 1.5)) break;
  }
  return { off, land, why, r };
}
const RIDES = new Map();
const ride = (k, v, du = 0) => { const key = `${k.id}/${v}/${du}`; if (!RIDES.has(key)) RIDES.set(key, rideMember(k, v, du)); return RIDES.get(key); };
const SPEEDS = [12, 18];

test('cluster 6: kickerAt names the member whose strip holds the point, turned members too', () => {
  const bad = [];
  for (const k of MEMBERS) {
    const fr = rotFrame(k);
    for (let u = -k.W / 2 + 0.25; u <= k.W / 2 - 0.25 + 1e-9; u += 0.5) {
      for (let d = 0.25; d < k.L; d += 0.5) {
        const [x, z] = toWorldFrame(fr, k.c[0] + u, k.c[1] - d);
        // a turned member's foot overlaps its neighbour's: there the higher face is the one ridden
        const other = MEMBERS.find((q) => q !== k && q.cluster === k.cluster && T.shapeInfo(x, z).id === q.id);
        if (other) continue;
        const id = kickerAt(x, z);
        if (id !== k.id) bad.push(`${k.id} at (${x.toFixed(2)}, ${z.toFixed(2)}): ${id}`);
      }
    }
  }
  assert.deepEqual(bad.slice(0, 10), []);
});

test('cluster 2: each member launches with its own id at its centre and 0.4 m inside each edge', () => {
  const bad = [];
  for (const k of MEMBERS) {
    for (const v of SPEEDS) {
      // a turned member's inner edge and its neighbour's edge beside it overlap (the hip pivots on the lip corner, so
      // its foot swings across the seam): there the higher face is the one ridden, so only the free edges are tested
      const ms = CLUSTERS[k.cluster], turned = (q) => q && q.rot;
      const skip = (d) => (k.rot && Math.sign(d) === (k.slot === 0 ? 1 : -1)) || (d < 0 && turned(ms[k.slot - 1])) || (d > 0 && turned(ms[k.slot + 1]));
      for (const du of [0, -(k.W / 2 - 0.4), k.W / 2 - 0.4].filter((d) => !skip(d))) {
        const o = ride(k, v, du), tag = `${k.id} at ${v} m/s, ${du.toFixed(1)} across`;
        if (o.why) bad.push(`${tag}: ${o.why}`);
        else if (!o.off) bad.push(`${tag}: no take-off`);
        else if (o.off.from !== k.id) bad.push(`${tag}: took off from ${o.off.from} (${o.off.kind})`);
        else if (o.land) {
          const [lo, hi] = AIR_RANGE(k);
          if (o.land.airTime < lo || o.land.airTime > hi) bad.push(`${tag}: ${o.land.airTime.toFixed(2)} s (${lo} to ${hi})`);
        }
      }
    }
  }
  assert.deepEqual(bad, []);
});

test('cluster 3: each member lands on snow clear of the others\' ramps, on a slope when long, and rides away', () => {
  const bad = [];
  const ramps = FOOTPRINTS.filter((f) => f.kind === 'kicker');
  for (const k of MEMBERS) {
    for (const v of SPEEDS) {
      const o = ride(k, v), tag = `${k.id} at ${v} m/s`;
      if (!o.land) { bad.push(`${tag}: never landed`); continue; }
      if (o.land.surface !== 'snow') bad.push(`${tag}: landed on ${o.land.surface}`);
      if (o.land.airTime >= 1.2 && o.land.slope < 12) bad.push(`${tag}: ${o.land.airTime.toFixed(1)} s onto ${o.land.slope.toFixed(0)} degrees`);
      for (const f of ramps) if (f.id !== k.id && distanceTo(f, o.land.x, o.land.z) < 0.5) bad.push(`${tag}: lands on ${f.id}`);
      if (o.r.mode !== MODE.RIDE) bad.push(`${tag}: still ${o.r.mode}`);
    }
  }
  assert.deepEqual(bad, []);
});

test('cluster 3: the members ride differently (the biggest launch flies longest)', () => {
  for (const [id, ms] of Object.entries(CLUSTERS)) {
    // (a table's deck carries the rider on: compared among kickers without one)
    const rows = ms.filter((k) => !k.deck).map((k) => ({ k, a: ride(k, SPEEDS[0]).land?.airTime ?? 0 }));
    const size = (k) => Math.sin(k.lip * DEG) + k.H / 10;
    const big = rows.reduce((p, q) => (size(q.k) > size(p.k) ? q : p)), small = rows.reduce((p, q) => (size(q.k) < size(p.k) ? q : p));
    assert.ok(big.a > small.a + 0.1, `${id}: ${big.k.id} ${big.a.toFixed(2)} s against ${small.k.id} ${small.a.toFixed(2)} s`);
  }
});

test('cluster 7: the predicted landing of a straight launch is within 3 m of the ridden one', () => {
  const bad = [];
  for (const k of MEMBERS) for (const v of SPEEDS) {
    const o = ride(k, v);
    if (!o.off?.predicted || !o.land) continue;
    const d = Math.hypot(o.off.predicted.x - o.land.x, o.off.predicted.z - o.land.z);
    if (d > 3) bad.push(`${k.id} at ${v} m/s: ${d.toFixed(1)} m`);
  }
  assert.deepEqual(bad, []);
});

test('cluster 5: seam fuzz, diagonal crossings of every seam and outer edge', () => {
  const bad = [];
  let runs = 0;
  for (const [id, ms] of Object.entries(CLUSTERS)) {
    const straight = ms.flatMap((k) => [12, 18, 22].map((v) => ride(k, v))).filter((o) => o.land);
    const maxAir = Math.max(...straight.map((o) => o.land.airTime)) + 0.5;
    const maxVy = Math.max(...straight.map((o) => o.off.vy)) + 1;
    const x0 = Math.min(...ms.map((m) => m.e0)), x1 = Math.max(...ms.map((m) => m.e1));
    const zl = Math.max(...ms.map((m) => m.c[1])), zf = Math.min(...ms.map((m) => m.c[1] - m.L));
    for (const dir of [-1, 1]) for (const ang of [8, 16, 20, 24, 28]) for (const fz of [0, 0.3, 0.6, 0.9]) for (const sp of [11, 15, 22]) {
      const zs = zf + (zl - zf) * fz - 14, xs = dir > 0 ? x0 - 1 - 14 * Math.tan(ang * DEG) : x1 + 1 + 14 * Math.tan(ang * DEG);
      const r = createRider({ spawn: { x: xs, z: zs, heading: dir * ang * DEG } });
      r.speed = sp;
      let seen = 0, hopOver = false;
      const tag = `${id} ${dir > 0 ? 'right' : 'left'} ${ang} deg, ${fz} deep, ${sp} m/s`;
      for (let t = 0; t < 6; t += DT) {
        const err = dir * ang * DEG - r.heading;
        r.step(DT, { steer: Math.max(-1, Math.min(1, err * 3)) }); // a finger holding the heading
        for (; seen < r.events.length; seen++) {
          const e = r.events[seen];
          if (e.type === 'respawn') bad.push(`${tag}: respawn (${e.reason})`);
          const overObject = r.events[seen + 1]?.type === 'hop' && r.events[seen + 1].solid; // (physics audit C3: a hop over a fence the crossing runs into, here the Kings catch fence)
          if (e.type === 'takeoff' && e.vy > maxVy && !overObject) bad.push(`${tag}: launched at ${e.vy.toFixed(1)} m/s up off ${e.from} (${e.kind})`);
          // (collisions C4: a hop over the Kings catch fence that only clips it flies on down the hill beside the
          // cluster: not a seam's air)
          if (e.type === 'takeoff') hopOver = !!overObject;
          if (e.type === 'land' && e.airTime > maxAir && !hopOver) bad.push(`${tag}: ${e.airTime.toFixed(2)} s of air`);
        }
        if (r.mode === MODE.RIDE && r.y < T.groundAt(r.x, r.z) - 0.3) { bad.push(`${tag}: under the snow`); break; }
      }
      runs++;
    }
  }
  console.log(`seam fuzz: ${runs} runs, ${bad.length} anomalies`);
  assert.deepEqual([...new Set(bad)].slice(0, 12), []);
});

test('cluster: the governor stops at a seam, the magnet never pulls across one, gold zones in the member frame', () => {
  // FXH2 has a design speed: its governor zone ends at both its seams (no GOV_SIDE margin) and, as an alternative
  // member, starts 12 m before its foot
  const k2 = MEMBERS.find((k) => k.id === 'FXH2'), g = GOV_ZONES.find((q) => q.id === 'FXH2');
  assert.equal(g.px0, k2.e0); assert.equal(g.px1, k2.e1);
  assert.equal(g.pz0, k2.c[1] - k2.L - 12);
  assert.equal(govZoneAt(k2.e0 - 0.2, k2.c[1] - 2)?.id ?? null, null);
  assert.equal(govZoneAt(k2.c[0], k2.c[1] - 2)?.id, 'FXH2');
  for (const k of MEMBERS) {
    const e = MAGNET_ENTRIES.find((q) => q.id === k.id);
    assert.equal(e.cluster, k.cluster);
    // the middle of the gold zone, in the member's frame, is that member's
    const [x, z] = toWorldFrame(rotFrame(k), k.c[0], k.c[1] - 1);
    assert.equal(popZoneAt(x, z)?.id, k.id, `${k.id}'s gold zone`);
  }
  // a member and its neighbour: the point just across the seam is never the member's
  for (const ms of Object.values(CLUSTERS)) for (let i = 0; i + 1 < ms.length; i++) {
    const a = ms[i], b = ms[i + 1];
    if (a.rot || b.rot) continue;
    const z = Math.min(a.c[1], b.c[1]) - 1;
    assert.equal(clusterMemberAt(a.e1 + 0.1, z)?.id, b.id);
    assert.equal(clusterMemberAt(a.e1 - 0.1, z)?.id, a.id);
  }
});
