// Perf plan v2-perf2, stage 0: the simulation's garbage per fixed step. The main line from the summit with the
// autopilot's inputs, 18,000 steps; the bytes the rider and the score allocate (the sum of the positive heapUsed
// deltas around rider.step and the score; a scavenge shows as a negative delta and loses only that step) must stay
// under the ratchet. 39 KB a step at 566e745 (27.7 at c0b5809); 12.3 after the stage 3.4 allocation pass (plan: 12).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { createScore } from '../src/sim/score.js';
import { SPAWN } from '../src/park/zones.js';
import { SIM } from '../src/config.js';

export const ALLOC_KB_PER_STEP = 14;

export function allocPerStep({ line = 'main', steps = 18000 } = {}) {
  const rider = createRider({ spawn: SPAWN }), auto = createAutopilot({ line, railPops: true, tricks: true }), score = createScore();
  let seen = 0, bytes = 0, zMax = -Infinity;
  for (let i = 0; i < steps; i++) {
    const input = auto.input(rider); // the autopilot's own garbage is left out
    let last = process.memoryUsage().heapUsed;
    rider.step(SIM.DT, input);
    for (; seen < rider.events.length; seen++) score.event(rider.events[seen], rider);
    score.step(SIM.DT, rider);
    const h = process.memoryUsage().heapUsed;
    if (h > last) bytes += h - last;
    last = h;
    if (rider.z > zMax) zMax = rider.z;
  }
  // (feel pass S1: a clean landing keeps its speed, so the ride can finish inside the 18,000 steps and be lifted back to
  // the summit: the furthest point reached is the check, not where the rider stands at the end)
  return { kbPerStep: bytes / steps / 1024, z: zMax };
}

test(`rider and score allocate at most ${ALLOC_KB_PER_STEP} KB a fixed step on the main line`, () => {
  allocPerStep(); // warm the JIT on a whole ride
  // the quietest of four rides (the test runner's own work and its neighbours' garbage land in some steps; the
  // quietest ride bounds what the simulation itself allocates)
  let r = allocPerStep();
  for (let i = 0; i < 3; i++) { const x = allocPerStep(); if (x.kbPerStep < r.kbPerStep) r = x; }
  assert.ok(r.z > 2200, `the ride reaches the finish (z ${r.z.toFixed(0)})`);
  assert.ok(r.kbPerStep <= ALLOC_KB_PER_STEP, `${r.kbPerStep.toFixed(1)} KB a step (budget ${ALLOC_KB_PER_STEP})`);
  console.log(`# alloc: ${r.kbPerStep.toFixed(1)} KB a step (budget ${ALLOC_KB_PER_STEP})`);
});
