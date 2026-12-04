// Pipe plan P1 (v2-pipe2/FABLE-PIPE-CONTROLS-PLAN.md 2.2, 2.3 and the acceptance rows A1, A2, A4): the lock-on and
// the pop law, through the game's own input path (tests/pipethumb.mjs: a thumb swept across a wall in 1/60 s steps).
// (P0 recorded the pipe before this stage: 15 of 54 speed and angle cells reached the lip, and on a carved wall no
// gesture at any moment gave an air.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider, MODE } from '../src/sim/rider.js';
import { sweep, GESTURES } from './pipethumb.mjs';

const DT = 1 / 120, DEG = Math.PI / 180, KMH = 3.6;
const SPEEDS = [12, 14, 16, 17.8, 20, 22]; // floor speed, m/s (43 to 79 km/h)
const ANGLES = [20, 30, 35, 40, 45, 50, 54, 60, 70]; // entry angle, degrees from the pipe's axis

/** One cell of the reach table: heading held on the floor, no input. { kind: 'carve' | 'lip' | 'air', share }. */
function reach(v, deg) {
  const r = createRider({ spawn: { x: -85, z: 1000, heading: -deg * DEG } });
  r.speed = v;
  let t = 0, seen = 0, res = null;
  while (t < 6 && !res) {
    if (!r.wallRide && r.mode === MODE.RIDE) r.heading = -deg * DEG;
    r.step(DT, {}); t += DT;
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'wall' && e.kind) res = { kind: e.kind === 'lip' ? 'lip' : 'carve', share: e.top / e.height };
      if (e.type === 'takeoff' && e.kind === 'quarter') res = { kind: 'air', share: 1 };
    }
  }
  return res;
}

test('pipe P1 (A2): with the lock every line from 50 km/h reaches the lip; at 43 km/h it carves to 85% or more', () => {
  const rows = SPEEDS.map((v) => ANGLES.map((a) => reach(v, a)));
  console.log(rows.map((row, i) => `${(SPEEDS[i] * KMH).toFixed(0)} km/h: ${row.map((c) => (c.kind === 'carve' ? `c${Math.round(c.share * 100)}` : c.kind)).join(' ')}`).join('\n'));
  for (const row of rows.slice(1)) for (const c of row) assert.notEqual(c.kind, 'carve');
  for (const c of rows[0]) assert.ok(c.kind !== 'carve' || c.share >= 0.85, `43 km/h: carve to ${(c.share * 100).toFixed(0)}%`);
});

test('pipe P1 (A1): a tap from 0.5 s before the foot to the lip pops a real air in every step (5 speeds x 5 angles x both walls)', () => {
  const bad = [];
  let n = 0;
  for (const v of [13.9, 15, 17.8, 20, 22]) for (const a of [20, 30, 45, 60, 70]) for (const side of [1, -1]) {
    // (from the other side of the floor, the heading held by hand to the first wall)
    const s = sweep({ v, h: side * a, x: side > 0 ? -88 : -82, z: 1000, hold: true, gesture: GESTURES.tap, from: 0.5, to: (vis) => vis.upEnd - vis.t0 - 0.02 });
    for (const r of s.rows) {
      n++;
      if (r.kind !== 'air' || !r.pop || r.air < 1.05 || r.floorPop) bad.push(`${(v * KMH).toFixed(0)} km/h ${a} deg ${s.vis.id} at ${r.tau.toFixed(2)} s: ${r.kind}${r.pop ? ' popped' : ''} ${r.air.toFixed(2)} s${r.floorPop ? ', floor ollie' : ''}`);
    }
  }
  console.log(`${n - bad.length} of ${n} steps popped`);
  assert.deepEqual(bad.slice(0, 10), []);
});

