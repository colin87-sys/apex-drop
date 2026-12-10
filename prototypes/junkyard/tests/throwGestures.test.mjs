// Throw and Hold, the recogniser and the control (PLAN-popular-tricks section 5.1): the right 60% throws (flick, then
// keep circling to wind), the left 40% holds (a stick: swipe, press, tap), never a flick in the air; the hold thumb on a
// rail or wall ride only leans. Traces are CSS px and ms, sampled every 8 ms (a 120 Hz screen).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRecognizer, flickDirection } from '../src/input/gestures.js';
import { createControl } from '../src/input/control.js';
import { CONTROLS, GESTURE } from '../src/config.js';

const SCREEN = () => ({ w: 844, h: 390 });
const TH = [640, 250], HO = [200, 280]; // the right thumb's and the left thumb's rests
const types = (ev) => ev.map((e) => e.type);
const rec = (o = {}) => { const s = { air: o.air ?? true, mode: o.mode || 'AIR' }; const r = createRecognizer({ inAir: () => s.air, mode: () => s.mode, screen: SCREEN }); return { r, s }; };

/** A straight stroke from (x, y) by (dx, dy) over `ms`, from `t0`, finger `id` already down; returns the end time. */
function stroke(r, id, x, y, dx, dy, ms, t0) {
  let t = t0;
  for (; t < t0 + ms; t += 8) { const k = (t - t0 + 8) / ms; r.move(id, x + dx * Math.min(1, k), y + dy * Math.min(1, k), t + 8); r.tick(t + 8); }
  return t0 + ms;
}
/** An arc of `deg` degrees (radius 40) from heading `h0`: turning clockwise on the screen, `ms` long, from the finger's place. */
function arc(r, id, x, y, h0, deg, ms, t0, step = 8) {
  const R = 40, cx = x - R * Math.cos((h0 - 90) * Math.PI / 180), cy = y - R * Math.sin((h0 - 90) * Math.PI / 180);
  let t = t0, last = [x, y];
  for (; t < t0 + ms; t += step) {
    const a = (h0 - 90 + (deg * (t - t0 + step)) / ms) * Math.PI / 180;
    last = [cx + R * Math.cos(a), cy + R * Math.sin(a)];
    r.move(id, last[0], last[1], t + step); r.tick(t + step);
  }
  return { t: t0 + ms, at: last };
}

test('throw side: a 60 px flick right in 90 ms is a flick with side throw; a half circle winds yaw 1, a full circle 2; no second flick while down', () => {
  const { r } = rec();
  r.down(1, TH[0], TH[1], 0);
  const t1 = stroke(r, 1, TH[0], TH[1], 60, 0, 90, 0);
  const ev = r.drain();
  const f = ev.filter((e) => e.type === 'flick');
  assert.equal(f.length, 1);
  assert.equal(f[0].dir, 'right');
  assert.equal(f[0].side, 'throw');
  assert.ok(ev.every((e) => e.side === 'throw'), 'every event carries its side');
  const a = arc(r, 1, TH[0] + 60, TH[1], 0, 180, 500, t1);
  const w = r.drain().filter((e) => e.type === 'wind');
  assert.deepEqual(w.map((e) => [e.axis, e.n]), [['yaw', 1]], 'a half circle: n 1');
  const a2 = arc(r, 1, a.at[0], a.at[1], 180, 180, 500, a.t);
  const ev2 = r.drain();
  assert.deepEqual(ev2.filter((e) => e.type === 'wind').map((e) => e.n), [2], 'a full circle: n 2');
  assert.equal(ev2.filter((e) => e.type === 'flick').length, 0, 'no second flick while the thumb is down');
  assert.deepEqual(r.windAt() && [r.windAt().axis, r.windAt().n], ['yaw', 2]);
  r.up(1, a2.at[0], a2.at[1], a2.t + 8);
  assert.equal(r.windAt(), null);
});

