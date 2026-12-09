// Move variants (/mnt/project-files/move-variants/PLAN.md, slice 1): each move keeps today's look as its main branch and
// gains a few named sub-branches, small sets of changes laid over it. At the moment a move starts the picker keeps the
// sub-branches whose `when` fits, drops the one shown last for that move, and picks among the rest (the main branch
// included, at its own weight) with a seeded hash: no Math.random, no clock, no frame count. Renderer only: the sim,
// the score, contact and the landing grade never read it.
//
// Pure data and pure functions (no three.js), so the picker and the library run in Node tests.
//
// A sub-branch (all parts optional; numbers are deltas over the main branch in the animator's channels, regular
// stance, L the front hand):
//   pose.hold / pose.tweak  channel deltas while held / at the tweak (landings: at the bottom)
//   tweakScale              share of the main branch's own tweak kept (0: the sub-branch brings its own board turn)
//   arms                    { free: { hold, tweak, w } } for grabs (only the free hand), { L, R, w } for spins and landings
//   pulse                   { amp }: the free arm swings out (-X) and in once per turn of the trick
//   time                    reachT, tweakAt, tweakIn (grabs); hold (s added at the bottom), rise (s of the let-go),
//                           riseAt (s the rise waits) for landings
//   relax                   per-channel settle times (`free` = the free arm's three arc channels)
//   drift                   { board, period }: the held grab's rock, amplitude and period scale
//   head                    { dY, dP } after the look layer, each capped at HEAD_CAP rad
//   mirror                  'spin' | 'land': which sign flips the sideways channels
//   release                 { pose, L, w, time }: (tail.quick) a shape held for `time` s after the sim lets go
//   when, weight, src       conditions, share, evidence

/** rad: the most a sub-branch's head offset may add (plan H14) */
export const HEAD_CAP = 0.25;
/** s: a grab sub-branch comes in over this (plan H3: vIn) */
export const V_IN = 0.25;
/** s: a grab sub-branch is all out this long before the main branch's wind-out (GRAB_OUT) begins, over this (rule 3) */
export const V_OUT = [0.0, 0.3];
/** s: spin.open turns into spin.tight over this when the spin grows to 720 (plan 2.2 step 4) */
export const V_SWAP = 0.25;
/**
 * The contact guard (rule 1): while the sim holds a grab and the reach is in (over ON), a sub-branch whose shape leaves
 * the grab hand more than OFF m from the grip is scaled back toward the main branch (whose grabs are fitted to reach) by
 * GAIN per metre off, for the rest of that grab
 */
export const CONTACT = { ON: 0.97, OFF: 0.02, GAIN: 30 };
/** channels whose sign flips with `mirror` */
export const SIDEWAYS = new Set(['twist', 'roll', 'side', 'yaw', 'bYaw', 'bRoll', 'headY']);

// Board yaw caps (plan 3.4, risk 1). They were 0.3 each: the legs then stood only about a tenth of Shredders' board
// twist. (feet fix, /mnt/project-files/move-variants/FEET-FIX.md) each knee now turns on its own to keep its thigh under
// 45 deg, the knees turn with the board and a binding swung out of the leg's reach brings the board back to the foot, so
// the caps are the data's own: indy.twist Shredders' settled indytweak2 (51.6 deg), tail.cross the plan's 0.60. Both
// pass J8, J9 and J14 forced through the grab scenarios (tests/poseVariants.test.mjs T7) with the hand on the grip (T8).
// The calm-air grab sub-branches (poke, twist, stretch, bone, cross) also need no spin: inside a spin the fitted
// spin grab (GRAB_BODY holdSpin / tweakSpin) leaves no room, their board and body take the hand 9 to 15 cm off the grip
// at any useful size (contact fit, T8), so a slow spin's grab shows the tuck (the sketches' "inside spins") or the main.
/** s: a tweakAt this late means no tweak in any air */
export const NO_TWEAK = 99;
export const YAW_CAP = { 'indy.twist': 0.9, 'tail.cross': 0.6 };

