// The fun pass (docs-plan/V2-CHANGES.md, "Fun pass"): the cheap checks. The pump, the boost meter and its burst,
// the trick chain multiplier, the LINE link multiplier and the spray tags.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider } from '../src/sim/rider.js';
import { createTricks } from '../src/sim/tricks.js';
import { createScore } from '../src/sim/score.js';
import { createControl } from '../src/input/control.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { PUMP, BOOST, CHAIN } from '../src/config.js';
import { oldDirector } from './fill.mjs';

const DT = 1 / 120;

/** Ride from the summit pad for `secs` with steer(t); returns the rider. */
function rideFor(secs, steer = () => 0, extra = () => ({})) {
  const r = createRider();
  let t = 0, maxSpeed = 0;
  while (t < secs) { r.step(DT, { steer: steer(t), ...extra(t, r) }); t += DT; maxSpeed = Math.max(maxSpeed, r.speedNow); }
  r.maxSpeed = maxSpeed;
  return r;
}
const rhythm = (t) => (Math.floor(t / 0.4) % 2 ? 0.8 : -0.8);

test('pump: rhythmic strokes over the ridge rollers gain speed, none without steering, never above the cap', () => {
  const none = rideFor(12);
  assert.equal(none.stats.pumps, 0, 'no input, no pump');
  const on = rideFor(12, rhythm);
  const accel = PUMP.ACCEL;
  PUMP.ACCEL = 0;
  let off;
  try { off = rideFor(12, rhythm); } finally { PUMP.ACCEL = accel; }
  assert.ok(on.stats.pumps >= 3, `pumps ${on.stats.pumps}`);
  assert.ok(on.z > off.z + 2, `pumping carries further: ${on.z.toFixed(1)} against ${off.z.toFixed(1)}`);
  // the gain is small: at most PULSE * ACCEL a stroke
  assert.ok(on.z - off.z < on.stats.pumps * PUMP.ACCEL * PUMP.PULSE * 12, 'gain capped');
  // out of rhythm (strokes 1.5 s apart) never pumps
  const slow = rideFor(12, (t) => (Math.floor(t / 1.5) % 2 ? 0.8 : -0.8));
  assert.equal(slow.stats.pumps, 0, 'strokes out of time');
  // the cap: a rider already at MAX_SPEED gains nothing from a stroke
  const r = createRider();
  r.speed = PUMP.MAX_SPEED + 1; r.pump.pulse = PUMP.PULSE;
  const before = r.speed;
  r.step(DT, {});
  const r2 = createRider();
  r2.speed = PUMP.MAX_SPEED + 1;
  r2.step(DT, {});
  assert.ok(Math.abs((r.speed - before) - (r2.speed - before)) < 1e-9, 'no pump gain above the cap');
});

test('boost: tricks fill the meter, a full meter buys a 2 s burst (double tap), an empty one buys nothing', () => {
  // the autopilot's showcase tricks on the main line fill it; it never spends it
  const r = createRider();
  const ap = createAutopilot({ line: 'main', tricks: true });
  for (let t = 0; t < 60; t += DT) r.step(DT, ap.input(r));
  assert.ok(r.meter > 0.3, `meter ${r.meter.toFixed(2)} after a minute of tricks`);
  assert.equal(r.stats.bursts, 0);
  // a burst: the floor rises, so a rider on the summit pad goes clearly faster for its 2 s
  const run = (meter, boostAt) => {
    const q = createRider();
    q.meter = meter;
    let t = 0;
    while (t < 2) { q.step(DT, { boost: Math.abs(t - boostAt) < DT / 2 }); t += DT; }
    return q;
  };
  const base = run(0, 0), empty = run(0.99, 0), full = run(1, 0);
  assert.equal(empty.stats.bursts, 0, 'an unfilled meter does nothing');
  assert.ok(Math.abs(empty.speed - base.speed) < 1e-9);
  assert.equal(full.stats.bursts, 1);
  assert.equal(full.meter, 0, 'the burst spends the meter');
  assert.ok(full.speed > base.speed + 3, `burst ${full.speed.toFixed(1)} against ${base.speed.toFixed(1)} m/s`);
  assert.ok(full.burstT < 0.02, 'the burst lasts BOOST.TIME');
  // the double tap: the second tap within BOOST.DOUBLE_TAP_MS spends a full meter, and is no pop
  const taps = (gap, meter) => {
    const ev = [{ type: 'tap', t: 1000 }, { type: 'tap', t: 1000 + gap }];
    const c = createControl({ drain: () => ev.splice(0), steer: () => 0 });
    return c.input({ mode: 'AIR', time: 1, meter });
  };
  assert.equal(taps(200, 1).boost, true);
  assert.equal(taps(200, 0.5).boost, false, 'not without a full meter');
  assert.equal(taps(BOOST.DOUBLE_TAP_MS + 50, 1).boost, false, 'too slow');
});

