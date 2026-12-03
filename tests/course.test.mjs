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

// ---------------------------------------------------------------------------------------------
// Phase 1 course redesign (plans/course-redesign): profile, landability, pacing gates
// ---------------------------------------------------------------------------------------------
import { CoursePlanner, LAP_LENGTH } from '../src/sim/planner.js';
import { BIOME_DESIGN } from '../src/sim/grammar.js';
import { ApexGame } from '../src/sim/game.js';
import { GRAVITY, TICK } from '../src/sim/constants.js';
import { analyze } from '../tools/course/pacing.mjs';

const GATE_SEEDS = Array.from({ length: 20 }, (_, i) => i * 7919 + 13);

test('Every biome drops exactly its designed height and the fall line is continuous across laps', () => {
  for (const seed of GATE_SEEDS) {
    const P = new CoursePlanner(seed);
    for (let lap = 0; lap < 3; lap++) {
      const p = P.plan(lap);
      const pr = p.profile;
      for (let k = 1; k < pr.n; k++) assert.ok(pr.ks[k] > pr.ks[k - 1], `knots strictly increase (seed ${seed} lap ${lap})`);
      for (const d of p.minDrops) assert.notEqual(d.act, 'fallback', `seed ${seed} lap ${lap} ${d.id} needed the fallback act`);
      BIOMES.forEach((b, i) => {
        const drop = pr.y(p.s0 + (i + 1) * TRACK.biomeLength) - pr.y(p.s0 + i * TRACK.biomeLength);
        assert.ok(Math.abs(drop - BIOME_DESIGN[b.id].drop) < 0.01, `${b.id} drop ${drop} (seed ${seed} lap ${lap})`);
        assert.ok(Math.abs(pr.grade(p.s0 + i * TRACK.biomeLength) + 0.26) < 1e-6, 'biome boundary grade is fixed');
      });
      // Continuity at the lap boundary: the next lap starts where this one ends
      const next = P.plan(lap + 1).profile;
      assert.ok(Math.abs(pr.y(p.s1) - next.y(p.s1)) < 1e-6, 'fall line is continuous across laps');
    }
  }
});

test('Only designed knuckles launch riders: no stray crests anywhere on the fall line', () => {
  for (const seed of GATE_SEEDS.slice(0, 10)) {
    const p = new CoursePlanner(seed).plan(0);
    for (let s = p.s0; s < p.s1; s += 0.5) {
      if (p.profile.curvature(s) * 72 * 72 < -GRAVITY * 1.3) {
        const designed = p.jumps.some((j) => s >= j.rampS && s <= j.exitS) || p.bowls.some((b) => s >= b.lipS - 1 && s <= b.landS + 1);
        assert.ok(designed, `stray launch crest at s=${s} (seed ${seed})`);
      }
    }
  }
});

test('Designed jumps land in the sweet spot anywhere in their speed band, and grade misses', () => {
  const HOME = { alpine: 'board', canyon: 'bike', sunset: 'ski' };
  const fly = (seed, j, speed, vehicle, air = 1) => {
    const g = new ApexGame({ seed, vehicle, air });
    g.s = j.rampS - 3;
    g.u = j.u;
    g.speed = speed;
    g.course.update(g.s);
    let launched = false;
    for (let i = 0; i < 400; i++) {
      g.step(TICK, {});
      g.speed = speed; // hold speed so the test isolates the jump design
      g.consumeEvents();
      if (g.mode === 'air') launched = true;
      if (launched && g.mode === 'ground') return g.lastLandingGrade;
      if (launched && g.mode === 'rail') return 'rail'; // overshot onto the chained jib
    }
    return 'none';
  };
  let checked = 0;
  for (const seed of [1337, 229, 77]) {
    const jumps = new ApexGame({ seed }).terrain.planner.plan(0).jumps;
    for (const j of jumps) {
      const veh = HOME[j.biomeId] || 'board';
      // plans/course-pacing 6.2/6.3: under air v1 gravity and the air v2 float, across the band,
      // and a rider 8 m/s over the band still lands on the landing (deep), not on the flat
      for (const air of [1, 2]) {
        for (const v of [j.band[0], (j.band[0] + j.band[1]) / 2, j.band[1]]) {
          const grade = fly(seed, j, v, veh, air);
          assert.ok(['sweet', 'deep'].includes(grade), `${j.biomeId} ${j.size} at ${v} m/s (air ${air}) landed ${grade} (seed ${seed})`);
          checked++;
        }
        const over = fly(seed, j, j.band[1] + 8, veh, air);
        assert.ok(['sweet', 'deep', 'rail'].includes(over), `${j.biomeId} ${j.size} at band top + 8 (air ${air}) landed ${over} (seed ${seed})`);
      }
      // Far too fast overshoots the landing; that is graded, not hidden (air v2: the float-designed
      // distance; an air v1 rider is aimed at a constant air time and lands inside the longer
      // landing even 30 m/s over the band: plans/course-pacing build notes)
      const fast = fly(seed, j, Math.min(110, j.band[1] + 30), veh, 2);
      assert.ok(['deep', 'flat', 'rail'].includes(fast), `overspeed on ${j.size} should land deep or flat, got ${fast}`);
    }
  }
  assert.ok(checked >= 24, `checked ${checked} band landings`);
});

