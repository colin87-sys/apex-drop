// Step 5: the gesture recognisers, driven by recorded pointer traces (CSS px, ms), and the control mapping.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRecognizer, flickDirection } from '../src/input/gestures.js';
import { createControl } from '../src/input/control.js';
import { createRider } from '../src/sim/rider.js';
import { POP_ZONES } from '../src/park/zones.js';
import { G, gardenRider } from './garden.mjs';

// A trace is a list of [kind, t, x, y] with kind 'd' (down), 'm' (move), 'u' (up), 'k' (tick only).
function play(trace, { inAir = false, id = 1 } = {}) {
  const rec = createRecognizer({ inAir: () => inAir });
  const out = [];
  const steer = [];
  for (const [kind, t, x, y] of trace) {
    if (kind === 'd') rec.down(id, x, y, t);
    if (kind === 'm') rec.move(id, x, y, t);
    if (kind === 'u') rec.up(id, x, y, t);
    rec.tick(t);
    steer.push(rec.steer);
    out.push(...rec.drain());
  }
  return { events: out.filter((e) => e.type !== 'down' && e.type !== 'up'), steer, rec };
}

// a straight stroke from (x0, y0) by (dx, dy) over ms, sampled every 8 ms (a 120 Hz touch screen)
function stroke(t0, x0, y0, dx, dy, ms) {
  const s = [];
  for (let t = 8; t <= ms; t += 8) s.push(['m', t0 + t, x0 + dx * t / ms, y0 + dy * t / ms]);
  if (ms % 8) s.push(['m', t0 + ms, x0 + dx, y0 + dy]);
  return s;
}

test('tap: down and up within 200 ms, moving under 14 px', () => {
  const { events } = play([['d', 0, 400, 200], ['m', 40, 403, 201], ['m', 80, 405, 199], ['u', 120, 405, 199]]);
  assert.deepEqual(events.map((e) => e.type), ['tap']);
});

test('a long press is not a tap, and neither is a slow drag', () => {
  assert.equal(play([['d', 0, 400, 200], ['k', 150], ['u', 260, 400, 200]]).events.length, 0);
  assert.equal(play([['d', 0, 400, 200], ...stroke(0, 400, 200, 30, 0, 180), ['u', 190, 430, 200]]).events.length, 0);
});

test('flick in each of the eight directions, counted while the finger is still down', () => {
  const dirs = { right: [1, 0], 'down-right': [1, 1], down: [0, 1], 'down-left': [-1, 1], left: [-1, 0], 'up-left': [-1, -1], up: [0, -1], 'up-right': [1, -1] };
  for (const [name, [ux, uy]] of Object.entries(dirs)) {
    const L = 60 / Math.hypot(ux, uy);
    const trace = [['d', 0, 400, 200], ...stroke(0, 400, 200, ux * L, uy * L, 90)];
    const { events } = play(trace);
    assert.deepEqual(events.map((e) => e.type + ':' + e.dir), [`flick:${name}`], name);
    // and it was recognised before the finger lifted
    assert.ok(events[0].t <= 90);
  }
});

test('flick direction sectors are 45 degrees wide', () => {
  assert.equal(flickDirection(10, -3), 'right');
  assert.equal(flickDirection(10, -5), 'up-right');
  assert.equal(flickDirection(-2, -10), 'up');
});

test('one flick per stroke: the next needs the finger to slow down first', () => {
  const t = [['d', 0, 400, 300], ...stroke(0, 400, 300, 0, -120, 120)];
  assert.equal(play(t).events.filter((e) => e.type === 'flick').length, 1);
  // pause, then a second flick
  const t2 = [...t, ['m', 200, 400, 180], ['m', 260, 400, 180], ...stroke(260, 400, 180, 0, 60, 80)];
  assert.deepEqual(play(t2).events.filter((e) => e.type === 'flick').map((e) => e.dir), ['up', 'down']);
});

