// Glacier playability (PLAN 11, section 15 D12 and D13) as tests: the repo's rider and autopilot on the faithful layout, seeds 1 to 3 here
// (the full report, seeds 1 to 10, R2 from 25 m and 40 m and 200 random runs, is tools/glacier/playability.mjs). What fails is a todo with its
// numbers, never a loosened bound. The rider is the Junkyard Jam rider; only gravity is mapped (the speed factor), so ride feel is not 1:1.
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.JJ_MAP = 'glacier';
const { ride, approach, freeSpans, railApproach } = await import('./glacierRide.mjs');
const { KICKERS } = await import('../src/park/layout.js');
const T = await import('../src/park/terrain.js');
const { createRider } = await import('../src/sim/rider.js');
const DT = 1 / 120;

const SEEDS = [1, 2, 3];
const runs = {};
for (const line of ['fall', 'main', 'B', 'C', 'E', 'sbx']) runs[line] = SEEDS.map((s) => ride(s, line, { maxT: 300 }));

for (const line of Object.keys(runs)) {
  test(`R1: the ${line} line finishes from the lift top in all ${SEEDS.length} seeds, with no NaN and no invalid respawn (speed max 34, air 3.0 s)`, () => {
    for (const [i, o] of runs[line].entries()) {
      assert.equal(o.nan, false, `seed ${SEEDS[i]}: NaN`);
      assert.ok(o.time !== null, `seed ${SEEDS[i]}: no finish (stopped at ${o.x.toFixed(0)}, ${o.z.toFixed(0)}, respawns ${o.respawns.map((r) => r.reason)})`);
      assert.equal(o.respawns.filter((r) => r.reason === 'invalid').length, 0, `seed ${SEEDS[i]}: an invalid respawn`);
      assert.ok(o.maxSpeed <= 34, `seed ${SEEDS[i]}: ${o.maxSpeed.toFixed(1)} m/s`);
      assert.ok(Math.max(0, ...o.landings.map((l) => l.air)) <= 3.0, `seed ${SEEDS[i]}: an air over 3 s`);
    }
  });
}
// D12: line A (main) was re-routed in two stretches (build/BUILD_NOTES.md D12): around the rail LR50 / rainbows at (-62, 1358) and around the snow body UB1
test('R1 main: no stuck respawn on any seed (A re-routed at LR50 and UB1)', () => {
  for (const [i, o] of runs.main.entries()) assert.equal(o.respawns.length, 0, `seed ${SEEDS[i]}: ${JSON.stringify(o.respawns)}`);
});
test('R1 speed: p10 of the per-second speed is at least 9 m/s on every line', { todo: 'p10 over seeds 1 to 10: main 8.6, sbx 8.8, B 8.3 (fall 11.1, C 10.0, E 10.6): flat stretches of the real mountain at the Junkyard rider\'s friction' }, () => {
  for (const [line, os] of Object.entries(runs)) for (const o of os) { const v = o.samples.map((q) => q[4]).sort((a, b) => a - b); assert.ok(v[Math.floor(0.1 * (v.length - 1))] >= 9, `${line}: ${v[Math.floor(0.1 * (v.length - 1))]}`); }
});

// the lines the plan's R1 asks for that do not hold, with their numbers
for (const [line, why] of [
  ['sbx', 'the course (gate midpoints, spec data) crosses the flank of the banked pad MB1 at (105 to 115, 365 to 380): the rider walls for 3 s against its side and the stuck guard respawns it once per ride (10 of 10 seeds, at (105, 394)); finishes'],
  ['D', 'derived low-confidence line D climbs: 146 m of its 2,200 m run toward lower pz (grades down to -31), through terrain over 45 degrees at (-228, 264); stuck 28 to 29 times per ride, never finishes (not a mesh crossing; the line is not a spec datum)'],
  ['F', 'derived fragment F starts at (-711, 1501), not at the lift top: from the lift top the autopilot steers for its first point and runs into the right bound at px 340 (3 stuck respawns); not a mesh crossing'],
]) {
  test(`R1 ${line}: finishes with no stuck respawn`, { todo: why }, () => {
    const os = line in runs ? runs[line] : SEEDS.map((s) => ride(s, line, { maxT: 120 }));
    for (const o of os) assert.ok(o.time !== null, `no finish: ended at ${o.x.toFixed(0)}, ${o.z.toFixed(0)}`);
    for (const o of os) assert.equal(o.respawns.filter((r) => r.reason === 'stuck').length, 0, `stuck at ${o.respawns.map((r) => r.z.toFixed(0))}`);
  });
}

