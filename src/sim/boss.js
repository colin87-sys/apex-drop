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
import { BIOME_DESIGN } from './grammar.js';

/** LEGEND zone X (m past the lip), LEGEND apex A (m above the lip), drop H at LEGEND (m below the lip), in race order. */
export const BOSS_SIZES = [
  [160, 14, 24], [170, 15, 27], [180, 16, 30], [190, 17, 33],
  [205, 19, 38], [215, 20, 42], [230, 22, 46], [240, 24, 50],
  [260, 26, 56], [275, 28, 62], [290, 30, 68], [340, 38, 75],
];

/** Names in race order (n = 1..12). Jumps 3, 7 and 11 are the wingsuit jumps (Rift Out, later). */
export const BOSS_NAMES = [
  'LIFT GAP', 'TWISTER', 'THE EDGE', 'TORII RUN',
  'BREACH', 'FREIGHT GAP', 'KEYHOLE', 'BASS DROP',
  "THE GIANT'S BOARD", 'WINGSPAN', 'SUNGATE', 'ERUPTION',
];

/** The landmark set piece each jump shows (placeholder shapes until the art pass). */
export const BOSS_LANDMARKS = [
  'chairlift', 'twister', 'cliff-edge', 'torii',
  'breach', 'freight-bridge', 'ice-keyhole', 'boombox',
  'big-frost-board', 'pterosaur', 'sungate', 'volcano',
];

