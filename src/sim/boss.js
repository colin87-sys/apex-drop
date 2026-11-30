// APEX DROP — boss jumps (plans/boss-jumps/PLAN.md). Behind ?boss=1.
//
// A boss jump closes each ground biome: a long straight windup, one big kicker and one long
// landing painted with three tier zones (ROOKIE, PRO, LEGEND; the finale adds APEX). Your speed
// at the lip, relative to your own vehicle's cruise, picks the tier, and LEGEND also needs a
// perfect pop. The launch then solves a "boss float" arc (lighter gravity, no fall multiplier)
// that peaks at the tier's apex height and comes down on the tier's zone, so the hang time is
// long without slowing time (multiplayer-safe). Every jump in race order is bigger than the
// one before (PLAN 4.1).

import { GRAVITY } from './constants.js';

/** LEGEND zone X (m past the lip), LEGEND apex A (m above the lip), drop H at LEGEND (m below the lip), in race order. */
export const BOSS_SIZES = [
  [160, 14, 24], [170, 15, 27], [180, 16, 30], [190, 17, 33],
  [205, 19, 38], [215, 20, 42], [230, 22, 46], [240, 24, 50],
  [260, 26, 56], [275, 28, 62], [290, 30, 68], [340, 38, 75],
];

/** Names in race order (n = 1..12). Jumps 3, 7 and 11 are the wingsuit jumps (Rift Out, later). */
export const BOSS_NAMES = [
  'LIFT GAP', 'CANYON GAP', 'THE EDGE', 'TORII RUN',
  'BREACH', 'FREIGHT GAP', 'KEYHOLE', 'THE DROP',
  "THE GIANT'S BOARD", 'BROADSIDE', 'SUNGATE', 'ERUPTION',
];

/** The landmark set piece each jump shows (placeholder shapes until the art pass). */
export const BOSS_LANDMARKS = [
  'chairlift', 'canyon-gap', 'cliff-edge', 'torii',
  'breach', 'freight-bridge', 'ice-keyhole', 'festival-stage',
  'big-frost-board', 'galleon', 'sungate', 'volcano',
];

/** Tier zone fractions of the LEGEND zone: [X, apex, drop]. */
export const BOSS_TIER_FRAC = {
  ROOKIE: [0.68, 0.55, 0.42],
  PRO: [0.84, 0.73, 0.69],
  LEGEND: [1, 1, 1],
  APEX: [1.12, 1.15, 1.15],
};
/** Half-width of each tier zone, as a fraction of the LEGEND X. */
export const BOSS_ZONE_HALF = 0.07;

/** Entry speed bands as a fraction of the rider's own cruise. LEGEND and APEX need a perfect pop. */
export const BOSS_BANDS = { ROOKIE: 0.93, PRO: 1.01, LEGEND: 1.09, APEX: 1.17 };

/** What each tier earns on landing (PLAN 10.1). boost = fraction of cruise, fading over boostT seconds. */
export const BOSS_REWARDS = {
  ROOKIE: { points: 0, boost: 0, label: 'ROOKIE' },
  PRO: { points: 2500, boost: 0, label: 'PRO!' },
  LEGEND: { points: 5000, boost: 0.25, label: 'LEGEND!!' },
  APEX: { points: 10000, boost: 0, label: 'APEX!!!' },
};
export const BOSS_BOOST_T = 3;

/** Windup seconds per lap (0-based), and the finale's. */
export const BOSS_WINDUP_S = [3.0, 3.25, 3.5];
export const BOSS_FINALE_WINDUP_S = 3.25;

/**
 * Steep kick (PLAN 4.6): Descenders' boss kickers throw you up at 35 to 45 degrees, so you rise
 * high and look down on the landmark. A flat launch at full speed skims just over it, and the
 * landmark hides behind the lip. A steep jump trades forward speed for height: the forward speed
 * in the air is `fwd` x the lip speed (given back on landing), and the tier apexes are scaled by
 * `apex`. Jumps not listed keep the old flat arc until they get the same treatment.
 */