export const VARIANTS = {
  'grab.indy': {
    main: 'indy.main', mainWeight: 1,
    subs: [
      { id: 'indy.poke', weight: 1,
        when: { rate: [0, 400], flip: false, spin: false },
        pose: { hold: { bend: -0.12, lean: -0.12 }, tweak: { bPitch: -0.38, bYaw: -0.30 } },
        tweakScale: 0,
        arms: { free: { tweak: [-0.25, 0.62, -0.40], w: 0.9 } },
        time: { tweakAt: 0.25, tweakIn: 0.22 },
        relax: { free: 0.18 },
        head: { dP: -0.1 },
        src: 'indytweak1 [data]; 1:29.8 [video]' },
      { id: 'indy.twist', weight: 1,
        when: { rate: [0, 400], flip: false, spin: false },
        pose: { hold: { twist: -0.20 }, tweak: { bYaw: YAW_CAP['indy.twist'], bRoll: 0.05 } }, // plan bYaw 0.55 (a guess at what the fit would leave); now their own
        tweakScale: 0,
        arms: { free: { tweak: [0.30, 0.22, -0.38], w: 0.9 } },
        time: { tweakAt: 0.40, tweakIn: 0.60 },
        src: 'indytweak2 [data]' },
      { id: 'indy.tuck', weight: 2,
        when: { any: [{ rate: [400, 99999] }, { flip: true }, { spin: true }] },
        // plan: bY 0.07, bend 0.10, lean 0.08: the board that close on the fitted indy twists the thighs past 60 deg (J9,
        // 73 to 78): 0.55 of them
        pose: { hold: { bY: 0.04, bend: 0.055, lean: 0.045 } },
        time: { tweakAt: NO_TWEAK }, // (plan: tweakScale 0) no tweak at all: the fitted tweak's body without its board twists the legs (J9)
        arms: { free: { hold: [0.08, 0.05, -0.22], w: 0.8 } }, pulse: { amp: 0.25 },
        drift: { board: 0.5, period: 1 },
        head: { dP: 0.2 },
        src: '1:35.6 [video]; indy-Center90/180 [data]' },
      { id: 'indy.stretch', weight: 1,
        when: { air: [1.5, 99], rate: [0, 300], flip: false, spin: false },
        // plan: bY -0.11, bend -0.22, lean -0.15, side 0.10. Our arm cannot keep the hand on the toe edge with the legs
        // that long (11 to 13 cm off the grip): scaled to 0.35 of them by the contact fit (T8); the look is the arm
        pose: { hold: { bY: -0.04, bend: -0.08, lean: -0.05, side: 0.035 }, tweak: { bPitch: -0.15 } },
        tweakScale: 0.5,
        arms: { free: { hold: [-0.45, 0.45, -0.30], tweak: [-0.30, 0.70, -0.15], w: 0.9 } },
        time: { tweakAt: 0.50, tweakIn: 0.35 },
        src: '4:56.3 [video]; numbers [ours]' },
    ],
  },
  'grab.tail': {
    main: 'tail.main', mainWeight: 1,
    subs: [
      { id: 'tail.bone', weight: 1,
        when: { air: [1.2, 99], rate: [0, 300], flip: false, spin: false },
        pose: { tweak: { bPitch: -0.12, bYaw: -0.30 } },
        arms: { free: { hold: [-0.28, 0.55, -0.45], tweak: [-0.28, 0.55, -0.45], w: 0.9 } },
        time: { tweakAt: 0.35, tweakIn: 0.85 },
        src: 'tailgrab tweak end 1 [data]; 6:47.4 [video]' },
      { id: 'tail.cross', weight: 1,
        when: { rate: [0, 400], flip: false, spin: false },
        // plan: hold twist -0.45; tweak bYaw +0.60, bRoll -0.20, tweakScale 0; free hand (0.42, 0.28, -0.25). Our legs and
        // arms (J9: thighs to 130 deg, the free upper arm to 104) allow: the main tweak kept (its board swing is fitted
        // to the legs), the board then turned back the other way by the cap, no roll, the hips 0.2, the hand lower and
        // further forward. Reads as the board square under the body against the main branch's swing
        pose: { hold: { twist: -0.20 }, tweak: { bYaw: YAW_CAP['tail.cross'] } },
        arms: { free: { tweak: [0.45, 0.20, -0.40], w: 0.9 } },
        src: 'tailgrab tweak end 0 [data]' },
      { id: 'tail.quick', weight: 1,
        when: { any: [{ air: [0, 0.9] }, { airLeft: [0, 0.6] }] },
        time: { reachT: 0.18, tweakAt: NO_TWEAK }, // (plan: tweakScale 0) no tweak at all, as indy.tuck
        release: { pose: { bY: -0.10, bend: -0.18, lean: -0.15 }, L: [0.25, 0.36, -0.48], w: 0.9, time: 0.3 },
        src: '2:32.1 [video]; timing [ours]' },
      { id: 'tail.tuck', weight: 2,
        when: { any: [{ rate: [400, 99999] }, { flip: true }, { spin: true }] },
        // plan: bPitch -0.15, bY 0.05, bend 0.08. On our fitted tail grab in a spin a steeper board twists the thighs to
        // 120 deg (J9; the main branch 68) and lifts the feet off: the board comes closer a little flatter instead
        // (thighs 72, feet on the bindings)
        pose: { hold: { bPitch: 0.10, bY: 0.05, bend: 0.08 } },
        arms: { free: { hold: [0.10, 0.08, -0.22], w: 0.8 } }, pulse: { amp: 0.25 },
        head: { dP: 0.2 },
        time: { tweakAt: NO_TWEAK },
        src: '4:16.1 [video]; tailgrabUpsideDown, tailgrabBack [data]' },
    ],
  },
  spin: {
    main: 'spin.wrap', mainWeight: 1,
    subs: [
      { id: 'spin.open', weight: 1,
        when: { turn: [0, 360], rate: [0, 450] },
        pose: { hold: { bY: -0.08, bend: -0.12, lean: -0.08 } },
        arms: { L: [-0.15, 0.32, -0.52], R: [0.30, 0.30, 0.50], w: 0.8 },
        src: '4:15.0 [video]; PostJump-Left/Right [data]' },
      { id: 'spin.tight', weight: 1,
        when: { any: [{ turn: [720, 99999] }, { rate: [550, 99999] }] },
        pose: { hold: { bY: 0.06, bend: 0.10 } },
        arms: { L: [0.20, 0.12, -0.20], R: [0.22, 0.10, 0.20], w: 0.9 },
        head: { dP: 0.2 },
        src: '1:34.6 [video]; FlipInput [data]' },
    ],
  },
  'land.clean': {
    main: 'land.rise', mainWeight: 1,
    subs: [
      { id: 'land.light', weight: 1,
        when: { air: [0.35, 0.8], drop: [-9, 1] },
        depth: 0.5,
        arms: { L: [0.30, 0.20, -0.42], R: [0.30, 0.18, 0.40], w: 0.8 },
        time: { hold: -0.04, rise: 0.30, riseAt: 0.2 },
        src: '2:33.6 [video]; PrepareLand arms [data]' },
      { id: 'land.reach', weight: 1,
        when: { any: [{ after: 'spin' }, { steer: [0.3, 9] }] },
        pose: { tweak: { twist: 0.25, roll: 0.06, bend: 0.05 } },
        arms: { L: [0.38, 0.16, -0.50], R: [-0.10, -0.32, 0.45], w: 0.8 },
        time: { hold: 0.10, rise: 0.70 },
        mirror: 'land',
        src: '1:31.8 [video]; LandNormalrotationy1_0..2 [data]' },
      { id: 'land.deep', weight: 3,
        when: { any: [{ drop: [3, 999] }, { air: [1.8, 99] }, { impact: [7, 999] }] },
        deep: true,
        pose: { tweak: { hipY: -0.04, bend: 0.12 } },
        arms: { L: [0.30, -0.05, -0.40], R: [-0.15, -0.42, 0.40], w: 0.8 },
        time: { hold: 0.25, rise: 0.90 },
        src: '6:48.7 [video]; _LandStraightDeep, LandNormalcrouch0_0/0_1 [data]' },
    ],
  },
  // (slice 2) the lawn dart (POSES.DART is its main branch): picked when the sim's stretch starts. kind: the trick
  // turning ('flip' | 'cork' | 'rodeo'); air: the air's length (s); turn: the trick's target (deg); rate: deg/s
  dart: {
    main: 'dart.main', mainWeight: 2,
    subs: [
      { id: 'dart.star', weight: 1,
        when: { air: [1.4, 99], rate: [0, 300] },
        pose: { hold: { lean: -0.08 } },
        arms: { L: [0, 0.42, -0.62], R: [0, 0.42, 0.62], w: 0.9 },
        src: '8:15 [video]: the arms spread wide' },
      { id: 'dart.pencil', weight: 2,
        when: { any: [{ air: [0, 1.4] }, { turn: [720, 9999] }] },
        pose: { hold: { lean: 0.12, squash: -0.03 } },
        arms: { L: [0.06, -0.08, -0.36], R: [0.03, -0.05, 0.36], w: 1 },
        src: 'ANSWERS.md 1.4: the arms by the sides on a short air or a double' },
      { id: 'dart.arch', weight: 2,
        when: { kind: ['cork', 'rodeo'] },
        pose: { hold: { lean: -0.20, bend: -0.08 } },
        arms: { L: [-0.22, 0.30, -0.52], R: [-0.22, 0.30, 0.52], w: 1 },
        head: { dP: -0.25 },
        src: '4:31 [video]: the rodeo 540, the back arched' },
      { id: 'dart.reach', weight: 1,
        when: { air: [1.4, 99], kind: ['flip'] },
        arms: { L: [0.30, 0.45, -0.35], R: [0, -0.12, 0.42], w: 1 },
        src: 'ANSWERS.md 1.4: one hand up, one down' },
    ],
  },
};