/** Tier zone fractions of the LEGEND zone: [X, apex, drop]. */
export const BOSS_TIER_FRAC = {
  ROOKIE: [0.68, 0.55, 0.42],
  PRO: [0.84, 0.73, 0.69],
  LEGEND: [1, 1, 1],
  APEX: [1.15, 1.15, 1.15],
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

/**
 * Meter run (the person, 2026-11-30: "drop in, ride through features to build the meter for the
 * ramp"): seconds of dense features, at the biome's design speed, laid right before every boss
 * windup. The biome grows by it on top of the jump's own footprint, so the act keeps its length.
 */
export const BOSS_RUN_S = 6;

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
/** THE GIANT'S BOARD: height of the board's far end over the landing (a 0.3 tilt over 30 m). */
const BOARD_END_H = 85;

export const BOSS_KICK = {
  1: { fwd: 0.65, apex: 2.6, perch: { dx: -9, deck: 20, endH: 8, pop: 0, label: 'ROOFTOP!' } },
  // TWISTER (plans/boss-jumps/overhaul/three-jumps): a twister of farm wreckage over the canyon,
  // and each tier lands on its own piece as it swings onto the line: the barn roof, the school
  // bus, the cow (who bucks you out through the top)
  2: {
    fwd: 0.65, apex: 2.8,
    perches: {
      ROOKIE: { x0: 58, deck: 16, fall: 3, pop: 2, points: 1000, label: 'RAISED THE ROOF!' },
      PRO: { x0: 64, deck: 20, fall: 4, pop: 3, points: 1500, label: 'SCHOOL RUN!' },
      LEGEND: { x0: 76, deck: 16, fall: 3, pop: 6, points: 3000, boost: 0.15, label: 'HOLY COW!' },
    },
  },
  4: { fwd: 0.6, apex: 3, perch: { dx: -12, deck: 26, endH: 5, points: 2500, boost: 0.1, label: 'TORII TOP!' } },
  5: { fwd: 0.65, apex: 2.7, perch: { dx: -9, deck: 22, endH: 8, pop: 0, label: 'ICEBERG!' } },
  6: { fwd: 0.65, apex: 2.6, perch: { dx: -14, deck: 24, endH: 11, pop: 0, label: 'ROOF RUN!' } },
  // BASS DROP: PRO rides the level meters as they rise to a deck; LEGEND lands on the vinyl
  // (a turntable in the landing: one forced spin as the needle scratches, then the drop)
  8: {
    fwd: 0.7, apex: 2.3,
    perch: { dx: -8, deck: 28, endH: 9, pop: 0, boost: 0.15, spin: true, label: 'ON THE DECKS!' },
    perches: { PRO: { x0: 66, deck: 18, fall: 2, pop: 3, points: 1500, label: 'RIDE THE LEVELS!' } },
  },
  // THE GIANT'S BOARD (the person, 2026-11-30): Big Frost stands centred on the line, arms up,
  // the board over his head. The tiers are bunched round him: ROOKIE clears his head, PRO flies
  // between his arms under the board, LEGEND lands on the board (x 106 to 136, he stands at 121)
  // and floats off its far end down to the LEGEND zone (`float`).
  9: {
    fwd: 0.7, apex: 2.2,
    tiers: { ROOKIE: [0.7, 0.9, 0.42], PRO: [0.855, 0.9, 0.69], LEGEND: [1, 1, 1] },
    perch: { dx: -154, deck: 30, endH: BOARD_END_H, pop: 2, float: true, boost: 0.15, label: "THE GIANT'S BOARD!" },
  },
  // WINGSPAN: a pterosaur glides down the canyon. ROOKIE flies close over it, PRO is carried in its
  // claws to the far rim, LEGEND lands on its back and it flaps up under the take-off
  10: {
    fwd: 0.7, apex: 2.1,
    perches: {
      PRO: { x0: 95, deck: 70, fall: 5.5, pop: 2, kind: 'carry', points: 1500, label: 'AIR LIFT!' },
      LEGEND: { x0: 128, deck: 44, fall: 6, pop: 6, points: 3000, boost: 0.15, label: 'DINO RIDER!', camUp: 7 },
    },
  },
  12: { fwd: 0.75, apex: 1.8 },
};

/**
 * Perch (PLAN 4.6, AUDIT 3.4): the landmark LEGEND lands on. A deck `deck` metres long stands in
 * the landing, its near edge on the LEGEND arc `dx` metres before the LEGEND zone centre. A LEGEND
 * flight lands on it (`points`, toast `label`), rides across it and leaves its far edge with a
 * `pop` (m/s) at full gravity; the landing then pays LEGEND plus `boost`.
 *
 * Each jump's perch lives in its own BOSS_KICK line; BOSS_PERCH holds the defaults for fields a
 * jump leaves out. `endH` (m) is the deck top's height above the landing at its far edge: left
 * out, the deck is flat at the near edge's height (TORII's first deck) and the rider leaves it
 * level; set, the top runs straight from the near edge down to `endH` over the ground and the
 * rider leaves moving along it, so the hop is short. `catch` is how far above the deck top
 * (m) a falling rider is still caught.
 */
export const BOSS_PERCH = { points: 2500, label: 'TOP!', deck: 22, pop: 5, boost: 0.1, catch: 3 };

/** Boss n's perch record (BOSS_PERCH defaults filled in), or null when it has none. */
export function bossPerch(n) {
  const p = bossKick(n).perch;
  return p ? { ...BOSS_PERCH, ...p } : null;
}

/**
 * Tier `tier`'s flight on boss b, as a world height at lip-relative x on the centre line (the
 * sim's own float solve: every tier lands on its zone centre at its apex, so the arc's shape is
 * the same on every vehicle and at any speed inside the tier's band), or null with no such zone.
 */
export function bossTierY(b, t, tier) {
  const z = b.zones[tier];
  if (!z) return null;
  const yl = t.groundY(b.lipS, 0) + b.lipH;
  const sl = t.baseYSlope(b.lipS);
  const sol = solveBossLaunch(40, z.x, z.apex, yl + sl * z.x - t.groundY(b.lipS + z.x, 0));
  return (x) => {
    const tt = x / sol.v;
    return yl + sl * x + sol.vy * tt - 0.5 * sol.g * tt * tt;
  };
}

/**
 * TORII RUN's tall pagoda (plans/boss-jumps/overhaul/replan, from coin's idea): on the line at
 * `x` past the lip, sized from the tier arcs so each tier has its own way past it. ROOKIE flies
 * through the open storey (`clear` over the lower roof, `head` under the top roof), PRO comes down
 * on the top roof (its ridge `roofUnder` under the PRO arc), rides off the far eave and floats on
 * to the PRO zone, LEGEND passes over the spire (its tip `tipUnder` under the LEGEND arc at
 * `tipAt`). The spire is split into two masts `tipU` either side of the line, joined at the tip
 * by a gold bar, so PRO rides the roof between them. The ground floor is an open gate `open` m either side of the line, so a short flight
 * rides through underneath. Widths and depths are in metres.
 */
/**
 * Boss switches. pagodaAim (on by default; ?aim=0 turns it off): TORII RUN's aiming game as coin described it
 * ("legend goes for the centre, pro moves left or right, rookie flies to the sides"): a solid heart
 * pillar stands on the line in the open storey and the spire is one solid mast on the line, so only
 * LEGEND passes the centre; ROOKIE and PRO must steer round them or glance off (PAGODA.aim).
 * On by default (coin); ?aim=0 turns it off.
 */
export const BOSS_OPTS = { pagodaAim: true };

/**
 * Tricks on a LEGEND perch deck (sim/game.js _deckRide): hold Down for a manual at `manualMul` the
 * points; jump (after `minT` s on the deck) to pop off with `apex` m of air, coming down `past` m
 * beyond the LEGEND zone centre (at least `minX` m on), for `points`.
 */
export const PERCH_TRICKS = { manualMul: 2, minT: 0.15, apex: 6, past: 10, minX: 18, points: 500, label: 'PERCH POP!' };

export const PAGODA = {
  n: 4, x: 62, clear: 3.5, head: 4.5, roofUnder: 1.5, tipX: 66, tipAt: 68, tipUnder: 1, tipU: 5, open: 17,
  lowRoof: { half: 30, depth: 16, thick: 3 }, topRoof: { half: 25, depth: 18 }, pillar: { u0: 17, u1: 25, depth: 16 }, post: 2.5,
  roofDeck: { points: 1500, label: 'PAGODA ROOF!', catch: 3, pop: 1.5 },
  aim: { heart: 2.5, mast: 1.8 }, // radii of the heart pillar and the single spire mast (BOSS_OPTS.pagodaAim)
};

/**
 * Boss b's tall pagoda on terrain t, or null (only TORII RUN has one): world heights of the lower
 * roof's underside and top, the open storey's ceiling, the top roof's ridge and eaves, the spire
 * tip, and the PRO deck down the top roof's far slope { x0, x1, y0, y1 } (the same shape as a
 * perch deck).
 */
export function bossPagoda(b, t) {
  if (b.n !== PAGODA.n || !b.zones || !b.zones.PRO || !b.zones.ROOKIE || !b.zones.LEGEND) return null;
  const P = PAGODA;
  const R = bossTierY(b, t, 'ROOKIE');
  const Pr = bossTierY(b, t, 'PRO');
  const Lg = bossTierY(b, t, 'LEGEND');
  const x = P.x;
  const lowTop = R(x) - P.clear;
  const ceil = R(x) + P.head;
  const ridge = Pr(x) - P.roofUnder;
  const eave = ceil + 0.5;
  const half = P.topRoof.depth / 2;
  return {
    x, ground: t.groundY(b.lipS + x, 0), lowTop, lowUnder: lowTop - P.lowRoof.thick, ceil, ridge, eave,
    tipX: P.tipX, tip: Lg(P.tipAt) - P.tipUnder,
    deck: { x0: x, x1: x + half, y0: ridge, y1: eave },
  };
}

/**
 * The solid parts of the pagoda `pg` (bossPagoda) as boxes in the lip frame: lip-relative x, u
 * across, world y. kind 'roof' (wide: a rider glances off over or under it) or 'post' (narrow:
 * a rider glances off to the side). A roof's `taper` is its top's size over its base's. coin's answer: flying into it glances you off and costs a
 * tier (sim/game.js _bossGlance).
 */
export function pagodaSolids(pg) {
  if (!pg) return [];
  const P = PAGODA;
  const aim = BOSS_OPTS.pagodaAim;
  const out = [];
  const box = (part, kind, xc, hx, u0, u1, y0, y1, taper = 1) => out.push({ part, kind, x0: xc - hx, x1: xc + hx, u0, u1, y0, y1, taper });
  // the roofs slope in to the top (render/boss/japan.js makeGatePagoda: frustums of 0.78 and 0.18)
  box('lowRoof', 'roof', pg.x, P.lowRoof.depth / 2, -P.lowRoof.half, P.lowRoof.half, pg.lowUnder, pg.lowTop, 0.78);
  box('topRoof', 'roof', pg.x, P.topRoof.depth / 2, -P.topRoof.half, P.topRoof.half, pg.ceil, pg.ridge, 0.18);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const uc = sx * (P.open + P.post / 2);
      box('post', 'post', pg.x + sz * P.topRoof.depth * 0.36, P.post / 2, uc - P.post / 2, uc + P.post / 2, pg.lowTop, pg.ceil);
      const pc = (sx * (P.pillar.u0 + P.pillar.u1)) / 2;
      const pw = (P.pillar.u1 - P.pillar.u0) * 0.28;
      box('pillar', 'post', pg.x + sz * P.pillar.depth * 0.32, pw, pc - pw, pc + pw, pg.ground - 5, pg.lowUnder);
    }
    if (!aim) box('mast', 'post', pg.tipX, 0.9, sx * P.tipU - 1.3, sx * P.tipU + 1.3, pg.ridge, pg.tip - 1); // the finial over the bar is not solid: LEGEND taps it
  }
  if (aim) {
    // the heart pillar in the open storey and the single spire mast, both on the line
    box('heart', 'post', pg.x, P.aim.heart, -P.aim.heart, P.aim.heart, pg.lowTop, pg.ceil);
    box('mast', 'post', pg.tipX, P.aim.mast, -P.aim.mast, P.aim.mast, pg.ridge - 1, pg.tip);
  } else {
    box('bar', 'roof', pg.tipX, 0.45, -P.tipU, P.tipU, pg.tip - 0.95, pg.tip - 0.05);
  }
  return out;
}

