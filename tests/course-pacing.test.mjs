// Course pacing (plans/course-pacing, section 8.1): feature times at pace speed over the gate
// seeds, a real ride, and the boss jumps unchanged (lip-relative).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { featureTimes, rideTimes, median } from '../tools/course/feature-times.mjs';
import { CoursePlanner } from '../src/sim/planner.js';
import { railH, railU } from '../src/sim/rails.js';
import { bossSnapshot } from './lib/boss-snapshot.mjs';

const SEEDS = Array.from({ length: 30 }, (_, i) => i * 7919 + 13);
const EPS = 1e-6;

const all = { tables: [], rails: [], lines: [], forks: [], rollers: [], gaps: [], beats: [], calms: [], visits: [], twoLines: [], acts: [] };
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

test('rails: jib lines of short mixed segments, shaped singles, no long plain straight', () => {
  // round 3 (owner: "one long boring straight rail"): long grinds are jib lines of 2-3 segments
  // of 0.7-1.2 s with a 0.35-0.5 s pop gap; singles are shaped medium rails; a flat bar or a box
  // is never over ~1.2 s
  const singles = all.rails.filter((r) => r.chainIdx === undefined && r.kind !== 'fork');
  for (const r of all.rails) {
    const tag = `seed ${r.seed} ${r.id} ${r.kind} ${r.shape}: ${fmt(r.t)} s`;
    if (r.shape === 'straight' || r.shape === 'box') assert.ok(r.t <= 1.22, `plain straight > 1.2 s: ${tag}`);
    if (r.chainIdx !== undefined) assert.ok(inR(r.t, r.stepTarget ? [0.58, 0.92] : [0.68, 1.22]), `segment ${tag}`);
    else if (r.kind !== 'fork') assert.ok(inR(r.t, [0.7, 1.95]), `single ${tag}`);
  }
  const stubs = singles.filter((r) => r.kind === 'stub').length / all.rails.length;
  assert.ok(stubs <= 0.125, `${(stubs * 100).toFixed(1)} % stubs`);
  const L = all.lines;
  assert.ok(L.length >= 150, `jib lines: ${L.length}`);
  assert.ok(L.length >= 0.4 * (L.length + singles.length), `jib lines ${L.length} vs singles ${singles.length}`);
  for (const l of L) {
    const tag = `seed ${l.seed} lap ${l.lap} ${l.id} ${l.shapes.join('>')}`;
    assert.ok(l.segs.length >= 2 && l.segs.length <= 3, `${tag}: ${l.segs.length} segments`);
    const contact = l.contact + (l.stepBox || 0);
    assert.ok(inR(contact, l.step ? [1.38, 3.1] : [1.68, 3.02]), `${tag}: contact ${fmt(contact)} s`);
    for (const g of l.gaps) assert.ok(inR(g, [0.35, 0.5]), `${tag}: pop gap ${fmt(g)} s`);
    assert.equal(l.gaps.length, l.segs.length - 1, `${tag}: gaps`);
    for (let i = 1; i < l.shapes.length; i++) assert.notEqual(l.shapes[i], l.shapes[i - 1], `${tag}: same kind twice in a row`);
    if (l.step) assert.ok(inR(l.stepAir, [0.65, 0.9]), `${tag}: step-down air ${fmt(l.stepAir)} s`);
  }
  const three = L.filter((l) => l.segs.length === 3).length / L.length;
  const step = L.filter((l) => l.step).length / L.length;
  assert.ok(three >= 0.2 && three <= 0.7, `${(three * 100).toFixed(0)} % of lines have 3 segments`);
  assert.ok(step >= 0.1 && step <= 0.45, `${(step * 100).toFixed(0)} % of lines end in a step-down`);
  const kinds = new Set(all.rails.map((r) => r.shape));
  for (const k of ['box', 'arc', 'down', 'fd', 'dfd', 'rainbow', 'dogleg', 's']) assert.ok(kinds.has(k), `rail kind ${k} built (${[...kinds]})`);
});

test('jib lines: each segment starts on the line the one before exits on', () => {
  for (const seed of SEEDS.slice(0, 10)) {
    const P = new CoursePlanner(seed);
    for (let lap = 0; lap < 2; lap++) {
      const feats = P.plan(lap).features.filter((f) => f.type === 'rail' && f.chainId !== undefined);
      const byId = new Map();
      for (const f of feats) (byId.get(f.chainId) || byId.set(f.chainId, []).get(f.chainId)).push(f);
      for (const segs of byId.values()) {
        segs.sort((a, b) => a.chainIdx - b.chainIdx);
        for (let i = 1; i < segs.length; i++) {
          const a = segs[i - 1];
          const b = segs[i];
          assert.equal(b.s, a.hopTo, `seed ${seed} line ${a.chainId}: segment ${i} starts at the hop's end`);
          assert.ok(Math.abs(b.u - railU(a, 1)) < 0.01, `seed ${seed} line ${a.chainId}: segment ${i} off the exit line by ${fmt(b.u - railU(a, 1))} m`);
          // the hop always comes down onto it: a link starts no higher than 0.5 m over the exit
          assert.ok(railH(b, 0) <= railH(a, 1) + 0.5, `seed ${seed} line ${a.chainId}: segment ${i} starts ${fmt(railH(b, 0) - railH(a, 1))} m over the exit`);
          assert.ok(a.exitVy > 0, `seed ${seed} line ${a.chainId}: hop off segment ${i - 1}`);
        }
      }
    }
  }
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
  // ride 38-56 %: with jib lines (round 3) these 2 seeds ride 55 %; pooled over 8 seeds it is 52 %
  for (const [k, lo, hi] of [['air', 20, 32], ['ramp', 8, 14], ['rail', 10, 24], ['ride', 38, 56]]) {
    assert.ok(inR(pc(k), [lo, hi]), `${k} share ${fmt(pc(k))} %`);
  }
});

