// Lane identity (junkyard-proto/v2-lanes/FABLE-LANE-THEMES-PLAN.md, stage L0, section 5.1). Rides the three lanes
// and the sub-split lines with the autopilot (tests/flow.mjs), puts each hit in a family (src/park/families.js) and
// compares the mix with the themes (src/park/layout/themes.js).
//
// A ratchet: it asserts the row RATCHET[RATCHET_STAGE], which is today's layout as a floor. Each layout stage of
// the plan (L2, L3a, L3b) moves RATCHET_STAGE one row on, so the bands only tighten. The final targets are printed,
// not asserted, until the last row. A failure prints the line, the numbers and the hit ids, so a drift is fixed
// where it happened; `node tools/lane-report.mjs` prints the whole picture.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rideFlow } from './flow.mjs';
import * as L from '../src/park/layout.js';
import { FAMILIES, buildFamilyIndex, mix, cosine, checkLane, checkSplit, fmtMix } from '../src/park/families.js';
import {
  LANE_ROLES, THEMES, THEME_TARGETS, LANE_WINDOW, MAX_COSINE, RATCHET, RATCHET_STAGES, RATCHET_STAGE,
  SPLIT_THEMES, SIDE_CONVENTION, splitTheme,
} from '../src/park/layout/themes.js';

const idx = buildFamilyIndex(L);
const LANES = Object.keys(LANE_ROLES);
const row = RATCHET[RATCHET_STAGE];
const rides = {};
const ride = (line) => rides[line] || (rides[line] = rideFlow(line));
const laneMix = (lane) => mix(ride(lane).hits, idx, ...LANE_WINDOW);

test('lane identity: the themes data is whole', () => {
  // every lane and every sub-split line is a line the autopilot can ride (the plan's rule for lines.test, kept here
  // so this stage touches no file another thread has open)
  for (const lane of LANES) assert.ok(L.LINES[lane], `LANE_ROLES names ${lane}, which is not in LINES`);
  for (const [name, s] of Object.entries(SPLIT_THEMES)) assert.ok(L.LINES[s.line || name], `SPLIT_THEMES.${name} rides ${s.line || name}, which is not in LINES`);
  // three lanes, three different themes, each with a target and a ratchet floor in every stage
  assert.deepEqual([...new Set(Object.values(LANE_ROLES))].sort(), Object.keys(THEMES).sort(), 'LANE_ROLES gives each theme to one lane');
  for (const [T, th] of Object.entries(THEMES)) {
    assert.ok(FAMILIES.includes(th.sig) && FAMILIES.includes(th.foil) && th.sig !== th.foil, `${T}: sig and foil are two families`);
    assert.ok(THEME_TARGETS[T], `${T} has a final target`);
    for (const st of RATCHET_STAGES) assert.ok(RATCHET[st].band[T], `ratchet ${st} has a row for ${T}`);
  }
  if (SIDE_CONVENTION) assert.deepEqual(Object.values(SIDE_CONVENTION).sort(), Object.keys(THEMES).sort(), 'SIDE_CONVENTION gives each side one theme');
  for (const [name, s] of Object.entries(SPLIT_THEMES)) assert.ok(THEMES[splitTheme(s)], `${name} resolves to a theme`);
  assert.ok(RATCHET_STAGES.includes(RATCHET_STAGE));
  // every family the layout names exists, and the overrides are few and printed (the plan's Y2: only The Scoop)
  const overrides = [...idx].filter(([, e]) => e.override).map(([id, e]) => `${id}=${e.fam}`);
  for (const [id, e] of idx) assert.ok([...FAMILIES, 'OTHER'].includes(e.fam), `${id}: family ${e.fam}`);
  assert.ok(overrides.length <= 3, `family overrides: ${overrides.join(' ')}`);
  if (overrides.length) console.log(`family overrides: ${overrides.join(' ')}`);
});

test('lane identity: the ratchet only tightens, and ends at the final targets', () => {
  for (let i = 1; i < RATCHET_STAGES.length; i++) {
    const a = RATCHET[RATCHET_STAGES[i - 1]], b = RATCHET[RATCHET_STAGES[i]];
    assert.ok(b.maxCosine <= a.maxCosine, `${RATCHET_STAGES[i]}: cosine limit loosened`);
    for (const s of a.splits) assert.ok(b.splits.includes(s), `${RATCHET_STAGES[i]}: sub-split ${s} dropped`);
    for (const [T, bands] of Object.entries(a.band)) for (const [f, [lo, hi]] of Object.entries(bands)) {
      const [lo2, hi2] = b.band[T][f] || [0, 1];
      assert.ok(lo2 >= lo && hi2 <= hi, `${RATCHET_STAGES[i]}: ${T} ${f} band loosened`);
    }
  }
  const last = RATCHET[RATCHET_STAGES[RATCHET_STAGES.length - 1]];
  assert.ok(last.maxCosine <= MAX_COSINE, 'the last row meets the final cosine');
  assert.deepEqual([...last.splits].sort(), Object.keys(SPLIT_THEMES).sort(), 'the last row checks every sub-split');
  for (const [T, bands] of Object.entries(last.band)) for (const [f, [lo, hi]] of Object.entries(bands)) {
    const [tlo, thi] = THEME_TARGETS[T].band[f];
    assert.ok(lo >= tlo && hi <= thi, `the last row's ${T} ${f} band is inside the final target`);
  }
});

for (const lane of LANES) {
  test(`lane identity: ${lane} (${LANE_ROLES[lane]}) within ratchet ${RATCHET_STAGE}, pz ${LANE_WINDOW.join(' to ')}`, () => {
    const T = LANE_ROLES[lane], m = laneMix(lane);
    const bad = checkLane(m, THEMES[T], row.band[T]);
    const towards = checkLane(m, THEMES[T], THEME_TARGETS[T].band, THEME_TARGETS[T]);
    console.log(`${lane} (${T}): ${fmtMix(m, false)}; to the final target: ${towards.length ? towards.join('; ') : 'met'}`);
    assert.deepEqual(bad, [], `${lane} (${T}): ${fmtMix(m)}`);
  });
}

test(`lane identity: the three lanes differ (cosine at most ${row.maxCosine.toFixed(2)}, final ${MAX_COSINE.toFixed(2)})`, () => {
  const bad = [];
  for (let i = 0; i < LANES.length; i++) for (let j = i + 1; j < LANES.length; j++) {
    const c = cosine(laneMix(LANES[i]).share, laneMix(LANES[j]).share);
    console.log(`cosine ${LANES[i]} ~ ${LANES[j]}: ${c.toFixed(2)}`);
    if (c > row.maxCosine + 1e-9) bad.push(`${LANES[i]} ~ ${LANES[j]} ${c.toFixed(2)}`);
  }
  assert.deepEqual(bad, []);
});

for (const [name, S] of Object.entries(SPLIT_THEMES)) {
  const on = row.splits.includes(name);
  test(`lane identity: sub-split ${name} (${S.name})${on ? '' : `, from a later stage`}`, { skip: on ? false : `checked from a later ratchet stage than ${RATCHET_STAGE}` }, () => {
    const T = splitTheme(S), line = S.line || name;
    const m = mix(ride(line).hits, idx, ...S.win);
    assert.deepEqual(checkSplit(m, THEMES[T], S), [], `${name} (${T}, ${line}, pz ${S.win.join(' to ')}): ${fmtMix(m)}`);
  });
}