test('throw side: a flick up then a full circle winds pitch 1', () => {
  const { r } = rec();
  r.down(1, TH[0], TH[1], 0);
  const t1 = stroke(r, 1, TH[0], TH[1], 0, -60, 90, 0);
  assert.equal(r.drain().filter((e) => e.type === 'flick')[0].dir, 'up');
  const a = arc(r, 1, TH[0], TH[1] - 60, 270, 360, 900, t1);
  const w = r.drain().filter((e) => e.type === 'wind');
  assert.deepEqual(w.map((e) => [e.axis, e.n]), [['pitch', 1]]);
  assert.ok(a.t > 0);
});

test('throw side: the air sectors are 40 degrees straight and 50 diagonal (two-thumb bot test, 9 Dec: was 60 and 30)', () => {
  const dir = (deg) => flickDirection(Math.cos(deg * Math.PI / 180), Math.sin(deg * Math.PI / 180), CONTROLS.DIAG_SECTOR_AIR);
  assert.equal(dir(15), 'right', '15 degrees off straight right is right');
  assert.equal(dir(-15), 'right');
  assert.equal(dir(19.9), 'right');
  assert.equal(dir(25), 'down-right', 'a diagonal that drifted 20 degrees toward the axis is still the diagonal');
  assert.equal(dir(45), 'down-right');
  assert.equal(dir(-45), 'up-right');
  assert.equal(dir(69), 'down-right');
  assert.equal(dir(71), 'down');
  assert.equal(dir(115 + 20), 'down-left');
  // the same strokes through the recogniser
  for (const [deg, want] of [[15, 'right'], [45, 'down-right'], [-45, 'up-right'], [-15, 'right'], [25, 'down-right']]) {
    const { r } = rec();
    r.down(1, TH[0], TH[1], 0);
    stroke(r, 1, TH[0], TH[1], 70 * Math.cos(deg * Math.PI / 180), 70 * Math.sin(deg * Math.PI / 180), 90, 0);
    assert.equal(r.drain().find((e) => e.type === 'flick').dir, want, `${deg} degrees`);
  }
});

test('hold side: a swipe is a stick (no flick), a quick touch a tap, still 230 ms a press; never a hold; lifting after a stick is stick-up', () => {
  { const { r } = rec();
    r.down(1, HO[0], HO[1], 0);
    stroke(r, 1, HO[0], HO[1], 0, -30, 120, 0);
    for (let t = 128; t <= 168; t += 8) r.tick(t); // (the swipe's direction is read once the thumb stops: CONTROLS.STICK_DIR_PX)
    const ev = r.drain();
    const st = ev.filter((e) => e.type === 'stick');
    assert.deepEqual(st.map((e) => e.dir), ['up']);
    assert.ok(!ev.some((e) => e.type === 'flick'), 'no flick');
    assert.equal(st[0].side, 'hold');
    assert.deepEqual(r.stickAt(), null, 'a picked stick is not offered again');
    for (let t = 176; t < 800; t += 8) r.tick(t);
    r.up(1, HO[0], HO[1] - 30, 800);
    const ev2 = r.drain();
    assert.ok(types(ev2).includes('stick-up'));
    assert.ok(!types(ev2).includes('tap'));
    assert.ok(!types(ev2).includes('hold-start'));
  }
  // (move list check: the stick's diagonals, now 50 degrees wide (two-thumb bot test); a swipe 15 degrees off straight stays straight)
  const at = (deg, d = 30) => [Math.round(d * Math.cos(deg * Math.PI / 180)), Math.round(d * Math.sin(deg * Math.PI / 180))];
  for (const [dx, dy, want] of [[0, 30, 'down'], [-30, 0, 'left'], [30, 0, 'right'], [...at(-45), 'up-right'], [...at(-135), 'up-left'], [...at(45), 'down-right'], [...at(135), 'down-left'],
    [...at(-90 + 15), 'up'], [...at(90 - 15), 'down'], [...at(-15), 'right'], [...at(-45 + 18), 'up-right']]) {
    const { r } = rec();
    r.down(1, HO[0], HO[1], 0);
    stroke(r, 1, HO[0], HO[1], dx, dy, 120, 0);
    for (let t = 128; t <= 168; t += 8) r.tick(t);
    assert.deepEqual(r.drain().filter((e) => e.type === 'stick').map((e) => e.dir), [want], `${dx}, ${dy}`);
  }
  { const { r } = rec();
    r.down(1, HO[0], HO[1], 0);
    assert.deepEqual(r.stickAt(), { x: HO[0], y: HO[1] }, 'the origin of an unpicked stick');
    for (let t = 8; t <= 80; t += 8) r.tick(t);
    r.up(1, HO[0], HO[1], 80);
    const ev = r.drain();
    assert.ok(types(ev).includes('tap'), 'an 80 ms touch is a tap');
    assert.ok(!types(ev).includes('stick'));
  }
  { const { r } = rec();
    r.down(1, HO[0], HO[1], 0);
    const seen = [];
    for (let t = 8; t <= 600; t += 8) { r.tick(t); seen.push(...r.drain()); }
    const st = seen.filter((e) => e.type === 'stick');
    assert.deepEqual(st.map((e) => [e.dir, Math.round(e.t)]), [['press', 224]], 'still 220 ms is a press, once');
    assert.ok(!seen.some((e) => e.type === 'hold-start'), 'never a hold in the air');
  }
});

