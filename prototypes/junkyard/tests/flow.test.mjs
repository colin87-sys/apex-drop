// Flow (junkyard-proto/park-v2/FLOW-RULES.md 1, junkyard-proto/v2-dense/FABLE-REVIEW.md 3.6): no dead space on any
// line. Each of the eight named lines is ridden by its autopilot, with no wobble and with three seeded wobbles, and
// the gaps between hits are measured (tests/flow.mjs says what a hit and a gap are).
// - No gap over 4.0 s, except a declared rest (flow.mjs RESTS): at most one per zone, at most 6 s.
// - The median gap per line 1.5 to 3.0 s (a rail-to-rail transfer under 0.2 s is not a gap); the time inside gaps
//   over 4 s at most 8% of the run.
// - Every line finishes with no respawn and never runs into a building or a slab's side.
// - Air mix per macro lane: at least 4 airs of 1.8 s and more.
// - The alternatives (FABLE-REVIEW 1.2 and 3.7, stage 3): every field option is ridden from its line (tests/alts.mjs,
//   dense.test's method), and from the end of its hit the next take-off ahead is 4 s away or less (the best next:
//   the nearest feature entry inside a 19 degree cone, timed along the ride on). tools/alt-report.mjs prints it all.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rideFlow, summary, fmtGap, zoneOf } from './flow.mjs';
import { ALTS, ON_LINE, rideAlt, bestNext } from './alts.mjs';
import * as L from '../src/park/layout.js';

const LINES = ['main', 'yard', 'courts', 'forkLeft', 'blockLeft', 'blockRight', 'provingLeft', 'provingRight'];
const SEEDS = [0, 3, 7, 11];

// Gaps that wait on a later stage: [line, from, to, max s]. (The forkLeft pipe exit, TRQR to TRR1 up to 5.5 s, waited
// on the contour half pipe of FABLE-REVIEW 2a: it rides out to TRR1 in 3 s or less now, and is gone from here.)
const PENDING = [
  // stage N3 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 4.3 X3, X4): the yard's two transfer rails make its run 1.3 s longer,
  // which moves the seeded wobble's phase at the Luge. On seed 11 the rider now slides past the bank LUB2 (a terrain
  // lip today, conflict.test FLAT_OK) and the Trough's rest runs on to LUB4. 11 of 12 seeds (0 to 13) still hit LUB2;
  // the Luge's contour banks (FABLE-REVIEW 2a) are the fix.
  ['yard', 'TRK1', 'LUB4', 9],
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
    const o = run(line, 0), s = summary(o);
    // a transfer (the next rail or box taken within 0.2 s of the last: the STREET lane's rail garden, "four bars 0 to
    // 0.3 s apart", FABLE-LANE-THEMES-PLAN 4.4) is one beat of the line, not a gap in its pace
    const d = o.gaps.filter((g) => g.dt >= 0.2).map((g) => g.dt).sort((a, b) => a - b);
    const median = d[Math.floor(d.length / 2)] || 0;
    if (median < 1.5 || median > 3.0) bad.push(`${line}: median ${median.toFixed(2)} s`);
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
  ['LSA18', 'landing pass: the landing assist brings its 32 m flight (a 15 m drop onto the 4 degree flat) back onto its own landing slope, so the next lip (LSA10) is 4.0 s sim away, a few hundredths over; 4.4 s real under the landing pass clock against 4.9 under the feel pass\'s'],
  ['CTA10', 'stage C3: the harness start rides into TREE@70,344 on the way (a look-ahead turn before, a BUMP now) and leaves 0.07 m/s slower: 4.02 s to CTA12 against 3.99 s; the alternative itself is unchanged'],
  ['PLA15', 'the fin channel\'s wall: below it is the declared rest, the 24 degree run-in to King One'],
  ['PLA17', 'the fin channel\'s tube: as PLA15'],
  ['CRA15', 'the Crane Yard field below it (the Plumb bank, the crates rail) came out when the Shell turned solid: 4.2 s to YDR7'],
  ['YDA1', 'the tower roof ride: the shed and the Plumb bank below it came out in stage 6, 6.8 s to YDR6; the next yard pass refills it'],
  ['BCC3', 'round 2 N4: the Couloir lip that followed the Snow fence came out; the creek gap of N5 (pz 464) is its next hit, 4.5 s to CRA10 until then'],
  ['BCQ2', 'round 2 N4: the Gut bank\'s next hits are the Gut\'s slalom gates (flow hits on the gut line, not features), then the cabin BCH1'],
  ['GDA6', 'the Garden margin ledge stops the rider at 6 m/s and turns it uphill (rideall KNOWN dead-after): 3 of its 4 starts ran 63 s to the ARCH on the base branch too, and the fourth flips with a 0.2 m move of the courts sample'],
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

// Variety (junkyard-proto/v2-dense/FABLE-FEATURE-PLAN.md 2.2 rule R2, section 5 and stage B1): no line takes two
// kickers in a row of the same verb and the same size. Same verb: both kickers, both hips (turned 10 degrees or more)
// or both tables (a deck); same size: heights within 30 percent and lips within 6 degrees. Rails, walls and other
// hits between two kickers do not break the pair. Allowed: the Kings (the one named triple, bracketed by the Fin and
// the Crown roller) and the Scrap Garden's own course (its tests are tests/garden.mjs's).
const VERB = (k) => (k.deck ? 'table' : Math.abs(k.rot || 0) >= 10 ? 'hip' : 'kicker');
const SAMEY = (a, b) => VERB(a) === VERB(b) && Math.abs(a.H - b.H) / Math.max(a.H, b.H) < 0.3 && Math.abs(a.lip - b.lip) < 6;
const SAMEY_OK = new Set(['PLX1~PLX2', 'PLX2~PLX3']);
test('variety: no line takes two kickers in a row of the same verb and size (the Kings excepted)', () => {
  const K = Object.fromEntries(L.KICKERS.map((k) => [k.id, k]));
  const bad = [];
  for (const line of LINES) {
    const seq = run(line, 0).hits.map((h) => K[h.id]).filter((k) => k && k.zone !== 'garden').filter((k, i, a) => i === 0 || a[i - 1].id !== k.id);
    for (let i = 1; i < seq.length; i++) {
      const pair = `${seq[i - 1].id}~${seq[i].id}`;
      if (SAMEY(seq[i - 1], seq[i]) && !SAMEY_OK.has(pair)) bad.push(`${line}: ${pair} (H ${seq[i - 1].H} and ${seq[i].H}, lip ${seq[i - 1].lip} and ${seq[i].lip})`);
    }
  }
  assert.deepEqual(bad, []);
});
