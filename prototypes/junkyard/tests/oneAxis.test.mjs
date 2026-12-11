// One rotation at a time (FABLE-SPIN-FLIP-EXCLUSIVE-PLAN, owner feedback: "in a horizontal spin I shouldn't be able
// to also do vertical flips"). While a spin, cork, rodeo or flip turns, a flick on the other axis never changes it;
// it waits (and starts AXIS_GAP s after the first ends) only when there is room before the descent, else the soft
// tick (trick-refused, why 'axis'). The director is driven directly, as the plan's measurements were.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTricks } from '../src/sim/tricks.js';
import { createTrickPose } from '../src/render/trickPose.js';
import { TRICK, trickTime as simTime } from '../src/config.js';
const realTime = (t) => simTime(1) ? t / simTime(1) : t; // (speed pass: the air's trick clock, see trickTime in config.js)
// (Shredders rebuild) these rows name flips nose over tail; the somersault pick (TRICK.FLIP_ROLL) has its own rows in tests/corkFlips.test.mjs
TRICK.FLIP_ROLL = false;

const DT = 1 / 120, DEG = Math.PI / 180;
const RDT = realTime(DT), GAP = realTime(TRICK.AXIS_GAP); // one step and the axis gap in real seconds

/** One air of T s with flicks `script` ([{ dir, at }], at in s of air). Returns events, per-step traces, the landing.
 *  Feel pass G2: T, `at` and the events' `t` are REAL seconds (the trick pace is set in real time; the sim steps
 *  simTime(T)), so each case is the air the player lives through, as it was before the world clock. */
function run(Treal, script) {
  const T = simTime(Treal);
  const r = { time: 0, airTime: 0, switch: false };
  const ev = [];
  const tr = createTricks(r, (e) => ev.push({ t: realTime(r.airTime), ...e }));
  const tp = createTrickPose();
  tr.takeoff(null); tr.setAir(T);
  const todo = script.map((s) => ({ ...s }));
  let py = 0, pp = 0, simBoth = 0, shownBoth = 0;
  const trace = [];
  while (r.airTime < T - 1e-9) {
    const left = T - r.airTime;
    for (const s of todo) if (!s.fired && r.airTime >= simTime(s.at) - 1e-9) { s.fired = true; tr.flick(s.dir, left, {}); }
    tr.step(DT, { hold: false, left });
    r.time += DT; r.airTime += DT;
    const st = tr.state;
    if (Math.abs(st.yaw - py) > 1e-9 && Math.abs(st.pitch - pp) > 1e-9) simBoth++;
    py = st.yaw; pp = st.pitch;
    tp.update(DT, { ...tr.view(), hold: false, airLeft: T - r.airTime, mode: 'AIR', switch: false });
    if (Math.abs(tp.state.Y.om) / DEG > 30 && Math.abs(tp.state.P.om) / DEG > 30) shownBoth++;
    const a = st.active;
    trace.push(a && !a.done ? { t: realTime(r.airTime), kind: a.kind, rate: a.rate, endAt: a.endAt } : null);
  }
  const land = tr.land();
  return { ev, trace, simBoth, shownBoth, land, names: land.tricks.map((t) => t.name) };
}
const of = (ev, type) => ev.filter((e) => e.type === type);
const axisRefused = (ev) => ev.some((e) => e.type === 'trick-refused' && e.why === 'axis');

// (Shredders rebuild, TRICK.CORK_FLIPS) a spin that gets an up or down flick turns into a cork or rodeo with its own flips:
// the clips' "spin then flip" (a FS 360 that goes DOUBLE CORK). The spin keeps its side and is never refused; with the
// rebuild off the old row holds (refused with the tick, the spin untouched)
test('one axis: on 2.0 s, left then up corks the spin: one FS CORK with its own flips, nothing refused', () => {
  const both = run(2.0, [{ dir: 'left', at: 0.1 }, { dir: 'up', at: 0.3 }]);
  assert.ok(!axisRefused(both.ev), both.ev.map((e) => e.type).join());
  assert.equal(both.names.length, 1, both.names.join());
  assert.match(both.names[0], /^FS (DOUBLE |TRIPLE )?CORK \d+$/);
  assert.ok(Math.abs(both.land.e) < 1e-6, `landing error ${both.land.e}`);
});
test('one axis: with TRICK.CORK_FLIPS off, left then up is refused with the tick and the spin is untouched (FS 360 only)', () => {
  const was = TRICK.CORK_FLIPS; TRICK.CORK_FLIPS = false;
  try {
    const alone = run(2.0, [{ dir: 'left', at: 0.1 }]);
    const both = run(2.0, [{ dir: 'left', at: 0.1 }, { dir: 'up', at: 0.3 }]);
    assert.ok(axisRefused(both.ev), both.ev.map((e) => e.type).join());
    assert.deepEqual(both.names, alone.names);
    assert.match(both.names[0], /^FS 360$/);
  } finally { TRICK.CORK_FLIPS = was; }
});

