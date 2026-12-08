// Control review stage C1 (FABLE-CONTROL-SCHEME-REVIEW 3.1, 3.6, 4.1, 4.2, 6.2): the take-off. Part one plays
// simulated thumbs (tests/thumb.mjs: bowed, imprecise strokes) into the recogniser and control.js: the duck, the
// swiped pop and its direction, the steer split. Part two drives the real rider off a mountain kicker (WRC): the
// carve set, the flat base, HARDWAY, the charged duck, the pop's direction starting the spin at the lip, and that
// the carve inside the set zone bends the line very little.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createThumb, mulberry32, ERR, IDEAL } from './thumb.mjs';
import { createRider, MAGNET_ENTRIES, popZoneAt } from '../src/sim/rider.js';
import { SET, CROUCH } from '../src/config.js';

// ---- part one: thumbs into control.js

function row(name, runs, fn, need = 19) {
  test(`touch row ${name}: ${need} of ${runs} or better`, (tc) => {
    let ok = 0; const bad = [];
    for (let i = 0; i < runs; i++) {
      const res = fn(4000 + i * 7919 + name.length);
      if (res === true) ok++; else bad.push(`${i}: ${res}`);
    }
    tc.diagnostic(`${name}: ${ok}/${runs}${bad.length ? `; failed ${bad.slice(0, 3).join(' | ')}` : ''}`);
    assert.ok(ok >= need, `${name}: ${ok}/${runs}: ${bad.join(' | ')}`);
  });
}
function rig(seed, { kickerRun = true, setZone = false } = {}) {
  const rnd = mulberry32(seed);
  const pops = [];
  const h = createThumb({ mode: 'RIDE', rnd, onFrame(input, hh) { if (input.pop) { pops.push({ dir: input.popDir, press: input.popPress, t: hh.t }); hh.mode = 'AIR'; } } });
  h.rider.kickerRun = kickerRun; h.rider.setZone = setZone;
  const R = (a, b) => a + (b - a) * rnd();
  return { h, pops, rnd, R };
}

row('duck-swipe-up-right', 20, (seed) => {
  const { h, pops, R } = rig(seed);
  const f = h.slide(90, { len: 40, ms: 200, keep: 600 });
  const press = h.frames[h.frames.length - 1].input.pressDir;
  if (press !== 'down') return `duck read as ${press}`;
  h.flick(-90 + 40 + R(-8, 8), { f, len: 72 * R(0.9, 1.1), ms: 95 * R(0.85, 1.15) });
  h.run(100);
  if (pops.length !== 1) return `${pops.length} pops`;
  return pops[0].dir === 'up-right' || `pop dir ${pops[0].dir}`;
});

row('duck-swipe-up-left', 20, (seed) => {
  const { h, pops, R } = rig(seed, { kickerRun: false }); // out of a duck anywhere
  const f = h.slide(90, { len: 40, ms: 200, keep: 400 });
  h.flick(-90 - 40 + R(-8, 8), { f, len: 72 * R(0.9, 1.1), ms: 95 * R(0.85, 1.15) });
  h.run(100);
  if (pops.length !== 1) return `${pops.length} pops`;
  return pops[0].dir === 'up-left' || `pop dir ${pops[0].dir}`;
});

row('swipe-up-off-line', 20, (seed) => {
  const { h, pops, R } = rig(seed);
  h.flick(IDEAL.up + (R(0, 1) < 0.5 ? -12 : 12), { bow: 4 });
  h.run(100);
  if (pops.length !== 1) return `${pops.length} pops`;
  return pops[0].dir == null || `a straight pop turned into ${pops[0].dir}`;
}, 20);

row('swipe-up-right-on-the-run', 20, (seed) => {
  const { h, pops, R } = rig(seed);
  h.flick(IDEAL['up-right'] + R(-ERR['up-right'] * 0.6, ERR['up-right'] * 0.6));
  h.run(100);
  if (pops.length !== 1) return `${pops.length} pops`;
  return pops[0].dir === 'up-right' || `pop dir ${pops[0].dir}`;
});