test('Pacing gates: calms, build-ups and peaks (plans/course-redesign section 5.4)', () => {
  for (const seed of GATE_SEEDS) {
    const r = analyze(seed, 2);
    // plans/course-pacing: re-measured at pace speed with the longer features (was 0.18-0.36)
    assert.ok(r.calmShare >= 0.18 && r.calmShare <= 0.42, `calm share ${r.calmShare} (seed ${seed})`);
    assert.ok(r.longestCalm_s >= 3 && r.longestCalm_s <= 9, `longest calm ${r.longestCalm_s}s (seed ${seed})`);
    assert.ok(r.longestIntense_s <= 10, `longest intense ${r.longestIntense_s}s (seed ${seed})`);
    // Playtest round 2 ("calm, but not a lot to do"): calms are flow stretches with optional low
    // hits, so interactions come a little closer together than the original 1.2 s floor
    // plans/course-pacing: fewer, longer features with time between them (was 0.9-2.0 s and 4-10 peaks/min)
    assert.ok(r.medianGap_s >= 1.8 && r.medianGap_s <= 3.5, `median gap ${r.medianGap_s}s (seed ${seed})`);
    assert.ok(r.peaksPerMin >= 3 && r.peaksPerMin <= 7, `peaks ${r.peaksPerMin}/min (seed ${seed})`);
  }
});

test('The Rift: a wide sloped canyon, floor-relative rings, and a lap-stable position', () => {
  const t = new ApexGame({ seed: 4242 }).terrain;
  const chasmS0 = 2 * TRACK.biomeLength;
  const info = t.getChasmInfo(chasmS0 + 400);
  assert.equal(info.inChasm, true);
  assert.ok(t.riftFloor(chasmS0 + 400) > 60, 'the Narrows are deep');
  assert.ok(t.voidDepth(chasmS0 + 400, info.uc) > 60);
  // Width: at least 40 m rim to rim everywhere, 26 m at glide height even in the Narrows,
  // and wider the higher you fly (sloped walls)
  for (let ls = 160; ls < 780; ls += 20) {
    const s = chasmS0 + ls;
    const r = t.riftAt(s);
    assert.ok(r.rimHalfWidth * 2 >= 40, `rim width ${r.rimHalfWidth * 2} at ${ls}`);
    if (r.depth > 20) {
      assert.ok(t.riftWidthAt(s, 12) * 2 >= 26, `glide-height width ${(t.riftWidthAt(s, 12) * 2).toFixed(1)} at ${ls}`);
      assert.ok(t.riftWidthAt(s, 40) > t.riftWidthAt(s, 5), 'walls slope outward going up');
    }
  }
  assert.ok(t.riftAt(chasmS0 + 380).halfWidth < t.riftAt(chasmS0 + 250).halfWidth, 'the canyon narrows');
  const p = t.planner.plan(0);
  assert.equal(p.arches.length, 1);
  assert.ok(p.rift.s0 === chasmS0 + 130 && p.rift.s1 === chasmS0 + 790);
  const p1 = t.planner.plan(1);
  assert.equal(p1.rift.s0 - p.rift.s0, LAP_LENGTH);
});

