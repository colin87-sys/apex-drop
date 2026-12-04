// Trick depth stage 0 (FABLE-TRICK-DEPTH-PLAN section 6.1): src/sim/jib.js on a fake rider. Rail stances,
// switch-ups, spin on and out naming, ground presses, manuals and butters, the charged pop, the pre-wind buffer,
// the wall tap windows and the line rules. Nothing here touches the real rider (stages 1, 2 and 5 wire it in).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createJib, stanceCell, leanOf, railPoints, railMultiplier, spinName, effTime, createLineGuard, STANCES } from '../src/sim/jib.js';
import { JIB, RIDE, SCORE } from '../src/config.js';

const DT = 1 / 120;
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;
function steps(j, secs, input, ctx) { const out = []; for (let i = 0; i < Math.round(secs / DT); i++) out.push(j.railStep(DT, input, ctx)); return out.filter(Boolean); }

test('the nine stance cells from the lean and the press; lean hysteresis 0.35 in, 0.25 out', () => {
  const grid = [[-1, 'up', 'noseslide'], [0, 'up', 'nosepress'], [1, 'up', 'noseblunt'], [-1, null, 'boardslide'], [0, null, '5050'], [1, null, 'lipslide'], [-1, 'down', 'tailslide'], [0, 'down', 'tailpress'], [1, 'down', 'bluntslide']];
  for (const [lean, pd, st] of grid) assert.equal(stanceCell(lean, pd), st);
  assert.deepEqual(new Set(grid.map((g) => g[2])), new Set(STANCES));
  assert.equal(leanOf(-0.34, 0), 0);
  assert.equal(leanOf(-0.36, 0), -1);
  assert.equal(leanOf(-0.26, -1), -1, 'stays in down to 0.25');
  assert.equal(leanOf(-0.24, -1), 0);
  assert.equal(leanOf(0.3, -1), 0, 'the other side is not a stay');
  // the diagonal assist: with a press on, a lean takes at LEAN_IN_DIAG
  assert.equal(leanOf(0.2, 0, true), 1);
  assert.equal(leanOf(0.2, 0, false), 0);
});

test('a stance takes after SETTLE, a stance swept through in under SETTLE never shows, a stance held 0.25 s counts once', () => {
  const log = [];
  const j = createJib((e) => log.push(e));
  j.railStart({ steer: 0 });
  steps(j, 0.3, { steer: 0 });
  log.length = 0;
  // sweep through the boardslide in 0.08 s on the way to the tail slide
  steps(j, 0.08, { steer: -0.6 });
  steps(j, 0.5, { steer: -0.6, pressDir: 'down' });
  assert.deepEqual(log.filter((e) => e.type === 'grind-style').map((e) => e.style), ['tailslide']);
  assert.deepEqual(log.filter((e) => e.type === 'rail-mul').map((e) => e.mul), [1.25], 'the second counted stance raises the rail multiplier');
  assert.ok(!j.rail.held.boardslide, 'no boardslide time');
  // the tail slide took after SETTLE (within a step)
  assert.ok(near(j.rail.held.tailslide, 0.5 - JIB.SETTLE, DT * 1.5), `${j.rail.held.tailslide}`);
  const sum = j.railEnd();
  assert.deepEqual(sum.counted.sort(), ['5050', 'tailslide']);
  assert.equal(sum.name, '50-50'); // held longest: 0.3 + 0.08 + SETTLE of 50-50 against 0.38 of tail slide
});

test('the first LOCK_GRACE after a lock takes the wanted stance at once (a stance held at the lock is the one landed in)', () => {
  const log = [];
  const j = createJib((e) => log.push(e));
  assert.equal(j.railStart({ steer: -0.5 }), 'boardslide');
  steps(j, 0.05, { steer: -0.5, pressDir: 'up' });
  assert.equal(j.rail.stance, 'noseslide');
  assert.deepEqual(log.filter((e) => e.type === 'grind-style').map((e) => e.style), ['boardslide', 'noseslide']);
});

