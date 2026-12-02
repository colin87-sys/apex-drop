// Course pacing (plans/course-pacing, section 8.1): feature times at pace speed over the gate
// seeds, a real ride, and the boss jumps unchanged (lip-relative).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { featureTimes, rideTimes, median } from '../tools/course/feature-times.mjs';
import { CoursePlanner } from '../src/sim/planner.js';
import { bossSnapshot } from './lib/boss-snapshot.mjs';

const SEEDS = Array.from({ length: 30 }, (_, i) => i * 7919 + 13);
const EPS = 1e-6;

const all = { tables: [], rails: [], forks: [], rollers: [], gaps: [], beats: [], calms: [], visits: [], twoLines: [], acts: [] };
for (const seed of SEEDS) {
  const r = featureTimes(seed, 3);
  for (const k of Object.keys(all)) all[k].push(...r[k].map((x) => ({ seed, ...x })));
}
const inR = (x, [lo, hi]) => x >= lo - EPS && x <= hi + EPS;
const fmt = (x) => (Number.isFinite(x) ? x.toFixed(2) : String(x));

test('tables: ramp and design air per size, ramp >= half the air, the band covers the biome band', () => {
  // ramp seconds at the biome's rampSpeed (the speed riders carry up a ramp; plans/course-pacing build notes)
  const RAMP = { S: [0.55, 0.66], M: [0.74, 0.87], L: [0.88, 1.03], XL: [1.02, 1.19] };
  const AIR = { S: [0.8, 1.0], M: [1.2, 1.4], L: [1.5, 1.7], XL: [1.85, 2.15] };
  assert.ok(all.tables.length > 200, `tables: ${all.tables.length}`);
  for (const t of all.tables) {
    const tag = `seed ${t.seed} lap ${t.lap} ${t.id} ${t.size}`;
    assert.ok(inR(t.rampT, RAMP[t.size]), `${tag}: ramp ${fmt(t.rampT)} s`);
    assert.ok(inR(t.airT, AIR[t.size]), `${tag}: air ${fmt(t.airT)} s`);
    assert.ok(t.ratio >= 0.5, `${tag}: ramp / air ${fmt(t.ratio)}`);
    // (the jump's band keeps its existing 1 m/s margin under the top for the board's deeper pop)
    assert.ok(t.band[0] <= t.biomeBand[0] + EPS && t.band[1] >= t.biomeBand[1] - 1 - EPS, `${tag}: band ${t.band} vs biome ${t.biomeBand}`);
    assert.ok(t.band[1] - t.band[0] >= 18 - EPS, `${tag}: band width ${t.band[1] - t.band[0]}`);
  }
});

test('rails: every piece 0.8-3.3 s, median per biome 1.6-2.0 s, few stubs, a share of long rails', () => {
  for (const r of all.rails) assert.ok(inR(r.t, [0.8, 3.3]), `seed ${r.seed} ${r.id} ${r.kind}: ${fmt(r.t)} s`);
  for (const id of ['alpine', 'canyon', 'sunset']) {
    const t = all.rails.filter((r) => r.id === id).map((r) => r.t);
    if (!t.length) continue;
    assert.ok(inR(median(t), [1.6, 2.0]), `${id}: rail median ${fmt(median(t))} s`);
  }
  const n = all.rails.length;
  const short = all.rails.filter((r) => r.t < 1.3).length / n;
  const long = all.rails.filter((r) => r.t >= 2.6).length / n;
  assert.ok(short <= 0.125, `${(short * 100).toFixed(1)} % under 1.3 s`);
  assert.ok(long >= 0.15 && long <= 0.35, `${(long * 100).toFixed(1)} % at 2.6 s or more`);
});

test('fork kickers and rollers', () => {
  assert.ok(all.forks.length > 30);
  for (const f of all.forks) {
    // the hero fork kicker is the 0.95 s row of the plan's table
    assert.ok(inR(f.rampT, f.hero ? [0.9, 1.0] : [0.75, 0.85]), `seed ${f.seed} fork ramp ${fmt(f.rampT)} s (hero ${f.hero})`);
    assert.ok(inR(f.airT, [1.0, 1.3]), `seed ${f.seed} fork air ${fmt(f.airT)} s`);
  }
  assert.ok(all.rollers.length > 50);
  for (const r of all.rollers) assert.ok(r.airT <= 0.45 + EPS, `roller air ${fmt(r.airT)} s`);
});

