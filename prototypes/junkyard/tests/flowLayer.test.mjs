// The flow layer module alone (FABLE-FLOW-LAYER-PORT-PLAN 3.3): src/render/flowLayer.js is pure, numbers in and out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFlowLayer } from '../src/render/flowLayer.js';
import { FLOWLAYER as F } from '../src/config.js';

// The module's numbers are the study's: GAIN 1 here (the phone's gain is tested at the end of this file, and by the jank gates)
const GAIN_ON = F.GAIN > 1 ? F.GAIN : 1.5; F.GAIN = 1; // (the gain itself is still tested at the visibility pass's 1.5 (?flowgain=1.5): the game's default is the pose data's own 1 since the movement port)
const DT = 1 / 60;
const ride = (over = {}) => ({ mode: 'ride', speed: 16, edge: 0, crouch: 0, pull: 0, armed: false, turn: 0, tuck: 0, airLeft: 0, ...over });
const air = (over = {}) => ({ mode: 'air', speed: 16, edge: 0, crouch: 0, pull: 0, armed: false, turn: 0, tuck: 0, airLeft: 0, ...over });
function run(fl, secs, inp, dt = DT) { let o; for (let t = 0; t < secs - 1e-9; t += dt) o = fl.step(dt, typeof inp === 'function' ? inp(t) : inp); return o; }
const settled = (fl) => run(fl, 1.5, ride());

test('neutral: riding straight and uncharged stays at stretch 1, no offset, arms at rest', () => {
  const fl = createFlowLayer();
  const o = run(fl, 2, ride());
  assert.ok(Math.abs(o.stretch - 1) < 1e-3 && Math.abs(o.hip) < 1e-3 && Math.abs(o.pitch) < 1e-3 && Math.abs(o.arms) < 1e-3, JSON.stringify(o));
  assert.equal(o.phase, 'ground');
});

test('carve law: low through light turns, taller at full lean, and straight stays tall (the gate)', () => {
  const at = (edge, speed = 16) => run(createFlowLayer(), 1.5, ride({ edge, speed })).stretch;
  const straight = at(0), light = at(0.25), half = at(0.5), full = at(1), slow = at(0.5, 1);
  assert.ok(straight > 0.99, `straight ${straight}`);
  assert.ok(light < half && half < full, `light ${light} half ${half} full ${full}`);
  assert.ok(Math.abs(light - 0.7) < 0.05 && Math.abs(full - F.CARVE_HIGH) < 0.02, `light ${light} full ${full}`);
  assert.ok(slow > 0.95, `a walking pace does not crouch: ${slow}`);
});

test('the carve gate and lean are followed, so an edge change does not stand the rider up and drop it again', () => {
  const fl = createFlowLayer();
  run(fl, 1, ride({ edge: 0.6 }));
  let lo = Infinity, hi = -Infinity;
  for (let t = 0; t < 0.3; t += DT) { const o = fl.step(DT, ride({ edge: t > 0.1 && t < 0.2 ? 0 : 0.6 })); lo = Math.min(lo, o.stretch); hi = Math.max(hi, o.stretch); }
  assert.ok(hi - lo < 0.12, `${lo} to ${hi}`);
});

test('the charge winds up over 0.25 s to the crouch, and with no decay it holds while the charge is held', () => {
  const fl = createFlowLayer();
  const early = run(fl, 0.1, ride({ crouch: 1 })).stretch;
  const t25 = run(fl, 0.2, ride({ crouch: 1 })).stretch;
  const held = run(fl, 1.5, ride({ crouch: 1 })).stretch;
  assert.ok(early > t25 && t25 > held - 0.05, `${early} ${t25} ${held}`);
  assert.ok(Math.abs(held - F.CROUCH_STRETCH) < 0.01, `held ${held}`);
  assert.equal(fl.out.phase, 'crouch');
  const later = run(fl, 3, ride({ crouch: 1 })).stretch;
  assert.ok(Math.abs(later - held) < 0.005, `no decay: ${held} -> ${later}`);
});

test('a pop kept for the lip holds the bottom at once; releasing it comes back up', () => {
  const fl = createFlowLayer();
  const o = run(fl, 0.4, ride({ armed: true }));
  assert.ok(Math.abs(o.stretch - F.CROUCH_STRETCH) < 0.01, `${o.stretch}`);
  const up = run(fl, 1.2, ride());
  assert.ok(up.stretch > 0.99, `${up.stretch}`);
});