test('switch-up: 0.22 s, flips switch once, a second inside it is ignored, under 0.25 s of rail left it pops off with a 180', () => {
  const j = createJib();
  j.railStart({});
  steps(j, 0.3, {});
  assert.equal(j.railStep(DT, { switchUp: true }, { left: 2 }), null);
  const res = [];
  for (let t = DT; t < 0.4; t += DT) { const r = j.railStep(DT, { switchUp: t < 0.1 }, { left: 2 }); if (r) res.push([t, r]); }
  assert.equal(res.length, 1);
  assert.ok(res[0][1].switched);
  assert.ok(Math.abs(res[0][0] - JIB.SWITCH_UP_TIME) <= DT * 1.01, `${res[0][0]}`);
  assert.equal(j.rail.switchUps, 1);
  assert.ok(near(j.view().spinYaw, Math.PI, 1e-6) || near(j.view().spinYaw, -Math.PI, 1e-6));
  // stance time did not run in the pivot
  assert.ok(j.rail.held['5050'] < 0.3 + 0.4 - JIB.SWITCH_UP_TIME + DT * 2);
  const late = j.railStep(DT, { switchUp: true, steer: -0.5 }, { left: 0.2 });
  assert.deepEqual(late, { pop: true, side: 'left' });
  // on a wall ride the same gesture is the REDIRECT
  const w = createJib();
  w.railStart({ wall: true });
  steps(w, 0.4, { steer: -0.8, pressDir: 'down' });
  assert.equal(w.rail.stance, '5050', 'a wall ride has no stance pad');
  assert.deepEqual(w.railStep(DT, { switchUp: true }), { redirect: true });
  assert.equal(w.railEnd().name, 'WALLRIDE REDIRECT');
});

test('rail points: a no-input grind scores exactly 100 + 300 t; the worked example grind is 2452', () => {
  for (const secs of [0.4, 1.3, 3.7]) {
    const j = createJib();
    j.railStart({});
    steps(j, secs, { steer: 0 });
    const s = j.railEnd();
    assert.equal(s.multiplier, 1);
    assert.ok(near(s.points, 100 + 300 * secs, 1e-6), `${s.points}`);
  }
  // section 3.5: boardslide 0.7, tail slide 0.7, nose press 0.6, one switch-up, spun on
  const sum = { held: { boardslide: 0.7, tailslide: 0.7, nosepress: 0.6 }, counted: ['boardslide', 'tailslide', 'nosepress'], switchUps: 1, on: { side: 'left', halves: 1 } };
  assert.equal(railMultiplier(sum), 1.75);
  assert.equal(Math.round(railPoints(sum)), 2452);
  // full, then half, then nothing past 3 s
  assert.equal(effTime('boardslide', 1), 1);
  assert.equal(effTime('boardslide', 2.5), 2);
  assert.equal(effTime('boardslide', 9), 2.25);
  assert.equal(effTime('5050', 9), 9);
});

test('spin on and out naming: ON, OUT, the quarter with a same-side slide, PRETZEL the other way', () => {
  assert.deepEqual(spinName('FS 180', { on: true, side: 'left', stance: 'boardslide' }), { name: 'FS 270 ON', quarter: true, pretzel: false, add: 75 });
  assert.equal(spinName('FS 180', { on: true, side: 'left', stance: 'lipslide' }).name, 'FS 180 ON');
  assert.equal(spinName('BS 360', { out: true, side: 'right', stance: 'bluntslide' }).name, 'BS 450 OUT');
  const p = spinName('BS 180', { out: true, side: 'right', stance: 'nosepress', onSide: 'left' });
  assert.equal(p.name, 'PRETZEL BS 180 OUT');
  assert.equal(p.add, JIB.PRETZEL);
});

// ---- the ground

function ground(j, secs, input, ctx = { speed: 15, surface: 'snow' }) { const outs = []; for (let i = 0; i < Math.round(secs / DT); i++) outs.push(j.groundStep(DT, i === 0 ? input : { ...input, butter: null, pop: false, release: null }, ctx)); return outs; }