row('tap-still-pops', 20, (seed) => {
  const { h, pops } = rig(seed);
  h.tap();
  h.run(60);
  return (pops.length === 1 && !pops[0].dir) || `${pops.length} pops`;
}, 20);

row('diagonal-off-a-kicker-is-no-pop', 20, (seed) => {
  const { h, pops, R } = rig(seed, { kickerRun: false });
  h.flick(IDEAL['up-right'] + R(-10, 10));
  h.run(100);
  return pops.length === 0 || `${pops.length} pops`;
}, 20);

row('never-ducking-flick-up-pops', 20, (seed) => {
  const { h, pops, R } = rig(seed);
  h.flick(IDEAL.up + R(-8, 8));
  h.run(100);
  return (pops.length === 1 && !pops[0].press) || `${pops.length} pops, press ${pops[0] && pops[0].press}`;
}, 20);

test('the set zone halves the finger steering; the lean is reported whole; the air is untouched', () => {
  for (const zone of [false, true]) {
    const { h } = rig(1, { setZone: zone });
    h.slide(0, { len: 49, ms: 700, keep: 200 }); // a slow drag 49 px right of the anchor: a lean of (49 - 6) / 70
    const inp = h.frames[h.frames.length - 1].input;
    assert.ok(inp.lean > 0.5, `lean ${inp.lean}`);
    assert.ok(Math.abs(inp.steer - inp.lean * (zone ? SET.STEER_SCALE : 1)) < 1e-9, `zone ${zone}: steer ${inp.steer} lean ${inp.lean}`);
    h.mode = 'AIR'; h.run(40);
    const air = h.frames[h.frames.length - 1].input;
    assert.equal(air.steer, air.lean, 'in the air the steer is whole');
  }
});

// ---- part two: the real rider off WRC (a mountain kicker: gold zone 1.0 s in, about 2.3 s of air)

const DT = 1 / 120;
const K = MAGNET_ENTRIES.find((q) => q.id === 'WRC');
/**
 * Ride WRC from 14 m up its run at 15 m/s. `lean(t, r)` is the finger's lean; inside the set zone the steer is
 * lean * STEER_SCALE (what control.js sends). `duck(t)`: hold a drag down. Pops in the gold zone (or `popAt` s),
 * with `popDir`. `flick` [dir, s after the take-off], held `hold` s. Returns the take-off event, the tricks' events,
 * the landing and the heading change over the set zone.
 */
function ride({ lean = () => 0, duck = () => false, pop = true, popDir = null, flick = null, hold = 0, T = 6 } = {}) {
  const r = createRider({ spawn: { x: K.x - Math.sin(K.dir) * 14, z: K.z - Math.cos(K.dir) * 14, heading: K.dir } });
  r.speed = 15;
  const ev = [];
  let popped = false, tk = null, h0 = null, h1 = null;
  for (let t = 0; t < T; t += DT) {
    const l = lean(t, r);
    const inp = { steer: r.setZone ? l * SET.STEER_SCALE : l, lean: l, pressDir: duck(t) ? 'down' : null };
    if (pop && !popped && r.mode === 'RIDE' && (typeof pop === 'number' ? t >= pop : popZoneAt(r.x, r.z))) { inp.pop = true; inp.popDir = popDir; popped = true; }
    if (r.mode === 'RIDE' && r.setZone && h0 === null) h0 = r.heading;
    if (r.mode === 'RIDE') h1 = r.heading;
    if (tk && flick && r.time - tk.t >= flick[1] - 1e-9 && !flick.done) { inp.flick = flick[0]; flick.done = true; }
    if (tk && flick && flick.done && r.time - tk.t < flick[1] + hold) inp.hold = true;
    r.step(DT, inp);
    for (const e of r.events) { ev.push(e); if (e.type === 'takeoff' && !tk) tk = e; }
    r.events.length = 0;
    if (tk && ev.some((e) => e.type === 'land')) break;
  }
  const starts = ev.filter((e) => e.type === 'trick-start');
  const land = ev.find((e) => e.type === 'land');
  return { tk, starts, land, ev, turn: h0 === null ? 0 : Math.abs(h1 - h0) * (180 / Math.PI) };
}