/** Every sub-branch id in the library, and the main branches' ids. */
export const ALL_IDS = Object.values(VARIANTS).flatMap((m) => m.subs.map((v) => v.id));
export const MAIN_IDS = Object.values(VARIANTS).map((m) => m.main);
/** The move a sub-branch (or main branch) id belongs to. */
export function moveOf(id) { for (const [k, m] of Object.entries(VARIANTS)) if (m.main === id || m.subs.some((v) => v.id === id)) return k; return null; }

const inRange = (v, r) => Number.isFinite(v) && v >= r[0] && v < r[1];
/**
 * Is `when` true for the facts in ctx? A missing key is no constraint; `any` is a list of alternatives (true if one
 * fits); everything else is an AND. A fact the context does not carry fails the key that asks for it.
 */
export function fits(when, ctx) {
  if (!when) return true;
  for (const k in when) {
    const w = when[k];
    if (k === 'any') { if (!w.some((a) => fits(a, ctx))) return false; continue; }
    const v = ctx[k];
    if (Array.isArray(w) && typeof w[0] === 'number') {
      if (!inRange(k === 'steer' || k === 'rate' ? Math.abs(v) : v, w)) return false;
    } else if (Array.isArray(w)) { if (!w.includes(v)) return false; }
    else if (typeof w === 'boolean') { if (!!v !== w) return false; }
    else if (v !== w) return false;
  }
  return true;
}