test('drag steers: (x - anchor) / 70 px with a 6 px dead zone, and the anchor follows past 90 px', () => {
  const { steer } = play([['d', 0, 400, 200], ...stroke(0, 400, 200, 41, 0, 400)]);
  assert.ok(Math.abs(steer[steer.length - 1] - 0.5) < 0.02, `steer ${steer[steer.length - 1]}`);
  const dz = play([['d', 0, 400, 200], ...stroke(0, 400, 200, -5, 0, 300)]).steer;
  assert.equal(dz[dz.length - 1], 0);
  const far = play([['d', 0, 400, 200], ...stroke(0, 400, 200, 200, 0, 1000)]);
  assert.equal(far.steer[far.steer.length - 1], 1);
  // after the anchor followed, coming back 40 px from the far point steers the other way soon
  const back = play([['d', 0, 400, 200], ...stroke(0, 400, 200, 200, 0, 1000), ...stroke(1000, 600, 200, -150, 0, 800)]);
  assert.ok(back.steer[back.steer.length - 1] < 0);
});

test('flick then hold: a hold starts 200 ms after the flick and ends on lift', () => {
  const trace = [['d', 0, 400, 300], ...stroke(0, 400, 300, -60, -60, 80), ['k', 200], ['k', 300], ['u', 500, 340, 240]];
  const { events } = play(trace, { inAir: true });
  assert.deepEqual(events.map((e) => e.type + (e.dir ? ':' + e.dir : '')), ['flick:up-left', 'hold-start', 'hold-end']);
});

test('touching down in the air and staying is a hold; on the snow it is not', () => {
  const trace = [['d', 0, 400, 300], ['k', 100], ['k', 250], ['u', 400, 400, 300]];
  assert.deepEqual(play(trace, { inAir: true }).events.map((e) => e.type), ['hold-start', 'hold-end']);
  assert.deepEqual(play(trace, { inAir: false }).events.map((e) => e.type), []);
});

test('a second finger can tap while the first steers', () => {
  const rec = createRecognizer();
  rec.down(1, 300, 200, 0);
  // a steady drag slower than a flick (0.15 px/ms)
  for (let t = 8; t <= 400; t += 8) rec.move(1, 300 + t * 0.15, 200, t);
  rec.down(2, 700, 200, 410); rec.up(2, 701, 201, 500);
  const ev = rec.drain().filter((e) => e.type === 'tap');
  assert.equal(ev.length, 1);
  assert.ok(rec.steer > 0.5);
});

test('a tap in a gold zone gives a PERFECT POP; elsewhere a plain pop', () => {
  for (const [z, perfect] of [[POP_ZONES.find((p) => p.id === 'K1').pz1 - 1, true], [10 + G, false]]) {
    const r = createRider({ spawn: { x: 0, z, heading: 0 } });
    const queue = [{ type: 'tap', id: 1 }];
    const c = createControl({ drain: () => queue.splice(0), steer: () => 0, holding: () => false });
    r.step(1 / 120, c.input(r));
    const pop = r.events.find((e) => e.type === 'pop');
    assert.ok(pop, 'popped');
    assert.equal(pop.perfect, perfect);
    assert.equal(r.mode, 'AIR');
  }
});

test('flick up pops on the snow; flick down is never a slash (crouch-pop plan); a tap in the air does something visible (TRICK.FILL off)', oldDirector(() => {
  const r = gardenRider();
  const q = [];
  const c = createControl({ drain: () => q.splice(0), steer: () => 0, holding: () => false });
  q.push({ type: 'flick', dir: 'down' });
  r.step(1 / 120, c.input(r));
  const stroke = r.events.some((e) => e.type === 'slash'); // (CROUCH.V2 off: the old flick-down slash)
  assert.equal(stroke, !(CROUCH.V2 && CROUCH.NO_SLASH), 'a flick down slashes only with the crouch plan off');
  if (!stroke) { r.step(1 / 120, { steer: 0, slash: true }); assert.ok(r.events.some((e) => e.type === 'slash'), 'a slash sent straight to the rider still checks'); }
  q.push({ type: 'flick', dir: 'up' });
  r.step(1 / 120, c.input(r));
  assert.equal(r.mode, 'AIR');
  q.push({ type: 'tap' });
  r.step(1 / 120, c.input(r));
  assert.ok(r.events.some((e) => e.type === 'trick-start' && e.kind === 'shifty'), 'shifty');
}));

