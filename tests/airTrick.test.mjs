// Air tricks (the one air system): plans/air-tricks/PLAN.md section 13.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ApexGame } from '../src/sim/game.js';
import { TICK, VEHICLES } from '../src/sim/constants.js';
import {
  AIR_V2,
  createAirTrick,
  gradeLanding,
  landingSpeedKeep,
  predictAirRemaining,
  startAirTrick,
  stepAirTrick,
  unitsDone,
} from '../src/sim/airTrick.js';

function quietGame(vehicle = 'board') {
  const g = new ApexGame({ seed: 4242, vehicle, massDrop: false, packSize: 5 });
  // The airtime numbers below are for a uniform slope; the course's own grade changes (knuckles, step-downs)
  // would stretch or cut the air under world-space air, so these airs fly over an even grade
  const grade = g.terrain.baseYSlope(0);
  g.terrain.deckY = (s) => grade * s;
  g.terrain.baseYSlope = () => grade;
  return g;
}

/** Launch the player and fly one air with an input function of airT; returns the events and angle trace. */
function flyAir(g, vy, source, inputAt) {
  g.course.features.length = 0; // no rails, kickers or obstacles in the way
  g.course.update = () => {};
  g.h = 0;
  g._launchAir(vy, false, source);
  const trace = [];
  const events = [];
  let guard = 0;
  while (g.mode === 'air' && guard++ < 600) {
    const t = g.airT;
    g.step(TICK, inputAt(t, g));
    events.push(...g.consumeEvents());
    trace.push({ t, angle: g.airTrick.angle, phase: g.airTrick.phase, h: g.h });
  }
  return { trace, events, grade: g.lastLandingGrade };
}

/** Swipe after a short reaction delay, hold until `releaseT`, then let go. */
function swipe(dir, from, releaseT) {
  return (t) => {
    if (t < from || t > releaseT) return {};
    return dir === 'right' ? { steer: 1 } : dir === 'left' ? { steer: -1 } : dir === 'up' ? { pitch: 1 } : { pitch: -1 };
  };
}

test('A1 monotonic: the committed angle never goes backwards, whatever the thumb does', () => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 300; i++) {
    const st = createAirTrick();
    startAirTrick(st, { vehicle: ['board', 'ski', 'bike'][i % 3], h: 0, vy: 20 + rnd() * 6, floated: rnd() > 0.5 });
    let h = 0;
    let vy = 20;
    let prev = 0;
    let airT = 0;
    for (let k = 0; k < 200 && h >= 0; k++) {
      const inp = { steer: rnd() * 2 - 1, pitch: rnd() * 2 - 1 };
      stepAirTrick(st, inp, { dt: TICK, tick: k, airT, h, vy, vehRates: { spinRate: 510, flipRate: 460 } });
      assert.ok(st.angle >= prev - 1e-9, `angle went back: ${prev} -> ${st.angle}`);
      prev = st.angle;
      vy -= 31 * TICK;
      h += vy * TICK;
      airT += TICK;
    }
  }
});

test('A2 window: no rotation starts after the commit window, and a held carve at takeoff does not leak', () => {
  const g = quietGame();
  // Thumb already held right at takeoff and never released: needs a pass through neutral first
  const r1 = flyAir(g, 21.8, 'MEGA KICKER', () => ({ steer: 1 }));
  assert.equal(Math.max(...r1.trace.map((x) => x.angle)), 0, 'held carve leaked into a spin');

  const g2 = quietGame();
  const r2 = flyAir(g2, 21.8, 'MEGA KICKER', swipe('right', 0.7, 2));
  assert.equal(Math.max(...r2.trace.map((x) => x.angle)), 0, 'late swipe started a rotation');
});

test('A3 release finishes the current unit forwards and the landing is clean or perfect', () => {
  const g = quietGame();
  const r = flyAir(g, 21.8, 'MEGA KICKER', swipe('right', 0.15, 0.55));
  const last = r.trace[r.trace.length - 1];
  assert.equal(last.angle % 180, 0, `ended between units at ${last.angle}`);
  assert.ok(last.angle >= 180);
  assert.ok(['perfect', 'clean'].includes(r.grade), `grade ${r.grade}`);
  assert.ok(r.events.some((e) => e.type === 'trickLanded' && /SPIN/.test(e.title)));
});

