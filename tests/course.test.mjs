// Course generation contracts (plans/course-redesign, section 10.1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { MountainTerrain } from '../src/sim/terrain.js';
import { CourseGenerator } from '../src/sim/course.js';
import { BIOMES, TRACK } from '../src/sim/constants.js';

const LAP = TRACK.biomeLength * BIOMES.length;
const LISTS = ['features', 'miniKickers', 'pads', 'slalomGates', 'skyEvents', 'chasmLaunchers', 'obstacles', 'pickups', 'zoneGates'];

function r3(x) {
  return typeof x === 'number' ? Math.round(x * 1000) / 1000 : x;
}

/** Stream a course with the given step pattern and record every entity ever seen in [s0, s1). */
function snapshot(seed, steps, s0, s1) {
  const terrain = new MountainTerrain(seed);
  const course = new CourseGenerator(terrain, seed);
  const seen = new Map();
  let s = 0;
  let i = 0;
  while (s < s1 + 500) {
    course.update(s);
    for (const name of LISTS) {
      for (const e of course[name] || []) {
        if (e.s < s0 || e.s >= s1) continue;
        const key = `${name}:${r3(e.s)}:${r3(e.u ?? 0)}:${e.type || e.kind || ''}`;
        if (!seen.has(key)) seen.set(key, `${key}:${r3(e.h ?? e.lipHeight ?? e.length ?? 0)}`);
      }
    }
    s += steps(i++);
  }
  return [...seen.values()].sort().join('|');
}

test('Course generation is identical whatever the update step pattern (multiplayer determinism)', () => {
  for (const seed of [1337, 229, 77]) {
    const a = snapshot(seed, () => 0.8, 0, LAP * 2);
    const b = snapshot(seed, () => 13.7, 0, LAP * 2);
    let x = seed;
    const c = snapshot(seed, () => {
      x = (x * 1103515245 + 12345) % 2147483648;
      return 0.5 + (x / 2147483648) * 40;
    }, 0, LAP * 2);
    assert.ok(a.length > 100, 'snapshot should contain entities');
    assert.equal(a, b, `seed ${seed}: 0.8 m and 13.7 m steps must generate the same course`);
    assert.equal(a, c, `seed ${seed}: random steps must generate the same course`);
  }
});

test('Two fresh generators with the same seed produce the same course; different seeds differ', () => {
  const a = snapshot(4242, () => 6, 0, LAP);
  const b = snapshot(4242, () => 6, 0, LAP);
  const c = snapshot(4243, () => 6, 0, LAP);
  assert.equal(a, b);
  assert.notEqual(a, c);
});

test('groundY is pure and cheap', () => {
  const t1 = new MountainTerrain(1337);
  const t2 = new MountainTerrain(1337);
  // Purity: same answer from two instances and in any call order
  const samples = [];
  for (let k = 0; k < 2000; k++) {
    const s = (k * 37.77) % (LAP * 3);
    const u = ((k * 13) % 33) - 16.5;
    samples.push([s, u]);
  }
  const first = samples.map(([s, u]) => t1.groundY(s, u));
  const reversed = samples.slice().reverse().map(([s, u]) => t2.groundY(s, u)).reverse();
  assert.deepEqual(first, reversed);
  for (const y of first) assert.ok(Number.isFinite(y), 'groundY must be finite');

  // Cost: log ns per call (asserted loosely; the plan's target is 150 ns on desktop)
  const N = 200000;
  let acc = 0;
  const t0 = process.hrtime.bigint();
  for (let k = 0; k < N; k++) acc += t1.groundY((k * 1.7) % (LAP * 2), ((k % 67) - 33) * 0.5);
  const ns = Number(process.hrtime.bigint() - t0) / N;
  console.log(`# groundY: ${ns.toFixed(0)} ns/call (checksum ${acc.toFixed(1)})`);
  assert.ok(ns < 2000, `groundY too slow: ${ns.toFixed(0)} ns/call`);
});
