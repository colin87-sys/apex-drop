// Chain gaps (TRIPLE CROWN, the Yard's five kicker lines) share one progress list on the rider. A landing only extends
// a chain when what is stored is that chain's own prefix (Codex review on PR 188: YLB1 then YLF2 and YLF3 gave TINES).
import test from 'node:test';
import assert from 'node:assert/strict';
import { chainStep } from '../src/sim/rider.js';

const TINES = ['YLF1', 'YLF2', 'YLF3'];
const SEAM = ['YLB1', 'YLB2', 'YLB3'];

test('chain gap: all three of one chain landed in zone completes it', () => {
  const run = [];
  assert.equal(chainStep(run, TINES, 'YLF1', true), false);
  assert.equal(chainStep(run, TINES, 'YLF2', true), false);
  assert.equal(chainStep(run, TINES, 'YLF3', true), true);
  assert.deepEqual(run, []);
});

test('chain gap: another chain\'s first kicker does not count toward this one', () => {
  const run = [];
  chainStep(run, SEAM, 'YLB1', true);
  assert.equal(chainStep(run, TINES, 'YLF2', true), false);
  assert.equal(chainStep(run, TINES, 'YLF3', true), false);
});

test('chain gap: a landing out of zone breaks the chain, and its first kicker restarts it', () => {
  const run = [];
  chainStep(run, TINES, 'YLF1', true);
  chainStep(run, TINES, 'YLF2', false);
  assert.equal(chainStep(run, TINES, 'YLF3', true), false);
  chainStep(run, SEAM, 'YLB1', true);
  chainStep(run, SEAM, 'YLB2', true);
  chainStep(run, TINES, 'YLF1', true);
  assert.deepEqual(run, ['YLF1']);
});
