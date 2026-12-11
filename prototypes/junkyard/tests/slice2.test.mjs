// Slice 2 (/mnt/project-files/move-variants/SLICE2-SPEC.md): the regrab (two grabs an air), the two-hand grabs (the
// other thumb is the other hand) and the lawn dart (a still throw thumb in a flip holds the turn open).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { SPAWN } from '../src/park/zones.js';
import { createTricks, grabLabel } from '../src/sim/tricks.js';
import { createRecognizer } from '../src/input/gestures.js';
import { createControl } from '../src/input/control.js';
import { AIRFLOW, CONTROLS, GESTURE, SCORE, TRICK, BAR, SIM, trickTime as simTime } from '../src/config.js'; // (speed pass: the air's trick clock)
// (Shredders rebuild) these rows name flips nose over tail; the somersault pick (TRICK.FLIP_ROLL) has its own rows in tests/corkFlips.test.mjs
TRICK.FLIP_ROLL = false;
CONTROLS.AUTO_GRAB = false; // these rows test the manual grabs (a tap is INDY); the auto grab has its own file, tests/autoGrab.test.mjs

const DT = 1 / 120;
/** One air off `from` on the main line with Throw and Hold inputs: list of [air time s, input key, value], each sent for one step. */
function air(from, list) {
  const r = createRider({ spawn: SPAWN }), ap = createAutopilot({ line: 'main', railPops: true, tricks: false });
  let t0 = null, seen = 0; const events = [], todo = list.map((x) => ({ at: x[0], k: x[1], v: x[2] }));
  for (let i = 0; i < 120 * 120; i++) {
    const inp = ap.input(r);
    if (t0 !== null && r.mode === 'AIR') { inp.throwMode = true; const ta = r.time - t0; for (const s of todo) if (!s.done && ta >= s.at - 1e-9) { s.done = true; inp[s.k] = s.v; } }
    r.step(DT, inp);
    for (; seen < r.events.length; seen++) {
      const e = { ...r.events[seen] };
      if (t0 === null && e.type === 'takeoff' && e.from === from) t0 = r.time;
      if (t0 !== null) events.push({ ...e, ta: r.time - t0 });
      if (t0 !== null && e.type === 'land') return { r, events, T: r.time - t0, land: e };
    }
  }
  throw new Error('no air');
}
const H = (d) => ({ stick: d, side: 'hold' }), TT = { stick: 'tap', side: 'throw' }, TH = { stick: 'tap', side: 'hold' };
const of = (o, type) => o.events.filter((e) => e.type === type);
const grabs = (o) => o.land.tricks.filter((t) => t.family === 'grab');
const refused = (o, why) => of(o, 'trick-refused').filter((e) => e.why === why).length;

test('config: two grabs an air, the regrab gap, the two-hand table, the still press, the scores', () => {
  assert.equal(AIRFLOW.MAX_GRABS, 2);
  assert.ok(Math.abs(AIRFLOW.REGRAB_GAP - simTime(0.12)) < 1e-12);
  assert.deepEqual(AIRFLOW.TWO_HAND_INTO, { tail: 'bloody', nose: 'rocket', indy: 'double', mute: 'double' });
  assert.equal(CONTROLS.STILL_MS, 160);
  assert.equal(SCORE.TWO_HAND_MUL, 1.25); assert.equal(SCORE.LAWN_DART, 250);
  assert.equal(grabLabel('bloody', false), 'BLOODY DRACULA'); assert.equal(grabLabel('rocket', true), 'TWEAKED ROCKET AIR'); assert.equal(grabLabel('double', false), 'DOUBLE HANDER');
});

test('regrab: let go, grab again: two grabs scored; a new pick inside the gap waits for it', () => {
  // (AIR_G 10) both holds are under 0.4 s: TWEAK_AFTER is trickTime(0.5) = 0.41 s now, and a 0.5 s hold tweaks
  const o = air('BFS1', [[0.4, 'grabTap', H('down')], [0.8, 'stickUp', true], [0.82, 'grabTap', H('right')], [1.2, 'stickUp', true]]);
  const L = of(o, 'grab-latch'), rel = of(o, 'grab-release');
  assert.deepEqual(L.map((e) => e.name), ['TAIL GRAB', 'MUTE']);
  assert.ok(L[1].ta - rel[0].ta >= AIRFLOW.REGRAB_GAP - 1e-9 && L[1].ta - rel[0].ta < AIRFLOW.REGRAB_GAP + 0.03, `the second latch ${(L[1].ta - rel[0].ta).toFixed(3)} s after the let-go`);
  assert.deepEqual(grabs(o).map((t) => t.name), ['TAIL GRAB', 'MUTE']);
  assert.equal(refused(o, 'grab'), 0);
});