test('A4 cap: holding forever never commits more than the air allows, and still lands', () => {
  for (const vehicle of ['board', 'ski', 'bike']) {
    for (const [vy, src] of [[11.6, 'OLLIE'], [21.8, 'MEGA KICKER'], [28.9, 'MEGA KICKER']]) {
      const g = quietGame(vehicle);
      const r = flyAir(g, vy, src, swipe('left', 0.1, 99));
      const landed = r.trace[r.trace.length - 1];
      if (landed.angle > 0) {
        assert.ok(['perfect', 'clean'].includes(r.grade), `${vehicle} ${vy}: grade ${r.grade} at ${landed.angle}`);
      }
    }
  }
});

test('A5 airtime: an ollie gives a 180 at most on the board; a floated kicker gives 720', () => {
  const g = quietGame('board');
  const r = flyAir(g, VEHICLES.board.ollieVy, 'OLLIE', swipe('right', 0.08, 99));
  assert.ok(Math.max(...r.trace.map((x) => x.angle)) <= 180);

  const g2 = quietGame('board');
  const r2 = flyAir(g2, 19.5 * VEHICLES.board.kickerMul, 'MEGA KICKER', swipe('right', 0.15, 99));
  assert.equal(Math.max(...r2.trace.map((x) => x.angle)), 720);
  assert.ok(r2.trace.length * TICK > 1.75, `floated kicker air only ${r2.trace.length * TICK}s`);
});

test('A6 no wiggle farming: alternating left/right only ever commits one direction', () => {
  const g = quietGame('ski');
  const r = flyAir(g, 21.8, 'MEGA KICKER', (t) => (t < 0.1 ? {} : { steer: Math.floor(t * 8) % 2 ? 1 : -1 }));
  const landed = r.events.find((e) => e.type === 'trickLanded');
  if (landed) assert.ok(!/1080|1260|1440|1620/.test(landed.title), landed.title);
  assert.equal(g.airTrick.axis === '' || g.airTrick.angle % 180 === 0, true);
});

test('A7 flips need air: no flip off an ollie; a backflip off a kicker lands', () => {
  const g = quietGame('board');
  const r = flyAir(g, VEHICLES.board.ollieVy, 'OLLIE', swipe('up', 0.08, 99));
  assert.equal(Math.max(...r.trace.map((x) => x.angle)), 0);

  const g2 = quietGame('board');
  const r2 = flyAir(g2, 21.8, 'MEGA KICKER', swipe('up', 0.15, 0.4));
  assert.equal(r2.trace[r2.trace.length - 1].angle, 360);
  assert.ok(r2.events.some((e) => e.type === 'trickLanded' && /BACKFLIP/.test(e.title)));
});

test('A8 cork: sliding the thumb down early in a spin makes one off-axis trick', () => {
  const g = quietGame('ski');
  const r = flyAir(g, 21.8, 'MEGA KICKER', (t) => (t < 0.12 ? {} : t < 0.2 ? { steer: 1 } : t < 0.9 ? { steer: 1, pitch: -0.8 } : {}));
  assert.ok(r.events.some((e) => e.type === 'trickUpgrade' && e.offAxis === 'cork'));
  assert.ok(r.events.some((e) => e.type === 'trickLanded' && /CORK/.test(e.title)), 'no CORK in the trick name');
});

test('A9 grades: boundaries', () => {
  const st = createAirTrick();
  startAirTrick(st, { vehicle: 'board', h: 0, vy: 21.8, floated: true });
  Object.assign(st, { phase: 'spotted', axis: 'spin', dir: 1, unit: 180, angle: 540, spotT: 0.2, unitsTarget: 3 });
  assert.equal(gradeLanding(st, { grabbing: false }).grade, 'perfect');
  assert.equal(gradeLanding(st, { grabbing: true }).grade, 'clean');
  Object.assign(st, { phase: 'finishing', angle: 520 });
  assert.equal(gradeLanding(st, { grabbing: false }).grade, 'clean');
  Object.assign(st, { angle: 480 });
  assert.equal(gradeLanding(st, { grabbing: false }).grade, 'sketchy');
  // however far off, a landing is never worse than sketchy: there is no bail
  Object.assign(st, { axis: 'flip', unit: 360, angle: 260 });
  assert.equal(gradeLanding(st, { grabbing: false }).grade, 'sketchy');
  Object.assign(st, { angle: 180 });
  assert.equal(gradeLanding(st, { grabbing: false }).grade, 'sketchy');
});

test('A10 apex float: about +0.5 s of air for about +1 m of height on kickers; ollies unchanged', () => {
  const plain = predictAirRemaining(0, 21.8, 0, false);
  const floated = predictAirRemaining(0, 21.8, 0, true);
  assert.ok(floated - plain > 0.4 && floated - plain < 0.6, `${plain} -> ${floated}`);
  const g = quietGame('board');
  const r = flyAir(g, 11.6, 'OLLIE', () => ({}));
  assert.ok(Math.abs(r.trace.length * TICK - 0.72) < 0.03);
});

