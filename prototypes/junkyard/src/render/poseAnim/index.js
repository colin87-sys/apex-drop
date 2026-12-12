// The pose animator (rider animation overhaul, /mnt/project-files/junkyard-proto/v3-pose-anim/PLAN.md). Replaces the
// clip blender and its layers (riderAnim.js, flowLayer.js, trickFlow.js) for the rider's body with one set of body
// channels (channels.js) driven by authored key poses (poses.js) chosen and timed from the game's state and
// events (the director below), solved onto the shared toy rig (solve.js).
//
// Same interface as createRiderAnim(), which it wraps: the old animator still runs every frame (its pose, grab and
// trick read-outs stay valid), and its pose is shown where this one has no sequence yet (P1: rails, the tow, the pipe's
// lip, presses, a wall ride, a hit's stagger) and whenever POSEANIM.ON is false (the pause menu's ANIM: OLD).
//
// Phases (PLAN 3.2): ride and carve (the carve pump), wind-up, pop (0.15 s up, then into the air), air, spin, flip
// (ball), grab (reach, hold, tweak), prepare-to-land (the last 0.35 s), land by grade (absorb, hold, STOMP rebound
// or sketchy wobble), recover, slash.
import { createRiderAnim } from '../riderAnim.js';
import { Pose } from '../../vendor/apex/pose.js';
import { qnlerp, ikFootToMount, riderWorld, qrot, qinv, qmul, qaxis } from '../../vendor/apex/ik.js';
import { POSEANIM, CONTROLS } from '../../config.js';
import { createChannels, NAMES } from './channels.js';
import { toArc } from './arms.js';
import { ARM_BALANCE as AB } from './shredArmData.js';
import { RAIL_SEQ as RS } from './shredRailSeqData.js';
import { LAND_SEQ as LS } from './shredLandSeqData.js';
import { POSES, RIDE, GRABS, GRAB_BODY, GRAB_TWO } from './poses.js';
import { solvePose, gripOf } from './solve.js';
import { capture } from './capture.js';
import { DATA as SHRED, sampleArms, mixArms, convArms } from './shredAir.js';
// ?air=shred: the channels their followed pose sets in the air (src/sim/shred/engine.js channelsOf), and the settle time
// our springs then add (s)
const SHRED_KEYS = ['hipX', 'hipY', 'hipZ', 'yaw', 'twist', 'bend', 'lean', 'side', 'bPitch', 'bYaw', 'bRoll', 'bX', 'bY', 'bZ'];
const SHRED_T = 0.04, SHRED_T0 = 0.14, SHRED_IN = 0.3;
import { RIDE_DATA, sampleTable, sampleLoop } from './shredRide.js';
import { SET_AT, SET_IN, SET_OUT, EARLY_OUT, HEAD_IN, PREP_PICK, PREP_RAMP, PREP_FLAIL, HANDS_OUT, SHIFTY4 } from './variants4.js';
import { GROUND_DATA as GD } from './shredGroundData.js';
import { RAIL_DATA as RD } from './shredRailData.js';
import { HEAD_CAP, V_IN, V_OUT, V_SWAP, SIDEWAYS, CONTACT } from './variants.js';
import { RAIL_MOVE, END_CH } from './variantsJib.js';
import { HOOKS as XH } from './ext/registry.js';
const SHRED_OPEN = 0.5; // s of air left when a flip's ball opens (0: the old 62% of the flip)
import { sample as xSample, mirror as xMirror } from './ext/clipSample.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const NO_TRICK = { active: null };
/** (B0) the take-off edge: the mean edge over this long on the snow (s), from a ring of the last EDGE_RING frames */
export const EDGE_FOR = 0.3;
const EDGE_RING = 64;
const smooth01 = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

/** Times (s) of the one-shot sequences. */
/** m: the arms' balance drift in the air (each hand on a slow circle of this radius) */
export const AIR_DRIFT = 0.1;
const CARVE_IN = 0.25; // (heel fix) the depth by which the carve pose is all in
/** (P11) Shredders' ground presses: one turn of their jibbing loop (s), and how far a butter leans into its turn
 * (their jibbingnoseleft / right's last frame) */
export const PRESS = { LOOP: 0.37, BUTTER_LEAN: 0.6, CROUCH_FOR: 0.35, IN: 0.25 };
// (P13) a drag down is the pop's crouch first (the charge it builds is the pop's): Shredders' preparestraight for
// CROUCH_FOR s, then the tail press comes in over IN s; at a lip or in a gold zone it stays the crouch
/** a frame of a looping table of channel frames at `u` turns (linear between frames) */
function sampleFrames(tab, u, out) {
  const n = tab.length, x = (((u % 1) + 1) % 1) * n, i = Math.floor(x) % n, f = x - Math.floor(x), a = tab[i], b = tab[(i + 1) % n];
  for (const k in a) out[k] = a[k] + (b[k] - a[k]) * f;
  return out;
}
const _pr = {}, _ld = {}, _rl = {};
/** s: (P12) a grab's copied body and board are all out by GRAB_OUT[0] before touchdown, over GRAB_OUT[1] */
export const GRAB_OUT = [0.12, 0.3];
/** (slice 2) the lawn dart's settle times (s, per channel): the legs first, then the hips, the chest, the arms; the
 * same on the way back into the tuck, for DART_OUT s after the sim's stretch ends */
export const DART_T = { bY: 0.2, hipY: 0.2, bend: 0.15, lean: 0.25, hLa: 0.2, hLe: 0.2, hLr: 0.2, hRa: 0.2, hRe: 0.2, hRr: 0.2 };
/** s: the same channels on the way back into the tuck (slower: the legs fold 0.24 m; on their own 0.07 to 0.1 s springs the
 * knees turned 41 deg a frame, J3), held for DART_OUT s after the sim's stretch ends */
export const DART_T_OUT = { bY: 0.3, hipY: 0.3, hipX: 0.3, knee: 0.3, bend: 0.3, lean: 0.25, hLa: 0.2, hLe: 0.2, hLr: 0.2, hRa: 0.2, hRe: 0.2, hRr: 0.2 };
export const DART_OUT = 0.5;
/** s: (slice 2) a grab the sim has let go is still shown until its hand (both hands of a two-hand grab) has been on
 * the board this long, so a quick grab reaches the board, holds a moment and comes off (never a reach that turns back) */
export const GRAB_SHOWN = 0.15;
/** s: (slice 2) a two-hand grab's body and board come in over this long (a moving target for every channel at once:
 * a jump of the target lets the board, on its 0.08 to 0.1 s springs, snap ahead of the body and whip the feet, J3) */
export const TWO_IN = 0.15;
/** (slice 2) the second hand sets off only once the first hand's reach is this far in (one hand, then the other: the
 * two-hand shape coming in under a first hand still reaching takes that hand off its grip) */
export const TWO_AFTER = 0.95;
/** s: (slice 2) a tweak already in winds out over this long before the second hand starts (the blend from a tweak
 * straight into a two-hand shape twists the thighs and takes the first hand off) */
export const TWO_UNTWEAK = 0.2;
/** (plan step 3) the arm balance layer: the counter's full turn rate (deg/s), the compression's fade (s), the noise's weight */
/** s: (step 5) a clean landing's PerfectLanding rise holds this long after the absorb, then lets go over this */
export const LAND_RISE = [0.75, 0.5];
/** rad: (step 5) a landing's yaw off its travel starts to show landLeft / landRight here (their 5 deg clean), in full here */
export const LAND_OFF = [0.09, 1.6];
/** A sequence's hip height (hipY per key) at phase f, linear between keys, held at the ends. */
function seqHip(q, f) {
  const k = q.keys, h = q.hipY;
  if (f <= k[0][0]) return h[0];
  for (let i = 1; i < k.length; i++) if (f <= k[i][0]) { const a = k[i - 1][0], t = (f - a) / Math.max(1e-6, k[i][0] - a); return h[i - 1] + (h[i] - h[i - 1]) * t; }
  return h[h.length - 1];
}
export const BAL = { FULL: 500, COMP: 0.3, NOISE: 1 };
/** (plan step 4) getting on a rail: the lock's dip (m) on a hop on, DEEP more after a drop (the rail clip's crouch
 * scrub, 0.72 to 0.60), in over IN s, held LOCK s plus HOLD after a drop, out over OUT; the drop's weight by the air
 * before the lock, from HOP s over DROP s */
export const RAILSEQ = { DIP: 0.02, DEEP: 0.11, IN: 0.08, LOCK: 0.1, HOLD: 0.55, OUT: 0.25, HOP: 0.35, DROP: 0.6 };
const RAIL_LOOP = 0.33; // s: one turn of their rail loops
/** s: one turn of Shredders' ArmIdleAir loop, and of a spin's wrapped arms (P7) */
export const ARM_LOOP = { IDLE: 1.5, SPIN: 0.9 };

export const SEQ = {
  POP_UP: 0.1, // the pop pose holds this long, then the air takes over
  POP_OUT: 0.2, // over this
  CHECK_EASE: 0.1, // s: (step 10) the speed check's skid in and out
  LAND_IN: 0.05, // into the absorb (the legs: their own settle is faster still)
  LAND_HOLD: { PERFECT: 0.16, CLEAN: 0.14, GOOD: 0.16, STOMPED: 0.2, SKETCHY: 0.28, HARD: 0.3 },
  RECOVER: 0.35, // the recovery pose, then back to the ride
  STOMP_UP: 0.32, // a STOMP's rebound pose after the hold
  PREPLAND: 0.38, // s before touchdown the legs reach for the snow
  PREPLAND_MIN_AIR: 0.45, // airs shorter than this skip the reach (a hop)
  SLASH: 0.45,
  HIT_HOLD: 0.7, // s the old animator's stagger shows after a hit
  WIND_TWIST: 0.75, // rad: a turning take-off's counter-wind at full approach lean (Shredders' 60 deg takeoff rotation)
  THROW_TWIST: 0.6, // rad: the shoulders thrown with the spin at the pop
  FADE: 0.25, // s, the cross-fade to and from the old animator's pose (the feet are re-locked after it)
};

/** The look (P2): the head finds the travel. */
export const LOOK = {
  CONE: 1.75, // rad: in a spin the head holds the travel while it is inside this of the hips, then whips round to lead
  OMEGA_MAX: 520, // deg/s: faster than this a spin only leads
  LAST: 0.6, // s: the last of every air always spots the landing
  AFTER: 0.6, // s on the snow after a landing the head still holds the travel
  RESID_MAX: 0.6, // rad: the most the look takes off for the spine's tip of the head's axes (rail fix)
  OPEN: 0.9, // rad: a switch look opens the chest this far toward the travel, the head turns the rest
  OPEN_FROM: 1.2, // rad: the travel this far off the head's line before the chest opens
  HEAD_MAX: 1.65, // rad: the head's own yaw on the chest, at most
  HEAD_RATE: 800, // deg/s: the fastest the head turns on the chest (a spot's whip; the jank guard J3)
  LEAD: 0.75, // rad: a spin's head leads the turn by this when it is not spotting
  // The head look (POSEANIM.HEAD_LOOK; Shredders' LookAtIK on a HeadPosition target ahead in the body's frame): after
  // the solve the head is aimed in the BODY's frame, not held at a typed angle on the chest. Its yaw stays the one the
  // channels and the spot ask (hips + twist + headY), its pitch is a look down at the snow ahead that deepens as the
  // chest folds, and it has no roll; the neck takes the chest's fold and roll (theirs: -47 to -111 deg head on chest).
  AIM: 1, // the share of the aimed head (0: the head as typed on the chest, today's)
  PITCH: 10, // deg down with the chest upright
  PITCH_FOLD: 0.32, // more deg down per deg of the chest off the vertical (20 deg ride: -16; 79 deg crouch: -35; theirs -16 riding, -29 to -40 carve, air, landing)
  PITCH_MAX: 40, // deg down at most
  NECK_MAX: 1.75, // rad: the head against the chest at most (theirs about 100 deg)
  YAW_FOLD: 0.009, // the head's own turn toward the nose grows by this share per deg of chest tilt (crouch: x1.7; ride: x1.18)
  AIM_T: 0.25, // s: the aim's weight in and out (a flip's tuck, the pipe's lip, a hit's stagger keep the typed head)
};

/**
 * legacy: the old animator it wraps. variants: null (off: every variant path is skipped, the output is today's), or a
 * picker from variants.js (createVariantPicker): move variants, PLAN move-variants slice 1.
 */
