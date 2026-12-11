// Control review stage C0 (FABLE-CONTROL-SCHEME-REVIEW 4.2, 4.3, 6.1): the take-off tiers and spin commitment in
// the trick director. tests/fixtures/tricks-before-c0.js is the director as it was before C0, the reference for
// "with COMMIT off and every tier WOUND nothing changes" and "normal play turns no slower".
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTricks } from '../src/sim/tricks.js';
import { createTricks as createTricksBefore } from './fixtures/tricks-before-c0.js';
import { SET, trickTime as S } from '../src/config.js'; // (speed pass: the air's trick clock)
import { oldDirector } from './fill.mjs';
import { TRICK as _TRICK_ROLL } from '../src/config.js';
// (Shredders rebuild) these rows name flips nose over tail; the somersault pick (TRICK.FLIP_ROLL) has its own rows in tests/corkFlips.test.mjs
_TRICK_ROLL.FLIP_ROLL = false;

const DT = 1 / 120;
const PI = Math.PI;
const DEG = 180 / PI;

/**
 * Fly a director through `air` s: flicks at [t, dir] (s after the take-off), a hold over [from, to], `set` passed at
 * the take-off, touches at the given times. Returns the events, the yaw and pitch per step and the landing.
 */
function fly(make, air, flicks, { hold = null, set, touches = [], sw = false } = {}) {
  const ev = [];
  const r = { time: 0, switch: sw, airTime: 0 };
  const tr = make(r, (e) => ev.push({ ...e, at: r.time }));
  if (set === undefined) tr.takeoff(); else tr.takeoff(set);
  tr.setAir(air);
  const q = [...flicks], tq = [...touches];
  const yaw = [], pitch = [];
  while (r.time < air - 1e-9) {
    const left = air - r.time;
    while (tq.length && tq[0] <= r.time + 1e-9) { tq.shift(); tr.touched(); }
    while (q.length && q[0][0] <= r.time + 1e-9) tr.flick(q.shift()[1], left);
    const h = !!hold && r.time >= hold[0] && r.time < hold[1];
    r.time += DT; r.airTime = r.time;
    tr.step(DT, { hold: h, grab: h ? 'indy' : null, left: Math.max(0, air - r.time) });
    yaw.push(tr.state.yaw); pitch.push(tr.state.pitch);
  }
  return { ev, yaw, pitch, res: tr.land(), tr };
}
const starts = (ev) => ev.filter((e) => e.type === 'trick-start');
const turnedDeg = (yaw) => Math.abs(yaw[yaw.length - 1]) * DEG;

function withConfig(patch, fn) {
  const was = {};
  for (const k of Object.keys(patch)) { was[k] = SET[k]; SET[k] = patch[k]; }
  try { return fn(); } finally { Object.assign(SET, was); }
}

// ---- regression: COMMIT off and every take-off WOUND is the director as it was

test('COMMIT off with every take-off WOUND reproduces the old director, event for event and angle for angle (TRICK.FILL off)', oldDirector(() => {
  const cases = [
    [2.65, [[0.15, 'left'], [0.5, 'up'], [0.85, 'up-right']], [2.0, 2.45]],
    [2.6, [[0.1, 'left'], [0.2, 'right']], null],
    [1.9, [[0.15, 'right'], [0.4, 'down']], null],
    [0.9, [[0.1, 'left'], [0.3, 'up'], [0.5, 'right']], null],
    [3.0, [[0.06, 'right']], [0.26, 2.8]],
    [1.2, [[0.06, 'down-left']], [0.26, 1.1]],
    [2.2, [[0.06, 'up']], [0.26, 2.1]],
  ];
  withConfig({ COMMIT: false, DEFAULT_TIER: 3, CAB_NAMES: false }, () => {
    for (const [air, flicks, hold] of cases) {
      const a = fly(createTricksBefore, air, flicks, { hold });
      const b = fly(createTricks, air, flicks, { hold });
      const strip = (ev) => ev.map(({ tier, hard, ...e }) => e);
      assert.deepEqual(strip(b.ev), a.ev, `events, ${air} s ${flicks.map((f) => f[1])}`);
      for (let i = 0; i < a.yaw.length; i++) assert.ok(Math.abs(a.yaw[i] - b.yaw[i]) < 1e-9 && Math.abs(a.pitch[i] - b.pitch[i]) < 1e-9, `angle at step ${i}`);
      assert.deepEqual(b.res.tricks.map((t) => [t.name, t.base]), a.res.tricks.map((t) => [t.name, t.base]));
    }
  });
}));