test('A11 determinism: same inputs give the same angles; air=1 still rotates freely', () => {
  const a = flyAir(quietGame('board'), 21.8, 'MEGA KICKER', swipe('left', 0.15, 0.7)).trace.map((x) => x.angle.toFixed(6));
  const b = flyAir(quietGame('board'), 21.8, 'MEGA KICKER', swipe('left', 0.15, 0.7)).trace.map((x) => x.angle.toFixed(6));
  assert.deepEqual(a, b);
  const g1 = quietGame('board', 1);
  flyAir(g1, 21.8, 'MEGA KICKER', () => ({ steer: 1 }));
  assert.equal(g1.airTrick.phase, 'none', 'v1 must not touch the v2 state');
});

test('A12 units are counted as whole units only', () => {
  const st = createAirTrick();
  st.unit = 180;
  st.angle = 359.99;
  assert.equal(unitsDone(st), 1);
  st.angle = 360;
  assert.equal(unitsDone(st), 2);
});

test('A13 a flick just before the lip (prewind) commits at once, even with the thumb still held', () => {
  const g = quietGame('board');
  let first = true;
  const r = flyAir(g, 21.8, 'MEGA KICKER', (t) => {
    if (t > 0.6) return {};
    const inp = { steer: 1, prewind: first };
    first = false;
    return inp;
  });
  assert.ok(g.airLog[0].prewind, 'prewind not recorded');
  assert.ok(g.airLog[0].commitT >= 0 && g.airLog[0].commitT < 0.05, `commit at ${g.airLog[0].commitT}`);
  assert.ok(r.events.some((e) => e.type === 'trickLanded' && /SPIN|\d{3}/.test(e.title)));
});

test('A14 small airs are forgiving: a stray up or down push on a roller never rotates and lands clean', () => {
  for (const vehicle of ['board', 'ski', 'bike']) {
    for (const pitch of [1, -1, 0.5]) {
      const g = quietGame(vehicle);
      const r = flyAir(g, 13.8 * VEHICLES[vehicle].kickerMul * 1.18, 'BONUS ROLLER', (t) => (t > 0.1 && t < 0.5 ? { pitch } : {}));
      assert.equal(Math.max(...r.trace.map((x) => x.angle)), 0, `${vehicle} pitch ${pitch} rotated`);
      assert.ok(['perfect', 'clean'].includes(r.grade), `${vehicle} grade ${r.grade}`);
    }
  }
});

test('A15 a swipe still moving through the lip counts once the touch stick re-centred at takeoff', () => {
  const g = quietGame('board');
  let first = true;
  // the thumb never reads centre in the sim (0.3 on the first air tick, then more), but the controller re-centred it
  const r = flyAir(g, 21.8, 'MEGA KICKER', (t) => {
    const inp = { steer: Math.min(1, 0.3 + t * 4), recentred: first };
    first = false;
    return t < 0.6 ? inp : {};
  });
  assert.ok(g.airLog[0].commitT >= 0, `no commit: ${g.airLog[0].pushReject}`);
  assert.ok(r.events.some((e) => e.type === 'trickLanded'));
  const g2 = quietGame('board');
  flyAir(g2, 21.8, 'MEGA KICKER', (t) => (t < 0.6 ? { steer: Math.min(1, 0.3 + t * 4) } : {}));
  assert.equal(g2.airLog[0].pushReject, 'no-neutral', 'keys / a held stick still need a pass through centre');
});