test('sets: gaps, beats, arrival calm, big features per visit', () => {
  assert.ok(all.gaps.length > 100);
  for (const g of all.gaps) assert.ok(inR(g.t, [1.15, 1.8]), `seed ${g.seed} ${g.id} ${g.from}->${g.to}: ${fmt(g.t)} s`);
  for (const id of ['alpine', 'canyon', 'sunset']) {
    // pooled beat median per biome; 3.2-4.8 s, not the plan's 4.4: an XL set's beat is ramp 1.1 + air 2.0
    // + gap 1.2-1.7 = 4.3-4.8 s by the plan's own numbers (Build notes)
    const beats = all.beats.filter((b) => b.id === id).flatMap((b) => b.beats);
    assert.ok(inR(median(beats), [3.2, 4.8]), `${id}: beat median ${fmt(median(beats))} s`);
    // the race start (lap 0 alpine) opens on the fork, it is not an arrival
    for (const c of all.calms.filter((x) => x.id === id && !(x.lap === 0 && id === 'alpine'))) {
      assert.ok(inR(c.t, [2.5, 3.8]), `seed ${c.seed} lap ${c.lap} ${id}: arrival calm ${fmt(c.t)} s`);
    }
  }
  for (const v of all.visits) assert.ok(v.big >= 3 && v.big <= 4, `seed ${v.seed} lap ${v.lap} ${v.id}: ${v.big} big features (${v.bigKinds})`);
});

test('no act falls back, and every table has a line on the other side', () => {
  assert.deepEqual(all.acts.filter((a) => a.act === 'fallback'), []);
  const missing = all.twoLines.filter((t) => !t.ok);
  assert.deepEqual(missing, [], `${missing.length} of ${all.twoLines.length} tables have nothing >= 12 m away on the other side`);
});

test('real ride: landings sweet or deep, ground time shares', async () => {
  let graded = 0;
  let good = 0;
  const sh = { ramp: 0, air: 0, rail: 0, ride: 0, n: 0 };
  for (const flags of [{}, { air: 2 }]) {
    for (const seed of [1337, 229]) {
      const r = await rideTimes(seed, 1, flags);
      if (!flags.air) {
        // air v1 (no float) is aimed at a constant air time: XL stays under 14.5 m over the ground
        const AIR1 = { S: [0.75, 0.95], M: [1.05, 1.3], L: [1.35, 1.6], XL: [1.45, 1.7] };
        for (const a of r.airs.filter((x) => x.size && x.source === 'MEGA KICKER')) {
          assert.ok(inR(a.t, AIR1[a.size]), `air v1 seed ${seed} ${a.size}: air ${fmt(a.t)} s`);
          if (a.size === 'XL') assert.ok(a.h <= 14.5, `air v1 seed ${seed} XL peak ${fmt(a.h)} m`);
        }
      }
      for (const g of r.grades) {
        graded++;
        if (g.grade === 'sweet' || g.grade === 'deep') good++;
        if (g.inBand) assert.notEqual(g.grade, 'flat', `${JSON.stringify(flags)} seed ${seed}: ${g.size} at ${fmt(g.v)} m/s lands flat`);
      }
      for (const id of ['alpine', 'canyon', 'sunset']) {
        const s = r.share[id];
        sh.ramp += s.ramp;
        sh.air += s.air || 0;
        sh.rail += (s.rail || 0) + (s.pipe || 0);
        sh.ride += s.ground;
        sh.n += s.n;
      }
    }
  }
  assert.ok(graded >= 8 && good / graded >= 0.8, `${good} of ${graded} table landings sweet or deep`);
  // pooled over the ground biomes (one biome is jumps-and-pipe, another rails: per biome they differ)
  const pc = (k) => (sh[k] / sh.n) * 100;
  for (const [k, lo, hi] of [['air', 20, 32], ['ramp', 8, 14], ['rail', 10, 24], ['ride', 38, 54]]) {
    assert.ok(inR(pc(k), [lo, hi]), `${k} share ${fmt(pc(k))} %`);
  }
});

test('boss jumps unchanged from the base, lip-relative', () => {
  const golden = JSON.parse(fs.readFileSync(new URL('./golden/boss-jumps.json', import.meta.url), 'utf8'));
  assert.deepEqual(bossSnapshot(CoursePlanner), golden.jumps);
});
