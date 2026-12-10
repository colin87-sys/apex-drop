// Steering out of a landing (coin, 10 Dec): a sideways swipe made as the board lands, or just after, carves at once.
// Simulated thumbs on the real touch path (tests/landSteer.mjs). Before the fix every quick swipe below left the rider's
// steer under 0.5 (a quick swipe's flick reset the steering anchor; a grab thumb kept down owned the steer; the touchdown
// re-anchored a swipe in progress).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ride, landAt, swipe, rest, response } from './landSteer.mjs';

const L = landAt({});
const check = (name, st, fn, ref = L) => {
  const o = response(ride({ landRef: ref, script: fn, playerFrom: -400 }).trace, st);
  assert.ok(o.steer !== null && o.steer <= 130, `${name}: rider steer reached 0.5 after ${o.steer} ms`);
  assert.ok(o.mean >= 0.55, `${name}: mean steer over the first 300 ms ${o.mean.toFixed(2)}`);
};

test('a quick swipe on plain snow steers and keeps steering while held', () => {
  check('plain snow', 0, (c) => swipe(c, 0), 300);
});

test('a quick swipe around the touchdown carves at once', () => {
  for (const st of [-120, -60, -20, 0, 60, 120]) check(`swipe at ${st} ms`, st, (c) => swipe(c, st));
});

test('a grab thumb kept down through the landing does not block the other thumb', () => {
  for (const st of [-60, 0, 60]) check(`swipe at ${st} ms`, st, (c) => { rest(c, -450, st + 600); swipe(c, st); });
});

test('a thumb kept down from the air steers as soon as it swipes', () => {
  check('kept thumb', 30, (c) => { swipe(c, -500, { px: 0, ms: 8, hold: 530 }); swipe(c, 30, { down: false }); });
});

test('a thumb held still through the landing does not carve by itself', () => {
  const o = response(ride({ landRef: L, script: (c) => swipe(c, -500, { px: 0, ms: 8, hold: 1500 }), playerFrom: -400 }).trace, 0);
  assert.ok(Math.abs(o.mean) < 0.05, `mean steer ${o.mean.toFixed(2)}`);
});
