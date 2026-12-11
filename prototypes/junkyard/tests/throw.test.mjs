// Throw and Hold, the director (PLAN-popular-tricks section 5.1): the right thumb throws (a 360 or 180, +180 for each
// wind, a cork or rodeo from a cross flick), the left thumb holds (stickGrab, held until it lifts), at both paces
// (CONTROLS.PACE 'game' is TRICK's own pace, 'sandbox' about 720 deg/s spins and 560 deg/s flips). The director is
// driven directly, as tests/oneAxis.test.mjs does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTricks, stickGrab } from '../src/sim/tricks.js';
import { createTrickPose } from '../src/render/trickPose.js';
import { CONTROLS, TRICK, SIM, trickTime as simTime } from '../src/config.js'; // (speed pass: the air's trick clock)
// (Shredders rebuild) these rows name flips nose over tail; the somersault pick (TRICK.FLIP_ROLL) has its own rows in tests/corkFlips.test.mjs
TRICK.FLIP_ROLL = false;
CONTROLS.AUTO_GRAB = false; // these rows test the manual grabs (a tap is INDY); the auto grab has its own file, tests/autoGrab.test.mjs

const DT = 1 / 120, DEG = Math.PI / 180;

/** Run `fn` with CONTROLS.PACE set to `pace`, restored after. */
const atPace = (pace, fn) => { const was = CONTROLS.PACE; CONTROLS.PACE = pace; try { return fn(); } finally { CONTROLS.PACE = was; } };

// The world clock (feel pass G1, SIM.WORLD_RATE): the trick pace is set in real seconds (feel pass G2), so every air,
// script time and rate in this file is in REAL seconds, the air the player lives through; run() and peak() convert to
// the sim's own (simTime) and report rates in real degrees a second. The tests were written when the two were one.

/**
 * One air of T real s on a throwing rider. `script` entries at air time `at`: { dir } a flick, { wind: 'yaw' | 'pitch' },
 * { grab: stick } a grabLatch({ stick }), { release: true }, { after: 'trick-done', dir } a flick when the first trick is done.
 */
function run(Treal, script, { sw = false, throwOn = true } = {}) {
  const T = simTime(Treal);
  script = script.map((s) => (s.at != null ? { ...s, at: simTime(s.at) } : s));
  const r = { time: 0, airTime: 0, switch: sw };
  const ev = [];
  const tr = createTricks(r, (e) => ev.push({ t: r.airTime, ...e }));
  const tp = createTrickPose();
  tr.takeoff(null); tr.setAir(T);
  tr.state.throw = throwOn;
  const todo = script.map((s) => ({ ...s }));
  let py = 0, pp = 0, both = 0, lag = 0, lagAt = 0, doneSeen = false;
  while (r.airTime < T - 1e-9) {
    const left = T - r.airTime;
    for (const s of todo) {
      if (s.fired) continue;
      if (s.after ? ev.some((e) => e.type === s.after) : r.airTime >= s.at - 1e-9) {
        s.fired = true;
        if (s.dir) tr.flick(s.dir, left, {});
        else if (s.wind) tr.wind(s.wind, left);
        else if (s.grab) tr.grabLatch({ stick: s.grab });
        else if (s.release) tr.release();
      }
    }
    tr.step(DT, { hold: false, left });
    r.time += DT; r.airTime += DT;
    const st = tr.state;
    if (Math.abs(st.yaw - py) > 1e-9 && Math.abs(st.pitch - pp) > 1e-9) both++;
    py = st.yaw; pp = st.pitch;
    tp.update(DT, { ...tr.view(), hold: false, airLeft: T - r.airTime, mode: 'AIR', switch: false });
    const d = Math.abs(tp.state.Y.phi - st.yaw) + Math.abs(tp.state.P.phi - st.pitch);
    if (d > lag) { lag = d; lagAt = r.airTime; }
  }
  const land = tr.land();
  return { ev, land, both, lag, lagAt, tr, names: land.tricks.map((t) => t.name), base: land.tricks.map((t) => t.base), doneSeen };
}
const of = (ev, type) => ev.filter((e) => e.type === type);
const refused = (ev, why) => ev.filter((e) => e.type === 'trick-refused' && e.why === why).length;
const spins = (res) => res.land.tricks.filter((t) => t.family !== 'grab');