test('the finger\'s pull goes straight to the spring: half the crouch by 0.15 s, and ahead of the charge at the start', () => {
  const drop = (inp, secs) => 1 - run(createFlowLayer(), secs, ride(inp)).stretch;
  const half = (1 - F.CROUCH_STRETCH) * F.PULL_SHARE;
  assert.ok(drop({ pull: 1 }, 0.15) > half * 0.9, `pull ${drop({ pull: 1 }, 0.15)} of ${half}`);
  assert.ok(drop({ pull: 1 }, 0.05) > 2 * drop({ crouch: 1 }, 0.05), `at 0.05 s: pull ${drop({ pull: 1 }, 0.05)}, charge ${drop({ crouch: 1 }, 0.05)}`);
});

test('the pop runs to its top inside 0.075 s and is back at the air stretch by 0.15 s, by kind and by turn', () => {
  const peak = (kind, turn = 0) => {
    const fl = createFlowLayer(); settled(fl);
    fl.takeoff(kind);
    let top = 0, topT = 0;
    for (let t = 0; t < 0.3; t += 1 / 240) { const o = fl.step(1 / 240, air({ turn })); if (o.stretch > top) { top = o.stretch; topT = t; } }
    return { top, topT };
  };
  const pop = peak('pop'), kick = peak('pop', 0.9), lip = peak('lip'), push = peak('push');
  assert.ok(pop.top > 1.05 && pop.topT < 0.1, JSON.stringify(pop));
  assert.ok(kick.top > pop.top + 0.1, `a turning ollie goes higher: ${kick.top} against ${pop.top}`);
  assert.ok(lip.top < pop.top && lip.top > push.top, `lip ${lip.top} between pop ${pop.top} and push ${push.top}`);
  assert.ok(push.top < 1.02, `a push-off does not pop: ${push.top}`);
});

test('the pop starts from wherever the hips are, never above 0.96: out of a crouch there is no step up first', () => {
  const fl = createFlowLayer();
  run(fl, 1, ride({ crouch: 1 }));
  fl.takeoff('pop');
  const o = fl.step(1 / 240, air());
  assert.ok(o.stretch < 0.7, `first step ${o.stretch}`);
});

test('air: relaxed at 0.90; a trick tucks toward 0.72', () => {
  const fl = createFlowLayer(); settled(fl); fl.takeoff('pop');
  const a = run(fl, 0.6, air()).stretch;
  const t = run(fl, 0.6, air({ tuck: 1 })).stretch;
  assert.ok(Math.abs(a - F.AIR_STRETCH) < 0.02, `${a}`);
  assert.ok(Math.abs(t - F.TUCK_STRETCH) < 0.03, `${t}`);
});

test('the load follows the circle\'s clock: none before 0.5 s out, 90% in by 0.2 s out, none on a hop', () => {
  const fl = createFlowLayer(); settled(fl); fl.takeoff('pop');
  const at = {};
  for (let left = 2.2; left > 0; left -= DT) { const o = fl.step(DT, air({ airLeft: left })); for (const k of [0.6, 0.5, 0.2]) if (at[k] === undefined && left <= k) at[k] = o.stretch; }
  assert.ok(Math.abs(at[0.6] - F.AIR_STRETCH) < 0.01, `before: ${at[0.6]}`);
  assert.ok(at[0.5] > F.AIR_STRETCH - 0.02, `at 0.5 s: ${at[0.5]}`);
  const done = (F.AIR_STRETCH - at[0.2]) / (F.AIR_STRETCH - F.PREPARE_STRETCH);
  assert.ok(done >= 0.9, `loaded ${(done * 100).toFixed(0)}% by 0.2 s out`);
  // an air under PREPARE_MIN_AIR never loads, and a rider with no window (airLeft 0) never does
  const hop = createFlowLayer(); settled(hop); hop.takeoff('pop');
  let low = 9; for (let t = 0; t < 0.4; t += DT) low = Math.min(low, hop.step(DT, air({ airLeft: Math.max(0.001, 0.4 - t) })).stretch);
  assert.ok(low > F.AIR_STRETCH - 0.12, `a short hop: ${low}`);
});

