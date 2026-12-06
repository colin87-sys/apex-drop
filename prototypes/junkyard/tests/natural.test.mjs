// Natural routes, stage N0 (junkyard-proto/v2-natural/FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN.md 1.2 and 7): the
// Backcountry's routes from the split to the Crossroads, ridden by the autopilot, held at today's numbers. Stage N4
// (the Glade run, the Gut) moves these rows: air share down, steered gates and trees near the line up.
// The table: node tools/natural-report.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { naturalStats, NATURAL_ROUTES } from './natural.mjs';

const STATS = Object.fromEntries(naturalStats().map((s) => [s.route, s]));

// Ratchet rows. N0: today's numbers, air share at most AIR_MAX on every route. N4 (plan 7): the Glade and the Gut
// became lines of their own; their air share at most AIR_MAX_N4, at least 3 steered gates each, and at least 25
// trees within 10 m of the Glade (ridden on N4: 34%, 20%; 3 and 4 gates; 34 trees).
const AIR_MAX = 0.48;
const AIR_MAX_N4 = { glade: 0.36, gut: 0.36 };
const STEERED_MIN = { courts: 0, spurRight: 1, glade: 3, gut: 3 };
const TREES10_MIN = { courts: 0, spurRight: 10, glade: 25, gut: 0 };

test('natural: every route rides through the Backcountry with no respawn and no crash', () => {
  for (const name of Object.keys(NATURAL_ROUTES)) {
    const s = STATS[name];
    assert.ok(s.length > 250, `${name}: rode ${s.length.toFixed(0)} m in the zone`);
    assert.equal(s.respawns, 0, `${name}: respawns`);
    assert.equal(s.crashes, 0, `${name}: crashes`);
  }
});

test(`natural: air share on every Backcountry route at most ${AIR_MAX * 100}%, the Glade and the Gut 36% (ratchet N4)`, () => {
  for (const s of Object.values(STATS)) assert.ok(s.airShare <= (AIR_MAX_N4[s.route] ?? AIR_MAX), `${s.route}: air share ${(s.airShare * 100).toFixed(1)}%`);
});

test('natural: steered gates and trees near the line hold (ratchet N4)', () => {
  for (const [name, min] of Object.entries(STEERED_MIN)) assert.ok(STATS[name].steered >= min, `${name}: ${STATS[name].steered} steered gates, want ${min}`);
  for (const [name, min] of Object.entries(TREES10_MIN)) assert.ok(STATS[name].trees10 >= min, `${name}: ${STATS[name].trees10} trees within 10 m, want ${min}`);
});
