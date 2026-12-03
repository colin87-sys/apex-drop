// APEX DROP — Lap planner: the rhythm tier and geometry tier of the course
// (plans/course-redesign, sections 5 and 7).
//
// plan(lap) is a pure function of (seed, lap): it picks an act template for every biome,
// realises each phrase into terrain pieces (the mountain's fall line) and gameplay entities,
// designs every big jump's landing from the sim's own flight model, and returns everything the
// terrain and the course window need. Nothing here depends on the player, frame rate or
// update order, so all 64 clients in a room build identical courses from the room seed.

import { railH, railU } from './rails.js';
import { buildCentreline } from './centreline.js';
import { BIOMES, FEATURE_TYPES, TICK, TRACK, ZONES } from './constants.js';
import { rngFor } from './rng.js';
import { PieceBuilder, Profile } from './profile.js';
import { courseLayout } from './layout.js';
import { FLIGHT_DESIGN, flightFor, flightLapIx } from './flight.js';
import { flyToTouchdown, gravityAccel, solveLaunchVy, descentDeg } from './air.js';
import { ACTS_PHASE1, BEAT_INTENSITY, BIOME_DESIGN, BOUNDARY_GRADE, JUMP_SIZES, PACING, v1TargetX } from './grammar.js';
import {
  BOSS_FINALE_WINDUP_S, BOSS_GAPS, BOSS_KICKER, BOSS_LANDMARKS, bossLipHeight, BOSS_NAMES, BOSS_SIZES, BOSS_WINDUP_S,
  bossNumber, bossPerchExtra, bossTierNames, bossTierTargets, BOSS_RUN_S, isFinale,
} from './boss.js';

export const LAP_LENGTH = TRACK.biomeLength * BIOMES.length;
/** Opening act of a run (lap 0, first biome): a short calm, then straight into a fork. */
const INTRO_ACT = [['Calm', 1.2], ['Fork', 3.0], ['Calm', 3.0], ['Build', 9.5], ['Rest', 2.2]];
const BL = TRACK.biomeLength;
const EDGE_BLEND = 30; // metres of grade blend at each biome boundary
const DEG = Math.PI / 180;

/**
 * Elevation a biome drops: its design drop, plus more for a boss biome's extra length. The boss
 * section is steeper than the biome's average (a -0.18 windup and a landing that falls the tower
 * and the table), so it gets 1.25x the average grade over its length; that keeps the act's own
 * grades where its design wants them, so the full act fits on every seed.
 */
const BOSS_DROP_K = 1.25;
function biomeDrop(layout, lap, b) {
  // flight: the flight biome drops exactly its design (the cliff is solved from the path)
  if (layout.flight && BIOMES[b].id === 'chasm') return -flightFor(lap).biomeDrop;
  return BIOME_DESIGN[BIOMES[b].id].drop * (1 + BOSS_DROP_K * (layout.biomeLen(lap, b) / BL - 1));
}

function lapStartY(lap, layout) {
  let y = 0;
  for (let l = 0; l < lap; l++) for (let b = 0; b < BIOMES.length; b++) y += biomeDrop(layout, Math.min(l, 2), b);
  return y;
}

/** Fixed grade {k:0} or flex-relative grade {k:1}. */
const G = (off) => ({ k: 0, off });
const F = (off = 0) => ({ k: 1, off });

// =====================================================================================
// The Rift (PLAN section 8): corridor description for one chasm biome, phase 1 cut.
// All values are local metres from the chasm biome start. Depth D is below the deck.
// =====================================================================================
export const RIFT_PHASE1 = {
  start: 130, // the Exit: cliff edge
  end: 790, // the Out: floor meets the deck again
  uc: 0, // corridor centre (track-relative): the canyon spans the whole run, rim to rim
  // [localS, depth m, floor half width m, rim half width m]. The walls slope from the rim down
  // to the floor (steep near the rim, easing into talus near the floor), so the canyon is
  // 50-70 m across at the rim and narrows the lower you fly: proximity is a choice of altitude.
  // The floor descends at a rate the suit can follow at 70-90 m/s (about 1 in 4), so a flyer can
  // stay low the whole way instead of being yanked down a cliff and back up a ridge.
  knots: [
    [130, 0, 14, 30],
    [170, 22, 14, 30], // the Exit: over the lip and down
    [320, 60, 13, 32], // Wall Dive
    [350, 64, 9, 22], // into the Narrows
    [400, 66, 9, 22], // Ice Arch at 360..392
    [450, 66, 14, 30], // the Basin
    [520, 46, 12, 28], // Ridge Rollover crest
    [590, 68, 16, 34], // Bridge and Falls
    [630, 64, 18, 36],
    [700, 40, 16, 32], // The Out: the floor rises to meet you
    [750, 16, 15, 30],
    [790, 0, 14, 30],
  ],
  arch: { s0: 360, s1: 392, bottom: -16 }, // natural ice bridge: underside 16 m below the rim
  glide: 10, // hands-off glide line: metres above the flight line (rings sit on or near it)
  lineSlope: 0.2, // steepest descent of the flight line
  lineClimb: 0.3, // steepest climb (the Out lifts you back to the rim)
};

/** Piecewise-linear lookup in RIFT knots: returns [depth, floorHalfWidth, rimHalfWidth]. */
export function riftAt(local, out) {
  const K = RIFT_PHASE1.knots;
  if (local <= K[0][0] || local >= K[K.length - 1][0]) {
    out[0] = 0;
    out[1] = K[0][2];
    out[2] = K[0][3];
    return out;
  }
  let i = 0;
  while (i < K.length - 2 && K[i + 1][0] <= local) i++;
  const a = K[i];
  const b = K[i + 1];
  const t = (local - a[0]) / (b[0] - a[0]);
  // smoothstep on depth and widths for rounded floors and flowing walls
  const ts = t * t * (3 - 2 * t);
  out[0] = a[1] + (b[1] - a[1]) * ts;
  out[1] = a[2] + (b[2] - a[2]) * ts;
  out[2] = a[3] + (b[3] - a[3]) * ts;
  return out;
}

/**
 * The Rift's flight line: a smooth path through the canyon that the suit settles onto with
 * neutral pitch (RIFT_PHASE1.glide m above it). It hugs the floor but never dips below it and
 * never climbs or drops faster than the suit can follow, so the floor can roll over a ridge
 * without yanking the flyer. Returns [depth below the deck, d(depth)/ds].
 */
const RIFT_LINE_STEP = 2;
const RIFT_LINE = (() => {
  const R = RIFT_PHASE1;
  const n = Math.round((R.end - R.start) / RIFT_LINE_STEP) + 1;
  const out = [0, 0, 0];
  const d = new Float64Array(n);
  for (let i = 0; i < n; i++) d[i] = riftAt(R.start + i * RIFT_LINE_STEP, out)[0];
  const box = (a, w) => {
    const k = Math.round(w / RIFT_LINE_STEP);
    const o = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let sum = 0;
      let c = 0;
      for (let j = i - k; j <= i + k; j++) {
        sum += a[Math.max(0, Math.min(n - 1, j))];
        c++;
      }
      o[i] = sum / c;
    }
    return o;
  };
  // Slope-limited envelope: the deepest line that never goes below the floor and never climbs or
  // descends steeper than R.lineSlope, then two +-36 m box passes for gentle curvature (the
  // 9 m margin covers what the smoothing can add)
  const lim = new Float64Array(n);
  const kDown = R.lineSlope * RIFT_LINE_STEP;
  const kUp = R.lineClimb * RIFT_LINE_STEP;
  for (let i = 0; i < n; i++) {
    let m = Infinity;
    // a floor point behind i bounds how fast the line may have descended; one ahead, how fast it climbs
    for (let j = 0; j < n; j++) m = Math.min(m, Math.max(0, d[j] - 9) + (j <= i ? kDown : kUp) * Math.abs(i - j));
    lim[i] = m;
  }
  const line = box(box(lim, 36), 36);
  line[0] = 0;
  line[n - 1] = 0;
  return line;
})();

export function riftLineAt(local, out) {
  const R = RIFT_PHASE1;
  const f = (local - R.start) / RIFT_LINE_STEP;
  const n = RIFT_LINE.length;
  if (f <= 0 || f >= n - 1) {
    out[0] = 0;
    out[1] = 0;
    return out;
  }
  const i = Math.floor(f);
  const t = f - i;
  out[0] = RIFT_LINE[i] + (RIFT_LINE[i + 1] - RIFT_LINE[i]) * t;
  out[1] = (RIFT_LINE[i + 1] - RIFT_LINE[i]) / RIFT_LINE_STEP;
  return out;
}

/** Wall profile: void depth fraction at lateral distance du from the corridor centre. */
export function riftWall(du, floorHW, rimHW) {
  if (du <= floorHW) return 1;
  if (du >= rimHW) return 0;
  const t = (rimHW - du) / (rimHW - floorHW); // 0 at the rim, 1 at the floor
  const k = 1 - (1 - t) * (1 - t); // steep near the rim, easing into the floor
  // soften the rim lip so it reads as a rounded edge rather than a crease
  return t < 0.08 ? k * (t / 0.08) * (t / 0.08) * (3 - 2 * (t / 0.08)) : k;
}

// =====================================================================================
// Planner
// =====================================================================================
export class CoursePlanner {
  /** opts.boss: a boss jump closes every ground biome (plans/boss-jumps, behind ?boss=1). */
  constructor(seed = 1337, opts = {}) {
    this.seed = seed >>> 0;
    this.flight = !!opts.flight; // plans/flight-paths: flight implies boss
    this.boss = !!opts.boss || this.flight;
    this.layout = courseLayout(this.boss, this.flight);
    this.cache = new Map();
  }

  lapOf(s) {
    return this.layout.lapOf(s);
  }

  /** Memoised lap plan. */
  plan(lap) {
    let p = this.cache.get(lap);
    if (!p) {
      p = buildLap(this.seed, lap, this.boss, this.layout, this.flight);
      this.cache.set(lap, p);
      // Keep memory bounded on very long runs (plans are pure, so they can be rebuilt)
      if (this.cache.size > 4) {
        const oldest = Math.min(...this.cache.keys());
        if (oldest !== lap) this.cache.delete(oldest);
      }
    }
    return p;
  }

  planAt(s) {
    return this.plan(this.lapOf(s));
  }
}

function emptyLists() {
  return {
    features: [], miniKickers: [], pads: [], slalomGates: [], skyEvents: [], obstacles: [], pickups: [],
    chasmLaunchers: [], zoneGates: [], forks: [], lulls: [], arches: [], speedChecks: [], jumps: [],
    anchors: [], segments: [], minDrops: [], bowls: [], bossJumps: [],
  };
}

/** What a calm flow stretch can hold, per biome (each apex picks one, never the same twice). */
const FLOW_KIT = {
  alpine: ['rollers', 'side', 'box', 'butter'],
  canyon: ['rollers', 'side', 'crate', 'rollers'],
  sunset: ['rollers', 'side', 'gates', 'box'],
};

/** The flight biome (plans/flight-paths): one phrase that lays the whole fall line. */
const FLIGHT_ACT = [['Flight', 1]];
const FALLBACK_ACT = [['Calm', 4.3], ['Rhythm', 3], ['Rest', 2], ['Swing', 3], ['Calm', 3]];
/** With a boss jump closing the biome, the fallback is a calm and a short rhythm before the windup. */
const BOSS_FALLBACK_ACT = [['Calm', 4.3], ['Rhythm', 2]];

/** Realise one biome into its own entity lists (merged by the caller only if it fits). */
function realiseBiome(seed, lap, b, biome, design, s0, template, actId, boss = false, len = BL, drop = design.drop, flight = false) {
  const own = emptyLists();
  const ctx = new BiomeCtx(seed, lap, b, biome, design, s0, own);
  ctx.flight = flight;
  ctx.len = len;
  ctx.actId = actId;
  ctx.bossN = boss ? bossNumber(lap, b) : 0;
  ctx.bossMode = !!boss;
  try {
    ctx.realiseAct(template, actId);
  } catch (err) {
    if (actId === 'fallback' || actId === 'flight' || (typeof process !== 'undefined' && process.env && process.env.PLANNER_DEBUG)) throw err;
    return { ctx: null, solved: null };
  }
  const solved = ctx.pb.solve(s0, drop);
  ctx.gFlex = solved.gFlex;
  return { ctx, solved };
}