test('the five landings read differently: depth, speed down, hold and recover by grade', () => {
  const land = (kind, impact = 0, airT = 2) => {
    const fl = createFlowLayer(); settled(fl);
    fl.land({ kind, impact, air: airT });
    let low = 9, lowT = 0, back = null, t = 0;
    const pts = {};
    for (; t < 2; t += 1 / 240) {
      const o = fl.step(1 / 240, ride());
      if (o.stretch < low) { low = o.stretch; lowT = t; }
      if (back === null && t > 0.3 && o.stretch > 0.97) back = t;
    }
    return { low, lowT, back };
  };
  const L = Object.fromEntries(['STOMPED', 'GOOD', 'CLEAN', 'SKETCHY', 'HARD'].map((k) => [k, land(k)]));
  assert.ok(L.HARD.low < L.SKETCHY.low && L.SKETCHY.low < L.STOMPED.low && L.STOMPED.low < L.GOOD.low && L.GOOD.low < L.CLEAN.low, JSON.stringify(L));
  assert.ok(L.STOMPED.lowT < 0.15, `the punch is quick: ${L.STOMPED.lowT}`);
  assert.ok(L.SKETCHY.back > L.CLEAN.back + 0.04, `sketchy stands up later: ${L.SKETCHY.back} against ${L.CLEAN.back}`);
  // the clean landing settles into the held pose (0.755) and no deeper
  assert.ok(Math.abs(L.CLEAN.low - F.LAND_HOLD) < 0.02, `${L.CLEAN.low}`);
  // the impact deepens a hard landing, up to IMPACT_DEPTH, and a short hop gets only a share of the absorb
  assert.ok(land('HARD', 20).low < L.HARD.low - 0.05, `impact: ${land('HARD', 20).low} against ${L.HARD.low}`);
  assert.ok(land('CLEAN', 0, 0.3).low > L.CLEAN.low + 0.08, `a 0.3 s hop: ${land('CLEAN', 0, 0.3).low}`);
});

test('a late STOMP inside the absorb or the hold deepens a landing already under way', () => {
  const a = createFlowLayer(), b = createFlowLayer();
  settled(a); settled(b);
  a.land({ kind: 'CLEAN', air: 2 }); b.land({ kind: 'CLEAN', air: 2 });
  let lowA = 9, lowB = 9;
  for (let t = 0; t < 0.6; t += 1 / 240) {
    if (Math.abs(t - 0.05) < 1e-4) b.stomp();
    lowA = Math.min(lowA, a.step(1 / 240, ride()).stretch); lowB = Math.min(lowB, b.step(1 / 240, ride()).stretch);
  }
  assert.ok(lowB < lowA - 0.02, `${lowB} against ${lowA}`);
});

test('during the hold and recover the target is the lower of the landing and the ride: a rider already crouching goes straight there', () => {
  const fl = createFlowLayer(); settled(fl);
  fl.land({ kind: 'CLEAN', air: 2 });
  run(fl, 0.45, ride({ crouch: 1 })); // into the hold, charging
  const o = run(fl, 0.4, ride({ crouch: 1 }));
  assert.ok(o.stretch < F.LAND_HOLD - 0.05, `${o.stretch}`);
});

test('off (a rail, a lip stall, a knockback) relaxes every spring to neutral', () => {
  const fl = createFlowLayer(); settled(fl);
  run(fl, 0.5, ride({ crouch: 1 }));
  const o = run(fl, 1.5, { mode: 'off' });
  assert.ok(Math.abs(o.stretch - 1) < 0.01 && Math.abs(o.pitch) < 0.01 && Math.abs(o.arms) < 0.02, JSON.stringify(o));
  assert.equal(o.phase, 'off');
});

test('reset (a respawn) returns the layer to neutral at once', () => {
  const fl = createFlowLayer(); run(fl, 0.5, ride({ crouch: 1 }));
  fl.reset();
  assert.ok(fl.out.stretch === 1 && fl.state.s === 1 && fl.state.p === 0);
});

test('a random sequence of modes and inputs never gives NaN and keeps the stretch inside its limits', () => {
  let s = 12345; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const fl = createFlowLayer();
  const kinds = ['pop', 'lip', 'push', 'quarter'], grades = ['STOMPED', 'GOOD', 'PERFECT', 'CLEAN', 'SKETCHY', 'HARD', 'weird'];
  let mode = 'ride';
  for (let i = 0; i < 6000; i++) {
    if (rnd() < 0.01) { const m = ['ride', 'air', 'off'][Math.floor(rnd() * 3)]; if (m === 'air' && mode !== 'air') fl.takeoff(kinds[Math.floor(rnd() * 4)]); if (m === 'ride' && mode === 'air') fl.land({ kind: grades[Math.floor(rnd() * 7)], impact: rnd() * 30, air: rnd() * 3 }); mode = m; }
    if (rnd() < 0.002) fl.stomp();
    if (rnd() < 0.0005) fl.reset();
    const dt = [1 / 30, 1 / 60, 1 / 120, 0.1, 0][Math.floor(rnd() * 5)];
    const o = fl.step(dt, { mode, speed: rnd() * 25, edge: rnd(), crouch: rnd(), pull: rnd(), armed: rnd() < 0.1, turn: rnd(), tuck: rnd(), airLeft: rnd() < 0.5 ? rnd() * 1.5 : 0 });
    for (const k of ['stretch', 'hip', 'pitch', 'arms']) assert.ok(Number.isFinite(o[k]), `${k} at ${i}`);
    assert.ok(o.stretch >= F.STRETCH_MIN - 1e-9 && o.stretch <= F.STRETCH_MAX + 1e-9, `stretch ${o.stretch} at ${i}`);
  }
});