// ---- the plan's table, at the game pace (TRICK's own: a 540 is the most a wound spin reaches on a 2.0 s air) ----
test('throw, game pace: a flick is a 360 (or a 180 when a 360 does not fit)', () => atPace('game', () => {
  const a = run(2.0, [{ dir: 'right', at: 0.1 }]);
  assert.deepEqual(a.names, ['BS 360']);
  assert.equal(a.base[0], 300);
  assert.deepEqual(run(0.9, [{ dir: 'right', at: 0.1 }]).names, ['BS 180']);
  assert.deepEqual(run(2.0, [{ dir: 'left', at: 0.1 }]).names, ['FS 360']);
  assert.deepEqual(run(2.0, [{ dir: 'left', at: 0.1 }], { sw: true }).names, ['CAB 360']);
  // a long air is still a 360 for the first flick (BASE_HALVES), never the 720 the fill would have sized
  assert.deepEqual(run(4.0, [{ dir: 'right', at: 0.1 }]).names, ['BS 360']);
}));

test('throw, game pace: winding adds 180 a half circle; past what fits is refused with the tick, never a bail', () => atPace('game', () => {
  const w = run(2.0, [{ dir: 'right', at: 0.1 }, { wind: 'yaw', at: 0.3 }]);
  assert.deepEqual(w.names, ['BS 540']);
  assert.equal(w.base[0], 450);
  const w2 = run(2.0, [{ dir: 'right', at: 0.1 }, { wind: 'yaw', at: 0.3 }, { wind: 'yaw', at: 0.35 }]);
  assert.deepEqual(w2.names, ['BS 540'], 'a 540 is the most a wound spin reaches on a 2.0 s air');
  assert.equal(refused(w2.ev, 'bigger'), 1);
  assert.ok(Math.abs(w2.land.e) < 1e-6, `finished: landing error ${w2.land.e}`);
  // the same flick again is the same as a wind
  assert.deepEqual(run(2.0, [{ dir: 'right', at: 0.1 }, { dir: 'right', at: 0.3 }]).names, ['BS 540']);
  // a refused wind many times over still refuses once for that trick
  const spam = run(2.0, [{ dir: 'right', at: 0.1 }, ...[0.3, 0.35, 0.4, 0.45, 0.5].map((at) => ({ wind: 'yaw', at }))]);
  assert.equal(refused(spam.ev, 'bigger'), 1);
}));

test('throw, game pace: a 1080 needs about 2.9 s of air; 4.0 s winds to BS 1080 (900), the tier caps it there', () => atPace('game', () => {
  const r = run(4.0, [{ dir: 'right', at: 0.1 }, ...[0.3, 0.4, 0.5, 0.6].map((at) => ({ wind: 'yaw', at }))]);
  assert.deepEqual(r.names, ['BS 1080']);
  assert.equal(r.base[0], 900);
  assert.ok(Math.abs(r.land.e) < 1e-6);
}));

test('throw: a cross flick while a spin turns is a cork (up) or rodeo (down); a diagonal never checks it', () => {
  for (const pace of ['game', 'sandbox']) atPace(pace, () => {
    const cork = run(2.0, [{ dir: 'right', at: 0.1 }, { dir: 'up', at: 0.3 }]);
    assert.deepEqual(cork.names, ['BS CORK 360'], pace);
    assert.equal(cork.base[0], 600);
    const rod = run(2.0, [{ dir: 'left', at: 0.1 }, { dir: 'down', at: 0.3 }]);
    assert.deepEqual(rod.names, ['RODEO 360'], pace);
    assert.equal(rod.base[0], 600);
    const diag = run(2.0, [{ dir: 'right', at: 0.1 }, { dir: 'up-left', at: 0.3 }]);
    assert.deepEqual(diag.names, ['BS CORK 360'], `${pace}: the sideways part of the diagonal is ignored`);
    assert.equal(of(diag.ev, 'trick-check').length, 0);
    // the tilt starts from the conversion, not from the flick
    const t = run(2.0, [{ dir: 'right', at: 0.1 }, { dir: 'up', at: 0.3 }]);
    assert.equal(t.tr.state.tilt, 0, 'level at the end');
  });
});

