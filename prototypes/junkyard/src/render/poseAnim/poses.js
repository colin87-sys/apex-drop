// The authored key poses (rider animation overhaul, PLAN.md section 3.2): each is a few channel values over RIDE.
// Built for a ~100 to 150 px rider seen from the chase camera: every pose changes the outline (height, arm span across
// the screen = the hands' X, board angle), not just the hips. Numbers are ours; the shapes and their order follow Shredders' study (crouch
// deep, unwind in one short pop, tuck in the air, reach the legs for the snow, absorb low, recover below neutral).
import { RIDE_DATA } from './shredRideData.js';
import { GRAB_DATA } from './shredGrabData.js';
import { GRAB_FIT } from './shredGrabFit.js';
import { POSE_DATA as SP } from './shredPoseData.js';
import { GRAB3 } from './shredGrabData3.js';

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
  // (slice 2) the lawn dart: a flip held open. Tall and straight (the legs 0.61 of their 0.65 m), arched back a little,
  // the arms out along the board at shoulder height less 15 cm (ANSWERS.md 1.4; solved and measured, SLICE2-SPEC.md)
  DART: P({ hipY: 0.74, bY: -0.10, hipX: -0.06, hipZ: 0, bend: 0.05, lean: -0.25, yaw: 0.15, twist: 0, side: 0, roll: 0, bPitch: 0, bYaw: 0, bRoll: 0, bX: 0, bZ: 0, knee: 0.05,
    hLx: 0.05, hLy: 0.25, hLz: -0.58, hRx: 0.05, hRy: 0.25, hRz: 0.58, headY: 0.75, headP: -0.10, squash: -0.08 }),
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
 * bindings (hold; holdSpin inside a spin). Fitted on this rig (SLICE2-SPEC.md, verification V5); do not hand-edit.
 */
export const GRAB_TWO = {
  indy: { name: 'double', hand: 'L', grip: [0.13,0.105,-0.4], pre: [-0.035,0.042,-0.07], preSpin: [0.154,0.022,-0.206],
    hold: {hipX:-0.223,hipY:0.74,hipZ:-0.013,yaw:0.423,twist:0.672,bend:0.685,lean:0.835,side:-0.9,bPitch:0.58,bYaw:0.42,bRoll:0.6,bX:0.084,bY:0.29,bZ:0.145,headP:-0.28},
    holdSpin: {hipX:-0.223,hipY:0.74,hipZ:-0.013,yaw:0.463,twist:0.279,bend:0.684,lean:0.836,side:-0.9,bPitch:0.353,bYaw:-0.351,bRoll:0.6,bX:0.088,bY:0.292,bZ:0.049,headP:-0.28} },
  mute: { name: 'double', hand: 'R', grip: [0.13,0.105,0.48], pre: [0.158,0.03,0.148], preSpin: [-0.166,0.072,0.299],
    hold: {hipX:-0.237,hipY:0.74,hipZ:0.09,yaw:-0.263,twist:-0.195,bend:0.75,lean:0.77,side:0.748,bPitch:-0.272,bYaw:0.486,bRoll:0.563,bX:0.018,bY:0.29,bZ:-0.138,headP:-0.28},
    holdSpin: {hipX:-0.237,hipY:0.74,hipZ:0.09,yaw:0.439,twist:-0.399,bend:0.68,lean:0.84,side:0.9,bPitch:-0.451,bYaw:0.489,bRoll:0.6,bX:-0.258,bY:0.29,bZ:-0.252,headP:-0.28} },
  nose: { name: 'rocket', hand: 'R', grip: [0.09,0.15,-0.57], pre: [-0.025,0.241,-0.129], preSpin: [0.008,0.229,-0.13],
    hold: {hipX:-0.136,hipY:0.74,hipZ:-0.024,yaw:0.409,twist:0.259,bend:0.665,lean:0.716,side:0.228,bPitch:0.946,bYaw:0.04,bRoll:0.152,bX:0.141,bY:0.19,bZ:-0.165,headP:-0.141},
    holdSpin: {hipX:-0.136,hipY:0.74,hipZ:-0.024,yaw:0.471,twist:0.299,bend:0.578,lean:0.67,side:0.097,bPitch:0.982,bYaw:-0.039,bRoll:0.183,bX:0.144,bY:0.19,bZ:-0.18,headP:-0.008} },
  tail: { name: 'bloody', hand: 'L', grip: [0.09,0.15,0.57], pre: [0.19,0.24,0.109], preSpin: [0.08,0.253,0.142],
    hold: {hipX:-0.222,hipY:0.74,hipZ:0.047,yaw:-0.04,twist:0.024,bend:0.565,lean:0.712,side:0.385,bPitch:-0.987,bYaw:0.385,bRoll:-0.045,bX:-0.049,bY:0.201,bZ:-0.046,headP:-0.037},
    holdSpin: {hipX:-0.222,hipY:0.74,hipZ:0.047,yaw:-0.109,twist:-0.323,bend:0.601,lean:0.824,side:-0.113,bPitch:-0.946,bYaw:0.193,bRoll:0.032,bX:0.061,bY:0.19,bZ:0.08,headP:-0.185} },
};

// (slice 3) Crail and Seatbelt (shredGrabData3.js): one hand of a two-hand grab alone. The hand and its grip, and the
// two-hand grab's fitted body and board as both the hold and the tweak (the main branch has no board tweak of its own:
// its sub-branches bring Shredders' two tweak ends, variants.js)
for (const [g, v] of Object.entries(GRAB3)) {
  const T = GRAB_TWO[v.two];
  GRABS[g] = { hand: v.hand, mount: v.mount, tweak: [0, 0, 0], grip: v.grip, pre: T.pre, preSpin: T.preSpin };
  GRAB_BODY[g] = { hold: T.hold, tweak: T.hold, holdSpin: T.holdSpin, tweakSpin: T.holdSpin };
}
