// Trick-depth stage 1, the parts outside rider.js: spin ON and OUT naming and points in the air director
// (tricks.land({ on }), tricks.takeoff(set, { out, stance, onSide })), the quarter-aware landing error, and the
// grind summary in score.js. The rider passes none of these options until its stage 1 edits land.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTricks } from '../src/sim/tricks.js';
import { createScore } from '../src/sim/score.js';
import { createJib } from '../src/sim/jib.js';
import { JIB, SCORE } from '../src/config.js';
import { oldDirector } from './fill.mjs';

const DT = 1 / 120;
/** One air: take-off with opts, a flick at 0.05 s, `air` s long; then land(landOpts). */
function air(dir, { air = 0.8, opts = {}, landOpts = {}, cut = 0 } = {}) {
  const r = { time: 0, switch: false, airTime: 0 };
  const tr = createTricks(r, () => {});
  tr.takeoff(null, opts); tr.setAir(air);
  let left = air;
  for (let t = 0; t < air - cut - 1e-9; t += DT) {
    if (Math.abs(t - 0.05) < DT / 2) tr.flick(dir, left);
    r.time += DT; r.airTime += DT; left -= DT;
    tr.step(DT, { hold: false, grab: null, left });
  }
  return tr.land(landOpts);
}

test('no options: the air names and scores exactly as before', () => {
  const a = air('left'), b = air('left', { opts: { from: 'BTR1' } });
  assert.deepEqual(a.tricks, b.tricks);
  assert.ok(!a.tricks.some((t) => / (ON|OUT)$/.test(t.name)));
});

test('spin ON: named ON, (spin + quarter) x 1.25; the quarter only with a slide on the spin\'s side', () => {
  const plain = air('left').tricks[0];
  const on = air('left', { landOpts: { on: { stance: 'boardslide' } } });
  const t = on.tricks[0];
  assert.match(t.name, / ON$/);
  assert.ok(t.quarter, t.name);
  assert.equal(t.name, plain.name.replace(/(\d+)/, (d) => String(Number(d) + 90)) + ' ON');
  assert.ok(Math.abs(t.base - (plain.base + JIB.QUARTER) * JIB.ON_OUT_MUL) < 1e-9);
  const other = air('left', { landOpts: { on: { stance: 'lipslide' } } }).tricks[0];
  assert.equal(other.name, plain.name + ' ON');
  assert.ok(!other.quarter);
  assert.equal(on.onSide, 'left');
});

test('the quarter-aware landing: a 180 caught a quarter short, leaning into the slide, is not graded as 90 degrees off (TRICK.FILL off: the 180 turns to the end of the air)', oldDirector(() => {
  // cut the air at several points of the 180: never worse leaning into the slide, much better near a quarter
  let best = 0;
  for (let cut = 0.05; cut < 0.6; cut += 0.05) {
    const flat = air('left', { air: 0.8, cut });
    const into = air('left', { air: 0.8, cut, landOpts: { on: { stance: 'boardslide' } } });
    assert.ok(into.e <= flat.e + 1e-12, `cut ${cut}: ${into.e} vs ${flat.e}`);
    best = Math.max(best, flat.e - into.e);
  }
  assert.ok(best > 0.5, `best gain ${best}`);
}));

test('spin OUT: named OUT; the quarter from a same-side slide; PRETZEL the other way to the spin on', () => {
  const plain = air('right').tricks[0];
  const out = air('right', { opts: { out: true, stance: 'nosepress', onSide: 'left' } }).tricks[0];
  assert.equal(out.name, `PRETZEL ${plain.name} OUT`);
  assert.ok(Math.abs(out.base - (plain.base * JIB.ON_OUT_MUL + JIB.PRETZEL)) < 1e-9);
  const q = air('right', { opts: { out: true, stance: 'bluntslide' } }).tricks[0];
  assert.equal(q.name, plain.name.replace(/(\d+)/, (d) => String(Number(d) + 90)) + ' OUT');
  // the next air (no out option) is plain again
  const r = { time: 0, switch: false, airTime: 0 };
  const tr = createTricks(r, () => {});
  tr.takeoff(null, { out: true }); tr.land();
  tr.takeoff(null, {});
  assert.equal(tr.land().tricks.length, 0);
});

test('score: a grind-end with a jib summary scores its name and points; without one, the rule before', () => {
  const score = createScore();
  const j = createJib();
  j.railStart({});
  for (let i = 0; i < 120; i++) j.railStep(DT, {});
  const sum = j.railEnd();
  score.event({ type: 'grind', rail: 'BTR1', shape: 'rail' });
  score.event({ type: 'grind-end', rail: 'BTR1', time: 1, sum });
  const a = score.line ? score.line.entries : score.state().line.entries;
  assert.equal(a[0].name, '50-50');
  assert.equal(a[0].pts, Math.round(SCORE.RAIL_LAND + SCORE.RAIL_PER_S * 1));
});