test('throw: the other way against a spin checks it (a 180)', () => {
  for (const pace of ['game', 'sandbox']) atPace(pace, () => {
    const c = run(2.0, [{ dir: 'right', at: 0.1 }, { dir: 'left', at: 0.3 }]);
    assert.deepEqual(c.names, ['BS 180'], pace);
    assert.equal(c.base[0], 150);
    assert.equal(of(c.ev, 'trick-check').length, 1);
  });
});

test('throw: flips: up is a backflip, up again or a wind is a double, a sideways flick waits or is refused', () => atPace('game', () => {
  const b = run(2.0, [{ dir: 'up', at: 0.1 }]);
  assert.deepEqual(b.names, ['BACKFLIP']);
  assert.equal(b.base[0], 500);
  const d = run(3.2, [{ dir: 'up', at: 0.1 }, { dir: 'up', at: 0.3 }]);
  assert.deepEqual(d.names, ['DOUBLE BACKFLIP']);
  assert.equal(d.base[0], 1000);
  assert.deepEqual(run(3.2, [{ dir: 'up', at: 0.1 }, { wind: 'pitch', at: 0.3 }]).names, ['DOUBLE BACKFLIP']);
  const no = run(2.0, [{ dir: 'up', at: 0.1 }, { dir: 'left', at: 0.3 }]);
  assert.deepEqual(no.names, ['BACKFLIP']);
  assert.equal(refused(no.ev, 'axis'), 1);
  const yes = run(3.2, [{ dir: 'up', at: 0.1 }, { dir: 'left', at: 0.3 }]);
  assert.equal(yes.names.length, 2);
  assert.equal(yes.names[0], 'BACKFLIP');
  assert.match(yes.names[1], /^FS (180|360)$/);
  const start = of(yes.ev, 'trick-start').filter((e) => e.kind === 'spin')[0], done = of(yes.ev, 'trick-done')[0];
  assert.ok(start.t - done.t >= TRICK.AXIS_GAP - 1e-6 && start.t - done.t < TRICK.AXIS_GAP + 0.03, `the spin starts ${(start.t - done.t).toFixed(3)} s after the flip ends`);
  // the opposite flip against a flip checks it
  const ck = run(2.0, [{ dir: 'up', at: 0.1 }, { dir: 'down', at: 0.3 }]);
  assert.equal(of(ck.ev, 'trick-check').length, 1);
}));

test('throw, chain: a flick after a trick ends starts the next (the chain steps up)', () => atPace('game', () => {
  const c = run(3.2, [{ dir: 'right', at: 0.1 }, { after: 'trick-done', dir: 'up' }]);
  assert.deepEqual(c.names, ['BS 360', 'BACKFLIP']);
  const starts = of(c.ev, 'trick-start');
  assert.equal(starts.length, 2);
  assert.equal(starts[1].mult, 1.5);
}));

test('throw: yaw and pitch never turn in the same step, at either pace', () => {
  for (const pace of ['game', 'sandbox']) atPace(pace, () => {
    for (const script of [
      [{ dir: 'right', at: 0.1 }, { dir: 'up', at: 0.3 }],
      [{ dir: 'up', at: 0.1 }, { dir: 'left', at: 0.3 }],
      [{ dir: 'right', at: 0.1 }, { after: 'trick-done', dir: 'up' }],
      [{ dir: 'up-right', at: 0.1 }, { wind: 'yaw', at: 0.4 }, { dir: 'up', at: 0.6 }],
    ]) assert.equal(run(3.2, script).both, 0, `${pace} ${JSON.stringify(script)}`);
  });
});