test('WRC with no input: a PERFECT POP, a flat base, and the game rides as before', () => {
  const { tk, land } = ride();
  assert.equal(tk.kind, 'perfect-pop');
  assert.equal(tk.from, 'WRC');
  assert.ok(tk.set.flat && !tk.set.carve && !tk.set.loaded);
  assert.ok(land, 'landed');
});

test('carve-set: lean into the lip the way of the spin, duck, PERFECT POP, flick at once, keep: WOUND and 900 or more', () => {
  // (animation plan A1: the top tier needs the duck's charge; without it the same take-off is SET)
  assert.equal(ride({ lean: () => 0.4, flick: ['right', 0.05], hold: 2.0 }).starts[0].tier, 'SET');
  const { tk, starts, land } = ride({ lean: () => 0.4, duck: (t) => t > 0.3 && t < 1.0, flick: ['right', 0.05], hold: 2.0 });
  assert.equal(tk.set.carve, 1);
  assert.equal(starts[0].tier, 'WOUND');
  const spin = land.tricks.find((t) => t.family === 'spin');
  assert.ok(spin, land.tricks.map((t) => t.name).join());
  // (active-reload A2: the held spin ends at the descent, 0.55 s before touchdown; spin pace about 350 deg/s: 540 on this air, was 900)
  assert.ok(Number(spin.name.match(/(\d+)$/)[1]) >= 540, spin.name);
  assert.notEqual(land.grade, 'SKETCHY');
});

test('normal play: no carve, PERFECT POP, flick at once: SET, as big as before the tiers on this air', () => {
  const { starts, land } = ride({ flick: ['left', 0.05], hold: 2.0 });
  assert.equal(starts[0].tier, 'SET');
  const spin = land.tricks.find((t) => t.family === 'spin');
  assert.ok(Number(spin.name.match(/(\d+)$/)[1]) >= 720, spin.name); // (spin pace about 350 deg/s; was 900)
});

test('hardway: lean left, spin right: HARDWAY, a point down', () => {
  const { starts, land } = ride({ lean: () => -0.4, flick: ['right', 0.05], hold: 2.0 });
  assert.equal(starts[0].tier, 'POPPED');
  assert.match(starts[0].name, /^HARDWAY BS/);
  assert.ok(land.tricks.some((t) => t.hard));
});

test('late-flick: no pop, a flick 0.6 s into the air: LATE, 360 at most', () => {
  const { tk, starts, land } = ride({ pop: false, lean: () => 0.18, flick: ['left', 0.6], hold: 2.0 });
  assert.equal(tk.kind, 'lip');
  assert.equal(starts[0].tier, 'LATE');
  const spin = land.tricks.find((t) => t.family === 'spin');
  assert.ok(Number(spin.name.match(/(\d+)$/)[1]) <= 360, spin.name);
});

test('the flat base powers flips: no lean, duck, PERFECT POP, flick up, keep: WOUND, a flip or more', () => {
  assert.equal(ride({ flick: ['up', 0.05], hold: 2.2 }).starts[0].tier, 'SET'); // (A1: no duck, no top tier)
  const { starts, land } = ride({ duck: (t) => t > 0.3 && t < 1.0, flick: ['up', 0.05], hold: 2.2 });
  assert.equal(starts[0].tier, 'WOUND');
  assert.ok(land.tricks.some((t) => /BACKFLIP|FRONTFLIP|DOUBLE|TRIPLE/.test(t.name)), land.tricks.map((t) => t.name).join()); // (flip pace about 350 deg/s: one flip on this air, was a double)
});