export function createPoseAnim({ legacy = createRiderAnim(), variants = null } = {}) {
  const L = legacy.pose.L;
  const pose = new Pose(L), mine = new Pose(L), prev = new Pose(L);
  let first = true;
  const ch = createChannels(arcOf({ ...RIDE }));
  const tgt = ch.target;
  const overT = {};
  let shredFor = 0; // (?air=shred) s into this air, for the take-up's ease-in
  // the phase clocks
  let slashSide = 1;
  let time = 0, popT = 9, landT = 9, landGrade = 'CLEAN', slashT = 9, hitT = 9, airTotal = 0, wasAir = false;
  // Throw and Hold E1: the tweak that turns one grab into another (MELON to METHOD, MUTE to JAPAN); no allocation per frame
  const tweakMix = { on: false, held: null, into: null, tw: 0 }, gMix = { grip: [0, 0, 0] };
  let trickKind = null, trickSign = 1, held = null, grabT = 0, wobble = 0, legacyW = 0, legacyV = 0;
  let lastEdge = 0, edgeRate = 0, landOff = 0, landSide = 1, landYaw = null;
  // (P5) the responses: a finger down, a side flick, the arms' check, a dip
  let flinchT = 9, flickT = 9, flickDir = 1, checkT = 9, dipT = 9, dipK = 0, windSign = 1;
  let groundT = 99, spotW = 0, spotV = 0, lastDir = 1, lookD = 0, lookR = 0, lookOk = false, shownHeadY = RIDE.headY, shownHeadP = RIDE.headP;
  const info = { phase: 'ride', legacy: 0, onCh: ch.x };
  // (move variants, slice 1) the sub-branch picked for this grab, spin and landing (null: the main branch), and the
  // facts their conditions read. All of it is skipped when `variants` is null
  const V = variants;
  let vFit = 1, vGrab = null, vSpin = null, vSpinFrom = null, vSpinX = 1, vLand = null, vRel = null, relT = 9, vLastActive = null, lastSteer = 0, vHeadP = 0, vHeadY = 0;
  const vInfo = { takeoff: null, grab: null, spin: null, flip: null, land: null, dart: null, n: 0 };
  // (slice 2) the lawn dart: s since the sim's stretch was last on, and its sub-branch
  let dartOff = 9, dartWas = false, vDart = null;
  let owed = null, onT = 0, onT2 = 0, twoWant = false, twoT = 9, twoWas = false, twoWantT = 0;
  // (slice 4) the air body's and the landings' sub-branches: the pop, the wind-up, the air with no trick, the flip or
  // cork, the shifty, the grab's reach, its release (through vRel) and the reach for the landing
  let vSet = null, setAt = 9, vPop = null, vWind = null, windWas = false, vAir = null, vFlip = null, vShifty = null, shiftyWas = false, shiftyOn = false, shHeld = 0, vReach = null, relPicked = false, vPrep = null, prepN = 0, prepT = 0;
  if (V) Object.assign(vInfo, { windup: null, set: null, air: null, shifty: null, reach: null, release: null, prep: null });
  if (V) info.variants = vInfo;
  // (slice 5) the rail and ground sub-branches (variantsJib.js): getting on a rail (vOn), the stance held (vSt: picked
  // again when the stance changes), getting off (vOff), a press (vPr), its butter (vBu), the pop out of a press (vPo)
  let vOn = null, vSt = null, stStyle = null, stT = 0, vOff = null, vPr = null, prT = 0, prWas = false, vBu = null, buT = 0, buWas = 0, prButter = false, vPo = null;
  let railFacts = { air: 0, after: null, loose: false, miss: 0 }, onWall = false, jibNoise = 1, jibNoiseTo = 1;
  if (V) Object.assign(vInfo, { railOn: null, rail: null, railOff: null, press: null, butter: null, pressOff: null });
  // (animation port B0, /mnt/project-files/animation-port/PLAN_REV.md 6.2, 6.3) the EXT hooks (ext/registry.js): each point's
  // functions, called only with variants on and only where that point has any; X is their API, built once (null when off)
  const XN = Object.fromEntries(Object.entries(XH).map(([k, a]) => [k, a.length]));
  let extFit = 1, calmFor = 0, goodRow = 0, xGood = false, xSpun = false, edgeN = 0, edgeI = 0;
  const edgeE = V ? new Float64Array(EDGE_RING) : null, edgeT = V ? new Float64Array(EDGE_RING) : null;
  if (V) Object.assign(vInfo, { ext: {}, shown: {} });

  // the director mixes authored fields (KEYS: the spring channels' names but the hands as hLx..hRz); arcOf() then turns
  // the hands into their arcs for the springs
  const want = { ...RIDE };
  const KEYS = Object.keys(RIDE);
  const mix = (p, w) => { if (w <= 0) return; for (const n of KEYS) want[n] += (p[n] - want[n]) * w; };
  /** mix over only the channels `p` carries (a measured table's frame) */
  const mixP = (p, w) => { if (w <= 0) return; for (const n in p) if (n in want) want[n] += (p[n] - want[n]) * w; };
  const setT = (o) => { for (const k in overT) delete overT[k]; if (o) Object.assign(overT, o); };
  /** (variants) add channel deltas by w; the sideways channels times sgn */
  const addP = (p, w, sgn = 1) => { if (!p || w <= 0) return; for (const n in p) if (n in want) want[n] += p[n] * w * (SIDEWAYS.has(n) ? sgn : 1); };
  /** (variants) one hand toward a target [x, y, z] by w */
  const handTo = (side, t, w) => {
    if (!t || w <= 0) return;
    if (side === 'L') { want.hLx += (t[0] - want.hLx) * w; want.hLy += (t[1] - want.hLy) * w; want.hLz += (t[2] - want.hLz) * w; }
    else { want.hRx += (t[0] - want.hRx) * w; want.hRy += (t[1] - want.hRy) * w; want.hRz += (t[2] - want.hRz) * w; }
  };
  /** (variants) a sub-branch's head offsets, kept for after the look layer */
  const headOf = (v, w) => { if (v && v.head && w > 0) { vHeadP += clamp(v.head.dP || 0, -HEAD_CAP, HEAD_CAP) * w; vHeadY += clamp(v.head.dY || 0, -HEAD_CAP, HEAD_CAP) * w; } };
  /** (B0) the EXT hooks' API (registry.js lists it); facts are written in place by xSync and at the hook points */
  function createX() {
    return {
      addP, mixP, handTo, sample: xSample, mirror: xMirror,
      /** the move's last pick (in this air or ride: call it right after that move's own pick) was its main branch, or a sub in compat */
      ownMain: (move, compat = null) => { const id = V.last[move]; return id == null || id === V.mainOf(move) || (!!compat && compat.includes(id)); },
      /** an EXT pick: the picker's, recorded for the readout and the census */
      pick: (move, ctx) => { const v = V.pick(move, ctx); vInfo.ext[move] = V.last[move] ?? null; vInfo.n = V.n; return v; },
      /** the census: id shown at weight w this frame */
      shown: (id, w) => { const S = vInfo.shown; if (!(S[id] >= w)) S[id] = w; },
      time: 0, dt: 0, popT: 9, landT: 9, airTotal: 0, airRun: 0, grabT: 0, tweakAt: 0, tw: 0, gOut: 1, vIn: 0, vOut: 0, held: null, grabOn: false, inSpin: false,
      trickKind: null, trickSign: 1, landGrade: 'CLEAN', landYaw: null, landSide: 1, checkSideW: 1, takeoffEdge: 0, calmFor: 0, goodRow: 0,
      spinAfterTakeoff: 9, extFit: 1, carveK: 0, windLean: 0, windSign: 1, windStart: false, spinFirst: false, shiftyK: 0, shiftyStart: false, grabNew: false, prepNew: false,
      windScale: 1, throwScale: 1, shiftyScale: 1, landTab: null, railTab: null, extGrabOn: false,
    };
  }
  /** (B0) the facts every hook reads, written in place (no allocation) */
  const xSync = () => {
    X.time = time; X.popT = popT; X.landT = landT; X.airTotal = airTotal; X.airRun = airRun; X.grabT = grabT; X.held = held;
    X.trickKind = trickKind; X.trickSign = trickSign; X.landGrade = landGrade; X.landYaw = landYaw; X.landSide = landSide; X.checkSideW = checkSideW;
    X.calmFor = calmFor; X.goodRow = goodRow; X.extFit = extFit;
  };
  /** (B0) at a take-off (and a respawn): the edge latched, the per-air facts cleared, the settable scales back to today's */
  const xTakeoff = (respawn) => {
    let se = 0, st = 0;
    for (let j = 0; j < edgeN && st < EDGE_FOR - 1e-9; j++) { const i = (edgeI - 1 - j + EDGE_RING) % EDGE_RING; se += edgeE[i] * edgeT[i]; st += edgeT[i]; }
    X.takeoffEdge = respawn || st <= 0 ? 0 : se / st;
    xSpun = false; X.spinAfterTakeoff = 9; calmFor = 0;
    X.windScale = 1; X.throwScale = 1; X.shiftyScale = 1; X.landTab = null; X.extGrabOn = false;
    if (respawn) { X.railTab = null; edgeN = 0; goodRow = 0; extFit = 1; }
  };
  const X = V ? createX() : null;
  /** (variants) a sub-branch's relax times on overT (`free`: the free arm's three arc channels) */
  const relaxOf = (v, free) => {
    if (!v) return;
    if (v.relax) for (const k in v.relax) { if (k === 'free') { overT[`h${free}a`] = overT[`h${free}e`] = overT[`h${free}r`] = v.relax.free; } else overT[k] = v.relax[k]; }
    if (v.time && v.time.reachT) overT.reach = v.time.reachT;
  };
  // (slice 4) the helpers of the air-body and landing sub-branches (variants4.js), down to prepShape and sloppyVariant
  /** (slice 4) a respawn: nothing of slice 4's picks is left */
  const reset4 = () => { vSet = vPop = vWind = vAir = vFlip = vShifty = vReach = vPrep = null; windWas = false; shiftyWas = false; shiftyOn = false; shHeld = 0; };
  /** (slice 4) `side`'s hand toward the other hand's target `t` mirrored (Z flipped), by w */
  const _m3 = [0, 0, 0];
  const handToM = (side, t, w) => { if (!t || w <= 0) return; _m3[0] = t[0]; _m3[1] = t[1]; _m3[2] = -t[2]; handTo(side, _m3, w); };
  /** (slice 4) one hand moved by an offset [x, y, z] times w */
  const handBy = (side, d, w) => { if (!d || w <= 0) return; want[`h${side}x`] += d[0] * w; want[`h${side}y`] += d[1] * w; want[`h${side}z`] += d[2] * w; };
  /** (slice 4) a loop of evenly spaced hand keys [Lx, Ly, Lz, Rx, Ry, Rz] at u turns, into out */
  const loopKeys = (keys, u, out) => {
    const n = keys.length, x = (((u % 1) + 1) % 1) * n, i = Math.floor(x) % n, f = smooth01(x - Math.floor(x)), a = keys[i], b = keys[(i + 1) % n];
    for (let j = 0; j < 6; j++) out[j] = a[j] + (b[j] - a[j]) * f;
    return out;
  };
  /** (slice 4) the main branch's wind-out before the landing (GRAB_OUT), for the air sub-branches */
  const outOf = (s) => (s.airLeft > 0 ? smooth01((s.airLeft - GRAB_OUT[0]) / GRAB_OUT[1]) : 1);
  /** (slice 4, M8) the shifty's own wind-out: all out SHIFTY4.OUT[0] s before touchdown, over SHIFTY4.OUT[1] (a held
   * turn of 59 deg takes the board and the chest longer to bring back than a grab's shape) */
  const shOut = (s) => (s.airLeft > 0 ? smooth01((s.airLeft - SHIFTY4.OUT[0]) / SHIFTY4.OUT[1]) : 1);
  /** (slice 4, H1) at the take-off: the per-air picks cleared; the pop's (M1, not a push) and the plain air's (M4) picked */
  function take4(e) {
    vSet = null; setAt = 9; vFlip = null; vShifty = null; shiftyWas = false; shiftyOn = false; shHeld = 0; vReach = null; relPicked = false; vPrep = null; prepN = 0; prepT = 0;
    Object.assign(vInfo, { set: null, flip: null, shifty: null, reach: null, release: null, prep: null });
    const c = { kind: e.kind || null, perfect: !!e.perfect || e.kind === 'perfect-pop', air: e.air || 0, speed: e.speed };
    // not off a rail: RailTakeoff's arms are that pop's own shape
    const pop = e.kind !== 'push' && !railOff;
    vPop = pop ? V.pick('takeoff.pop', c) : null; vInfo.takeoff = pop ? V.last['takeoff.pop'] ?? null : null;
    vAir = V.pick('air', c); vInfo.air = V.last.air ?? null; vInfo.n = V.n;
  }
  /** (slice 4, M4) the air with no trick and no grab: the arms' loop, the hands' centre, the poke at the peak */
  function airVariant(s, k) {
    const v = vAir; if (!v || k <= 0) return;
    const Lp = v.loop;
    if (Lp && Lp.seq && SHRED[Lp.seq]) mixArms(want, sampleArms(SHRED[Lp.seq], time / Lp.len, true, _h), (Lp.w ?? 1) * k);
    else if (Lp && Lp.period) mixArms(want, sampleArms(SHRED.idle, time / (ARM_LOOP.IDLE * Lp.period), true, _h), k);
    addP(v.pose && v.pose.hold, k);
    if (v.arms) { handTo('L', v.arms.L, (v.arms.w ?? 1) * k); handTo('R', v.arms.R, (v.arms.w ?? 1) * k); }
    if (v.poke && airTotal > 0 && s.airLeft > 0) {
      const x = (airTotal / 2 - s.airLeft) / v.poke.over + 0.5;
      if (x > 0 && x < 1) addP(v.poke.pose, (0.5 - 0.5 * Math.cos(2 * Math.PI * x)) * k);
    }
    headOf(v, k);
  }
  /** (slice 4, M6, M7) a flip's, cork's or rodeo's sub-branch: picked at the trick's first frame, kept for it; out with
   * the grab's wind-out, under a held grab and under the lawn dart (they own the shape there) */
  function flipVariant(s, tr, active) {
    if (vLastActive !== active) {
      const mv = active === 'flip' ? 'flip' : 'cork'; vFlip = V.pick(mv, airCtx(s, tr)); vInfo.flip = V.last[mv] ?? null;
      // (M3) a flip thrown just off the lip: its set-up
      if (active === 'flip' && airRun < SET_AT) { vSet = V.pick('set', airCtx(s, tr)); setAt = 0; vInfo.set = V.last.set ?? null; }
      vInfo.n = V.n;
    }
    const v = vFlip; if (!v || tr.stretch) return;
    const k = outOf(s) * (1 - clamp(ch.x.reach, 0, 1)); if (k <= 0) return;
    const sg = (v.mirror === 'spin' ? trickSign : 1) * (v.kindSign && v.kindSign[active] ? v.kindSign[active] : 1);
    addP(v.pose && v.pose.hold, k, sg);
    if (v.arms) { handTo('L', v.arms.L, (v.arms.w ?? 1) * k); handTo('R', v.arms.R, (v.arms.w ?? 1) * k); }
    if (v.pulse) want[trickSign > 0 ? 'hRx' : 'hLx'] -= v.pulse.amp * (0.5 - 0.5 * Math.cos(tr.progress || 0)) * k;
    const f = tr.target > 0 ? (tr.progress || 0) / tr.target : 0;
    headOf(v, k * (v.head && v.head.from != null ? smooth01((f - v.head.from) / HEAD_IN) : 1));
  }
  /** (slice 4, M25) the reach for the landing: its sub-branch is picked PREP_PICK s before touchdown or when the trick
   * turning then ends, or PREP_FLAIL s before touchdown if a trick still turns (prep.flail's condition).
   * Returns the s before touchdown the legs' reach starts */
  function prepPick(s, tr, left, active) {
    if (!(airTotal >= SEQ.PREPLAND_MIN_AIR && left > 0)) return SEQ.PREPLAND;
    // (prepN: 0 not picked, 1 picked with nothing turning, 2 picked with a trick turning; a trick thrown after the first
    // pick and still turning PREP_FLAIL s out picks once more: its condition changed, as the late STOMP's does)
    if ((prepN === 0 && left < (active ? PREP_FLAIL : PREP_PICK)) || (prepN === 1 && active && left < PREP_FLAIL)) {
      prepN = active ? 2 : 1; prepT = 0;
      vPrep = V.pick('prep', { ...airCtx(s, tr), airLeft: left, after: trickKind, turning: !!active });
      vInfo.prep = V.last.prep ?? null; vInfo.n = V.n; X.prepNew = true;
    }
    return vPrep && vPrep.prep && vPrep.prep.from != null ? vPrep.prep.from : SEQ.PREPLAND;
  }
  /** (slice 4, M25) its shape, over the main reach: held hands and deltas until the reach starts (`from`), a loop of
   * hand keys kept until `keep` s before touchdown, the flail's noise */
  function prepShape(dt, left, g) {
    const v = vPrep, P = v && v.prep; if (!P || g || !(left > 0)) return;
    prepT += dt;
    const from = P.from ?? SEQ.PREPLAND, ramp = smooth01(prepT / PREP_RAMP), early = left >= from ? 1 : 1 - smooth01(1 - left / from);
    addP(v.pose && v.pose.hold, ramp * early);
    if (P.L) { handTo('L', P.L, (P.w ?? 1) * ramp * early); handTo('R', P.R, (P.w ?? 1) * ramp * early); }
    if (P.keys) mixArms(want, loopKeys(P.keys, prepT / P.len, _h), (P.w ?? 1) * ramp * smooth01(left / P.keep));
    if (P.noise) {
      const N = P.noise, w = ramp * smooth01(left / 0.1), a = 2 * Math.PI * time;
      want.hLy += N.hand * Math.sin(a / N.handT) * w; want.hRy += N.hand * Math.cos(a / N.handT) * w; want.side += N.side * Math.sin(a / N.sideT) * w;
    }
  }
  /** (slice 4, M28) a sloppy landing's sub-branch over the sketchy fold, by w */
  function sloppyVariant(w) {
    const S = vLand && vLand.sloppy; if (!S || w <= 0) return;
    const sg = vLand.mirror === 'land' ? landSide : 1, hw = (S.w ?? 1) * w * (S.time ? 1 - smooth01((landT - S.time) / HANDS_OUT) : 1);
    addP(S.pose, w, sg);
    if (sg > 0) { handTo('L', S.L, hw); handTo('R', S.R, hw); } else { handToM('R', S.L, hw); handToM('L', S.R, hw); }
  }
  const DEGR = 180 / Math.PI;
  /** (variants) the facts a pick in the air reads (plan 2.2) */
  const airCtx = (s, tr) => ({ rate: Math.abs(s.tp ? s.tp.omega || 0 : 0), flip: tr.active === 'flip' || tr.active === 'cork' || tr.active === 'rodeo',
    spin: tr.active === 'spin', kind: tr.active || null, turn: (tr.target || 0) * DEGR, air: airTotal, airLeft: s.airLeft, speed: s.speed });
  const pickGrab = (g, s, tr) => {
    vGrab = V.pick(`grab.${g}`, airCtx(s, tr)); vRel = null; relT = 9; vFit = 1; extFit = 1; X.grabNew = true;
    vInfo.grab = V.last[`grab.${g}`] ?? null; vInfo.n = V.n; vInfo.fit = 1;
    // (slice 4, M9) the reach's own sub-branch, picked with the grab
    vReach = V.pick('reach', airCtx(s, tr)); vInfo.reach = V.last.reach ?? null; relPicked = false; vInfo.release = null; vInfo.n = V.n;
  };
  /** (slice 5) one hand moved by an offset [dx, dy, dz] times w */
  const handAdd = (side, d, w) => {
    if (!d || w === 0) return;
    if (side === 'L') { want.hLx += d[0] * w; want.hLy += d[1] * w; want.hLz += d[2] * w; }
    else { want.hRx += d[0] * w; want.hRy += d[1] * w; want.hRz += d[2] * w; }
  };
  /** (slice 5) a jib sub-branch's hands: its targets blended in, its offsets added, by w */
  const jibHands = (v, w) => {
    if (v.arms) { handTo('L', v.arms.L, (v.arms.w ?? 1) * w); handTo('R', v.arms.R, (v.arms.w ?? 1) * w); }
    if (v.armsAdd) { handAdd('L', v.armsAdd.L, w); handAdd('R', v.armsAdd.R, w); }
  };
  /**
   * (slice 5) a jib sub-branch (variantsJib.js) laid over the pose in `want`. t: s since its move started; end: +1 the
   * tail, -1 the nose (the END channels' sign); side: the SIDEWAYS channels' sign; zoneW: the pop zone's weight; x: a
   * weight on all of it. Returns the weight it is in by
   */
  const jibApply = (v, t, end, side, zoneW, x = 1) => {
    if (!v) return 0;
    const T = v.time, w = smooth01((t - ((T && T.from) || 0)) / ((T && T.in) || V_IN)) * x;
    if (w <= 0) return 0;
    if (v.scale) for (const n in v.scale) want[n] *= 1 + (v.scale[n] - 1) * w;
    if (v.pose) for (const n in v.pose) want[n] += v.pose[n] * w * (END_CH.has(n) ? end : 1) * (SIDEWAYS.has(n) ? side : 1);
    // the hips toward the board's tail (the holder's frame: the tail is (sin bYaw, cos bYaw) on X, Z)
    if (v.shift) { want.hipX += v.shift * w * Math.sin(want.bYaw); want.hipZ += v.shift * w * Math.cos(want.bYaw); }
    if (v.zone && zoneW > 0) {
      for (const n in v.zone) if (n !== 'shift') want[n] += v.zone[n] * w * zoneW;
      if (v.zone.shift) { want.hipX += v.zone.shift * w * zoneW * Math.sin(want.bYaw); want.hipZ += v.zone.shift * w * zoneW * Math.cos(want.bYaw); }
    }
    jibHands(v, w);
    if (v.hi) handAdd(end > 0 ? 'L' : 'R', v.hi, w);
    if (v.loop) {
      // hand offsets looping over `period` s, eased between keys (the last key runs on to the first)
      const K = v.loop.keys, n = K.length, u = (time / v.loop.period) % 1;
      let i = n - 1; while (i > 0 && K[i][0] > u) i--;
      const a = K[i], b = K[(i + 1) % n], f = smooth01((u - a[0]) / ((i === n - 1 ? 1 + K[0][0] : b[0]) - a[0])), k = v.loop.amp * w;
      for (let j = 0; j < 3; j++) { _jl[j] = (a[1][j] + (b[1][j] - a[1][j]) * f) * k; _jl[j + 3] = (a[2][j] + (b[2][j] - a[2][j]) * f) * k; }
      want.hLx += _jl[0]; want.hLy += _jl[1]; want.hLz += _jl[2]; want.hRx += _jl[3]; want.hRy += _jl[4]; want.hRz += _jl[5];
    }
    if (v.sway) {
      const sn = Math.sin(2 * Math.PI * time / v.sway.period) * w;
      if (v.sway.pose) for (const n in v.sway.pose) want[n] += v.sway.pose[n] * sn;
      handAdd('L', v.sway.L, sn); handAdd('R', v.sway.R, sn);
    }
    if (v.shake) { const sh = v.shake.amp * Math.sin(2 * Math.PI * v.shake.hz * time) * w; want.hLy += sh; want.hRy -= sh; }
    if (v.idle) jibNoiseTo = 1 + (v.idle.amp - 1) * w;
    return w;
  };
  /** (slice 5) on a rail: the stance's sub-branch, picked when the stance starts or changes (not on a wall ride) */
  function railVariant(dt, s) {
    const st = s.grind.style;
    if (st !== stStyle) {
      stStyle = st; stT = 0;
      const mv = s.grind.shape === 'wall' ? null : RAIL_MOVE[st];
      vSt = mv ? V.pick(mv, { ...railFacts, speed: s.speed, style: st }) : null;
      vInfo.rail = mv ? V.last[mv] ?? null : null; vInfo.n = V.n;
    }
    stT += dt;
    jibApply(vSt, stT, st === 'nosepress' ? -1 : 1, (_rl.bYaw || 0) < 0 ? -1 : 1, railZoneW);
  }
  /** (slice 5) a press on the snow or a box top (k: the press pose's own weight), and its butter */
  function pressVariant(dt, s, nose, k) {
    if (!prWas) {
      prWas = true; prT = 0; prButter = false; buWas = 0; vBu = null;
      const mv = nose ? 'press.nose' : 'press.tail';
      vPr = V.pick(mv, { speed: s.speed });
      vInfo.press = V.last[mv] ?? null; vInfo.butter = null; vInfo.n = V.n;
    }
    prT += dt;
    if (s.butter && !buWas) { buT = 0; prButter = true; vBu = V.pick('butter', { speed: s.speed }); vInfo.butter = V.last.butter ?? null; vInfo.n = V.n; }
    buWas = s.butter || 0;
    jibApply(vPr, prT, nose ? -1 : 1, 1, 0, k);
    // (the sideways sign: + is with the turn. The sim's butter left is -1, and a turn left is + about the figure's up,
    // the way + twist turns the chest: measured on the air's spins, SLICE5-SPEC V9)
    if (s.butter) { buT += dt; jibApply(vBu, buT, nose ? -1 : 1, -s.butter, 0); }
  }

  const caught = {};
  let shpLock = false; // ?air=shred: their hand locks on this frame (director -> update)
  function director(dt, s, cap) {
    for (const n of KEYS) want[n] = RIDE[n];
    setT(null);
    vHeadP = 0; vHeadY = 0;
    if (V) { jibNoiseTo = 1; if (prWas && !(cap === 'press' && s.pressSide)) prWas = false; } // (slice 5)
    if (V) { X.extGrabOn = false; for (const k in vInfo.shown) vInfo.shown[k] = 0; xSync(); } // (B0)
    const air = s.mode === 'AIR';
    const tr = s.trick || {};
    const SHP = air && tr.shred ? tr.shred.pose : null; // ?air=shred
    shpLock = !!(SHP && SHP.lockL && (SHP.lockLW > 0.01 || SHP.lockRW > 0.01));
    if (shpLock) { LOCK_L.grip = SHP.lockL; LOCK_R.grip = SHP.lockR; }
    if (V && (air || cap)) { calmFor = 0; X.calmFor = 0; } // (B0: the calm ride is on the snow only)
    let phase = 'ride';
    if (cap === 'press' && s.pressSide) {
      // (P11) a press or a butter on the snow: Shredders' jibbingnose / jibbingtail (the board tipped 15 deg, its centre
      // raised so the low end stays on the snow, the hips over the pressed end), and a butter leans into its turn as
      // their jibbingnoseleft / right do. The ends are the board's (a switch rider's travel ends are swapped)
      const nose = (s.pressSide === 'nose') !== !!s.switch;
      const tailDrag = s.pressSide === 'tail' && !s.butter;
      const k = !tailDrag ? 1 : s.zone || s.armed ? 0 : smooth01(((s.pressT ?? 9) - PRESS.CROUCH_FOR) / PRESS.IN);
      if (k < 1) mix(POSES.WINDUP, 1);
      mixP(sampleFrames(nose ? GD.nose : GD.tail, time / PRESS.LOOP, _pr), k);
      if (s.butter) mixP(nose ? (s.butter < 0 ? GD.noseL : GD.noseR) : (s.butter < 0 ? GD.tailL : GD.tailR), PRESS.BUTTER_LEAN);
      if (V) pressVariant(dt, s, nose, k); // (slice 5) the press's and the butter's sub-branches over their poses
      want.reach = 0; want.squash *= 1 - k;
      held = null;
      phase = s.butter ? 'butter' : k < 0.5 ? 'windup' : 'press';
    } else if (cap === 'rail' && s.grind && RD[s.grind.style]) {
      // (P11, plan step 2) on a rail: Shredders' pose for every stance of the pad, board and body, measured in the
      // rail's frame (the travel), so the board's yaw, pitch and place on the rail are theirs: across it for a
      // boardslide, the other way for a lipslide and the blunts, one end on it for the slides. A crouch-scrub clip is
      // one frame (held), a loop clip turns
      const tab = (X && X.railTab && X.railTab[s.grind.style]) || RD[s.grind.style]; // (B0: X.railTab)
      if (tab.length > 1) sampleFrames(tab, time / RAIL_LOOP, _rl); else Object.assign(_rl, tab[0]);
      // (step 4) a stance change across the rail (a boardslide to a lipslide: the board half a turn round) turns
      // through the 50-50, the board's way along the rail, never past its back
      for (const n in _rl) if (ANGLES.has(n)) { const d = wrapA(_rl[n] - ch.x[n]); want[n] = Math.abs(d) > 2.4 && Math.abs(_rl[n]) < Math.PI ? _rl[n] : ch.x[n] + d; } else want[n] = _rl[n];
      if (V) railVariant(dt, s); // (slice 5) the stance's sub-branch over their pose
      if (V && XN.rail) for (let i = 0; i < XN.rail; i++) XH.rail[i](dt, s, X); // (B0)
      // (step 4) the lock: the fold scales with the drop onto the rail (the owner's reference footage: a hop on from
      // the snow barely gives, a drop from a gap folds deep, to the rail clip's deepest frame, and holds 0.5 to 0.8 s
      // with the hands low and wide: RailLand; a board landed across the rail RailLandBoardLeft / Right's arms)
      const LK = vOn ? vOn.lock : null; // (slice 5) getting on: the sub-branch's dip, hold and arms
      const hold = RAILSEQ.LOCK + RAILSEQ.HOLD * lockK + (LK ? LK.hold || 0 : 0);
      if (lockT < hold + RAILSEQ.OUT) {
        const k = lockT < RAILSEQ.IN ? smooth01(lockT / RAILSEQ.IN) : lockT < hold ? 1 : 1 - smooth01((lockT - hold) / RAILSEQ.OUT);
        want.hipY -= (RAILSEQ.DIP + RAILSEQ.DEEP * lockK) * k * (LK ? LK.absorb ?? 1 : 1);
        const by = _rl.bYaw || 0, L = by > 0.8 ? RS.landR : by < -0.8 ? RS.landL : RS.land;
        mixArms(want, sampleArms(L, 0, false, _h), k * (0.25 + 0.75 * lockK) * (LK ? LK.arms ?? 1 : 1));
        if (vOn) jibHands(vOn, k);
      }
      // (slice 5) a spin on: the shoulders still turning with the spin and the arms' counter to it, out over `over` s
      if (LK && LK.turn && lockT < LK.turn.over) {
        const d = 1 - smooth01(lockT / LK.turn.over), o = trickSign > 0 ? AB.left : AB.right;
        want.twist += trickSign * LK.turn.twist * d;
        want.hLx += o[0] * d; want.hLy += o[1] * d; want.hLz += o[2] * d; want.hRx += o[3] * d; want.hRy += o[4] * d; want.hRz += o[5] * d;
      }
      // (step 4) in the pop zone: RailPrepare, the crouch before the pop (their stretch 0.70 to 0.62 against the
      // idle's 0.73: the hips down by the difference), its arms in
      railZoneW += ((s.zone ? 1 : 0) - railZoneW) * Math.min(1, dt / 0.12);
      if (railZoneW > 0.01) {
        const P = RS.prepare, u = railZoneW;
        want.hipY += (P.hipY[2] - RS.idle.hipY[0]) * u;
        mixArms(want, sampleArms(P, 0.5 + 0.5 * u, false, _h), u);
      }
      capture(legacy.pose, caught); want.headP = caught.headP; want.headY = caught.headY;
      want.reach = 0; want.squash = 0;
      held = null;
      phase = cap;
    } else if (cap) {
      // (P3) a rail, press, butter, the lip, the tow, a wall ride or a hit's stagger: the old animator's shape for it,
      // read back as targets (capture.js), on this animator's springs
      capture(legacy.pose, caught);
      for (const n of KEYS) if (caught[n] !== undefined) want[n] = ANGLES.has(n) ? ch.x[n] + wrapA(caught[n] - ch.x[n]) : caught[n];
      want.reach = 0; want.squash = 0;
      held = null;
      phase = cap;
    } else if (!air) {
      if (held && ch.x.reach < 0.02) held = null;
      // the carve pump: deepest at the edge's peak, out of it as the edge lets go
      const cv = s.carve;
      const e = cv ? clamp(cv.edge ?? 0, -1, 1) : clamp(s.steer || 0, -1, 1);
      const sp = smooth01(((s.speed || 0) - 2) / 6);
      // (carve slant) their carve clips are the board 45 deg on its edge, the deepest carve there is; RideSettings' own
      // lean at a full stick is far less (RadialLean 22, and about 30 in their footage). The clip is scrubbed by the
      // board's real angle over 45, so a full steer at CARVE_ROLL 30 shows two thirds of the clip, not its end
      const k = Math.pow(Math.abs(e), 0.8) * sp * Math.min(1, (POSEANIM.CARVE_ROLL || 27) / 45);
      // (P8) Shredders' carveright (toe) / carveleft (heel), scrubbed by the depth: the hips out over the edge, the
      // knees folding deeper the harder the edge, the chest square to the board on the toes and sat back on the heels
      // (heel fix) the carve pose comes in fully once an edge is set (CARVE_IN of depth), then deepens with it: mixing it
      // by the depth as well as sampling it there squared the depth, so a half edge showed a quarter of the carve
      if (k > 0.001) mixP(sampleTable(e >= 0 ? RIDE_DATA.toe : RIDE_DATA.heel, k, _cv), smooth01(k / CARVE_IN));
      // the pump (Shredders' CarveLeft, indexed by lean: stretched at full edge, lowest, 0.70 of the ride's stretch,
      // where the edge changes): the crouch comes from how fast the edge is swinging over, not from the edge itself
      const rate = Math.abs(e - lastEdge) / Math.max(dt, 1e-4); lastEdge = e;
      edgeRate += (Math.min(rate, 8) - edgeRate) * Math.min(1, dt / 0.12);
      const pump = smooth01(edgeRate / 3) * sp * (1 - k);
      // (P8) the edge change: carveRightTransition / carveLeftTransition, low and back over the heels, toward the new edge
      if (pump > 0.01) { mixP(sampleTable(e >= 0 ? RIDE_DATA.toToe : RIDE_DATA.toHeel, pump, _cv), pump * 0.85); want.squash += 0.05 * pump; }
      if (V) {
        // (B0, PLAN_REV.md 6.3) the take-off edge's ring (the edge over the last EDGE_FOR s on the snow) and the calm ride
        edgeE[edgeI] = e; edgeT[edgeI] = dt; edgeI = (edgeI + 1) % EDGE_RING; if (edgeN < EDGE_RING) edgeN++;
        const calm = Math.abs(s.steer || 0) < 0.3 && k < 0.1 && !s.zone && !(s.set && s.set.zone) && !s.speedCheck && landT > 1.0;
        calmFor = calm ? calmFor + dt : 0; X.calmFor = calmFor; X.carveK = k;
        if (XN.ride) for (let i = 0; i < XN.ride; i++) XH.ride[i](dt, s, X);
      }
      // (P8) the ride never locks: DefaultStraight's breathing (the spine folding and the hips sinking over 2.9 s) and
      // IdleArmSwing's arms (2.8 s), fading out as the carve takes over
      const calm = 1 - Math.max(k, pump);
      if (calm > 0.01) {
        sampleLoop(RIDE_DATA.breath, time, _br); want.bend += 0.45 * _br[0] * calm; want.lean += 0.55 * _br[0] * calm; want.hipY += _br[1] * calm;
        sampleLoop(RIDE_DATA.armSwing, time, _sw);
        want.hLx += _sw[0][0] * calm; want.hLy += _sw[0][1] * calm; want.hLz += _sw[0][2] * calm;
        want.hRx += _sw[1][0] * calm; want.hRy += _sw[1][1] * calm; want.hRz += _sw[1][2] * calm;
      }
      if (k > 0.2) phase = 'carve';
      // the wind-up: the duck's charge, the finger's pull, a pop kept for the lip, the gold zone
      const charge = s.set && s.set.charge ? s.set.charge : 0;
      const wind = Math.max(charge, s.duck || s.popPrep ? 1 : 0, (s.pull || 0) * 0.9, s.armed ? 1 : 0, s.zone ? 0.35 : 0);
      if (wind > 0.02) { mix(POSES.WINDUP, smooth01(wind)); phase = 'windup'; }
      // the slash
      // (P11) Shredders' ridingSkidRight (toe) / ridingSkidLeft (heel) at their deepest, on the edge the slash turns on
      // (step 10) the speed check holds the same skid on its edge for as long as it lasts (the sim's checkT, up to
      // 1.2 s with the thumb kept down), in and out on its own ease
      if (s.speedCheck) checkSideW = s.speedCheck > 0 ? 1 : -1;
      speedW += ((s.speedCheck ? 1 : 0) - speedW) * Math.min(1, dt / SEQ.CHECK_EASE);
      const sl = slashT < SEQ.SLASH ? Math.sin(Math.PI * Math.min(1, slashT / SEQ.SLASH)) : 0;
      if (speedW > sl && speedW > 0.01) { mixP(checkSideW > 0 ? GD.slashToe : GD.slashHeel, smooth01(speedW)); phase = 'slash'; }
      else if (sl > 0) { mixP(slashSide > 0 ? GD.slashToe : GD.slashHeel, sl); phase = 'slash'; }
      // the landing: absorb, hold, then the STOMP's rebound or the recovery, then the ride
      if (landT < 2) {
        let hold = SEQ.LAND_HOLD[landGrade] ?? SEQ.LAND_HOLD.CLEAN;
        if (vLand && vLand.time && vLand.time.hold) hold = Math.max(0.04, hold + vLand.time.hold);
        if (V && XN.land) for (let i = 0; i < XN.land; i++) XH.land[i](dt, s, X); // (B0)
        // (step 5) a landing off its line (the sim's yawOff: the board's yaw to its travel, + turned left): Shredders'
        // landLeft / landRight over their 0.33 s, by how far off (full at LAND_OFF[1] rad), out over the next 0.3 s
        if (landYaw !== null && Math.abs(landYaw) > LAND_OFF[0]) {
          const w = smooth01((Math.abs(landYaw) - LAND_OFF[0]) / (LAND_OFF[1] - LAND_OFF[0])) * (1 - smooth01((landT - 0.33) / 0.3));
          if (w > 0.001) {
            const tab = (X && X.landTab) || (landYaw > 0 ? GD.landL : GD.landR), x = Math.min(1, landT / 0.33) * (tab.length - 1), i = Math.min(tab.length - 2, Math.floor(x)), f = x - i;
            for (const k in tab[i]) _ld[k] = tab[i][k] + (tab[i + 1][k] - tab[i][k]) * f;
            mixP(_ld, w);
          }
        }
        const sk = landGrade === 'SKETCHY' || landGrade === 'HARD';
        const deep = landGrade === 'STOMPED' ? 1.15 : landGrade === 'HARD' ? 1.2 : 1;
        if (landT < SEQ.LAND_IN + hold) {
          // landStraight, or landStraightDeep for a STOMP or a hard landing; a hop barely folds
          if (!vLand) mix(deep !== 1 ? POSES.LAND_DEEP : POSES.LAND, landGrade === 'HOP' ? 0.45 : 1);
          else {
            // (variants H12) the sub-branch's fold: its own pose or depth, its bottom deltas and hands
            mix(deep !== 1 || vLand.deep ? POSES.LAND_DEEP : POSES.LAND, (landGrade === 'HOP' ? 0.45 : 1) * (vLand.depth ?? 1));
            const sg = vLand.mirror === 'land' ? landSide : 1;
            addP(vLand.pose && vLand.pose.tweak, 1, sg);
            if (vLand.arms) { handTo('L', vLand.arms.L, vLand.arms.w ?? 1); handTo('R', vLand.arms.R, vLand.arms.w ?? 1); }
            headOf(vLand, 1);
          }
          if (landOff > 0 && landYaw === null) { want.twist += landSide * 0.4 * landOff; want.side += landSide * 0.25 * landOff; want.roll += landSide * 0.1 * landOff; want.hipX -= 0.04 * landOff; }
          // (step 5) a sketchy landing: the hands thrown out by Shredders' LandDragLeft / Right, toward the way it slid
          if (sk) { mix(POSES.SKETCHY, 0.75); want.side += 0.25 * Math.sin(landT * 22); mixArms(want, sampleArms(landSide > 0 ? LS.dragR : LS.dragL, landT / LS.dragL.len, false, _h), 0.85); }
          if (sk && V) sloppyVariant(1); // (slice 4, M28)
          // the board's settle is slower on a landing (Shredders' board position +0.3 s)
          setT({ bPitch: 0.3, bYaw: 0.3, bRoll: 0.3, hipY: 0.14 });
          phase = 'land';
        } else {
          const u = landT - SEQ.LAND_IN - hold;
          const noUp = !!(vLand && vLand.noUp); // (slice 4, M27) stomp.low: no rebound pose, straight into the slow rise
          if (landGrade === 'STOMPED' && u < SEQ.STOMP_UP && !noUp) {
            mix(POSES.STOMP_UP, 1); phase = 'stomp';
            // (slice 4, M27) stomp.open: the hands during the rebound
            if (vLand && vLand.up) { const k = smooth01(u / 0.08) * (vLand.up.w ?? 1); handTo('L', vLand.up.L, k); handTo('R', vLand.up.R, k); }
          }
          else {
            const u2 = landGrade === 'STOMPED' && !noUp ? u - SEQ.STOMP_UP : u;
            if (!sk && landGrade !== 'HOP') {
              // (step 5) a clean landing stays low and rises slowly, Shredders' PerfectLanding (the owner's footage: low
              // for 1.0 to 1.3 s, the arms forward and low), then hands back to the ride over LAND_RISE[1]
              const VT = vLand && vLand.time;
              const P = LS.perfect, f = u2 / P.len, w = !VT ? 1 - smooth01((u2 - LAND_RISE[0]) / LAND_RISE[1])
                : 1 - smooth01((u2 - (VT.riseAt ?? LAND_RISE[0])) / (VT.rise ?? LAND_RISE[1]));
              if (w > 0) {
                want.hipY += (seqHip(P, f) - want.hipY) * w * (vLand ? vLand.depth ?? 1 : 1);
                mixArms(want, sampleArms(P, f, false, _h), w);
                want.bend += 0.12 * w * (1 - smooth01(f / 0.5));
                if (vLand) {
                  // (variants H12) the bottom's deltas and the hands fade with the rise
                  addP(vLand.pose && vLand.pose.tweak, w, vLand.mirror === 'land' ? landSide : 1);
                  if (vLand.arms) { handTo('L', vLand.arms.L, (vLand.arms.w ?? 1) * w); handTo('R', vLand.arms.R, (vLand.arms.w ?? 1) * w); }
                  headOf(vLand, w);
                }
                phase = 'recover';
              }
            } else {
              const w = 1 - smooth01(u2 / SEQ.RECOVER);
              if (w > 0) {
                mix(POSES.RECOVER, w);
                if (sk) mixArms(want, sampleArms(landSide > 0 ? LS.dragR : LS.dragL, (landT) / LS.dragL.len, false, _h), 0.85 * w);
                if (sk && V) sloppyVariant(w); // (slice 4, M28)
                phase = 'recover';
              }
            }
          }
          setT({ hipY: 0.18, lean: 0.35, bend: 0.3 });
        }
      }
    } else if (SHP) {
      // ?air=shred, the clean layer: in the air only Shredders' data moves the rider. Their followed pose is the body and
      // board, their arm targets the hands, their hand locks the grip; nothing of ours (pop, spin and flip shapes, grabs,
      // variants, drift, prepare-land, balance, look) runs on top. POSES.AIR only fills the channels their pose has none
      // for (the knees' direction, the head), which their pose then overrides where it can
      mix(POSES.AIR, 1);
      for (const n of SHRED_KEYS) want[n] = SHP[n];
      mixArms(want, convArms(SHP.armL, SHP.armR, _h), 1);
      want.reach = shpLock ? SHP.lockLW : 0; want.reach2 = shpLock ? SHP.lockRW : 0;
      held = null; owed = null; tweakMix.on = false; twoT = 9; twoWas = false; twoWantT = 0; vRel = null; vSet = null;
      info.grab = tr.grab || null;
      phase = shpLock ? 'grab' : 'shred';
    } else {
      // the air: the pop, then the tuck; spins and flips their own shapes; grabs; the reach for the landing
      mix(POSES.AIR, 1);
      // (P7) the arms: Shredders' ArmIdleAir, four keys looping (forward and up, out, back down)
      mixArms(want, sampleArms(SHRED.idle, time / ARM_LOOP.IDLE, true, _h), 1);
      phase = 'air';
      const active = tr.active && tr.active !== 'shifty' ? tr.active : null;
      // (slice 4, M4) the plain air's sub-branch: while nothing turns and no grab is held, out before the landing
      if (V && vAir && !active && !SHP) airVariant(s, outOf(s) * (1 - clamp(ch.x.reach, 0, 1)));
      // (slice 4, M8) the shifty: the board turned under the body by the sim's twist, the chest the other way (its main
      // shape, shifty.std, shown only with variants on: without them the pose animator shows no shifty, as before)
      if (V) {
        const sim = active ? 0 : tr.shifty || 0, simOn = Math.abs(sim) > 1e-3;
        X.shiftyStart = simOn && !shiftyWas; // (B0)
        if (simOn && !shiftyWas) { vShifty = V.pick('shifty', airCtx(s, tr)); vInfo.shifty = V.last.shifty ?? null; vInfo.n = V.n; shHeld = 0; }
        shiftyWas = simOn;
        // (shifty.slow) the turn kept at its peak after the sim's twist comes back; let go by a trick or a grab
        const S = vShifty && vShifty.shifty;
        if (active || ch.x.reach > 0.5) shHeld = 0; else if (S && S.hold && Math.abs(sim) > Math.abs(shHeld)) shHeld = sim;
        const sh = Math.abs(shHeld) > Math.abs(sim) ? shHeld : sim;
        shiftyOn = Math.abs(sh) > 1e-3;
        if (shiftyOn) {
          const k = shOut(s) * (1 - clamp(ch.x.reach, 0, 1));
          if (XN.shifty) { X.shiftyK = k; for (let i = 0; i < XN.shifty; i++) XH.shifty[i](dt, s, tr, sh, X); } // (B0)
          want.bYaw += sh * SHIFTY4.BOARD * (S ? S.board ?? 1 : 1) * k * X.shiftyScale; want.twist -= sh * SHIFTY4.TORSO * (S ? S.torso ?? 1 : 1) * k * X.shiftyScale;
          if (vShifty) { addP(vShifty.pose && vShifty.pose.hold, Math.min(1, Math.abs(sh) / SHIFTY4.AMP) * k); headOf(vShifty, k); }
          phase = 'shifty';
        }
      }
      if (active) {
        trickKind = active; trickSign = tr.sign || trickSign;
        if (active === 'spin') {
          mix(POSES.SPIN, 1); want.twist *= trickSign; want.yaw = RIDE.yaw + (POSES.SPIN.yaw - RIDE.yaw) * trickSign; // (P10: theirs is a spin left; the other way mirrors the hips' turn too)
          want.headY = RIDE.headY + (POSES.SPIN.headY - RIDE.headY) * trickSign;
          // (P7) the arms wrapped with the turn: SpinLeft when the chest turns toward the nose, else SpinRight
          mixArms(want, sampleArms(trickSign > 0 ? SHRED.spinL : SHRED.spinR, time / ARM_LOOP.SPIN, true, _h), 1);
          if (V) {
            X.spinFirst = vLastActive !== 'spin'; if (!xSpun) { xSpun = true; X.spinAfterTakeoff = popT; } // (B0)
            spinVariant(dt, s, tr);
            if (XN.spin) for (let i = 0; i < XN.spin; i++) XH.spin[i](dt, s, tr, X); // (B0)
          }
        }
        else {
          mix(POSES.BALL, 1);
          if (V) flipVariant(s, tr, active); // (slice 4, M6, M7)
          // (slice 2) the lawn dart: while the sim holds the turn open (tr.stretch) the body is POSES.DART; its
          // sub-branch is picked as the stretch starts
          if (tr.stretch) {
            if (!dartWas && V) { vDart = V.pick('dart', airCtx(s, tr)); vInfo.dart = V.last.dart ?? null; vInfo.n = V.n; }
            mix(POSES.DART, 1);
            if (vDart) {
              addP(vDart.pose && vDart.pose.hold, 1);
              if (vDart.arms) { handTo('L', vDart.arms.L, vDart.arms.w ?? 1); handTo('R', vDart.arms.R, vDart.arms.w ?? 1); }
              headOf(vDart, 1);
            }
            phase = 'dart';
          }
        }
        if (phase !== 'dart') phase = active;
      }
      // (slice 2) the stretch's clock (its settle times hold through the tuck after it)
      dartOff = tr.stretch && active ? 0 : dartOff + dt; dartWas = !!tr.stretch && !!active;
      if (V) vLastActive = active;
      if (V && XN.air) for (let i = 0; i < XN.air; i++) XH.air[i](dt, s, tr, active, X); // (B0)
      // the grab: the hand shown (held) changes only once the last one has let go, so a grab switch is a let-go and a
      // new reach, never a jump of the hand between two mounts
      // (slice 2) the sim's grab while it is on (tr.grab is null from its let-go); a grab it has let go stays owed until
      // its hand has been on the board GRAB_SHOWN s, or the landing's own wind-out has started
      const gs = tr.grab && GRABS[tr.grab] ? tr.grab : null;
      if (gs) { if (owed !== gs) { owed = gs; onT = 0; onT2 = 0; } twoWant = !!tr.two; }
      else if (owed && ((onT >= GRAB_SHOWN && (!twoWant || !GRAB_TWO[owed] || onT2 >= GRAB_SHOWN)) || (s.airLeft > 0 && s.airLeft < GRAB_OUT[0] + GRAB_OUT[1]))) { owed = null; twoWant = false; }
      const g = gs || owed;
      if (g && !held) { held = g; grabT = 0; if (V) pickGrab(g, s, tr); }
      if (g && held !== g && ch.x.reach < 0.08) { held = g; grabT = 0; if (V) pickGrab(g, s, tr); }
      // (variants) the sim has let go: a sub-branch's release shape starts (tail.quick)
      if (V && vGrab && vGrab.release && held && g !== held && !vRel) { vRel = vGrab; relT = 0; }
      // (slice 4, M21) the let-go's own sub-branch, when the grab's sub-branch has no release of its own and no other
      // grab is asked: picked once per grab
      if (V && held && !g && !relPicked) {
        relPicked = true;
        if (!vRel) { const r = V.pick('release', airCtx(s, tr)); vInfo.release = V.last.release ?? null; vInfo.n = V.n; if (r) { vRel = r; relT = 0; } }
      }
      if (!g && held && ch.x.reach < 0.02) held = null;
      if (held) {
        grabT += dt;
        const on = g === held;
        mix(POSES.GRAB, on ? 1 : 0.6);
        const GB = GRAB_BODY[held]; // (P12) their body and board for this grab
        // (P12) their grab's body and board wind back out over the last of the air, so the landing does not unwind it
        const gOut = s.airLeft > 0 ? smooth01((s.airLeft - GRAB_OUT[0]) / GRAB_OUT[1]) : 1;
        // (P12) in a spin the hips and chest keep the spin's turn (the grab is the board's and the arms')
        const inSpin = active === 'spin';
        if (GB) mixP(inSpin ? GB.holdSpin : GB.hold, (on ? 1 : 0.6) * gOut);
        // (variants H3) the sub-branch's hold deltas, in over V_IN s as the hand closes on the board; (rule 3) out by the
        // time the main branch's own wind-out starts, so the fitted grab unwinds on its own (the two unwinding together
        // twist the thighs, J9)
        const vIn = vGrab ? smooth01(grabT / V_IN) * smooth01((ch.x.reach - 0.5) / 0.5) : 0, vOut = vGrab ? (s.airLeft > 0 ? smooth01((s.airLeft - GRAB_OUT[0] - GRAB_OUT[1] - V_OUT[0]) / V_OUT[1]) : 1) : 0;
        if (vGrab) { addP(vGrab.pose && vGrab.pose.hold, (on ? 1 : 0.6) * vOut * vIn * vFit); headOf(vGrab, (on ? 1 : 0.6) * vOut * vIn); }
        want.reach = on ? 1 : 0;
        // (slice 4, M9) reach.boardup: the board comes up first, while the hand is still on its way
        if (vReach && vReach.pose && vReach.pose.reach && on) addP(vReach.pose.reach, smooth01(grabT / 0.08) * (1 - smooth01((ch.x.reach - 0.6) / 0.4)) * gOut);
        // the grab hand's side reaches down; the other arm flung out wide (not overhead: the chest is folded, and a hand
        // up along the spine is where the elbow's swing turns over)
        const G = GRABS[held], free = G.hand === 'L' ? 'R' : 'L';
        // (P7) the free arm from the grab's own sequences: its start (the reach), then its held loop, and its tweak1
        // thrown over that once the tweak comes in
        const A = SHRED.grabs[held];
        const st = A.start.len;
        if (grabT < st) sampleArms(A.start, grabT / st, false, _h);
        else sampleArms(A.idle, (grabT - st) / (A.idle.len * 1.1), true, _h);
        mixArms(want, _h, 1, free);
        // (variants H4) the free hand toward the sub-branch's hold, and its swing out and in once a turn
        if (vGrab) {
          const FA = vGrab.arms && vGrab.arms.free;
          if (FA && FA.hold) handTo(free, FA.hold, (FA.w ?? 1) * vIn * vOut);
          if (vGrab.pulse && on) want[`h${free}x`] -= vGrab.pulse.amp * (0.5 - 0.5 * Math.cos(tr.progress || 0)) * vIn * vOut;
        }
        // the grab hand's own target goes down by its mount (the reach then only closes the last few cm onto the board):
        // a hand never sweeps across the body on its way to the board
        const gx = /^heel/.test(G.mount) ? -0.22 : /^toe/.test(G.mount) ? 0.3 : 0.15;
        const gz = /Front$|^nose/.test(G.mount) ? -0.3 : /Back$|^tail/.test(G.mount) ? 0.25 : 0;
        // (slice 3) a cross-body grab (Crail, Seatbelt) brings its hand's own fitted target on the way (G.pre, as a two-hand
        // grab's second hand): the generic one is on the hand's own side of the body, and the reach across from it turns the elbow over (J9)
        if (G.pre) handTo(G.hand, inSpin ? G.preSpin : G.pre, 1);
        else if (G.hand === 'L') { want.hLx = gx; want.hLy = -0.15; want.hLz = Math.min(gz, -0.1); } else { want.hRx = gx; want.hRy = -0.15; want.hRz = Math.max(gz, 0.1); }
        // the tweak, after a third of a second held: the board turns hard
        const tAt = vGrab && vGrab.time && vGrab.time.tweakAt != null ? vGrab.time.tweakAt : 0.35; // (variants H5)
        // (slice 2) a second hand wanted: the tweak winds out first (TWO_UNTWEAK s), and no tweak starts under two hands
        twoWantT = twoWant && GRAB_TWO[held] ? twoWantT + dt : 0;
        const tw = (on ? smooth01(vGrab && vGrab.time ? (grabT - tAt) / (vGrab.time.tweakIn ?? 0.3) : (grabT - 0.35) / 0.3) : 0) * (twoWantT > 0 ? 1 - smooth01(twoWantT / TWO_UNTWEAK) : 1);
        // (the tweak of a grab named for another: its pose, its free arm and its grip, the hand's mount kept)
        const into = CONTROLS.TWEAK_POSE_INTO[held], TB = into ? GRAB_BODY[into] : null, TA = into && SHRED.grabs[into] ? SHRED.grabs[into] : A;
        tweakMix.on = !!(into && TB && tw > 0); tweakMix.held = held; tweakMix.into = into; tweakMix.tw = tw;
        const TG = TB || GB;
        const ts = vGrab ? 1 - vFit * (1 - (vGrab.tweakScale ?? 1)) : 1; // (variants H6) how much of the main branch's tweak is kept (all of it as the contact guard takes the sub-branch out)
        // (slice 3) tweakBody: the share of the main tweak's body and board place kept (0: the sub-branch's tweak end is
        // laid over the fitted hold, whose body fits a board near the hold's own angles)
        const tb = vGrab ? 1 - vFit * (1 - (vGrab.tweakBody ?? 1)) : 1;
        if (TG && (ts !== 1 || tb !== 1)) {
          // (variants H6) the body keeps the fitted tweak (it is what keeps the hand on the board), the board's turn
          // only its share: tweakScale 0 = the sub-branch brings its own board turn
          const T = inSpin ? TG.tweakSpin : TG.tweak, w = tw * gOut;
          if (w > 0) for (const n in T) if (n in want) want[n] += (T[n] - want[n]) * (BOARD_ANG.has(n) ? w * ts * tb : w * tb);
        } else if (TG) mixP(inSpin ? TG.tweakSpin : TG.tweak, tw * gOut); // (P12) toward their tweak's peak, body and board
        else { want.bPitch += G.tweak[0] * tw * ts; want.bYaw += G.tweak[1] * tw * ts; want.bRoll += G.tweak[2] * tw * ts; }
        if (tw > 0) mixArms(want, sampleArms(TA.tweak, (grabT - tAt) / TA.tweak.len, false, _h), tw * 0.85, free);
        if (vGrab && tw > 0) {
          addP(vGrab.pose && vGrab.pose.tweak, tw * vOut * vFit);
          const FA = vGrab.arms && vGrab.arms.free;
          if (FA && FA.tweak) handTo(free, FA.tweak, tw * (FA.w ?? 1) * vOut);
        }
        if (V && XN.grab) {
          // (B0) the grab's facts; vIn / vOut here are the sub-branch timing for any layer (the main branch's vIn and vOut are 0)
          X.grabT = grabT; X.tweakAt = tAt; X.tw = tw; X.gOut = gOut; X.grabOn = on; X.inSpin = inSpin; X.held = held;
          X.vIn = smooth01(grabT / V_IN) * smooth01((ch.x.reach - 0.5) / 0.5); X.vOut = s.airLeft > 0 ? smooth01((s.airLeft - GRAB_OUT[0] - GRAB_OUT[1] - V_OUT[0]) / V_OUT[1]) : 1;
          for (let i = 0; i < XN.grab; i++) XH.grab[i](dt, s, tr, X);
        }
        if (V) X.grabNew = false;
        // (slice 2) the second hand: with the sim's `two` the two-hand grab's own fitted body and board come in over
        // everything above (the first hand stays on its grip), and the other hand goes to its grip by reach2. Out with
        // the hand: both let go together when the sim lets the grab go
        info.grab = on ? held : null; // (slice 2) the grab whose hand is wanted on the board now (tests)
        if (on && ch.x.reach >= 0.97) onT += dt;
        const T2 = GRAB_TWO[held], twoOn = on && twoWant && !!T2 && (twoWas || (ch.x.reach >= TWO_AFTER && tw <= 0.05));
        // (the hand sets off as soon as the first hand has settled; the body and board wait for the tweak to wind out)
        want.reach2 = on && twoWant && !!T2 && (twoWas || ch.x.reach >= TWO_AFTER) ? 1 : 0;
        if (twoOn && ch.x.reach2 >= 0.97) onT2 += dt;
        twoT = twoOn ? (twoWas ? twoT + dt : 0) : 9; twoWas = twoOn;
        if (T2 && (twoOn || ch.x.reach2 > 0.01)) {
          mixP(inSpin ? T2.holdSpin : T2.hold, (twoOn ? smooth01(twoT / TWO_IN) : smooth01(ch.x.reach2)) * gOut);
          handTo(T2.hand, inSpin ? T2.preSpin : T2.pre, 1);
        }
        phase = 'grab';
      } else { want.reach = 0; want.reach2 = 0; tweakMix.on = false; twoT = 9; twoWas = false; twoWantT = 0; }
      // the pop's first moment: up tall, arms overhead
      // (slice 5) getting off a rail (not a spin out) or popping out of a press: the sub-branch's share of the pop
      const vo = railOff ? (tr.active === 'spin' ? null : vOff) : vPo;
      // (slice 4, M1) the pop's own sub-branch, unless slice 5's take-off sub-branch has this pop
      const PV = vPop && !vo ? vPop.pop : null, popUp = SEQ.POP_UP + (PV ? PV.up ?? 0 : 0);
      if (popT < popUp + SEQ.POP_OUT) {
        const w = popT < popUp ? 1 : 1 - smooth01((popT - popUp) / SEQ.POP_OUT);
        mix(POSES.POP, (vo && vo.pop != null ? w * vo.pop : w) * (PV ? PV.w ?? 1 : 1));
        if (PV) {
          // (slice 4, M1) the pop's sub-branch: its early deltas, hand targets and offsets, all out with the pop pose
          if (PV.early) addP(PV.early, w * (1 - smooth01((popT - PV.earlyFor) / EARLY_OUT)));
          handTo('L', PV.L, (PV.aw ?? 1) * w); handTo('R', PV.R, (PV.aw ?? 1) * w);
          handBy('L', PV.dL, w); handBy('R', PV.dR, w);
        }
        if (railOff) {
          // (step 4) a spin out takes RailTakeoffLeft / Right (their spin out starts 0.2 s sooner)
          const k = railOff === 'takeoff' && tr.active === 'spin' ? (tr.sign > 0 ? 'takeoffL' : 'takeoffR') : railOff, Q = RS[k];
          mixArms(want, sampleArms(Q, popT / Math.max(Q.len, 0.1), false, _h), w);
        }
        if (vo) jibHands(vo, w); // (slice 5) its hands over RailTakeoff's
        // the arms lead the pop (Shredders: the leading arm 0.1 s ahead): the front arm and the hips faster
        setT({ hipY: 0.14, hLa: 0.2, hLe: 0.2, hLr: 0.2, bPitch: 0.13, squash: 0.08 });
        if (vo && vo.relax) Object.assign(overT, vo.relax);
        if (w > 0.5) phase = 'pop';
        if (PV) relaxOf(vPop, 'L'); // (slice 4, M1)
      }
      // (slice 2) the lawn dart's settle times, in and for DART_OUT s after it (after the pop's own, which would clear them)
      if (dartOff < DART_OUT) Object.assign(overT, dartOff > 0 ? DART_T_OUT : DART_T);
      // (slice 4, M3) the flip's set-up, over the pop: the arms thrown the flip's way (a backflip's sign is -), or kept in
      if (vSet && vSet.set) {
        setAt += dt;
        const S = vSet.set, w = setAt < S.for ? smooth01(setAt / SET_IN) : 1 - smooth01((setAt - S.for) / SET_OUT), T = trickSign < 0 ? S.back : S.front;
        if (w > 0) { if (T) { handTo('L', T.L, (S.w ?? 1) * w); handTo('R', T.R, (S.w ?? 1) * w); } handBy('L', S.dL, w); handBy('R', S.dR, w); addP(S.pose, w); }
        else if (setAt > S.for) vSet = null;
      }
      if (V && XN.pop) for (let i = 0; i < XN.pop; i++) XH.pop[i](dt, s, tr, X); // (B0)
      if (V) {
        // (variants H13) the grab sub-branch's relax times (after the pop's own, which would clear them)
        if (vReach && held) relaxOf(vReach, GRABS[held].hand === 'L' ? 'R' : 'L'); // (slice 4, M9: before the grab's own, which wins)
        if (vShifty && shiftyOn && shOut(s) >= 1) relaxOf(vShifty, 'L'); // (slice 4, M8: not in the wind-out before the landing)
        if (vGrab && held) relaxOf(vGrab, GRABS[held].hand === 'L' ? 'R' : 'L');
        // (tail.quick) the body opens tall after the let-go, out before the landing like every grab shape
        if (vRel && vRel.release) {
          relT += dt;
          const R = vRel.release, gOut = s.airLeft > 0 ? smooth01((s.airLeft - GRAB_OUT[0]) / GRAB_OUT[1]) : 1;
          const w = (relT < R.time ? smooth01(relT / 0.08) : 1 - smooth01((relT - R.time) / 0.2)) * gOut;
          if (w > 0) {
            addP(R.pose, w); handTo('L', R.L, (R.w ?? 1) * w);
            // (slice 4, M21) the back hand too, PrepareLand's arms (release.set), both arms' settle time
            handTo('R', R.R, (R.w ?? 1) * w);
            if (R.prep) mixArms(want, sampleArms(SHRED.prepLand, 0, false, _h), (R.w ?? 1) * w);
            if (R.relax) for (const n of ARM_CH) overT[n] = R.relax;
          } else if (relT > R.time) vRel = null;
        }
      }
      // the balance drift: each hand circles slowly (a circle never stops, a sway does at its ends), so the figure is
      // never a statue in the air (J12)
      const dc = SHP ? 0 : Math.cos(time * 4.4) * AIR_DRIFT, ds = SHP ? 0 : Math.sin(time * 4.4) * AIR_DRIFT; // (?air=shred: their arm loops move the arms)
      if (!SHP) want.hLy += ds; want.hLx += dc * 0.8; want.hRy += dc; want.hRx -= ds * 0.8; want.twist += 0.05 * Math.sin(time * 1.7);
      // (and the knees: the board breathes under the body, Shredders' indyIdle drift)
      if (!SHP) { want.bY += 0.025 * Math.sin(time * 3.1); want.lean += 0.06 * Math.sin(time * 2.3); }
      // the reach for the landing (not while still turning: the rotation ends before it)
      const left = s.landLeft > 0 ? s.landLeft : s.airLeft;
      const prepFrom = V ? prepPick(s, tr, left, active) : SEQ.PREPLAND; // (slice 4, M25)
      if (!SHP && airTotal >= SEQ.PREPLAND_MIN_AIR && left > 0 && left < prepFrom && !g) { // (?air=shred: their prepare-land poses)
        const w = smooth01(1 - left / prepFrom) * (active ? 0.5 : 1);
        mix(POSES.PREPLAND, w);
        mixArms(want, sampleArms(SHRED.prepLand, 0, false, _h), w); // (P7) PrepareLand's arms
        if (w > 0.5) phase = 'prepland';
      }
      if (V && vPrep && !SHP) prepShape(dt, left, g); // (slice 4, M25)
      if (V && XN.prep) for (let i = 0; i < XN.prep; i++) XH.prep[i](dt, s, tr, left, X); // (B0)
      if (V) X.prepNew = false;
    }
    // ?air=shred: their followed pose is the whole body in the air; our reaction, balance and spotting layers on top of it
    // fought it (the spot snaps the twist and head toward the landing as the body turns past it: the shaking limbs)
    if (!cap && !SHP) responses(dt, s, air, tr);
    if (!SHP) balance(dt, s, air, cap);
    if (SHP) { spotW = 0; spotV = 0; } else if (cap && !s.switch) { groundT = 99; spotW = 0; spotV = 0; } else look(dt, s, air, tr);
    // (variants H14) the sub-branches' head offsets after the look layer, capped
    if (V && !cap && !SHP) { want.headP += clamp(vHeadP, -HEAD_CAP, HEAD_CAP); want.headY += clamp(vHeadY, -HEAD_CAP, HEAD_CAP); }
    for (const n of NAMES) if (want[n] !== undefined) tgt[n] = want[n];
    arcOf(want, tgt);
    // ?air=shred: their follower already moved each part on its own time; our springs only take it up (SHRED_T)
    // (the take-up eases in over the first SHRED_IN s of the air, so the ride's pose hands over without a pop [ours])
    shredFor = SHP && air ? shredFor + dt : 0;
    const shT = SHRED_T + (SHRED_T0 - SHRED_T) * (1 - smooth01(shredFor / SHRED_IN));
    if (SHP && air) { for (const n of SHRED_KEYS) if (!overT[n]) overT[n] = shT; if (!held) for (const n of ARM_CH) overT[n] = shT; }
    // the balance drift on the arcs themselves (an angle never runs into the reach's limits, so the hands keep moving
    // wherever the pose puts them; out of phase between the arms)
    if (air && !cap && !SHP) {
      // (P7: small now: the arms' own motion is Shredders' loops)
      // a spin's wrap and a grab's start are held (SpinStraightLow, startIndy barely move): there the arms keep a little more of the circle
      const dr = trickKind === 'spin' || held ? 3.4 : phase === 'prepland' ? 2.6 : 1;
      tgt.hLa += 0.06 * dr * Math.sin(time * 3.7); tgt.hLe += 0.05 * dr * Math.cos(time * 3.7);
      tgt.hRa += 0.06 * dr * Math.sin(time * 3.3 + 1.3); tgt.hRe += 0.05 * dr * Math.cos(time * 3.3 + 1.3);
    }
    return phase;
  }

  // (P5) the turning take-off, the flip's open, the grab's idle and the touch responses, over whatever the phase set
  function responses(dt, s, air, tr) {
    const sv = s.set;
    // a turning take-off (Shredders' prepareleft / right then takeoffleft / right; TakeoffSettings.TakeoffRotation
    // 60 deg): on a kicker's run a carve winds the shoulders against the spin it powers, and the pop throws them
    // with it
    if (!air && sv && sv.zone && Math.abs(sv.lean || 0) > 1e-3) windSign = Math.sign(sv.lean);
    const lean = !air && sv && sv.zone ? smooth01((Math.abs(sv.lean || 0) - 0.15) / 0.45) : 0;
    // (slice 4, M2) the wind-up's sub-branch: picked when the lean first winds the shoulders in this zone, kept through
    // the pop's throw; cleared on the snow outside a zone
    if (V) {
      X.windStart = lean > 0 && !windWas; // (B0)
      if (lean > 0 && !windWas) { windWas = true; vWind = V.pick('windup', { lean: Math.abs(sv.lean || 0), speed: s.speed }); vInfo.windup = V.last.windup ?? null; vInfo.n = V.n; }
      if (!air && !(sv && sv.zone)) { windWas = false; vWind = null; }
    }
    const WV = vWind ? vWind.wind : null;
    if (V && XN.wind) { X.windLean = lean; X.windSign = windSign; for (let i = 0; i < XN.wind; i++) XH.wind[i](dt, s, X); } // (B0)
    if (lean > 0) { want.twist -= windSign * SEQ.WIND_TWIST * lean * (WV ? WV.scale ?? 1 : 1) * (X ? X.windScale : 1); want.roll += windSign * 0.08 * lean; }
    if (lean > 0 && WV) { handTo('L', WV.L, (WV.aw ?? 1) * lean); handTo('R', WV.R, (WV.aw ?? 1) * lean); if (WV.dy) { want.hLy += WV.dy * lean; want.hRy += WV.dy * lean; } }
    if (air && popT < SEQ.POP_UP + SEQ.POP_OUT && tr.active === 'spin') want.twist += (tr.sign || windSign) * SEQ.THROW_TWIST * (WV ? WV.throw ?? 1 : 1) * (X ? X.throwScale : 1) * (1 - smooth01(popT / (SEQ.POP_UP + SEQ.POP_OUT)));
    // a flip opens out of its ball for its last third (flipcrouch, then flipstretch)
    if (air && tr.active === 'flip' && tr.target > 0) {
      // (Shredders rebuild) theirs holds the tucked FlipInput pose until the land preparation, MinMaxTimeToLand.x = 0.5 s
      // before the ground (JumpSettings), so the ball opens on the air left, not at 62% of the flip
      // A variant's own openAt (their PrepareLand / layout sub-poses, slice 4 M6) still opens it early when it asks to
      const vOpen = vFlip && vFlip.time && vFlip.time.openAt != null ? vFlip.time.openAt : null;
      const byFlip = smooth01(((tr.progress || 0) / tr.target - (vOpen ?? 0.62)) / 0.28);
      const o = SHRED_OPEN ? Math.max(smooth01((SHRED_OPEN - (s.airLeft ?? 1)) / 0.3), vOpen != null ? byFlip : 0) : byFlip;
      if (o > 0) { mix(POSES.AIR, o * 0.8); want.hipY += 0.04 * o; want.squash -= 0.05 * o; }
    }
    // a held grab is never still (indyIdle: four poses over 2.3 s): the board rocks under the hand
    if (air && held && tr.grab === held) {
      const k = smooth01((grabT - 0.2) / 0.3);
      const D = vGrab && vGrab.drift;
      if (!D) { want.bPitch += 0.07 * k * Math.sin(time * 2.7); want.bRoll += 0.06 * k * Math.sin(time * 2.1 + 1); }
      else { const a = D.board ?? 1, p = D.period ?? 1; want.bPitch += 0.07 * k * a * Math.sin(time * 2.7 / p); want.bRoll += 0.06 * k * a * Math.sin(time * 2.1 / p + 1); } // (variants H7)
    }
    // a finger down: the body answers inside two frames (on the snow a dip, in the air the legs set)
    if (flinchT < 0.14) { const f = Math.sin(Math.PI * flinchT / 0.14); want.hipY -= 0.06 * f; want.squash += 0.04 * f; overT.hipY = 0.025; }
    // the push (a drag up): the weight toward the nose
    if (!air && s.push > 0) { const p = clamp(s.push, 0, 1); want.hipZ -= 0.08 * p; want.lean += 0.15 * p; overT.hipZ = 0.04; }
    // a side flick on the snow: the shoulders wind that way, out at once and eased back
    if (!air && flickT < 0.35) { const f = flickT < 0.06 ? Math.sin(Math.PI / 2 * flickT / 0.06) : Math.cos(Math.PI / 2 * (flickT - 0.06) / 0.29); want.twist += flickDir * 0.6 * f; overT.twist = 0.08; }
    // the check: the arms thrown out to the sides and back
    if (checkT < 0.45) { const c = checkT < 0.12 ? smooth01(checkT / 0.12) : 1 - smooth01((checkT - 0.12) / 0.33); want.hLx += 0.15 * c; want.hLy += 0.25 * c; want.hLz -= 0.2 * c; want.hRx -= 0.1 * c; want.hRy += 0.25 * c; want.hRz += 0.2 * c; }
    // a pop held on a wall, a graze: a dip
    if (dipT < 0.3) { const d = Math.sin(Math.PI * dipT / 0.3) * dipK; want.hipY -= 0.07 * d; want.squash += 0.06 * d; }
  }

  // (plan step 3) Shredders' arm balance layer (8050_ArmBalance) on top of every pose's own arms: the hands wander
  // (ArmNoise) on the snow and on rails, rise on a landing or a rail lock (ArmCompression, out over BAL.COMP s), and
  // swing against the figure's turn (ArmRotationCounterLeft / Right, in full at BAL.FULL deg/s: their weight's input
  // is in code we do not have, so that rate is a stand-in). Not on a held grab (the hand is on the board).
  let speedW = 0, checkSideW = 1;
  let balYaw = null, balRate = 0, lockT = 9, lockK = 0, airRun = 0, jibYaw = null, railZoneW = 0, railOff = null, lastCap = null, lastStyle = null;
  const _bn = [0, 0, 0, 0, 0, 0];
  function balance(dt, s, air, cap) {
    lockT += dt; if (air) airRun += dt;
    lastCap = cap; if (cap === 'rail' && s.grind) lastStyle = s.grind.style;
    // the figure's turn: the trick's spin in the air, the body's and the board's own yaw on the snow and the rail
    const y = ch.x.yaw + ch.x.bYaw;
    const own = balYaw === null || dt <= 0 ? 0 : wrapA(y - balYaw) / dt * 180 / Math.PI; balYaw = y;
    // a butter's and a switch-up's turn is the figure's own (the sim's jib spin)
    const jy = s.jibYaw ?? 0, jib = jibYaw === null || dt <= 0 ? 0 : wrapA(jy - jibYaw) / dt * 180 / Math.PI; jibYaw = jy;
    const rate = (air && s.tp ? s.tp.omega || 0 : 0) + own + (Math.abs(jib) < 3000 ? jib : 0);
    balRate += (rate - balRate) * Math.min(1, dt / 0.1);
    if (held) return;
    const add = (o, w) => { want.hLx += o[0] * w; want.hLy += o[1] * w; want.hLz += o[2] * w; want.hRx += o[3] * w; want.hRy += o[4] * w; want.hRz += o[5] * w; };
    const turn = clamp(balRate / BAL.FULL, -1, 1);
    if (turn > 0) add(AB.left, smooth01(turn)); else if (turn < 0) add(AB.right, smooth01(-turn));
    const comp = Math.max(landT < BAL.COMP ? 1 - smooth01(landT / BAL.COMP) : 0, cap === 'rail' && lockT < BAL.COMP ? 1 - smooth01(lockT / BAL.COMP) : 0);
    if (comp > 0) add(AB.compression, comp);
    if (!air) {
      const n = AB.noise, x = (time / AB.loop % 1) * n.length, i = Math.floor(x), f = smooth01(x - i), a = n[i], b = n[(i + 1) % n.length];
      for (let k = 0; k < 6; k++) _bn[k] = a[k] + (b[k] - a[k]) * f;
      // (slice 5) a jib sub-branch's share of the noise (idle.amp), eased
      if (V) jibNoise += (jibNoiseTo - jibNoise) * Math.min(1, dt / 0.25);
      add(_bn, V ? BAL.NOISE * jibNoise : BAL.NOISE);
    }
  }

  // the look: the head (and on a switch line the chest) turned onto the travel. The travel in the figure's space is the
  // pivot's rotation undone from the holder's forward; the hips' yaw (which no look moves) is read off the last solved
  // pose, and the spine's twist and the head's yaw add on it (both turn about the figure's up).
  const _hp = [0, 0, 0], _hq = [0, 0, 0, 1], _f = [0, 0, 0], _iq = [0, 0, 0, 1], _d = [0, 0, 0];
  const wrapA = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  function look(dt, s, air, tr) {
    groundT = air ? 0 : groundT + dt;
    const tp = s.tp;
    const om = air && tp ? tp.omega || 0 : 0;
    if (Math.abs(om) > 30) lastDir = om > 0 ? 1 : -1;
    const flip = air && tr.active === 'flip';
    let w = 0, extra = 0;
    lookOk = false;
    if (tp && tp.q) {
      riderWorld(mine, 'hips', _hp, _hq); qrot(_hq, [0, 0, -1], _f);
      qinv(tp.q, _iq); qrot(_iq, [0, 0, -1], _d);
      const horiz = Math.hypot(_d[0], _d[2]);
      const hipsYaw = Math.atan2(-_f[2], _f[0]), travelYaw = Math.atan2(-_d[2], _d[0]);
      const D = wrapA(travelYaw - hipsYaw);
      // the head's yaw is not quite the sum (the spine's lean and bend tip the axes): what the last pose's head shows
      // against the sum its channels asked, taken off the ask
      riderWorld(mine, 'head', _hp, _hq); qrot(_hq, [0, 0, -1], _f);
      // (rail fix, rails only: on a rail the figure leans far over the board, the head's facing is near vertical and its yaw read is noise,
      // which swung a switch rider's look round to the nose; the residual is only read off a head that faces out, and capped)
      const fh = Math.hypot(_f[0], _f[2]), onRail = s.mode === 'GRIND';
      const raw = first || (onRail && fh < 0.6) ? 0 : wrapA(Math.atan2(-_f[2], _f[0]) - hipsYaw - (ch.x.twist + shownHeadY));
      const resid = onRail ? clamp(raw, -LOOK.RESID_MAX, LOOK.RESID_MAX) : raw;
      lookD = D; lookR = resid; lookOk = true;
      // (the head's turn is read about the chest's facing, so a look behind goes round over the shoulder, never across the back)
      extra = wrapA(D - want.twist - resid) - want.headY;
      const last = air && s.airLeft > 0 && s.airLeft < LOOK.LAST;
      if (air) {
        if (flip) w = last ? 1 : 0;
        else if (last) w = 1;
        else w = (Math.abs(D) < LOOK.CONE || (s.switch && !tr.active)) && Math.abs(om) < LOOK.OMEGA_MAX && horiz > 0.5 ? 1 : 0; // (a switch air with no trick keeps the switch look: it used to snap back to the nose off the lip)
      } else w = s.switch || groundT < LOOK.AFTER ? 1 : 0;
      if (horiz < 0.3) w = 0;
    }
    // the spot's own weight, critically damped (faster in the air: a spot is a snap)
    const T = air ? 0.08 : 0.25, k = 4.7 / T;
    const steps = Math.max(1, Math.ceil(dt * 240)), h = dt / steps;
    for (let i = 0; i < steps; i++) { spotV += (k * k * (w - spotW) - 2 * k * spotV) * h; spotW += spotV * h; }
    spotW = clamp(spotW, 0, 1);
    // a spin not spotting: the head leads the turn
    const spinning = air && !flip && smooth01((Math.abs(om) - 150) / 200);
    if (spinning) want.headY += (-lastDir * LOOK.LEAD - (want.headY - RIDE.headY)) * spinning * (1 - spotW);
    if (spotW < 1e-3) return;
    const open = Math.abs(extra) > LOOK.OPEN_FROM && !flip && !(air && tr.grab) ? Math.sign(extra) * LOOK.OPEN : 0;
    want.twist += open * spotW;
    want.headY = clamp(want.headY + (extra - open) * spotW, -LOOK.HEAD_MAX, LOOK.HEAD_MAX);
  }
  // The head look (LOOK.AIM): after the solve, the head aimed in the body's frame and written against the chest.
  const _cq = [0, 0, 0, 1], _cu = [0, 0, 0], _wq = [0, 0, 0, 1], _lq = [0, 0, 0, 1], _pq = [0, 0, 0, 1], _qa = [0, 0, 0, 1], _qb = [0, 0, 0, 1];
  const shownHead = [0, 0, 0, 1];
  let aimW = 0, aimV = 0, aimHas = false;
  function headLook(dt, s, air, tr, cap) {
    // the poses that tuck or throw the head on purpose keep it (a flip's, cork's or rodeo's ball until the landing's
    // spot; the pipe's lip; a hit's stagger)
    const tucked = (air && tr.active && tr.active !== 'spin' && !(s.airLeft > 0 && s.airLeft < LOOK.LAST)) || cap === 'lip' || cap === 'hit';
    const to = POSEANIM.HEAD_LOOK && !tucked && !(air && tr.shred) ? LOOK.AIM : 0; // (?air=shred: their pose holds the head)
    if (first) { aimW = to; aimV = 0; } else {
      const k = 4.7 / LOOK.AIM_T, steps = Math.max(1, Math.ceil(dt * 240)), h = dt / steps;
      for (let i = 0; i < steps; i++) { aimV += (k * k * (to - aimW) - 2 * k * aimV) * h; aimW += aimV * h; }
      aimW = clamp(aimW, 0, 1);
    }
    if (aimW < 1e-3) { aimHas = false; return; } // (off: the pose is today's, to the bit)
    mine.getQ('head', _pq);
    riderWorld(mine, 'chest', _hp, _cq); qrot(_cq, [0, 1, 0], _cu);
    riderWorld(mine, 'hips', _hp, _hq); qrot(_hq, [0, 0, -1], _f);
    // the yaw the channels ask (what look() steers: the hips' facing, the spine's twist and the head's turn), about the
    // body's up instead of the folded chest's (where a turn toward the nose came out as a roll onto the shoulder)
    const tilt = Math.acos(clamp(_cu[1], -1, 1)) * 180 / Math.PI;
    // (a folded chest faces the toes more, so the head turns further down the board to keep its line: Shredders' head
    // stays within about 35 deg of the travel; not while a spot already aims it on the travel)
    const lead = ch.x.headY * LOOK.YAW_FOLD * tilt * (1 - spotW);
    const az = Math.atan2(-_f[2], _f[0]) + ch.x.twist + clamp(ch.x.headY + lead, -LOOK.HEAD_MAX, LOOK.HEAD_MAX);
    const el = -clamp(LOOK.PITCH + LOOK.PITCH_FOLD * tilt, 0, LOOK.PITCH_MAX) * Math.PI / 180;
    qaxis(0, 1, 0, az - Math.PI / 2, _qa); qaxis(1, 0, 0, el, _qb); qmul(_qa, _qb, _wq);
    qinv(_cq, _qa); qmul(_qa, _wq, _lq);
    // the neck's reach: past it the head goes with the chest
    if (_lq[3] < 0) { _lq[0] = -_lq[0]; _lq[1] = -_lq[1]; _lq[2] = -_lq[2]; _lq[3] = -_lq[3]; }
    if (2 * Math.acos(Math.min(1, _lq[3])) > LOOK.NECK_MAX) {
      const k = Math.sin(LOOK.NECK_MAX / 2) / (Math.hypot(_lq[0], _lq[1], _lq[2]) || 1);
      _lq[0] *= k; _lq[1] *= k; _lq[2] *= k; _lq[3] = Math.cos(LOOK.NECK_MAX / 2);
    }
    qnlerp(_pq, _lq, aimW);
    // the head on the chest never turns faster than HEAD_RATE (the chest folding under a head that holds its line)
    if (aimHas && !first) {
      const max = LOOK.HEAD_RATE * Math.PI / 180 * Math.max(dt, s.rdt ?? 0);
      const d = Math.abs(shownHead[0] * _pq[0] + shownHead[1] * _pq[1] + shownHead[2] * _pq[2] + shownHead[3] * _pq[3]);
      const ang = 2 * Math.acos(Math.min(1, d));
      if (ang > max) { qnlerp(shownHead, _pq, max / ang); _pq[0] = shownHead[0]; _pq[1] = shownHead[1]; _pq[2] = shownHead[2]; _pq[3] = shownHead[3]; }
    }
    shownHead[0] = _pq[0]; shownHead[1] = _pq[1]; shownHead[2] = _pq[2]; shownHead[3] = _pq[3]; aimHas = true;
    mine.setQ('head', _pq[0], _pq[1], _pq[2], _pq[3]);
  }
  /** After the springs: the spot holds the head on the travel against where the chest actually is (a look-at, not a
   * spring chasing a moving target), by the spot's weight. Returns the head yaw to show. */
  function lookHead() {
    if (!lookOk || spotW < 1e-3) return ch.x.headY;
    const on = clamp(wrapA(lookD - ch.x.twist - lookR), -LOOK.HEAD_MAX, LOOK.HEAD_MAX);
    return ch.x.headY + (on - ch.x.headY) * spotW;
  }

  // (variants H8) the spin's sub-branch: picked at the spin's first frame, kept for the whole spin; spin.open turns into
  // spin.tight over V_SWAP s when the spin grows to 720 (a condition, not a new roll). Out with the grab's wind-out
  // before the landing, and under a held grab (the grab owns the shape there)
  function spinVariant(dt, s, tr) {
    if (vLastActive !== 'spin') { vSpin = V.pick('spin', airCtx(s, tr)); vSpinFrom = null; vSpinX = 1; vInfo.spin = V.last.spin ?? null; vInfo.n = V.n; }
    if (vSpin && vSpin.id === 'spin.open' && (tr.target || 0) * DEGR >= 720 - 1e-6) {
      const t = V.spec('spin', 'spin.tight');
      if (t) { vSpinFrom = vSpin; vSpin = t; vSpinX = 0; V.note('spin', t.id); vInfo.spin = t.id; }
    }
    vSpinX = Math.min(1, vSpinX + dt / V_SWAP);
    const gOut = s.airLeft > 0 ? smooth01((s.airLeft - GRAB_OUT[0]) / GRAB_OUT[1]) : 1;
    const k = gOut * (1 - clamp(ch.x.reach, 0, 1)), x = smooth01(vSpinX);
    const one = (v, w) => {
      if (!v || w <= 0) return;
      addP(v.pose && v.pose.hold, w, trickSign);
      if (v.arms) { handTo('L', v.arms.L, (v.arms.w ?? 1) * w); handTo('R', v.arms.R, (v.arms.w ?? 1) * w); }
      headOf(v, w);
      // (slice 4, M5) spin.counter: its deltas at the spin's start, out by `to` of the turn
      if (v.early && tr.target > 0) {
        const E = v.early, e = w * (1 - smooth01((tr.progress || 0) / tr.target / E.to)), hw = (E.w ?? 1) * e;
        addP(E.pose, e, trickSign);
        if (trickSign > 0) { handTo('L', E.L, hw); handTo('R', E.R, hw); } else { handToM('R', E.L, hw); handToM('L', E.R, hw); }
      }
    };
    if (vSpinFrom && x < 1) one(vSpinFrom, k * (1 - x));
    one(vSpin, k * x);
  }
  /** (variants H11) the landing's group: clean (PERFECT, CLEAN, GOOD), stomp, sloppy (SKETCHY, HARD), hop */
  const landGroup = (g) => (g === 'STOMPED' ? 'stomp' : g === 'SKETCHY' || g === 'HARD' ? 'sloppy' : g === 'HOP' ? 'hop' : 'clean');
  function pickLand(e) {
    const grp = landGroup(landGrade);
    vPop = null; // (slice 4) a pop's sub-branch never outlives its air (an air with no take-off event shows the main pop)
    const ctx = { air: e.airTime ?? airTotal, drop: e.drop, impact: e.impact, off: e.e, after: trickKind, steer: lastSteer, grade: landGrade, speed: e.speed,
      yawErr: Math.abs(e.yawOff || 0) * DEGR }; // (slice 4, M28: the landing's yaw off its travel, deg)
    vLand = V.pick(`land.${grp}`, ctx);
    vInfo.land = V.last[`land.${grp}`] ?? null; vInfo.n = V.n;
  }

  const api = {
    pose,
    legacy,
    get grabState() { return legacy.grabState; },
    get mirrored() { return !POSEANIM.ON && legacy.mirrored; },
    get flow() { return legacy.flow; },
    get trick() { return legacy.trick; },
    get swapping() { return !POSEANIM.ON && legacy.swapping; },
    get carveOut() { return legacy.carveOut; },
    clips: () => legacy.clips(),
    /** The figure's own squash (+) and stretch (-) for riderFrame's holder, 0 when the old pose shows. */
    get figureSquash() { return POSEANIM.ON ? ch.x.squash * (1 - legacyW) : 0; },
    get info() { return info; },
    get switch() { return legacy.switch; },
    event(e) {
      legacy.event(e);
      if (V && e.type === 'respawn') reset4(); // (slice 4)
      if (X && (e.type === 'takeoff' || e.type === 'respawn')) xTakeoff(e.type === 'respawn'); // (B0)
      switch (e.type) {
        case 'takeoff':
          airTotal = e.air || 0; airRun = 0;
          // (step 4) off a rail: RailTakeoff's arms (both hands high), a press's own nollie / ollie off its end
          railOff = lastCap === 'rail' ? (lastStyle === 'nosepress' ? 'noseTakeoff' : lastStyle === 'tailpress' ? 'tailTakeoff' : 'takeoff') : null;
          if (V) {
            // (slice 5) getting off a rail: a pick for the plain take-off (a press's own take-off and a wall ride's stay as they are); the pop
            // out of a press (butter: the press held a butter spin)
            const off = railOff === 'takeoff' && !onWall, po = lastCap === 'press';
            vOff = off ? V.pick('rail.off', { kind: e.kind, speed: e.speed }) : null; vInfo.railOff = off ? V.last['rail.off'] ?? null : null;
            vPo = po ? V.pick('press.off', { kind: e.kind, speed: e.speed, butter: prButter }) : null; vInfo.pressOff = po ? V.last['press.off'] ?? null : null;
            vInfo.n = V.n;
          }
          landT = 9; trickKind = null;
          if (V) { vGrab = null; vSpin = null; vSpinFrom = null; vSpinX = 1; vRel = null; relT = 9; vLastActive = null; vInfo.grab = null; vInfo.spin = null; vDart = null; vInfo.dart = null; }
          if (V) take4(e); // (slice 4, H1)
          dartOff = 9; dartWas = false; owed = null; onT = 0; onT2 = 0; twoWant = false; twoT = 9; twoWas = false; twoWantT = 0;
          if (e.kind !== 'push') popT = e.kind === 'pop' || e.kind === 'perfect-pop' || e.kind === 'rail-end' ? 0 : 0.05;
          break;
        case 'land':
          if (e.rail) break;
          landT = 0; popT = 9;
          landGrade = e.cased ? 'HARD' : e.stomp === 'STOMPED' ? 'STOMPED' : e.grade || 'CLEAN';
          // (P6) landLeft / landRight: a landing off its line (the judge's error, 0 clean) twists and leans the body
          // toward the way the rotation was going (over-rotated) or the carve
          landOff = clamp(((e.e ?? 0) - 0.08) / 0.5, 0, 1); landYaw = Number.isFinite(e.yawOff) ? e.yawOff : null; landSide = trickKind === 'spin' ? trickSign : (lastEdge >= 0 ? 1 : -1);
          // a hop barely folds: the absorb's depth by air time
          if ((e.airTime ?? airTotal) < 0.35 && landGrade !== 'STOMPED') landGrade = 'HOP';
          if (V) pickLand(e);
          break;
        case 'stomp':
          if (e.late && e.kind === 'STOMPED' && landT < 0.3) {
            const was = landGroup(landGrade);
            landGrade = 'STOMPED';
            if (V && was !== 'stomp') pickLand(e); // (variants H11: the late STOMP changes the group, one re-pick)
          }
          break;
        case 'grind':
          lockT = 0; lockK = smooth01((airRun - RAILSEQ.HOP) / RAILSEQ.DROP);
          if (V) {
            // (slice 5) getting on a rail (not a wall ride): the facts of this lock, kept for the stances' picks on it
            railFacts = { air: airRun, after: trickKind, loose: !!e.loose, miss: e.miss || 0 };
            stStyle = null; vSt = null; vInfo.rail = null;
            const on = e.shape !== 'wall'; onWall = !on;
            vOn = on ? V.pick('rail.on', { ...railFacts, speed: e.speed }) : null; vInfo.railOn = on ? V.last['rail.on'] ?? null : null; vInfo.n = V.n;
          }
          break;
        case 'slash': slashT = 0; slashSide = lastEdge >= 0 ? 1 : -1; break;
        case 'touch': flinchT = 0; break;
        case 'flick-wind': flickT = 0; flickDir = e.dir === 'left' ? 1 : -1; break;
        case 'trick-check': case 'trick-flourish': case 'grab-jam': case 'land-jam': checkT = 0; break;
        case 'pop-held': dipT = 0; dipK = 1; break;
        case 'graze': if (e.how === 'tap' || e.how === 'wire' || e.how === 'roof') { dipT = 0; dipK = 0.8; } break;
        case 'smack': case 'knock-exit': case 'wall': case 'air-hit': hitT = 0; break;
        case 'respawn': landT = 9; popT = 9; hitT = 0.3; ch.reset(arcOf({ ...RIDE })); first = true; if (V) { vGrab = vSpin = vSpinFrom = vLand = vRel = null; vOn = vSt = vOff = vPr = vBu = vPo = null; stStyle = null; prWas = false; } break;
        default: break;
      }
      if (X) {
        // (B0) the land's facts; the calm ride ends on a pump or a slash; then the EXT event hooks, after this
        // animator's own handling (its picks and facts are this event's)
        if (e.type === 'land' && !e.rail) { goodRow = landGrade === 'PERFECT' || landGrade === 'STOMPED' ? goodRow + 1 : 0; xGood = goodRow > 0; }
        if (e.type === 'stomp' && landGrade === 'STOMPED' && !xGood) { goodRow++; xGood = true; }
        if (e.type === 'pump' || e.type === 'slash') calmFor = 0;
        if (XN.event) { xSync(); for (let i = 0; i < XN.event; i++) XH.event[i](e, X); }
      }
    },
    update(dt, s) {
      legacy.update(dt, s);
      if (V) lastSteer = s.steer || 0;
      if (V) X.dt = dt; // (B0)
      time += Math.max(dt, s.rdt ?? 0); popT += dt; flinchT += dt; flickT += dt; checkT += dt; dipT += dt; landT += dt; slashT += dt; hitT += dt;
      const air = s.mode === 'AIR';
      if (air && !wasAir && popT > 1) popT = 0.08; // left the snow without a take-off event (a roll off a lip)
      wasAir = air;
      // where the old animator's shape is the target (P3: read back onto this animator's springs, capture.js)
      const cap = s.lip ? 'lip' : s.mode === 'GRIND' ? (s.grind && s.grind.kind === 'rail' ? 'rail' : 'tow') : s.press ? 'press'
        : s.wallLock ? 'wall' : hitT < SEQ.HIT_HOLD ? 'hit' : null;
      // where its pose itself still shows: ANIM: OLD (every rail stance is Shredders' own now, plan step 2: the old
      // pose's mirrored lipslide and blunts, and its feet swapping into them, no longer take over)
      const fallback = !POSEANIM.ON;
      info.grab = null;
      const phase = director(dt, s, cap);
      if (landGrade === 'HOP' && landT < 1) { /* a hop: half the fold */ }
      // the arms keep real time through hang time (the world slows, the balance does not freeze)
      ch.step(dt, overT, Math.max(dt, s.rdt ?? 0), air ? ARM_CH : null);
      // the legacy cross-fade on its own spring (critically damped, FADE s)
      const w = 4.7 / SEQ.FADE, to = fallback ? 1 : 0;
      const steps = Math.max(1, Math.ceil(dt * 240)), h = dt / steps;
      for (let i = 0; i < steps; i++) { legacyV += (w * w * (to - legacyW) - 2 * w * legacyV) * h; legacyW += legacyV * h; }
      legacyW = clamp(legacyW, 0, 1);
      if (!POSEANIM.ON) legacyW = 1;
      info.phase = fallback ? 'old' : phase; info.legacy = legacyW;
      if (legacyW >= 0.999) { pose.copy(legacy.pose); return; }
      let g = shpLock ? LOCK_L : held ? GRABS[held] : null;
      if (g && tweakMix.on && tweakMix.held === held && g.grip && GRABS[tweakMix.into].grip) {
        const a = g.grip, b = GRABS[tweakMix.into].grip, k = tweakMix.tw, o = gMix.grip;
        gMix.hand = g.hand; gMix.mount = g.mount; gMix.tweak = g.tweak;
        o[0] = a[0] + (b[0] - a[0]) * k; o[1] = a[1] + (b[1] - a[1]) * k; o[2] = a[2] + (b[2] - a[2]) * k; // (the grip moves with the tweak)
        g = gMix;
      }
      const hy = ch.x.headY, hr = LOOK.HEAD_RATE * Math.PI / 180 * Math.max(dt, s.rdt ?? 0);
      // (grab reach) the nod with the turn: the two together never over HEAD_RATE (a whip while the chest folds to a grab)
      const hp = ch.x.headP;
      if (first) { shownHeadY = lookHead(); shownHeadP = hp; } else {
        const dy = clamp(lookHead() - shownHeadY, -hr, hr), dp = hp - shownHeadP, n = Math.hypot(dy, dp), k = n > hr ? hr / n : 1;
        shownHeadY += dy * k; shownHeadP += dp * k;
      }
      ch.x.headY = shownHeadY; ch.x.headP = shownHeadP;
      // (slice 2) the second hand's grip while its reach is in
      const g2 = shpLock ? LOCK_R : held && GRAB_TWO[held] && ch.x.reach2 > 0.01 ? GRAB_TWO[held] : null;
      ch.x.ground = !air; ch.x.pullMax = shpLock ? LOCK_PULL : 0; solvePose(ch.x, mine, g, g2);
      if (shpLock) { // (debug, ?air=shred) how far each hand is from its lock after the solve
        riderWorld(mine, 'handL', _vs, _vq); gripOf(mine, LOCK_L, _vg); const gl = Math.hypot(_vs[0] - _vg[0], _vs[1] - _vg[1], _vs[2] - _vg[2]);
        riderWorld(mine, 'handR', _vs, _vq); gripOf(mine, LOCK_R, _vg); const gr = Math.hypot(_vs[0] - _vg[0], _vs[1] - _vg[1], _vs[2] - _vg[2]);
        info.lockGap = [+gl.toFixed(3), +gr.toFixed(3), +ch.x.reach.toFixed(2), +ch.x.reach2.toFixed(2)];
      } else info.lockGap = null;
      headLook(dt, s, air, s.trick || NO_TRICK, cap);
      // (variants, rule 1: never changes contact) the contact guard: while the sim holds the grab, a sub-branch whose
      // body or board takes the grab hand off the grip (the arm cannot reach) is taken back toward the main branch (its
      // fitted grab) for the rest of this grab, by how far off (not in the wind-out before the landing, which is the main
      // branch's own)
      // (B0, PLAN_REV.md 6.2) the same guard for the port's grab layers (X.extGrabOn), on a fit of their own (extFit)
      const xg = !!(X && X.extGrabOn);
      if ((vGrab || xg) && g && air && s.trick && s.trick.grab === held && ch.x.reach > CONTACT.ON && !(s.airLeft > 0 && s.airLeft < GRAB_OUT[0] + GRAB_OUT[1])) {
        riderWorld(mine, `hand${g.hand}`, _vs, _vq); gripOf(mine, g, _vg);
        const short = Math.hypot(_vs[0] - _vg[0], _vs[1] - _vg[1], _vs[2] - _vg[2]) - CONTACT.OFF - (CONTACT.SLACK[held] || 0);
        if (short > 0 && vGrab) vFit = Math.max(0, vFit - short * CONTACT.GAIN);
        if (short > 0 && xg) { extFit = Math.max(0, extFit - short * CONTACT.GAIN); X.extFit = extFit; }
        if (vGrab) vInfo.fit = vFit;
      }
      ch.x.headY = hy; ch.x.headP = hp;
      limitArms(mine, prev, Math.max(dt, s.rdt ?? 0), first); first = false; prev.copy(mine);
      if (legacyW <= 0.001) { pose.copy(mine); return; }
      blendPose(pose, mine, legacy.pose, legacyW);
      // a blend of two poses lets the feet drift off the bindings: lock them again
      // (the old pose's own stance: mirrored on a lipslide; not while it swaps its feet between the bindings)
      if (!api.swapping) { const m = api.mirrored; ikFootToMount(pose, 'L', m ? 'bindBack' : 'bindFront', 1, 'board'); ikFootToMount(pose, 'R', m ? 'bindFront' : 'bindBack', 1, 'board'); }
    },
  };
  return api;
}