function buildLap(seed, lap, boss = false, layout = courseLayout(boss), flight = false) {
  const lapS0 = layout.lapStart(lap);
  const lapLen = layout.lapLen(lap);
  const out = emptyLists();
  const ks = [];
  const kg = [];
  let rift = null;

  // Template choice per biome: each biome rotates through its variants lap by lap, and a seeded
  // permutation keeps the three ground biomes on different variants within a lap (so every lap
  // has exactly one Fork act and never repeats a biome's previous act).
  const perm = [0, 1, 2];
  const pr = rngFor(seed, 77);
  for (let i = 2; i > 0; i--) {
    const j = pr.int(0, i);
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  let groundIdx = 0;
  for (let b = 0; b < BIOMES.length; b++) {
    const biome = BIOMES[b];
    const design = BIOME_DESIGN[biome.id];
    const s0 = layout.biomeStart(lap, b);
    const bLen = layout.biomeLen(lap, b);
    const bDrop = biomeDrop(layout, Math.min(lap, 2), b);
    const variants = ACTS_PHASE1[biome.id];
    let vIdx = 0;
    if (variants.length > 1) vIdx = (perm[groundIdx++ % 3] + lap) % variants.length;
    // The very first act of a run opens on a fork, ~2.5 s in, so the run starts with a choice
    const isFlight = flight && biome.id === 'chasm';
    const template = isFlight ? FLIGHT_ACT : lap === 0 && b === 0 ? INTRO_ACT : variants[vIdx];
    let { ctx, solved } = realiseBiome(seed, lap, b, biome, design, s0, template, isFlight ? 'flight' : lap === 0 && b === 0 ? 'intro' : vIdx, boss, bLen, bDrop, isFlight);
    if (isFlight && !solved.reachable) throw new Error(`planner: the flight biome cannot reach its drop on lap ${lap}`);
    if (!ctx || !solved.reachable) {
      // Safety net for any seed: an act that cannot fit its biome or its drop falls back to a
      // simple calm-and-rhythm act, which always fits (no fixed-grade jumps)
      ({ ctx, solved } = realiseBiome(seed, lap, b, biome, design, s0, boss ? BOSS_FALLBACK_ACT : FALLBACK_ACT, 'fallback', boss, bLen, bDrop));
    }
    for (const k of Object.keys(ctx.out)) out[k].push(...ctx.out[k]);
    out.minDrops.push({ id: biome.id, min: ctx.pb.minDrop(s0), reachable: solved.reachable, act: ctx.actId });
    ctx.gFlex = solved.gFlex;
    for (let i = 0; i < solved.ks.length; i++) {
      if (ks.length && Math.abs(solved.ks[i] - ks[ks.length - 1]) < 1e-6) continue;
      ks.push(solved.ks[i]);
      kg.push(solved.kg[i]);
    }
    if (ctx.rift) rift = ctx.rift;
  }

  // Zone gates (same zone layer as before)
  for (let zi = 0; zi < ZONES.length; zi++) {
    const z = ZONES[zi];
    // Zones are laid out in uniform-biome coordinates: keep each in its biome, at the same offset
    const zb = Math.min(BIOMES.length - 1, Math.floor(z.startS / BL));
    let gateS = layout.biomeStart(lap, zb) + (z.startS - zb * BL);
    if (gateS < 60) continue;
    // Keep the gate clear of a boss jump's windup, kicker and landing (it would stand over them)
    for (const bj of out.bossJumps) if (gateS > bj.windupS - 90 && gateS < bj.exitS + 10) gateS = bj.exitS + 25;
    out.zoneGates.push({
      id: 900000 + lap * 100 + zi, s: gateS, zoneId: z.id, name: z.name, subtitle: z.subtitle,
      exclusive: z.exclusive, color: z.color,
    });
  }

  const profile = new Profile(ks, kg, lapStartY(lap, layout));
  // Designed bends: straight through every jump's run-in and take-off (the landing may sweep
  // round, as slopestyle landings do), every windup, and the Rift's Exit
  const blocked = [];
  for (const j of out.jumps) blocked.push([j.rampS - 45, j.knuckleS]);
  for (const c of out.speedChecks) blocked.push([c.s - 10, c.sEnd]);
  for (const bj of out.bossJumps) blocked.push([bj.windupS - 20, bj.lipS + bj.landEndX]);
  if (rift && rift.flight) blocked.push([rift.biomeS0 + FLIGHT_DESIGN.edgeBlend + FLIGHT_DESIGN.ridge - 60, rift.biomeS0 + rift.flight.biomeLen + 60]);
  else if (rift) blocked.push([rift.s0 - 80, rift.s0 + 40]);
  blocked.sort((a, b) => a[0] - b[0]);
  const straight = rift && rift.flight ? [[rift.biomeS0 + FLIGHT_DESIGN.edgeBlend + FLIGHT_DESIGN.ridge - 2, rift.biomeS0 + rift.flight.biomeLen + 2]] : null;
  const centre = buildCentreline(seed, lap, lapS0, lapLen, blocked, layout, straight);
  for (const key of Object.keys(out)) {
    if (Array.isArray(out[key])) out[key].sort((a, b) => (a.s ?? a.s0) - (b.s ?? b.s0));
  }
  return { lap, s0: lapS0, s1: lapS0 + lapLen, profile, rift, centre, ...out };
}


// =====================================================================================
// Jump design (shared by the planner and tests)
// =====================================================================================
export const LAND_TRANSITION = 26;

/** Free arc from the lip at speed v: [x, h above the deck line, vy, t] per tick (lip-local). */
function freeArc(lipH, vy0, v, floated, maxT = 6) {
  const pts = [];
  let x = 0;
  let h = lipH;
  let vy = vy0;
  let t = 0;
  while (t < maxT && h > -60) {
    x += v * TICK;
    t += TICK;
    vy -= gravityAccel(vy, t, floated) * TICK;
    h += vy * TICK;
    pts.push([x, h, vy, t]);
  }
  return pts;
}

/** Launch vy (relative) whose free arc at speed v passes through (X, -drop). Fixed iterations. */
function vyThrough(lipH, X, drop, v, floated) {
  let lo = -6;
  let hi = 48;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    const p = freeArc(lipH, m, v, floated).find((q) => q[0] >= X);
    if (!p || p[1] > -drop) hi = m;
    else lo = m;
  }
  return (lo + hi) / 2;
}

/**
 * Design one table jump in lip-local coordinates (x metres past the lip, y metres relative to the
 * approach line extended through the lip) for a whole speed band (plans/course-pacing 6.3). Pure
 * and deterministic. The design arc (band centre) touches down `airT` seconds past the lip,
 * `drop` below the deck line; the knuckle sits where the flattest arc (band top) comes down to
 * `clear` above the deck, so every in-band rider clears it; the landing runs `overrun` seconds
 * at band top past the touchdown, so a rider well over the band still lands deep, not flat.
 * `floated`: design with the air v2 apex float (the lower arc: a knuckle the floated arc clears
 * is cleared under air v1 gravity too).
 */
export function designJump(spec, gApproach, band, floated = true) {
  const gDeck = gApproach;
  const vc = (band[0] + band[1]) / 2;
  const vHi = band[1];
  const X = spec.airT * vc;
  const popC = vyThrough(spec.lipH, X, spec.drop, vc, floated);
  const popHi = vyThrough(spec.lipH, X, spec.drop, vHi, floated);
  const aHi = freeArc(spec.lipH, popHi, vHi, floated);
  const aC = freeArc(spec.lipH, popC, vc, floated);
  const Q = aHi.find((q) => q[2] < 0 && q[1] <= spec.clear);
  const P = aC.find((q) => q[0] >= X);
  // Landing line (relative to the deck line): 0.25 m under the knuckle point Q, to (X, -drop)
  const relLand0 = (-spec.drop - (Q[1] - 0.25)) / (X - Q[0]);
  const xk0 = Q[0] - (Q[1] - 0.25) / relLand0;
  const zone = X - xk0;
  // Air v1 riders are aimed at a constant air time (airT1), so the slowest in-band one touches
  // down at airT1 x band low: the sweet zone starts before that, and the knuckle moves up the
  // deck to leave it room (the landing line still runs through the v2 design touchdown).
  const X1lo = (spec.airT1 || spec.airT) * band[0];
  const sweet0 = Math.min(X - 0.45 * zone, X1lo - 3);
  let xk = xk0;
  for (let i = 0; i < 3; i++) xk = Math.min(xk0, sweet0 - 2 - Math.max(3, Math.min(8, xk * 0.15)) / 2);
  const kT = Math.max(3, Math.min(8, xk * 0.15));
  const relLand = -spec.drop / (X - xk);
  const gLand = gDeck + relLand;
  const sweet1 = X + 0.35 * zone;
  const landEnd = X + Math.max(0.6 * zone + 4, spec.overrun * vHi);
  const ground = (s) => {
    if (s <= 0) return gApproach * s;
    const a = xk - kT / 2;
    if (s <= a) return gDeck * s;
    if (s <= xk + kT / 2) {
      const dd = s - a;
      return gDeck * s + 0.5 * ((gLand - gDeck) / kT) * dd * dd;
    }
    return gDeck * a + ((gDeck + gLand) / 2) * kT + gLand * (s - xk - kT / 2);
  };
  const arc = aC.filter((q) => q[0] <= X).map((q) => [q[0], q[1]]);
  return {
    gDeck, gLand, xk, kT, deckEnd: xk - kT / 2, targetX: X, sweet0, sweet1, landEnd, ground, arc,
    descent: descentDeg(P[2] + vc * gApproach, vc), airTime: P[3], popC, popHi, vc,
  };
}

// =====================================================================================
// Biome context: realises one act into pieces and entities
// =====================================================================================
class BiomeCtx {
  constructor(seed, lap, b, biome, design, s0, out) {
    this.seed = seed;
    this.lap = lap;
    this.b = b;
    this.biome = biome;
    this.id = biome.id;
    this.design = design;
    this.s0 = s0;
    this.out = out;
    this.pb = new PieceBuilder(BOUNDARY_GRADE, BOUNDARY_GRADE);
    this.rng = rngFor(seed, lap, b, 1);
    this.cursor = s0; // world s of the end of the last piece
    this.nextId = 1_000_000 + lap * 60_000 + b * 15_000;
    this.rift = null;
    this.lastLineU = 0;
  }

  id_() {
    return this.nextId++;
  }

  v() {
    return this.design.designSpeed;
  }

  /** Pace speed (plans/course-pacing 6.4): every feature length and gap is seconds x this. */
  vp() {
    return this.design.paceSpeed;
  }

  // ---------- profile helpers (always advance the cursor) ----------
  hold(len, off, flex = true) {
    // The piece builder drops empty or negative pieces; the cursor must not move for them either
    if (len <= 0.01) return;
    // Steepening onto a flex hold is eased so the join never forms a launch crest
    const a = this.lastG();
    if (flex && a.k && off < a.off - 0.004 && len > 1) {
      const need = (a.off - off) / 0.005;
      if (need > len) {
        // Too short to get there: steepen only as far as the gentle rate allows
        this.pb.ramp(len, a, F(a.off - len * 0.005));
        this.cursor += len;
        return;
      }
      const ease = need;
      this.pb.ramp(ease, a, F(off));
      if (len - ease > 0.01) this.pb.hold(len - ease, off, true);
      this.cursor += len;
      return;
    }
    this.pb.hold(len, off, flex);
    this.cursor += len;
  }

  holdFixed(len, grade) {
    if (len <= 0.01) return;
    this.pb.hold(len, grade, false);
    this.cursor += len;
  }

  ramp(len, a, b) {
    if (len <= 0.01) return;
    this.pb.ramp(len, a, b);
    this.cursor += len;
  }

  blend(len) {
    if (len <= 0.01) return;
    this.pb.blend(len);
    this.cursor += len;
  }

  /** Grade spec at the end of the last piece (flex 0 after a blend). */
  lastG() {
    const P = this.pb.pieces;
    for (let i = P.length - 1; i >= 0; i--) {
      if (P[i].type !== 'blend') return { ...P[i].g1 };
      break;
    }
    return F(0);
  }

  /**
   * Ease into a fixed approach grade, then hold it. The ease is long enough that the grade change
   * never forms a convex knuckle (which would launch riders) and `total` includes it.
   */
  approach(g, total, minHold = 6) {
    const a = this.lastG();
    // The flex grade is unknown until the biome is solved: assume the flattest case
    const est = a.k ? Math.max(Math.abs(-0.05 + a.off - g), Math.abs(-0.3 + a.off - g)) : Math.abs(a.off - g);
    const easeLen = Math.max(8, Math.min(total - minHold, est * 140));
    this.ramp(easeLen, a, G(g));
    this.holdFixed(Math.max(minHold, total - easeLen), g);
  }

  segment(kind, s0, s1, intensity, extra = {}) {
    this.out.segments.push({ id: this.id_(), kind, s: s0, s0, s1, biomeId: this.id, intensity, ...extra });
  }

  anchor(id, kind, s, u, length, side = 0) {
    this.out.anchors.push({ id: `${this.id}.${id}`, kind, s, u, side, length, biomeId: this.id, lap: this.lap });
  }