test('hold side: a thumb down through the take-off never presses and only a quick swipe grabs', () => {
  const air = { v: false };
  const r = createRecognizer({ inAir: () => air.v, mode: () => 'RIDE', screen: SCREEN });
  const quiet = (from) => { const seen = []; for (let t = from; t <= from + 1000; t += 8) { r.tick(t); seen.push(...r.drain()); } return seen; };
  r.down(1, HO[0], HO[1], 0);
  r.drain();
  air.v = true;
  assert.ok(!quiet(8).some((e) => e.type === 'stick'), 'still for a second: nothing');
  // 30 px in the first 150 ms of the air: the origin follows (a thumb relaxing out of the crouch)
  const air2 = { v: false };
  const r2 = createRecognizer({ inAir: () => air2.v, mode: () => 'RIDE', screen: SCREEN });
  r2.down(1, HO[0], HO[1], 0); r2.drain();
  air2.v = true;
  r2.tick(8);
  stroke(r2, 1, HO[0], HO[1], 0, -30, 130, 8);
  let seen = r2.drain();
  for (let t = 140; t < 700; t += 8) { r2.tick(t); seen.push(...r2.drain()); }
  assert.ok(!seen.some((e) => e.type === 'stick'), '30 px in the first 150 ms: nothing');
  // 30 px over 600 ms: a drift, nothing
  const air3 = { v: false };
  const r3 = createRecognizer({ inAir: () => air3.v, mode: () => 'RIDE', screen: SCREEN });
  r3.down(1, HO[0], HO[1], 0); r3.drain();
  air3.v = true;
  r3.tick(8);
  for (let t = 400; t < 800; t += 8) r3.tick(t); // settled past the rest window
  seen = r3.drain();
  const t0 = 800;
  stroke(r3, 1, HO[0], HO[1], 0, -30, 600, t0);
  seen.push(...r3.drain());
  assert.ok(!seen.some((e) => e.type === 'stick'), '30 px over 600 ms: nothing');
  // then 30 px in 100 ms: a stick
  const t1 = 1500;
  stroke(r3, 1, HO[0], HO[1] - 30, 0, -30, 100, t1);
  for (let t = t1 + 108; t <= t1 + 148; t += 8) r3.tick(t);
  assert.deepEqual(r3.drain().filter((e) => e.type === 'stick').map((e) => e.dir), ['up']);
});

