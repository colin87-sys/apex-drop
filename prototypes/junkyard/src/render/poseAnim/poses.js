// The authored key poses (rider animation overhaul, PLAN.md section 3.2): each is a few channel values over RIDE.
// Built for a ~100 to 150 px rider seen from the chase camera: every pose changes the outline (height, arm span across
// the screen = the hands' X, board angle), not just the hips. Numbers are ours; the shapes and their order follow Shredders' study (crouch
// deep, unwind in one short pop, tuck in the air, reach the legs for the snow, absorb low, recover below neutral).
import { RIDE_DATA } from './shredRideData.js';
import { GRAB_DATA } from './shredGrabData.js';
import { GRAB_FIT } from './shredGrabFit.js';
import { POSE_DATA as SP } from './shredPoseData.js';
import { GRAB3 } from './shredGrabData3.js';
import { GRAB_TWO_DATA, FLIP_POSE_DATA } from './shredGrabTwoData.js';
import { GRAB_TWO_FIT } from './shredGrabTwoFit.js';

const D = Math.PI / 180;

// P4: the shapes retargeted from Shredders' own clips (pose_metrics.txt, FK on the authored clips): each pose's knee
// bend, torso lean from vertical and wrist height over the pelvis. Our figure's knee bend gives its hips' height
// (KNEE, measured on our legs: 41 deg at 0.84 m, 111 at the leg's floor 0.60); the torso's lean is split 45 / 55
// between the hips' pitch and the spine; a wrist height in their rig units (the ride's pelvis-to-board, 22.4 units,
// is our 0.83 m) is 0.037 m a unit. The arms' spread across the screen (X, Z) stays ours: the clips' metrics do not
// give it.
const KNEE = [[41, 0.84], [58, 0.8], [71, 0.76], [83, 0.72], [88, 0.7], [98, 0.66], [107, 0.62], [111, 0.6]];
/** Our hips' height (m over the board) for a knee bend (deg). */
export function hipForKnee(k) {
  if (k <= KNEE[0][0]) return KNEE[0][1] + (KNEE[0][0] - k) * 0.0015;
  for (let i = 1; i < KNEE.length; i++) if (k <= KNEE[i][0]) { const [a, ya] = KNEE[i - 1], [b, yb] = KNEE[i]; return ya + (yb - ya) * (k - a) / (b - a); }
  return KNEE[KNEE.length - 1][1];
}
const U = 0.037; // m a unit of their rig
/** Torso lean from vertical (deg) -> the hips' pitch and the spine's lean. */
const torso = (deg) => ({ bend: 0.45 * deg * D, lean: 0.55 * deg * D });

// ridingidle: knees 35 / 47, the torso 12.8 deg off vertical, wrists 4.8 units under the pelvis. Tall: the ride is
// the top of the range, every beat below it reads
// (P8) the body and hands now Shredders' ridingidle measured off its skeleton (shredRideData.js): hips 0.82 over the
// board and a little back on the heels, opened 18 deg toward the nose, the torso 13 deg over, the hands at the hips'
// height a forearm out along the board
const R0 = RIDE_DATA.ride;
export const RIDE = {
  hipY: R0.hipY, hipX: R0.hipX, hipZ: R0.hipZ, yaw: R0.yaw, bend: R0.bend, lean: R0.lean, roll: 0,
  twist: R0.twist, side: R0.side, headY: 0.75, headP: 0.12,
  hLx: R0.hLx, hLy: R0.hLy, hLz: R0.hLz, hRx: R0.hRx, hRy: R0.hRy, hRz: R0.hRz,
  bPitch: 0, bYaw: 0, bRoll: 0, bY: 0, bX: 0, bZ: 0, knee: 0.15, reach: 0, reach2: 0, squash: 0,
};

const P = (o) => ({ ...RIDE, ...o });
/** An air pose's body: the hips held at AIR_HIP over the take-off, the board brought up under them to the legs' bend. */
const AIR_HIP = 0.74;
const airBody = (f) => ({ hipY: AIR_HIP, bY: AIR_HIP - f.hipY });