test('one axis: on 2.0 s, up then left and up then up-left are refused: one BACKFLIP', () => {
  for (const second of ['left', 'up-left']) {
    const { ev, names } = run(2.0, [{ dir: 'up', at: 0.1 }, { dir: second, at: 0.3 }]);
    assert.ok(axisRefused(ev), `${second}: ${ev.map((e) => e.type).join()}`);
    assert.deepEqual(names, ['BACKFLIP'], second);
  }
});

// (the two rows below compare against a single flip alone: the fill's double, TRICK.FILL_DOUBLE, is off for them; its own row is at the end)
const single = (fn) => () => { const was = TRICK.FILL_DOUBLE; TRICK.FILL_DOUBLE = false; try { fn(); } finally { TRICK.FILL_DOUBLE = was; } };
test('one axis: on 3.2 s, up then left waits: the flip keeps its rate, the spin starts AXIS_GAP after it', single(() => {
  const alone = run(3.2, [{ dir: 'up', at: 0.1 }]);
  const { ev, trace, names, land } = run(3.2, [{ dir: 'up', at: 0.1 }, { dir: 'left', at: 0.3 }]);
  const q = of(ev, 'trick-queued');
  assert.equal(q.length, 1); assert.equal(q[0].calm, true);
  assert.ok(!axisRefused(ev));
  const flipRates = new Set(trace.filter((x) => x && x.kind === 'flip').map((x) => x.rate));
  assert.equal(flipRates.size, 1, `the flip changed pace: ${[...flipRates].map((v) => (v / DEG).toFixed(0))}`);
  assert.deepEqual([...flipRates], [...new Set(alone.trace.filter((x) => x && x.kind === 'flip').map((x) => x.rate))]);
  const done = of(ev, 'trick-done')[0], starts = of(ev, 'trick-start');
  assert.equal(done.name, 'BACKFLIP');
  assert.equal(starts.length, 2);
  const gap = starts[1].t - done.t;
  assert.ok(gap >= GAP - 1e-6 && gap <= GAP + RDT + 1e-6, `gap ${gap.toFixed(3)}`);
  assert.deepEqual(names, ['BACKFLIP', 'FS 180']); // (flip pace, about 350 deg/s: the flip takes longer, so the spin after it is a half turn)
  assert.ok(Math.abs(land.e) < 1e-6, `landing error ${land.e}`);
}));

test('one axis: no step turns both axes, in the sim or as drawn', () => {
  const cases = [
    [2.0, [{ dir: 'left', at: 0.1 }, { dir: 'up', at: 0.3 }]],
    [2.0, [{ dir: 'up', at: 0.1 }, { dir: 'left', at: 0.3 }]],
    [2.0, [{ dir: 'up', at: 0.1 }, { dir: 'up-left', at: 0.3 }]],
    [3.2, [{ dir: 'up', at: 0.1 }, { dir: 'left', at: 0.3 }]],
    [2.6, [{ dir: 'left', at: 0.1 }, { dir: 'up', at: 0.3 }, { dir: 'left', at: 0.5 }]],
    [2.0, [{ dir: 'up-left', at: 0.1 }, { dir: 'up', at: 0.3 }]],
    [1.4, [{ dir: 'left', at: 0.1 }, { dir: 'down', at: 0.3 }]],
  ];
  for (const [T, s] of cases) {
    const o = run(T, s);
    const label = `${T} s ${s.map((x) => x.dir).join(', ')}`;
    assert.equal(o.simBoth, 0, `${label}: sim both ${o.simBoth}`);
    assert.equal(o.shownBoth, 0, `${label}: drawn both ${o.shownBoth} steps`);
  }
});