/** Does a rider (feet at y, 1.6 m tall) at lip-relative x, u overlap solid o (pagodaSolids)? */
export function solidHit(o, x, u, y) {
  if (!(y + 1.6 > o.y0 && y < o.y1)) return false;
  const f = (Math.min(o.y1, Math.max(o.y0, y)) - o.y0) / Math.max(1e-6, o.y1 - o.y0);
  const k = 1 - f + f * o.taper;
  const xc = (o.x0 + o.x1) / 2;
  const uc = (o.u0 + o.u1) / 2;
  return Math.abs(x - xc) < ((o.x1 - o.x0) / 2) * k + 0.4 && Math.abs(u - uc) < ((o.u1 - o.u0) / 2) * k + 0.5;
}

/** The height of solid o's top at lip-relative x, u (its sloped roof surface), world y. */
export function solidTop(o, x, u) {
  if (o.taper >= 1) return o.y1;
  const xc = (o.x0 + o.x1) / 2;
  const uc = (o.u0 + o.u1) / 2;
  const fx = (1 - Math.abs(x - xc) / ((o.x1 - o.x0) / 2)) / (1 - o.taper);
  const fu = (1 - Math.abs(u - uc) / ((o.u1 - o.u0) / 2)) / (1 - o.taper);
  const f = Math.max(0, Math.min(1, fx, fu));
  return o.y0 + f * (o.y1 - o.y0);
}