// (Shredders' own) the lawn dart's source pose and its other orientations (see POSES.DART and DART_SHAPES)
const ST = FLIP_POSE_DATA.StallTamdog.poses[0];
const DART_BY = -0.10;
export const POSES = {
  RIDE,
  // carving (Shredders' CarveLeft / Right, indexed by lean: stretched at full edge, the crouch is the pump between
  // edges, index.js): near the ride's height; on the toe edge knees over the toes, chest low, the front arm out over
  // the nose and the back arm swept behind; on the heel edge sat back, both arms reaching over the toes
  CARVE_TOE: P({ hipY: hipForKnee(62), hipX: 0.07, ...torso(40), twist: 0.35, side: 0.1, hLx: 0.45, hLy: 0.0, hLz: -0.35, hRx: -0.35, hRy: 0.1, hRz: 0.35, knee: 0.05 }),
  CARVE_HEEL: P({ hipY: hipForKnee(62), hipX: -0.1, bend: -0.12, lean: 0.12, twist: -0.1, side: -0.1, hLx: 0.45, hLy: 0.1, hLz: -0.25, hRx: 0.42, hRy: 0.1, hRz: 0.25, knee: 0.3, headP: 0.2 }),
  // (P10) the take-off crouch: Shredders' own, at its deepest (shredPoseData.js), squashed
  WINDUP: P({ ...SP.windup, headP: -0.25, squash: 0.1 }), // (P14: their depth now; the squash is the press into the snow before the pop)
  // (P10) the pop, at its tallest: theirs, the hips 6 cm lower and the tail snapped 15 deg (our back leg would lock
  // straight on the wider stance)
  POP: P({ ...SP.pop, hipY: SP.pop.hipY - 0.06, bPitch: 15 * D, headP: -0.05, squash: -0.06 }),
  // (P10) the air: theirs mid-air; the hips stay up, the board comes up to the legs (bY)
  AIR: P({ ...SP.air, ...airBody(SP.air), headP: 0.1, headY: 0.85, knee: 0.1 }),
  // (P10) a spin's tuck: theirs, committed (spinLeftSlow: knees 123, chest 33 deg over; their upright spinleft read as
  // standing in the air)
  SPIN: P({ ...SP.spin, ...airBody(SP.spin), headY: 1.1, headP: 0.1 }),
  // (P10) a flip's ball: theirs
  BALL: P({ ...SP.ball, ...airBody(SP.ball), headP: 0.45, knee: 0.0 }),
  // (slice 2) the lawn dart: a flip held open.
  // (Shredders' own now) their stall of a flip, StallTamdog (shredGrabTwoData.js FLIP_POSE_DATA: the pose their held
  // jump button brings upside down, the largest moment of inertia of any air pose of theirs): the legs long, the hips
  // forward over the toes, the spine arched back 47 deg with the hips level (their split: `arch`), the board flat to
  // the body, the arms down by the sides a forearm out along the board. The board's push away is theirs up to our
  // legs' length (DART_BY: theirs -0.116; at -0.10 our legs are 0.61 of their 0.65 m, and a knee nearer straight
  // snaps, J3). Head, knees and squash are ours (their pose files give no head turn of its own for it).
  // (the clip library's flipstretchforward / flipstretchside, measured since: shredFlipData.js) They are not this move.
  // Their names say the open end of a flip against flipcrouch*, and that is what they hold: knees still bent 75 to 78
  // deg (the ride's 35 to 47, the tuck's 97), the torso 10 to 13 deg forward, the hips 0.70 m over the board (the
  // ride's 0.82): a half-open flip, shorter than the ride. As POSES.DART it leaves head to board at 1.21 m (the dart's
  // floor is 1.30; StallTamdog 1.36). flipstretchside is the same stance swept from 46 deg back to 26 forward.
  // Their code keeps them apart as well: AnimationNames has flipStretchSide / flipStretchForward beside the flipCrouch
  // pair (the flip's own blend) and a separate lawnDart slot after the grabs (TrickState.LawnDart = 30), for which the
  // 215 clips hold no clip of that name. So the dart stays their one long flip pose, StallTamdog, and its sub-branches
  // that pose's other orientations.
  DART: P({ hipY: AIR_HIP, bY: Math.max(DART_BY, ST.body.bY), hipX: ST.body.hipX, hipZ: ST.body.hipZ, bend: ST.arch.bend, lean: ST.arch.lean, yaw: ST.body.yaw, twist: ST.body.twist, side: ST.body.side, roll: 0,
    bPitch: ST.body.bPitch, bYaw: ST.body.bYaw, bRoll: ST.body.bRoll, bX: ST.body.bX, bZ: ST.body.bZ, knee: 0.05,
    hLx: ST.armL[0], hLy: ST.armL[1], hLz: ST.armL[2], hRx: ST.armR[0], hRy: ST.armR[1], hRz: ST.armR[2], headY: 0.75, headP: 0.12, squash: -0.08 }),
  // a grab (nosegrab: torso 51 deg): the board pulled up to the hand (the director sets the hand and mount)
  GRAB: P({ hipY: 0.74, ...torso(51), twist: 0.2, bY: 0.74 - hipForKnee(104), hLx: 0.5, hLy: 0.2, hLz: -0.3, hRx: -0.45, hRy: 0.2, hRz: 0.3, headP: 0.35, reach: 1 }),
  // (P10) reaching for the landing: theirs
  PREPLAND: P({ ...SP.prepland, bY: 0, headP: 0.3, squash: -0.04 }),
  // (P10) the landing's absorb: theirs at its lowest
  LAND: P({ ...SP.land, headP: -0.1, squash: 0.22 }),
  // (P10) a STOMP's or a hard landing's absorb: theirs
  LAND_DEEP: P({ ...SP.landDeep, headP: -0.2, squash: 0.3 }),
  // a STOMP's rebound: up tall, chest open, the front fist punched up
  STOMP_UP: P({ hipY: hipForKnee(42), ...torso(5), twist: 0.25, hLx: 0.1, hLy: 0.6, hLz: -0.2, hRx: -0.35, hRy: 0.1, hRz: 0.3, headP: -0.2, squash: -0.1 }),
  // a sketchy landing: low and twisted, arms out wide (the director windmills them)
  SKETCHY: P({ hipY: hipForKnee(100), hipX: -0.04, ...torso(45), twist: -0.35, side: 0.35, hLx: 0.5, hLy: 0.35, hLz: -0.2, hRx: -0.5, hRy: 0.4, hRz: 0.2, squash: 0.18 }),
  // the recovery (_LandIdle2: 0.80 of the ride's stretch, under it), torso 25 deg, arms settling
  RECOVER: P({ hipY: hipForKnee(75), ...torso(25), hLx: 0.3, hLy: -0.1, hLz: -0.4, hRx: 0.0, hRy: -0.15, hRz: 0.4 }),
  // a slash: sat way back on the heels, chest up, arms out to the sides
  SLASH: P({ hipY: hipForKnee(100), hipX: -0.14, bend: -0.3, lean: 0.05, twist: -0.4, side: -0.2, hLx: 0.5, hLy: 0.3, hLz: -0.2, hRx: -0.45, hRy: 0.3, hRz: 0.3, bYaw: -25 * D, squash: 0.06 }),
};