test('A16 chasm: a clean trick off the chasm launch on a ground vehicle deploys the wingsuit, no wipeout', () => {
  let tested = 0;
  for (const vehicle of ['board', 'bike']) {
    const g = quietGame(vehicle);
    let cl = null;
    for (let k = 0; k < 400 && !cl; k++) {
      g.s += 30;
      for (let i = 0; i < 3; i++) g.step(TICK, {});
      if (g.mode !== 'ground') Object.assign(g, { mode: 'ground', h: 0, vy: 0 });
      cl = (g.course.chasmLaunchers || []).find((c) => !c.launched && c.s > g.s + 5);
    }
    if (!cl) continue; // this seed's course has no chasm in range
    if (g.vehicle !== vehicle) g.swapVehicle(vehicle);
    Object.assign(g, { s: cl.s - 10, mode: 'ground', h: 0, vy: 0 });
    const shields = g.shields;
    g.consumeEvents();
    const evs = [];
    let first = true;
    for (let i = 0; i < 300; i++) {
      const inAir = g.mode === 'air' && g.vehicle !== 'wing';
      const inp = inAir && g.airT > 0.1 && g.airT < 0.5 ? { steer: 1, recentred: first } : {};
      if (inAir && g.airT > 0.6) inp.grab = true; // a grab too: it must be paid once, not again at touchdown
      if (inp.steer) first = false;
      g.step(TICK, inp);
      evs.push(...g.consumeEvents());
      if (evs.some((e) => e.type === 'chasmDeploy')) break;
    }
    assert.ok(evs.some((e) => e.type === 'trickLanded'), `${vehicle}: trick not paid`);
    assert.ok(evs.some((e) => e.type === 'chasmDeploy'), `${vehicle}: no wingsuit deploy`);
    assert.ok(!evs.some((e) => e.type === 'wipeout'), `${vehicle}: wiped out`);
    assert.equal(g.vehicle, 'wing');
    assert.equal(g.shields, shields);
    // glide to solid ground: the wingsuit hands the rider's own gear back on touchdown
    const paid = evs.filter((e) => e.type === 'trickLanded').length;
    let paidLater = 0;
    for (let i = 0; i < 2400 && !(g.mode === 'ground' && g.vehicle !== 'wing'); i++) {
      g.step(TICK, { pitch: -0.6 });
      paidLater += g.consumeEvents().filter((e) => e.type === 'trickLanded').length;
    }
    assert.equal(paid, 1, `${vehicle}: chasm trick paid ${paid} times at deploy`);
    assert.equal(paidLater, 0, `${vehicle}: the chasm trick was paid again at wingsuit touchdown`);
    assert.equal(g.vehicle, vehicle, `${vehicle}: still in ${g.vehicle} after touchdown (mode ${g.mode})`);
    tested++;
  }
  assert.equal(tested, 2, 'no chasm found on the test course');
});

test('A17 releasing on the tick just past a unit boundary finishes forwards, never turns back', () => {
  for (const vehicle of ['board', 'ski']) {
    const st = createAirTrick();
    startAirTrick(st, { vehicle, h: 0, vy: 26, floated: true });
    let h = 0;
    let vy = 26;
    let airT = 0;
    let prev = 0;
    let crossed = false;
    let k = 0;
    for (; k < 400 && h >= 0; k++) {
      const steer = k >= 4 && !crossed ? 1 : 0;
      stepAirTrick(st, { steer, pitch: 0, recentred: k === 4 }, { dt: TICK, tick: k, airT, h, vy, vehRates: { spinRate: 510, flipRate: 460 } });
      if (st.angle > st.unit) crossed = true; // let go on the very next tick
      assert.ok(st.angle >= prev - 1e-9, `${vehicle}: angle went back ${prev} -> ${st.angle}`);
      prev = st.angle;
      vy -= 31 * TICK;
      h += vy * TICK;
      airT += TICK;
    }
    assert.ok(crossed, `${vehicle}: never got past one unit`);
    assert.ok(st.angle >= 2 * st.unit, `${vehicle}: finished at ${st.angle}, short of the unit it was in`);
    assert.equal(st.angle % st.unit, 0);
  }
});

test('A18 a handling v2 landing rides on from the landing line', () => {
  const g = new ApexGame({ seed: 4242, vehicle: 'board', massDrop: false, packSize: 5, handling: 2 });
  g.course.features.length = 0;
  g.course.update = () => {};
  g.heading = 0.5; // carving hard before takeoff
  g.edge = 0.8;
  g.h = 0;
  g._launchAir(14, false, 'ROLLER');
  let guard = 0;
  while (g.mode === 'air' && guard++ < 400) {
    g.vu = 0; // steered straight in the air
    g.step(TICK, {});
  }
  assert.equal(g.mode, 'ground');
  assert.ok(Math.abs(g.heading) < 0.05, `kept the pre-takeoff heading ${g.heading}`);
  assert.equal(g.edge, 0);
});