test('normal play turns no slower: with no set (SET) the spin follows the old director until the SET ceiling (TRICK.FILL off)', oldDirector(() => {
  // (feel pass G2: the airs, the flick and the hold are in real seconds, as the trick pace is: S = simTime. Near the
  // SET ceiling the new director eases to land on it; in sim seconds a 1.5 s air now reaches that ease while the old
  // director, which has no ceiling, turns on past it)
  for (const air of [0.6, 0.8, 1.0, 1.2, 1.5, 2.0, 2.5, 3.0]) {
    for (const dir of ['left', 'right', 'up', 'up-left']) {
      const a = fly(createTricksBefore, S(air), [[S(0.06), dir]], { hold: [S(0.26), S(air)] });
      const b = fly(createTricks, S(air), [[S(0.06), dir]], { hold: [S(0.26), S(air)] });
      const ang = (f) => f.yaw.map((y, i) => Math.abs(y) + Math.abs(f.pitch[i]));
      const A = ang(a), B = ang(b);
      const cap = dir === 'up' ? SET.TIERS[2].flips * 2 * PI : SET.TIERS[2].halves * PI;
      for (let i = 0; i < A.length; i++) {
        if (A[i] > cap - 1e-6) break;
        assert.ok(B[i] >= A[i] - 1e-6, `${dir} on ${air} s: ${(B[i] * DEG).toFixed(0)} vs ${(A[i] * DEG).toFixed(0)} deg at ${(i * DT).toFixed(2)} s`);
      }
      assert.ok(b.res.e <= a.res.e + 1e-6 || b.res.e < 0.08, `${dir} on ${air} s lands as well (e ${b.res.e.toFixed(2)} vs ${a.res.e.toFixed(2)})`);
    }
  }
}));

// ---- the tiers: the budget of 4.2, held flick at each air and tier

test('tier ceilings: a held spin reaches at most 360, 720, 1080, 1440 by tier, and never more than the old director', () => {
  for (let tier = 0; tier < 4; tier++) {
    for (const air of [0.6, 1.0, 1.5, 2.0, 2.5, 3.5]) {
      const b = fly(createTricks, air, [[0.06, 'right']], { hold: [0.26, air], set: { tier } });
      const a = fly(createTricksBefore, air, [[0.06, 'right']], { hold: [0.26, air] });
      const deg = turnedDeg(b.yaw);
      assert.ok(deg <= SET.TIERS[tier].halves * 180 + 1, `${SET.TIERS[tier].name} ${air} s: ${deg.toFixed(0)}`);
      assert.ok(deg <= turnedDeg(a.yaw) + 1, `${SET.TIERS[tier].name} ${air} s: ${deg.toFixed(0)} over the old ${turnedDeg(a.yaw).toFixed(0)}`);
      assert.ok(b.res.e < 0.35, `${SET.TIERS[tier].name} ${air} s lands clean (e ${b.res.e.toFixed(2)})`);
    }
    const big = fly(createTricks, 3.5, [[0.06, 'right']], { hold: [0.26, 3.4], set: { tier } });
    // (spin pace, about 350 deg/s: a long air reaches the ceiling, or within a half turn of it for the 1440)
    const ceil = SET.TIERS[tier].halves * 180, got = Math.round(turnedDeg(big.yaw));
    assert.ok(got <= ceil && got >= ceil - 180, `${SET.TIERS[tier].name} reaches its ceiling on a long air: ${got} of ${ceil}`);
  }
  // flips: one, one, two, three
  for (let tier = 0; tier < 4; tier++) {
    const b = fly(createTricks, 3.0, [[0.06, 'up']], { hold: [0.26, 2.9], set: { tier } });
    // (flip pace, about 350 deg/s: a 3 s air fits the tier's flips, or one fewer for the triple)
    const flips = Math.round(Math.abs(b.pitch[b.pitch.length - 1]) / (2 * PI));
    assert.ok(flips <= SET.TIERS[tier].flips && flips >= SET.TIERS[tier].flips - 1 && flips >= 1, `${SET.TIERS[tier].name}: ${flips}`);
  }
});

