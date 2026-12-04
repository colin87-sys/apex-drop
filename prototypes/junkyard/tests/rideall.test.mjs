// Ride every feature (tests/rideall.mjs): each of the park's usable features, line features and alternatives alike,
// ridden on its own approach at the line's speed with the autopilot, as the player would take it from the line. A
// ride fails on a problem a player would call broken: never reached, another feature in the way, a crash or a
// respawn, no take-off, a long air onto flat snow, a landing on a rail or a box, too slow out, or dead space after
// it. Known problems are listed below with their reason; anything new fails.
//
// The full matrix (three arrival speeds, 1.5 m either side of the line, a pop in the gold zone, at the lip and a beat
// early: about 4,200 rides) is tools/ride-all.mjs; the real-touch taps in the built game are tools/ride-touch.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rideAll } from '../tools/ride-all.mjs';
import { features } from './rideall.mjs';

// [id, cause, why it is kept for now]. `sim` is for the prototype's simulation (rider.js and its constants), `layout`
// for a layout change that needs a design call (no small move fixes it without breaking the field around it).
const QUARTER_EXIT = 'sim: a quarter or bank sends the rider back at RIDE.SPEED_MIN (6 m/s); FABLE-REVIEW 2a';
const KNOWN = [
  // flat landings (1.2 s or more of air onto less than 12 degrees) that no move of up to 20 m along or 8 m across fixes
  // without breaking the field around it (dense, flow, conflict and the size-variety rules)
  ['BFB6', 'flat-landing', 'layout: 1.8 s onto 8 degrees; turned to rot -12 it lands on the face but its next hit is 5.7 s away (flow.test)'],
  // (BCM5 and BCM6 cleared in round 2 N4: ridden from their own line, the Glade, they land on the face)
  ['LSA18', 'flat-landing', 'layout: the Chute wedge throws 2 s off the Plunge onto the flat'],
  ['BFF4', 'flat-landing', 'layout: the Spur kicker lands on the edge of the full-width bench (pz 403 to 415) at 23 m/s and on its flat at 21; past the bench it flies over BFC6, and right of it the next hit is 5 s away'],
  ['CRA14', 'flat-landing', 'layout: the bell (was a hoop: N2) off CRA4 needs a pop, and the popped air lands on the flat'],
  // slow out
  // lane themes L2: BTA4's slow-out and BTB1's landing on BTA5 stopped once blockRight became Scaffold Alley (the
  // features' approach speeds are sampled from the lines' rides)
  ['BTQ1', 'slow-out', QUARTER_EXIT], ['BTQ2', 'slow-out', QUARTER_EXIT], ['BTB1', 'slow-out', QUARTER_EXIT],
  ['BTB3', 'slow-out', QUARTER_EXIT],
  ['PLA21', 'slow-out', 'layout: 31 km/h out onto the fin channel\'s flat'],
  ['CTR7', 'slow-out', 'layout: 32 km/h off the end of the long court rail'],
  // dead space after (over 5 s); flow.test.mjs measures the best of several starts and lists its own pending ones
  ['WRB8', 'dead-after', 'layout: 5.02 s to WRM4 (marginal)'],
  ['CTK7a', 'dead-after', 'harness: its only clean start is on the main line at pz 450 (the courts line\'s starts pass the fence walls CTR1 and CTR2 first); from the courts line the bar CTA6 follows in 1.6 s'],
  ['PLA17', 'dead-after', 'layout: flow.test ALT_PENDING (the fin channel\'s tube)'],
  // not reached, crashes, landings on a rail
  ['BTA20', 'no-approach', 'harness: a ground tap on blockLeft (world-objects plan 5.5) has no kicker or rail before it to pop from'],
  ['TRK5', 'no-approach', 'pipe plan P5: the left deck line beside The Trough is reached by an exit over the left wall (tests/pipeexit.test.mjs), not from a line point'],
  ['TRR3', 'no-approach', 'pipe plan P5: the left deck line beside The Trough is reached by an exit over the left wall (tests/pipeexit.test.mjs), not from a line point'],
  ['TRK6', 'no-approach', 'pipe plan P5: the left deck line beside The Trough is reached by an exit over the left wall (tests/pipeexit.test.mjs), not from a line point'],
  ['YDQ2', 'no-approach', 'layout: after the kicker swaps no Yard or main line point leads to the Sump quarter'],
  // round 2 N4 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 5.2): the Backcountry rebuilt as the Glade and the Gut
  ['BFF6', 'crash', 'harness: started from the courts line, the straight way to the Spur drift crosses the top of the Glade\'s forest; a player reaches it from the Spine, 4 m beside it'],
  ['BCC3', 'dead-after', 'layout: the Couloir lip BCC2 that followed the Snow fence came out in N4; the creek gap of N5 (pz 464) is its next hit'],
  ['BCQ2', 'dead-after', 'layout: the Gut bank\'s next hits are the Gut\'s slalom gates (flow hits, not features) and the cabin BCH1 at 7 s'],
  ['BTR5', 'crash', 'layout: the roof ledge is reached by the ROOF GAP off BTK2; from the line the way passes BTD3 and BTD4'],
  ['BTR5', 'overshoot', 'layout: as above (the gap\'s kicker is ridden to reach the roof, past its landing)'],
  ['GDA1', 'crash-after', 'layout: steering back to the Garden line from the side rail cuts across container D2'],
  // physics audit (launch law, cased landings, snow walls): new on the re-measured physics, each a layout call for the
  // L4 pass (the airs are shorter and flatter, so landings and gaps tuned on the old launches moved)
  ['WRM2', 'crash-after', 'physics audit C3: the harness steers straight back to the line through BF-EXCAVATOR, now a wall on the snow'],
  ['BFF2', 'crash-after', 'physics audit C3: the harness steers straight back to the line through BF-TRUCK2, now a wall on the snow'],
  ['BFB5', 'crash-after', 'physics audit C3: the harness steers straight back to the line through BF-TRUCK1, now a wall on the snow'],
  ['Q2', 'crash', 'physics audit C3: the harness cuts straight from gardenRight through crane C2\'s mast (the line itself passes 6 m clear)'],
  ['GDA6', 'dead-after', 'physics audit C3: 5.4 s to the next hit after sliding round a wall on the way back'],
  ['WRB9', 'flat-landing', 'physics audit L4: the popped air off its kicker lands 1.25 s onto 8.4 degrees'],
  ['BFM4', 'dead-after', 'physics audit L4: 5.3 s to CRK2 (the shorter air lands further from it)'],
  ['FLA4', 'dead-after', 'physics audit L4: 5.2 s to BFB6'],
  ['PLA12', 'dead-after', 'physics audit L4: 9.3 s to PLK2 (was a flat landing; the popped air now lands short of the line)'],
  ['YDWR1', 'crash-after', 'physics audit L4: the rail\'s end hop lands into a 40 degree face (a cased landing, 22 km/h) and rolls into YDD3e'],
  ['YDWR1', 'air-crash', 'physics audit L4: as above, the hop after the case meets YDD3e\'s side'],
  ['YDWR1', 'slow-out', 'physics audit L4: as above'],
  ['FKR1', 'slow-out', 'physics audit L4: 31 km/h (marginal) off the rail\'s end'],
  ['FKA7', 'land-on-rail', 'physics audit L4: the hoop\'s popped air lands on rail FKB2 (was a flat landing)'],
  // stage N3 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 4.3, 4.4): the transfer rails take the line points these starts used
  ['CTR1', 'crash-after', 'harness (N3): the gas main CTR9 now fills the courts bench at pz 504 to 518, where its start was; from higher up the courts line meets CTK0 and CTR9 first, so the start falls back to the main line at pz 343'],
  ['CTA2', 'crash', 'harness (N3): as CTR1, the fallback start is the main line at pz 267, 300 m above it'],
  ['CTA2', 'crash-after', 'harness (N3): as CTR1'],
  ['BTA21', 'crash', 'harness (N3): blockRight\'s Hop bar BTR10 (pz 725 to 739) takes the line point at pz 721 its start used; the fallback is the main line at pz 655, across the Block Hop container'],
  // stage N2 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 2.4): the Gantry portal has no magnet, so forkLeft's air off WAK1 is
  // 1 cm different and its 0.1 s samples at the Garden gate shift; the best start for GDA1 is then yard's point at
  // (-34.0, 1612.1) (base: second best, cost 5.84 against forkLeft's 5.60), 2 m above the gate container GATE@-36,1616
  ['GDA1', 'crash', 'harness (N2): the start falls on the yard line\'s point 2 m above the gate container, which the approach clips'],
  ['YDR7', 'slow-out', 'layout (N3): the idle rider grinds the Plumb bar YDR8 first and reaches the Crate bar at 33 km/h, so it leaves at the grind minimum, 29 km/h (a player can pop YDR8 to YDR7: gapTo)'],
];
// causes that are measured and reported but do not fail the test: 4 to 5 s to the next hit (FLOW-RULES's planned
// limit is 4 s; flow.test.mjs checks it with the best of several starts), and the Garden's scripted features
const REPORT_ONLY = new Set(['dead-marginal', 'garden-scripted']);