test('regrab: a third different grab is refused with the tick; the same grab again adds its time to the first entry', () => {
  const three = air('BFS1', [[0.3, 'grabTap', H('down')], [0.6, 'stickUp', true], [0.75, 'grabTap', H('right')], [1.05, 'stickUp', true], [1.2, 'grabTap', H('up')]]);
  assert.deepEqual(grabs(three).map((t) => t.name), ['TAIL GRAB', 'MUTE']);
  assert.equal(refused(three, 'grab'), 1);
  const same = air('BFS1', [[0.4, 'grabTap', H('down')], [0.9, 'stickUp', true], [1.2, 'grabTap', H('down')], [1.6, 'stickUp', true]]);
  assert.equal(of(same, 'grab-latch').length, 2);
  const g = grabs(same);
  assert.equal(g.length, 1, g.map((t) => t.name).join());
  assert.ok(g[0].time > 0.75 && g[0].time < 0.95, `both holds in one entry: ${g[0].time.toFixed(2)} s`);
  assert.equal(refused(same, 'grab'), 0);
});

test('regrab: no second grab after the cut-off (BAR.GRAB_LAST before the landing): the tick, and the first grab stands', () => {
  const o = air('BFS1', [[0.4, 'grabTap', H('down')], [0.8, 'stickUp', true], [1.9, 'grabTap', H('right')]]); // (AIR_G 10) a hold under TWEAK_AFTER
  assert.ok(o.T - 1.9 < BAR.GRAB_LAST, 'the pick is inside the cut-off');
  assert.equal(of(o, 'grab-latch').length, 1);
  assert.equal(refused(o, 'grab'), 1);
  assert.deepEqual(grabs(o).map((t) => t.name), ['TAIL GRAB']);
});

test('regrab: the first grab at the peak is PERFECT, the second never is', () => {
  const o = air('BFS1', [[1.0, 'grabTap', H('down')], [1.2, 'stickUp', true], [1.3, 'grabTap', H('up')]]);
  const L = of(o, 'grab-latch');
  assert.equal(L.length, 2);
  assert.ok(L[0].peaked, 'the first at the peak'); assert.ok(!L[1].peaked, 'the second is plain');
});

test('two hands: a tap of the other thumb, or a still throw thumb, puts the second hand on: its name and 1.25 of its base', () => {
  const tail = air('BFS1', [[0.4, 'grabTap', H('down')], [0.7, 'grabTap', TT]]);
  assert.deepEqual(of(tail, 'grab-two').map((e) => [e.grab, e.from, e.name]), [['bloody', 'tail', 'BLOODY DRACULA']]);
  const g = grabs(tail)[0];
  assert.equal(g.name, 'TWEAKED BLOODY DRACULA');
  const one = grabs(air('BFS1', [[0.4, 'grabTap', H('down')]]))[0];
  assert.ok(Math.abs(g.base / one.base - SCORE.TWO_HAND_MUL) < 1e-6, `${g.base} against ${one.base}`);
  const nose = air('BFS1', [[0.4, 'grabTap', H('up')], [0.7, 'still', true], [0.9, 'stillUp', true]]);
  assert.equal(grabs(nose)[0].name, 'TWEAKED ROCKET AIR');
  assert.equal(of(nose, 'stretch').length, 0, 'a still thumb with a grab on is the second hand, not a stretch');
  // a grab latched by the throw thumb's own tap: the same thumb again does nothing, the hold thumb's tap is the hand
  const indy = air('BFS1', [[0.4, 'grabTap', TT], [0.8, 'grabTap', TT], [1.0, 'grabTap', TH]]);
  const two = of(indy, 'grab-two');
  assert.equal(two.length, 1); assert.ok(two[0].ta > 0.99, `the hand came with the other thumb, at ${two[0].ta.toFixed(2)}`);
  assert.equal(grabs(indy)[0].name, 'TWEAKED DOUBLE HANDER');
  // MUTE + hand is a DOUBLE HANDER, never a JAPAN
  const mute = air('BFS1', [[0.4, 'grabTap', H('right')], [0.7, 'grabTap', TT]]);
  assert.equal(grabs(mute)[0].name, 'TWEAKED DOUBLE HANDER');
  assert.equal(grabs(mute).length, 1, 'one entry: the second hand is not a second grab');
});