/**
 * (Shredders' own) The lawn dart's sub-branches (variants.js `dart`), each one of their stall poses in another
 * orientation, as deltas on POSES.DART (the hips' place and turn, the torso, the board's turn; not the board's place)
 * and both arm targets from the hips:
 *   pencil  StallTamdog-Center0: the stall upright, the body straight (no arch), the board rolled 8 deg
 *   arch    StallTamdog-LeanRight0: the stall rolled onto a side (a cork's or a rodeo's): the hips folded 18 deg
 *           under a spine still arched 40, the chest turned 27 deg, the board tipped and rolled 16 deg
 *   reach   StallTamdog-TiltForward0's arms (front hand up and back, back hand forward at the hips) and the turn of
 *           its hips and chest; its board turn (rolled 42 deg, 28 cm aside) is not taken: our legs do not stand on it
 *   star    StallSpin's arms (the stall in a spin: up and wide, their largest moment of inertia, 15.0 / 3.9 / 13.1);
 *           the body stays the dart's
 */
const dartShape = (name, keys, i = 0) => {
  const p = FLIP_POSE_DATA[name].poses[i], hold = {};
  for (const k of keys) { const v = (k === 'bend' || k === 'lean' ? p.arch[k] : p.body[k]) - POSES.DART[k]; if (Math.abs(v) >= 0.005) hold[k] = +v.toFixed(3); }
  return { hold, L: p.armL, R: p.armR, src: name };
};
const DART_KEYS = ['hipX', 'bend', 'lean', 'yaw', 'twist', 'side', 'bPitch', 'bYaw', 'bRoll'];
export const DART_SHAPES = {
  pencil: dartShape('StallTamdog-Center0', DART_KEYS),
  arch: dartShape('StallTamdog-LeanRight0', DART_KEYS),
  reach: dartShape('StallTamdog-TiltForward0', ['yaw', 'twist', 'side']),
  star: dartShape('StallSpin', []),
};

