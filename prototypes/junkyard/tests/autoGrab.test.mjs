// Flashier tricks (PLAN.md 2.5): the tap's auto grab. Consecutive airs change silhouette group, no grab repeats inside
// AUTO_GRAB.MEMORY airs, short airs keep to the compact ball, and the pick is the same every run.
import test from 'node:test';
import assert from 'node:assert/strict';
import { AUTO_GRAB, createAutoGrab } from '../src/sim/tricks.js';

const groupOf = (g) => AUTO_GRAB.GROUPS.findIndex((G) => G.includes(g));

test('auto grab: the silhouette group changes every air and no grab repeats inside MEMORY airs', () => {
  const a = createAutoGrab(), seq = Array.from({ length: 60 }, () => a.pick(2));
  for (let i = 1; i < seq.length; i++) {
    assert.notEqual(groupOf(seq[i]), groupOf(seq[i - 1]), `air ${i}: ${seq[i - 1]} then ${seq[i]}`);
    for (let k = 1; k <= AUTO_GRAB.MEMORY && i - k >= 0; k++) assert.notEqual(seq[i], seq[i - k], `air ${i}: ${seq[i]} again`);
  }
  assert.ok(new Set(seq).size >= 6, 'uses most of the table');
});

test('auto grab: a short air keeps to the compact ball', () => {
  const a = createAutoGrab();
  for (let i = 0; i < 20; i++) assert.equal(groupOf(a.pick(0.6)), 0);
});

test('auto grab: deterministic (bot rides repeat)', () => {
  const s1 = Array.from({ length: 10 }, ((a) => () => a.pick(2))(createAutoGrab()));
  const s2 = Array.from({ length: 10 }, ((a) => () => a.pick(2))(createAutoGrab()));
  assert.deepEqual(s1, s2);
});