test('the duck charges: on the kicker a little higher and a loaded set; off it a higher pop that counts like a PERFECT POP', () => {
  // in WRC's gold zone: the duck loads the set and (animation plan A1) adds up to SET.CHARGE_GAIN_KICKER to the pop
  const plain = ride({ flick: ['left', 0.05] });
  const duck = ride({ duck: (t) => t > 0.3 && t < 1.0, flick: ['left', 0.05] });
  assert.equal(duck.tk.set.loaded, true);
  assert.equal(plain.tk.set.loaded, false);
  const gain = duck.tk.vy - plain.tk.vy;
  // (coin, 7 Dec: the duck is also a tuck down the run-in, up to CROUCH.GOV_CAP x the design speed, so a little more again: under 15%)
  assert.ok(gain > 0 && gain < 0.15 * plain.tk.vy, `a little higher on a kicker: ${duck.tk.vy} vs ${plain.tk.vy}`);
  // 14 m short of the run, on plain snow: the charged pop goes up to 1 + CHARGE_GAIN higher and gives the pop point
  const flatPlain = ride({ pop: 0.6, flick: ['left', 0.05] });
  const flatDuck = ride({ pop: 0.6, duck: (t) => t > 0.0 && t < 0.6, flick: ['left', 0.05] });
  assert.equal(flatPlain.tk.kind, 'pop');
  assert.equal(flatPlain.starts[0].tier, 'POPPED'); // thrown only
  assert.equal(flatDuck.starts[0].tier, 'SET'); // thrown + the charged pop
  // (crouch-pop plan: on plain snow the charged crouch pop is a small ollie, OLLIE_UP 3.6 against the tap's 3.0, not 1.9 times it: a full
  // crouch is 0.6 m/s above a tap, not over 1 m/s. CONTEXT_POP off: the old gap, over 1)
  assert.ok(flatDuck.tk.vy > flatPlain.tk.vy + (CROUCH.V2 && CROUCH.CONTEXT_POP ? 0.4 : 1), `charged ${flatDuck.tk.vy.toFixed(2)} vs ${flatPlain.tk.vy.toFixed(2)}`);
  // a short duck (under SET.CHARGE_POINT) does not load
  const short = ride({ pop: 0.6, duck: (t) => t > 0.4 && t < 0.6 });
  assert.equal(short.tk.set.loaded, false);
});

test('the pop direction starts the spin at the lip, in that direction', () => {
  for (const [dir, side] of [['up-right', 'BS'], ['up-left', 'FS']]) {
    const { tk, starts, ev } = ride({ popDir: dir, hold: 0 });
    assert.equal(tk.set.dir, dir.includes('left') ? 'left' : 'right');
    assert.ok(starts.length >= 1, 'a trick');
    assert.ok(starts[0].name.startsWith(side), starts[0].name);
    const i = ev.indexOf(tk), j = ev.indexOf(starts[0]);
    assert.ok(j > i && starts[0].t - tk.t < 1e-9, 'started at the take-off');
  }
});

test('carve-steer-is-small: the carve in the set zone turns the rider under 8 degrees', () => {
  const { turn, land, tk } = ride({ lean: () => 0.3, pop: true });
  assert.ok(turn < 8, `turned ${turn.toFixed(1)} degrees`);
  assert.equal(tk.set.carve, 1);
  assert.ok(land);
});

test('reading the approach: a 0.2 s steering swipe is not a carve; a kept lean is; a wobble is no flat base, a twitch keeps it', () => {
  const at = (lean) => {
    const r = createRider({ spawn: { x: K.x - Math.sin(K.dir) * 40, z: K.z - Math.cos(K.dir) * 40, heading: K.dir } });
    r.speed = 12;
    for (let t = 0; t < 0.6; t += DT) r.step(DT, { steer: 0, lean: lean(t) });
    return r.setView();
  };
  assert.equal(at((t) => (t > 0.35 && t < 0.55 ? 1 : 0)).carve, 0, 'a 0.2 s swipe');
  assert.equal(at(() => -0.3).carve, -1, 'a kept lean left');
  assert.equal(at(() => 0.05).flat, true, 'flat');
  // active-reload A2: past FLAT_PEAK spoils the flat base only for FLAT_STROKE (0.2 s) or more in one stroke, so a
  // buffered flick's swipe keeps it
  assert.equal(at((t) => (t > 0.4 && t < 0.45 ? 0.5 : 0)).flat, true, 'a 0.05 s twitch keeps the flat base');
  const wob = at((t) => (t > 0.3 && t < 0.55 ? 0.5 * Math.sign(Math.sin(t * 60)) : 0));
  assert.equal(wob.flat, false, 'a 0.25 s wobble past FLAT_PEAK spoils the flat base');
  assert.equal(wob.carve, 0);
});