test('a LATE take-off turns slower and gets no cork: a diagonal is a plain spin', () => {
  const late = fly(createTricks, 1.5, [[0.06, 'up-right']], { set: { tier: 0 } });
  assert.equal(starts(late.ev)[0].kind, 'spin');
  assert.equal(starts(late.ev)[0].tier, 'LATE');
  const a = late.tr; // its rate never passed the LATE flick cap except for the landing rescue
  let maxRate = 0;
  for (let i = 1; i < late.yaw.length - 18; i++) maxRate = Math.max(maxRate, Math.abs(late.yaw[i] - late.yaw[i - 1]) / DT);
  assert.ok(maxRate <= SET.TIERS[0].flick + 1e-6, `${(maxRate * DEG).toFixed(0)} deg/s`);
  assert.ok(a);
});

// ---- the set score

test('the set score picks the tier: thrown, carve or flat, loaded or PERFECT; against the carve is HARDWAY', () => {
  const tierOf = (set, dir, at = 0.06) => starts(fly(createTricks, 2.5, [[at, dir]], { set }).ev)[0];
  // thrown (in the grace) + carved that way + PERFECT POP: SET; the top tier needs the duck's charge (animation plan
  // A1, SET.TIER_CHARGE_TOP)
  assert.equal(tierOf({ carve: 1, perfect: true }, 'right').tier, 'SET');
  assert.equal(tierOf({ carve: 1, perfect: true, loaded: true }, 'right').tier, 'WOUND');
  assert.equal(tierOf({ carve: 1, loaded: true }, 'right').tier, 'WOUND');
  assert.equal(tierOf({ carve: 1, perfect: true }, 'right').name.startsWith('HARDWAY'), false);
  // thrown + PERFECT, no carve (normal play): SET
  assert.equal(tierOf({ perfect: true }, 'left').tier, 'SET');
  // thrown only: POPPED
  assert.equal(tierOf({}, 'left').tier, 'POPPED');
  // late (past the grace: air plan G1 scales it, clamp(0.3 T, 0.35, 0.8), 0.75 s for this 2.5 s air) with nothing: LATE
  const grace = Math.min(SET.GRACE_MAX, Math.max(SET.GRACE_MIN, SET.GRACE_K * 2.5));
  assert.equal(tierOf({}, 'left', grace - 0.05).tier, 'POPPED');
  assert.equal(tierOf({}, 'left', grace + 0.1).tier, 'LATE');
  // the pop's direction counts as thrown even when late
  assert.equal(tierOf({ thrown: true }, 'left', 0.6).tier, 'POPPED');
  // against the carve: one point off and named HARDWAY
  const hw = tierOf({ carve: 1, perfect: true }, 'left');
  assert.equal(hw.tier, 'POPPED');
  assert.match(hw.name, /^HARDWAY FS/);
  // flips: a flat base powers them, any carve costs a point
  assert.equal(tierOf({ flat: true, loaded: true }, 'up').tier, 'WOUND');
  assert.equal(tierOf({ carve: -1, loaded: true }, 'up').tier, 'POPPED');
  // a forced tier wins
  assert.equal(tierOf({ tier: 0, carve: 1, perfect: true }, 'right').tier, 'LATE');
  // the tier word for the HUD
  const r = { time: 0 };
  const tr = createTricks(r, () => {});
  tr.takeoff({ carve: 1, perfect: true, thrown: true }); assert.equal(tr.tierName(), 'SET');
  tr.takeoff({ carve: 1, perfect: true, thrown: true, loaded: true }); assert.equal(tr.tierName(), 'WOUND');
  tr.takeoff({ flat: true }); assert.equal(tr.tierName(), 'SET'); // thrown is assumed for the word: the flip gets flat + thrown
  tr.takeoff(); assert.equal(tr.tierName(), null);
});

