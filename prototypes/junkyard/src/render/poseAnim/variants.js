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
//   tweakBody               (slice 3) share of the main tweak's body and board place kept (0: the end is laid over the hold)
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

import { JIB_VARIANTS } from './variantsJib.js';
import { DART_SHAPES, GRAB_BODY, GRAB_END } from './poses.js';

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
export const CONTACT = { ON: 0.97, OFF: 0.02, GAIN: 30,
  // (slice 3) m: how far the MAIN branch's own grab hand already is from its grip (an older fault of the fit:
  // shredGrabFit.js reports stalefish 7 to 17 cm short). The guard starts from there, so a sub-branch is scaled back only
  // for what it adds. Remove an entry when that grab's main branch reaches its grip
  SLACK: { stalefish: 0.17 } };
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

// (slice 3) Board deltas of the remaining grabs' tweak ends, two sets each:
//   full  Shredders' own change of the board from its hold to the tweak end, converted (PLAN 3.4: bPitch = -x,
//         bYaw = -y, bRoll = +z, degrees to radians). For the rig after the feet fix (about 1.0 rad of board twist)
//   cap   the fallback for today's rig: the yaw held to 0.3 rad, and where the jank rows (J3, J9, J14) or the grip
//         still fail, the whole delta scaled down or dropped ({}: that end then differs by its arm and timing only)
// RIG_YAW picks the set; USE_CAP names the ends that keep `cap` (SLICE3-SPEC.md 9): on the rig after the feet fix
// (e98c5c97) 13 of the 16 `full` rows pass T7 / T8 of tests/slice3Variants.test.mjs; mute.crank (J3), stale.up
// (late-air grip) and nose.tw1 do not, and keep their `cap`.
export const RIG_YAW = 'full';
export const USE_CAP = new Set(['mute.crank', 'stale.up', 'nose.tw1']);
export const BOARD3 = {
  'method.back': { full: { bPitch: -0.267, bYaw: -0.163, bRoll: 0.071 }, cap: { bPitch: -0.267, bYaw: -0.163, bRoll: 0.071 } },
  'method.flat': { full: { bPitch: 0.016, bYaw: -0.226, bRoll: -0.051 }, cap: { bPitch: 0.016, bYaw: -0.226, bRoll: -0.051 } },
  'mute.across': { full: { bPitch: -0.079, bYaw: -0.661, bRoll: -0.02 }, cap: { bPitch: -0.079, bYaw: -0.3, bRoll: -0.02 } },
  'mute.crank': { full: { bPitch: 0.198, bYaw: 0.107, bRoll: 0.193 }, cap: {} }, // (over the main tweak, which is this end fitted: 0.141, 0.789, 0.387 from the hold)
  'melon.poke': { full: { bPitch: 0.403, bYaw: 0.298, bRoll: 0.178 }, cap: { bPitch: 0.403, bYaw: 0.298, bRoll: 0.178 } },
  'melon.open': { full: { bPitch: -0.112, bYaw: -0.319, bRoll: -0.089 }, cap: { bPitch: -0.112, bYaw: -0.3, bRoll: -0.089 } },
  'stale.up': { full: { bPitch: 0.158, bYaw: 0.557, bRoll: 0.013 }, cap: { bPitch: 0.158, bYaw: 0.3, bRoll: 0.013 } },
  'stale.down': { full: { bPitch: -0.189, bYaw: 0.679, bRoll: -0.051 }, cap: {} },
  'nose.tw1': { full: { bPitch: -0.032, bYaw: 0.662, bRoll: 0.265 }, cap: { bPitch: -0.032, bYaw: 0.15, bRoll: 0.265 } }, // (cap yaw 0.15, SLICE3-SPEC 9.3: at 0.3 the hand left its grip on the feet-fix rig)
  'nose.tw2': { full: { bPitch: -0.051, bYaw: -0.642, bRoll: 0.029 }, cap: { bPitch: -0.051, bYaw: -0.3, bRoll: 0.029 } },
  'japan.in': { full: { bPitch: 0.119, bYaw: -0.44, bRoll: -0.661 }, cap: { bPitch: 0.081, bYaw: -0.299, bRoll: -0.449 } },
  'japan.out': { full: { bPitch: 0.122, bYaw: -0.511, bRoll: -0.746 }, cap: { bPitch: 0.072, bYaw: -0.3, bRoll: -0.44 } },
  'crail.tw1': { full: { bPitch: 0.11, bYaw: 0.811, bRoll: -0.05 }, cap: { bPitch: 0.055, bYaw: 0.15, bRoll: -0.025 } },
  'crail.tw2': { full: { bPitch: 0.075, bYaw: -0.459, bRoll: 0.042 }, cap: { bPitch: 0.075, bYaw: -0.3, bRoll: 0.042 } },
  'seatbelt.tw1': { full: { bPitch: -0.287, bYaw: 0.496, bRoll: -0.224 }, cap: {} },
  'seatbelt.tw2': { full: { bPitch: -0.153, bYaw: -1.027, bRoll: 0.154 }, cap: {} },
};
const B3 = (id) => BOARD3[id][USE_CAP.has(id) ? 'cap' : RIG_YAW];
/** (slice 3) the conditions every grab shares: a tweak end in a calm air, the tuck inside a spin or a flip */
const CALM = { rate: [0, 400], flip: false, spin: false };
const TURNING = { any: [{ rate: [400, 99999] }, { flip: true }, { spin: true }] };
/** (slice 3) a tweak end: the board delta at the tweak over the hold's board (tweakScale 0), the free hand thrown to Shredders' target */
const end3 = (id, free, src, more = {}) => ({ id, weight: 1, when: CALM, pose: { tweak: B3(id) }, tweakScale: 0, arms: { free: { tweak: free, w: 0.9 } }, src, ...more });
/** (grabsrc) a tweak end of the Crail, Seatbelt or Japan, fitted on the grab's hold (poses.js GRAB_END, fit_grabs.mjs): the
 * fitted end's change from the hold, body and board (BOARD3 keeps Shredders' own board change it is fitted from), laid over
 * the hold (tweakBody 0, as the nose's ends) */
