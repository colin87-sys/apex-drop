// The authored key poses (rider animation overhaul, PLAN.md section 3.2): each is a few channel values over RIDE.
// Built for a ~100 to 150 px rider seen from the chase camera: every pose changes the outline (height, arm span across
// the screen = the hands' X, board angle), not just the hips. Numbers are ours; the shapes and their order follow Shredders' study (crouch
// deep, unwind in one short pop, tuck in the air, reach the legs for the snow, absorb low, recover below neutral).
import { RIDE_DATA } from './shredRideData.js';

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
  bPitch: 0, bYaw: 0, bRoll: 0, bY: 0, bX: 0, bZ: 0, knee: 0.15, reach: 0, squash: 0,
};

const P = (o) => ({ ...RIDE, ...o });

export const POSES = {
  RIDE,
  // carving (Shredders' CarveLeft / Right, indexed by lean: stretched at full edge, the crouch is the pump between
  // edges, index.js): near the ride's height; on the toe edge knees over the toes, chest low, the front arm out over
  // the nose and the back arm swept behind; on the heel edge sat back, both arms reaching over the toes
  CARVE_TOE: P({ hipY: hipForKnee(62), hipX: 0.07, ...torso(40), twist: 0.35, side: 0.1, hLx: 0.45, hLy: 0.0, hLz: -0.35, hRx: -0.35, hRy: 0.1, hRz: 0.35, knee: 0.05 }),
  CARVE_HEEL: P({ hipY: hipForKnee(62), hipX: -0.1, bend: -0.12, lean: 0.12, twist: -0.1, side: -0.1, hLx: 0.45, hLy: 0.1, hLz: -0.25, hRx: 0.42, hRy: 0.1, hRz: 0.25, knee: 0.3, headP: 0.2 }),
  // preparestraight (its start): knees 101 / 115, torso 61 deg, wrists 13.4 units under the pelvis (down by the knees)
  WINDUP: P({ hipY: hipForKnee(108), hipX: 0.03, ...torso(61), twist: 0.25, hLx: 0.05, hLy: -13.4 * U, hLz: -0.3, hRx: -0.1, hRy: -13.4 * U, hRz: 0.3, headP: -0.25, squash: 0.1 }),
  // olly (its end): knees 38 / 40, torso 19 deg, wrists 8.2 units over the pelvis (swung up), the tail snapped (our
  // legs keep 56 deg: straighter, the back foot leaves its binding when the board pitches)
  POP: P({ hipY: hipForKnee(56) - 0.035, hipX: 0, ...torso(19), twist: 0.05, hLx: 0.35, hLy: 8.2 * U, hLz: -0.3, hRx: -0.3, hRy: 8.2 * U, hRz: 0.3, bPitch: 15 * D, headP: -0.05, squash: -0.06 }),
  // air (0.2 s on): knees 98 / 111 (the board pulled up), torso 57 deg, wrists 2.4 units over the pelvis, elbows bent
  // (the arms spread wider than the clip's, so they clear the folded chest on a phone)
  AIR: P({ hipY: 0.74, ...torso(57), twist: 0.1, bY: 0.74 - hipForKnee(100), hLx: 0.55, hLy: 2.4 * U + 0.08, hLz: -0.42, hRx: -0.5, hRy: 2.4 * U + 0.08, hRz: 0.42, headP: 0.1, headY: 0.85, knee: 0.1 }),
  // spinleft: a tuck, knees 81 / 125, torso 27 deg, arms wrapped across the chest toward the turn
  SPIN: P({ hipY: 0.74, ...torso(27), twist: 0.6, bY: 0.74 - hipForKnee(103), hLx: 0.38, hLy: -0.05, hLz: -0.12, hRx: 0.36, hRy: -0.05, hRz: 0.14, headY: 1.1, headP: 0.1 }),
  // flipcrouchforward: knees 89 to 105, torso 48 to 53 deg, the hands down by the shins
  BALL: P({ hipY: 0.76, ...torso(52), twist: 0.1, bY: 0.76 - hipForKnee(100), hLx: 0.15, hLy: -0.15, hLz: -0.15, hRx: 0.15, hRy: -0.15, hRz: 0.15, headP: 0.45, knee: 0.0 }),
  // a grab (nosegrab: torso 51 deg): the board pulled up to the hand (the director sets the hand and mount)
  GRAB: P({ hipY: 0.74, ...torso(51), twist: 0.2, bY: 0.74 - hipForKnee(104), hLx: 0.5, hLy: 0.2, hLz: -0.3, hRx: -0.45, hRy: 0.2, hRz: 0.3, headP: 0.35, reach: 1 }),
  // prepareland1 (its start, the reach): knees 52 / 64, torso 24 deg, wrists 6.3 units over the pelvis
  PREPLAND: P({ hipY: hipForKnee(58), hipX: 0.02, ...torso(24), twist: 0.05, bY: 0, hLx: 0.5, hLy: 6.3 * U, hLz: -0.25, hRx: -0.45, hRy: 6.3 * U, hRz: 0.25, headP: 0.3, squash: -0.04 }),
  // landStraight: knees 87 to 95, torso 36 then 25 deg, arms nearly straight (elbows 24), wrists 6 units under
  LAND: P({ hipY: hipForKnee(93), hipX: 0.04, ...torso(36), twist: 0.2, hLx: 0.5, hLy: -6.2 * U, hLz: -0.3, hRx: -0.45, hRy: -6.2 * U, hRz: 0.3, headP: -0.1, squash: 0.22 }),
  // landStraightDeep (a STOMP's or a hard landing's absorb): knees 92 / 97, torso 62 to 66 deg, wrists 11 units under
  LAND_DEEP: P({ hipY: hipForKnee(97), hipX: 0.04, ...torso(64), twist: 0.2, hLx: 0.45, hLy: -11 * U, hLz: -0.3, hRx: -0.4, hRy: -11 * U, hRz: 0.3, headP: -0.2, squash: 0.3 }),
  // a STOMP's rebound: up tall, chest open, the front fist punched up
  STOMP_UP: P({ hipY: hipForKnee(42), ...torso(5), twist: 0.25, hLx: 0.1, hLy: 0.6, hLz: -0.2, hRx: -0.35, hRy: 0.1, hRz: 0.3, headP: -0.2, squash: -0.1 }),
  // a sketchy landing: low and twisted, arms out wide (the director windmills them)
  SKETCHY: P({ hipY: hipForKnee(100), hipX: -0.04, ...torso(45), twist: -0.35, side: 0.35, hLx: 0.5, hLy: 0.35, hLz: -0.2, hRx: -0.5, hRy: 0.4, hRz: 0.2, squash: 0.18 }),
  // the recovery (_LandIdle2: 0.80 of the ride's stretch, under it), torso 25 deg, arms settling
  RECOVER: P({ hipY: hipForKnee(75), ...torso(25), hLx: 0.3, hLy: -0.1, hLz: -0.4, hRx: 0.0, hRy: -0.15, hRz: 0.4 }),
  // a slash: sat way back on the heels, chest up, arms out to the sides
  SLASH: P({ hipY: hipForKnee(100), hipX: -0.14, bend: -0.3, lean: 0.05, twist: -0.4, side: -0.2, hLx: 0.5, hLy: 0.3, hLz: -0.2, hRx: -0.45, hRy: 0.3, hRz: 0.3, bYaw: -25 * D, squash: 0.06 }),
};

/** Grab hands and board mounts (the old animator's table), and which way the tweak turns the board. */
export const GRABS = {
  indy: { hand: 'R', mount: 'toeMid', tweak: [0, 0.6, 0] },
  method: { hand: 'L', mount: 'heelMid', tweak: [0.35, 0, -0.5] },
  tail: { hand: 'R', mount: 'toeBack', tweak: [-0.35, 0.3, 0] },
  mute: { hand: 'L', mount: 'toeMid', tweak: [0, -0.5, 0] },
  stalefish: { hand: 'R', mount: 'heelBack', tweak: [0, 0, 0.5] },
  japan: { hand: 'L', mount: 'toeFront', tweak: [0.4, -0.3, 0] },
  melon: { hand: 'L', mount: 'heelMid', tweak: [0, 0, -0.5] },
  nose: { hand: 'L', mount: 'noseTip', tweak: [0.45, 0, 0] },
  rocket: { hand: 'L', mount: 'toeFront', tweak: [0.4, 0, 0] },
};