  // ---------- act ----------
  realiseAct(template, variantIdx) {
    const v = this.v();
    this.template = template;
    const bossLen = this.bossN ? this.bossFootprint() : 0;
    const len = this.len || BL;
    const total = len - 2 * EDGE_BLEND - bossLen;
    const secs = template.reduce((a, [, t]) => a + t, 0);
    const scale = total / (secs * v);
    this.blend(EDGE_BLEND);
    const end = this.s0 + len - EDGE_BLEND - bossLen;
    this.end = end;
    for (let i = 0; i < template.length; i++) {
      const [phrase, t] = template[i];
      const isLast = i === template.length - 1;
      const target = isLast ? end : Math.min(end, this.cursor + t * v * scale);
      // Never let a phrase overrun the biome: if its minimum footprint no longer fits, it
      // becomes a rest (the profile must end exactly on the biome boundary)
      const need = this.minNeed(phrase);
      const name = need > 0 && this.cursor + need > end ? 'Rest' : phrase;
      const fn = this[`p${name}`];
      const startS = this.cursor;
      fn.call(this, Math.min(Math.max(target, this.cursor), end), i, variantIdx);
      // Fill any remainder with a calm flex hold
      if (this.cursor < target - 0.5) this.hold(target - this.cursor, this.design.calmGradeOff * 0.5);
      if (phrase !== 'Rift' && phrase !== 'Flight') this.segment(name, startS, this.cursor, null);
    }
    if (this.cursor < end) this.hold(end - this.cursor, 0);
    if (this.cursor > end + 1e-6) throw new Error(`planner: ${this.id} act overran its biome by ${(this.cursor - end).toFixed(1)} m`);
    // Boss build: fill the empty stretches of the act with the biome's features (meter builders)
    if (this.bossMode && this.id !== 'chasm') {
      this.dressGaps(this.s0 + EDGE_BLEND + 12, end - 26);
      // the APEX meter (plans/course-pacing): every table's run-in carries a shard line to its
      // ramp, on the line its rider takes (the features are longer and fewer than before)
      for (const j of this.out.jumps) {
        if (j.rampS < this.s0 || j.rampS > end) continue;
        this.flowLink(j.rampS - 0.9 * this.vp(), j.u, j.rampS + 4, j.u);
      }
      for (const f of this.out.features) {
        if (f.type !== 'rail' || f.alt || f.dressed || f.chainIdx > 0 || f.s < this.s0 + EDGE_BLEND || f.s > end) continue;
        this.flowLink(f.s - 0.7 * this.vp(), f.u, f.s - 2, f.u);
      }
    }
    if (this.bossN) {
      // The boss run-in starts clean: a chained piece that hangs past the act's end is dropped
      const cut = end - 4;
      for (const k of ['features', 'miniKickers', 'obstacles', 'pads', 'slalomGates']) {
        const L = this.out[k];
        if (!L) continue;
        for (let i = L.length - 1; i >= 0; i--) {
          const f = L[i];
          const e = f.sEnd ?? (f.s ?? f.s0) + (f.length || 0);
          if (e > cut) L.splice(i, 1);
        }
      }
      this.end = this.s0 + len - EDGE_BLEND;
      // The meter run: a dense stretch of the biome's features into the boss windup
      const run = BOSS_RUN_S * this.v();
      const r0 = this.cursor;
      this.hold(run, this.design.calmGradeOff * 0.3);
      this.dressGaps(r0 + 4, this.cursor - 0.7 * this.v(), PACING.meterGap);
      this.segment('MeterRun', r0, this.cursor, null);
      const bs = this.cursor;
      this.pBoss(this.end);
      this.segment('Boss', bs, this.cursor, null);
    }
    this.blend(EDGE_BLEND);
    this.anchor(`act${variantIdx}`, 'act', this.s0, 0, len);
  }

  // ---------- feature dressing (boss build) ----------
  /**
   * The boss build's course must never feel like "ramp, land, ramp" (the person, 2026-11-30): the
   * features are what build the APEX meter for the boss. After the act is laid out this finds every
   * stretch of ground with nothing on it (between s0 and s1, clear of every jump's run-in, flight
   * and landing, every feature's exit and every windup) longer than about a second of riding, and
   * fills it with the biome's own kit: slalom gates, rails and boxes, butter and turbo pads, crate
   * rows, wallrides, rollers and side hits, never the same kind twice in a row. Nothing goes where a
   * jump or a kicker lands. It uses its own random stream, so the act itself is unchanged.
   */
  dressGaps(s0, s1, gapK = PACING.dressGap) {
    const v = this.vp();
    const busy = [];
    const add = (a, b) => busy.push([a, b]);
    const o = this.out;
    for (const f of o.features) {
      const after = f.type === 'kicker' ? 1.4 * v : f.type === 'rings' ? 24 : 14;
      add(f.s - 8, f.sEnd + after);
    }
    for (const k of o.miniKickers) add(k.s - 6, k.s + (k.length || 9) + (k.roller ? 0.3 * v : 0.6 * v));
    for (const p of o.pads) add(p.s - 5, p.s + p.length + 5);
    for (const g of o.slalomGates) add(g.s - 10, g.s + 12);
    for (const j of o.jumps) add(j.rampS - 30, j.exitS + 8);
    for (const w of o.bowls) add(w.s - 34, w.exitS + 8);
    for (const c of o.speedChecks) add(c.s - 4, c.sEnd);
    for (const g of o.segments) if (g.kind === 'windup' || g.kind === 'runin' || g.kind === 'fork') add(g.s0 - 4, g.s1 + 4);
    for (const h of o.obstacles) if (Math.abs(h.u) < 11) add(h.s - 6, h.s + 6);
    busy.sort((a, b) => a[0] - b[0]);
    const free = [];
    let at = s0;
    for (const [a, b] of busy) {
      if (a > at) free.push([at, Math.min(a, s1)]);
      at = Math.max(at, b);
      if (at >= s1) break;
    }
    if (at < s1) free.push([at, s1]);
    const KIT = {
      alpine: ['gates', 'rail', 'butter', 'side', 'turbo', 'rollers', 'rail'],
      canyon: ['crate', 'gates', 'rollers', 'turbo', 'pipe', 'side'],
      sunset: ['gates', 'rail', 'rollers', 'turbo', 'butter', 'crate'],
    }[this.id] || ['gates', 'rollers', 'butter'];
    const saved = this.rng;
    this.rng = rngFor(this.seed, this.lap, this.b, 7);
    const recent = [];
    let prevU = 0;
    try {
      for (const [a, b] of free) {
        if (b - a < Math.max(1.5 * v, 80)) continue;
        let x = a + 6;
        let side = this.rng.sign();
        while (b - x > 20) {
          const room = b - x - 4;
          const fits = KIT.filter((k) => !recent.includes(k) && this.dressLen(k, room) <= room);
          if (!fits.length) break;
          const item = this.rng.pick(fits);
          const u = Math.max(prevU - 7, Math.min(prevU + 7, side * this.rng.range(2.5, 6.5)));
          const used = this.dressItem(item, x, u, room);
          if (x > a + 8) this.flowLink(x - 0.6 * v + 4, prevU, x - 4, u);
          recent.push(item);
          if (recent.length > 2) recent.shift();
          prevU = u;
          side = -side;
          x += used + this.rng.range(gapK[0], gapK[1]) * v;
        }
      }
    } finally {
      this.rng = saved;
    }
  }

  /** Metres a dressing item needs, including the ground its exit lands on. */
  dressLen(item, room) {
    const v = this.v();
    const vp = this.vp();
    if (item === 'gates') return 1.1 * v + 8;
    if (item === 'rail') return this.stubMin() + 12;
    if (item === 'butter' || item === 'turbo') return PACING.pad * vp + 4;
    if (item === 'side') return (PACING.sideHit + 0.2) * vp + 22;
    if (item === 'rollers') return (room > 1.9 * vp ? 3 * PACING.roller + 1.4 : 2 * PACING.roller + 0.7) * vp + 14;
    if (item === 'crate') return 13 + 2 * PACING.crateGap[1] * vp + 6;
    if (item === 'pipe') return PACING.pipe[1] * vp + 6;
    return 30;
  }

  /** Lay one dressing item at x; returns the metres it occupies (exit landing included). */
  dressItem(item, x, u, room) {
    const v = this.v();
    const tag = { dressed: true };
    if (item === 'gates') {
      const n0 = this.out.slalomGates.length;
      this.slalom(x, Math.sign(u || 1), 3, 0.5 * v, { noHazard: true });
      for (let i = n0; i < this.out.slalomGates.length; i++) Object.assign(this.out.slalomGates[i], tag);
      return v + 8;
    }
    if (item === 'rail') {
      const f = this.railPiece(x, u, { maxLen: room - 12, noLong: true, ...tag });
      return f ? f.lineEnd - x + 12 : 12;
    }
    if (item === 'butter' || item === 'turbo') {
      const len = Math.round(PACING.pad * this.vp());
      this.out.pads.push({ id: this.id_(), kind: item, s: x, u, length: len, width: item === 'turbo' ? 7.5 : 7.2, triggered: false, butterAwarded: false, intensity: item === 'turbo' ? 0.2 : 0.15, ...tag });
      return len + 4;
    }
    if (item === 'pipe') {
      const f = this.feature('pipe', x, u <= 0 ? -8 : 8, { intensity: BEAT_INTENSITY.jib, ...tag });
      this.out.features.push(f);
      return f.length + 6;
    }
    if (item === 'crate') {
      const f = this.feature('smash', x, u, { intensity: BEAT_INTENSITY.flow, count: 3, ...tag });
      this.out.features.push(f);
      return f.length + 6;
    }
    const n0 = this.out.miniKickers.length;
    const used = this.flowHit(item, x, u, room) + 14;
    for (let i = n0; i < this.out.miniKickers.length; i++) Object.assign(this.out.miniKickers[i], tag);
    return used;
  }

  // ---------- boss jump (plans/boss-jumps) ----------
  bossWindup() {
    const n = this.bossN;
    return (isFinale(n) ? BOSS_FINALE_WINDUP_S : BOSS_WINDUP_S[Math.min(this.lap, 2)]) * this.v();
  }

  /** Metres from the start of the windup to the end of the boss landing's transition. */
  bossFootprint() {
    const tg = bossTierTargets(this.bossN);
    const top = tg.APEX || tg.LEGEND;
    return BOSS_RUN_S * this.v() + this.bossWindup() + BOSS_KICKER.rampLen + top.x1 + 16 + bossPerchExtra(this.bossN) + LAND_TRANSITION;
  }

  /**
   * Boss: a long straight windup into one big kicker, a deck and one long landing through the
   * tier zones. Geometry is lip-relative in the take-off frame: x metres past the lip, z metres
   * relative to the approach line through the top of the lip (the frame the sim's air uses), so
   * a tier's apex and drop are heights above and below the slope line, as a rider feels them.
   */
  pBoss(endS) {
    const n = this.bossN;
    const v = this.v();
    const tg = bossTierTargets(n);
    const names = bossTierNames(n);
    const lipH = bossLipHeight(n);
    const gA = Math.max(this.design.approach - 0.05, BOSS_KICKER.maxGrade);
    const windup = this.bossWindup();
    const ws = this.cursor;
    this.approach(gA, windup, windup * 0.4);
    const rampS = this.cursor;
    const lipS = rampS + BOSS_KICKER.rampLen;
    this.holdFixed(BOSS_KICKER.rampLen, gA);
    // Deck on the approach line to the knuckle, then landing grades through the tier points
    const R = tg.ROOKIE;
    const kT = 10;
    const top = tg[names[names.length - 1]];
    // a perch carries LEGEND past its zone: the landing runs on to catch the hop (AUDIT 3.4)
    const landEndX = top.x1 + 16 + bossPerchExtra(n);
    const gapSpec = BOSS_GAPS[n];
    let gap = null;
    let x;
    let xk;
    if (gapSpec) {
      // Gap jump: a canyon cut across the course from just past the lip to the ROOKIE zone. Walls
      // at +-D relative grade drop and climb by the same amount, so the landing line is unchanged.
      const W = 14;
      const r = 3;
      const xe = R.x0 - 2;
      const xs = 8; // the gap opens right past the lip: nothing under you but the drop
      const F = xe - xs - 4 * r - 2 * W;
      const D = gapSpec.depth / (W + r);
      // The far rim sits below the lip line by part of the ROOKIE drop, so a steep ROOKIE arc
      // clears the rim and lands on the slope past it, not on the wall top
      const extra = Math.max(0, R.drop * 0.8 - lipH);
      const D2 = (gapSpec.depth - extra) / (W + r);
      this.holdFixed(xs, gA);
      this.ramp(r, G(gA), G(gA - D));
      this.holdFixed(W, gA - D);
      this.ramp(r, G(gA - D), G(gA));
      this.holdFixed(F, gA);
      this.ramp(r, G(gA), G(gA + D2));
      this.holdFixed(W, gA + D2);
      this.ramp(r, G(gA + D2), G(gA));
      gap = { x0: xs, x1: xe, floor0: xs + W + 2 * r, floor1: xe - W - 2 * r, depth: gapSpec.depth, rimDrop: lipH + extra, fail: gapSpec.fail || 'INTO THE CANYON' };
      x = xe;
      xk = xe + kT / 2;
    } else {
      xk = 0.5 * R.x;
      this.holdFixed(xk - kT / 2, gA);
      x = xk - kT / 2;
    }
    const pts = [[xk, gap ? -gap.rimDrop : -lipH]];
    for (const t of names) pts.push([tg[t].x, -tg[t].drop]);
    let prevG = gA;
    for (let i = 1; i < pts.length; i++) {
      const rel = Math.min(-0.04, (pts[i][1] - pts[i - 1][1]) / (pts[i][0] - pts[i - 1][0]));
      const g = gA + rel;
      const segEnd = i === pts.length - 1 ? landEndX : pts[i][0];
      const rl = i === 1 ? kT : 6;
      this.ramp(rl, G(prevG), G(g));
      x += rl;
      if (segEnd - x > 0.01) this.holdFixed(segEnd - x, g);
      x = Math.max(x, segEnd);
      prevG = g;
    }
    this.blend(LAND_TRANSITION);
    const exitX = x + LAND_TRANSITION;
    if (this.cursor < endS) this.hold(endS - this.cursor, 0.04);

    const id = this.id_();
    const zones = {};
    for (const t of names) zones[t] = { ...tg[t], s0: lipS + tg[t].x0, s1: lipS + tg[t].x1 };
    const rec = {
      id, n, name: BOSS_NAMES[n - 1], landmark: BOSS_LANDMARKS[n - 1], lap: this.lap, biomeId: this.id,
      finale: isFinale(n), u: 0, windupS: ws, rampS, lipS, s: ws, knuckleX: xk, landEndX, exitS: lipS + exitX,
      lipH, approachGrade: gA, tierNames: names, zones, designSpeed: v, gap,
      // Short of ROOKIE: onto the knuckle, or into the gap on a gap jump
      short: gap
        ? { x: (gap.floor0 + gap.floor1) / 2, apex: R.apex * 0.5, drop: lipH + gap.depth }
        : { x: xk + 6, apex: R.apex * 0.4, drop: lipH + 1 },
    };
    this.out.bossJumps.push(rec);
    const feat = this.feature('kicker', rampS, 0, {
      length: BOSS_KICKER.rampLen, sEnd: lipS, width: BOSS_KICKER.width, lipHeight: lipH,
      launchVy: 18, hero: true, boss: rec, intensity: 1, beat: 'hit-XL', size: 'BOSS',
    });
    this.out.features.push(feat);
    // Aim line: shards converge on the kicker over the last part of the windup
    this.flowLink(ws + windup * 0.5, 4, rampS - 6, 0);
    this.segment('windup', ws, rampS, BEAT_INTENSITY.windup, { rise: [0.2, 0.45], boss: true });
    this.segment('hit-XL', rampS, lipS + landEndX, 1, { bossId: id });
    this.segment('land', lipS + landEndX, lipS + exitX, BEAT_INTENSITY.land, { bossId: id });
    this.anchor(`boss${n}`, 'bossJump', lipS, 0, landEndX + BOSS_KICKER.rampLen, 0);
    return rec;
  }