// (P12) each grab's body and board from Shredders' own clip of it (shredGrabData.js), held and at the tweak's peak: the
// hips, spine and chest, and the board's own turn and lift toward the hand (the hands stay the director's: the grab
// hand's reach onto the mount, the free arm's sequences). The hips are held at AIR_HIP, the board keeps its place under them.
const BODY = ['hipX', 'hipY', 'hipZ', 'yaw', 'twist', 'bend', 'lean', 'side', 'bPitch', 'bYaw', 'bRoll', 'bX', 'bY', 'bZ'];
// (the head lifts by as much as their chest folds past our old grab's, so it still looks ahead, not at the board)
const grabBody = (f) => {
  const o = {}; for (const k of BODY) o[k] = f[k];
  o.bY -= f.hipY - AIR_HIP; o.hipY = AIR_HIP;
  // (grab reach) no ankle-gap shift here: gen_shredGrabs.py's hip height already stands our taller ankle over their
  // board (0.235 from the board to our ankle line), so shifting the board down by it again (as P12 did) counted it
  // twice and put the board 7 cm further from the hand
  // (kept within 0.3 rad of the old grab's, so a switch between two grabs never whips the head)
  o.headP = POSES.GRAB.headP + Math.max(-0.3, Math.min(0.3, POSES.GRAB.bend + POSES.GRAB.lean - f.bend - f.lean));
  return o;
};
const HEAD_UP = 0.9; // rad: the most the neck cranes back over a deep fold
export const GRAB_BODY_RAW = Object.fromEntries(Object.entries(GRAB_DATA).map(([g, v]) => [g, { hold: grabBody(v.hold), tweak: grabBody(v.tweak) }]));
// the board and torso fitted to our figure (tools/shredders/fit_grabs.mjs): the grab hand on their grip, the feet on the
// bindings, the legs whole and untwisted
const noTurn = (o) => { const r = { ...o }; delete r.yaw; delete r.twist; delete r.bYaw; return r; };
export const GRAB_BODY = Object.fromEntries(Object.entries(GRAB_BODY_RAW).map(([g, v]) => {
  const hold = { ...v.hold, ...GRAB_FIT[g]?.hold }, tweak = { ...v.tweak, ...GRAB_FIT[g]?.tweak };
  // the head lifts by as much as the fitted torso folds past the old grab's, so it still looks ahead (J35)
  const look = (o) => { o.headP = POSES.GRAB.headP + Math.max(-HEAD_UP, Math.min(0.3, POSES.GRAB.bend + POSES.GRAB.lean - o.bend - o.lean)); return o; };
  look(hold); look(tweak);
  // (in a spin: the spin's own turn of the hips, chest and board kept; the rest fitted for the reach on its own)
  return [g, { hold, tweak, holdSpin: look({ ...noTurn(hold), ...GRAB_FIT[g]?.holdSpin }), tweakSpin: look({ ...noTurn(tweak), ...GRAB_FIT[g]?.tweakSpin }) }];
}));

/** Grab hands and board mounts (the old animator's table), and which way the tweak turns the board. */
export const GRABS = {
  indy: { hand: 'R', mount: 'toeMid', tweak: [0, 0.6, 0] },
  method: { hand: 'L', mount: 'heelMid', tweak: [0.35, 0, -0.5] },
  tail: { hand: 'R', mount: 'tailTip', tweak: [-0.35, 0.3, 0] }, // (P12: their tailgrab holds the tail's tip)
  mute: { hand: 'L', mount: 'toeMid', tweak: [0, -0.5, 0] },
  stalefish: { hand: 'R', mount: 'heelBack', tweak: [0, 0, 0.5] },
  japan: { hand: 'L', mount: 'toeFront', tweak: [0.4, -0.3, 0] },
  melon: { hand: 'L', mount: 'heelMid', tweak: [0, 0, -0.5] },
  nose: { hand: 'L', mount: 'noseTip', tweak: [0.45, 0, 0] },
  rocket: { hand: 'L', mount: 'toeFront', tweak: [0.4, 0, 0] },
  // (slice 3) the two cross-body grabs (shredGrabData3.js); (grabsrc) their grips, bodies and boards now their own, as the eight above
  crail: { hand: 'R', mount: 'noseTip', tweak: [0, 0, 0] },
  seatbelt: { hand: 'L', mount: 'tailTip', tweak: [0, 0, 0] },
};
// (grab reach) each grab hand's target is where Shredders' wrist holds their board (gen_shredGrabs.py: board-frame, from
// its centre), not the generic mount: the hand closes on their grip
for (const [g, v] of Object.entries(GRAB_DATA)) {
  const G = GRABS[g], f = v.hold, s = G?.hand;
  if (G && f['grip' + s + 'x'] !== undefined) G.grip = [f['grip' + s + 'x'], f['grip' + s + 'y'], f['grip' + s + 'z']];
}