export const BOSS_KICK = {
  4: { fwd: 0.6, apex: 3, perch: { dx: -12, deck: 26, endH: 5 } },
};

/**
 * Perch (TORII RUN): LEGEND lands on the landmark. A deck runs down from the top of a giant gate
 * to a low far edge: its near edge sits on the LEGEND arc `dx` metres before the LEGEND zone
 * centre, it is `deck` metres long, and its far edge is `endH` metres above the landing. A LEGEND
 * flight lands on it (a bonus), rides down it and leaves it moving along it, low, so the
 * touchdown stays on the built landing (a level exit from a high deck carried 50 to 80 m past it).
 * That landing pays LEGEND plus `boost`. `catch` is how far below / above the near edge a flight
 * may cross and still be caught.
 */
export const BOSS_PERCH = { points: 2500, label: 'TORII TOP!', boost: 0.1, catch: [6, 4] };

/** Lip-relative x of the perch deck's near edge for boss b, or null. */
export function bossPerchX(b) {
  const p = bossKick(b.n).perch;
  return p && b.zones && b.zones.LEGEND ? b.zones.LEGEND.x + p.dx : null;
}

/**
 * The perch deck in world terms: { x0, x1, y0, y1 } (lip-relative x, world y). y0 is the LEGEND
 * arc at the near edge, launched from the lip on the centre line; the float's arc in x does not
 * depend on the speed (the solve fixes the apex and the touchdown), so every LEGEND flight crosses
 * it there. y1 is `endH` over the landing at the far edge.
 */
export function bossPerchDeck(b, t) {
  const x0 = bossPerchX(b);
  if (x0 === null) return null;
  const p = bossKick(b.n).perch;
  const z = b.zones.LEGEND;
  const ly = t.groundY(b.lipS, 0) + b.lipH;
  const sl = t.baseYSlope(b.lipS);
  const v = 40;
  const sol = solveBossLaunch(v, z.x, z.apex, ly + sl * z.x - t.groundY(b.lipS + z.x, 0));
  const tt = x0 / v;
  const x1 = x0 + p.deck;
  return { x0, x1, y0: ly + sl * x0 + sol.vy * tt - 0.5 * sol.g * tt * tt, y1: t.groundY(b.lipS + x1, 0) + p.endH };
}

export function bossKick(n) {
  return BOSS_KICK[n] || { fwd: 1, apex: 1 };
}

/** Boss float gravity limits, as a fraction of GRAVITY. */
export const FLOAT_MIN = 0.4;
export const FLOAT_MAX = 1.0;

/**
 * Kicker prop for boss jumps: a scaffold-built tower ten-plus times the rider's height (lip 18 to
 * 24 m), steep (about 45 degrees at the lip) and narrow, so it reads as a tower on the skyline from
 * the top of the run-in. maxGrade caps the windup grade so every biome keeps its drop.
 */
export const BOSS_KICKER = { rampLen: 42, width: 20, maxGrade: -0.18 };

/** Lip height of boss n's kicker (m above the run-in). */
export function bossLipHeight(n) {
  return 15 + 0.22 * BOSS_SIZES[n - 1][1];
}

/**
 * Gap jumps: a canyon cut right across the course between the lip and the ROOKIE zone. Short of
 * ROOKIE you go in (a wipeout that costs about 3 s), so the jump is a real commitment.
 */
export const BOSS_GAPS = {
  2: { depth: 110, fail: 'INTO THE CANYON' },
  5: { depth: 14, fail: 'THROUGH THE ICE' },
  6: { depth: 140, fail: 'INTO THE CANYON' },
  10: { depth: 120, fail: 'INTO THE CANYON' },
  12: { depth: 150, fail: 'INTO THE CRATER' },
};

/**
 * Race-order number (1..12) of the boss jump that closes biome `b` on lap `lap`, or 0 when that
 * biome has none in this build (the Rift's wingsuit jumps come later). Laps past the third reuse
 * the third lap's sizes.
 */