test('pipe P1: tap, flick up, slow swipe up and a swipe kept down all pop in every step, at 58 km/h 45 degrees and 47 km/h 30 degrees', () => {
  for (const [v, a] of [[16, 45], [13, 30]]) {
    for (const name of ['tap', 'flickUp', 'slowSwipeUp', 'swipeUpKept']) {
      const s = sweep({ v, h: a, x: -88, z: 1000, hold: true, gesture: GESTURES[name], from: 0.5, to: (vis) => vis.upEnd - vis.t0 - 0.02 });
      const miss = s.rows.filter((r) => r.kind !== 'air' || !r.pop || r.air < 1.05);
      assert.equal(miss.length, 0, `${name} at ${(v * KMH).toFixed(0)} km/h: ${miss.length} of ${s.rows.length} missed, first at ${miss[0] && miss[0].tau.toFixed(2)} s (${miss[0] && miss[0].kind})`);
      // the drawn band (the last 1.6 m or 0.30 s) gives PERFECT: an air of 1.25 s or more
      const perfect = s.rows.filter((r) => r.perfect);
      assert.ok(perfect.length >= 15, `${name}: ${perfect.length} perfect steps`);
      for (const r of perfect) assert.ok(r.air >= 1.25, `${name} perfect at ${r.tau.toFixed(2)} s: ${r.air.toFixed(2)} s`);
    }
  }
});

test('pipe P1 (A3, A4): no input weaves lip slashes; a pop on every wall gives airs of 1.1 to 1.6 s, the floor 60 to 76 km/h', () => {
  for (const [v, h] of [[16, 45], [13, 30], [20, 54]]) {
    for (const mode of ['none', 'tap', 'perfect']) {
      const r = createRider({ spawn: { x: -85, z: 962, heading: h * DEG } });
      r.speed = v;
      let t = 0, seen = 0, tk = null, popped = null;
      const airs = [], floor = [], hits = [];
      while (r.z < 1160 && t < 40) {
        const w = r.wallRide;
        let inp = {};
        if (w && w.ws > 0 && w !== popped && ((mode === 'perfect' && r.wallZone) || (mode === 'tap' && w.d < 1))) { inp = { pop: true }; popped = w; }
        r.step(DT, inp); t += DT;
        if (airs.length >= 1 && !r.wallRide && r.mode === MODE.RIDE && r.z < 1145) floor.push(r.speed * KMH);
        for (; seen < r.events.length; seen++) {
          const e = r.events[seen];
          if (e.type === 'takeoff' && e.kind === 'quarter') { tk = { t, z: r.z }; hits.push({ t, kind: 'air' }); }
          if (e.type === 'wall' && (e.kind === 'lip' || e.kind === 'carve')) hits.push({ t, kind: e.kind });
          if (e.type === 'land' && tk) { if (tk.z < 1120) airs.push(t - tk.t); tk = null; }
        }
      }
      const tag = `${(v * KMH).toFixed(0)} km/h ${h} deg, ${mode}`;
      assert.equal(r.stats.respawns, 0, tag);
      assert.ok(!hits.some((x) => x.kind === 'carve'), `${tag}: a carve`);
      if (mode === 'none') {
        assert.ok(hits.length >= 5 && hits.length <= 7, `${tag}: ${hits.length} hits`);
        const cad = (hits[hits.length - 1].t - hits[0].t) / (hits.length - 1);
        assert.ok(cad >= 2.8 && cad <= 3.6, `${tag}: cadence ${cad.toFixed(2)} s`);
        continue;
      }
      assert.ok(airs.length >= 3, `${tag}: ${airs.length} airs`);
      const lo = mode === 'perfect' ? 1.25 : 1.05;
      for (const a of airs) assert.ok(a >= lo && a <= 1.6, `${tag}: air ${a.toFixed(2)} s`);
      assert.ok(Math.min(...floor) >= 60 && Math.max(...floor) <= 76, `${tag}: floor ${Math.min(...floor).toFixed(0)} to ${Math.max(...floor).toFixed(0)} km/h`);
    }
  }
});

test('pipe P1: still to come in P2: diagonal flicks are a pre-wind, flick down a slash, a duck a release on a wall (no pop)', () => {
  const want = { flickUpLeft: 'preFlick:up-left', flickUpRight: 'preFlick:up-right', flickDown: 'pressKick', duckLift: 'release:down' };
  for (const [name, read] of Object.entries(want)) {
    const s = sweep({ v: 16, h: 45, x: -88, z: 1000, hold: true, gesture: GESTURES[name], step: 1 / 20 });
    for (const r of s.rows) {
      assert.ok(!r.pop, `${name} at ${r.tau.toFixed(2)} s: no pop`);
      assert.ok(r.read.includes(read), `${name} read as ${r.read.join(',')}`);
    }
  }
});