/**
 * (slice 2) The two-hand grabs, by the one-hand grab they grow from (AIRFLOW.TWO_HAND_INTO names them): the second hand
 * and where its wrist holds the board (board frame from its centre, as GRABS[g].grip), that hand's own target on the way
 * (pre / preSpin: from the hips, as hLx..hRz), and the body and board fitted so both hands reach with the feet on the
 * bindings (hold; holdSpin inside a spin).
 * (Shredders' own now) Each is Shredders' hold of it, read from their pose files (shredGrabTwoData.js: DoubleHander's
 * `double`, Rocket's `rocket`, Bloodydracula2's `bloody`): the body and board converted to our channels, the second
 * hand's grip where their other hand locks onto the board, its target on the way their start sequence's first key
 * (startRocket) or the free arm of their one-hand grab (the double); then fitted to our figure by tools/shredders/fit_grabs.mjs --two
 * (shredGrabTwoFit.js). The first hand keeps the one-hand grab's grip (Shredders' as well). Do not hand-edit.
 */
// (the double hander's second hand: halfway from where Shredders' one-hand grab leaves that arm free to their start
// sequence's first key, which is already at the board: from the free arm's own place the forearm turns 82 deg on the
// way down (J9), and from the start key the hand lingers on the grip after the first has let go; a tip grab's: the
// start sequence's first key, on its way round the body)
const PRE_FREE = new Set(['double']);
export const GRAB_TWO = Object.fromEntries(Object.entries(GRAB_TWO_FIT).map(([g, f]) => {
  const D = GRAB_TWO_DATA[f.name], st = D.start.keys[0][f.hand === 'L' ? 1 : 2], pre = PRE_FREE.has(f.name) ? st.map((v, i) => +((v + D.free[f.hand][i]) / 2).toFixed(3)) : st;
  // the head lifts by as much as the fitted torso folds past the old grab's, so it still looks ahead (as GRAB_BODY's)
  const look = (o) => ({ ...o, headP: +(POSES.GRAB.headP + Math.max(-HEAD_UP, Math.min(0.3, POSES.GRAB.bend + POSES.GRAB.lean - o.bend - o.lean))).toFixed(3) });
  return [g, { name: f.name, hand: f.hand, grip: f.grip, pre, preSpin: pre, hold: look(f.hold), holdSpin: look(f.holdSpin) }];
}));
// (part Shredders') The BLOODY DRACULA: slice 2's own fitted hold, with the board turned as theirs and the second hand's
// grip most of the way to theirs. Theirs whole (shredGrabTwoData.js `bloody`) turns the hips 46 deg toward the nose and
// the board 27 deg the other way, so the tail comes up behind the back and both hands reach back to it, the front hand
// to its heel side. Our figure does not get there: with the front wrist on their grip the back leg sits on the solver's
// floor (0.352 m) at every share of their turn, and the legs come apart on the way in and out (J3 56 deg a frame, J8
// 0.296 m; fit_grabs.mjs --two --only tail shows it). What our legs do stand on, tried share by share against
// tests/slice2Pose (J3 <= 15, J8 >= 0.34, both wrists within 3 cm, the hands off together):
//   the board's turn   theirs whole in the hold (pitch -0.962, yaw -0.474, roll -0.016: the tail swung 27 deg to the
//                      heel side, where ours swung it 22 deg to the toe side); half of it inside a spin (whole, the
//                      second hand never arrives)
//   the second grip    0.6 of the way from slice 2's (toe side of the tail's tip) to theirs (heel side): past 0.65 the
//                      hands leave apart in a spin, at theirs the hand never arrives in one
//   the hips and chest ours: a quarter of their turn of the hips with the board's whole puts the back leg at 0.332 m
//                      and turns a thigh 28 deg in a frame; half of the whole pose 0.329 m and 33 deg
// BLOODY_SHARE holds those shares; the pose is computed from slice 2's and theirs below.
export const BLOODY_SHARE = { grip: 0.6, board: 1, boardSpin: 0.5 };
const BLOODY_OURS = { grip: [0.09, 0.15, 0.57],
  hold: { hipX: -0.222, hipY: 0.74, hipZ: 0.047, yaw: -0.04, twist: 0.024, bend: 0.565, lean: 0.712, side: 0.385, bPitch: -0.987, bYaw: 0.385, bRoll: -0.045, bX: -0.049, bY: 0.201, bZ: -0.046, headP: -0.037 },
  holdSpin: { hipX: -0.222, hipY: 0.74, hipZ: 0.047, yaw: -0.109, twist: -0.323, bend: 0.601, lean: 0.824, side: -0.113, bPitch: -0.946, bYaw: 0.193, bRoll: 0.032, bX: 0.061, bY: 0.19, bZ: 0.08, headP: -0.185 } };
{
  const T = GRAB_TWO_DATA.bloody, to = (a, b, w) => +(a + (b - a) * w).toFixed(3);
  const board = (o, w) => ({ ...o, bPitch: to(o.bPitch, T.body.bPitch, w), bYaw: to(o.bYaw, T.body.bYaw, w), bRoll: to(o.bRoll, T.body.bRoll, w) });
  GRAB_TWO.tail = { name: 'bloody', hand: 'L', grip: BLOODY_OURS.grip.map((v, i) => to(v, T.gripL[i], BLOODY_SHARE.grip)), pre: [0.19, 0.24, 0.109], preSpin: [0.08, 0.253, 0.142],
    hold: board(BLOODY_OURS.hold, BLOODY_SHARE.board), holdSpin: board(BLOODY_OURS.holdSpin, BLOODY_SHARE.boardSpin) };
}