// ---- trick depth stage 0 (FABLE-TRICK-DEPTH-PLAN section 6.1): pressDir, the rail flick, the 8-way grab, control's
// new fields. All opt-in: without `mode` the recogniser's flicks are today's, and the rider reads none of the fields.
import { grabCellOf } from '../src/input/gestures.js';
import { GESTURE as GS, JIB, CROUCH } from '../src/config.js';
import { oldDirector } from './fill.mjs';

function playMode(trace, mode) {
  let m = mode;
  const rec = createRecognizer({ inAir: () => m === 'AIR', mode: mode ? () => m : null });
  const out = [], dirs = [];
  for (const [kind, t, x, y] of trace) {
    if (kind === 'd') rec.down(1, x, y, t);
    if (kind === 'm') rec.move(1, x, y, t);
    if (kind === 'u') rec.up(1, x, y, t);
    rec.tick(t);
    dirs.push([t, rec.pressDir]);
    out.push(...rec.drain());
  }
  return { events: out.filter((e) => e.type !== 'down' && e.type !== 'up'), dirs, rec };
}
const keep = (t0, x, y, ms) => { const s = []; for (let t = 8; t <= ms; t += 8) s.push(['k', t0 + t, x, y]); return s; };

test('pressDir: down past 30 px and up past 34 px, each after a 120 ms dwell; ends inside 18 px; press stays down-only', () => {
  const down = playMode([['d', 0, 400, 200], ...stroke(0, 400, 200, 0, 40, 200), ...keep(200, 400, 240, 300)]);
  const on = down.dirs.find(([, d]) => d === 'down');
  // 30 px is passed at 150 ms of the 200 ms linear drag; on 120 ms later
  assert.ok(on && on[0] >= 150 + JIB.PRESS_DWELL_MS - 8 && on[0] <= 150 + JIB.PRESS_DWELL_MS + 8, `on at ${on && on[0]}`);
  assert.equal(down.rec.press, true);
  const up = playMode([['d', 0, 400, 200], ...stroke(0, 400, 200, 0, -40, 200), ...keep(200, 400, 160, 300)]);
  assert.equal(up.rec.pressDir, 'up');
  assert.equal(up.rec.press, false, 'press (today\'s field) stays the drag down only');
  // 32 px up is not a nose press (34)
  assert.equal(playMode([['d', 0, 400, 200], ...stroke(0, 400, 200, 0, -32, 200), ...keep(200, 400, 168, 300)]).rec.pressDir, null);
  // a press kept only 100 ms never comes on
  const short = playMode([['d', 0, 400, 200], ...stroke(0, 400, 200, 0, 40, 160), ...keep(160, 400, 240, 100), ...stroke(260, 400, 240, 0, -40, 160)]);
  assert.ok(!short.dirs.some(([, d]) => d), 'no dwell, no press');
  // in and out: back to 20 px stays on, to 15 px ends
  const rel = playMode([['d', 0, 400, 200], ...stroke(0, 400, 200, 0, 40, 200), ...keep(200, 400, 240, 200), ...stroke(400, 400, 240, 0, -20, 300), ...keep(700, 400, 220, 100)]);
  assert.equal(rel.rec.pressDir, 'down');
  const rel2 = playMode([['d', 0, 400, 200], ...stroke(0, 400, 200, 0, 40, 200), ...keep(200, 400, 240, 200), ...stroke(400, 400, 240, 0, -25, 300), ...keep(700, 400, 215, 100)]);
  assert.equal(rel2.rec.pressDir, null);
});

test('a flick carries the press it came from; the pressing finger lifting emits release { dir, ms }', () => {
  const f = playMode([['d', 0, 400, 200], ...stroke(0, 400, 200, 0, 40, 200), ...keep(200, 400, 240, 300), ...stroke(500, 400, 240, 70, 0, 90)], 'RIDE');
  const fl = f.events.find((e) => e.type === 'flick');
  assert.deepEqual([fl.dir, fl.press], ['right', 'down']);
  const r = playMode([['d', 0, 400, 200], ...stroke(0, 400, 200, 0, 40, 200), ...keep(200, 400, 240, 500), ['u', 710, 400, 240]]);
  const re = r.events.find((e) => e.type === 'release');
  assert.equal(re.dir, 'down');
  assert.ok(re.ms >= 400 && re.ms <= 450, `${re.ms}`);
  // no press, no release
  assert.ok(!playMode([['d', 0, 400, 200], ['u', 120, 400, 200]]).events.some((e) => e.type === 'release'));
});

