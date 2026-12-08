// "A duck you can see always pops when the thumb lifts or flicks up" (plan: make duck and pop never miss).
// Seven thumb movements a player calls duck then pop gave no pop (rows 1 to 7 of the plan); each is a test here,
// marked `todo` (a known failure) until the PR that fixes it flips it. The first block is what must keep working.
// Replays go through the real recogniser, control and rider on Glacier (tests/popHarness.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { CROUCH } from '../src/config.js';
import { run, duck, stroke, kickerRuns, kickerDuck, groundAt, X, Y } from './popHarness.mjs';

const KNOWN = process.env.POP_ALL ? false : true; // POP_ALL=1: run the known failures as real failures (tools/pop-check.mjs)
const row = (name, fn, fixedBy) => test(name, { todo: KNOWN && fixedBy ? `fixed by ${fixedBy}` : false }, fn);
const kickers = kickerRuns(3);

test('works today: a duck held 300 ms pops once at the lift, at 30 and 60 frames a second', () => {
  for (const fps of [30, 60]) assert.equal(duck({ hold: 300, fps }).pops.length, 1, `${fps} fps`);
});
test('works today: letting go 20 to 300 ms before a lip pops it (every kicker tried)', () => {
  assert.ok(kickers.length >= 3, 'three kickers');
  for (const kr of kickers) for (const off of [-300, -150, -60, -20]) assert.ok(kickerDuck(kr, off).pops.length > 0, `${kr.k.id} at ${off} ms`);
});
test('works today: steering alone is no crouch and no pop (slow S turns, a fast slash, a thumb drifting low)', () => {
  const sway = (A, P, T, drift = 0) => { const s = [[200, 'down', 1, X, Y]]; for (let t = 8; t <= T; t += 8) s.push([200 + t, 'move', 1, X + A * Math.sin((2 * Math.PI * t) / P), Y + drift * t / T]); s.push([200 + T + 8, 'up', 1, X, Y + drift]); return s; };
  for (const s of [sway(40, 900, 3000), sway(25, 500, 2500), sway(30, 800, 3000, 40), sway(55, 400, 2500)]) {
    const o = run(s, { dur: 3600 });
    assert.equal(o.pops.length, 0, 'no pop'); assert.equal(o.ducked, false, 'no crouch');
  }
});

test('row 1: ducks on a kicker run and lets go 20 to 160 ms after the lip: the late pop (12 of 12 kickers missed)', () => {
  for (const kr of kickers) for (const off of [20, 60, 100, 160]) assert.ok(kickerDuck(kr, off).pops.length > 0, `${kr.k.id} at +${off} ms`);
});

test('row 2: a bump throws the rider; the thumb lifts 100 ms before touchdown on open snow: the lift is kept and pops on touchdown', () => {
  // (the bump: the rider is lifted 20 cm at 640 ms and the snow is brought back up under it `air` ms later, as a roller
  // that threw the rider would; the thumb lifts 100 ms before that touchdown, or 270 ms before it)
  const play = (lift) => {
    let thrown = false, air = false;
    const s = [[200, 'down', 1, X, Y], ...stroke(1, X, Y, X, Y + 70, 200, 280), [lift, 'up', 1, X, Y + 70]];
    return run(s, { dur: 2200, hook: (t, r) => {
      if (!thrown && t >= 640 && r.mode === 'RIDE') { thrown = true; r.vy = 0; r.y += 0.3; }
      if (r.mode === 'AIR') air = true;
      if (thrown && t >= 640 + 300 && r.mode === 'AIR') r.y = groundAt(r.x, r.z) - 0.5; // touchdown at 940 ms
    } });
  };
  const a = play(840);
  assert.ok(a.modes.has('AIR'), 'the bump took the rider into the air');
  assert.ok(a.pops.length > 0 && a.pops[0].t >= 900, `a pop on touchdown (${a.pops[0]?.t})`);
  assert.equal(play(680).pops.length, 0, 'a lift 270 ms before touchdown is outside the window: no pop, as today');
});

test('row 3: a quick duck (swipe down, lift 60 to 140 ms after the stroke) pops', () => {
  for (const hold of [60, 80, 100, 120, 140]) assert.ok(duck({ hold, fps: 60 }).pops.length > 0, `lift ${hold} ms after the stroke`);
});

test('row 4: the left thumb is already resting; the right thumb ducks and lets go: a duck and a pop, no brake slash', () => {
  const o = duck({ hold: 400, pre: [[50, 'down', 9, 80, 650]] });
  assert.ok(o.pops.length > 0 && o.slash === 0, `pops ${o.pops.length} slash ${o.slash}`);
});

test('row 5: a pop thumb kept down through the air and the landing ducks again and lifts: it pops', () => {
  const s = [[200, 'down', 1, X, Y], ...stroke(1, X, Y, X, Y + 90, 200, 280), ...stroke(1, X, Y + 90, X, Y - 60, 680, 760)];
  const first = run(s, { dur: 3000 });
  assert.ok(first.pops.length >= 1, 'the first pop');
  let land = null;
  for (let d = 800; d < 3000; d += 20) { const q = run(s, { dur: d }); if (q.pops.length && q.r.mode === 'RIDE') { land = d; break; } }
  assert.ok(land, 'it landed');
  const t = land + 200;
  const s2 = [...s, ...stroke(1, X, Y - 60, X, Y + 30, t, t + 80), [t + 480, 'up', 1, X, Y + 30]];
  assert.ok(run(s2, { dur: t + 900 }).pops.length >= 2, 'a second pop at the lift');
});

