// Animation plan A1 (FABLE-ACTIVE-RELOAD-AND-ANIMATION-PLAN 2.3 to 2.6): the body follows the finger. Modelled
// thumbs into the real recogniser, control.js, the rider and the displayed rider (tests/touchResponse.mjs), each
// compared frame by frame with the same ride and no touch.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ride, G, minjerk, BFS1_LIP } from './touchResponse.mjs';

const UNTIL = 17.4;
const base = ride({ until: UNTIL });
const bAt = (f) => base.frames.find((x) => x.tms === f.tms);
const headDrop = (f) => bAt(f).lm.head[1] - f.lm.head[1];
/** ms from the first touch sample of `kind` to the first riding frame where `fn(frame)` holds. */
function msUntil(o, kind, fn) {
  const t0 = o.touches.find((x) => x.touch === kind);
  for (const f of o.frames) {
    if (f.tms < t0.ms) continue;
    if (f.mode !== 'RIDE') return Infinity;
    if (fn(f)) return f.tms - t0.ms;
  }
  return Infinity;
}
const fastSlide = (keep, up = true) => G.path({ segs: [{ deg: 90, len: 70, ms: 140, keep }, ...(up ? [{ deg: -90, len: 100, ms: 110 }] : [])] });
const slowDuck = (keep, up = true) => G.path({ segs: [{ deg: 90, len: 45, ms: 200, prof: minjerk, keep }, ...(up ? [{ deg: -90, len: 80, ms: 95 }] : [])] });

test('a finger going down on the snow moves the rider 2 cm inside 35 ms (the touch flinch)', () => {
  const o = ride({ at: 14.4, g: G.tap(), until: 15 });
  const ms = msUntil(o, 'down', (f) => headDrop(f) >= 0.02);
  assert.ok(ms <= 35, `${ms} ms`);
});

test('the duck on a kicker: the head 1 cm lower inside 50 ms of the first movement, 5 cm inside 90 ms, the full coil 20 cm or more', () => {
  const o = ride({ at: BFS1_LIP - 0.8, g: fastSlide(400), until: UNTIL });
  const c1 = msUntil(o, 'move', (f) => headDrop(f) >= 0.01), c5 = msUntil(o, 'move', (f) => headDrop(f) >= 0.05);
  assert.ok(c1 <= 50 && c5 <= 90, `1 cm at ${c1} ms, 5 cm at ${c5} ms`);
  let deep = 0;
  for (const f of o.frames) if (f.mode === 'RIDE' && f.t > BFS1_LIP - 0.8 && f.t < BFS1_LIP) deep = Math.max(deep, headDrop(f));
  assert.ok(deep >= 0.20, `the full coil ${(deep * 100).toFixed(1)} cm below the no-touch head`);
  // a slow duck too: the first centimetre inside 50 ms
  const s = ride({ at: BFS1_LIP - 0.85, g: slowDuck(400), until: UNTIL });
  const s1 = msUntil(s, 'move', (f) => headDrop(f) >= 0.01);
  assert.ok(s1 <= 50, `slow duck: 1 cm at ${s1} ms`);
});

test('a pop kept for the lip answers the lift: pop-armed, 2 cm more of coil inside 20 ms, held to the lip', () => {
  const o = ride({ at: BFS1_LIP - 0.6, g: G.tap(), until: UNTIL });
  assert.ok(o.events.some((e) => e.type === 'pop-armed'), 'pop-armed');
  const up = o.touches.find((x) => x.touch === 'up');
  const atLift = o.frames.filter((f) => f.tms < up.ms).pop();
  const ms = msUntil(o, 'up', (f) => headDrop(f) - headDrop(atLift) >= 0.02);
  assert.ok(ms <= 20, `${ms} ms after the lift`);
  const tk = o.events.find((e) => e.type === 'takeoff' && e.t > BFS1_LIP - 0.6);
  const last = o.frames.filter((f) => f.t < tk.t).pop();
  assert.ok(headDrop(last) >= 0.08, `coiled at the lip: ${(headDrop(last) * 100).toFixed(1)} cm`);
});

test('a side flick on the snow winds the shoulders 5 degrees inside 20 ms of its recognition', () => {
  const o = ride({ at: 14.4, g: G.path({ segs: [{ deg: 0, len: 72, ms: 95 }] }), until: 15 });
  const yaw = (f) => Math.atan2(f.lm.handL[2] - f.lm.handR[2], f.lm.handL[0] - f.lm.handR[0]) * 180 / Math.PI;
  assert.equal(o.winds.length, 1, 'read as a side flick');
  const turned = o.frames.find((f) => Math.abs(yaw(f) - yaw(bAt(f))) >= 5);
  assert.ok(turned && turned.tms - o.winds[0] <= 20, `${turned ? turned.tms - o.winds[0] : '-'} ms after the flick was read`);
});

test('a drag up on the snow (the push) moves the weight 2 cm toward the nose inside 70 ms of the first movement', () => {
  const o = ride({ at: 14.4, g: G.path({ segs: [{ deg: -90, len: 50, ms: 120, keep: 400 }] }), until: 15 });
  const ms = msUntil(o, 'move', (f) => bAt(f).lm.hips[2] - f.lm.hips[2] >= 0.02);
  assert.ok(ms <= 70, `${ms} ms`);
});

test('on the first Sister a full charge pops x1.08 and about 0.12 s longer than a tap; a tap alone is SET, duck + tap WOUND', () => {
  const tap = ride({ at: BFS1_LIP - 0.15, g: G.tap(), until: UNTIL });
  const duck = ride({ at: BFS1_LIP - 0.8, g: fastSlide(400), until: UNTIL });
  const tk = (o) => o.events.find((e) => e.type === 'takeoff' && e.t > BFS1_LIP - 1);
  const a = tk(tap), b = tk(duck);
  assert.equal(a.kind, 'perfect-pop'); assert.equal(b.kind, 'perfect-pop');
  assert.ok(b.vy >= a.vy * 1.06, `vy ${b.vy.toFixed(2)} vs ${a.vy.toFixed(2)}`);
  assert.ok(b.air - a.air >= 0.1, `air ${b.air.toFixed(2)} vs ${a.air.toFixed(2)}`);
  assert.equal(a.tier, 'SET');
  assert.equal(b.tier, 'WOUND');
  assert.equal(b.set.loaded, true);
});