  /** Minimum length a phrase needs from its start (0 = it always fits its target). */
  minNeed(phrase) {
    const v = this.v();
    const vp = this.vp();
    if (phrase === 'Build') return 1.8 * vp + this.jumpLength(JUMP_SIZES.M) + 0.3 * vp;
    if (phrase === 'Chain') return 42 + this.jumpLength(JUMP_SIZES.S) + 5;
    if (phrase === 'Choice') return 44 + this.jumpLength(JUMP_SIZES.M) + 5;
    if (phrase === 'Park') return 44 + this.jumpLength(JUMP_SIZES.M) + PACING.jumpRunIn[0] * vp + this.jumpLength(JUMP_SIZES.L) + 5;
    if (phrase === 'Bowl') return 30 + 90 + Math.max(100, 1.6 * v) + LAND_TRANSITION + 4;
    return 0;
  }

  fits(len) {
    return this.cursor + len <= this.end + 1e-9;
  }

  // ---------- phrases ----------
  /**
   * Calm: a flow stretch. The grade eases off and nothing is mandatory, but there is always
   * something to play with: a slow snake of carve shards leads apex to apex, and each apex holds
   * an optional low hit from the biome's flow kit (rollers to pump, a side hit, a short box, a
   * butter pad, a crate, a gate pair), 0.6-1.0 s apart. Hits stay low intensity so the stretch
   * still reads (and scores) as calm. The first ~0.9 s after the zone gate is left open.
   */
  pCalm(target) {
    const s = this.cursor;
    const len = target - s;
    const vp = this.vp();
    this.hold(len, this.design.calmGradeOff);
    this.out.lulls.push({ id: this.id_(), s: s + 6, sEnd: target - 4 });
    const kit = FLOW_KIT[this.id] || FLOW_KIT.alpine;
    // The arrival calm is the breather between sets (plans/course-pacing 5.3): at most two
    // optional low hits, the first a second in, then PACING.flowGap apart
    let x = s + 1.0 * vp;
    let side = this.rng.sign();
    let prevU = 0;
    let prevEnd = s + 10;
    let last = null;
    let hits = 0;
    while (hits < 2 && x < target - 0.6 * vp) {
      // Swing to the other side, but never further than an easy carve covers in the gap
      const reach = 9 * Math.max(0.3, (x - prevEnd) / vp);
      const u = Math.max(prevU - reach, Math.min(prevU + reach, side * this.rng.range(4, 7.5)));
      // Carve shards lead from the last hit's exit to this apex, so the line reads ahead
      this.flowLink(prevEnd, prevU, x - 4, u);
      const choices = kit.filter((k) => k !== last);
      const item = this.rng.pick(choices);
      last = item;
      const used = this.flowHit(item, x, u, target - x - 0.3 * vp);
      hits++;
      prevEnd = x + used + 4;
      prevU = u;
      x += used + this.rng.range(PACING.flowGap[0], PACING.flowGap[1]) * vp;
      side = -side;
    }
    if (len > 90) {
      // Wingsuit sky layer: one overhead event per calm keeps calm calm for ground riders
      const kind = this.rng.pick(['thermal', 'target', 'needle']);
      this.skyEvent(kind, s + len * 0.55, this.rng.range(-4, 4), kind === 'thermal' ? 9 : 12, { alt: 'sky' });
    }
    this.scenery(s, target, 2);
  }

  /** Shards on a smoothstep from (s0, u0) to (s1, u1): the line between two flow hits. */
  flowLink(s0, u0, s1, u1) {
    const n = Math.max(0, Math.min(8, Math.floor((s1 - s0) / 9)));
    for (let i = 0; i < n; i++) {
      const t = (i + 1) / (n + 1);
      const k = t * t * (3 - 2 * t);
      this.out.pickups.push({ id: this.id_(), kind: 'shard', s: s0 + (s1 - s0) * t, u: u0 + (u1 - u0) * k, h: 1.0, collected: false });
    }
  }

  /** One optional low hit on a flow line. Returns the metres it occupies. */
  flowHit(item, x, u, room) {
    const v = this.v();
    const vp = this.vp();
    const low = { noHazard: true, intensity: BEAT_INTENSITY.flow };
    if (item === 'rollers') {
      // 2-3 pump rollers on uneven spacing (never a resonant even beat)
      const len = Math.round(PACING.roller * vp);
      const n = room > 1.9 * vp ? 3 : 2;
      let at = x;
      for (let i = 0; i < n; i++) {
        const lip = this.rng.range(0.7, 1.0);
        this.miniKicker(at, u, { ...low, intensity: BEAT_INTENSITY.flow * 0.5, lipHeight: lip, launchVy: 4 + lip, length: len, width: 7, roller: true, rollerLead: i === 0 });
        if (i < n - 1) at += len + this.rng.range(0.5, 0.7) * vp;
      }
      return at - x + len;
    }
    if (item === 'side') {
      // Side hit: a small lip off the edge of the line, angled back toward it
      const su = Math.max(-9, Math.min(9, u + Math.sign(u || 1) * 2.5));
      const len = Math.round(PACING.sideHit * vp);
      this.miniKicker(x, su, { ...low, lipHeight: 1.6, launchVy: 9, length: len, width: 5.6, sideHit: true });
      return len + 0.2 * vp;
    }
    if (item === 'box' && room > this.stubMin() + 4) {
      const end = this.jibLine(x, u, x + room, { maxPieces: 1, noLong: true, flow: true, first: { maxLen: PACING.rail.box[1] * vp, single: true } });
      return end - x;
    }
    if (item === 'butter' || item === 'box') {
      const len = Math.round(PACING.pad * vp);
      this.out.pads.push({ id: this.id_(), kind: 'butter', s: x, u, length: len, width: 7.2, triggered: false, butterAwarded: false, intensity: 0.15 });
      return len;
    }
    if (item === 'crate') {
      // A short crate row to smash through
      const c = this.feature('smash', x, u, { intensity: BEAT_INTENSITY.flow, count: 3, flow: true });
      this.out.features.push(c);
      return c.length;
    }
    if (item === 'gates') {
      this.slalom(x, Math.sign(u || 1), 2, 0.55 * v, { noHazard: true });
      return 0.55 * v + 6;
    }
    return 10;
  }

  /** Rest: short flat regroup (Joyride's berms "to regroup"). */
  pRest(target) {
    const s = this.cursor;
    const v = this.vp();
    this.hold(target - s, this.design.calmGradeOff * 1.2);
    // Even a short regroup gets one easy thing on the line: a roller pair or a side hit
    if (target - s > 1.4 * v) {
      const u = this.rng.sign() * this.rng.range(3, 6);
      const x = s + Math.min(0.5 * v, (target - s) * 0.3);
      this.flowLink(s + 4, 0, x - 4, u);
      this.flowHit(this.rng.pick(['rollers', 'side']), x, u, target - x - 6);
    } else if (target - s > 50) this.carveLine(s + 10, this.rng.sign());
  }

  /** Rhythm: 3 to 5 same-kind pops or jibs on an even beat. */
  pRhythm(target) {
    const s = this.cursor;
    const len = target - s;
    const v = this.v();
    const vp = this.vp();
    const spacing = this.rng.range(0.7, 0.95) * v;
    const lead = 10;
    const n = Math.max(3, Math.min(5, Math.floor((len - lead - 20) / spacing)));
    this.hold(len, 0);
    const side = this.rng.sign();
    if (this.id === 'alpine') {
      // Jib line on a bench: 2-3 rails and boxes of mixed length and shape on one line, linked
      // by a ride-on gap or one air transfer, stepping a little side to side
      this.jibLine(s + lead, side * this.rng.pick([0, 3.5, 6.5]), target - 0.4 * vp, { maxPieces: PACING.jibMax.rhythm });
    } else if (this.id === 'canyon') {
      // Whoops: 3 dirt rollers (bike pump terrain). Spacing varies roller to roller: evenly
      // spaced rollers set up a resonance that bucks riders (FIS ski cross guidelines)
      let x = s + lead;
      const wl = Math.round(PACING.whoop * vp);
      for (let i = 0; i < 3 && x + wl < target - 10; i++) {
        const lip = this.rng.range(1.2, 1.8);
        this.miniKicker(x, 0, { lipHeight: lip, launchVy: 7 + lip, length: wl, width: 7.5, intensity: 0.3, noHazard: true });
        x += this.rng.range(0.9, 1.2) * vp;
      }
    } else {
      // Sunset: tower slalom gates
      this.slalom(s + lead, side, n + 1, spacing * 0.7);
    }
  }

  /** Swing: alternating carve and pop. */
  pSwing(target) {
    const s = this.cursor;
    const len = target - s;
    const v = this.v();
    this.hold(len, 0.02);
    let x = s + 10;
    let i = 0;
    const side = this.rng.sign();
    // Gate pair, then a pop (or crate row) where the second gate's carve points, then the
    // next pair swings back the other way: every slot follows from the line the last one left
    while (x < target - 30) {
      const dir = i % 4 === 0 ? side : -side;
      if (i % 2 === 0) {
        this.slalom(x, dir, 2, 0.5 * v, { noHazard: true });
        x += 0.5 * v + this.rng.range(0.7, 0.9) * v;
      } else {
        const pu = -dir * 3.5;
        if (this.id === 'canyon' && this.rng.chance(0.5)) {
          const smash = this.feature('smash', x, pu, { intensity: 0.4, count: this.rng.int(3, 4) });
          this.out.features.push(smash);
          x += smash.length + this.rng.range(0.4, 0.6) * v;
        } else {
          this.miniKicker(x, pu, { intensity: BEAT_INTENSITY.pop, noHazard: true });
          x += this.rng.range(1.3, 1.7) * this.vp();
        }
      }
      i++;
    }
  }

  /** Build: windup (grade steepens, speed check) into an L or XL jump with a designed landing. */
  pBuild(target) {
    const vp = this.vp();
    const chainRoom = PACING.setGap[1] * vp + this.stubMin();
    let size = this.id === 'canyon' ? (this.rng.chance(0.6) ? 'XL' : 'L') : this.rng.chance(0.7) ? 'XL' : 'L';
    // Step the size down until the windup and the jump fit what is left of the biome
    while (size !== 'M' && !this.fits(1.8 * vp + this.jumpLength(JUMP_SIZES[size]) + 0.3 * vp)) size = size === 'XL' ? 'L' : 'M';
    const spec = JUMP_SIZES[size];
    // Leave the landing room for its chain, and keep the windup short and purposeful (1.8-2.2 s)
    const needAfter = this.jumpLength(spec) + chainRoom;
    const room = this.end - this.cursor - needAfter;
    const windup = Math.max(1.8 * vp, Math.min(2.2 * vp, room, target - this.cursor - needAfter));
    const ws = this.cursor;
    // The windup steepens past the biome's jump grade (gate: >= 0.04 over the windup)
    const gApproach = this.design.approach - 0.05;
    // Tables on one side (the pro line), the safe line on the other (plans/course-pacing 5.2)
    const side = this.lastLineU ? Math.sign(this.lastLineU) : this.rng.sign();
    const u = side * 6;
    this.lastLineU = u;
    this.approach(gApproach, windup, windup * 0.4);
    if (this.id !== 'alpine') {
      // Turbo pad at the top of the windup: commit to the speed the big jump wants
      this.out.pads.push({ id: this.id_(), kind: 'turbo', s: ws + 8, u, length: Math.round(PACING.pad * vp), width: 7.5, triggered: false, butterAwarded: false, intensity: 0.2 });
    }
    const jump = this.jump(spec, size, u, gApproach, { hero: size === 'XL' });
    // Aim line: shards converge on the kicker over the last part of the windup
    this.flowLink(ws + windup * 0.45, u + (u >= 0 ? -5 : 5), jump.rampS - 6, u);
    this.out.speedChecks.push({ id: this.id_(), s: ws + 6, sEnd: jump.lipS, jumpId: jump.id, band: jump.band, u, size });
    this.segment('windup', ws, ws + windup, BEAT_INTENSITY.windup, { rise: [0.15, 0.38] });
    this.anchor(`build${size}`, 'heroJump', jump.lipS, u, jump.landEnd - jump.rampS, 0);
    this.afterLanding(jump, target, true);
    this.sideLane(ws, [jump], -side * 8.5);
  }

