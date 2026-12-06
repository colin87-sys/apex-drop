// The trick layer module alone (FABLE-TRICK-JUMP-LANDING-ANIMATION-PLAN 6.4): src/render/trickFlow.js is pure, numbers in and out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTrickFlow } from '../src/render/trickFlow.js';
import { TRICKLAYER as T } from '../src/config.js';

// the module alone is the whole design: every stage on (the animator applies the stages one PR at a time, TRICKLAYER.STAGE)
const STAGE_KEPT = T.STAGE; T.STAGE = 6; T.GAIN = 1; // (the unit tests are the plan's numbers at gain 1; the shipped gain is the visibility pass's)
const DT = 1 / 60;
const base = { mode: 'air', active: null, sign: 1, progress: 0, target: 0, omega: 0, canGrow: false, airT: 0, airLeft: 0, landLeft: 0, peak: null, grab: false, grabReach: 0, switch: false, speed: 16 };
/** A 540 spin at 353 deg/s from t = 0.05, `air` s long: the sim's view of it at time t. */
function spin(t, { air = 2.27, kind = 'spin', rate = 353, turn = 3 * Math.PI } = {}) {
  const t0 = 0.05, dur = turn / (rate / 57.29578), p = Math.min(turn, Math.max(0, (t - t0) * rate / 57.29578));
  const on = t >= t0 && t < t0 + dur;
  return { ...base, active: on ? kind : null, progress: p, target: turn, omega: on ? rate : 0, sign: 1, airT: t, airLeft: air - t, landLeft: air - t };
}
function run(tf, secs, f, dt = DT) { let o; for (let t = 0; t < secs - 1e-9; t += dt) o = tf.step(dt, f(t)); return o; }
const gainOf = (g, fn) => { const was = T.GAIN; T.GAIN = g; try { return fn(); } finally { T.GAIN = was; } };

test('neutral: on the ground, uncharged, everything is at rest', () => {
  const tf = createTrickFlow();
  const o = run(tf, 1, () => ({ ...base, mode: 'ride' }));
  assert.equal(o.phase, 'ground');
  assert.ok(o.tuck === 0 && o.air === null && Math.abs(o.wind) < 1e-6 && o.pull === 0 && o.land.squash === 0 && o.level === 0, JSON.stringify(o));
});

test('a spin: the counter-wind goes against the turn, the throw with it, the tuck holds, then opens before the end', () => {
  const tf = createTrickFlow();
  tf.takeoff({ kind: 'pop', air: 2.27, tier: 2 });
  let minWind = 0, maxWind = 0, tuckAt = 0, openAt = null, hold = 0;
  for (let t = 0; t < 2.2; t += DT) {
    if (Math.abs(t - 0.05) < DT / 2) tf.trickStart({ kind: 'spin', sign: 1 });
    const o = tf.step(DT, spin(t));
    if (t < 0.12) minWind = Math.min(minWind, o.wind);
    if (t > 0.1 && t < 0.4) maxWind = Math.max(maxWind, o.wind);
    if (t > 0.5 && t < 1.0) { tuckAt = Math.max(tuckAt, o.tuck); hold = o.air.stretch; }
    if (openAt === null && o.phase === 'open') openAt = t;
  }
  assert.ok(minWind < -0.1, `wind against the turn ${minWind}`);
  assert.ok(maxWind > 0.3, `throw with it ${maxWind}`);
  assert.ok(tuckAt > 0.95, `tuck ${tuckAt}`);
  assert.ok(Math.abs(hold - T.TUCK.spin) < 0.02, `hold ${hold}`);
  assert.ok(openAt > 1.1 && openAt < 1.7, `opens at ${openAt}`);
});

test('the open waits while the hold can still grow the trick', () => {
  const tf = createTrickFlow(); tf.takeoff({ kind: 'pop', air: 2.27, tier: 2 }); tf.trickStart({ kind: 'spin', sign: 1 });
  const o = run(tf, 1.5, (t) => ({ ...spin(t), canGrow: true }));
  assert.ok(o.tuck > 0.95 && o.phase !== 'open', `${o.phase} tuck ${o.tuck}`);
});