test('chain: flick tricks raise the multiplier a step each, up to three an air; SKETCHY drops one step; a bank clears it (TRICK.FILL off)', oldDirector(() => {
  const ev = [];
  const r = { time: 0, switch: false };
  const tr = createTricks(r, (e) => ev.push(e));
  const air = (flicks, airTime = 8) => {
    tr.takeoff();
    let left = airTime;
    for (const f of flicks) {
      tr.flick(f, left);
      // let it finish
      for (let i = 0; i < 1000 && tr.state.active && !tr.state.active.done; i++) { r.time += DT; left -= DT; tr.step(DT, { left }); }
    }
    return tr.land();
  };
  const res = air(['left', 'left', 'left', 'left']); // C0: one way only (right would check or shifty)
  const turned = res.tricks.filter((t) => t.family !== 'other');
  assert.deepEqual(turned.map((t) => t.mult), [1, 1 + CHAIN.STEP, 1 + 2 * CHAIN.STEP], 'three tricks, rising');
  assert.ok(ev.some((e) => e.type === 'trick-flourish' && e.kind === 'chain'), 'the fourth flick is a flourish');
  assert.equal(tr.chainMul(), 1 + 3 * CHAIN.STEP, 'kept for the next air');
  // the next air starts at the kept chain
  const res2 = air(['up']);
  assert.equal(res2.tricks[0].mult, 1 + 3 * CHAIN.STEP);
  assert.equal(tr.chainMul(), 1 + CHAIN.MAX_STEPS * CHAIN.STEP, 'capped');
  tr.dropChain();
  assert.equal(tr.chainMul(), 1 + (CHAIN.MAX_STEPS - 1) * CHAIN.STEP, 'a rough landing drops one step only');
  // controls fix: a flick while a trick turns no longer makes that trick bigger (the hold does); it is buffered and
  // starts the next trick, a chain step up, the moment the first one ends
  tr.resetChain();
  tr.takeoff();
  tr.setAir(2.6);
  tr.flick('left', 2.5);
  tr.step(DT, { left: 2.5 });
  tr.flick('up', 2.4);
  assert.equal(tr.chainMul(), 1 + CHAIN.STEP, 'buffered: not started yet');
  let left3 = 2.4;
  while (tr.state.list.length < 2 && left3 > 0) { r.time += DT; left3 -= DT; tr.step(DT, { left: left3 }); }
  assert.equal(tr.chainMul(), 1 + 2 * CHAIN.STEP, 'flick, flick: two steps');
  while (tr.state.active && !tr.state.active.done && left3 > 0) { r.time += DT; left3 -= DT; tr.step(DT, { left: left3 }); }
  const res3 = tr.land();
  assert.deepEqual(res3.tricks.map((t) => t.mult), [1, 1 + CHAIN.STEP], 'two tricks, the second a step up');
  assert.match(res3.tricks[1].name, /BACKFLIP/);
  // the score multiplies by it, and a bank clears it
  const s = createScore();
  s.event({ type: 'land', grade: 'CLEAN', tricks: [{ name: 'FS 360', family: 'spin', base: 300, mult: 2 }] });
  assert.equal(s.line.entries[0].pts, 600);
  const rr = { mode: 'RIDE', boost: 0, tricks: tr };
  for (let i = 0; i < 5.2 / DT; i++) s.step(DT, rr); // controls fix: the line banks after 4 s + a 1 s fade (was 2 s)
  assert.equal(s.line, null);
  assert.equal(tr.chainMul(), 1, 'cleared by the bank');
}));

