// Dense park (docs-plan/V2-CHANGES.md, "Dense park"): every beat of every line stands in a field of alternatives.
// - The counts: a floor of usable features per zone (kickers, rails and wall rides, quarters and banks, spines,
//   rideable boxes, bonk targets), and at least 6 of them in view ahead from every point of the main line.
// - The alt lines: EVERY alternative feature is ridden from its line. The rider starts on the line, where (and as
//   fast as) the line's own autopilot rides it, steers to the feature with one line of points and at most one
//   gesture (a pop for a bonk), uses it, comes down without a respawn and rides on for 3 s.
// - Every alternative is tied to a beat (the 4 m rule is gone: FABLE-REVIEW 3.1).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/park/layout.js';
import { usable, ALTS, rideAlt } from './alts.mjs';
import { KICKER_SIZE } from '../src/park/layout/field.js';

const zoneOf = (x, z) => (L.ZONES.find((q) => x >= q.px[0] && x < q.px[1] && z >= q.pz[0] && z < q.pz[1]) || { name: 'OUTSIDE' }).name;

// The floor per zone (the zone table's names). Before the dense park: Windlip 2, Three Sisters 3, Crossroads 5,
// Blocktown 20, The Fork 4, Proving Line 21, Scrap Garden 35, Last Send 2, Flume 2, Backcountry 3, Crane Yard 11,
// The Courts 17, The Trough 7, The Luge 1 (V2-CHANGES, "Dense park", has the after counts).
// (built in stages: a zone is listed once its fields are in)
const FLOOR = {
  'WINDLIP RIDGE': 14, 'THREE SISTERS': 16, 'THE CROSSROADS': 14, 'THE FLUME': 10, 'BACKCOUNTRY': 10,
  'BLOCKTOWN': 40, 'THE FORK': 14, 'PROVING LINE': 55, 'SCRAP GARDEN': 40, 'THE LAST SEND': 12,
  // stage 4 (FABLE-REVIEW 3.6: the floors rise): the Crane Yard and Courts fields, the Luge. The Trough's 18 waits for
  // the sim side's pipe sides (2a: tables on its decks reached by airing out of the pipe)
  // stage 6: the Courts field and five yard pieces out (the clusters, physics and objects broke them); then the Courts
  // street field (PR 70, 20 to 26), the street lane thread's line rails and pieces (to 30) and the Crane Yard's east
  // lot (21 to 27)
  'CRANE YARD': 27, 'THE COURTS': 30, 'THE LUGE': 8,
};
const VIEW_TO = 2080; // the main line is checked down to here (the stages built so far)

export function zoneCounts() {
  const c = {};
  for (const [, x, z] of usable()) { const n = zoneOf(x, z); c[n] = (c[n] || 0) + 1; }
  return c;
}

test('dense park: a floor of usable features in every zone', () => {
  const c = zoneCounts();
  const low = Object.entries(FLOOR).filter(([n, f]) => (c[n] || 0) < f).map(([n, f]) => `${n} ${c[n] || 0} < ${f}`);
  assert.deepEqual(low, [], JSON.stringify(c));
});

test('dense park: at least 6 usable features in view ahead from every point of the main line', () => {
  const U = usable();
  const P = L.LINES.main;
  const bad = [];
  for (let i = 0; i + 1 < P.length; i++) {
    const [ax, az] = P[i], [bx, bz] = P[i + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 10));
    for (let j = 0; j < n; j++) {
      const x = ax + (bx - ax) * j / n, z = az + (bz - az) * j / n;
      if (z > 2080 || z > VIEW_TO) continue; // past the Last Send's lip only the out-run and the arch are ahead
      // ahead 12 to 170 m, inside a 74 degree wedge (the chase camera's view across) plus 8 m
      const seen = U.filter(([, fx, fz]) => fz > z + 12 && fz < z + 170 && Math.abs(fx - x) <= 0.75 * (fz - z) + 8).length;
      if (seen < 6) bad.push(`(${x.toFixed(0)}, ${z.toFixed(0)}): ${seen}`);
    }
  }
  assert.deepEqual(bad, []);
});

// ---- the fields keep off the lines ----

// The 4 m rule (no alternative within 4 m of a suggested line) is dropped with the dense park's spine fills
// (junkyard-proto/v2-dense/FABLE-REVIEW.md 3.1 rule 3): it let the fields grow only beside the beats, never between
// them, and the lines now ride through their zones' features. Overlaps between groups are tests/park.test.mjs's
// and tests/conflict.test.mjs's; the gaps along every line are tests/flow.test.mjs's.
test('dense park: every alternative is tied to a beat', () => {
  const bad = [];
  for (const a of ALTS) if (!a.beat) bad.push(`${a.id}: no beat`);
  assert.deepEqual(bad, []);
});

// ---- the alt lines ----
// Where each line's autopilot is on the snow, and how fast: one ride of each line with no wobble.

// ---- the alt lines (tests/alts.mjs rides them) ----

test('the alt lines: every alternative is ridden from its line and ridden away', () => {
  const fails = [];
  for (const f of ALTS) {
    const why = rideAlt(f);
    if (why) fails.push(why);
  }
  assert.deepEqual(fails, []);
});

test('the alt lines: every beat has at least 3 alternatives of at least 2 kinds', () => {
  const beats = {};
  for (const f of ALTS) {
    if (f.pzPeak === undefined && f.peakPz !== undefined) continue; // landing mounds go with their kickers
    // (a ledge, a pipe or a tank is a box to ride, a different thing from a thin rail)
    const kind = f.L ? `kicker${f.rot ? '-hip' : ''}-${f.size}` : f.pts ? (['ledge', 'pipe'].includes(f.shape) ? `ledge-${f.shape}` : `rail-${f.shape}`) : f.lipPx !== undefined ? 'wall' : f.at ? 'bonk' : f.pzPeak !== undefined ? 'spine' : 'box';
    (beats[f.beat] ||= []).push(kind);
  }
  const bad = Object.entries(beats).filter(([, k]) => k.length < 3 || new Set(k.map((s) => s.split('-')[0])).size < 2).map(([b, k]) => `${b}: ${k.join(' ')}`);
  assert.deepEqual(bad, []);
});

// ---- variety (junkyard-proto/v2-dense/FABLE-FEATURE-PLAN.md section 5, stage B1) ----
// 117 of 206 kickers were one of three identical shapes (the S, the M, the wedge). A kicker built from a bare size
// key (its height and lip those of KICKER_SIZE) is allowed once per beat; every other kicker of the beat gives its
// own shape. Pending: the kickers stage B3 replaces (FABLE-FEATURE-PLAN 3.3 CL11 the plaza row, 4.1 M12 the final
// field).
const BARE_PENDING = new Set(['PLA1', 'PLA2', 'LSB1', 'LSB4']);
test('variety: at most one bare-size kicker per beat', () => {
  const by = {};
  for (const k of L.KICKERS) {
    const s = k.size && KICKER_SIZE[k.size];
    if (!s || BARE_PENDING.has(k.id) || k.H !== s.H || k.lip !== s.lip) continue;
    (by[k.beat] ||= []).push(`${k.id} ${k.size}`);
  }
  const bad = Object.entries(by).filter(([, ids]) => ids.length > 1).map(([b, ids]) => `${b}: ${ids.join(', ')}`);
  assert.deepEqual(bad, []);
});

test('variety: the usable-feature count does not drop below 378 (the count before stage B1)', () => {
  assert.ok(usable().length >= 378, `${usable().length} usable features`);
});