  /** Chain: a hit, then a jib or pop placed on the landing's exit line 1.2-1.7 s after touchdown. */
  pChain(target) {
    // With a Build in the act the Chain is the small table of the set (S or M); alone it is an L
    const withBuild = (this.template || []).some(([p]) => p === 'Build');
    let size = withBuild ? (this.rng.chance(0.5) ? 'M' : 'S') : 'L';
    while (size !== 'S' && !this.fits(42 + this.jumpLength(JUMP_SIZES[size]) + 5)) size = size === 'L' ? 'M' : 'S';
    const spec = JUMP_SIZES[size];
    const lead = Math.max(42, Math.min(50, this.end - this.cursor - this.jumpLength(spec) - 5, (target - this.cursor) - this.jumpLength(spec) - 60));
    const st = this.cursor;
    this.approach(this.design.approach, lead);
    const side = this.lastLineU ? Math.sign(this.lastLineU) : this.rng.sign();
    const u = side * 6;
    this.lastLineU = u;
    const jump = this.jump(spec, size, u, this.design.approach, {});
    this.afterLanding(jump, target, true);
    this.sideLane(st, [jump], -side * 8.5);
  }

  /** Line: rising S -> M -> L progression (Trek: tables before gaps). */
  pLine(target) {
    // The run-in between hits stays on the jump grade, so the landing transition blends straight
    // into the next approach: 1.2-2.0 s from touchdown to the next lip.
    const span = (sz) => this.jumpLength(JUMP_SIZES[sz]) - LAND_TRANSITION;
    const room = Math.min(target, this.end) - this.cursor;
    const sizes = room > 44 + span('S') + span('M') + span('L') + 2 * PACING.jumpRunIn[1] * this.vp() + 60 ? ['S', 'M', 'L'] : ['M', 'L'];
    const u = this.lineU();
    let first = true;
    let last = null;
    for (let i = 0; i < sizes.length; i++) {
      const spec = JUMP_SIZES[sizes[i]];
      const runInLen = first ? 44 : this.runIn(last);
      if (target - this.cursor < runInLen + this.jumpLength(spec) - LAND_TRANSITION + 10) break;
      const runIn = this.cursor;
      if (first) this.approach(this.design.approach, runInLen);
      else {
        this.holdFixed(runInLen, this.design.approach);
        this.segment('runin', runIn, this.cursor, 0.3);
      }
      last = this.jump(spec, sizes[i], u, this.design.approach, {});
      first = false;
    }
    if (last) {
      this.anchor('parkLine', 'jumpLine', last.rampS, u, last.landEnd - last.rampS);
      // the line's last landing rolls straight into a jib
      this.afterLanding(last, target, true);
    }
    if (this.cursor < target) this.hold(target - this.cursor, 0.03);
  }

  /**
   * Park: two lines side by side for the whole section, so a pack of riders always has a choice
   * and nothing asks you to cross the run mid-line. The jump line (a table progression on one
   * side) runs beside a jib line on the other (rails and boxes; crate rows, wallrides and
   * rollers in the canyon). The lines sit 14+ m apart and never swap sides. Jib-line riders roll
   * over the same knuckles as a step-down drop between pieces. The jump line ends in its chain.
   */
  pPark(target) {
    const v = this.v();
    const side = this.lastLineU ? Math.sign(this.lastLineU) : this.rng.sign();
    const jU = side * 6;
    const jibU = -side * 8.5;
    const st = this.cursor;
    const room = Math.min(target, this.end) - this.cursor;
    const span = (sz) => this.jumpLength(JUMP_SIZES[sz]) - LAND_TRANSITION;
    const vp = this.vp();
    const sizes = room > 44 + span('S') + span('M') + span('L') + 2 * PACING.jumpRunIn[1] * vp + PACING.setGap[1] * vp + this.stubMin() ? ['S', 'M', 'L'] : ['M', 'L'];
    const jumps = [];
    for (let i = 0; i < sizes.length; i++) {
      const spec = JUMP_SIZES[sizes[i]];
      const runInLen = i === 0 ? 44 : this.runIn(jumps[i - 1]);
      if (this.end - this.cursor < runInLen + this.jumpLength(spec) + 10) break;
      const runIn = this.cursor;
      if (i === 0) this.approach(this.design.approach, runInLen);
      else {
        this.holdFixed(runInLen, this.design.approach);
        this.segment('runin', runIn, this.cursor, 0.3);
      }
      jumps.push(this.jump(spec, sizes[i], jU, this.design.approach, {}));
    }
    if (!jumps.length) {
      if (this.cursor < target) this.hold(target - this.cursor, 0.03);
      return;
    }
    const last = jumps[jumps.length - 1];
    this.lastLineU = jU;
    this.afterLanding(last, target, true);
    this.sideLane(st, jumps, jibU);
    this.anchor('park', 'park', st, 0, this.cursor - st);
    if (this.cursor < target) this.hold(target - this.cursor, 0.03);
  }

  /**
   * The second line beside a run of tables: one window per stretch of flat ground beside them
   * (never across a knuckle), each with a jib piece, or crates, a wallride or rollers in the
   * canyon.
   */
  sideLane(st, jumps, jibU) {
    const vp = this.vp();
    const windows = [];
    let ws = st + 10;
    for (const j of jumps) {
      windows.push([ws, j.knuckleS - 5]);
      ws = j.landEnd + 6;
    }
    windows.push([ws, Math.min(this.end - 10, Math.max(ws + 30, this.cursor - 6))]);
    for (const [a, b] of windows) {
      if (b - a < this.stubMin() + 8) continue;
      if (this.id === 'canyon') {
        const pick = this.rng.pick(['smash', 'pipe', 'rollers']);
        const pipe = pick === 'pipe' && b - a > 1.5 * vp ? this.feature('pipe', a, jibU, { intensity: BEAT_INTENSITY.jib, alt: 'park' }) : null;
        if (pick === 'smash' && b - a > 1.3 * vp) {
          const count = Math.max(3, Math.min(5, Math.floor((b - a - 13) / (PACING.crateGap[1] * vp)) + 1));
          this.out.features.push(this.feature('smash', a, jibU, { intensity: 0.45, count, alt: 'park' }));
        } else if (pipe && pipe.sEnd <= b) {
          this.out.features.push(pipe);
        } else {
          const n0 = this.out.miniKickers.length;
          this.flowHit('rollers', a, jibU, b - a);
          for (let i = n0; i < this.out.miniKickers.length; i++) this.out.miniKickers[i].alt = 'park';
        }
      } else {
        this.jibLine(a, jibU, b, { maxPieces: PACING.jibMax.sideWindow, alt: 'park', side: Math.sign(jibU) });
      }
    }
  }

  /** Choice: A-line kicker over a step-down vs B-line rollers and crates beside it. */
  pChoice(target) {
    const spec = JUMP_SIZES.M;
    const lead = 44;
    this.approach(this.design.approach, lead);
    const side = this.rng.sign();
    const aU = -7.5 * side;
    const bU = 7.5 * side;
    const bStart = this.cursor - lead + 4;
    const jump = this.jump(spec, 'M', aU, this.design.approach, {});
    // B-line: two rollers then the knuckle roll-off, plus crates for the bike
    this.miniKicker(bStart, bU, { lipHeight: 1.3, launchVy: 9, length: 8, width: 6, intensity: BEAT_INTENSITY.pop, noHazard: true, alt: 'bline' });
    if (this.id === 'canyon') {
      const smash = this.feature('smash', jump.landS + 8, bU, { intensity: 0.5, alt: 'bline' });
      this.out.features.push(smash);
    }
    this.anchor('choice', 'choice', jump.rampS, 0, jump.landEnd - jump.rampS);
    this.afterLanding(jump, target, false);
  }

  /**
   * Bowl: a dip across the whole run. Drop in down a steepening wall, pump through the bottom,
   * ride up the far wall to a flat lip and the ground falls away under you: a natural launch
   * (no kicker) onto a long step-down landing, with room to throw a flip. Every vehicle rides
   * it; the bike pumps it best. The lip-to-landing angle (0.4) gives about 1.2 s of air at band
   * speed, and the landing is long enough for a boosted rider.
   */
  pBowl(target, phraseIdx = 0) {
    const v = this.v();
    const g0 = this.design.approach;
    const s0 = this.cursor;
    this.approach(g0, 30);
    const dropS = this.cursor;
    // Drop-in wall: steepens slowly enough that it never launches anyone at top speed
    this.ramp(Math.max(30, (g0 + 0.66) / 0.005), G(g0), G(-0.66));
    this.ramp(26, G(-0.66), G(0.08)); // bottom and far wall (compression)
    const lipS = this.cursor + 3;
    this.holdFixed(3, 0.08); // the lip: rising for a beat
    this.ramp(2.5, G(0.08), G(-0.32)); // the ground falls away: launch
    const landLen = Math.max(100, 1.6 * v);
    const landS = this.cursor;
    this.holdFixed(landLen, -0.3);
    this.blend(LAND_TRANSITION);
    const rec = { id: this.id_(), s: dropS, dropS, lipS, landS, landEnd: landS + landLen, exitS: this.cursor, biomeId: this.id };
    this.out.bowls.push(rec);
    // Shards: one down the drop-in, three over the lip's arc, centred
    this.flowLink(s0 + 6, 0, dropS + 10, 0);
    for (const [dx, h] of [[10, 3.5], [22, 5.5], [34, 4.5]]) {
      this.out.pickups.push({ id: this.id_(), kind: 'shard', s: lipS + 3 + dx, u: 0, h, collected: false });
    }
    this.segment('bowl', dropS, lipS, 0.4, { rise: [0.3, 0.55] });
    this.segment('bowl-air', lipS, landS + landLen * 0.6, 0.78);
    this.anchor('bowl', 'bowl', dropS, 0, this.cursor - dropS);
    // The landing rolls into a feature like any jump's (centred: the bowl launches everyone),
    // unless the set goes on after it (the bowl is then one of the set's features)
    const last = !this.template || phraseIdx >= this.template.length - 1;
    this.afterLanding({ landEnd: rec.landEnd, targetS: landS + landLen * 0.45, u: 0 }, target, last);
  }

  /** Fork: the legacy three-lane fork, once per act at most. */
  pFork(target) {
    const s = this.cursor;
    this.hold(target - s, 0.02);
    const fs = s + 20;
    const vp = this.vp();
    if (target - fs > 2.2 * vp) {
      const fork = this.tripleFork(fs, this.rng.chance(0.4));
      // Release out of the fork: a short carve through two gates if there is room
      const after = fork.sEnd + 1.2 * vp;
      if (target - after > 70) this.slalom(after, this.rng.sign(), 2, 0.6 * this.v());
    }
  }

  /**
   * Sunset set piece: L booters on one grade, then the windup into the XL stadium jump, and the
   * XL's landing rolls into a jib. Two Ls when the whole set fits, otherwise one: the XL always
   * gets built (it is the point of the set piece).
   */
  pStadium(target) {
    const v = this.v();
    const span = (sz) => this.jumpLength(JUMP_SIZES[sz]) - LAND_TRANSITION;
    const room = Math.min(target, this.end) - this.cursor;
    const vp = this.vp();
    const need3 = 44 + span('L') + PACING.jumpRunIn[1] * vp + span('L') + 1.0 * vp + span('XL') + LAND_TRANSITION + PACING.setGap[1] * vp + this.stubMin();
    const sizes = room >= need3 ? ['L', 'L', 'XL'] : ['L', 'XL'];
    // The booters sit a little off centre so the jib line beside them is a separate line (12 m+)
    const side = this.rng.sign();
    const u = side * 3;
    const st = this.cursor;
    let last = null;
    const built = [];
    for (let i = 0; i < sizes.length; i++) {
      const spec = JUMP_SIZES[sizes[i]];
      const xl = sizes[i] === 'XL';
      const lead = i === 0 ? 44 : xl ? 1.0 * vp : this.runIn(last);
      if (this.end - this.cursor < lead + this.jumpLength(spec) + 10) break;
      const ws = this.cursor;
      if (i === 0) this.approach(this.design.approach, lead);
      else if (!xl) {
        this.holdFixed(lead, this.design.approach);
        this.segment('runin', ws, this.cursor, 0.3);
      } else this.approach(this.design.approach - 0.05, lead, 24);
      const jump = this.jump(spec, sizes[i], u, xl ? this.design.approach - 0.05 : this.design.approach, { hero: xl });
      if (xl) {
        this.out.speedChecks.push({ id: this.id_(), s: ws + 4, sEnd: jump.lipS, jumpId: jump.id, band: jump.band, u, size: 'XL' });
        this.segment('windup', ws, jump.rampS, BEAT_INTENSITY.windup, { rise: [0.2, 0.4] });
        this.flowLink(ws + 10, 5 * this.rng.sign(), jump.rampS - 6, u);
      }
      last = jump;
      built.push(jump);
    }
    this.anchor('stadium', 'setPiece', st, 0, this.cursor - st);
    if (last) this.afterLanding(last, target, true);
    // The jib line runs beside the booters, so the stadium is a choice too
    if (built.length) this.sideLane(st, built, -side * 9.5);
    if (this.cursor < target) this.hold(target - this.cursor, 0.03);
  }