// (slice 3) Crail and Seatbelt (shredGrabData3.js): one hand of a two-hand grab alone, with Shredders' own free-arm
// sequences. (grabsrc) Their body, board and grip are their own clips now, measured and fitted as the eight one-hand grabs
// above (gen_shredGrabs.py: crail / crailtweak, seatbelt / seatbelttweak; fit_grabs.mjs; GRAB_BODY and GRABS[g].grip). Slice
// 3 lent them a two-hand grab's fitted body (the Rocket's; slice 2's own tail hold, BLOODY_OURS), on which Shredders' own
// tweak ends and free-arm keys put the board through the body (/mnt/project-files/animation-port/CLIPPING-CAUSE.md).
// What they still take from that two-hand grab is their hand's target on the way (G.pre, as its second hand's): the
// generic one is on the hand's own side of the body, and the reach across from it turns the elbow over (J9).
export const GRAB3_TWO = { ...GRAB_TWO, tail: { ...GRAB_TWO.tail, ...BLOODY_OURS } };
for (const [g, v] of Object.entries(GRAB3)) {
  const T = GRAB3_TWO[v.two];
  GRABS[g].pre = T.pre; GRABS[g].preSpin = T.preSpin;
}
// (grabsrc) The Crail's, Seatbelt's and Japan's two tweak ends (variants.js grab.crail / grab.seatbelt / grab.japan:
// crail.tw1, crail.tw2, seatbelt.tw1, seatbelt.tw2, japan.in, japan.out), fitted on their hold as their tweaks are
// (fit_grabs.mjs ENDS: Shredders' change of the board from their hold to the end, BOARD3 `full`, laid on the fitted hold;
// GRAB_FIT[g][end]): the whole pose at the end, the head lifted by the fold as GRAB_BODY's. The sub-branch lays it over
// the hold (tweakBody 0).
export const GRAB_END = {};
for (const [g, e] of [['crail', 'tw1'], ['crail', 'tw2'], ['seatbelt', 'tw1'], ['seatbelt', 'tw2'], ['japan', 'in'], ['japan', 'out']]) {
  const f = GRAB_FIT[g]?.[e]; if (!f) continue;
  const o = { ...GRAB_BODY[g].hold, ...f };
  o.headP = POSES.GRAB.headP + Math.max(-HEAD_UP, Math.min(0.3, POSES.GRAB.bend + POSES.GRAB.lean - o.bend - o.lean));
  GRAB_END[`${g}.${e}`] = o;
}