test('one axis: corks, going bigger, spin then cork and the check are unchanged', () => {
  // (TRICK.INVERT_DESCENT: an inverted trick keeps turning to 0.3 s out, as in Shredders, so a 2.0 s air fits a 540)
  assert.deepEqual(run(2.0, [{ dir: 'up-left', at: 0.1 }]).names, ['FS CORK 540']);
  assert.deepEqual(run(2.0, [{ dir: 'left', at: 0.1 }, { dir: 'left', at: 0.3 }]).names, ['FS 540']);
  // (spin-speed fix, owner's choice: a queued flick keeps the spin's speed, so the first trick drops the half turn
  // that only fitted by spinning faster)
  // (Shredders parity: a flip or cork needs TRICK.SHRED_FLIP_AIR, 1.45 s of turn, so this runs on a bigger air than before)
  assert.deepEqual(run(2.6, [{ dir: 'left', at: 0.1 }, { dir: 'up-left', at: 0.3 }]).names, ['FS 180', 'FS CORK 540']);
  const chk = run(2.0, [{ dir: 'left', at: 0.1 }, { dir: 'right', at: 0.3 }]);
  assert.equal(of(chk.ev, 'trick-check').length, 1, chk.ev.map((e) => e.type).join());
  assert.ok(!axisRefused(chk.ev));
});

test('one axis: a flick within AXIS_GAP of a flip\'s end waits out the gap; one after it starts at once', single(() => {
  const flip = run(3.2, [{ dir: 'up', at: 0.1 }]);
  const td = of(flip.ev, 'trick-done')[0].t;
  const soon = run(3.2, [{ dir: 'up', at: 0.1 }, { dir: 'left', at: td + 0.04 }]);
  assert.equal(of(soon.ev, 'trick-queued').length, 1);
  const s1 = of(soon.ev, 'trick-start')[1];
  assert.ok(s1.t - td >= GAP - 1e-6 && s1.t - td <= GAP + RDT + 1e-6, `started ${(s1.t - td).toFixed(3)} after`);
  const late = run(3.2, [{ dir: 'up', at: 0.1 }, { dir: 'left', at: td + 0.15 }]);
  assert.equal(of(late.ev, 'trick-queued').length, 0);
  const s2 = of(late.ev, 'trick-start')[1];
  assert.ok(s2 && s2.t - (td + 0.15) <= RDT + 1e-6, `started ${s2 && (s2.t - td).toFixed(3)} after the flip`);
  assert.equal(soon.simBoth + soon.shownBoth + late.simBoth + late.shownBoth, 0);
}));

test('one axis: a waiting flick is replaced by a flick on the turning axis (up, left, up: DOUBLE BACKFLIP, no spin)', () => {
  const { ev, names } = run(3.2, [{ dir: 'up', at: 0.1 }, { dir: 'left', at: 0.3 }, { dir: 'up', at: 0.5 }]);
  assert.equal(of(ev, 'trick-queued').filter((e) => e.calm).length, 1);
  assert.deepEqual(names, ['DOUBLE BACKFLIP']);
});

test('one axis: ONE_AXIS false is a true off switch (left, up on 2.6 s queues the flip as before)', () => {
  const was = TRICK.ONE_AXIS;
  TRICK.ONE_AXIS = false;
  try {
    // (Shredders parity: a flip or cork needs TRICK.SHRED_FLIP_AIR, 1.45 s of turn, so this runs on a bigger air than before)
    const { ev, names } = run(2.6, [{ dir: 'left', at: 0.1 }, { dir: 'up', at: 0.3 }]);
    assert.ok(!axisRefused(ev));
    assert.ok(of(ev, 'trick-queued').some((e) => !e.calm));
    assert.deepEqual(names, ['FS 180', 'BACKFLIP']); // (the 180: steady speed, fewer turns)
  } finally { TRICK.ONE_AXIS = was; }
});

test('fill the air (PLAN.md 2.4): a lone flip on a big air goes on into a double that ends at the descent; a short air keeps one', () => {
  // (Shredders parity: the second flip takes at least CORK_FLIP_TIME, 1.22 s at their top tucked rate, so the double needs 3.6 s)
  const big = run(3.6, [{ dir: 'up', at: 0.1 }]);
  assert.deepEqual(big.names, ['DOUBLE BACKFLIP']);
  assert.ok(Math.abs(big.land.e) < 1e-6, `landing error ${big.land.e}`);
  // (Shredders parity: a flip or cork needs TRICK.SHRED_FLIP_AIR, 1.45 s of turn, so this runs on a bigger air than before)
  const small = run(1.8, [{ dir: 'up', at: 0.1 }]);
  assert.deepEqual(small.names, ['BACKFLIP']);
});