test('depth by kind: a flip tucks deepest, a spin least; a short trick gets a third of it', () => {
  const at = (kind, o2 = {}) => { const tf = createTrickFlow(); tf.takeoff({ kind: 'pop', air: 2.27, tier: 2 }); tf.trickStart({ kind, sign: 1 }); let s = 1; run(tf, 0.9, (t) => { const f = spin(t, { kind, ...o2 }); return f; }); return tf.out.air.stretch; };
  const spinS = at('spin'), flipS = at('flip'), corkS = at('cork');
  assert.ok(flipS < corkS && corkS < spinS, `${flipS} ${corkS} ${spinS}`);
  const shortS = at('spin', { turn: Math.PI, rate: 353 }); // a half turn: 0.51 s long
  assert.ok(shortS > spinS + 0.03, `short ${shortS} against ${spinS}`);
});

test('the head: spot when it can, lead over 500 deg/s, always spot in the last 0.6 s', () => {
  const tf = createTrickFlow(); tf.takeoff({ kind: 'pop', air: 2.27, tier: 2 }); tf.trickStart({ kind: 'spin', sign: 1 });
  let o = run(tf, 0.8, (t) => ({ ...spin(t, { rate: 700, turn: 6 * Math.PI }) }));
  assert.equal(o.head.mode, 'lead');
  o = run(tf, 0.6, (t) => ({ ...base, active: 'spin', omega: 700, landLeft: 0.5 - t * 0.5, progress: 1, target: 9 }));
  assert.equal(o.head.mode, 'spot');
});

test('the grab: the body is up inside 0.25 s, the hand waits HAND_DELAY, a peaked tap overshoots, a short air pulls none', () => {
  const g = (air, peaked) => { const tf = createTrickFlow(); tf.takeoff({ kind: 'pop', air, tier: 2 }); tf.grabStart({ peaked, lead: 0 }); return { tf, f: (t) => ({ ...base, airT: 1, grab: true, landLeft: air - 1 - t, airLeft: air - 1 - t }) }; };
  let { tf, f } = g(2.27, false);
  let o = run(tf, 0.03, f); assert.ok(o.handGo < 0.2, `hand ${o.handGo}`);
  o = run(tf, 0.22, f); assert.ok(o.pull > 0.8 && o.handGo > 0.9, `pull ${o.pull} hand ${o.handGo}`);
  ({ tf, f } = g(2.27, true)); let peak = 0; for (let t = 0; t < 0.4; t += DT) peak = Math.max(peak, tf.step(DT, f(t)).pull);
  assert.ok(peak > 1.02 && peak <= 1.2, `peak ${peak}`);
  ({ tf, f } = g(1.2, false)); o = run(tf, 0.5, f); assert.ok(o.pull < 0.1, `a short air: ${o.pull}`);
  ({ tf, f } = g(2.27, false)); run(tf, 0.5, f); o = run(tf, 0.9, (t) => ({ ...f(0), landLeft: 0.5 - t * 0.5 })); assert.ok(o.pull < 0.5, `unwinds from 0.57 s out: ${o.pull}`);
});

test('the reach: from 0.5 s out the legs extend and the arms open (airs of 0.8 s or more), the board levels', () => {
  const tf = createTrickFlow(); tf.takeoff({ kind: 'pop', air: 2.27, tier: 2 });
  const o = run(tf, 2.1, (t) => ({ ...base, airT: t, airLeft: 2.27 - t, landLeft: 2.27 - t }));
  assert.equal(o.phase, 'reach');
  assert.ok(o.air.stretch > 0.93 && o.spread > 0.5 && o.level > 0.8, `${o.air.stretch} ${o.spread} ${o.level}`);
  const sh = createTrickFlow(); sh.takeoff({ kind: 'pop', air: 0.6, tier: 2 });
  const p = run(sh, 0.5, (t) => ({ ...base, airT: t, airLeft: 0.6 - t, landLeft: 0.6 - t }));
  assert.ok(p.phase !== 'reach' && p.spread < 0.05, 'a hop does not reach');
});