test('A19 a touch thumb still on the glass keeps the trick counting; lifting it or pushing back finishes it', () => {
  const fly = (inputAt) => {
    const st = createAirTrick();
    startAirTrick(st, { vehicle: 'board', h: 0, vy: 26, floated: true });
    let h = 0;
    let vy = 26;
    let airT = 0;
    for (let k = 0; k < 400 && h >= 0; k++) {
      stepAirTrick(st, { ...inputAt(airT), recentred: k === 4 }, { dt: TICK, tick: k, airT, h, vy, vehRates: { spinRate: 510, flipRate: 460 } });
      vy -= 31 * TICK;
      h += vy * TICK;
      airT += TICK;
    }
    return st;
  };
  const swipeThen = (after) => (t) => (t < 0.08 ? {} : t < 0.25 ? { steer: 1, stickHeld: true } : after);
  const held = fly(swipeThen({ steer: 0.05, stickHeld: true })); // thumb relaxed back to the anchor, still down
  // without the release carry (A20), letting go finishes the unit the rotation is in
  AIR_V2.releaseCarry = false;
  const lifted = fly(swipeThen({}));
  const pushedBack = fly(swipeThen({ steer: -0.6, stickHeld: true }));
  AIR_V2.releaseCarry = true;
  assert.ok(held.angle >= 3 * held.unit, `relaxed thumb stopped at ${held.angle}`);
  assert.equal(held.angle, held.capNow * held.unit);
  assert.equal(lifted.angle, lifted.unit, `lift finished at ${lifted.angle}`);
  assert.equal(pushedBack.angle, pushedBack.unit, `push back finished at ${pushedBack.angle}`);
});

test('A20 letting go early on a big air keeps the rotation turning to touchdown, no dead stop and hang', () => {
  for (const vehicle of ['board', 'ski', 'bike']) {
    for (const [vy, source] of [[21.8, 'MEGA KICKER'], [26, 'MEGA KICKER']]) {
      for (const release of [0.2, 0.4, 0.7]) {
        const g = quietGame(vehicle);
        const r = flyAir(g, vy, source, (t) => (t >= 0.1 && t < release ? { steer: 1, stickHeld: true, recentred: t < 0.12 } : {}));
        const air = r.trace[r.trace.length - 1].t;
        const spot = r.trace.find((x) => x.phase === 'spotted');
        assert.ok(spot, `${vehicle} ${vy} release ${release}: never finished`);
        const hang = air - spot.t;
        assert.ok(hang <= 0.6, `${vehicle} ${vy} release ${release}: stopped and hung ${hang.toFixed(2)}s`);
        assert.equal(r.grade, 'perfect', `${vehicle} ${vy} release ${release}: ${r.grade}`);
        for (let i = 1; i < r.trace.length; i++) assert.ok(r.trace[i].angle >= r.trace[i - 1].angle - 1e-9);
      }
    }
  }
  // small airs are unchanged: a quick swipe on a roller is still a 180
  const g = quietGame('board');
  const r = flyAir(g, 14, 'ROLLER', (t) => (t >= 0.1 && t < 0.2 ? { steer: 1, stickHeld: true, recentred: t < 0.12 } : {}));
  assert.equal(r.trace[r.trace.length - 1].angle, 180);
});

test('A21 touching down mid-spin finishes it forwards; just past a boundary settles back to it', () => {
  const mk = (angle, phase = 'finishing') => ({ ...createAirTrick(), axis: 'spin', vehicle: 'board', unit: 180, dir: 1, angle, phase, unitsTarget: 1 });
  const a = gradeLanding(mk(70), { grabbing: false });
  assert.equal(a.switchLanding, true, '70 deg into a 180 lands switch (finished forwards)');
  assert.equal(Math.round(a.err), 110);
  assert.equal(a.grade, 'sketchy');
  const b = gradeLanding(mk(165), { grabbing: false });
  assert.equal(b.switchLanding, true);
  assert.equal(b.grade, 'clean');
  const c = gradeLanding(mk(190, 'rotating'), { grabbing: false });
  assert.equal(c.switchLanding, true, 'just past 180: back to 180, not on to 360');
  assert.equal(Math.round(c.err), 10);
  const d = gradeLanding(mk(180, 'spotted'), { grabbing: false });
  assert.equal(d.err, 0);
});

test('A22 long airs (boss jumps): holding keeps counting past the old limits and the spin fills the air', () => {
  for (const [vehicle, axis] of [['board', 'spin'], ['bike', 'spin'], ['board', 'flip']]) {
    const st = createAirTrick();
    // a 5 s air: an apex 30 m up under light gravity
    const g = 9.5;
    let h = 0;
    let vy = 23.8;
    const predict = (hh, v) => (v + Math.sqrt(Math.max(0, v * v + 2 * g * hh))) / g;
    startAirTrick(st, { vehicle, h, vy, floated: false, predict });
    let airT = 0;
    let spotT = -1;
    for (let k = 0; k < 900 && h >= 0; k++) {
      const push = airT > 0.1 ? (axis === 'spin' ? { steer: 1 } : { pitch: 1 }) : {};
      stepAirTrick(st, { ...push, stickHeld: airT > 0.1, recentred: k === 7 }, { dt: TICK, tick: k, airT, h, vy, vehRates: VEHICLES[vehicle] });
      if (st.phase === 'spotted' && spotT < 0) spotT = airT;
      vy -= g * TICK;
      h += vy * TICK;
      airT += TICK;
    }
    const units = Math.round(st.angle / st.unit);
    assert.ok(axis === 'flip' ? units >= 3 : units * st.unit > (vehicle === 'bike' ? 720 : 1440), `${vehicle} ${axis}: only ${units} units`);
    assert.ok(airT - spotT <= 0.6, `${vehicle} ${axis}: hung ${(airT - spotT).toFixed(2)}s after the last unit`);
  }
});

