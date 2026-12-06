// The authored key poses (rider animation overhaul, PLAN.md section 3.2): each is a few channel values over RIDE.
// Built for a ~100 to 150 px rider seen from the chase camera: every pose changes the outline (height, arm span across
// the screen = the hands' X, board angle), not just the hips. Numbers are ours; the shapes and their order follow Shredders' study (crouch
// deep, unwind in one short pop, tuck in the air, reach the legs for the snow, absorb low, recover below neutral).
import { RIDE_DATA } from './shredRideData.js';
import { POSE_DATA as SP } from './shredPoseData.js';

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
/** An air pose's body: the hips held at AIR_HIP over the take-off, the board brought up under them to the legs' bend. */
const AIR_HIP = 0.74;
// (their air clips turn the hips and chest 19 deg toward the heels; with that our head cannot reach the travel (J35),
// so in the air the hips and chest keep the ride's turn and the rest is theirs)
const airBody = (f, twist) => ({ hipY: AIR_HIP, bY: AIR_HIP - f.hipY, yaw: RIDE.yaw, twist });
/** The head's turn that keeps the look where it was before the hips and chest were theirs (the gaze's tuning, J35):
 * the old pose's hips + chest turn (the ride's yaw and `twist`) and head turn `h`, less theirs. */
const look = (f, twist, h = RIDE.headY) => h - (RIDE.yaw + twist - f.yaw - f.twist);

export const POSES = {
  RIDE,
  // carving (Shredders' CarveLeft / Right, indexed by lean: stretched at full edge, the crouch is the pump between
  // edges, index.js): near the ride's height; on the toe edge knees over the toes, chest low, the front arm out over
  // the nose and the back arm swept behind; on the heel edge sat back, both arms reaching over the toes
  CARVE_TOE: P({ hipY: hipForKnee(62), hipX: 0.07, ...torso(40), twist: 0.35, side: 0.1, hLx: 0.45, hLy: 0.0, hLz: -0.35, hRx: -0.35, hRy: 0.1, hRz: 0.35, knee: 0.05 }),
  CARVE_HEEL: P({ hipY: hipForKnee(62), hipX: -0.1, bend: -0.12, lean: 0.12, twist: -0.1, side: -0.1, hLx: 0.45, hLy: 0.1, hLz: -0.25, hRx: 0.42, hRy: 0.1, hRz: 0.25, knee: 0.3, headP: 0.2 }),
  // (P10) the take-off crouch: Shredders' own, at its deepest (shredPoseData.js), squashed
  WINDUP: P({ ...SP.windup, headY: look(SP.windup, 0.25), headP: -0.25, squash: 0.1 }),
  // (P10) the pop, at its tallest: theirs, the hips 6 cm lower and the tail snapped 15 deg (our back leg would lock
  // straight on the wider stance)
  POP: P({ ...SP.pop, headY: look(SP.pop, 0.05), hipY: SP.pop.hipY - 0.06, bPitch: 15 * D, headP: -0.05, squash: -0.06 }),
  // (P10) the air: theirs mid-air; the hips stay up, the board comes up to the legs (bY)
  AIR: P({ ...SP.air, ...airBody(SP.air, 0.1), headP: 0.1, headY: 0.85, knee: 0.1 }),
  // (P10) a spin's tuck: theirs (upright, the hips turned into the spin, the arms wrapped)
  SPIN: P({ ...SP.spin, ...airBody(SP.spin, SP.spin.twist), yaw: SP.spin.yaw, headY: 1.1, headP: 0.1 }),
  // (P10) a flip's ball: theirs
  BALL: P({ ...SP.ball, ...airBody(SP.ball, 0.1), headP: 0.45, knee: 0.0 }),
  // a grab (nosegrab: torso 51 deg): the board pulled up to the hand (the director sets the hand and mount)
  GRAB: P({ hipY: 0.74, ...torso(51), twist: 0.2, bY: 0.74 - hipForKnee(104), hLx: 0.5, hLy: 0.2, hLz: -0.3, hRx: -0.45, hRy: 0.2, hRz: 0.3, headP: 0.35, reach: 1 }),
  // (P10) reaching for the landing: theirs
  PREPLAND: P({ ...SP.prepland, headY: look(SP.prepland, 0.05), bY: 0, headP: 0.3, squash: -0.04 }),
  // (P10) the landing's absorb: theirs at its lowest
  LAND: P({ ...SP.land, headY: look(SP.land, 0.2), headP: -0.1, squash: 0.22 }),
  // (P10) a STOMP's or a hard landing's absorb: theirs
  LAND_DEEP: P({ ...SP.landDeep, headY: look(SP.landDeep, 0.2), headP: -0.2, squash: 0.3 }),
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
