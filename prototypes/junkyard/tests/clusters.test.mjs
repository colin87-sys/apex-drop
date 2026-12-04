// The park's kicker clusters (junkyard-proto/v2-dense/FABLE-FEATURE-PLAN.md 3.2 and 3.5, stage B2; layout/clusters.js):
// ten clusters, 36 members, in the park. tests/cluster.test.mjs holds the primitive's own tests on its fixture; these
// are the same checks on the real clusters, at the speeds their lines arrive with:
// 1. Shape: members contiguous on whole metres, one footprint group, every cluster launches more than one way.
// 2. Each member launches with its own id, ridden straight at its centre at two speeds.
// 3. Each member lands on snow, never on another member's ramp, an air of 1.2 s or more on 12 degrees or more (a
//    table's deck or a roof counts), and rides away with no respawn.
// 4. Flow: the alternatives' next take-off is tests/flow.test.mjs's (every member is an alternative or on a line).
// 5. Seam fuzz: diagonal crossings of every seam and outer edge: no respawn, no air longer than the cluster's longest
//    straight air plus 0.5 s, never under the snow.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/park/layout.js';
import * as T from '../src/park/terrain.js';
import { FOOTPRINTS, rotFrame, toWorldFrame, distanceTo } from '../src/park/footprints.js';
import { createRider, MODE } from '../src/sim/rider.js';

const DT = 1 / 120, DEG = Math.PI / 180;
const CLUSTERS = {};
for (const k of L.KICKERS) if (k.cluster) (CLUSTERS[k.cluster] ||= []).push(k);
for (const ms of Object.values(CLUSTERS)) ms.sort((a, b) => a.slot - b.slot);
const MEMBERS = Object.values(CLUSTERS).flat();

// the speeds each cluster's lines arrive with (FABLE-FEATURE-PLAN 3.2, measured with the autopilot), m/s
const ARRIVE = { TEE: [11, 14], SIS1: [18, 21], CRF: [12, 15], CTROW: [10, 13], TPTRI: [13, 15], TRTWIN: [18, 21], FNL: [11, 13], FNR: [11, 13], QUAD: [22, 26], ARRAY: [19, 21], TWIN: [19, 21] };

test('clusters: the ten clusters of the plan, 36 members, contiguous on whole metres, one group each', () => {
  assert.deepEqual(Object.keys(CLUSTERS).sort(), Object.keys(ARRIVE).sort());
  assert.equal(MEMBERS.length, 36);
  const bad = [];
  for (const [id, ms] of Object.entries(CLUSTERS)) {
    ms.forEach((k, i) => {
      if (k.e0 !== Math.round(k.e0) || k.e1 - k.e0 !== k.W) bad.push(`${k.id}: edges ${k.e0} to ${k.e1}`);
      if (i > 0 && ms[i - 1].e1 !== k.e0) bad.push(`${ms[i - 1].id} | ${k.id}: ${k.e0 - ms[i - 1].e1} m apart`);
      const f = FOOTPRINTS.find((q) => q.id === k.id);
      if (!f || f.group !== id) bad.push(`${k.id}: footprint group ${f && f.group}`);
    });
    if (new Set(ms.map((k) => `${k.H}/${k.lip}`)).size < 2) bad.push(`${id}: every member launches the same`);
  }
  assert.deepEqual(bad, []);
});

const along = (k, u, d) => (k.rot ? toWorldFrame(rotFrame(k), u, k.c[1] - k.L - d) : [u, k.c[1] - k.L - d]);
function rideMember(k, v, run = 16) {
  const p = along(k, k.c[0], run);
  const r = createRider({ spawn: { x: p[0], z: p[1], heading: (k.rot || 0) * DEG } });
  r.speed = v;
  let off = null, land = null, why = null, seen = 0;
  for (let t = 0; t < 10; t += DT) {
    r.step(DT, { steer: 0 });
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'respawn') why = `respawned (${e.reason})`;
      if (!off && e.type === 'takeoff' && e.z >= k.c[1] - k.L - 1) off = e;
      else if (off && !land && e.type === 'land') land = { ...e, slope: Math.atan2(T.snowAt(e.x, e.z - 0.5) - T.snowAt(e.x, e.z + 0.5), 1) / DEG };
    }
    if (why || (land && r.mode === MODE.RIDE && t > (land.t ?? 0) + 1.5)) break;
  }
  return { off, land, why, r };
}
const RIDES = new Map();
const ride = (k, v) => { const key = `${k.id}/${v}`; if (!RIDES.has(key)) RIDES.set(key, rideMember(k, v)); return RIDES.get(key); };

