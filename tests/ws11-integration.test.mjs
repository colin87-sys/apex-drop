// WS11: biome hand-off (weather front) and streaming job runner.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MountainTerrain } from '../src/sim/terrain.js';
import { TRACK, BIOMES } from '../src/sim/constants.js';
import { computeTransition, TRANSITION_DEFAULTS } from '../src/render/next/core/transition.js';
import { sliceJob, runJobs, settle, pendingAssets, queuedJobs, onBiomeAssets, wantBiomes, biomeStreamState } from '../src/render/next/core/assets.js';

const terrain = new MountainTerrain(229);
const at = (s) => computeTransition(terrain.getBiomeInfo(s));

test('weather front is continuous across every biome border (sim index flip)', () => {
  for (let k = 1; k <= BIOMES.length; k++) {
    const border = k * TRACK.biomeLength;
    const before = at(border - 1e-6);
    const after = at(border);
    assert.equal(before.farId, after.farId, `far layer id at border ${k}`);
    assert.ok(Math.abs(before.front - after.front) < 1e-3, `front at border ${k}`);
    assert.ok(Math.abs(before.farVis - after.farVis) < 1e-3, `far visibility at border ${k}`);
    // the incoming biome's parameters are fully in by the border
    assert.ok(before.swap > 0.999 && after.swap === 0 && after.a === before.b);
  }
});

test('front peaks at the swap point, swap is monotonic and centred on it', () => {
  const border = TRACK.biomeLength;
  const span = 55;
  let prevSwap = -1;
  let maxFront = 0;
  let maxAt = 0;
  for (let s = border - span - 5; s < border; s += 0.25) {
    const tr = at(s);
    assert.ok(tr.swap >= prevSwap - 1e-9, 'swap never goes back');
    prevSwap = tr.swap;
    if (tr.front > maxFront) {
      maxFront = tr.front;
      maxAt = tr.t;
    }
    // the parameter swap happens only while the front is dense
    if (tr.swap > 0.02 && tr.swap < 0.98) assert.ok(tr.front > 0.75, `front ${tr.front} at swap ${tr.swap}`);
  }
  assert.ok(maxFront > 0.99);
  assert.ok(Math.abs(maxAt - TRANSITION_DEFAULTS.swapAt) < 0.02);
});

test('exactly one far layer, hidden when its id changes', () => {
  const border = 2 * TRACK.biomeLength;
  let prev = at(border - 60);
  for (let s = border - 60; s < border + 10; s += 0.05) {
    const tr = at(s);
    assert.equal(typeof tr.farId, 'string');
    if (tr.farId !== prev.farId) {
      assert.ok(prev.farVis < 0.01 && tr.farVis < 0.01, 'far layers swap only while invisible');
    }
    prev = tr;
  }
});

test('sliced jobs run under a budget and settle() finishes them', async () => {
  let steps = 0;
  const p = sliceJob('test', (function* () {
    for (let i = 0; i < 50; i++) {
      steps++;
      yield;
    }
    return 'done';
  })());
  assert.equal(queuedJobs(), 1);
  runJobs(0); // one step at least
  assert.ok(steps >= 1 && steps < 50);
  await settle();
  assert.equal(await p, 'done');
  assert.equal(steps, 50);
  assert.equal(queuedJobs(), 0);
  assert.equal(pendingAssets(), 0);
});

test('biome streaming asks each loader once per biome, current + next', async () => {
  const seen = [];
  onBiomeAssets((id) => {
    seen.push(id);
    return Promise.resolve();
  });
  wantBiomes('alpine', 'canyon');
  wantBiomes('alpine', 'canyon');
  wantBiomes('canyon', 'chasm');
  await settle();
  assert.deepEqual(seen, ['alpine', 'canyon', 'chasm']);
  assert.deepEqual(biomeStreamState().loaded.sort(), ['alpine', 'canyon', 'chasm']);
});