test('on a rail (mode GRIND) a 40 px, 250 ms drag is a stance and a 60 px, 95 ms stroke is a flick; without mode, today\'s', () => {
  for (const [dx, dy] of [[0, -40], [-40, 0], [0, 40], [40, 0]]) {
    const slow = [['d', 0, 400, 200], ...stroke(0, 400, 200, dx, dy, 250), ...keep(250, 400 + dx, 200 + dy, 300)];
    assert.equal(playMode(slow, 'GRIND').events.filter((e) => e.type === 'flick').length, 0, `${dx},${dy} on a rail`);
    const fast = [['d', 0, 400, 200], ...stroke(0, 400, 200, dx * 1.5, dy * 1.5, 95), ['u', 110, 400 + dx * 1.5, 200 + dy * 1.5]];
    assert.equal(playMode(fast, 'GRIND').events.filter((e) => e.type === 'flick').length, 1, `${dx},${dy} flick on a rail`);
  }
  // a 36 px, 140 ms stroke: a flick on the snow and with no mode (today), not on a rail
  const mid = [['d', 0, 400, 200], ...stroke(0, 400, 200, 36, 0, 140), ...keep(140, 436, 200, 200)];
  assert.equal(playMode(mid, null).events.filter((e) => e.type === 'flick').length, 1);
  assert.equal(playMode(mid, 'RIDE').events.filter((e) => e.type === 'flick').length, 1, 'side strokes on the snow are not gated');
  assert.equal(playMode(mid, 'GRIND').events.filter((e) => e.type === 'flick').length, 0);
});

test('the confirm gate: a medium-speed stroke on a rail that stops short is a stance; the same stroke lifted is a flick', () => {
  // 48 px in 120 ms: qualifies (40 in 110) but not fast (40 in 85)
  const s = (lift) => [['d', 0, 400, 200], ...stroke(0, 400, 200, 0, -48, 120), ...(lift ? [['u', 130, 400, 152]] : keep(120, 400, 152, 300))];
  assert.equal(playMode(s(false), 'GRIND').events.filter((e) => e.type === 'flick').length, 0);
  assert.deepEqual(playMode(s(true), 'GRIND').events.filter((e) => e.type === 'flick').map((e) => e.dir), ['up']);
  JIB.FLICK_GATE = false;
  try { assert.equal(playMode(s(false), 'GRIND').events.filter((e) => e.type === 'flick').length, 1, 'the plan\'s speed gate alone'); } finally { JIB.FLICK_GATE = true; }
});

test('from a press, a stroke back to the anchor is not a flick; one that goes on past it is', () => {
  const pressed = [['d', 0, 400, 200], ...stroke(0, 400, 200, 0, 40, 200), ...keep(200, 400, 240, 300)];
  const back = playMode([...pressed, ...stroke(500, 400, 240, 0, -40, 80), ...keep(580, 400, 200, 200)], 'RIDE');
  assert.equal(back.events.filter((e) => e.type === 'flick').length, 0);
  const past = playMode([...pressed, ...stroke(500, 400, 240, 0, -72, 95), ['u', 600, 400, 168]], 'RIDE');
  assert.deepEqual(past.events.filter((e) => e.type === 'flick').map((e) => [e.dir, e.press]), [['up', 'down']]);
});

test('the 8-way grab: inside 28 px only the 4 straight grabs; past it 40 degree diagonals with 8 degrees of hysteresis', () => {
  const at = (deg, len) => [Math.cos(deg * Math.PI / 180) * len, Math.sin(deg * Math.PI / 180) * len];
  assert.equal(grabCellOf(...at(-45, 10)), 'indy');
  assert.equal(grabCellOf(...at(-50, 24)), 'method', 'inside 28 px: the 4-way rule');
  for (const [deg, g] of [[-135, 'nose'], [-45, 'crail'], [135, 'seatbelt'], [45, 'roastbeef'], [-90, 'method'], [90, 'tail'], [180, 'mute'], [0, 'stalefish']]) {
    assert.equal(grabCellOf(...at(deg, 45)), g, `${deg}`);
  }
  // borders: crail is -45 +- 20; the straight method beyond
  assert.equal(grabCellOf(...at(-45 - 19, 45)), 'crail');
  assert.equal(grabCellOf(...at(-45 - 21, 45)), 'method');
  // hysteresis: once crail, it stays to 28 degrees off, then gives way
  assert.equal(grabCellOf(...at(-45 - 27, 45), 'crail'), 'crail');
  assert.equal(grabCellOf(...at(-45 - 29, 45), 'crail'), 'method');
  assert.equal(grabCellOf(...at(-45 - 21, 45), 'method'), 'method');
  // and in px: a diagonal holds down to 24 px
  assert.equal(grabCellOf(...at(-48, 25), 'crail'), 'crail');
  assert.equal(grabCellOf(...at(-48, 25), null), 'method');
});