const endFit = (id) => {
  const H = GRAB_BODY[id.split('.')[0]].hold, E = GRAB_END[id], d = {};
  for (const k in E) { const v = E[k] - (H[k] ?? 0); if (typeof E[k] === 'number' && Math.abs(v) >= 0.0005) d[k] = +v.toFixed(3); }
  return d;
};
const end3f = (id, free, src, more = {}) => end3(id, free, `${src}; fitted on the hold (fit_grabs.mjs)`, { pose: { tweak: endFit(id) }, tweakBody: 0, ...more });
/** (slice 3) the tuck: no tweak, the free arm in with a swing out once a turn, head down; `hold` the plan's bY 0.05, bend 0.08 where the grab's fit has room */
const tuck3 = (id, free, src, hold = true) => ({ id, weight: 2, when: TURNING, ...(hold ? { pose: { hold: { bY: 0.05, bend: 0.08 } } } : {}), time: { tweakAt: NO_TWEAK },
  arms: { free: { hold: free, w: 0.8 } }, pulse: { amp: 0.25 }, head: { dP: 0.2 }, src });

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
  // (slice 3) the remaining grabs with Shredders data: two tweak ends (calm airs) and the tuck (spins, flips) each.
  // Free-hand targets are Shredders' own, retargeted as shredAir.js conv(); board deltas are BOARD3 above
  'grab.method': { main: 'method.main', mainWeight: 1, subs: [
    end3('method.back', [0.402, 0.445, -0.112], 'methodTweak1 [data], from methodIdle key 0'),
    end3('method.flat', [0.425, 0.35, -0.191], 'methodTweak2 [data], from methodIdle key 0'),
    tuck3('method.tuck', [0.246, 0.046, 0.21], 'methodInput-Left [data] (methodUpsideDown puts the hand straight overhead: the elbow turns over)'),
  ] },
  'grab.mute': { main: 'mute.main', mainWeight: 1, subs: [
    end3('mute.across', [0.459, 0.27, 0.504], 'mutetweak1 key 0 [data]'),
    // the main branch's own tweak is this end (fitted): kept whole (tweakScale 1), the free hand up from the start, snappy
    end3('mute.crank', [-0.109, 0.481, 0.532], 'mutetweak1 key 1.0 [data]', { tweakScale: 1, time: { tweakAt: 0.25, tweakIn: 0.22 } }),
    tuck3('mute.tuck', [0.39, -0.058, 0.26], 'muteUpsideDown [data]', false), // (no hold delta: the main mute in a spin is 4.4 cm off its grip, an older fault)
  ] },
  'grab.melon': { main: 'melon.main', mainWeight: 1, subs: [
    // a tweaked melon turns into a method (CONTROLS.TWEAK_POSE_INTO, the main branch, kept): the end is laid on the
    // HOLD and stays under that turn; the free hand keeps its target through it
    { id: 'melon.poke', weight: 1, when: CALM, pose: { hold: B3('melon.poke') }, arms: { free: { hold: [0.001, 0.232, 0.648], tweak: [0.001, 0.232, 0.648], w: 0.9 } }, src: 'melontweak1 key 0 [data]' },
    { id: 'melon.open', weight: 1, when: CALM, pose: { hold: B3('melon.open') }, arms: { free: { hold: [0.619, 0.168, 0.21], tweak: [0.619, 0.168, 0.21], w: 0.9 } }, src: 'melontweak1 key 1.0 [data]' },
    tuck3('melon.tuck', [0.094, -0.16, 0.446], 'melonUpsideDown [data]'),
  ] },
  'grab.stalefish': { main: 'stale.main', mainWeight: 1, subs: [
    end3('stale.up', [0.29, 0.121, -0.56], 'stalefishtweak1 key 0 [data]: their pitch -9.0 is nose UP'),
    end3('stale.down', [0.395, 0.151, -0.481], 'stalefishtweak1 key 1.0 [data]: their pitch +10.8 is nose DOWN'),
    tuck3('stale.tuck', [-0.262, 0.075, -0.2], 'stalefishUpsideDown [data]', false),
  ] },
  'grab.nose': { main: 'nose.main', mainWeight: 1, subs: [
    // tweakBody 0: the main nose tweak flattens the board (pitch 0.72 to 0.29); Shredders' ends keep the nose up and
    // turn it, so they are laid over the fitted hold
    end3('nose.tw1', [-0.255, 0.453, 0.63], 'nosegrabtweak1 [data]', { tweakBody: 0 }),
    end3('nose.tw2', [0.298, 0.484, 0.444], 'nosegrabtweak2 [data]', { tweakBody: 0 }),
    tuck3('nose.tuck', [0.104, -0.061, 0.223], 'nosegrabUpsideDown [data]'),
  ] },
  // (move list check, 9 Dec: the hold thumb's swipe up and toward the toes now latches a JAPAN. Its main branch fails the jank
  // rows (SLICE3-SPEC 9: J9 arm 173 to 180, J3 179 in a spin) and its sub-branches pass, so the main is never picked: a calm air
  // shows japan.in or japan.out, a turning one japan.tuck)
  'grab.japan': { main: 'japan.main', mainWeight: 0, subs: [
    end3f('japan.in', [-0.07, 0.58, 0.619], 'japantweak1 key 0 [data]'),
    end3f('japan.out', [0.178, 0.6, 0.552], 'japantweak1 key 1.0 [data]'),
    tuck3('japan.tuck', [0.13, 0.045, 0.228], 'japanUpsideDown [data]'),
  ] },
  'grab.crail': { main: 'crail.main', mainWeight: 1, subs: [
    end3f('crail.tw1', [-0.361, 0.307, -0.407], 'crailtweak1 [data]'),
    end3f('crail.tw2', [-0.102, 0.096, -0.444], 'crailtweak2 [data]'),
    tuck3('crail.tuck', [-0.12, 0.04, -0.277], 'crailUpsideDown [data]'),
  ] },
  'grab.seatbelt': { main: 'seatbelt.main', mainWeight: 1, subs: [
    end3f('seatbelt.tw1', [-0.263, 0.324, 0.405], 'seatbelttweak1 key 0 [data]'),
    // (their target 0.456, 0.426, 0.226 is up and across the chest: our upper arm turns over there, J9 arm 97 to 132; moved 0.17 m out along the board: 54)
    end3f('seatbelt.tw2', [0.456, 0.426, 0.4], 'seatbelttweak1 key 1.0 [data]; the hand 0.17 m further out [ours]'),
    tuck3('seatbelt.tuck', [0.006, -0.057, 0.297], 'seatbeltUpsideDown [data]', false),
  ] },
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
  // (Shredders' own now) each sub-branch's body and arms are one of their stall poses (poses.js DART_SHAPES, from
  // shredGrabTwoData.js); when each is picked stays ours
  dart: {
    main: 'dart.main', mainWeight: 2,
    subs: [
      { id: 'dart.star', weight: 1,
        when: { air: [1.4, 99], rate: [0, 300] },
        pose: { hold: DART_SHAPES.star.hold },
        arms: { L: DART_SHAPES.star.L, R: DART_SHAPES.star.R, w: 1 },
        src: 'StallSpin [data]: the arms up and wide; 8:15 [video]' },
      { id: 'dart.pencil', weight: 2,
        when: { any: [{ air: [0, 1.4] }, { turn: [720, 9999] }] },
        pose: { hold: DART_SHAPES.pencil.hold },
        arms: { L: DART_SHAPES.pencil.L, R: DART_SHAPES.pencil.R, w: 1 },
        src: 'StallTamdog-Center0 [data]: the body straight, no arch' },
      { id: 'dart.arch', weight: 2,
        when: { kind: ['cork', 'rodeo'] },
        pose: { hold: DART_SHAPES.arch.hold },
        arms: { L: DART_SHAPES.arch.L, R: DART_SHAPES.arch.R, w: 1 },
        src: 'StallTamdog-LeanRight0 [data]: the stall rolled onto a side; 4:31 [video]: the rodeo 540' },
      { id: 'dart.reach', weight: 1,
        when: { air: [1.4, 99], kind: ['flip'] },
        pose: { hold: DART_SHAPES.reach.hold },
        arms: { L: DART_SHAPES.reach.L, R: DART_SHAPES.reach.R, w: 1 },
        src: 'StallTamdog-TiltForward0 [data]: one hand up and back, one forward' },
    ],
  },
};