const mix32 = (h) => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
const strHash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
/** [0, 1) from the seed, the move's key and the pick's count (plan 2.3) */
export const rand01 = (seed, key, n) => mix32((mix32((seed ^ strHash(key)) >>> 0) + Math.imul(n, 0x9e3779b9)) >>> 0) / 4294967296;

/**
 * The picker (plan 2.2, 2.3). seed: one integer; force: a sub-branch id shown whenever its move comes up ('main': every
 * main branch), ignoring the conditions and the no-repeat rule; log: called with (move, fit ids, picked id).
 * `n` (the count per move) starts at 0 and is never reset by a respawn.
 */
export function createVariantPicker({ seed = 1, force = null, lib = VARIANTS, log = null } = {}) {
  const count = {}, last = {};
  let total = 0;
  return {
    /** move: 'grab.indy'; ctx: the facts named in `when`. Returns a sub-branch spec, or null for the main branch. */
    pick(move, ctx) {
      const M = lib[move]; if (!M) return null;
      total++;
      if (force) {
        if (force === 'main') { last[move] = M.main; if (log) log(move, [M.main], M.main); return null; }
        const f = M.subs.find((v) => v.id === force);
        if (f) { last[move] = f.id; if (log) log(move, [f.id], f.id); return f; }
      }
      const fit = M.subs.filter((v) => fits(v.when, ctx || {}));
      const pool = [{ id: M.main, weight: M.mainWeight ?? 1, main: true }, ...fit];
      const open = pool.length > 1 ? pool.filter((v) => v.id !== last[move]) : pool;
      const n = count[move] = (count[move] ?? -1) + 1;
      let r = rand01(seed, move, n) * open.reduce((a, v) => a + (v.weight ?? 1), 0), got = open[open.length - 1];
      for (const v of open) { r -= v.weight ?? 1; if (r < 0) { got = v; break; } }
      last[move] = got.id;
      if (log) log(move, pool.map((v) => v.id), got.id);
      return got.main ? null : got;
    },
    /** the spec of a sub-branch id (the spin's grow to tight) */
    spec(move, id) { const M = lib[move]; return M ? M.subs.find((v) => v.id === id) || null : null; },
    /** mark a sub-branch as shown without a roll (a condition change, not a pick) */
    note(move, id) { last[move] = id; },
    last, // for the debug readout
    get n() { return total; },
  };
}

/** The picker the game's switches ask for (POSEANIM.VARIANTS and the URL), or null when off. */
export function variantsFromParams(params, POSEANIM, log = null) {
  const v = params.get('variants');
  if (v === '0') POSEANIM.VARIANTS = false; else if (v === '1') POSEANIM.VARIANTS = true;
  const s = parseInt(params.get('vseed'), 10);
  if (Number.isFinite(s)) POSEANIM.VARIANT_SEED = s;
  if (!POSEANIM.VARIANTS) return null;
  return createVariantPicker({ seed: POSEANIM.VARIANT_SEED ?? 1, force: params.get('variant') || null, log });
}