test('control: the new fields (pressDir, switchUp, butter, preFlick, release, popPress, grabCell); the old ones unchanged', () => {
  const mk = (events, extra = {}) => createControl({ drain: () => events.splice(0), steer: () => 0, pressDir: () => extra.pressDir || null, grabCell: () => extra.grabCell || null, press: () => !!extra.press });
  const rail = { mode: 'GRIND', time: 1, grind: { kind: 'rail' } };
  const i1 = mk([{ type: 'flick', dir: 'down' }]).input(rail);
  assert.deepEqual([i1.switchUp, i1.flipPress, i1.pop], [true, true, false]);
  const i2 = mk([{ type: 'flick', dir: 'right', press: 'down', quiet: true }]).input({ mode: 'RIDE', time: 1 });
  assert.deepEqual([i2.butter, i2.preFlick], ['right', null]);
  const i3 = mk([{ type: 'flick', dir: 'up-left', quiet: true }]).input({ mode: 'RIDE', time: 1 });
  assert.deepEqual([i3.butter, i3.preFlick], [null, 'up-left']);
  const c4 = mk([{ type: 'flick', dir: 'left', quiet: false }]);
  const i4 = c4.input({ mode: 'RIDE', time: 1 });
  assert.equal(i4.preFlick, null, 'a swipe in a run of steering');
  assert.deepEqual(c4.actions.map((a) => a.type), ['carve'], 'the cosmetic carve is still there');
  const i5 = mk([{ type: 'flick', dir: 'up', press: 'down' }]).input({ mode: 'RIDE', time: 1 });
  assert.deepEqual([i5.pop, i5.popPress], [true, 'down']);
  const i6 = mk([{ type: 'release', dir: 'down', ms: 600 }], { pressDir: null }).input({ mode: 'RIDE', time: 1 });
  assert.equal(i6.release, 'down');
  assert.equal(mk([{ type: 'release', dir: 'down' }]).input({ mode: 'AIR', time: 1 }).release, null);
  assert.equal(mk([], { grabCell: 'crail', pressDir: 'up' }).input({ mode: 'AIR', time: 1 }).grabCell, 'crail');
  assert.equal(GS.PRESS_PX, 30);
});

// ---- air plan A1 (FABLE-AIR-CONTROLS-AND-LANDING-PLAN 9.2): a slide down on plain snow is a tail press
test('A1: a 0.5 px/ms down stroke on the snow is the crouch within 150 ms (toPress, no slash), steering or not', () => {
  const run = (pre, zone = true) => {
    const rec = createRecognizer({ inAir: () => false, mode: () => 'RIDE', crouchZone: () => zone }); // (controls plan v3: the crouch zone)
    const ev = [];
    rec.down(1, 600, 200, 0);
    let t = 0, x = 600;
    if (pre) { for (; t < 400; t += 8) { x = 600 + pre * t / 400; rec.move(1, x, 200, t); rec.tick(t); } for (; t < 700; t += 8) { rec.move(1, x, 200, t); rec.tick(t); } }
    const t0 = t;
    let pressAt = -1;
    for (let k = 8; k <= 140; k += 8) { rec.move(1, x, 200 + 70 * k / 140, t0 + k); rec.tick(t0 + k); ev.push(...rec.drain()); if (rec.pressDir === 'down' && pressAt < 0) pressAt = k; }
    for (let k = 148; k <= 800; k += 8) { rec.tick(t0 + k); ev.push(...rec.drain()); }
    return { ev, pressAt, held: rec.pressDir };
  };
  const plain = run(0);
  const f = plain.ev.find((e) => e.type === 'press-kick');
  assert.ok(f && f.dir === 'down' && !plain.ev.some((e) => e.type === 'flick'), 'a press-kick, not a flick');
  assert.ok(plain.pressAt > 0 && plain.pressAt <= 150, `press at ${plain.pressAt} ms`);
  assert.equal(plain.held, 'down', 'kept down: still pressing');
  const c = createControl({ drain: () => [f], steer: () => 0, holding: () => false });
  const inp = c.input({ mode: 'RIDE', time: 0 });
  assert.equal(inp.slash, false); assert.equal(inp.pressKick, true);
  // coin (7 Dec, CROUCH.ANYWHERE): a stroke down is the crouch everywhere, steering or not, in the crouch zone or not (the
  // slash is a flick down that lifts straight off, read by the rider from the quick release)
  const turning = run(60, false); // 60 px right: steer 0.77
  assert.ok(turning.ev.some((e) => e.type === 'press-kick') && turning.held === 'down', 'steering hard: still the crouch');
  const off = run(0, false);
  assert.ok(off.ev.some((e) => e.type === 'press-kick') && off.held === 'down', 'off the zone: the crouch');
});