test('The Rift: hands-off flight rides the flight line, and the thermal is a bounded lift', () => {
  const base = 2 * TRACK.biomeLength;
  const fly = (seed, input) => {
    const g = new ApexGame({ seed, vehicle: 'board' });
    g.s = base + 100;
    g.speed = 60;
    g.course.update(g.s);
    const rings = () => g.course.chasmLaunchers.flatMap((c) => c.rings);
    const off = [];
    let peakOff = 0;
    let minClr = Infinity;
    let lastOff = 0;
    let allRings = null;
    let prevVy = null;
    let jerk = 0;
    for (let i = 0; i < 60 * 14 && g.s < base + 800; i++) {
      g.step(TICK, typeof input === 'function' ? input(g) : input);
      g.consumeEvents();
      if (!allRings && rings().length) allRings = rings();
      const ls = g.s - base;
      const line = g.terrain.riftLine(g.s);
      if (g.vehicle === 'wing' && line && ls > 200 && ls < 770) {
        const d = g.h - line.h;
        off.push(Math.abs(d));
        peakOff = Math.max(peakOff, d);
        lastOff = d;
        minClr = Math.min(minClr, g.h + g.terrain.riftFloor(g.s));
        if (prevVy !== null) jerk = Math.max(jerk, Math.abs(g.vy - prevVy) / TICK);
        prevVy = g.vy;
      }
    }
    return { off, peakOff, lastOff, minClr, jerk, got: allRings.filter((r) => r.collected).length, n: allRings.length };
  };
  for (const seed of [1337, 77]) {
    const r = fly(seed, {});
    const med = r.off.slice().sort((a, b) => a - b)[r.off.length >> 1];
    assert.ok(med < 4, `hands-off flight sits on the line (median ${med.toFixed(1)} m off, seed ${seed})`);
    assert.ok(r.minClr > 2, `hands-off flight never scrapes the floor (min ${r.minClr.toFixed(1)} m)`);
    assert.ok(r.jerk < 160, `no vertical yanks (peak ${r.jerk.toFixed(0)} m/s²)`);
    assert.ok(r.got >= 5, `hands-off flight threads the on-line rings (${r.got}/${r.n})`);
    // Riding the thermal lifts above the line, then settles back onto it
    const th = new ApexGame({ seed, vehicle: 'board' }).terrain.planner.plan(0).skyEvents.find((e) => e.kind === 'thermal' && e.rift);
    const t = fly(seed, (g) => ({ steer: Math.max(-1, Math.min(1, (th.u - g.u) * 0.4)) }));
    assert.ok(t.peakOff > 8 && t.peakOff < 24, `thermal lifts to the high line (+${t.peakOff.toFixed(1)} m)`);
    assert.ok(Math.abs(t.lastOff) < 8, `settling back onto the line by the Out (${t.lastOff.toFixed(1)} m)`);
  }
});

test('The Rift: deploy when you choose, and the suit can really dive and climb', () => {
  const base = 2 * TRACK.biomeLength;
  const start = (seed) => {
    const g = new ApexGame({ seed, vehicle: 'board' });
    g.s = base + 100;
    g.speed = 60;
    g.course.update(g.s);
    return g;
  };
  const ls = (g) => g.s - base;
  // Off the Exit the rider keeps their board; jump at the top of the arc opens the suit
  const a = start(1337);
  let sawFreefall = false;
  let deploy = null;
  for (let i = 0; i < 60 * 4 && !deploy; i++) {
    const press = a.riftFreefall && a.airT > 0.3 && Math.abs(a.vy) < 3;
    a.step(TICK, { jumpPressed: press });
    if (a.riftFreefall) sawFreefall = true;
    deploy = a.consumeEvents().find((e) => e.type === 'wingDeploy') || null;
  }
  assert.ok(sawFreefall, 'the Exit launches the rider on their own gear');
  assert.ok(deploy && deploy.apex && !deploy.auto, 'jump at the apex deploys the suit (APEX DEPLOY)');
  assert.equal(a.vehicle, 'wing');
  // Hands off, it opens by itself before the rider falls far below the flight line
  const b = start(1337);
  let auto = null;
  let lowest = Infinity;
  for (let i = 0; i < 60 * 5 && !auto; i++) {
    b.step(TICK, {});
    const line = b.terrain.riftLine(b.s);
    if (line && b.riftFreefall && b.vy < 0) lowest = Math.min(lowest, b.h - line.h);
    auto = b.consumeEvents().find((e) => e.type === 'wingDeploy') || null;
  }
  assert.ok(auto && auto.auto, 'the suit auto-deploys');
  assert.ok(lowest > -4, `auto-deploy happens at the line (${lowest.toFixed(1)} m)`);
  // Dive: 0.7 s of full pitch-down drops well below the line and builds speed
  const c = start(1337);
  while (ls(c) < 250) c.step(TICK, {});
  const v0 = c.speed;
  const off0 = c.h - c.terrain.riftLine(c.s).h;
  for (let i = 0; i < 42; i++) c.step(TICK, { pitch: -1 });
  const dropped = off0 - (c.h - c.terrain.riftLine(c.s).h);
  assert.ok(dropped > 9, `a dive drops below the line (${dropped.toFixed(1)} m in 0.7 s)`);
  assert.ok(c.speed - v0 > 6, `diving builds speed (+${(c.speed - v0).toFixed(1)} m/s)`);
  // Pull up: the dive's speed buys height back
  const low = c.h - c.terrain.riftLine(c.s).h;
  const vLow = c.speed;
  for (let i = 0; i < 48; i++) c.step(TICK, { pitch: 1 });
  const climbed = c.h - c.terrain.riftLine(c.s).h - low;
  assert.ok(climbed > 8, `pulling up climbs back (${climbed.toFixed(1)} m in 0.8 s)`);
  const vPeak = c.speed;
  for (let i = 0; i < 30; i++) c.step(TICK, { pitch: 1 });
  assert.ok(c.speed < vPeak, `holding the climb spends speed (${vLow.toFixed(0)} → ${vPeak.toFixed(0)} → ${c.speed.toFixed(0)})`);
});