test('GRIND: the hold thumb sideways never flicks and keeps its lean; up and down still flick; the throw thumb flicks', () => {
  const { r, s } = rec({ air: false, mode: 'GRIND' });
  r.down(1, HO[0], HO[1], 0);
  stroke(r, 1, HO[0], HO[1], 60, 0, 95, 0);
  const ev = r.drain();
  assert.ok(!ev.some((e) => e.type === 'flick'), 'no flick');
  assert.ok(r.steer > 0.3, `the lean stays (${r.steer})`);
  for (const [dx, dy, want] of [[0, -60, 'up'], [0, 60, 'down']]) {
    const g = rec({ air: false, mode: 'GRIND' });
    g.r.down(1, HO[0], HO[1], 0);
    stroke(g.r, 1, HO[0], HO[1], dx, dy, 80, 0);
    assert.deepEqual(g.r.drain().filter((e) => e.type === 'flick').map((e) => e.dir), [want], want);
  }
  const t = rec({ air: false, mode: 'GRIND' });
  t.r.down(1, TH[0], TH[1], 0);
  stroke(t.r, 1, TH[0], TH[1], 60, 0, 95, 0);
  assert.deepEqual(t.r.drain().filter((e) => e.type === 'flick').map((e) => e.dir), ['right']);
  assert.ok(s);
});

test('CONTROLS.LEFTY mirrors the sides; without a screen, or with THROW off, it is today\'s recogniser', () => {
  CONTROLS.LEFTY = true;
  try {
    const { r } = rec();
    r.down(1, 640, 280, 0); r.down(2, 200, 280, 0);
    const d = r.drain().filter((e) => e.type === 'down');
    assert.deepEqual(d.map((e) => e.side), ['hold', 'throw']);
  } finally { CONTROLS.LEFTY = false; }
  const plain = createRecognizer({ inAir: () => true });
  plain.down(1, 200, 280, 0);
  stroke(plain, 1, 200, 280, 60, 0, 90, 0);
  const ev = plain.drain();
  assert.equal(ev.filter((e) => e.type === 'flick').length, 1, 'a flick from the left, as before');
  assert.ok(ev.every((e) => e.side === undefined));
  CONTROLS.THROW = false;
  try {
    const { r } = rec();
    r.down(1, 200, 280, 0);
    stroke(r, 1, 200, 280, 60, 0, 90, 0);
    const e2 = r.drain();
    assert.equal(e2.filter((e) => e.type === 'flick').length, 1);
    assert.ok(e2.every((e) => e.side === undefined));
  } finally { CONTROLS.THROW = true; }
});

test('control: in the air only the throw thumb flicks; stick, tap and wind become grabTap, grabTap and wind; hold is off; stick-up is passed', () => {
  const q = [];
  const c = createControl({ drain: () => q.splice(0), steer: () => 0, holding: () => true, throwOn: () => true });
  const air = { mode: 'AIR', time: 1 };
  q.push({ type: 'flick', dir: 'right', side: 'throw' }, { type: 'flick', dir: 'left', side: 'hold' });
  let i = c.input(air);
  assert.equal(i.flick, 'right');
  assert.equal(i.throwMode, true);
  assert.equal(i.hold, false, 'no hold in the air');
  q.push({ type: 'stick', dir: 'up', side: 'hold' });
  // (slice 2) every grab pick carries the thumb it came from: the other thumb's tap is the second hand
  assert.deepEqual(c.input(air).grabTap, { stick: 'up', side: 'hold' });
  q.push({ type: 'tap', x: 100, y: 100, t: 5000 });
  assert.deepEqual(c.input(air).grabTap, { stick: 'tap', side: 'throw' }, 'a tap with no side is the throw thumb\'s');
  q.push({ type: 'tap', x: 100, y: 100, t: 9000, side: 'hold' });
  assert.deepEqual(c.input(air).grabTap, { stick: 'tap', side: 'hold' });
  // (slice 2) the still throw thumb: `still` and `stillUp`, one step each
  q.push({ type: 'still' });
  i = c.input(air); assert.equal(i.still, true); assert.equal(i.stillUp, false);
  q.push({ type: 'still-up' });
  i = c.input(air); assert.equal(i.still, false); assert.equal(i.stillUp, true);
  assert.equal(c.input(air).stillUp, false);
  q.push({ type: 'wind', axis: 'yaw', n: 1 }, { type: 'wind', axis: 'pitch', n: 1 });
  assert.deepEqual(c.input(air).wind, ['yaw', 'pitch']);
  q.push({ type: 'stick-up' });
  assert.equal(c.input(air).stickUp, true);
  assert.equal(c.input(air).stickUp, false);
  // without throwOn in the source it is today's control
  const c2 = createControl({ drain: () => q.splice(0), steer: () => 0, holding: () => true });
  q.push({ type: 'flick', dir: 'left', side: 'hold' });
  assert.equal(c2.input(air).flick, 'left');
  assert.ok(!('throwMode' in c2.input(air)));
});