// ---- the sandbox pace: spins about 720 deg/s and flips about 560 deg/s, what fits scales with it ----
test('throw, sandbox pace: a wound spin fits more: BS 720 or more on a 2.0 s air, a 1080 on 2.0 s', () => atPace('sandbox', () => {
  const base = run(2.0, [{ dir: 'right', at: 0.1 }]);
  assert.deepEqual(base.names, ['BS 360']);
  const w = run(2.0, [{ dir: 'right', at: 0.1 }, ...[0.3, 0.4, 0.5, 0.6].map((at) => ({ wind: 'yaw', at }))]);
  const deg = Number(w.names[0].match(/(\d+)$/)[1]);
  assert.ok(deg >= 720, `a wound spin on 2.0 s reaches ${w.names[0]} (game pace stops at 540)`);
  assert.ok(Math.abs(w.land.e) < 1e-6, `finished: landing error ${w.land.e}`);
  // winding past what fits is still the tick, once, never a bail
  const over = run(2.0, [{ dir: 'right', at: 0.1 }, ...[0.3, 0.32, 0.34, 0.36, 0.38, 0.4, 0.42, 0.44, 0.46, 0.48, 0.5].map((at) => ({ wind: 'yaw', at }))]);
  assert.ok(Number(over.names[0].match(/(\d+)$/)[1]) <= 1080, over.names[0]);
  assert.equal(refused(over.ev, 'bigger'), 1);
  assert.ok(Math.abs(over.land.e) < 1e-6, `finished: landing error ${over.land.e}`);
  // and the base choice scales: a 360 fits a 1.1 s air that would give a 180 at the game pace
  const short = run(1.3, [{ dir: 'right', at: 0.1 }]);
  atPace('game', () => assert.deepEqual(run(1.3, [{ dir: 'right', at: 0.1 }]).names, ['BS 180']));
  assert.deepEqual(short.names, ['BS 360']);
}));

test('throw, sandbox pace: the spin turns at the sandbox rate (about 720 deg/s wound) and flips faster', () => {
  const peak = (pace, script0, Treal, key) => atPace(pace, () => {
    const T = simTime(Treal), script = script0.map((s) => ({ ...s, at: simTime(s.at) }));
    const r = { time: 0, airTime: 0, switch: false };
    const tr = createTricks(r, () => {});
    tr.takeoff(null); tr.setAir(T); tr.state.throw = true;
    let mx = 0, last = tr.state[key];
    const todo = script.map((s) => ({ ...s }));
    while (r.airTime < T - 1e-9) {
      for (const s of todo) if (!s.fired && r.airTime >= s.at - 1e-9) { s.fired = true; if (s.dir) tr.flick(s.dir, T - r.airTime, {}); else tr.wind(s.wind, T - r.airTime); }
      tr.step(DT, { left: T - r.airTime });
      r.time += DT; r.airTime += DT;
      mx = Math.max(mx, (Math.abs(tr.state[key] - last) / DT / DEG) * simTime(1)); last = tr.state[key]; // real deg/s
    }
    return mx;
  });
  const sg = peak('game', [{ dir: 'right', at: 0.1 }, { wind: 'yaw', at: 0.3 }], 2.0, 'yaw');
  const ss = peak('sandbox', [{ dir: 'right', at: 0.1 }, { wind: 'yaw', at: 0.3 }, { wind: 'yaw', at: 0.4 }, { wind: 'yaw', at: 0.5 }], 2.0, 'yaw');
  assert.ok(ss > 1.4 * sg && ss <= 1000 * 1.02, `spin peak ${sg.toFixed(0)} (game) vs ${ss.toFixed(0)} (sandbox) deg/s`);
  const fg = peak('game', [{ dir: 'up', at: 0.1 }], 2.0, 'pitch');
  const fs = peak('sandbox', [{ dir: 'up', at: 0.1 }], 2.0, 'pitch');
  assert.ok(fs > fg * 1.5 && Math.abs(fs - 560) < 25, `flip peak ${fg.toFixed(0)} (game) vs ${fs.toFixed(0)} (sandbox) deg/s`);
});

test('throw, sandbox pace: the shown turn keeps up with the sim (the trickPose filter), and finishes with it', () => atPace('sandbox', () => {
  const r = run(2.0, [{ dir: 'right', at: 0.1 }, ...[0.3, 0.4, 0.5, 0.6].map((at) => ({ wind: 'yaw', at }))]);
  // the shown angle never trails the sim by more than the filter's own lag at the fastest pace (about 60 degrees)
  assert.ok(r.lag / DEG < 75, `the shown turn trails by up to ${(r.lag / DEG).toFixed(0)} deg at ${r.lagAt.toFixed(2)} s`);
  const f = run(2.0, [{ dir: 'up', at: 0.1 }]);
  // (trickPose SHRED_PACE: Shredders' turn rate is momentum / the pose's inertia, so the flip starts slow in the open
  // take-off pose (8.17) and speeds up in the tuck (5.10): the shown flip runs behind the even sim pace early, by design)
  assert.ok(f.lag / DEG < 80, `a flip: the shown turn trails by up to ${(f.lag / DEG).toFixed(0)} deg`);
}));