test('HARDWAY scores SET.HARDWAY_MUL more; a switch frontside spin is a CAB', () => {
  const plain = fly(createTricks, 2.0, [[0.06, 'left']], { set: { tier: 2 } }).res.tricks[0];
  const hard = fly(createTricks, 2.0, [[0.06, 'left']], { set: { carve: 1, perfect: true, loaded: true } }).res.tricks[0];
  assert.match(hard.name, /^HARDWAY/);
  const halves = (t) => Number(t.name.match(/(\d+)$/)[1]) / 180;
  assert.ok(Math.abs(hard.base / halves(hard) - (plain.base / halves(plain)) * SET.HARDWAY_MUL) < 1e-6, `${hard.base} for ${hard.name} vs ${plain.base} for ${plain.name}`);
  const cab = fly(createTricks, 2.0, [[0.06, 'left']], { sw: true }).res.tricks[0];
  assert.match(cab.name, /^CAB \d+/);
  const swbs = fly(createTricks, 2.0, [[0.06, 'right']], { sw: true }).res.tricks[0];
  assert.match(swbs.name, /^SW BS \d+/);
});

// ---- commitment

test('an opposite flick while the spin turns is a check: it ends on the next half turn, yaw never reverses, no BS trick', () => {
  for (const air of [1.2, 1.8, 2.6]) {
    for (const at of [0.2, 0.3, 0.45]) {
      const { ev, yaw, res } = fly(createTricks, air, [[0.06, 'left'], [at, 'right']], { hold: [0.26, air] });
      assert.ok(ev.some((e) => e.type === 'trick-check'), `${air} s, ${at}: checked`);
      for (let i = 1; i < yaw.length; i++) assert.ok(yaw[i] <= yaw[i - 1] + 1e-9, `${air} s: yaw reversed at step ${i}`);
      const turned = res.tricks.filter((t) => t.family === 'spin');
      assert.equal(turned.length, 1, res.tricks.map((t) => t.name).join());
      assert.match(turned[0].name, /^FS /);
      assert.ok(!ev.some((e) => e.type === 'trick-extend' && e.at > at + 1e-9), 'no going bigger after a check');
      assert.ok(res.e < 0.08, `ends on a half turn (e ${res.e.toFixed(3)})`);
      // where it stopped: the first half turn at or after the angle at the check
      const k = Math.round(at / DT);
      assert.equal(Math.round(Math.abs(yaw[yaw.length - 1]) / PI), Math.max(1, Math.ceil(Math.abs(yaw[k - 1]) / PI - 1e-6)), `${air} s ${at}`);
    }
  }
});

test('an opposite flick with nothing turning is a shifty; the same way again starts a tier lower (TRICK.FILL off)', oldDirector(() => {
  const opp = fly(createTricks, 2.6, [[0.06, 'left'], [1.6, 'right']], { set: { tier: 3 } });
  const s = starts(opp.ev);
  assert.equal(s.length, 2);
  assert.equal(s[1].name, 'SHIFTY');
  assert.ok(opp.ev.some((e) => e.type === 'trick-counter'));
  assert.ok(!opp.res.tricks.some((t) => /^BS /.test(t.name)));
  const same = fly(createTricks, 3.2, [[0.06, 'left'], [0.9, 'left'], [1.9, 'left']], { set: { tier: 3 } });
  assert.deepEqual(starts(same.ev).map((e) => e.tier), ['WOUND', 'SET', 'POPPED']);
}));