test('A23 bike corks: diagonal down is a cork 360 / 720, diagonal up a flat 360, and they land', () => {
  const seen = {};
  for (const [pitch, want] of [[-0.8, 'cork'], [0.8, 'flat']]) {
    for (const [vy, release] of [[21.8, 0.3], [26, 3]]) {
      const g = quietGame('bike');
      const r = flyAir(g, vy, 'MEGA KICKER', (t) => (t >= 0.1 && t < release ? { steer: 1, pitch, stickHeld: true, recentred: t < 0.12 } : {}));
      assert.equal(g.airTrick.offAxis, want);
      assert.ok(['perfect', 'clean'].includes(r.grade), `bike ${want} vy ${vy}: ${r.grade}`);
      const landed = r.events.find((e) => e.type === 'trickLanded');
      assert.ok(landed, `bike ${want}: not paid`);
      seen[landed.title] = true;
    }
  }
  assert.ok(seen['CORK 360'] && seen['CORK 720'] && seen['FLAT 360'], `names: ${Object.keys(seen).join(', ')}`);
  // a plain bike 360 still lands as a 360 spin
  const g = quietGame('bike');
  const r = flyAir(g, 21.8, 'MEGA KICKER', (t) => (t >= 0.1 && t < 0.3 ? { steer: 1, stickHeld: true, recentred: t < 0.12 } : {}));
  assert.equal(g.airTrick.offAxis, '');
  assert.ok(r.events.some((e) => e.type === 'trickLanded' && /360/.test(e.title)));
});

test('A24 a spinning bike never holds a frame grab (whip/tailwhip/tabletop hide a wheel edge-on)', () => {
  const frame = new Set(['whip', 'tailwhip', 'tabletop']);
  // grab held from takeoff with a right push (would be TAILWHIP), then the spin commits
  for (const grabFrom of [0.0, 0.25]) {
    const g = quietGame('bike');
    const held = [];
    flyAir(g, 24, 'MEGA KICKER', (t, gg) => {
      if (gg.grabbing && (gg.airTrick.phase === 'rotating' || gg.airTrick.phase === 'finishing')) held.push(gg.grabObj.id);
      return t >= 0.1 && t < 0.6 ? { steer: 1, stickHeld: true, recentred: t < 0.12, grab: t >= grabFrom } : {};
    });
    assert.ok(held.length > 0, `grab ${grabFrom}: never grabbed while spinning`);
    assert.ok(!held.some((id) => frame.has(id)), `grab ${grabFrom}: held ${[...new Set(held)].join(', ')}`);
  }
  // a straight air still gets the tailwhip on a right push
  const g = quietGame('bike');
  let id = null;
  flyAir(g, 24, 'MEGA KICKER', (t, gg) => {
    if (gg.grabbing) id = gg.grabObj.id;
    return t >= 0.3 && t < 0.6 ? { grab: true, steer: 0.3 } : {};
  });
  assert.equal(id, 'tailwhip');
});

// ---- The two promises (trick director): every landing rides away, every push gets a trick that fits ----

test('A25 no landing ever wipes out: 600 airs of random thumbs, every vehicle and air size', () => {
  let seed = 99;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const grades = {};
  for (let i = 0; i < 600; i++) {
    const vehicle = ['board', 'ski', 'bike'][i % 3];
    const g = quietGame(vehicle);
    g.shields = 0; // a wipeout here would end the run
    const [vy, source] = [[VEHICLES[vehicle].ollieVy, 'OLLIE'], [16, 'BONUS ROLLER'], [21.8, 'MEGA KICKER'], [27, 'MEGA KICKER']][i % 4];
    let inp = {};
    let next = 0;
    const r = flyAir(g, vy, source, (t) => {
      if (t >= next) {
        next = t + 0.05 + rnd() * 0.35;
        inp = { steer: rnd() < 0.3 ? 0 : rnd() * 2 - 1, pitch: rnd() < 0.4 ? 0 : rnd() * 2 - 1, grab: rnd() < 0.2, stompPressed: rnd() < 0.05, stickHeld: rnd() < 0.5 };
      }
      return inp;
    });
    assert.equal(g.mode, 'ground', `air ${i} (${vehicle} ${source}) ended in ${g.mode}`);
    assert.ok(!r.events.some((e) => e.type === 'wipeout' || e.type === 'gameOver'), `air ${i} (${vehicle} ${source}) wiped out`);
    assert.ok(['perfect', 'clean', 'sketchy'].includes(r.grade), `air ${i} grade ${r.grade}`);
    grades[r.grade] = (grades[r.grade] || 0) + 1;
  }
  assert.ok(grades.clean > 0 && grades.perfect > 0, JSON.stringify(grades));
});