export function bossNumber(lap, b) {
  if (b === 2) return 0;
  const l = Math.min(lap, 2);
  return l * 4 + b + 1;
}

export function isFinale(n) {
  return n === 12;
}

/** Tier names a jump uses, lowest first. */
export function bossTierNames(n) {
  return isFinale(n) ? ['ROOKIE', 'PRO', 'LEGEND', 'APEX'] : ['ROOKIE', 'PRO', 'LEGEND'];
}

/**
 * Lip-relative tier targets for jump n: { tier: { x, apex, drop, x0, x1 } }. Drops are below the
 * lip, so they include the kicker's own height: you fall the tower and then the table's drop.
 */
export function bossTierTargets(n) {
  const [LX, LA, LH] = BOSS_SIZES[n - 1];
  const lip = bossLipHeight(n);
  const out = {};
  for (const t of bossTierNames(n)) {
    const [fx, fa, fh] = BOSS_TIER_FRAC[t];
    const x = LX * fx;
    out[t] = { x, apex: LA * fa * bossKick(n).apex, drop: lip + LH * fh, x0: x - LX * BOSS_ZONE_HALF, x1: x + LX * BOSS_ZONE_HALF };
  }
  return out;
}

/**
 * Pick the tier from the entry speed ratio (speed / own cruise) and the pop. Returns null below
 * the ROOKIE band (the rider is solved short, onto the knuckle).
 */
export function pickTier(ratio, perfect, n) {
  if (isFinale(n) && ratio >= BOSS_BANDS.APEX && perfect) return 'APEX';
  if (ratio >= BOSS_BANDS.LEGEND && perfect) return 'LEGEND';
  if (ratio >= BOSS_BANDS.PRO) return 'PRO';
  if (ratio >= BOSS_BANDS.ROOKIE) return 'ROOKIE';
  return null;
}

/** Tier a touchdown at lip-relative x falls in (the highest zone whose start it has passed). */
export function tierAtX(boss, x) {
  let tier = null;
  for (const t of boss.tierNames) if (x >= boss.zones[t].x0) tier = t;
  return tier;
}

/**
 * Solve the boss float launch, in the take-off frame (the frame air.js uses): heights are relative
 * to the approach line through the rider's launch point, and vy is relative to that line too. The
 * rider leaves at forward speed v and must peak `apex` metres above the line and come down at
 * x = X past the lip, where the ground is `drop` metres below the line. Closed form for constant
 * gravity g' (no fall multiplier, no extra downforce, speed held through the flight):
 *   w^2 = 2 g' A,  w T - g' T^2 / 2 = -H,  T = X / v   =>   sqrt(g') = (sqrt(2A) + sqrt(2(A + H))) / T
 * g' is clamped to [FLOAT_MIN, FLOAT_MAX] x GRAVITY; when the clamp bites, w is re-solved from the
 * touchdown condition alone, so the rider still lands on X with a slightly different apex.
 * Returns { vy, g, apex, T }.
 */
export function solveBossLaunch(v, X, apex, drop) {
  const T = X / Math.max(1, v);
  const A0 = Math.max(0.5, apex);
  const H = drop;
  let g = ((Math.sqrt(2 * A0) + Math.sqrt(2 * Math.max(0, A0 + H))) / T) ** 2;
  const gMin = FLOAT_MIN * GRAVITY;
  const gMax = FLOAT_MAX * GRAVITY;
  let w = Math.sqrt(2 * g * A0);
  if (g < gMin || g > gMax) {
    g = Math.min(gMax, Math.max(gMin, g));
    // w T - g T^2 / 2 = -H  =>  w = (g T^2 / 2 - H) / T
    w = (g * T * T * 0.5 - H) / T;
  }
  const A = w > 0 ? (w * w) / (2 * g) : 0;
  return { vy: w, g, apex: A, T };
}