test('presses: a press under 0.25 s with no spin scores nothing; held ones are MANUAL on snow and PRESS on a box; press turn and drag', () => {
  const log = [];
  const j = createJib((e) => log.push(e));
  ground(j, 0.2, { pressDir: 'down' });
  ground(j, 0.1, {});
  assert.equal(log.length, 0);
  const o = ground(j, 1.0, { pressDir: 'down' });
  assert.equal(o[5].turnMul, JIB.PRESS_TURN);
  assert.equal(o[5].drag, JIB.PRESS_DRAG);
  assert.equal(j.groundStep(DT, { pressDir: 'down' }, { speed: 12.5 }).drag, 0, 'no press drag near the floor');
  ground(j, 0.05, {});
  assert.equal(log[0].name, 'TAIL MANUAL');
  assert.ok(near(log[0].points, 200 * log[0].time));
  ground(j, 0.6, { pressDir: 'up' }, { surface: 'solid' });
  ground(j, 0.05, {});
  assert.equal(log[1].name, 'NOSE PRESS');
});

test('butter spins: need a press, a 180 takes 0.32 s, three flicks stop at 540 on snow, 720 only on a flat pad', () => {
  const j = createJib();
  // a side flick with no press changes nothing
  ground(j, 0.3, { butter: 'right' });
  assert.equal(j.ground, null);
  const log = [];
  const k = createJib((e) => log.push(e));
  ground(k, 0.3, { pressDir: 'down' });
  k.groundStep(DT, { pressDir: 'down', butter: 'right' }, { surface: 'snow' });
  let t = DT;
  while (k.ground && k.ground.spin) { k.groundStep(DT, { pressDir: null }, { surface: 'snow' }); t += DT; }
  assert.ok(Math.abs(t - Math.PI / JIB.BUTTER_RATE) < DT * 1.5, `${t}`);
  assert.ok(Math.abs(Math.PI / JIB.BUTTER_RATE - 0.32) < 0.005);
  assert.equal(log[0].name, 'TAIL BUTTER 180');
  assert.equal(log[0].switch, true);
  for (const [ctx, want] of [[{ surface: 'snow' }, 'TAIL BUTTER 540'], [{ surface: 'pad', flat: true }, 'TAIL BUTTER 720'], [{ surface: 'pad', flat: false }, 'TAIL BUTTER 540']]) {
    const l2 = [];
    const m = createJib((e) => l2.push(e));
    ground(m, 0.3, { pressDir: 'down' }, ctx);
    for (let i = 0; i < 5; i++) { m.groundStep(DT, { pressDir: 'down', butter: 'left' }, ctx); ground(m, 0.1, { pressDir: 'down' }, ctx); }
    ground(m, 1.5, {}, ctx);
    assert.equal(l2[0].name, want, JSON.stringify(ctx));
  }
});

test('butter points: 200 a second (to 3 s) + 120 a half (x1.2 nose), x1.25 on a flat pad; the worked example butter is 544', () => {
  const log = [];
  const j = createJib((e) => log.push(e));
  ground(j, 1.8, { pressDir: 'down' });
  j.groundStep(DT, { pressDir: 'down', butter: 'right' }, {});
  while (j.ground) j.groundStep(DT, {}, {});
  assert.equal(log[0].name, 'TAIL BUTTER 180');
  assert.ok(Math.abs(log[0].points - (200 * log[0].time + 120)) < 1e-6);
  assert.ok(Math.abs(log[0].time - 2.12) < 0.02, `${log[0].time}`);
  assert.ok(Math.abs(log[0].points - 544) < 5);
});

test('a spin cut by a take-off counts the halves it reached and hands its side to the air as a pre-wind', () => {
  const log = [];
  const j = createJib((e) => log.push(e));
  ground(j, 0.4, { pressDir: 'down' });
  j.groundStep(DT, { pressDir: 'down', butter: 'left' }, {});
  for (let i = 0; i < 30; i++) j.groundStep(DT, {}, {}); // 0.25 s: 140 degrees, rounds to a half
  const e = j.groundEnd('takeoff');
  assert.equal(e.halves, 1);
  assert.equal(e.prewind, 'left');
});