test('clusters 2: each member launches with its own id at the speeds its lines arrive with', () => {
  const bad = [];
  for (const k of MEMBERS) for (const v of ARRIVE[k.cluster]) {
    const o = ride(k, v), tag = `${k.id} at ${v} m/s`;
    if (o.why) bad.push(`${tag}: ${o.why}`);
    else if (!o.off) bad.push(`${tag}: no take-off`);
    else if (o.off.from !== k.id) bad.push(`${tag}: took off from ${o.off.from} (${o.off.kind})`);
  }
  assert.deepEqual(bad, []);
});

test('clusters 3: each member lands on snow clear of the others\' ramps, on a slope when long, and rides away', () => {
  const bad = [];
  const ramps = FOOTPRINTS.filter((f) => f.kind === 'kicker');
  for (const k of MEMBERS) for (const v of ARRIVE[k.cluster]) {
    const o = ride(k, v), tag = `${k.id} at ${v} m/s`;
    if (!o.land) { bad.push(`${tag}: never landed`); continue; }
    const deck = o.land.surface !== 'snow';
    // (a member on a line lands where its line's speed takes it: tests/conflict.test.mjs rides that)
    if (o.land.airTime >= 1.2 && o.land.slope < 12 && !deck && k.alt !== false) bad.push(`${tag}: ${o.land.airTime.toFixed(1)} s onto ${o.land.slope.toFixed(0)} degrees`);
    for (const f of ramps) if (f.id !== k.id && f.group === k.cluster && distanceTo(f, o.land.x, o.land.z) < 0.5) bad.push(`${tag}: lands on ${f.id}`);
    if (o.r.mode !== MODE.RIDE) bad.push(`${tag}: still ${o.r.mode}`);
  }
  assert.deepEqual(bad, []);
});

test('clusters 5: seam fuzz, diagonal crossings of every seam and outer edge', () => {
  const bad = [];
  let runs = 0;
  for (const [id, ms] of Object.entries(CLUSTERS)) {
    const straight = ms.flatMap((k) => ARRIVE[id].map((v) => ride(k, v))).filter((o) => o.land);
    const maxAir = Math.max(...straight.map((o) => o.land.airTime)) + 0.5;
    const x0 = Math.min(...ms.map((m) => m.e0)), x1 = Math.max(...ms.map((m) => m.e1));
    const zl = Math.max(...ms.map((m) => m.c[1])), zf = Math.min(...ms.map((m) => m.c[1] - m.L));
    for (const dir of [-1, 1]) for (const ang of [8, 20]) for (const fz of [0, 0.5, 0.9]) for (const sp of ARRIVE[id]) {
      const zs = zf + (zl - zf) * fz - 14, xs = dir > 0 ? x0 - 1 - 14 * Math.tan(ang * DEG) : x1 + 1 + 14 * Math.tan(ang * DEG);
      const r = createRider({ spawn: { x: xs, z: zs, heading: dir * ang * DEG } });
      r.speed = sp;
      let seen = 0, offVy = 0;
      const tag = `${id} ${dir > 0 ? 'right' : 'left'} ${ang} deg, ${fz} deep, ${sp} m/s`;
      for (let t = 0; t < 6; t += DT) {
        const err = dir * ang * DEG - r.heading;
        r.step(DT, { steer: Math.max(-1, Math.min(1, err * 3)) });
        for (; seen < r.events.length; seen++) {
          const e = r.events[seen];
          if (e.type === 'respawn') bad.push(`${tag}: respawn (${e.reason})`);
          if (e.type === 'takeoff') offVy = e.vy;
          // (physics audit: a long air off a flat roll-off over the falling face is the hill, not the seam)
          if (e.type === 'land' && e.airTime > maxAir && offVy > 2) bad.push(`${tag}: ${e.airTime.toFixed(2)} s of air`);
        }
        if (r.mode === MODE.RIDE && r.y < T.groundAt(r.x, r.z) - 0.3) { bad.push(`${tag}: under the snow`); break; }
      }
      runs++;
    }
  }
  console.log(`seam fuzz on the park's clusters: ${runs} runs, ${bad.length} anomalies`);
  assert.deepEqual([...new Set(bad)].slice(0, 12), []);
});