test('two hands: a grab with no two-hand version ticks once (hand); both picks before GRAB_FROM latch together', () => {
  const st = air('BFS1', [[0.4, 'grabTap', H('press')], [0.7, 'grabTap', TT], [0.9, 'grabTap', TT]]);
  assert.equal(refused(st, 'hand'), 1);
  assert.equal(grabs(st)[0].name, 'TWEAKED STALEFISH');
  const both = air('BFS1', [[0.13, 'grabTap', H('up')], [0.14, 'grabTap', TT]]);
  const L = of(both, 'grab-latch'), T2 = of(both, 'grab-two');
  assert.equal(L.length, 1); assert.equal(T2.length, 1);
  assert.ok(Math.abs(L[0].ta - T2[0].ta) < 0.02 && L[0].ta >= AIRFLOW.GRAB_FROM - 1e-9, `latch ${L[0].ta.toFixed(3)}, hand ${T2[0].ta.toFixed(3)}`);
});

test('lawn dart: a still throw thumb in a flip holds the turn open, it still ends on time, and it scores', () => {
  const plain = air('BFS1', [[0.1, 'flick', 'down']]);
  const o = air('BFS1', [[0.1, 'flick', 'down'], [0.4, 'still', true], [0.75, 'stillUp', true]]);
  const s = of(o, 'stretch');
  assert.deepEqual(s.map((e) => e.on), [true, false]);
  assert.equal(of(o, 'lawn-dart')[0].name, 'FRONTFLIP + LAWN DART');
  const done = of(o, 'trick-done')[0], done0 = of(plain, 'trick-done')[0];
  assert.ok(Math.abs(done.ta - done0.ta) <= 0.02, `the flip ends when it was going to: ${done.ta.toFixed(3)} against ${done0.ta.toFixed(3)}`);
  const d = o.land.tricks.find((t) => t.name === 'LAWN DART');
  const held = s[1].ta - s[0].ta;
  assert.ok(d && Math.abs(d.base - SCORE.LAWN_DART * Math.min(1, held / TRICK.STRETCH_FULL)) <= 12, `LAWN DART ${d && d.base} for ${held.toFixed(2)} s`);
  assert.equal(o.land.grade, plain.land.grade, 'the landing is no worse for it');
  assert.ok(!plain.land.tricks.some((t) => t.name === 'LAWN DART'));
});

test('lawn dart: held on, the game tucks for the player (60% of the turn or 1.5 x the pace); no stretch with no flip, in a spin, or under a grab', () => {
  const o = air('BFS1', [[0.1, 'flick', 'down'], [0.4, 'still', true]]);
  const s = of(o, 'stretch');
  assert.deepEqual(s.map((e) => e.on), [true, false], 'forced out');
  assert.ok(of(o, 'trick-done').length === 1 && o.land.grade !== 'BAIL' && o.land.grade !== 'SKETCHY', `grade ${o.land.grade}`);
  assert.equal(of(air('BFS1', [[0.4, 'still', true], [0.9, 'stillUp', true]]), 'stretch').length, 0, 'no flip');
  assert.equal(of(air('BFS1', [[0.1, 'flick', 'left'], [0.4, 'still', true], [0.9, 'stillUp', true]]), 'stretch').length, 0, 'a spin');
  const g = air('BFS1', [[0.1, 'flick', 'down'], [0.3, 'grabTap', H('tap')], [0.6, 'still', true], [0.9, 'stillUp', true]]);
  assert.equal(of(g, 'stretch').length, 0, 'a grab is on: the still thumb is the second hand');
  assert.equal(of(g, 'grab-two').length, 1);
});

test('lawn dart, the director: the stretched flip ends within 0.01 s of its plan at every air length and hold; the pace stays inside [STRETCH_PACE, SNAP_MAX]', () => {
  for (const Treal of [1.6, 2.0, 2.6]) for (const at of [0.2, 0.3, 0.45]) for (const hold of [0.1, 0.3, 0.7, 9]) {
    const T = simTime(Treal), r = { time: 0, airTime: 0, switch: false }, ev = [];
    const tr = createTricks(r, (e) => ev.push({ t: r.airTime, ...e }));
    tr.takeoff(null); tr.setAir(T); tr.state.throw = true;
    const todo = [[simTime(0.1), () => tr.flick('down', T - r.airTime, {})], [simTime(at), () => tr.stretch(true)], [simTime(at + hold), () => tr.stretch(false)]];
    let planned = null, base = 0, doneAt = null, kmin = 9, kmax = 0;
    while (r.airTime < T - 1e-9) {
      for (const s of todo) if (!s[2] && r.airTime >= s[0] - 1e-9) { s[2] = true; s[1](); }
      const a = tr.state.active;
      if (a && !a.done && planned === null) { planned = r.time + (a.target - a.progress) / a.rate; base = a.rate; }
      tr.step(DT, { hold: false, left: T - r.airTime });
      if (a && !a.done && a.w) { kmin = Math.min(kmin, a.w / base); kmax = Math.max(kmax, a.w / base); }
      r.time += DT; r.airTime += DT;
      if (doneAt === null && ev.some((e) => e.type === 'trick-done')) doneAt = r.time;
    }
    const tag = `T ${Treal} still at ${at} for ${hold}`;
    assert.ok(doneAt !== null && Math.abs(doneAt - planned) <= 0.01 + DT, `${tag}: done ${doneAt} planned ${planned}`);
    assert.ok(kmin >= TRICK.STRETCH_PACE - 1e-6 && kmax <= TRICK.SNAP_MAX + 1e-6, `${tag}: pace ${kmin.toFixed(2)} to ${kmax.toFixed(2)}`);
    assert.ok(tr.land().e < 1e-6, `${tag}: landing error`);
  }
});