test('charged pop: 3.0 m/s at 0.15 s of press, 4.5 at 0.6 s; named OLLIE or NOLLIE from k 0.5; a lift pops only when charged', () => {
  const vyAt = (secs, end = 'down', how = { pop: true }) => {
    const j = createJib();
    ground(j, secs, { pressDir: end });
    const o = j.groundStep(DT, { pressDir: how.release ? null : end, ...how }, {});
    return o.pop && { vy: RIDE.POP_UP * (1 + o.pop.gain), name: o.pop.name, release: o.pop.release };
  };
  assert.ok(near(vyAt(0.15 - DT).vy, 3.0, 1e-9));
  assert.ok(near(vyAt(0.6).vy, 4.5, 1e-9));
  assert.equal(vyAt(0.6).name, 'OLLIE');
  assert.equal(vyAt(0.6, 'up').name, 'NOLLIE');
  assert.equal(vyAt(0.3).name, null, 'k 0.33: a plain pop');
  // air plan A1 (owner decision 2): RELEASE_POPS is off by default, a lift just ends the press
  assert.equal(vyAt(0.6, 'down', { release: 'down' }), null, 'decision 3 off (the default)');
  JIB.RELEASE_POPS = true;
  try {
    assert.deepEqual(vyAt(0.6, 'down', { release: 'down' }), { vy: 4.5, name: 'OLLIE', release: true });
    assert.equal(vyAt(0.3, 'down', { release: 'down' }), null, 'an uncharged lift does not pop');
  } finally { JIB.RELEASE_POPS = false; }
});

// ---- pre-wind, walls

test('pre-wind: a quiet side flick within 0.50 s (active-reload A2; was 0.30) of a pop, hop-on or lip starts there; ignored after another flick, or for a roll-off', () => {
  const j = createJib();
  j.noteFlick('right', 10.0);
  assert.equal(j.takePrewind('pop', 10.25), 'right');
  j.noteFlick('left', 20.0);
  assert.equal(j.takePrewind('pop', 20.45), 'left', 'A2: 0.45 s before is buffered');
  j.noteFlick('left', 25.0);
  assert.equal(j.takePrewind('pop', 25.55), null, 'too late');
  j.noteFlick('left', 30.0);
  assert.equal(j.takePrewind('air', 30.1), null, 'a roll-off with no pop');
  j.noteFlick('down', 40.0, { arm: false });
  j.noteFlick('left', 40.4);
  assert.equal(j.takePrewind('hop-on', 40.5), null, 'another flick 0.4 s before');
  j.noteFlick('up-left', 50.0);
  assert.equal(j.takePrewind('hop-on', 50.2), 'up-left');
  assert.ok(near(j.hopOnVy(1.5), 2.85, 1e-9));
  assert.equal(j.hopOnVy(4), 4);
});

test('wall tap: a tap 0.1 s after meeting a box side gives the speed back; none, 0.85 of it; a tap 0.1 s before an air hit is a WALL BONK', () => {
  const j = createJib();
  const v0 = 15;
  j.wallHit(5.0, { solid: 'C1' });
  const t = j.tap(5.1);
  assert.equal(t.type, 'wall-tap');
  assert.ok(near(v0 * RIDE.WALL_SPEED_MUL * t.speedMul, v0, 1e-9), 'the speed after is the speed before');
  j.wallHit(9.0, { solid: 'C1' });
  assert.equal(j.tap(9.3), null, 'too late: today\'s 0.85');
  assert.equal(j.wallHit(12.0, { air: true }), null, 'no tap: today\'s');
  j.tap(14.9);
  const b = j.wallHit(15.0, { air: true, solid: 'C2' });
  assert.equal(b.type, 'wall-tap');
  assert.equal(b.air, true);
  assert.equal(b.vy, JIB.WALL_BONK_UP);
  assert.ok(j.view(15.1).wallTapT > 0.09);
  // tapped bonk, the tap before or after
  j.tap(20.0);
  assert.equal(j.bonk(20.1).tapped, true);
  assert.equal(j.bonk(30).tapped, false);
  assert.equal(j.tap(30.1).type, 'bonk-tap');
});

// ---- the line rules

test('manual freeze: the clock stops for at most 2.5 s, once between features', () => {
  const L = createLineGuard();
  let f = 0;
  for (let i = 0; i < 4 * 120; i++) if (L.frozen(DT, true)) f += DT;
  assert.ok(Math.abs(f - JIB.MANUAL_FREEZE) < DT * 1.5, `${f}`);
  L.pressEnded();
  assert.equal(L.frozen(DT, true), false, 'spent');
  L.feature();
  // a short press uses some, and the rest is gone until the next feature
  for (let i = 0; i < 60; i++) L.frozen(DT, true);
  L.pressEnded();
  assert.equal(L.frozen(DT, true), false);
});