  /** The Rift (chasm biome): a wide, winding canyon flown rim to floor. */
  pRift(target) {
    const s0 = this.s0;
    const R = RIFT_PHASE1;
    // Deck: ridge approach to the Exit, then the deck the canyon is cut into
    const ridgeLen = R.start - (this.cursor - s0);
    this.hold(ridgeLen, 0.08);
    this.hold(target - this.cursor, -0.02);
    const gapStart = s0 + R.start;
    const gapEnd = s0 + R.end;
    this.rift = { s0: gapStart, s1: gapEnd, biomeS0: s0, uc: R.uc, arch: { s0: s0 + R.arch.s0, s1: s0 + R.arch.s1, bottom: R.arch.bottom } };

    // Heights in the Rift are placed from the flight line (h is relative to the deck): neutral
    // pitch flies it, so every ring is on it or one short, gentle input off it (at 80 m/s the
    // suit slides 29 m/s sideways and dives at up to 16 m/s). Consecutive pickups are 50-60 m
    // apart (0.7 s) and never ask for a big move both sideways and down at once.
    const ln = [0, 0];
    const G = R.glide;
    const atLine = (ls, dh) => -riftLineAt(ls, ln)[0] + G + dh;
    const rings = [];
    const ring = (ls, du, dh) => rings.push({ id: this.id_(), s: s0 + ls, u: R.uc + du, h: atLine(ls, dh), radius: 6.5, collected: false });
    ring(200, 0, 0); // Wall Dive: on the line
    ring(260, -7, -3); // drift left and a touch lower
    ring(320, 5, -5); // carve right, low, into the Narrows
    ring(430, 0, 0); // the Basin
    ring(580, 8, 0); // over the far side of the ridge
    ring(720, 0, 4); // the Out, coming down off the thermal
    this.out.chasmLaunchers.push({
      id: this.id_(), s: gapStart - 16, sLip: gapStart - 1, sEnd: gapEnd + 8, gapStart, gapEnd, rings,
      launched: false, u: R.uc, halfWidth: R.knots[0][3],
    });
    // Ice arch: a natural bridge across the Narrows, rim to rim, high above the flight line
    this.out.arches.push({ id: this.id_(), s: s0 + R.arch.s0, s0: s0 + R.arch.s0, s1: s0 + R.arch.s1, u: R.uc, halfWidth: 20, bottom: R.arch.bottom, passed: false, hit: false });
    // Serac needles in the Narrows, a ridge-crest skim, one thermal with a high target straight
    // above its column (ride it or skip it), then a target on the line in the Out
    this.skyEvent('needle', s0 + 376, R.uc, atLine(376, -2), { gapWidth: 11, rift: true });
    this.skyEvent('target', s0 + 520, R.uc + 3, atLine(520, -4), { radius: 5.5, rift: true }); // skim the ridge crest
    this.skyEvent('thermal', s0 + 580, R.uc - 10, atLine(580, 0), { radius: 7, rift: true, lift: 18 });
    this.skyEvent('target', s0 + 705, R.uc - 10, atLine(705, 11), { radius: 6.5, rift: true });
    this.skyEvent('target', s0 + 765, R.uc + 5, atLine(765, 0), { radius: 5.5, rift: true });

    // Timeline segments (PLAN 8.2 phase 1 cut)
    const seg = (kind, a, b, inten) => this.segment(kind, s0 + a, s0 + b, inten, { rift: true });
    seg('Rest', 24, R.start - 30, 0.1);
    this.segment('windup', s0 + R.start - 60, s0 + R.start, 0.3, { rift: true, rise: [0.2, 0.4] });
    seg('WallDive', R.start, 300, 0.7);
    seg('Narrows', 300, 360, 0.8);
    seg('IceArch', 360, 392, 0.95);
    seg('Basin', 392, 450, 0.25);
    seg('RidgeRollover', 450, 545, 0.85);
    seg('BridgeAndFalls', 545, 700, 0.55);
    seg('Out', 700, R.end, 0.3);
    this.anchor('exit', 'riftExit', gapStart, R.uc, 20);
    this.anchor('arch', 'riftArch', s0 + R.arch.s0, R.uc, R.arch.s1 - R.arch.s0);
    this.anchor('ridge', 'riftRidge', s0 + 505, R.uc, 40);
    this.anchor('out', 'riftOut', gapEnd, R.uc, 40);
    this.scenery(s0 + 30, gapStart - 20, 2);
    // Past the Out (plans/course-pacing Phase B): the post-flight breather, a calm deck with two
    // optional low hits before the next biome
    const r0 = gapEnd + 40;
    const r1 = target - 20;
    if (r1 - r0 > 2.5 * this.vp()) {
      this.segment('Rest', r0, r1, 0.1, { rift: true });
      const u = this.rng.sign() * this.rng.range(3, 6);
      const x1 = r0 + 0.8 * this.vp();
      const used = this.flowHit('rollers', x1, u, 2 * this.vp());
      const x2 = x1 + used + this.rng.range(PACING.flowGap[0], PACING.flowGap[1]) * this.vp();
      if (x2 + PACING.sideHit * this.vp() < r1) this.flowHit('side', x2, -u, r1 - x2);
    }
  }

  /**
   * The flight biome (plans/flight-paths/PLAN.md 8.3): a ridge to ride, a dead straight run-in to a
   * full-width kicker, then the cliff solved from the flight path in flight.js: roll-over, a short
   * 69 degree wall, the 60 degree face, the pull-out, the slipstream floor and the Out. Only the
   * ridge is flex, so the solver lands its grade at the design's -0.14.
   */
  pFlight(target) {
    const s0 = this.s0;
    const FL = flightFor(this.lap);
    const K = FL.knots;
    const D = FLIGHT_DESIGN;
    // K[0] is the biome start, K[1] the end of the edge blend (realiseAct laid that blend)
    this.hold(D.ridge - 20, 0, true);
    this.ramp(20, F(0), G(K[3][1]));
    for (let i = 4; i < K.length - 1; i++) this.ramp(K[i][0] - K[i - 1][0], G(K[i - 1][1]), G(K[i][1]));
    // the biome is a whole number of metres: the fraction is boundary grade after the Out
    this.holdFixed(target - this.cursor, D.boundaryGrade);
    this.rift = {
      s0: s0 + FL.lip, s1: s0 + FL.sTouch, biomeS0: s0, uc: 0,
      flight: { lap: this.lap, lapIx: flightLapIx(this.lap), biomeLen: FL.biomeLen, lip: s0 + FL.lip, touch: s0 + FL.sTouch, pull0: FL.sPull, pull1: FL.sSlip },
    };
    // The Edge: a full-width snow kicker (no halfWidth: it catches the whole track), lip 6 m up
    this.out.chasmLaunchers.push({
      id: this.id_(), s: s0 + FL.lip - D.ramp, sLip: s0 + FL.lip, sEnd: s0 + FL.lip + 10, gapStart: s0 + FL.lip, gapEnd: s0 + FL.sTouch,
      rings: [], launched: false, u: 0, lipH: D.lipH, flight: true,
    });
    const seg = (kind, a, b, inten) => this.segment(kind, s0 + a, s0 + b, inten, { flight: true });
    const S = FL.sec;
    seg('Ridge', S.ridge[0], S.ridge[1], 0.35);
    this.segment('windup', s0 + S.runIn[0], s0 + FL.lip, 0.3, { flight: true, rise: [0.2, 0.4] });
    seg('TheEdge', FL.lip, S.float[1], 0.9);
    seg('Dive', S.plunge[0], S.plunge[1], 1);
    seg('FaceSkim', S.skim[0], S.skim[1], 0.85);
    seg('PullOut', S.pullOut[0], S.pullOut[1], 0.6);
    seg('Slipstream', S.slipstream[0], S.slipstream[1], 0.9);
    seg('Thread', S.thread[0], S.thread[1], 1);
    seg('Out', S.out[0], FL.biomeLen - D.edgeBlend, 0.3);
    this.anchor('edge', 'flightEdge', s0 + FL.lip, 0, 20);
    this.anchor('gate', 'flightGate', s0 + FL.sThread, 0, D.thread);
    // The ridge (PLAN 3.2): a shard line and four features to fill the meter before the kicker.
    // Small ones only (no designed jumps): the run-in stays clear and dead straight.
    const R0 = s0 + S.ridge[0] + D.edgeBlend;
    this.carveLine(R0 + 10, 1, 0, 5);
    this.out.features.push(this.feature('smash', R0 + 62, -6.5, { intensity: 0.4, count: 3 }));
    // (plans/course-pacing 6.7: the longer rail needs a wider window; the 200 m ridge has no room
    // left for the butter pad, so it goes and the side hit follows the rail)
    this.jibLine(R0 + 70, 6.5, R0 + 140, { maxPieces: 1, noLong: true });
    this.miniKicker(R0 + 160, -5, { noHazard: true, intensity: 0.3, lipHeight: 1.6, launchVy: 9, length: Math.min(30, Math.round(PACING.sideHit * this.vp())), width: 5.6, sideHit: true });
  }

  // ---------- modules ----------
  lineU() {
    // Alternate the jump line so consecutive acts don't always use the centre
    // and never jump straight across the run: from one side the next line is the centre or the
    // same side, so a rider coming off the last feature can always make it
    const options = [0, -6.5, 6.5];
    const last = this.lastLineU || 0;
    const ok = options.filter((x) => x !== this.lastLineU && Math.abs(x - last) <= 7);
    const u = this.rng.pick(ok.length ? ok : [0]);
    this.lastLineU = u;
    return u;
  }

  /**
   * Run-in from the end of a landing transition to the next ramp in a jump line: the set gap
   * (PACING.setGap, touchdown to the next ramp) less what the landing and its transition already
   * take, never under 0.15 s and never over PACING.jumpRunIn[1].
   */
  runIn(prev) {
    const vp = this.vp();
    const gap = this.rng.range(PACING.setGap[0], PACING.setGap[1]) * PACING.gapScale * vp;
    return Math.max(0.15 * vp, Math.min(PACING.jumpRunIn[1] * vp, gap - (prev.exitS - prev.targetS)));
  }

  /** Ramp length of a table kicker (plans/course-pacing 6.1): rampT seconds at the band centre. */
  rampLen(spec) {
    return spec.rampT * this.design.rampSpeed * PACING.rampScale;
  }

  /** Planning length of a jump (ramp + table + landing + transition). */
  jumpLength(spec) {
    const d = designJump(spec, this.design.approach, this.design.band);
    return this.rampLen(spec) + d.landEnd + LAND_TRANSITION;
  }