test('control: on the snow a hold-side side flick is no pre-wind, a throw-side one is', () => {
  const q = [];
  const c = createControl({ drain: () => q.splice(0), steer: () => 0, holding: () => false, throwOn: () => true });
  const snow = { mode: 'RIDE', time: 1 };
  q.push({ type: 'flick', dir: 'right', side: 'hold', quiet: true });
  assert.equal(c.input(snow).preFlick, null);
  q.push({ type: 'flick', dir: 'right', side: 'throw', quiet: true });
  assert.equal(c.input(snow).preFlick, 'right');
  assert.ok(GESTURE.FLICK_PX > 0);
});

test('throw side: a thumb kept down from a pop up on the snow can still throw a spin in the air (coin, 8 Dec)', () => {
  const { r, s } = rec({ air: false, mode: 'RIDE' });
  r.down(1, TH[0], TH[1], 0);
  let t = stroke(r, 1, TH[0], TH[1], 0, -80, 90, 0); // the pop
  assert.equal(r.drain().filter((e) => e.type === 'flick')[0].dir, 'up');
  for (let k = 0; k < 20; k++) { t += 8; r.tick(t); } // kept still
  s.air = true; s.mode = 'AIR';
  for (let k = 0; k < 20; k++) { t += 8; r.tick(t); }
  t = stroke(r, 1, TH[0], TH[1] - 80, 80, 0, 90, t);
  const f = r.drain().filter((e) => e.type === 'flick');
  assert.deepEqual(f.map((e) => e.dir), ['right'], 'the swipe right is a throw, not a wind of the pop');
  // and a diagonal pop (a pop into a spin) still winds
  const { r: r2, s: s2 } = rec({ air: false, mode: 'RIDE' });
  r2.down(1, TH[0], TH[1], 0);
  stroke(r2, 1, TH[0], TH[1], 60, -60, 90, 0);
  assert.equal(r2.drain().filter((e) => e.type === 'flick')[0].dir, 'up-right');
  s2.air = true;
  assert.ok(r2.windAt(), 'the diagonal pop winds in the air');
});

test('throw side: on a kicker\'s run a swipe up 28 degrees off the vertical is a plain pop; a clear diagonal (45) still pops into a spin', () => {
  for (const [deg, want] of [[28, 'up'], [-28, 'up'], [45, 'up-right'], [-45, 'up-left']]) {
    const s = { air: false, mode: 'RIDE' };
    const r = createRecognizer({ inAir: () => s.air, mode: () => s.mode, screen: SCREEN, crouchZone: () => true });
    r.down(1, TH[0], TH[1], 0);
    const a = (-90 + deg) * Math.PI / 180;
    stroke(r, 1, TH[0], TH[1], 80 * Math.cos(a), 80 * Math.sin(a), 90, 0);
    const f = r.drain().filter((e) => e.type === 'flick');
    assert.equal(f[0] && f[0].dir, want, `${deg} deg`);
  }
});