test('the landing: profiles are ordered by grade, a STOMP rebounds, a rotation carries the chest on and settles', () => {
  const P = T.LAND;
  assert.ok(P.HARD.bottom < P.STOMPED.bottom && P.STOMPED.bottom < P.SKETCHY.bottom && P.SKETCHY.bottom < P.GOOD.bottom && P.GOOD.bottom < P.CLEAN.bottom, 'bottoms by grade (the plan: SKETCHY 0.62 sits between a STOMP and a GOOD)');
  assert.ok(P.STOMPED.down < P.GOOD.down && P.GOOD.down < P.CLEAN.down && P.STOMPED.squash > P.GOOD.squash && P.GOOD.squash > P.CLEAN.squash);
  const L = (kind, turned) => { const tf = createTrickFlow(); tf.takeoff({ kind: 'pop', air: 2.27, tier: 2 }); tf.trickStart({ kind: 'spin', sign: 1 }); tf.land({ kind, air: 2.27, turned, impact: 12 }); let sq = 0, tw = 0, rb = 0; for (let t = 0; t < 1; t += DT) { const o = tf.step(DT, { ...base, mode: 'ride' }); sq = Math.max(sq, o.land.squash); tw = Math.max(tw, Math.abs(o.land.twist)); rb = Math.max(rb, o.land.rebound); } return { sq, tw, rb, end: tf.out.land.twist }; };
  const stomp = L('STOMPED', 9.4), clean = L('CLEAN', 0);
  assert.ok(stomp.sq > clean.sq * 1.6, `squash ${stomp.sq} ${clean.sq}`);
  assert.ok(stomp.rb > 0.5 && clean.rb < 0.05, `rebound ${stomp.rb} ${clean.rb}`);
  assert.ok(stomp.tw > 0.1 && clean.tw < 0.01 && Math.abs(stomp.end) < 0.02, `twist ${stomp.tw} ${clean.tw} end ${stomp.end}`);
});

test('off: rails, presses and knockbacks relax every output to neutral', () => {
  const tf = createTrickFlow(); tf.takeoff({ kind: 'pop', air: 2.27, tier: 2 }); tf.trickStart({ kind: 'spin', sign: 1 });
  run(tf, 0.6, (t) => spin(t));
  const o = run(tf, 1.5, () => ({ ...base, mode: 'off' }));
  assert.equal(o.phase, 'off');
  assert.ok(o.tuck < 0.01 && Math.abs(o.wind) < 0.01 && o.air === null && o.pull < 0.01, JSON.stringify(o));
});

test('the gain scales the offsets and stays inside the clamps at 0.6 and 1.6', () => {
  const tuck = (g) => gainOf(g, () => { const tf = createTrickFlow(); tf.takeoff({ kind: 'pop', air: 2.27, tier: 2 }); tf.trickStart({ kind: 'flip', sign: 1 }); run(tf, 0.9, (t) => spin(t, { kind: 'flip', rate: 280, turn: 2 * Math.PI })); return tf.out.air.stretch; });
  const a = tuck(0.6), b = tuck(1.0), c = tuck(1.6), wild = tuck(9);
  assert.ok(a > b && b > c, `${a} ${b} ${c}`);
  assert.ok(c >= 0.5 && wild === c, `clamped ${c} ${wild}`);
});

test('no NaN and every output inside its range over a random sequence', () => {
  let s = 12345; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const tf = createTrickFlow();
  for (let i = 0; i < 20000; i++) {
    if (rnd() < 0.002) tf.takeoff({ kind: 'pop', air: rnd() * 3, tier: Math.floor(rnd() * 4) });
    if (rnd() < 0.002) tf.trickStart({ kind: ['spin', 'flip', 'cork', 'rodeo'][Math.floor(rnd() * 4)], sign: rnd() < 0.5 ? -1 : 1 });
    if (rnd() < 0.002) tf.grabStart({ peaked: rnd() < 0.5, lead: rnd() * 0.1 });
    if (rnd() < 0.002) tf.land({ kind: ['STOMPED', 'GOOD', 'CLEAN', 'SKETCHY', 'HARD'][Math.floor(rnd() * 5)], air: rnd() * 3, turned: rnd() * 12, impact: rnd() * 20 });
    if (rnd() < 0.001) tf.stomp();
    const o = tf.step(DT * (0.5 + rnd()), { ...base, mode: ['air', 'ride', 'off'][Math.floor(rnd() * 3)], active: rnd() < 0.5 ? 'spin' : null, progress: rnd() * 9, target: 9.4, omega: rnd() * 800, canGrow: rnd() < 0.2, landLeft: rnd() * 2.3, airLeft: rnd() * 2.3, grab: rnd() < 0.3 });
    for (const k of ['tuck', 'wind', 'board', 'trail', 'spread', 'pull', 'handGo', 'pop', 'level']) assert.ok(Number.isFinite(o[k]), `${k} ${o[k]}`);
    assert.ok(o.tuck >= 0 && o.tuck <= 1 && o.spread >= 0 && o.spread <= 1 && o.pull >= 0 && o.pull <= 1.2 && o.level >= 0 && o.level <= 1, JSON.stringify(o));
    assert.ok(Number.isFinite(o.land.squash) && Number.isFinite(o.land.twist) && Number.isFinite(o.land.rebound));
    if (o.air) assert.ok(o.air.stretch > 0.5 && o.air.stretch < 1.1 && Number.isFinite(o.air.pitch) && o.air.arms >= -0.5 && o.air.arms <= 1.6, JSON.stringify(o.air));
  }
});