/** (slice 5) what the picker reads by default: the air moves above and the rail and ground moves (variantsJib.js) */
export const LIB = { ...VARIANTS, ...JIB_VARIANTS };

/** Every sub-branch id in the library, and the main branches' ids. */
export const ALL_IDS = Object.values(VARIANTS).flatMap((m) => m.subs.map((v) => v.id));
export const MAIN_IDS = Object.values(VARIANTS).map((m) => m.main);
// (slice 4, variants4.js) the air body and the landings: twelve new moves, and the spin's counter. Added after ALL_IDS and
// MAIN_IDS on purpose: those stay the ids of slices 1 to 3 (their tests count them); slice 4's are ALL_IDS4
import { VARIANTS4, SPIN4, ALL_IDS4 } from './variants4.js';
Object.assign(VARIANTS, VARIANTS4);
VARIANTS.spin.subs.push(...SPIN4);
// with slice 5 in the tree the picker reads LIB, a copy of VARIANTS made above this line: give it the new moves too
if (typeof LIB !== 'undefined') Object.assign(LIB, VARIANTS4);
export { ALL_IDS4 };
// (animation port B0, /mnt/project-files/animation-port/PLAN_REV.md 6.1) the Shredders port's moves (ext/registry.js): every
// key and id starts with `x.`, each move is stamped `ext: true`. Added to LIB only: VARIANTS, ALL_IDS, MAIN_IDS, ALL_IDS4 and
// moveOf stay the ids of slices 1 to 4
import { EXT_MOVES } from './ext/registry.js';
for (const k in EXT_MOVES) {
  const M = EXT_MOVES[k];
  if (k in LIB) throw new Error(`variants: EXT move ${k} collides with an existing move`);
  for (const id of [M.main, ...M.subs.map((v) => v.id)]) if (Object.values(LIB).some((m) => m.main === id || m.subs.some((v) => v.id === id))) throw new Error(`variants: EXT id ${id} collides with an existing id`);
}
Object.assign(LIB, EXT_MOVES);
/** (B0) every EXT sub-branch id, and the EXT moves' main ids */
export const EXT_IDS = Object.values(EXT_MOVES).flatMap((m) => m.subs.map((v) => v.id));
export const EXT_MAIN_IDS = Object.values(EXT_MOVES).map((m) => m.main);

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
 * (animation port B0, PLAN_REV.md 6.1) for EXT moves only (`ext: true`, ext/registry.js): no-repeat drops only the last
 * sub-branch and only while another sub-branch also fits (`repeat: 'sub'`, their default; main is never dropped); a forced
 * id the move does not own gives its main branch; `extForce: 'main'` gives every EXT move its main branch (every other move
 * picks as without it); their picks are logged only with `logExt`, and roll on the key 'x:' + move. Every other move picks
 * exactly as before.
 */