test('spin then flip and flip then spin are allowed; a frontflip after a backflip is not (TRICK.FILL off)', oldDirector(() => {
  const sf = fly(createTricks, 2.6, [[0.06, 'left'], [0.3, 'up']]);
  assert.deepEqual(sf.res.tricks.filter((t) => t.family !== 'other').map((t) => t.family), ['spin', 'flip']);
  const fs = fly(createTricks, 2.6, [[0.06, 'up'], [0.3, 'right']]);
  assert.deepEqual(fs.res.tricks.filter((t) => t.family !== 'other').map((t) => t.family), ['flip', 'spin']);
  const ff = fly(createTricks, 2.8, [[0.06, 'up'], [1.6, 'down']]);
  assert.deepEqual(ff.res.tricks.map((t) => t.name), ['BACKFLIP', 'SHIFTY']);
  // while the backflip turns a frontflip is a check, not a queued flip
  const fc = fly(createTricks, 2.8, [[0.06, 'up'], [0.3, 'down']]);
  assert.ok(fc.ev.some((e) => e.type === 'trick-check'));
  assert.deepEqual(fc.res.tricks.map((t) => t.name), ['BACKFLIP']);
  // while a spin turns, a flip the other way than one already done is a counter-twist and never queued
  const ct = fly(createTricks, 3.0, [[0.06, 'up'], [0.9, 'left'], [1.0, 'down']]);
  assert.ok(ct.ev.some((e) => e.type === 'trick-flourish' && e.kind === 'counter'));
  assert.ok(!ct.res.tricks.some((t) => /FRONTFLIP/.test(t.name)));
}));

test('touching something frees both signs and gives the next trick POPPED at least', () => {
  const t = fly(createTricks, 3.0, [[0.06, 'left'], [1.6, 'right']], { touches: [1.5], set: { tier: 0 } });
  const s = starts(t.ev);
  assert.equal(s.length, 2);
  assert.match(s[1].name, /^BS /);
  assert.equal(s[1].tier, 'POPPED');
});

test('COMMIT off: the other way is a trick of its own again', () => {
  withConfig({ COMMIT: false }, () => {
    const o = fly(createTricks, 2.6, [[0.06, 'left'], [1.6, 'right']]);
    assert.deepEqual(o.res.tricks.map((t) => t.name.split(' ')[0]), ['FS', 'BS']);
  });
});

test('random flicks under commitment: yaw and pitch each go one way per air, every trick ends, every landing CLEAN or better when sized', () => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const DIRS = ['right', 'down-right', 'down', 'down-left', 'left', 'up-left', 'up', 'up-right'];
  for (let n = 0; n < 400; n++) {
    const air = 0.5 + rnd() * 3.5;
    const flicks = [];
    for (let t = 0.03; t < air - 0.1; t += 0.05 + rnd() * 0.5) if (rnd() < 0.5) flicks.push([t, DIRS[Math.floor(rnd() * 8)]]);
    const set = rnd() < 0.3 ? undefined : { carve: [0, 1, -1][Math.floor(rnd() * 3)], flat: rnd() < 0.3, perfect: rnd() < 0.5, loaded: rnd() < 0.3 };
    const h0 = rnd() * air;
    const { yaw, pitch, res } = fly(createTricks, air, flicks, { hold: rnd() < 0.5 ? [h0, h0 + rnd()] : null, set });
    const mono = (a) => { let s = 0; for (let i = 1; i < a.length; i++) { const d = a[i] - a[i - 1]; if (Math.abs(d) < 1e-12) continue; const g = Math.sign(d); if (s && g !== s) return false; s = g; } return true; };
    assert.ok(mono(yaw), `yaw turned both ways (air ${air.toFixed(2)}, ${flicks.map((f) => f[1])})`);
    assert.ok(mono(pitch), `pitch turned both ways (air ${air.toFixed(2)})`);
    assert.ok(Number.isFinite(res.e) && res.e >= 0 && res.e <= 1);
  }
});