test('boss jumps unchanged from the base, lip-relative', () => {
  const golden = JSON.parse(fs.readFileSync(new URL('./golden/boss-jumps.json', import.meta.url), 'utf8'));
  assert.deepEqual(bossSnapshot(CoursePlanner), golden.jumps);
});

test('jib lines in the sim (v2 flags): a clean line chains as one combo, a missed hop lands on snow and re-attaches', async () => {
  const { ApexGame } = await import('../src/sim/game.js');
  const { TICK } = await import('../src/sim/constants.js');
  const { BIOME_DESIGN } = await import('../src/sim/grammar.js');
  const follow = (g, segs) => {
    const nxt = segs.find((r) => r.sEnd > g.s + 2) || segs[segs.length - 1];
    const tu = railU(nxt, Math.min(1, Math.max(0, (g.s - nxt.s) / nxt.length)));
    return { steer: Math.max(-1, Math.min(1, (tu - g.u) * 0.5)) };
  };
  const ride = (seed, segs, slowAt = null) => {
    const veh = segs[0].biomeId === 'sunset' ? 'ski' : 'board';
    const g = new ApexGame({ seed, vehicle: veh, handling: 2, air: 2, balance: 2 });
    const v = BIOME_DESIGN[segs[0].biomeId].paceSpeed;
    g.s = segs[0].s - 40;
    g.u = segs[0].u;
    g.speed = v;
    g.course.update(g.s);
    const got = [];
    const out = { got, wipe: false, banked: false, groundBetween: false, combo: 0 };
    let slowed = false;
    const last = segs[segs.length - 1];
    for (let i = 0; i < 60 * 8 && g.s < last.sEnd + 4; i++) {
      if (g.s < segs[0].s) g.speed = v;
      // the missed hop: bleed speed off the first segment's exit, so the rider comes down short
      if (slowAt && !slowed && g.mode === 'air' && g.s > segs[0].sEnd) {
        g.speed *= slowAt;
        slowed = true;
      }
      g.step(TICK, follow(g, segs));
      if (got.length && got.length < segs.length && g.mode === 'ground') out.groundBetween = true;
      if (g.mode === 'wipeout') out.wipe = true;
      for (const e of g.consumeEvents()) {
        if (e.type === 'railStart' && e.feature.chainId === segs[0].chainId) got.push(e.feature.chainIdx);
        if (e.type === 'comboBank' && got.length && got.length < segs.length) out.banked = true;
        if (e.type === 'wipeout') out.wipe = true;
      }
    }
    return out;
  };
  let lines = 0;
  let clean = 0;
  let missed = 0;
  let reattached = 0;
  for (const [seed, lap] of [[1337, 0], [229, 0], [77, 0], [4242, 0], [1337, 1], [229, 1], [77, 1], [5, 0], [12, 0]]) {
    const plan = new ApexGame({ seed }).terrain.planner.plan(lap);
    const byId = new Map();
    for (const f of plan.features) if (f.type === 'rail' && f.chainId !== undefined) (byId.get(f.chainId) || byId.set(f.chainId, []).get(f.chainId)).push(f);
    for (const segs of byId.values()) {
      segs.sort((a, b) => a.chainIdx - b.chainIdx);
      lines++;
      const a = ride(seed, segs);
      assert.ok(!a.wipe, `seed ${seed} line ${segs[0].chainId}: no wipeout on the clean line`);
      assert.ok(!a.banked, `seed ${seed} line ${segs[0].chainId}: the combo runs through the line`);
      if (a.got.length === segs.length && !a.groundBetween) clean++;
      const b = ride(seed, segs, 0.6);
      assert.ok(!b.wipe, `seed ${seed} line ${segs[0].chainId}: a missed hop lands on snow (no wipeout)`);
      if (b.groundBetween) missed++;
      if (b.groundBetween && b.got.includes(1)) reattached++;
    }
  }
  assert.ok(lines >= 8, `jib lines ridden: ${lines}`);
  assert.equal(clean, lines, `a rider on the line links every segment without touching snow (${clean}/${lines})`);
  assert.ok(missed >= 2 && reattached === missed, `after a short hop the rider re-attaches to the next segment (${reattached}/${missed})`);
});