/** The tier one below `tier`: LEGEND to PRO, PRO to ROOKIE; ROOKIE stays ROOKIE (under it is a bail, and a glance never ends the run). */
export function tierBelow(tier) {
  return tier === 'LEGEND' ? 'PRO' : 'ROOKIE';
}

/** The lower of two tiers (null is lowest). */
export function lowerTier(a, b) {
  const r = (t) => ['ROOKIE', 'PRO', 'LEGEND'].indexOf(t);
  return r(a) <= r(b) ? a : b;
}

/** Lip-relative x of the perch deck's near edge for boss b, or null. */
export function bossPerchX(b) {
  const p = bossKick(b.n).perch;
  return p && b.zones && b.zones.LEGEND ? b.zones.LEGEND.x + p.dx : null;
}

/**
 * The perch deck of boss b on terrain t: lip-relative x of its near and far edges and the world
 * height of its top there, { x0, x1, y0, y1 }, or null. y0 is the LEGEND arc at the near edge,
 * launched from the lip on the centre line: with the arc-first solve every LEGEND flight, on any
 * vehicle, crosses it there.
 */
export function bossPerchDeck(b, t) {
  const p = bossPerch(b.n);
  const x0 = bossPerchX(b);
  if (!p || x0 === null) return null;
  const z = b.zones.LEGEND;
  const yl = t.groundY(b.lipS, 0) + b.lipH;
  const sl = t.baseYSlope(b.lipS);
  const sol = solveBossLaunch(40, z.x, z.apex, yl + sl * z.x - t.groundY(b.lipS + z.x, 0));
  const tt = x0 / sol.v;
  const y0 = yl + sl * x0 + sol.vy * tt - 0.5 * sol.g * tt * tt;
  const x1 = x0 + p.deck;
  const y1 = p.endH === undefined ? y0 : t.groundY(b.lipS + x1, 0) + p.endH;
  return { x0, x1, y0, y1 };
}