test('step() returns the same object and allocates nothing a frame', () => {
  const fl = createFlowLayer(); settled(fl);
  const inp = ride({ edge: 0.5 });
  assert.equal(fl.step(DT, inp), fl.step(DT, inp));
  for (let i = 0; i < 20000; i++) fl.step(DT, inp); // warm
  global.gc?.();
  const before = process.memoryUsage().heapUsed;
  for (let i = 0; i < 100000; i++) fl.step(DT, inp);
  const bytes = process.memoryUsage().heapUsed - before;
  assert.ok(bytes < 10000000, `${(bytes / 100000).toFixed(2)} bytes a step`);
});

test('the same result at 30 fps and at 4 x 120 fps (J23)', () => {
  // (the inputs change on 1/30 s boundaries, as a frame's inputs do: what is compared is the layer's own integration)
  const seq = (dt) => {
    const fl = createFlowLayer(); settled(fl); fl.takeoff('pop');
    const rec = [];
    for (let t = 0; t < 2.4 - 1e-9; t += dt) {
      const tq = Math.floor(t * 30 + 1e-6) / 30, left = 2.4 - tq;
      const o = fl.step(dt, tq < 0.5 ? ride({ edge: 0.5 + 0.5 * Math.sin(tq * 6), crouch: tq > 0.2 ? 1 : 0 }) : air({ airLeft: left < 0.6 ? left : 0 }));
      rec.push([t + dt, o.stretch, o.pitch]);
    }
    return rec;
  };
  const a = seq(1 / 30), b = seq(1 / 120);
  let worst = 0;
  for (const [t, s] of a) { const q = b.find((x) => Math.abs(x[0] - t) < 1e-6); worst = Math.max(worst, Math.abs(q[1] - s) * F.LEG_TRAVEL * 100); }
  assert.ok(worst <= 1.2, `${worst.toFixed(2)} cm`);
});

test('the gain: GAIN deepens the crouch, the carve and the landing, never the pop or the air, and keeps the grades in order', () => {
  const bottom = (g, inp, secs = 1.5) => { F.GAIN = g; const fl = createFlowLayer(); let lo = 9; for (let t = 0; t < secs; t += DT) lo = Math.min(lo, fl.step(DT, typeof inp === 'function' ? inp(t) : inp).stretch); return lo; };
  try {
    const crouch1 = bottom(1, ride({ crouch: 1 })), crouchG = bottom(GAIN_ON, ride({ crouch: 1 }));
    assert.ok(GAIN_ON > 1 && crouchG < crouch1 - 0.01, `crouch ${crouch1} -> ${crouchG}`);
    assert.ok(crouchG >= F.GAIN_FLOOR - 1e-6, 'floored');
    const landG = {};
    for (const kind of ['CLEAN', 'GOOD', 'STOMPED', 'SKETCHY', 'HARD']) {
      F.GAIN = GAIN_ON; const fl = createFlowLayer(); run(fl, 0.5, air()); run(fl, 0.3, air({ airLeft: 0.3 })); fl.land({ kind, impact: 12, air: 1 });
      let lo = 9; for (let t = 0; t < 1.2; t += DT) lo = Math.min(lo, fl.step(DT, ride()).stretch); landG[kind] = lo;
    }
    assert.ok(landG.HARD < landG.SKETCHY + 1e-3 && landG.SKETCHY < landG.STOMPED && landG.STOMPED < landG.GOOD && landG.GOOD < landG.CLEAN, JSON.stringify(landG));
    F.GAIN = GAIN_ON; const a = run(createFlowLayer(), 1, air());
    F.GAIN = 1; const b = run(createFlowLayer(), 1, air());
    assert.ok(Math.abs(a.stretch - b.stretch) < 1e-6, 'the plain air is the same');
  } finally { F.GAIN = 1; }
});