test('the same result at 30 fps and 4 x 120 fps (the springs run in fixed sub-steps)', () => {
  const at = (dt) => { const tf = createTrickFlow(); tf.takeoff({ kind: 'pop', air: 2.27, tier: 2 }); tf.trickStart({ kind: 'spin', sign: 1 }); const o = run(tf, 0.9, (t) => spin(t), dt); return { s: o.air.stretch, w: o.wind, tr: o.trail, t: o.tuck }; };
  const a = at(1 / 30), b = at(1 / 120);
  for (const k of ['s', 'w', 'tr', 't']) assert.ok(Math.abs(a[k] - b[k]) < 0.03, `${k} ${a[k]} ${b[k]}`);
});

test('step() allocates (almost) nothing', () => {
  const tf = createTrickFlow(); tf.takeoff({ kind: 'pop', air: 2.27, tier: 2 }); tf.trickStart({ kind: 'spin', sign: 1 });
  const inp = { ...base };
  const one = () => { let best = Infinity; for (let k = 0; k < 3; k++) { const before = process.memoryUsage().heapUsed; for (let i = 0; i < 100000; i++) { inp.progress = (i % 900) / 100; inp.omega = 353; inp.active = 'spin'; inp.landLeft = 2 - (i % 200) / 100; tf.step(DT, inp); } best = Math.min(best, process.memoryUsage().heapUsed - before); } return best; };
  const bytes = one();
  assert.ok(bytes < 10e6, `${(bytes / 1e6).toFixed(1)} MB over 100k steps`);
});

test('the stages: below T4 no tuck or open, below T3 no reach or landing, below T5 no grab, below T6 no throw', () => {
  const at = (stage, fn) => { const was = T.STAGE; T.STAGE = stage; try { return fn(); } finally { T.STAGE = was; } };
  const spun = (stage) => at(stage, () => { const tf = createTrickFlow(); tf.takeoff({ kind: 'pop', air: 2.27, tier: 2 }); tf.trickStart({ kind: 'spin', sign: 1 }); let w = 0, tk = 0; for (let t = 0; t < 0.9; t += DT) { const o = tf.step(DT, spin(t)); w = Math.max(w, Math.abs(o.wind)); tk = Math.max(tk, o.tuck); } return { w, tk, air: tf.out.air }; });
  assert.ok(spun(3).tk === 0 && spun(3).air === null, 'T3: no tuck, the flow layer keeps its air');
  assert.ok(spun(4).tk > 0.9 && spun(4).w < 0.01, 'T4: tuck, no throw');
  assert.ok(spun(6).w > 0.3, 'T6: the throw');
  const reach = (stage) => at(stage, () => { const tf = createTrickFlow(); tf.takeoff({ kind: 'pop', air: 2.27, tier: 2 }); const o = run(tf, 2.1, (t) => ({ ...base, airT: t, airLeft: 2.27 - t, landLeft: 2.27 - t })); return o.air; });
  assert.equal(reach(2), null, 'T2: no reach');
  assert.ok(reach(3) && reach(3).stretch > 0.93, 'T3: the reach');
  const land = (stage) => at(stage, () => { const tf = createTrickFlow(); tf.takeoff({ kind: 'pop', air: 2.27, tier: 2 }); tf.land({ kind: 'STOMPED', air: 2.27, turned: 0, impact: 12 }); return run(tf, 0.2, () => ({ ...base, mode: 'ride' })).land.squash; });
  assert.equal(land(2), 0, 'T2: no landing squash'); assert.ok(land(3) > 0.5, 'T3: the squash');
});