/** World height of boss b's perch deck top at lip-relative x (the near edge when x is left out), or null. */
export function bossPerchTop(b, t, x) {
  const d = bossPerchDeck(b, t);
  if (!d) return null;
  if (x === undefined) return d.y0;
  const k = Math.max(0, Math.min(1, (x - d.x0) / (d.x1 - d.x0)));
  return d.y0 + (d.y1 - d.y0) * k;
}

/**
 * Extra landing (m) boss n needs past its last zone for a perched LEGEND flight: the deck, the hop
 * off its far edge and 12 m to spare. Closed form: the rider leaves `endH` above the landing with
 * vertical speed `pop` relative to it (a deck parallel to the landing; a steeper slide comes down
 * sooner), at full gravity, at the fastest LEGEND air speed any vehicle flies (the float at
 * FLOAT_MAX gravity, arc-first). A jump with no perch, or a flat deck with no `endH` (TORII RUN's
 * first deck, whose landing is its own thread's call), adds 0.
 */
export function bossPerchExtra(n) {
  const p = bossPerch(n);
  if (!p || p.endH === undefined || p.float) return 0;
  const L = bossTierTargets(n).LEGEND;
  const q = Math.sqrt(2 * L.apex) + Math.sqrt(2 * (L.apex + L.drop));
  const vMax = L.x / (q / Math.sqrt(FLOAT_MAX * GRAVITY));
  const tHop = (p.pop + Math.sqrt(p.pop * p.pop + 2 * GRAVITY * p.endH)) / GRAVITY;
  // the deck's far edge sits deck + dx past the LEGEND zone centre; the zones end 0.07 LX past it
  const pastZone = Math.max(0, p.dx + p.deck - (L.x1 - L.x));
  return Math.ceil(pastZone + vMax * tHop + 12);
}

/**
 * A `float` perch: off the deck's far edge the rider floats on down to the LEGEND zone centre (a
 * fresh boss float with a `pop` m apex), instead of dropping at full gravity, so a deck held high
 * (Big Frost's board over his head) still lands on the built landing. In the take-off frame (the
 * line of grade `g0` through the launch point): from world height y at lip-relative x, at forward
 * speed v. Returns solveBossLaunch's { vy, g, apex, T, v }.
 */
export function bossPerchFloat(b, t, x, y, v, g0, tier = 'LEGEND', pop = null) {
  const p = tier === 'LEGEND' && pop === null ? bossPerch(b.n) : null;
  const zx = b.zones[tier].x;
  const X = Math.max(4, zx - x);
  const H = y + g0 * X - t.groundY(b.lipS + zx, 0);
  return solveBossLaunch(v, X, Math.max(0.5, pop !== null ? pop : p.pop), H);
}

/**
 * A perch for any tier (plans/boss-jumps/overhaul/three-jumps, "a perch for any tier"): a jump's
 * BOSS_KICK line may give `perches: { ROOKIE, PRO, LEGEND }`, each
 *   { x0, deck, fall, pop, kind: 'ride' | 'carry', label, points, boost }
 * x0 is lip-relative (absolute, not from the zone); the deck's top starts on that tier's own arc at
 * x0 (arc-first, so every vehicle crosses it there, like bossPerchDeck) and falls `fall` m over
 * `deck` m. They are all float perches: off the far edge the rider floats on to their own zone
 * centre with a `pop` m apex. `carry` rides the same line, hanging under the creature (no thump).
 * A jump's old LEGEND-only `perch` still answers for LEGEND when `perches` has no LEGEND.
 */
