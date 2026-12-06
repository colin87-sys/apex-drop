// The authored key poses (rider animation overhaul, PLAN.md section 3.2): each is a few channel values over RIDE.
// Built for a ~100 to 150 px rider seen from the chase camera: every pose changes the outline (height, arm span across
// the screen = the hands' X, board angle), not just the hips. Numbers are ours; the shapes and their order follow Shredders' study (crouch
// deep, unwind in one short pop, tuck in the air, reach the legs for the snow, absorb low, recover below neutral).
const D = Math.PI / 180;

export const RIDE = {
  hipY: 0.70, hipX: 0, hipZ: 0.02, yaw: 0.35, bend: 0.14, roll: 0,
  twist: 0.15, lean: 0.16, side: 0, headY: 0.75, headP: 0.12,
  // front hand loose out toward the nose, back hand low by the back hip
  hLx: 0.15, hLy: 0.05, hLz: -0.45, hRx: 0.1, hRy: 0.0, hRz: 0.4,
  bPitch: 0, bYaw: 0, bRoll: 0, bY: 0, bX: 0, bZ: 0, knee: 0.15, reach: 0, squash: 0,
};

const P = (o) => ({ ...RIDE, ...o });

export const POSES = {
  RIDE,
  // (P3: Shredders' carve is stretched at full edge, so a held edge rides near the ride's height; the crouch is the
  // pump between edges, index.js)
  // carving on the toe edge: knees driven over the toes, chest low, the front arm out over the nose, the back arm
  // swept behind (the outline tilts and one arm sticks out)
  CARVE_TOE: P({ hipY: 0.67, hipX: 0.07, bend: 0.42, lean: 0.42, twist: 0.35, side: 0.1, hLx: 0.45, hLy: 0.15, hLz: -0.35, hRx: -0.35, hRy: 0.2, hRz: 0.35, knee: 0.05 }),
  // carving on the heel edge: sat back over the heels, chest up, both arms reaching forward over the toes
  CARVE_HEEL: P({ hipY: 0.67, hipX: -0.1, bend: -0.12, lean: 0.12, twist: -0.1, side: -0.1, hLx: 0.45, hLy: 0.25, hLz: -0.25, hRx: 0.42, hRy: 0.25, hRz: 0.25, knee: 0.3, headP: 0.2 }),
  // the wind-up before a pop: as low as the legs go, folded over the knees, both arms swung back and down
  WINDUP: P({ hipY: 0.56, hipX: 0.03, bend: 0.55, lean: 0.75, twist: 0.25, hLx: -0.3, hLy: 0.25, hLz: -0.2, hRx: -0.35, hRy: 0.2, hRz: 0.25, headP: -0.15, squash: 0.14 }),
  // the pop: straight legs, chest up, both arms thrown up over the head, the tail snapped (nose up), the figure
  // stretched tall
  POP: P({ hipY: 0.76, hipX: 0, bend: 0.0, lean: 0.0, twist: 0.05, hLx: 0.35, hLy: 0.75, hLz: -0.25, hRx: -0.3, hRy: 0.75, hRz: 0.25, bPitch: 16 * D, headP: -0.05, squash: -0.04 }),
  // the plain air: knees pulled up (the board comes up to the body), arms wide for balance
  AIR: P({ hipY: 0.72, bend: 0.25, lean: 0.3, twist: 0.1, bY: 0.1, hLx: 0.45, hLy: 0.45, hLz: -0.3, hRx: -0.4, hRy: 0.4, hRz: 0.3, headP: 0.2, knee: 0.1 }),
  // a spin: a tight tuck, arms wrapped across the chest toward the turn (twist sign set by the director)
  SPIN: P({ hipY: 0.74, bend: 0.4, lean: 0.55, twist: 0.6, bY: 0.16, hLx: 0.38, hLy: 0.05, hLz: -0.12, hRx: 0.36, hRy: 0.0, hRz: 0.14, headY: 1.1, headP: 0.1 }),
  // a flip, cork or rodeo: a ball, knees to the chest, hands down by the shins
  BALL: P({ hipY: 0.76, bend: 0.7, lean: 0.9, twist: 0.1, bY: 0.2, hLx: 0.15, hLy: -0.05, hLz: -0.15, hRx: 0.15, hRy: -0.05, hRz: 0.15, headP: 0.45, knee: 0.0 }),
  // a grab: board pulled up to the hand (the director sets the hand and mount; the tweak turns the board)
  GRAB: P({ hipY: 0.74, bend: 0.45, lean: 0.6, twist: 0.2, bY: 0.2, hLx: 0.5, hLy: 0.4, hLz: -0.3, hRx: -0.45, hRy: 0.4, hRz: 0.3, headP: 0.35, reach: 1 }),
  // reaching for the landing: legs extended toward the snow, arms out forward and low
  PREPLAND: P({ hipY: 0.82, hipX: 0.02, bend: 0.2, lean: 0.25, twist: 0.05, bY: 0, hLx: 0.5, hLy: 0.35, hLz: -0.25, hRx: -0.45, hRy: 0.35, hRz: 0.25, headP: 0.3, squash: -0.04 }),
  // the absorb: hips as low as they go, chest folded down, arms flung forward and down, the figure squashed
  LAND: P({ hipY: 0.56, hipX: 0.04, bend: 0.6, lean: 0.85, twist: 0.2, hLx: 0.5, hLy: 0.15, hLz: -0.3, hRx: -0.45, hRy: 0.25, hRz: 0.3, headP: -0.1, squash: 0.3 }),
  // a STOMP's rebound: up tall, chest open, the front fist punched up
  STOMP_UP: P({ hipY: 0.76, bend: 0.0, lean: -0.05, twist: 0.25, hLx: 0.1, hLy: 0.85, hLz: -0.2, hRx: -0.35, hRy: 0.2, hRz: 0.3, headP: -0.2, squash: -0.1 }),
  // a sketchy landing: low and twisted, arms out wide (the director windmills them)
  SKETCHY: P({ hipY: 0.58, hipX: -0.04, bend: 0.3, lean: 0.55, twist: -0.35, side: 0.35, hLx: 0.5, hLy: 0.5, hLz: -0.2, hRx: -0.5, hRy: 0.55, hRz: 0.2, squash: 0.18 }),
  // the recovery: still below neutral (Shredders' recovery pose sits under the ride), arms settling
  RECOVER: P({ hipY: 0.63, bend: 0.3, lean: 0.35, hLx: 0.3, hLy: 0.1, hLz: -0.4, hRx: 0.0, hRy: 0.05, hRz: 0.4 }),
  // a slash: sat way back on the heels, chest up, arms out to the sides
  SLASH: P({ hipY: 0.58, hipX: -0.14, bend: -0.3, lean: 0.05, twist: -0.4, side: -0.2, hLx: 0.5, hLy: 0.4, hLz: -0.2, hRx: -0.45, hRy: 0.4, hRz: 0.3, bYaw: -25 * D, squash: 0.06 }),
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