test('row 6: ducks, swipes up 30 to 70 px and keeps the thumb on the glass: it pops at the swipe, not 0.5 s later', () => {
  for (const U of [30, 50, 70]) {
    const s = [[200, 'down', 1, X, Y], ...stroke(1, X, Y, X, Y + 90, 200, 280), ...stroke(1, X, Y + 90, X, Y + 90 - U, 680, 760), [1260, 'up', 1, X, Y + 90 - U]];
    const o = run(s, { dur: 1500 });
    assert.ok(o.pops.length > 0 && o.pops[0].t < 1000, `${U} px: first pop at ${o.pops[0]?.t} ms`);
  }
});

test('row 7: a shallow duck (45 px), the thumb relaxes 30 px back up, pauses 50 ms and lifts: it pops', () => {
  assert.ok(duck({ depth: 45, hold: 400, roll: 30, rollMs: 30, pause: 50 }).pops.length > 0);
});

// the missed-input log (src/input/inputlog.js, ?inputlog=1): a verdict and a reason for every crouch, and no effect on play
test('the missed-input log names the reason for each drop and calls a clean duck a pop', () => {
  const v = (o) => o.verdicts;
  assert.deepEqual(v(duck({ hold: 400, log: true })), ['pop']);
  assert.deepEqual(v(duck({ hold: 0, log: true })), ['DROPPED too-short']);
  assert.deepEqual(v(kickerDuck(kickers[0], 300, { log: true })), ['DROPPED airborne']);
  assert.deepEqual(v(duck({ hold: 400, pre: [[50, 'down', 9, 80, 650]], log: true })), ['pop'], 'a duck by the second thumb pops');
  assert.deepEqual(v(duck({ hold: 400, end: 'cancel', log: true })), ['pop'], 'a cancelled touch is a lift');
  CROUCH.CANCEL_LIFT = false;
  try { assert.deepEqual(v(duck({ hold: 400, end: 'cancel', log: true })), ['DROPPED cancelled']); } finally { CROUCH.CANCEL_LIFT = true; }
  assert.deepEqual(v(duck({ depth: 45, hold: 400, roll: 40, rollMs: 600, pause: 300, log: true })), ['stood-up'], 'a slow slide back stands up quietly');
});
test('the log changes nothing: the same pops, slashes and take-offs with it on and off', () => {
  const sig = (o) => JSON.stringify([o.pops, o.slash, o.takeoffs, o.ducked]);
  for (const a of [{ hold: 400 }, { hold: 100 }, { hold: 400, pre: [[50, 'down', 9, 80, 650]] }, { hold: 400, end: 'cancel' }])
    assert.equal(sig(duck({ ...a, log: true })), sig(duck(a)));
  assert.equal(sig(kickerDuck(kickers[0], -60, { log: true })), sig(kickerDuck(kickers[0], -60)));
});
test('a dropped touch carries its samples, which replay as a fixture', async () => {
  const { fixtureScript } = await import('./popHarness.mjs');
  const o = duck({ hold: 0, log: true });
  const { ilog } = await import('./popHarness.mjs');
  const e = ilog.verdicts.at(-1);
  assert.ok(e.samples && e.samples.length > 8, 'samples kept');
  assert.equal(run(fixtureScript(e.samples), { dur: 1600 }).pops.length, o.pops.length, 'the replay drops it the same way');
});

// rule E and F: the other thumb, the second thumb while one crouches, and the system taking the touch
test('rule E: a second thumb stroking down while the first is crouched is ignored: one crouch, one pop, no slash', () => {
  const s = [[200, 'down', 1, X, Y], ...stroke(1, X, Y, X, Y + 70, 200, 280), [300, 'down', 2, 60, 600], ...stroke(2, 60, 600, 60, 670, 300, 380), [640, 'up', 2, 60, 670], [900, 'up', 1, X, Y + 70]];
  const o = run(s);
  assert.equal(o.slash, 0, 'no slash');
  assert.equal(o.pops.length, 1, 'one pop');
});
test('rule E: a thumb resting still while the other thumb taps and flicks causes no crouch', () => {
  const s = [[100, 'down', 9, 80, 650], [300, 'down', 1, X, Y], [360, 'up', 1, X, Y]];
  const o = run(s, { dur: 1200 });
  assert.equal(o.ducked, false);
});

// the wider up and down sectors on plain snow (CROUCH.SECTORS)
import { flickDirectionSnow, flickDirection } from '../src/input/gestures.js';
test('plain snow reads a thumb aiming straight up or down to 32 / 26 degrees off vertical; diagonals stay diagonals', () => {
  const at = (deg, len = 60) => [Math.cos((deg * Math.PI) / 180) * len, Math.sin((deg * Math.PI) / 180) * len];
  assert.equal(flickDirectionSnow(...at(-90 + 30)), 'up'); // 30 degrees off vertical (the old sector ended at 17.5)
  assert.equal(flickDirection(...at(-90 + 30)), 'up-right');
  assert.equal(flickDirectionSnow(...at(90 + 24)), 'down');
  assert.equal(flickDirectionSnow(...at(90 + 40)), 'down-left', 'a low steering thumb is still a diagonal');
  assert.equal(flickDirectionSnow(...at(-45)), 'up-right');
});