/**
 * TWISTER's floating pieces (coin: "it should feel like by chance you happen to be at the level of
 * that particular object ... floating around at that height, and it'll just slowly approach the
 * player, and if the player chose to steer towards it, then you could bonk"). Each tier's piece
 * floats at that tier's height (its perch deck) and drifts slowly across the line and back:
 * u = A sin(2 pi time / P + ph), from the game clock, so the sim and the render agree. Come down on
 * it (within `half` + 0.8 m of its middle) and you ride it; fly into its side and you BONK off it;
 * miss it and you fly on. `body` is how far it hangs under its top.
 */
export const TWISTER_DRIFT = {
  ROOKIE: { piece: 'barnroof', half: 9, body: 5, A: 12, P: 15, ph: 0.4, X: 7, PX: 11, phx: 1.1 },
  PRO: { piece: 'bus', half: 3.6, body: 5, A: 12, P: 13, ph: 2.3, X: 7, PX: 10, phx: 3.0 },
  LEGEND: { piece: 'cow', half: 4.2, body: 8, A: 12, P: 14, ph: 4.4, X: 7, PX: 12, phx: 5.2 },
};
export const BONK = { points: 250, label: 'BONK!', push: 9, speedMul: 0.93, step: 1 };

/** The drifting piece for tier on boss n (TWISTER only), or null. */
export function bossDrift(n, tier) {
  return n === 2 ? TWISTER_DRIFT[tier] || null : null;
}

/** A run's own phase for the drift (from its seed), so each run finds the pieces somewhere new. */
export function driftSeedPhase(seed = 0) {
  const k = Math.sin((seed >>> 0) * 12.9898) * 43758.5453;
  return (k - Math.floor(k)) * Math.PI * 2;
}

/**
 * Where a drifting piece is at game time `time` on a run with `seed`: { u } across the line and
 * { dx } along it (0 at its deck, up to X m back toward the rider), both slow (about 5 and 2 m/s
 * at most). The sim and the render both read this.
 */
export function bossDriftAt(dr, time, seed = 0) {
  const sp = driftSeedPhase(seed);
  return {
    u: dr.A * Math.sin((2 * Math.PI * time) / dr.P + dr.ph + sp),
    dx: -dr.X * (0.5 + 0.5 * Math.sin((2 * Math.PI * time) / dr.PX + dr.phx + 1.7 * sp)),
  };
}

/** Across-the-line position only (see bossDriftAt). */
export function bossDriftU(dr, time, seed = 0) {
  return bossDriftAt(dr, time, seed).u;
}

/** A perch deck moved dx along the course (the drifting piece's deck at that moment). */
export function shiftDeck(d, dx) {
  return { x0: d.x0 + dx, x1: d.x1 + dx, y0: d.y0, y1: d.y1 };
}

export function bossTierPerch(n, tier) {
  const k = bossKick(n);
  const q = k.perches && k.perches[tier];
  if (q) return { ...BOSS_PERCH, boost: 0, kind: 'ride', ...q, float: true, tier, any: true };
  if (tier === 'LEGEND') return bossPerch(n);
  return null;
}