test('LINE link: features within the window raise it, a lane switch adds steps, a quiet window drops one; stakes; the finish card', async () => {
  const { LINK, LANE_STAKES, MEDALS } = await import('../src/config.js');
  const { laneAt } = await import('../src/park/zones.js');
  assert.equal(laneAt(-115, 300), 'yard');
  assert.equal(laneAt(0, 300), 'main');
  assert.equal(laneAt(115, 300), 'courts');
  assert.equal(laneAt(0, 2000), 'main');
  const s = createScore();
  const r = { mode: 'RIDE', boost: 0, x: 0, z: 300, speedNow: 15 };
  const tick = (secs) => { for (let i = 0; i < secs / DT; i++) s.step(DT, r); };
  tick(0.1);
  s.event({ type: 'takeoff', from: 'BFS1', kind: 'lip' });
  assert.equal(s.linkMul(), 1, 'the first feature starts the link');
  tick(2); s.event({ type: 'takeoff', from: 'BFS2', kind: 'lip' });
  tick(2); s.event({ type: 'grind', rail: 'X' });
  assert.equal(s.linkMul(), 1 + 2 * LINK.STEP);
  r.x = -115; tick(0.1);
  assert.equal(s.linkMul(), 1 + (2 + LINK.SWITCH) * LINK.STEP, 'a lane switch while linked');
  tick(LINK.WINDOW + 0.2);
  assert.equal(s.linkMul(), 1 + (1 + LINK.SWITCH) * LINK.STEP, 'a quiet window drops one step');
  // lane themes L1: a spin in the yard off plain snow scores x1 (the old x1.5 on every trick is gone), a WALL CARVE
  // there x2; the main line's stake on gaps (link x the current multiplier)
  const k = s.linkMul();
  s.event({ type: 'land', grade: 'CLEAN', airTime: 0.8, tricks: [{ name: 'FS 360', family: 'spin', base: 300 }] });
  assert.equal(s.line.entries.at(-1).pts, Math.round(300 * k));
  r.x = 0; tick(0.05);
  const k2 = s.linkMul();
  s.event({ type: 'gap', id: 'G', label: 'G', points: 1000 });
  assert.equal(s.line.entries.at(-1).pts, Math.round(1000 * LANE_STAKES.main.gap * s.linkMul()));
  assert.ok(s.linkMul() >= k2);
  // the finish card
  s.event({ type: 'finish' });
  const c = s.lastFinish;
  assert.equal(c.total, s.lineTotal());
  assert.equal(c.medal, (MEDALS.find(([, at]) => c.total >= at) || [null])[0]);
  assert.ok(c.lanes.yard > 0 && c.lanes.main > 0);
});