test('crouch-pop plan: the crouch latch holds on the snow only (onto a rail or tow from the snow, a relaxed thumb ends the down press)', () => {
  for (const after of ['RIDE', 'GRIND']) {
    let mode = 'RIDE', prep = false, t = 0;
    const rec = createRecognizer({ inAir: () => false, mode: () => mode, crouchZone: () => false, wall: () => false, crouching: () => prep, screen: () => ({ w: 390, h: 844 }) });
    rec.down(1, 300, 600, t); t += 16; rec.tick(t);
    for (let k = 1; k <= 12; k++) { t += 8; rec.move(1, 300, 600 + k * 7.5, t); }
    t += 16; rec.tick(t); prep = rec.pressDir === 'down'; // (the rider crouches: r.popPrep, which a lock from the snow leaves set)
    assert.equal(rec.pressDir, 'down', 'a swipe down is a down press');
    mode = after;
    for (let k = 1; k <= 30; k++) { t += 16; rec.move(1, 300, 690 - k * 3, t); rec.tick(t); }
    const latched = CROUCH.V2 && CROUCH.LATCH && after === 'RIDE';
    assert.equal(rec.pressDir, latched ? 'down' : null, `${after}: the thumb back at its anchor`);
  }
});

test('UP_HOLD (coin, 7 Dec): a quick swipe up kept is the held slash (pressDir up, latched); the same swipe lifted is the flick up; on a kicker ramp it pops at once', () => {
  const swipeUp = ({ lift, ramp = false }) => {
    let t = 0;
    const rec = createRecognizer({ inAir: () => false, mode: () => 'RIDE', kickerRun: () => ramp, crouchZone: () => ramp, wall: () => false, crouching: () => false, screen: () => ({ w: 390, h: 844 }) });
    rec.down(1, 300, 600, t); t += 16; rec.tick(t);
    for (let k = 1; k <= 10; k++) { t += 9; rec.move(1, 300, 600 - k * 8, t); } // 80 px in 90 ms
    const ev = [...rec.drain()];
    if (lift) { t += 20; rec.up(1, 300, 520, t); ev.push(...rec.drain()); return { ev, rec }; }
    for (let k = 1; k <= 30; k++) { t += 16; rec.move(1, 300, 520 + Math.min(k, 15), t); rec.tick(t); } // the thumb relaxes 15 px
    ev.push(...rec.drain());
    return { ev, rec };
  };
  const kept = swipeUp({ lift: false });
  if (CROUCH.UP_BRAKE && CROUCH.UP_HOLD) {
    assert.equal(kept.rec.pressDir, 'up', 'kept: the held slash');
    assert.ok(!kept.ev.some((e) => e.type === 'flick'), 'kept: no flick (no pop)');
  }
  const lifted = swipeUp({ lift: true });
  assert.ok(lifted.ev.some((e) => e.type === 'flick' && e.dir === 'up'), 'lifted: the flick up');
  const ramp = swipeUp({ lift: false, ramp: true });
  assert.ok(ramp.ev.some((e) => e.type === 'flick' && e.dir === 'up'), 'on a kicker ramp: the flick up at once');
});