test('Park sections run two lines side by side, and bowls launch every vehicle', () => {
  let parks = 0;
  let bowls = 0;
  for (const seed of GATE_SEEDS.slice(0, 10)) {
    for (let lap = 0; lap < 3; lap++) {
      const p = new CoursePlanner(seed).plan(lap);
      for (const seg of p.segments.filter((g) => g.kind === 'Park')) {
        const jumps = p.jumps.filter((j) => j.rampS >= seg.s0 && j.rampS < seg.s1);
        const side = p.features.filter((f) => f.alt === 'park' && f.s >= seg.s0 && f.s < seg.s1 + 80);
        if (!jumps.length || !side.length) continue;
        parks++;
        for (const f of side) {
          assert.ok(Math.sign(f.u) !== Math.sign(jumps[0].u), `jib line stays on the other side (seed ${seed})`);
          assert.ok(Math.abs(f.u - jumps[0].u) >= 12, 'the two lines are well apart');
          for (const j of jumps) {
            const overlap = f.s < j.landEnd && (f.sEnd || f.s) > j.knuckleS;
            assert.ok(!overlap, `no jib piece spans a knuckle (seed ${seed}, s ${f.s.toFixed(0)})`);
          }
        }
      }
      bowls += p.bowls.length;
    }
  }
  assert.ok(parks >= 5, `two-line park sections appear (${parks})`);
  assert.ok(bowls >= 5, `bowls appear (${bowls})`);
  // Every ground vehicle rides a bowl out and lands it
  const p = new CoursePlanner(1337).plan(0);
  const b = p.bowls[0];
  for (const veh of ['board', 'ski', 'bike']) {
    const g = new ApexGame({ seed: 1337, vehicle: veh });
    g.s = b.dropS - 20;
    g.u = 0;
    g.speed = 55;
    g.course.update(g.s);
    let launched = false;
    let wipe = false;
    for (let i = 0; i < 60 * 5 && g.s < b.exitS; i++) {
      g.step(TICK, {});
      for (const e of g.consumeEvents()) {
        if (e.type === 'bowlLaunch') launched = true;
        if (e.type === 'wipeout') wipe = true;
      }
    }
    assert.ok(launched, `${veh} launches out of the bowl`);
    assert.ok(!wipe && g.mode === 'ground', `${veh} lands the bowl`);
  }
});