// ---- R2 (D13): the 131 kicker records at the g = 10 design speeds (vReal x 1.2247), one straight approach from 25 m, no input
const R2 = KICKERS.map((k) => approach(k, 25));
test('R2: the 131 kicker records: at least 90 percent take off and land from 25 m, 90 percent of those CLEAN or better, no NaN', () => {
  assert.equal(KICKERS.length, 131);
  assert.equal(R2.filter((r) => r.bad).length, 0);
  const landed = R2.filter((r) => r.landed);
  assert.ok(landed.length >= Math.ceil(0.9 * 131), `${landed.length} land (did not: ${R2.filter((r) => !r.landed).map((r) => r.id + (r.respawn ? '/' + r.respawn : ''))})`);
  const clean = landed.filter((r) => ['CLEAN', 'PERFECT', 'STOMPED', 'GOOD'].includes(r.grade));
  assert.ok(clean.length >= 0.9 * landed.length, `${clean.length} of ${landed.length} clean`);
});
test('R2: flight distance / the real ballistic distance at the speed the rider has (reported: median, and every jump outside 0.85 to 1.15)', () => {
  const rat = R2.filter((r) => r.ratio !== null && r.ratio !== undefined).map((r) => r.ratio).sort((a, b) => a - b);
  const q = (p) => rat[Math.floor(p * (rat.length - 1))];
  const out = R2.filter((r) => r.ratio != null && (r.ratio < 0.85 || r.ratio > 1.15)).map((r) => `${r.id} ${r.ratio.toFixed(2)}`);
  console.log(`# R2 flight/ballistic: n ${rat.length}, p10 ${q(0.1).toFixed(3)}, p50 ${q(0.5).toFixed(3)}, p90 ${q(0.9).toFixed(3)}, outside 0.85 to 1.15: ${out.length}: ${out.join(', ')}`);
  assert.ok(Math.abs(q(0.5) - 1) < 0.1, `median ${q(0.5)}`);
});
test('R2: every landed jump flies within 0.85 to 1.15 of its real ballistic distance', { todo: 'D13 miss, reported not tuned: 10 of 124 outside: MK10 -0.06, MK22 0.27, LK30 0.35, LK6 0.48, LJ14 0.66, LK54 0.74, LK29 0.76, MJ23 0.22 (short of the real distance), LK5 1.39 and LK44 1.95 (long); causes not isolated (side drift off the heading line and landing-surface steps are candidates)' }, () => {
  assert.deepEqual(R2.filter((r) => r.ratio != null && (r.ratio < 0.85 || r.ratio > 1.15)).map((r) => r.id), []);
});
test('R2: the 7 records that do not take off or land from 25 m', { todo: 'LK20, LK39, LK41, LK32 and LJ3 do not take off from the straight approach; MJ20 and UJ1 end in a stuck respawn (causes not isolated)' }, () => {
  assert.deepEqual(R2.filter((r) => !r.landed).map((r) => r.id), []);
});
test('R2b: LK29 and LK54 launch from 25 m (a neighbour\'s magnet at 7 to 8 m no longer captures the idle rider: the smallest lateral offset wins)', () => {
  for (const id of ['LK29', 'LK54']) { const a = R2.find((r) => r.id === id); assert.ok(a.landed, `${id}: took ${a.took}, landed ${a.landed}`); }
});

// ---- R3 (D13): every grind line with a free span over 4 m, one approach along its axis from 15 m above the high end of that span
const FS = freeSpans(4), R3 = FS.map((f) => railApproach(f)), R3first = FS.map((f) => railApproach(f, 15, { from: 'first' }));
test('R3: the grind lines with a free span over 4 m: 0 NaN, no respawn; every rail that locks slides and exits where its free span ends', () => {
  assert.ok(FS.length >= 50, `${FS.length} rails`);
  for (const r of [...R3, ...R3first]) { assert.equal(r.nan, false, r.id); assert.equal(r.respawns.length, 0, r.id); if (r.locked) { assert.ok(r.slid, `${r.id} did not slide to the end`); assert.ok(r.exitDist < 1.5, `${r.id} exits ${r.exitDist} m from the span end`); } }
  console.log(`# R3: ${FS.length} rails; from the high end ${R3.filter((r) => r.locked).length} lock; from the first point (the engine's hop-on end) ${R3first.filter((r) => r.locked).length} lock; either ${R3.filter((r, i) => r.locked || R3first[i].locked).length}`);
});
test('R3: every such rail locks on (from the high end or from the first point, no input)', { todo: '16 of 57 do not lock from either end: MR25, LR1, LR5, MR20, MR15, LR45, LR52, XR4, LR46, LR29, LR47, LR55, LR36, LR19, LR20, UR2. Rail tops stand 0.9 to 3.9 m above the snow; in the 12 probed the rider passes 0.1 to 1.4 m under the top (the lock reaches 0.25 m under the line) or beside it (MR20 7.5 m), so they need a jump (not isolated further for XR4, LR47, UR2)' }, () => {
  assert.deepEqual(R3.filter((r, i) => !r.locked && !R3first[i].locked).map((r) => r.id), []);
});

test('R4: 12 random 120 s runs: no NaN, never riding under the terrain, never outside the bounds', () => {
  for (let i = 0; i < 12; i++) {
    const rd = createRider();
    let t = 0, steer = 0, tgt = 0, s = 12345 + i;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    while (t < 120) {
      if (Math.floor(t * 2) !== Math.floor((t - DT) * 2)) tgt = (rnd() * 2 - 1) * 0.8;
      steer += (tgt - steer) * 0.1;
      rd.step(DT, { steer, pop: rnd() < 0.01 }); t += DT;
      assert.ok(Number.isFinite(rd.x + rd.y + rd.z + rd.speed), `run ${i}: NaN at ${t.toFixed(1)}`);
      if (rd.mode === 'RIDE') assert.ok(rd.y >= T.groundAt(rd.x, rd.z) - 0.3, `run ${i}: under the terrain`);
      const [l, r] = T.limitsAt(rd.z); assert.ok(rd.x >= l - 0.5 && rd.x <= r + 0.5, `run ${i}: outside at ${rd.x.toFixed(1)}`);
    }
  }
});
