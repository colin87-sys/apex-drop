import test from 'node:test';
import assert from 'node:assert/strict';
import { createFixedStep } from '../src/sim/loop.js';
import { SIM } from '../src/config.js';

test('fixed step runs 120 steps per simulated second regardless of frame size', () => {
  let n = 0;
  const loop = createFixedStep({ dt: SIM.DT, maxSteps: SIM.MAX_STEPS_PER_FRAME, step: () => n++ });
  for (let i = 0; i < 60; i++) loop.advance(1 / 60);
  assert.ok(Math.abs(n - 120) <= 1, `steps ${n}`);
  n = 0;
  for (let i = 0; i < 144; i++) loop.advance(1 / 144);
  assert.ok(Math.abs(n - 120) <= 1, `steps ${n}`);
});

test('a long stall is clamped instead of spiralling', () => {
  let n = 0;
  const loop = createFixedStep({ dt: SIM.DT, maxSteps: SIM.MAX_STEPS_PER_FRAME, step: () => n++ });
  loop.advance(5);
  assert.equal(n, SIM.MAX_STEPS_PER_FRAME);
});