test('Chains: a landing rolls into its jib, and jib lines link piece to piece', async () => {
  const { railU, railT } = await import('../src/sim/rails.js');
  const follow = (g, pieces) => {
    const nxt = pieces.find((r) => r.sEnd > g.s + 2) || pieces[pieces.length - 1];
    const tu = railU(nxt, railT(nxt, Math.max(nxt.s, g.s)));
    return { steer: Math.max(-1, Math.min(1, (tu - g.u) * 0.5)) };
  };
  let lines = 0;
  let pieces = 0;
  let hit = 0;
  let chains = 0;
  let chained = 0;
  const shapes = new Set();
  const lengths = [];
  for (const [seed, lap] of [[1337, 0], [229, 0], [77, 0], [4242, 0], [1337, 1], [77, 1]]) {
    const plan = new ApexGame({ seed }).terrain.planner.plan(lap);
    const rails = plan.features.filter((f) => f.type === 'rail' && f.line);
    for (const r of rails) {
      shapes.add(r.shape);
      lengths.push(r.length);
    }
    // one group per jib (round 3: a jib line's segments share a chainId; a single is its own)
    const byKey = new Map();
    for (const r of rails) {
      const k = r.chainId ?? r.id;
      if (!byKey.has(k)) byKey.set(k, []);
      byKey.get(k).push(r);
    }
    const groups = [...byKey.values()].map((g) => g.sort((a, b) => a.s - b.s));
    for (const line of groups) {
      const veh = line[0].biomeId === 'sunset' ? 'ski' : 'board';
      // Chained lines: ride the jump before it at its band centre
      const jump = plan.jumps.find((j) => j.landEnd < line[0].s && line[0].s - j.landEnd < 80 && Math.abs(j.u - line[0].u) < 0.1);
      const g = new ApexGame({ seed, vehicle: veh });
      g.s = jump ? jump.rampS - 3 : line[0].s - 40;
      g.u = jump ? jump.u : line[0].u;
      const v = jump ? (jump.band[0] + jump.band[1]) / 2 : 50;
      g.speed = v;
      g.course.update(g.s);
      const got = new Set();
      for (let i = 0; i < 60 * 10 && g.s < line[line.length - 1].sEnd + 5; i++) {
        g.step(TICK, follow(g, line));
        if (g.s < line[0].s) g.speed = Math.max(g.speed, v * 0.97);
        for (const e of g.consumeEvents()) if (e.type === 'railStart') got.add(e.feature.id);
      }
      lines++;
      pieces += line.length;
      hit += line.filter((r) => got.has(r.id)).length;
      if (jump) {
        chains++;
        if (got.has(line[0].id)) chained++;
      }
    }
  }
  assert.ok(lines >= 6, `jib lines in the first laps (${lines})`);
  assert.ok(hit >= pieces * 0.9, `a rider on the line links its pieces (${hit}/${pieces})`);
  assert.ok(chains >= 3 && chained === chains, `landings roll into their jib (${chained}/${chains})`);
  assert.ok(shapes.size >= 4, `rail shapes vary (${[...shapes]})`);
  assert.ok(Math.max(...lengths) - Math.min(...lengths) >= 16, `rail lengths vary (${Math.min(...lengths)}-${Math.max(...lengths)} m)`);
});

test('Bends: the run turns in every ground biome, stays square through take-offs, and laps join', () => {
  for (const seed of [1337, 229, 77]) {
    const t = new ApexGame({ seed }).terrain;
    const p = t.planner.plan(0);
    const byBiome = {};
    for (const b of p.centre.bends) byBiome[b.biome] = (byBiome[b.biome] || 0) + 1;
    for (const id of ['alpine', 'canyon', 'chasm']) assert.ok(byBiome[id] >= 2, `${id} has bends (${byBiome[id] || 0})`);
    for (const j of p.jumps) {
      for (let s = j.rampS - 40; s <= j.lipS; s += 5) {
        assert.ok(Math.abs(t.centerXSlope(s)) < 0.03, `run-in to ${j.size} at ${s.toFixed(0)} is straight (slope ${t.centerXSlope(s).toFixed(3)})`);
      }
    }
    let maxH = 0;
    for (let s = 0; s < LAP_LENGTH; s += 4) maxH = Math.max(maxH, Math.abs(Math.atan(t.centerXSlope(s))));
    assert.ok(maxH > 15 * Math.PI / 180 && maxH < 32 * Math.PI / 180, `peak heading ${(maxH * 180 / Math.PI).toFixed(1)} deg`);
    // laps join with no step or kink
    const e = LAP_LENGTH;
    assert.ok(Math.abs(t.centerX(e - 0.01) - t.centerX(e + 0.01)) < 0.05, 'centreline continuous across laps');
    assert.ok(Math.abs(t.centerXSlope(e - 0.01) - t.centerXSlope(e + 0.01)) < 0.01, 'heading continuous across laps');
  }
});