  /**
   * Designed table jump (plans/course-pacing 6.3): the kicker prop sits on a fixed-grade approach;
   * the deck runs at the approach grade to the knuckle; the landing is designed for the biome's
   * whole speed band (designJump), so a rider anywhere in it, given the speed-solved launch,
   * touches down in the sweet zone under either air gravity, and a faster one lands deep.
   */
  jump(spec, size, u, gApproach, opts = {}) {
    const band = this.design.band;
    const vc = (band[0] + band[1]) / 2;
    const rampLen = this.rampLen(spec);
    const rampS = this.cursor;
    const lipS = rampS + rampLen;
    const d = designJump(spec, gApproach, band);
    const gfn = d.ground;
    // The jump's own speed band: the speeds (within the biome band) at which the speed-solved
    // launch touches down in the sweet zone, under air v1 gravity and the air v2 float both
    const sweetAt = (v) => {
      let vys = [];
      for (const fl of [false, true]) {
        const tx = fl ? d.targetX : v1TargetX(spec.airT1, d.sweet0, d.sweet1, v);
        const vy = solveLaunchVy(gfn, 0, spec.lipH, gApproach, v, tx, -6, 48, fl);
        const x = flyToTouchdown(gfn, 0, spec.lipH, vy, gApproach, v, 5, fl).s;
        if (x < d.sweet0 || x > d.sweet1) return null;
        vys.push(vy);
      }
      return vys;
    };
    let okLo = null;
    let okHi = null;
    let vyLo = d.popC;
    let vyHi = d.popC;
    for (let v = Math.round(vc); v >= band[0]; v--) {
      const vys = sweetAt(v);
      if (!vys) break;
      okLo = v;
      vyLo = Math.max(...vys);
    }
    for (let v = Math.round(vc); v <= band[1]; v++) {
      const vys = sweetAt(v);
      if (!vys) break;
      okHi = v;
      vyHi = Math.min(...vys);
    }
    // (one m/s of margin at the top leaves room for the board's slightly deeper pop)
    const jBand = okLo !== null && okHi !== null ? [okLo, Math.max(okLo, okHi - 1)] : [Math.round(vc) - 2, Math.round(vc) + 2];

    // Pieces: kicker on the approach grade, deck, rounded knuckle, landing, transition
    this.holdFixed(rampLen, gApproach);
    this.holdFixed(d.deckEnd, d.gDeck);
    this.ramp(d.kT, G(d.gDeck), G(d.gLand));
    this.holdFixed(d.landEnd - d.deckEnd - d.kT, d.gLand);
    this.blend(LAND_TRANSITION);

    const id = this.id_();
    const rec = {
      id, size, u, rampS, lipS, knuckleS: lipS + d.xk, landS: lipS + d.xk + d.kT * 0.5,
      sweet0: lipS + d.sweet0, sweet1: lipS + d.sweet1, targetS: lipS + d.targetX,
      landEnd: lipS + d.landEnd, exitS: lipS + d.landEnd + LAND_TRANSITION,
      band: jBand, biomeBand: band.slice(), vyRange: [Math.min(vyLo, vyHi), Math.max(vyLo, vyHi)], vyDesign: d.popC,
      landingDeg: Math.atan(-d.gLand) / DEG, descentDeg: d.descent, airTime: spec.airT, airT1: spec.airT1, rampLen,
      approachGrade: gApproach, lipH: spec.lipH, biomeId: this.id,
    };
    this.out.jumps.push(rec);
    // The kicker prop the renderers draw and the sim launches from
    const feat = this.feature('kicker', rampS, u, {
      length: rampLen, sEnd: lipS, width: spec.width, lipHeight: spec.lipH,
      launchVy: d.popC, hero: !!opts.hero, jump: rec, intensity: spec.intensity, beat: spec.beat, size,
    });
    this.out.features.push(feat);
    // Shards along the design arc reward a clean line
    for (const f of [0.3, 0.5, 0.7]) {
      const p = d.arc[Math.floor(d.arc.length * f)];
      if (!p || p[1] < 1.5) continue;
      this.out.pickups.push({ id: this.id_(), kind: 'shard', s: lipS + p[0], u, h: Math.min(p[1], 14), collected: false });
    }
    this.segment(spec.beat, rampS, rec.landEnd, spec.intensity, { jumpId: id });
    this.segment('land', rec.landEnd, rec.exitS, BEAT_INTENSITY.land, { jumpId: id });
    return rec;
  }

  /** After a landing: the chained feature on the landing's exit line, then fill to target. */
  afterLanding(jump, target, chain) {
    const vp = this.vp();
    // The chained piece sits on the landing's exit line PACING.setGap after a sweet-spot
    // touchdown (time to land, settle and look at it), never on the landing slope itself
    const chainS = Math.max(jump.landEnd + 8, jump.targetS + this.rng.range(PACING.setGap[0], PACING.setGap[1]) * PACING.gapScale * vp);
    // A chain may run past the phrase's time budget (the next phrase starts where it ends),
    // but never past the biome: the landing always gets its follow-up when there is room
    // (room for a long rail: the chained jib is the main line's rail, plans/course-pacing 4.3)
    const until = Math.min(this.end - 14, Math.max(target - 20, chainS + PACING.jib.room * vp));
    if (chain && chainS + this.stubMin() < until) {
      // flat bench under the chained features (laid once the chain's end is known); a shard
      // line on the run-out leads the eye from the touchdown to the chained piece
      this.flowLink(Math.max(jump.landEnd, jump.targetS + 0.3 * vp), jump.u, chainS - 4, jump.u);
      let end = chainS;
      if (this.id === 'alpine' || (this.id === 'sunset' && this.rng.chance(0.5))) {
        end = this.jibLine(chainS, jump.u, until, { maxPieces: PACING.jibMax.chain, chained: true });
      } else if (this.id === 'canyon') {
        if (this.rng.chance(0.5) && chainS + PACING.pipe[1] * vp < until) {
          const pipe = this.feature('pipe', chainS, jump.u <= 0 ? -9 : 9, { intensity: BEAT_INTENSITY.jib, chained: true });
          this.out.features.push(pipe);
          end = pipe.sEnd;
        } else {
          const smash = this.feature('smash', chainS, jump.u, { intensity: 0.5, chained: true, count: chainS + 1.4 * vp < until ? undefined : 3 });
          this.out.features.push(smash);
          end = smash.sEnd;
          // a dirt hip right off the crate line keeps the combo going
          const hipS = end + this.rng.range(0.9, 1.2) * vp;
          const hl = Math.round(PACING.pop * vp);
          if (hipS + hl < until) {
            this.miniKicker(hipS, jump.u, { lipHeight: 1.8, launchVy: 10.5, length: hl, width: 6.5, intensity: BEAT_INTENSITY.pop, noHazard: true, chained: true });
            end = hipS + hl;
          }
        }
      } else if (chainS + PACING.pipe[1] * vp < until) {
        const pipe = this.feature('pipe', chainS, jump.u <= 0 ? -8 : 8, { intensity: BEAT_INTENSITY.jib, chained: true });
        this.out.features.push(pipe);
        end = pipe.sEnd;
      } else {
        end = this.jibLine(chainS, jump.u, until, { maxPieces: PACING.jibMax.chain, chained: true });
      }
      this.hold(Math.max(0, Math.min(this.end, Math.max(target, end + 12)) - this.cursor), 0.06);
      if (end > chainS) this.segment('chain', chainS - 4, end + 4, BEAT_INTENSITY.jib);
    } else if (this.cursor < target) {
      this.hold(target - this.cursor, 0.04);
    }
  }

  /** Shortest rail piece the course builds (the stub), in metres. */
  stubMin() {
    return PACING.rail.stub[0] * this.vp() * PACING.railScale;
  }

  /**
   * One jib: a jib line (plans/course-pacing round 3: 2-3 short segments of mixed shape, a pop
   * gap between them, sometimes a step-down into a box or a small kicker in line) or a single
   * shaped medium rail (C-arc, S, kinked, down, flat-down-flat, down-flat-down, rainbow; a box or
   * a flat bar only up to ~1.2 s). Lengths are grind seconds at the biome's pace speed. Returns
   * the last rail segment, with lineEnd / lineU (where the whole jib ends and on what line), or
   * null when even a stub does not fit (callers skip the piece).
   */
  railPiece(s, u, extra = {}) {
    const room = extra.maxLen || Infinity;
    const { maxLen, noLong, single, ...rest } = extra;
    if (!extra.shape && !single && this.rng.chance(PACING.jib.lineChance)) {
      const line = this.jibChain(s, u, room, noLong ? 2 : 3, rest);
      if (line) return line;
    }
    const r = this.rng;
    const k = this.vp() * PACING.railScale;
    const R = PACING.rail;
    const shapes = this.id === 'alpine'
      ? ['arc', 's', 'dfd', 'fd', 'dogleg', 'rainbow', 'down', 'box']
      : ['arc', 'arc', 'dfd', 'fd', 'rainbow', 'down', 'box'];
    let kind = extra.shape || r.pick(shapes);
    // A shape whose shortest build doesn't fit the room becomes a box, and only then a stub
    if ((R[kind] || R.straight)[0] * k > room) {
      if (R.box[0] * k <= room) kind = 'box';
      else if (R.stub[0] * k <= room) kind = 'stub';
      else return null;
    }
    const lens = R[kind] || R.straight;
    const length = Math.round(Math.min(room, r.range(lens[0], lens[1]) * k));
    const shape = kind === 'box' || kind === 'stub' ? 'straight' : kind;
    const feat = this.feature('rail', s, u, { ...this.segShape(shape, kind === 'box', u), length, sEnd: s + length, railKind: kind, ...rest });
    feat.lineEnd = feat.sEnd;
    feat.lineU = railU(feat, 1);
    this.out.features.push(feat);
    return feat;
  }

  /** Shape fields of one rail / box segment at lateral u (amplitudes scaled for its length). */
  segShape(shape, box, u) {
    const r = this.rng;
    // bends and jogs turn toward the middle of the run when the line is out wide
    const inward = Math.abs(u) > 5 ? -Math.sign(u) : r.sign();
    return {
      shape, box,
      height: box ? r.range(0.7, 0.9) : shape === 'rainbow' ? 0.9 : r.range(1.0, 1.3),
      width: box ? 4.4 : 3.8,
      curve: shape === 'arc' ? inward * r.range(3.0, 4.5) : shape === 's' ? r.sign() * r.range(1.8, 2.6) : 0,
      rise: shape === 'rainbow' ? r.range(1.4, 2.0) : 0,
      kinkU: shape === 'dogleg' ? inward * r.range(1.6, 2.6) : 0,
      drop: shape === 'down' ? r.range(1.0, 1.4) : shape === 'fd' ? r.range(0.8, 1.1) : 0,
      intensity: BEAT_INTENSITY.jib,
    };
  }

  /**
   * Jib line (PACING.jib): 2 or 3 segments, each 0.7-1.2 s of grind (1.8-3.0 s in all), with a pop
   * gap of air between them; each segment starts on the line the one before it exits on, so a
   * clean line chains without steering. The first segment may start raised (down, flat-down-flat,
   * down-flat-down); the links start at rail height (kinked, C, S, rainbow, box, flat bar) so the
   * hop always comes down onto them. Some lines end in a step-down: a bigger hop off the last
   * segment onto a box or into a small kicker on the landing line. Returns the last rail segment
   * (lineEnd / lineU set) or null when the line does not fit the room.
   */
  jibChain(s, u, room, maxSegs, rest) {
    const r = this.rng;
    const J = PACING.jib;
    const vp = this.vp() * PACING.railScale;
    const first = this.id === 'alpine' ? ['down', 'fd', 'dfd', 'dogleg', 'arc', 'box', 'rainbow'] : ['down', 'fd', 'dfd', 'arc', 'box', 'rainbow'];
    const links = this.id === 'alpine' ? ['dogleg', 'box', 'rainbow', 'arc', 's', 'straight'] : ['box', 'rainbow', 'arc', 'straight'];
    // candidate builds, best first: a step-down line keeps to short segments (its box counts as
    // contact), then the same line without the step-down, then one segment fewer
    const three = maxSegs === 3 && r.chance(J.threeChance);
    const tries = [];
    if (r.chance(J.stepChance)) {
      if (three) tries.push([3, true]);
      tries.push([2, true]);
    }
    if (three) tries.push([3, false]);
    tries.push([2, false]);
    // tight room (a chained jib near the biome's end): two 0.85-0.95 s segments, 1.7 s or more
    tries.push([2, false, true]);
    for (const [n, stepWanted, tight] of tries) {
      const band = tight ? [0.85, 0.95] : n === 3 || stepWanted ? J.seg3 : J.seg2;
      const segT = [];
      for (let i = 0; i < n; i++) segT.push(r.range(band[0], band[1]));
      // contact time of the whole line inside PACING.jib.total (a step-down's box or kicker
      // makes up for shorter segments)
      const sum = segT.reduce((x, y) => x + y, 0);
      const lo = stepWanted ? J.total[0] - 0.4 : tight ? J.total[0] - 0.1 : J.total[0];
      const hi = stepWanted ? J.total[1] - J.stepBox[1] : J.total[1];
      const scale = Math.min(Math.max(1, lo / sum), hi / sum);
      for (let i = 0; i < n; i++) segT[i] = Math.max(J.seg3[0], segT[i] * scale);
      const gapT = [];
      for (let i = 0; i < n - 1; i++) gapT.push(tight ? J.popGap[0] : r.range(J.popGap[0], J.popGap[1]));
      const foot = segT.reduce((x, y) => x + y, 0) * vp + gapT.reduce((x, y) => x + y * vp + J.snapLead, 0);
      if (foot > room) continue;
      // step-down tail: onto a box (rider lands on it) or into a small kicker (rides off it)
      const boxTail = (J.stepBoxGap + J.stepBox[1]) * vp + J.snapLead;
      const kickTail = (J.stepKickGap + PACING.pop) * vp;
      let step = null;
      if (stepWanted) {
        const opts = [];
        if (foot + boxTail <= room) opts.push('box');
        if (foot + kickTail <= room) opts.push('kicker');
        if (!opts.length) continue;
        step = r.pick(opts);
      }
      const chainId = this.nextId;
      const segs = [];
      let x = s;
      let lu = u;
      let prevKind = null;
      let exitH = 0;
      for (let i = 0; i < n; i++) {
        // mix the segment types: never the same kind twice in a row, no flat bar after a box
        let shape;
        do shape = r.pick(i === 0 ? first : links);
        while (prevKind && (shape === prevKind || (shape === 'straight' && prevKind === 'box')));
        prevKind = shape;
        const box = shape === 'box';
        if (box) shape = 'straight';
        const length = Math.round(segT[i] * vp);
        const f = this.feature('rail', x, lu, {
          ...this.segShape(shape, box, lu), ...rest, length, sEnd: x + length, railKind: 'seg',
          chainId, chainIdx: i, chainN: n, lineStart: !!rest.lineStart && i === 0,
        });
        // a link starts no more than 0.4 m over the exit before it, so the hop comes down onto it
        if (i > 0) f.height = Math.max(0.7, Math.min(f.height, exitH + 0.4 - (railH(f, 0) - f.height)));
        // keep the bends inside the run
        if (Math.abs(lu + (f.curve || 0) + (f.kinkU || 0)) > 11.5) {
          f.curve = -f.curve;
          f.kinkU = -f.kinkU;
        }
        this.out.features.push(f);
        segs.push(f);
        x = f.sEnd;
        lu = Math.max(-11, Math.min(11, railU(f, 1)));
        exitH = railH(f, 1);
        if (i < n - 1) {
          const gap = Math.round(gapT[i] * vp + J.snapLead);
          f.exitVy = J.hopVy;
          f.hopTo = x + gap;
          x += gap;
        }
      }
      const last = segs[n - 1];
      last.lineEnd = last.sEnd;
      last.lineU = lu;
      if (step === 'box') {
        last.exitVy = J.stepVy;
        last.stepDown = 'box';
        const bs = Math.round(last.sEnd + J.stepBoxGap * vp + J.snapLead);
        last.hopTo = bs;
        const length = Math.round(r.range(J.stepBox[0], J.stepBox[1]) * vp);
        const bx = this.feature('rail', bs, lu, {
          ...this.segShape('straight', true, lu), ...rest, length, sEnd: bs + length, railKind: 'seg',
          chainId, chainIdx: n, chainN: n, stepTarget: true, lineStart: false,
        });
        this.out.features.push(bx);
        bx.lineEnd = bx.sEnd;
        bx.lineU = lu;
        return bx;
      }
      if (step === 'kicker') {
        last.exitVy = J.stepVy;
        last.stepDown = 'kicker';
        const ks = Math.round(last.sEnd + J.stepKickGap * vp);
        const len = Math.round(PACING.pop * vp);
        this.miniKicker(ks, lu, {
          noHazard: true, intensity: BEAT_INTENSITY.pop, lipHeight: 1.4, launchVy: 8.5, length: len, width: 6.0, stepTarget: true, chainId,
          ...(rest.alt ? { alt: rest.alt } : {}), ...(rest.chained ? { chained: true } : {}), ...(rest.dressed ? { dressed: true } : {}),
        });
        last.lineEnd = ks + len;
      }
      return last;
    }
    return null;
  }