// ---- the recogniser and the control
const SCREEN = () => ({ w: 844, h: 390 });
const THR = [640, 250], HOL = [200, 280];
const rec = () => createRecognizer({ inAir: () => true, mode: () => 'AIR', screen: SCREEN });
const rest = (r, id, t0, t1) => { for (let t = t0 + 8; t <= t1; t += 8) r.tick(t); };

test('gestures: the throw thumb down and still for STILL_MS in the air is `still`; its lift is `still-up`, never a tap', () => {
  const r = rec();
  r.down(1, THR[0], THR[1], 0); rest(r, 1, 0, CONTROLS.STILL_MS - 8);
  assert.equal(r.drain().filter((e) => e.type === 'still').length, 0, 'not before STILL_MS');
  rest(r, 1, CONTROLS.STILL_MS - 8, 400);
  const ev = r.drain().filter((e) => e.type === 'still');
  assert.equal(ev.length, 1); assert.equal(ev[0].side, 'throw');
  r.up(1, THR[0], THR[1], 408);
  const up = r.drain().map((e) => e.type);
  assert.ok(up.includes('still-up')); assert.ok(!up.includes('tap'));
});

test('gestures: a quick tap is still a tap (no still); the hold thumb never sends still; a flick out of a still press ends it first', () => {
  const a = rec();
  a.down(1, THR[0], THR[1], 0); rest(a, 1, 0, 80); a.up(1, THR[0], THR[1], 88);
  const ev = a.drain().map((e) => e.type);
  assert.ok(ev.includes('tap') && !ev.includes('still'), ev.join());
  const b = rec();
  b.down(1, HOL[0], HOL[1], 0); rest(b, 1, 0, 600);
  assert.ok(!b.drain().some((e) => e.type === 'still'));
  const c = rec();
  c.down(1, THR[0], THR[1], 0); rest(c, 1, 0, 240);
  for (let t = 240; t < 330; t += 8) { const k = (t - 240 + 8) / 90; c.move(1, THR[0] + 60 * Math.min(1, k), THR[1], t + 8); c.tick(t + 8); }
  const seq = c.drain().map((e) => e.type).filter((x) => x === 'still' || x === 'still-up' || x === 'flick');
  assert.deepEqual(seq, ['still', 'still-up', 'flick']);
});

// ---- move list check (9 Dec): every move reachable, and the lawn dart's press window wide enough for a thumb
// (Shredders parity: a flip needs TRICK.SHRED_FLIP_AIR, 1.45 s of turn, which WAK1's 1.2 s air no longer gives: the check runs on BFS1)
test('move list check: a still press 0.5 s into the air still asks a lawn dart (it was refused from 0.45 s); the flip still ends on time', () => {
  const plain = air('BFS1', [[0.1, 'flick', 'down']]);
  const o = air('BFS1', [[0.1, 'flick', 'down'], [0.5, 'still', true], [0.9, 'stillUp', true]]);
  assert.equal(of(o, 'lawn-dart').length, 1, 'LAWN DART');
  assert.equal(refused(o, 'stretch'), 0);
  const done = of(o, 'trick-done')[0], done0 = of(plain, 'trick-done')[0];
  assert.ok(Math.abs(done.ta - done0.ta) <= 0.02, `ends ${done.ta.toFixed(3)} against ${done0.ta.toFixed(3)}`);
  assert.equal(o.land.grade, plain.land.grade);
});

test('move list check: the stick\'s diagonals latch JAPAN, METHOD, CRAIL and SEATBELT', () => {
  for (const [d, name] of [['up-right', 'JAPAN'], ['up-left', 'METHOD'], ['down-right', 'CRAIL'], ['down-left', 'SEATBELT']]) {
    const o = air('BFS1', [[0.3, 'grabTap', H(d)], [0.6, 'stickUp', true]]);
    assert.deepEqual(of(o, 'grab-latch').map((e) => e.name), [name], d);
    assert.deepEqual(grabs(o).map((t) => t.name), [name], d);
  }
});