test('A26 a sloppy landing costs speed on a smooth curve: nothing when square, most when sideways, less on a long air', () => {
  assert.equal(landingSpeedKeep(0, 1), 1);
  let prev = 1;
  for (let err = 5; err <= 90; err += 5) {
    const k = landingSpeedKeep(err, 1);
    assert.ok(k < prev && k > 0.65, `err ${err}: keep ${k}`);
    prev = k;
  }
  assert.ok(Math.abs(landingSpeedKeep(90, 1) - (1 - AIR_V2.sloppyK)) < 1e-9);
  assert.equal(landingSpeedKeep(180, 1), landingSpeedKeep(90, 1), 'past sideways it costs no more');
  assert.ok(landingSpeedKeep(90, 4) > landingSpeedKeep(90, 1), 'a boss-length air forgives more');
  assert.ok(Math.abs(landingSpeedKeep(90, 4) - (1 - AIR_V2.sloppyK * 0.5)) < 1e-9);

  // in the sim: a flip cut off half way round rides away slower, with no shield lost
  for (const vehicle of ['board', 'ski', 'bike']) {
    const g = quietGame(vehicle);
    g.mode = 'air';
    g.h = 0.2;
    g.vy = -8;
    g.airT = 0.9;
    g.speed = 40;
    g.shields = 2;
    Object.assign(g.airTrick, { vehicle, phase: 'rotating', axis: 'flip', dir: 1, unit: 360, angle: 180, rate: 0, unitsTarget: 1 });
    const ev = [];
    for (let i = 0; i < 4; i++) {
      g.step(TICK, {});
      ev.push(...g.consumeEvents());
    }
    assert.equal(g.mode, 'ground', `${vehicle}: upside down at touchdown must still ride away`);
    assert.equal(g.shields, 2);
    assert.ok(ev.some((e) => e.type === 'landGrade' && e.grade === 'sketchy'));
    assert.ok(g.speed < 40 * 0.75 && g.speed > 40 * 0.6, `${vehicle}: speed ${g.speed.toFixed(1)} after the worst landing`);
  }
});

test('A27 no dead pushes: with 0.3 s of air left, a push in the window is always a trick or a grab', () => {
  for (const vehicle of ['board', 'ski', 'bike']) {
    for (const [vy, source] of [[VEHICLES[vehicle].ollieVy, 'OLLIE'], [13, 'BONUS ROLLER'], [16, 'BONUS ROLLER'], [21.8, 'MEGA KICKER']]) {
      for (const dir of ['left', 'right', 'up', 'down']) {
        for (const from of [0.05, 0.15, 0.25, 0.35]) {
          const g = quietGame(vehicle);
          let leftAtPush = -1;
          let windowOpen = false;
          const r = flyAir(g, vy, source, (t, gg) => {
            if (t >= from && leftAtPush < 0) {
              leftAtPush = gg.airTrick.remaining;
              windowOpen = gg.airTrick.phase === 'window' && t <= gg.airTrick.windowEnd;
            }
            return swipe(dir, from, from + 0.3)(t);
          });
          const tag = `${vehicle} ${source} vy ${vy} ${dir} at ${from} (${leftAtPush.toFixed(2)} s left)`;
          const trick = r.events.some((e) => e.type === 'trickCommit');
          const grab = r.events.some((e) => e.type === 'trickStyle');
          // the bike's pull-down close to the ground is its pump, not a trick
          const pump = vehicle === 'bike' && dir === 'down';
          if (windowOpen && leftAtPush >= AIR_V2.styleMinAir + 0.05 && !pump) {
            assert.ok(trick || grab, `${tag}: the push did nothing`);
            if (grab) assert.ok(r.events.some((e) => e.type === 'grabStart'), `${tag}: no grab shown`);
          }
          assert.ok(['perfect', 'clean'].includes(r.grade), `${tag}: landed ${r.grade}`);
        }
      }
    }
  }
});