export function createVariantPicker({ seed = 1, force = null, lib = LIB, log = null, extForce = null, logExt = false } = {}) {
  const count = {}, last = {};
  let total = 0;
  return {
    /** move: 'grab.indy'; ctx: the facts named in `when`. Returns a sub-branch spec, or null for the main branch. */
    pick(move, ctx) {
      const M = lib[move]; if (!M) return null;
      total++;
      const ext = !!M.ext, lg = ext ? (logExt ? log : null) : log;
      if (ext && extForce === 'main') { last[move] = M.main; if (lg) lg(move, [M.main], M.main); return null; }
      if (force) {
        if (force === 'main') { last[move] = M.main; if (lg) lg(move, [M.main], M.main); return null; }
        const f = M.subs.find((v) => v.id === force);
        if (f) { last[move] = f.id; if (lg) lg(move, [f.id], f.id); return f; }
        if (ext) { last[move] = M.main; if (lg) lg(move, [M.main], M.main); return null; }
      }
      const fit = M.subs.filter((v) => fits(v.when, ctx || {}));
      const pool = [{ id: M.main, weight: M.mainWeight ?? 1, main: true }, ...fit];
      const open = !ext || (M.repeat ?? 'sub') !== 'sub' ? (pool.length > 1 ? pool.filter((v) => v.id !== last[move]) : pool)
        : fit.length > 1 && fit.some((v) => v.id === last[move]) ? pool.filter((v) => v.id !== last[move]) : pool;
      const key = ext ? `x:${move}` : move;
      const n = count[key] = (count[key] ?? -1) + 1;
      let r = rand01(seed, key, n) * open.reduce((a, v) => a + (v.weight ?? 1), 0), got = open[open.length - 1];
      for (const v of open) { r -= v.weight ?? 1; if (r < 0) { got = v; break; } }
      last[move] = got.id;
      if (lg) lg(move, pool.map((v) => v.id), got.id);
      return got.main ? null : got;
    },
    /** the spec of a sub-branch id (the spin's grow to tight) */
    spec(move, id) { const M = lib[move]; return M ? M.subs.find((v) => v.id === id) || null : null; },
    /** mark a sub-branch as shown without a roll (a condition change, not a pick) */
    note(move, id) { last[move] = id; },
    /** (B0) the main branch's id of a move in this picker's library (null: no such move) */
    mainOf(move) { const M = lib[move]; return M ? M.main : null; },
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
  // (animation port B0) the port's EXT picks are logged only with ?variantdebug=1
  return createVariantPicker({ seed: POSEANIM.VARIANT_SEED ?? 1, force: params.get('variant') || null, log, logExt: params.get('variantdebug') === '1' });
}