test('ground refresh: the third ground entry since a feature does not reset the clock; the butter loophole is closed', () => {
  // the line clock as score.js runs it: LINE_OPEN s after the last hit, then LINE_FADE s, then it banks
  const run = (guarded) => {
    const L = createLineGuard();
    let since = 0, bankAt = null;
    for (let t = 0; t < 60 && bankAt === null; t += DT) {
      // a 0.3 s butter every 3.5 s, starting at 0.5 s (and a feature at 0, the line's first hit)
      const ph = (t - 0.5) % 3.5, pressing = t >= 0.5 && ph < 0.3;
      const ended = t >= 0.5 && ph >= 0.3 && ph < 0.3 + DT;
      const frozen = guarded && L.frozen(DT, pressing);
      if (ended) { if (guarded) L.pressEnded(); if (!guarded || L.groundEntry()) since = 0; }
      if (!frozen) since += DT;
      if (since >= SCORE.LINE_OPEN + SCORE.LINE_FADE) bankAt = t;
    }
    return bankAt;
  };
  assert.equal(run(false), null, 'today: the line never banks');
  const b = run(true);
  assert.ok(b !== null && b <= 12.5, `banks at ${b}`);
});

test('soak: 30 simulated minutes of random input; every press, spin and pivot ends inside its maximum, no NaN', () => {
  let seed = 7;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const log = [];
  const j = createJib((e) => log.push(e));
  const dirs = ['up', 'down', null];
  let mode = 'RIDE', pd = null, steer = 0, pivotT = 0, spinT = 0, worstPivot = 0, worstSpin = 0;
  for (let i = 0; i < 30 * 60 * 120; i++) {
    if (rnd() < 0.01) pd = dirs[Math.floor(rnd() * 3)];
    if (rnd() < 0.02) steer = rnd() * 2 - 1;
    const input = { steer, pressDir: pd, butter: rnd() < 0.003 ? (rnd() < 0.5 ? 'left' : 'right') : null, switchUp: rnd() < 0.002, hold: rnd() < 0.3, pop: rnd() < 0.0005, release: rnd() < 0.001 ? 'down' : null };
    if (mode === 'GRIND') {
      const a = j.railStep(DT, input, { left: 1 + rnd() * 3 });
      if (j.rail && j.rail.pivot) worstPivot = Math.max(worstPivot, (pivotT += DT)); else pivotT = 0;
      if ((a && a.pop) || rnd() < 0.002) { const s = j.railEnd(); assert.ok(Number.isFinite(s.points)); mode = 'RIDE'; }
    } else {
      const o = j.groundStep(DT, input, { speed: 10 + rnd() * 20, surface: rnd() < 0.5 ? 'snow' : 'pad', flat: rnd() < 0.5 });
      assert.ok(Number.isFinite(o.turnMul) && Number.isFinite(o.drag));
      if (j.ground && j.ground.spin) worstSpin = Math.max(worstSpin, (spinT += DT)); else spinT = 0;
      if (rnd() < 0.001) { j.groundEnd('rail'); j.railStart({ steer, pressDir: pd, wall: rnd() < 0.2 }); mode = 'GRIND'; }
    }
    const v = j.view();
    for (const k of ['stanceYaw', 'spinYaw', 'target', 'progress', 'pressK', 'charge']) assert.ok(Number.isFinite(v[k]), k);
  }
  assert.ok(worstPivot <= JIB.SWITCH_UP_TIME + DT, `pivot ${worstPivot}`);
  // a butter spin turns at most BUTTER_MAX_HALVES_FLAT halves at BUTTER_RATE
  assert.ok(worstSpin <= (JIB.BUTTER_MAX_HALVES_FLAT * Math.PI) / JIB.BUTTER_RATE + DT, `spin ${worstSpin}`);
  assert.ok(log.some((e) => e.type === 'press') && log.some((e) => e.type === 'switch-up'));
  for (const e of log) if (e.type === 'press') assert.ok(Number.isFinite(e.points) && e.halves <= JIB.BUTTER_MAX_HALVES_FLAT);
});