test('A28 the fallback grab: a flip pushed off an ollie is a grab, held while the push is held, let go before landing', () => {
  const g = quietGame('board');
  let heldAtEnd = null;
  const r = flyAir(g, VEHICLES.board.ollieVy, 'OLLIE', (t, gg) => {
    heldAtEnd = gg.grabbing;
    return swipe('up', 0.08, 99)(t);
  });
  assert.equal(Math.max(...r.trace.map((x) => x.angle)), 0, 'no rotation');
  assert.ok(r.events.some((e) => e.type === 'trickStyle' && e.axis === 'flip'));
  assert.ok(r.trace.some((x) => x.phase === 'style'));
  assert.equal(heldAtEnd, false, 'the grab is let go before touchdown');
  assert.equal(r.grade, 'clean');
  assert.ok(r.events.some((e) => e.type === 'trickLanded'), 'the grab pays');
});

test('A29 a little too little air: the first 180 turns faster instead of being refused, and still lands clean', () => {
  // find an air where one 180 does not fit at the usual pace but does at the faster one
  let found = 0;
  for (let vy = 6; vy <= 14; vy += 0.25) {
    for (const from of [0.05, 0.1, 0.15, 0.2, 0.25]) {
      const g = quietGame('ski');
      const r = flyAir(g, vy, 'BONUS ROLLER', swipe('right', from, from + 0.05));
      if (!g.airLog[0].rescued) continue;
      found++;
      assert.equal(r.trace[r.trace.length - 1].angle, 180, `vy ${vy} from ${from}: angle ${r.trace[r.trace.length - 1].angle}`);
      assert.ok(['perfect', 'clean'].includes(r.grade), `vy ${vy} from ${from}: ${r.grade}`);
      const maxStep = Math.max(...r.trace.map((x, i) => (i ? x.angle - r.trace[i - 1].angle : 0)));
      assert.ok(maxStep <= VEHICLES.ski.spinRate * AIR_V2.rescueMax * TICK + 1e-6, `turned faster than the rescue rate: ${maxStep / TICK} deg/s`);
    }
  }
  assert.ok(found >= 3, `only ${found} airs needed the faster fit`);
});

test('A30 boss jumps use their real airtime: the prediction at the lip matches the flight', () => {
  const g = new ApexGame({ seed: 1337, vehicle: 'board', massDrop: false, packSize: 5, boss: true });
  let checked = 0;
  let predicted = 0;
  let launchT = 0;
  for (let i = 0; i < 60 * 240 && checked < 2; i++) {
    g.shields = 3;
    const was = g.mode;
    g.step(TICK, {});
    for (const e of g.consumeEvents()) {
      if (e.type === 'bossLaunch') {
        predicted = g.airTrick.predictedAir;
        launchT = g.time;
      }
      if (e.type === 'bossLanding' && predicted > 0) {
        const flown = g.time - launchT;
        assert.ok(Math.abs(flown - predicted) < 0.25, `boss ${e.name}: predicted ${predicted.toFixed(2)} s, flew ${flown.toFixed(2)} s`);
        assert.ok(predicted > 2.5, `boss ${e.name}: predicted only ${predicted.toFixed(2)} s`);
        predicted = 0;
        checked++;
      }
    }
    if (was !== g.mode && g.mode === 'wipeout') predicted = 0;
  }
  assert.ok(checked >= 1, 'no boss jump flown');
});

test('A30 a drag up through a kicker lip (prewind pitch) is a backflip when one fits, a plain pop when it does not', () => {
  const big = quietGame('board');
  let first = true;
  flyAir(big, 21.8, 'MEGA KICKER', (t) => {
    if (t > 0.6) return {};
    const inp = { pitch: 0.6, prewind: first };
    first = false;
    return inp;
  });
  assert.equal(big.airLog[0].axis, 'flip');
  assert.ok(big.airLog[0].prewind && big.airLog[0].commitT < 0.05, `commit at ${big.airLog[0].commitT}`);
  // a small hop: no flip fits, and the up drag is not turned into a grab either
  const small = quietGame('board');
  first = true;
  const r = flyAir(small, 7, 'BONUS ROLLER', (t) => {
    const inp = { pitch: 0.6, prewind: first };
    first = false;
    return inp;
  });
  assert.ok(!r.trace.some((x) => x.phase === 'style' || x.phase === 'rotating'), 'small air rotated or grabbed');
  assert.ok(!r.events.some((e) => e.type === 'style'));
});
