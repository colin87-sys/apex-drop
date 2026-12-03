// Touch gestures: a jump is a deliberate up flick; drifts and diagonal drags are not.
import test from 'node:test';
import assert from 'node:assert/strict';

let NOW = 1000;
globalThis.performance = { now: () => NOW };
const listeners = {};
globalThis.window = { addEventListener: (t, f) => (listeners[t] ||= []).push(f), location: { search: '' } };
globalThis.document = { addEventListener: () => {}, hidden: false };
const { InputController } = await import('../src/input/controls.js');
const target = { closest: () => null };
const fire = (type, x, y, id = 1) =>
  (listeners[type] || []).forEach((f) => f({ type, pointerId: id, clientX: x, clientY: y, pointerType: 'touch', button: 0, target }));

/** One finger: down, then a straight drag of (dx, dy) over `ms`, sampled every 8 ms. Returns what the sim saw. */
function gesture(dx, dy, ms, { hold = 0 } = {}) {
  for (const k of Object.keys(listeners)) delete listeners[k];
  const c = new InputController(null);
  const X = 200;
  const Y = 500;
  fire('pointerdown', X, Y);
  NOW += hold; // finger resting first
  let jumped = false;
  let maxSteer = 0;
  let maxPitch = 0;
  const n = Math.max(1, Math.round(ms / 8));
  for (let i = 1; i <= n; i++) {
    NOW += ms / n;
    fire('pointermove', X + (dx * i) / n, Y + (dy * i) / n);
    const s = c.sample();
    jumped ||= s.jumpPressed;
    maxSteer = Math.max(maxSteer, Math.abs(s.steer));
    maxPitch = Math.max(maxPitch, s.pitch);
  }
  fire('pointerup', X + dx, Y + dy);
  NOW += 500;
  return { jumped, maxSteer, maxPitch };
}

test('T1 a quick up flick jumps', () => {
  for (const [dy, ms] of [[-45, 60], [-60, 100], [-50, 140]]) {
    assert.equal(gesture(0, dy, ms).jumped, true, `flick ${dy}px in ${ms}ms`);
  }
  assert.equal(gesture(12, -55, 90).jumped, true, 'a slightly crooked flick still jumps');
  assert.equal(gesture(0, -50, 80, { hold: 400 }).jumped, true, 'after resting the thumb');
});

test('T2 a slow upward drift while riding does not jump', () => {
  for (const [dx, dy, ms] of [[0, -45, 400], [0, -70, 700], [30, -42, 500]]) {
    assert.equal(gesture(dx, dy, ms).jumped, false, `drift ${dx},${dy} over ${ms}ms jumped`);
  }
});

test('T3 sideways and diagonal flicks are steers (spins and corkscrews in the air), not jumps', () => {
  const side = gesture(60, -10, 80);
  assert.equal(side.jumped, false);
  assert.ok(side.maxSteer >= 0.9);
  const diag = gesture(55, -55, 90);
  assert.equal(diag.jumped, false, 'diagonal flick jumped');
  assert.ok(diag.maxSteer >= 0.9 && diag.maxPitch >= 0.9, 'diagonal reads both axes (spin + off-axis)');
  assert.equal(gesture(55, 55, 90).jumped, false);
});

test('T20 a drag up through a kicker lip stays live as the backflip; off flat snow (ollie) it re-centres', () => {
  for (const kicker of [true, false]) {
    for (const k of Object.keys(listeners)) delete listeners[k];
    const c = new InputController(null);
    fire('pointerdown', 200, 500);
    for (let i = 1; i <= 15; i++) {
      NOW += 8;
      fire('pointermove', 200, 500 - 4 * i); // 60 px up over 120 ms
    }
    c.sample();
    c.reanchorStick(true, kicker);
    const s = c.sample();
    if (kicker) {
      assert.ok(s.prewind, 'prewind not latched');
      assert.ok(s.pitch >= 0.4, `pitch ${s.pitch}`);
      assert.equal(s.steer, 0);
    } else {
      assert.ok(!s.prewind);
      assert.equal(s.pitch, 0);
    }
    fire('pointerup', 200, 440);
    NOW += 500;
  }
});

test('T21 on a jib rail a touch pops when the finger lands (not on release), and the release fires nothing more', () => {
  for (const second of [false, true]) {
    for (const k of Object.keys(listeners)) delete listeners[k];
    const c = new InputController(null);
    if (second) fire('pointerdown', 200, 500, 1); // steering thumb already down
    c.sample();
    c.railTapOnDown = true;
    fire('pointerdown', 600, 400, 2 - (second ? 0 : 1));
    assert.ok(c.sample().tapPressed, `${second ? '2nd' : '1st'} finger: no tap on landing`);
    NOW += 90;
    fire('pointerup', 600, 400, 2 - (second ? 0 : 1));
    assert.ok(!c.sample().tapPressed, 'the release tapped again');
    c.railTapOnDown = false;
    if (second) fire('pointerup', 200, 500, 1);
    NOW += 500;
  }
  // off the rail a tap still fires on release
  for (const k of Object.keys(listeners)) delete listeners[k];
  const c = new InputController(null);
  fire('pointerdown', 600, 400);
  assert.ok(!c.sample().tapPressed);
  NOW += 90;
  fire('pointerup', 600, 400);
  assert.ok(c.sample().tapPressed);
  NOW += 500;
});