const ROWS = await rideAll({ nominal: true });

test('ride every feature: every one is ridden at the line\'s speed from its line', () => {
  const ids = new Set(features().map((f) => f.id));
  assert.equal(ROWS.length, ids.size);
  const notReached = ROWS.filter((r) => !r.reached && !r.problems.some((p) => p.cause === 'garden-scripted' || KNOWN.some(([id, c]) => id === r.id && c === p.cause)));
  assert.deepEqual(notReached.map((r) => `${r.id}: ${r.problems.map((p) => p.what).join('; ')}`), []);
});

test('ride every feature: no new problem at the line\'s speed on the approach\'s centre', () => {
  const bad = [];
  const seen = new Set();
  for (const r of ROWS) {
    for (const p of r.problems) {
      if (REPORT_ONLY.has(p.cause)) continue;
      const k = KNOWN.find(([id, cause]) => id === r.id && cause === p.cause);
      if (k) { seen.add(`${r.id}|${p.cause}`); continue; }
      bad.push(`${r.id} (${r.kind}${r.alt ? ', alt' : ''}): ${p.cause}: ${p.what}`);
    }
  }
  const marginal = ROWS.filter((r) => r.problems.some((p) => p.cause === 'dead-marginal'));
  console.log(`known problems: ${seen.size}; 4 to 5 s to the next hit: ${marginal.map((r) => r.id).join(', ')}`);
  assert.deepEqual(bad, []);
});

test('ride every feature: every known problem still happens (fixed ones come off the list)', () => {
  const gone = KNOWN.filter(([id, cause]) => !ROWS.some((r) => r.id === id && r.problems.some((p) => p.cause === cause)));
  assert.deepEqual(gone.map(([id, cause]) => `${id} ${cause}`), []);
});