/** deg/s: the most an arm bone turns (the jank guard: a hand target that swings past the shoulder cannot whip the arm) */
export const ARM_RATE = 720;
/** ?air=shred: m the board may move to the locked hands [ours: their FullBodyBipedIK is not decoded] */
const LOCK_PULL = 0.5;
/** ?air=shred: the two hands' locks as grabs for solvePose (grip: their lock, board frame from the centre) */
const LOCK_L = { name: 'lock', hand: 'L', mount: 'toeMid', grip: [0, 0, 0], tweak: [0, 0, 0] }, LOCK_R = { name: 'lock', hand: 'R', mount: 'toeMid', grip: [0, 0, 0], tweak: [0, 0, 0] };
const BOARD_ANG = new Set(['bPitch', 'bYaw', 'bRoll']);
const ANGLES = new Set(['yaw', 'roll', 'twist', 'headY', 'bYaw', 'bRoll', 'bPitch', 'bend', 'lean', 'side', 'headP']);
const ARM_CH = new Set(['hLa', 'hLe', 'hLr', 'hRa', 'hRe', 'hRr']);
const ARM_BONES = ['armL', 'elbowL', 'armR', 'elbowR'];
const _p = [0, 0, 0, 1], _n = [0, 0, 0, 1];
function limitArms(pose, prev, dt, first) {
  if (first || dt <= 0) return;
  const max = ARM_RATE * Math.PI / 180 * dt;
  for (const b of ARM_BONES) {
    prev.getQ(b, _p); pose.getQ(b, _n);
    const d = Math.abs(_p[0] * _n[0] + _p[1] * _n[1] + _p[2] * _n[2] + _p[3] * _n[3]);
    const ang = 2 * Math.acos(Math.min(1, d));
    if (ang <= max) continue;
    qnlerp(_p, _n, max / ang);
    pose.setQ(b, _p[0], _p[1], _p[2], _p[3]);
  }
}
const _vs = [0, 0, 0], _vg = [0, 0, 0], _vq = [0, 0, 0, 1], _jl = [0, 0, 0, 0, 0, 0];
const _arc = { a: 0, e: 0, r: 0 }, _h = [0, 0, 0, 0, 0, 0], _cv = {}, _br = [0, 0], _sw = [];
/** The hands of `p` (hLx..hRz) as arcs (hLa, hLe, hLr, ...) into `o` (default: p itself). */
function arcOf(p, o = p) {
  toArc('L', p.hLx, p.hLy, p.hLz, _arc); o.hLa = _arc.a; o.hLe = _arc.e; o.hLr = _arc.r;
  toArc('R', p.hRx, p.hRy, p.hRz, _arc); o.hRa = _arc.a; o.hRe = _arc.e; o.hRr = _arc.r;
  return o;
}
const _a = [0, 0, 0, 1], _b = [0, 0, 0, 1];
/** out = a nlerp'd toward b by w (rotations), translations lerped. */
function blendPose(out, a, b, w) {
  const nb = out.L.nb;
  for (let i = 0; i < nb; i++) {
    const o = i * 4;
    _a[0] = a.q[o]; _a[1] = a.q[o + 1]; _a[2] = a.q[o + 2]; _a[3] = a.q[o + 3];
    _b[0] = b.q[o]; _b[1] = b.q[o + 1]; _b[2] = b.q[o + 2]; _b[3] = b.q[o + 3];
    qnlerp(_a, _b, w);
    out.q[o] = _a[0]; out.q[o + 1] = _a[1]; out.q[o + 2] = _a[2]; out.q[o + 3] = _a[3];
  }
  for (let i = 0; i < out.t.length; i++) out.t[i] = a.t[i] + (b.t[i] - a.t[i]) * w;
}