/** Boss b's perch deck for `tier` on terrain t, { x0, x1, y0, y1 } (lip-relative x, world y), or null. */
export function bossTierPerchDeck(b, t, tier) {
  const p = bossTierPerch(b.n, tier);
  if (!p || !b.zones || !b.zones[tier]) return null;
  if (!p.any) return bossPerchDeck(b, t);
  const y0 = bossTierY(b, t, tier)(p.x0);
  return { x0: p.x0, x1: p.x0 + p.deck, y0, y1: y0 - p.fall };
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

/**
 * Boss n's kicker: BOSS_KICKER with a jump's own overrides. ERUPTION (plans/boss-jumps/overhaul,
 * "The new volcano") has no built ramp: the cinder cone's flank is the ramp, 70 m long (34 degrees
 * at the rim with its 23.4 m lip, like a real cinder cone) and 34 m wide, so it covers the whole
 * track and has no edge to ride past. `natural`: the renderers draw no kicker deck for it (the
 * landmark draws the flank on the sim's own curve).
 */
export const BOSS_KICKER_N = { 12: { rampLen: 70, width: 34, natural: true } };

export function bossKicker(n) {
  return BOSS_KICKER_N[n] ? { ...BOSS_KICKER, ...BOSS_KICKER_N[n] } : BOSS_KICKER;
}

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
  12: { depth: 40, fail: 'INTO THE CRATER' },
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
    // a jump may set its own tier fractions (THE GIANT'S BOARD bunches the tiers round Big Frost)
    const [fx, fa, fh] = (bossKick(n).tiers && bossKick(n).tiers[t]) || BOSS_TIER_FRAC[t];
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
 * g' is clamped to [FLOAT_MIN, FLOAT_MAX] x GRAVITY. When the clamp bites the arc is kept
 * ("arc-first", AUDIT 3.3): the apex and the touchdown stay as designed and the air time T, and
 * so the forward air speed v = X / T, change instead. Every vehicle then flies the same arc in x,
 * which is what the hero landmark, the perch and the gauge are built on.
 * Returns { vy, g, apex, T, v } (v is the forward speed to fly at).
 */
export function solveBossLaunch(v, X, apex, drop) {
  const A = Math.max(0.5, apex);
  const q = Math.sqrt(2 * A) + Math.sqrt(2 * Math.max(0, A + drop));
  let T = X / Math.max(1, v);
  let g = (q / T) ** 2;
  const gMin = FLOAT_MIN * GRAVITY;
  const gMax = FLOAT_MAX * GRAVITY;
  if (g < gMin || g > gMax) {
    g = Math.min(gMax, Math.max(gMin, g));
    T = q / Math.sqrt(g); // keep the arc, change the air time
  }
  return { vy: Math.sqrt(2 * g * A), g, apex: A, T, v: X / T };
}

// The replanned hero pieces (plans/boss-jumps/overhaul/replan), placed against the tier arcs
// (bossTierY); the render builds them, tests/boss-replan.test.mjs flies each tier past them.
/** The gondola line (replan): `x` m past the lip, cabin floors `over` m over the PRO arc, `count` cabins across ±`half`, yellow towers at |u| `tower`. */
export const GONDOLA = { x: 65, over: 4, cabin: 3, hang: 1.2, count: 6, half: 15, tower: 20.5 };

/** WINDOW ROCK (replan): the fin `x` m out; the lower bar `overRookie` m over the ROOKIE arc, the cap's
 * underside `underLegend` m under LEGEND, bars `bar` m thick, windows ±`open` wide, sides out to
 * `outer`, `sideOver` m over the cap, `depth` m along the course. */
export const WINDOW_ROCK = { x: 60, overRookie: 4.3, underLegend: 5.2, bar: 2, open: 17, outer: 48, sideOver: 3, depth: 10 };

/** The arch (replan): underside of the crown `under` m over the PRO arc, ribs `thick` m deep, feet at |u| `half`, deck to |u| `deck`, no hangers inside |u| `lane`. */
export const FREIGHT_ARCH = { under: 4.3, thick: 3, half: 58, deck: 66, lane: 16 };

/** Metres between the ROOKIE flight path and the top of the hero landmark. */
export const HERO_CLEAR = 3.5;

/**
 * Where each jump's hero landmark stands (plans/boss-jumps/overhaul/PLAN.md, staging rule 4).
 * `x`: metres past the lip. `at`: seconds after take-off of a ROOKIE flight at the biome's design speed, so the rider is
 * near the top of the ROOKIE arc as they pass over it (42 to 52 % of the ROOKIE distance). Jumps
 * not listed keep the old spot: 35 % of the way to the ROOKIE zone, 22 to 70 m past the lip.
 */
export const BOSS_HERO = {
  2: { x: 60 }, // TWISTER: the funnel (render/boss/landmarks/twister.js)
  8: { x: 54 }, // BASS DROP: the boombox (render/boss/landmarks/boombox.js), 3.5 m under ROOKIE
  5: { at: 1.8 },
  6: { x: 65 }, // FREIGHT GAP: the train on the arch bridge (FREIGHT_ARCH), ROOKIE over its roof and under the arch
  4: { x: 62 }, // TORII RUN: the tall pagoda (PAGODA.x); its top here is the lower roof, ROOKIE flies over it
  12: { at: 1.8 },
};

/**
 * Boss b's hero landmark on terrain t: { x, top, arc, topY }. x is metres past the lip, top its
 * height above the lip line there (HERO_CLEAR under the ROOKIE arc, the sim's own float solve at
 * the biome's design speed), arc(x) that ROOKIE path above the lip line, topY the world height
 * of the top. The scenery builds the landmark here and the camera aims at it.
 * `frac` 'apex' puts it under the ROOKIE apex; a number overrides the default 35 %.
 */
export function bossHero(b, t, frac = null, maxX = 70) {
  const R = b.zones.ROOKIE;
  let v = 40;
  const bd = BIOME_DESIGN[b.biomeId];
  if (bd) v = bd.designSpeed * 0.97;
  v *= bossKick(b.n).fwd;
  const y0 = t.groundY(b.lipS, 0) + b.lipH;
  const H = y0 + t.baseYSlope(b.lipS) * R.x - t.groundY(b.lipS + R.x, 0);
  const sol = solveBossLaunch(v, R.x, R.apex, H);
  const arc = (x) => {
    const tt = x / sol.v;
    return sol.vy * tt - 0.5 * sol.g * tt * tt;
  };
  const spec = frac === null ? BOSS_HERO[b.n] : null;
  let x;
  if (frac === 'apex') x = Math.min(R.x0 - 25, (sol.v * sol.vy) / sol.g);
  else if (spec && spec.x) x = spec.x;
  else if (spec && spec.at) x = Math.min(R.x0 - 20, sol.v * spec.at);
  else x = Math.min(maxX, Math.max(22, R.x0 * (frac === null ? 0.35 : frac)));
  if (b.gap) x = Math.min(b.gap.x1 - 12, Math.max(b.gap.x0 + 12, x));
  const top = arc(x) - HERO_CLEAR;
  return { x, top, arc, topY: y0 + b.approachGrade * x + top, sol };
}

/**
 * Bullet time over the landmark (PLAN "Bullet time"): our riders cross the landmark at 33 to 58
 * m/s, four to six times faster than Descenders, so the clock slows to `scale` from `before`
 * seconds (game time) before the rider reaches the landmark to `after` seconds past it, easing
 * in and out over `ease` seconds inside that window. It changes the clock, not the course: the
 * flight is the same arc (tests/boss-overhaul.test.mjs). Off with ?bullet=0.
 */
export const BOSS_BULLET = { scale: 0.35, before: 0.35, after: 0.45, ease: 0.15 };

/** The game-time scale for `game` this step: 1 outside a boss flight's bullet window. */
export function bossTimeScale(game) {
  const ba = game.bossAir;
  if (!game.bulletTime || game.mode !== 'air' || !ba || !ba.boss || !game.terrain) return 1;
  if (!ba.hero) ba.hero = bossHero(ba.boss, game.terrain);
  const B = BOSS_BULLET;
  const tau = (game.s - ba.boss.lipS - ba.hero.x) / Math.max(5, game.speed);
  if (tau <= -B.before || tau >= B.after) return 1;
  const kin = Math.min(1, (tau + B.before) / B.ease);
  const kout = Math.min(1, (B.after - tau) / B.ease);
  const k = Math.min(kin, kout);
  const e = k * k * (3 - 2 * k);
  return 1 + (B.scale - 1) * e;
}

/**
 * The scale for the next sim step (call it once per step). Same as bossTimeScale, but when the
 * window closes it adds one short step so the slowed steps sum to whole steps: the rest of the
 * flight then runs on the same step grid as without bullet time, and the touchdown lands on the
 * same step (tests/boss-overhaul.test.mjs).
 */
export function bossStepScale(game) {
  const ts = bossTimeScale(game);
  const ba = game.bossAir;
  if (!ba) return ts;
  if (ts < 1) {
    ba.bulletSum = (ba.bulletSum || 0) + ts;
    return ts;
  }
  if (ba.bulletSum) {
    const frac = ba.bulletSum - Math.floor(ba.bulletSum);
    ba.bulletSum = 0;
    if (frac > 1e-6) return 1 - frac;
  }
  return 1;
}