  /**
   * Jib line(s) on one line (PACING.jibMax pieces: each a jib line of segments or a single rail),
   * linked by a ride-on gap (PACING.setGap) with small side steps. At most one three-segment line
   * per call. Returns the s where the last piece ends.
   */
  jibLine(s, u, until, opts = {}) {
    const vp = this.vp();
    const r = this.rng;
    let x = s;
    let lineU = u;
    let n = 0;
    let longs = 0;
    const max = opts.maxPieces || 2;
    while (n < max) {
      const room = until - x;
      if (room < this.stubMin()) break;
      const first = n === 0 ? opts.first || {} : {};
      const feat = this.railPiece(x, lineU, {
        maxLen: Math.min(first.maxLen || Infinity, room - 2), line: true, lineStart: true, ...(opts.chained ? { chained: true } : {}),
        ...(opts.alt ? { alt: opts.alt } : {}), ...(opts.flow ? { flow: true } : {}), ...(longs || opts.noLong ? { noLong: true } : {}),
        ...(first.single ? { single: true } : {}),
      });
      if (!feat) break;
      n++;
      if (feat.chainN >= 3) longs++;
      x = feat.lineEnd;
      if (n >= max) break;
      const endU = feat.lineU;
      const gap = r.range(PACING.setGap[0], PACING.setGap[1]) * PACING.gapScale * vp;
      lineU = Math.max(-11, Math.min(11, endU + r.range(-1.5, 1.5)));
      // A side lane keeps to its side of the run (|u| 7.5-11)
      if (opts.side) lineU = opts.side * Math.max(7.5, Math.min(11, Math.abs(lineU) * Math.sign(lineU * opts.side || 1)));
      if (x + gap + this.stubMin() > until) break;
      // a ride-on gap gets a shard line from one piece to the next
      this.flowLink(x + 6, endU, x + gap - 4, lineU);
      x += gap;
    }
    return x;
  }

  feature(type, s, u, extra = {}) {
    const meta = FEATURE_TYPES[type];
    const laneIdx = u < -3 ? 0 : u > 3 ? 2 : 1;
    const base = {
      id: this.id_(), type, label: meta.label, short: meta.short, tag: meta.tag, color: meta.color,
      optimal: meta.optimal, laneIdx, s, u, biomeId: this.id, triggered: false,
    };
    const vp = this.vp();
    if (type === 'rail') {
      const length = extra.length || Math.round(PACING.forkRail * vp * PACING.railScale);
      return { ...base, length, sEnd: s + length, width: 3.6, height: 1.55, kinkU: this.rng.range(-1.3, 1.3), ...extra };
    }
    if (type === 'kicker') {
      const length = Math.round(PACING.forkRamp * vp * PACING.rampScale);
      return { ...base, length, sEnd: s + length, width: 5.8, lipHeight: 3.6, launchVy: 15, hero: false, ...extra };
    }
    if (type === 'rings') {
      // Thermal ramp: rings over the arc 0.45 / 0.8 / 1.15 s past the lip
      const length = Math.round(0.7 * vp * PACING.rampScale);
      const rings = [];
      for (let i = 0; i < 3; i++) {
        rings.push({ id: this.id_(), s: s + length + [0.45, 0.8, 1.15][i] * vp, u: u + (i === 1 ? (laneIdx === 0 ? 1.5 : laneIdx === 2 ? -1.5 : 0) : 0), h: 7.2 + (i === 1 ? 1.4 : 0), radius: 4.3, collected: false });
      }
      return { ...base, length, sEnd: s + length + Math.round(1.3 * vp), width: 5.4, lipHeight: 2.8, launchVy: 15, rings, ...extra };
    }
    if (type === 'smash') {
      const crates = [];
      const n = extra.fork ? 4 : extra.count || this.rng.int(4, 5);
      const gap = this.rng.range(PACING.crateGap[0], PACING.crateGap[1]) * vp;
      for (let i = 0; i < n; i++) {
        crates.push({ id: this.id_(), s: s + 7 + i * gap, u: u + (i % 2 === 0 ? -0.4 : 0.4), smashed: false, isRepairShard: i === n - 1 });
      }
      const length = Math.round(7 + (n - 1) * gap + 6);
      return { ...base, length, sEnd: s + length, width: 5.2, crates, ...extra };
    }
    // pipe (star quarter wall / wallride)
    const pipeLen = Math.round((extra.fork ? PACING.forkPipe : this.rng.range(PACING.pipe[0], PACING.pipe[1])) * vp);
    const stars = [];
    for (let i = 0; i < 3; i++) {
      stars.push({ id: this.id_(), s: s + pipeLen * (0.24 + i * 0.29), u: u + (laneIdx === 0 ? -1.2 : laneIdx === 2 ? 1.2 : 0), h: 3.1 + (i === 1 ? 0.7 : 0), collected: false });
    }
    return { ...base, length: pipeLen, sEnd: s + pipeLen, width: 5.6, wallSide: u < 0 ? -1 : 1, stars, ...extra };
  }

  tripleFork(s, hero) {
    const forkIndex = this.lap * 8 + this.b * 2 + (hero ? 1 : 0);
    // The wild lane cycles through all three archetypes over consecutive laps
    // (every lap has one Fork act; lap 0 also opens on a fork)
    const wildType = ['rings', 'smash', 'pipe'][this.lap % 3];
    const types = ['rail', 'kicker', wildType];
    const order = [0, 1, 2];
    for (let i = 2; i > 0; i--) {
      const j = Math.floor(this.rng.next() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const lanes = [null, null, null];
    let maxEnd = s + PACING.forkRail * this.vp();
    for (let idx = 0; idx < 3; idx++) {
      const laneIdx = order[idx];
      const type = types[idx];
      const u = TRACK.laneX[laneIdx];
      const kLen = Math.round((hero ? PACING.forkHeroRamp : PACING.forkRamp) * this.vp() * PACING.rampScale);
      const extra = type === 'kicker' ? { length: kLen, sEnd: s + kLen, width: hero ? 6.4 : 5.8, lipHeight: hero ? 4.8 : 3.6, launchVy: hero ? 17 : 15, hero } : {};
      const feat = this.feature(type, s, u, { ...extra, laneIdx, fork: true, intensity: 0.8 });
      // the fork rail is a flat-down-flat (a plain 1.6 s bar reads as one long straight; round 3)
      if (type === 'rail') Object.assign(feat, { shape: 'fd', drop: 0.9, height: 1.2, kinkU: 0 });
      lanes[laneIdx] = feat;
      this.out.features.push(feat);
      if (feat.sEnd > maxEnd) maxEnd = feat.sEnd;
    }
    const fork = { id: this.id_(), index: forkIndex, s, sEnd: maxEnd, biomeId: this.id, hero: !!hero, lanes, entered: false };
    this.out.forks.push(fork);
    this.segment('fork', s, maxEnd, 0.6);
    this.anchor('fork', 'fork', s, 0, maxEnd - s);
    return fork;
  }

  miniKicker(s, u, extra = {}) {
    const hero = !!extra.hero;
    const vp = this.vp();
    const mk = {
      id: this.id_(), s, u, width: hero ? 7.0 : 5.4, length: Math.round(PACING.pop * vp * PACING.rampScale), lipHeight: hero ? 2.8 : 1.8,
      launchVy: hero ? 12.5 : 10.5, hero, triggered: false, ...extra,
    };
    delete mk.noHazard;
    this.out.miniKickers.push(mk);
    // shards over the hop, 0.2 / 0.3 / 0.4 s past the lip
    const arc = hero ? [3.2, 4.4, 3.0] : [2.5, 3.0, 2.3];
    for (let i = 0; i < 3; i++) {
      this.out.pickups.push({ id: this.id_(), kind: 'shard', s: s + mk.length + (0.2 + i * 0.1) * vp, u, h: arc[i] * Math.min(1, mk.launchVy / 10.5), collected: false });
    }
    if (!extra.noHazard) {
      let hu = this.rng.range(-11.5, 11.5);
      if (Math.abs(hu - u) < 5.4) hu = u >= 0 ? -8.5 : 8.5;
      this.hazard(s + 6, hu);
    }
  }

  slalom(s, parity, count, spacing = 26, opts = {}) {
    const gateUs = [-4.2 * parity, 4.2 * parity, -3.8 * parity, 3.8 * parity];
    for (let i = 0; i < count; i++) {
      const gs = s + i * spacing;
      const gu = gateUs[i % gateUs.length];
      this.out.slalomGates.push({ id: this.id_(), s: gs, u: gu, width: 7.0, passed: false, color: '#ffd43b' });
      this.out.pickups.push({ id: this.id_(), kind: 'shard', s: gs, u: gu, h: 1.05, collected: false });
    }
    if (!opts.noHazard) this.hazard(s + 13, parity > 0 ? 10.5 : -10.5);
  }

  carveLine(s, dir, uOff = 0, amp = 7.0) {
    for (let i = 0; i < 6; i++) {
      const pu = uOff + Math.sin((i / 5) * Math.PI * 1.4) * amp * dir;
      // The first shard tags the line: a low-intensity 'carve' interaction for the pacing meter
      this.out.pickups.push({ id: this.id_(), kind: 'shard', s: s + i * 8, u: pu, h: 1.0, collected: false, ...(i === 0 ? { line: 'carve' } : {}) });
    }
  }

  skyEvent(kind, s, u, h, extra = {}) {
    // flight: no sky events over the flight biome (its pickups are its own, PLAN 8.4)
    if (this.flight && this.rift && this.rift.flight && s >= this.rift.biomeS0 && s <= this.rift.s1 + 60) return;
    this.out.skyEvents.push({
      id: this.id_(), kind, s, u, h,
      radius: extra.radius || (kind === 'thermal' ? 5.8 : kind === 'target' ? 4.6 : 5.2),
      gapWidth: extra.gapWidth || 9.8, triggered: false, ...(extra.alt ? { alt: extra.alt } : {}),
      ...(extra.rift ? { rift: true } : {}), ...(extra.lift ? { lift: extra.lift } : {}),
    });
  }

  hazard(s, u) {
    const kind = this.id === 'canyon' ? (this.rng.chance(0.6) ? 'hoodoo' : 'crate') : this.id === 'chasm' ? 'icePillar' : this.rng.chance(0.55) ? 'pine' : 'rock';
    this.out.obstacles.push({
      id: this.id_(), kind, s, u, radius: kind === 'pine' ? 1.35 : 1.55, height: kind === 'pine' ? 6.5 : 2.3,
      destructible: kind === 'crate' || kind === 'icePillar', smashed: false, nearMissed: false,
    });
  }

  /** Edge scenery hazards in calm stretches (outside the riding line). */
  scenery(s0, s1, n) {
    for (let i = 0; i < n; i++) {
      const s = s0 + ((i + 0.5) / n) * (s1 - s0);
      this.hazard(s, (i % 2 === 0 ? 1 : -1) * this.rng.range(12.2, 14.2));
      const o = this.out.obstacles[this.out.obstacles.length - 1];
      if (o.kind === 'crate') o.kind = 'hoodoo';
      if (o.kind === 'icePillar') o.kind = 'rock';
      o.destructible = false;
    }
  }
}