// ---- classic is untouched ----
test('throw off: the first flicks are today\'s fill director (a long air gives more than a 360)', () => {
  const r = run(3.2, [{ dir: 'right', at: 0.1 }], { throwOn: false });
  assert.match(r.names[0], /^BS (540|720|900|1080)$/);
  // and a wind is nothing
  const w = run(2.0, [{ dir: 'right', at: 0.1 }, { wind: 'yaw', at: 0.3 }], { throwOn: false });
  assert.equal(w.names[0], run(2.0, [{ dir: 'right', at: 0.1 }], { throwOn: false }).names[0]);
});

// ---- the grabs ----
test('stickGrab: the six inputs, riding regular and switch', () => {
  assert.deepEqual(['tap', 'press', 'up', 'down', 'right', 'left'].map((s) => stickGrab(s, true)), ['indy', 'stalefish', 'nose', 'tail', 'mute', 'melon']);
  assert.deepEqual(['tap', 'press', 'up', 'down', 'right', 'left'].map((s) => stickGrab(s, false)), ['indy', 'stalefish', 'nose', 'tail', 'melon', 'mute']);
});

test('stickGrab: the four diagonals (move list check): JAPAN, METHOD, CRAIL, SEATBELT, mirrored riding switch; every grab the game names is reachable', () => {
  const D = ['up-right', 'up-left', 'down-right', 'down-left'];
  assert.deepEqual(D.map((s) => stickGrab(s, true)), ['japan', 'method', 'crail', 'seatbelt']);
  assert.deepEqual(D.map((s) => stickGrab(s, false)), ['method', 'japan', 'seatbelt', 'crail']);
  const all = new Set(['tap', 'press', 'up', 'down', 'left', 'right', ...D].map((s) => stickGrab(s, true)));
  for (const g of ['indy', 'stalefish', 'nose', 'tail', 'mute', 'melon', 'japan', 'method', 'crail', 'seatbelt']) assert.ok(all.has(g), g);
});

test('throw grabs: a swiped grab held 0.6 s then released lands JAPAN or METHOD; a tap held to the landing TWEAKED INDY; under 0.5 s MUTE', () => {
  const grabName = (script, T = 2.0, o) => { const r = run(T, script, o); const g = r.land.tricks.find((t) => t.family === 'grab'); return g && g.name; };
  assert.equal(grabName([{ grab: 'right', at: 0.4 }, { release: true, at: 1.0 }]), 'JAPAN');
  assert.equal(grabName([{ grab: 'left', at: 0.4 }, { release: true, at: 1.0 }]), 'METHOD');
  assert.equal(grabName([{ grab: 'tap', at: 0.4 }]), 'TWEAKED INDY');
  assert.equal(grabName([{ grab: 'right', at: 0.4 }, { release: true, at: 0.75 }]), 'MUTE');
  assert.equal(grabName([{ grab: 'up', at: 0.4 }, { release: true, at: 1.2 }]), 'TWEAKED NOSE GRAB');
  assert.equal(grabName([{ grab: 'down', at: 0.4 }, { release: true, at: 1.2 }]), 'TWEAKED TAIL GRAB');
  assert.equal(grabName([{ grab: 'press', at: 0.4 }, { release: true, at: 1.2 }]), 'TWEAKED STALEFISH');
  // riding switch the toe edge is on the left: a swipe right is the heel side
  assert.equal(grabName([{ grab: 'right', at: 0.4 }, { release: true, at: 1.2 }], 2.0, { sw: true }), 'METHOD');
});

test('throw grabs: two grabs an air (slice 2): a second pick changes the grab, a third is refused with the tick', () => {
  const r = run(2.4, [{ grab: 'tap', at: 0.4 }, { grab: 'up', at: 0.9 }, { grab: 'down', at: 1.4 }]);
  assert.deepEqual(r.land.tricks.filter((t) => t.family === 'grab').map((t) => t.name), ['INDY', 'TWEAKED NOSE GRAB']);
  assert.equal(refused(r.ev, 'grab'), 1);
  const latch = of(r.ev, 'grab-latch');
  assert.deepEqual(latch.map((e) => e.stick), ['tap', 'up']);
});
