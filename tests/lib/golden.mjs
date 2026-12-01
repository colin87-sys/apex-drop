// Golden hashes for "flight off is unchanged" (plans/flight-paths/PLAN.md T1, step F0.0).
// Recorded on the untouched base before any flight code existed: tools/flight/golden.mjs writes
// tests/golden/flight-off.json; tests/flight-off.test.mjs checks the game still matches it.
import { ApexGame } from '../../src/sim/game.js';
import { MountainTerrain } from '../../src/sim/terrain.js';
import { TICK } from '../../src/sim/constants.js';
import { hashNumbers, inputFor, PROFILES, stateHash } from '../botsHelpers.mjs';

export const GOLDEN_SEEDS = [1337, 229, 4242, 90210];

/** Stable walk of a plan value into numbers and strings (functions and Maps are skipped). */
function walk(v, out, seen) {
  if (v === null || v === undefined) { out.push(-1); return; }
  if (typeof v === 'number') { out.push(v); return; }
  if (typeof v === 'boolean') { out.push(v ? 1 : 0); return; }
  if (typeof v === 'string') { for (let i = 0; i < v.length; i++) out.push(v.charCodeAt(i)); out.push(-2); return; }
  if (typeof v !== 'object' || seen.has(v)) return;
  seen.add(v);
  if (ArrayBuffer.isView(v)) { for (const x of v) out.push(x); return; }
  if (Array.isArray(v)) { out.push(v.length); for (const x of v) walk(x, out, seen); return; }
  for (const k of Object.keys(v).sort()) {
    if (typeof v[k] === 'function') continue;
    for (let i = 0; i < k.length; i++) out.push(k.charCodeAt(i));
    walk(v[k], out, seen);
  }
}

/** Course snapshot: every plan list and the terrain surface over laps 0..2. */
export function courseHash(seed, boss, terrainOpts = {}) {
  const t = new MountainTerrain(seed, { boss, ...terrainOpts });
  const nums = [];
  for (let lap = 0; lap < 3; lap++) {
    const p = t.planner.plan(lap);
    const lists = {};
    for (const k of Object.keys(p)) if (k !== 'profile' && k !== 'centre') lists[k] = p[k];
    walk(lists, nums, new Set());
    const s0 = t.layout.lapStart(lap);
    const s1 = s0 + t.layout.lapLen(lap);
    nums.push(s0, s1);
    for (let s = s0; s < s1; s += 4) {
      nums.push(t.baseY(s), t.baseYSlope(s), t.centerX(s), t.centerXSlope(s), t.halfWidthAt(s));
      for (const u of [-28, -12, 0, 12, 28]) nums.push(t.groundY(s, u));
      const c = t.getChasmInfo(s);
      nums.push(c.inChasm ? 1 : 0, c.depth || 0, c.upcomingDist ?? -1);
      const l = t.riftLine(s);
      nums.push(l ? l.h : -9, l ? l.slope : -9);
      const z = t.getZoneInfo(s);
      nums.push(z.zoneIndex);
    }
  }
  return hashNumbers(nums);
}

/** Sim state after `seconds` with the racer profile (swaps, boost, APEX) and a mid-size pack. */
export function simHash(seed, bots, boss, gameOpts = {}, seconds = 120) {
  const g = new ApexGame({ seed, bots, boss, packSize: 12, ...gameOpts });
  const frames = Math.round(seconds / TICK);
  const trail = [];
  for (let f = 0; f < frames; f++) {
    if (g.over) break;
    g.shields = 3;
    g.step(TICK, inputFor(g, PROFILES.racer, f));
    g.consumeEvents();
    if (f % 600 === 0) trail.push(stateHash(g));
  }
  trail.push(stateHash(g));
  return trail.join(':');
}

export function goldenCases() {
  const course = [];
  for (const seed of GOLDEN_SEEDS) for (const boss of [false, true]) course.push({ seed, boss });
  const sim = [];
  for (const bots of [1, 2]) for (const boss of [false, true]) sim.push({ seed: 1337, bots, boss });
  return { course, sim };
}