test('lane stakes (lane themes L1): each lane pays only for its own verb', async () => {
  const { LANE_STAKES, SCORE } = await import('../src/config.js');
  const { stakeOf } = await import('../src/sim/score.js');
  const { QUARTERS } = await import('../src/park/layout.js');
  const q = QUARTERS[0].id;
  // the table of the plan's 3.3
  assert.equal(LANE_STAKES.yard.trick, undefined, 'the yard x1.5 on every trick is removed');
  assert.equal(stakeOf('yard', 'spin', { air: 2 }), 1);
  assert.equal(stakeOf('yard', 'spin', { air: 1, from: q }), LANE_STAKES.yard.wallAir, 'a pipe or quarter air');
  assert.equal(stakeOf('yard', 'spin', { air: 1, from: 'YDK1' }), LANE_STAKES.yard.wallAir, 'The Scoop is a quarter-shaped launch');
  assert.equal(stakeOf('yard', 'wall'), LANE_STAKES.yard.wall);
  assert.equal(stakeOf('yard', 'rail'), 1);
  assert.equal(stakeOf('main', 'gap'), LANE_STAKES.main.gap);
  assert.equal(stakeOf('main', 'flip', { air: LANE_STAKES.AIR_MIN }), LANE_STAKES.main.air);
  assert.equal(stakeOf('main', 'flip', { air: LANE_STAKES.AIR_MIN - 0.1 }), 1);
  assert.equal(stakeOf('main', 'rail'), 1);
  assert.equal(stakeOf('main', 'wall'), 1);
  assert.equal(stakeOf('courts', 'rail'), LANE_STAKES.courts.rail);
  assert.equal(stakeOf('courts', 'spin', { air: 0.3, on: true }), LANE_STAKES.courts.rail, 'a spin onto a rail is a rail trick');
  assert.equal(stakeOf('courts', 'ground'), LANE_STAKES.courts.ground);
  assert.equal(stakeOf('courts', 'gap'), 1);
  assert.equal(stakeOf('courts', 'spin', { air: 3 }), 1);
  for (const lane of ['yard', 'main', 'courts']) for (const f of ['other', 'speed']) assert.equal(stakeOf(lane, f), 1);
  // through the score: a wall carve in the yard x2, a grind on the courts x2 (a wall ride is `wall` there: x1), and
  // the staked entries carry their multiplier for the HUD
  const s = createScore();
  const r = { mode: 'RIDE', boost: 0, x: -115, z: 300, speedNow: 10 };
  s.step(DT, r);
  s.event({ type: 'wall', id: q, kind: 'carve', top: 10, height: 1 });
  let e = s.line.entries.at(-1);
  assert.equal(e.family, 'wall');
  assert.equal(e.pts, Math.round(SCORE.WALL_CARVE * LANE_STAKES.yard.wall * s.linkMul()));
  assert.equal(e.staked, LANE_STAKES.yard.wall);
  r.x = 115; s.step(DT, r);
  s.event({ type: 'grind', rail: 'X', shape: 'round' });
  const m = s.linkMul();
  s.event({ type: 'grind-end', rail: 'X', time: 1 });
  e = s.line.entries.at(-1);
  assert.equal(e.family, 'rail');
  assert.equal(e.pts, Math.round((SCORE.RAIL_LAND + SCORE.RAIL_PER_S) * LANE_STAKES.courts.rail * m));
  s.event({ type: 'grind', rail: 'W', shape: 'wall' });
  s.event({ type: 'grind-end', rail: 'W', time: 1 });
  assert.equal(s.line.entries.at(-1).family, 'wall');
  assert.equal(s.line.entries.at(-1).staked, undefined);
  // trick stage 2's ground tricks: a press on the courts x1.5; a wall tap in the yard pays the yard's wall stake
  s.event({ type: 'press', name: 'NOSE PRESS', points: 200 });
  assert.equal(s.line.entries.at(-1).staked, LANE_STAKES.courts.ground);
  r.x = -115; s.step(DT, r);
  s.event({ type: 'wall-tap', solid: 'YDD3a', points: 150 });
  assert.equal(s.line.entries.at(-1).staked, LANE_STAKES.yard.wall);
});

test('spray tags: each lane has five, a trick at a tag sprays it, the autopilot with its tricks gets all of its lane, the set scores', async () => {
  const { tagHitAt, tricking, LINE_TAG_ZONES: TAG_ZONES, LANE_TAG_COUNT } = await import('../src/park/zones.js');
  const { TAGS } = await import('../src/config.js');
  assert.deepEqual(LANE_TAG_COUNT, { yard: 5, main: 5, courts: 5 });
  for (const line of ['yard', 'main', 'courts']) {
    for (const tricks of [true, false]) {
      const r = createRider();
      const ap = createAutopilot({ line, tricks });
      const done = new Set();
      for (let t = 0; t < 220 && !r.run.finished; t += DT) {
        r.step(DT, ap.input(r));
        const h = tagHitAt(r, tricking(r), done);
        if (h) done.add(h.id);
      }
      const mine = TAG_ZONES.filter((z) => z.lane === line).map((z) => z.id);
      if (tricks) assert.deepEqual([...done].sort(), mine.sort(), `${line}: all five with tricks`);
      // riding past without tricks sprays only the rail tags (a rail is a trick)
      else for (const id of done) assert.ok(/^(YDR|TRR|BTWR|PLR|CTR)/.test(TAG_ZONES.find((z) => z.id === id).on), `${line}: ${id} without a trick`);
    }
  }
  const s = createScore();
  s.event({ type: 'tag', id: 'YT1', lane: 'yard' });
  assert.equal(s.line.entries[0].pts, TAGS.POINTS);
  s.event({ type: 'tag', id: 'YT5', lane: 'yard', set: true });
  assert.ok(s.line.entries.some((e) => e.name === 'ALL YARD TAGS'));
  assert.equal(s.run.tags.yard, 2);
});
