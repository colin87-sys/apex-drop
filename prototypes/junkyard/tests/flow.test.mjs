// Flow (junkyard-proto/park-v2/FLOW-RULES.md 1, junkyard-proto/v2-dense/FABLE-REVIEW.md 3.6): no dead space on any
// line. Each of the eight named lines is ridden by its autopilot, with no wobble and with three seeded wobbles, and
// the gaps between hits are measured (tests/flow.mjs says what a hit and a gap are).
// - No gap over 4.0 s, except a declared rest (flow.mjs RESTS): at most one per zone, at most 6 s.
// - The median gap per line 1.5 to 3.0 s; the time inside gaps over 4 s at most 8% of the run.
// - Every line finishes with no respawn and never runs into a building or a slab's side.
// - Air mix per macro lane: at least 4 airs of 1.8 s and more.
// - The alternatives (FABLE-REVIEW 1.2 and 3.7, stage 3): every field option is ridden from its line (tests/alts.mjs,
//   dense.test's method), and from the end of its hit the next take-off ahead is 4 s away or less (the best next:
//   the nearest feature entry inside a 19 degree cone, timed along the ride on). tools/alt-report.mjs prints it all.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rideFlow, summary, fmtGap, zoneOf } from './flow.mjs';
import { ALTS, ON_LINE, rideAlt, bestNext } from './alts.mjs';

const LINES = ['main', 'yard', 'courts', 'forkLeft', 'blockLeft', 'blockRight', 'provingLeft', 'provingMiddle'];
const SEEDS = [0, 3, 7, 11];

// Gaps that wait on the sim side of FABLE-REVIEW (section 2a, the contour half pipe, with its exit kicker TRK4 and
// exit rollers in trough.js): [line, from, to, max s]. The pipe's walls launch from 40% of their height today and the
// order of walls decides which rider leaves toward the rail field; the forkLeft rider leaves off the right wall.
const PENDING = [
  ['forkLeft', 'TRQR', 'TRR1', 5.5],
];
const pending = (line, g) => PENDING.find(([l, a, b, s]) => l === line && g.from === a && g.to === b && g.dt <= s);

const RUNS = {};
const run = (line, seed) => (RUNS[`${line}/${seed}`] ||= rideFlow(line, { seed }));

for (const line of LINES) {
  test(`flow, ${line}: no gap over 4 s outside one declared rest a zone, rests 6 s at most, no respawn, no crash`, () => {
    const bad = [];
    for (const seed of SEEDS) {
      const o = run(line, seed);
      const tag = `seed ${seed}`;
      if (o.time === null) bad.push(`${tag}: no finish (stopped at pz ${o.z.toFixed(0)})`);
      if (o.respawns) bad.push(`${tag}: ${o.respawns} respawns`);
      for (const c of o.crashes) bad.push(`${tag}: ran into ${c.solid} at (${c.x.toFixed(0)}, ${c.z.toFixed(0)})`);
      const restsByZone = {};
      for (const g of o.gaps) {
        if (g.dt <= 4 || pending(line, g)) continue;
        if (!g.rest) { bad.push(`${tag}: ${fmtGap(g)}`); continue; }
        if (g.dt > 6) bad.push(`${tag}: rest over 6 s: ${fmtGap(g)}`);
        const z = zoneOf(g.x0, g.z0);
        if (restsByZone[z]) bad.push(`${tag}: a second rest in ${z}: ${fmtGap(g)}`);
        restsByZone[z] = true;
      }
    }
    assert.deepEqual(bad, []);
  });
}

test('flow: the median gap of every line 1.5 to 3.0 s, at most 8% of the run inside gaps over 4 s', () => {
  const bad = [];
  for (const line of LINES) {
    const s = summary(run(line, 0));
    if (s.median < 1.5 || s.median > 3.0) bad.push(`${line}: median ${s.median.toFixed(2)} s`);
    if (s.dead > 0.08 * s.time) bad.push(`${line}: ${s.dead.toFixed(1)} s of ${s.time.toFixed(0)} s in gaps over 4 s`);
  }
  assert.deepEqual(bad, []);
});

test('flow: every macro lane has at least 4 airs of 1.8 s and more', () => {
  const bad = [];
  for (const line of ['main', 'yard', 'courts']) {
    const big = run(line, 0).airs.filter((a) => a.air >= 1.8);
    if (big.length < 4) bad.push(`${line}: ${big.length} (${big.map((a) => `${a.id} ${a.air.toFixed(1)}`).join(', ')})`);
  }
  assert.deepEqual(bad, []);
});

// [id, why]: alternatives whose next is over 4 s on purpose or until a later stage builds what follows them
const ALT_PENDING = [
  ['PLA15', 'the fin channel\'s wall: below it is the declared rest, the 24 degree run-in to King One'],
  ['PLA17', 'the fin channel\'s tube: as PLA15'],
  ['CRA15', 'the Crane Yard field (FABLE-REVIEW 3.3, stage 4) stands below it'],
  ['PLA20', 'the Funnel row (stage 4) stands below the powder bank'],
  ['PLA21', 'the Funnel row (stage 4)'],
  ['PLA27', 'the Funnel row (stage 4)'],
];
test('flow, the alternatives: each is used from its line and its next take-off is 4 s or less after it', () => {
  const bad = [];
  for (const f of ALTS) {
    if ((f.peakPz !== undefined && f.pzPeak === undefined) || ON_LINE.has(f.id) || ALT_PENDING.some(([id]) => id === f.id)) continue;
    const rides = rideAlt(f, { all: true });
    if (!Array.isArray(rides)) { if (rides) bad.push(rides); continue; }
    const nexts = rides.filter((o) => !o.why && o.exit).map((o) => bestNext(f, o.exit, o.path));
    if (!nexts.length) { bad.push((rides.find((o) => o.why) || {}).why || `${f.id}: no exit`); continue; }
    const [s, id] = nexts.sort((p, q) => p[0] - q[0])[0];
    if (s > 4) bad.push(`${f.id}: next ${isFinite(s) ? `${s.toFixed(1)} s (${id})` : 'none ahead'}`);
  }
  assert.deepEqual(bad, []);
});
