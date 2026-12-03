// Junkyard Jam: every tuning constant from the build plan (docs-plan/PLAN.md). Units are metres, seconds and
// radians unless a name says otherwise. Park geometry lives in src/park/layout.js; nothing else defines numbers.
// No three.js here: the simulation and the Node tests import this file.

const DEG = Math.PI / 180;
export const KMH = 1 / 3.6; // multiply km/h by this to get m/s

export const SIM = {
  DT: 1 / 120, // fixed simulation step
  MAX_STEPS_PER_FRAME: 12, // never spiral: drop time beyond this (0.1 s)
};

// ---- RIDE ----
export const RIDE = {
  CRUISE: 12,
  SPEED_MIN: 6,
  SPEED_MAX: 26,
  SPEED_FLOOR_KMH: 22, // no rule may drop speed below this
  RELAX: 0.9, // ds/dt = (CRUISE + boost - s) * RELAX + SLOPE_ACCEL * sin(slope)
  SLOPE_ACCEL: 9,
  TURN_RATE: 2.4, // rad/s at steer 1
  TURN_SPEED_REF: 12, // turn rate * clamp(REF / s, MIN, MAX)
  TURN_SCALE_MIN: 0.6,
  TURN_SCALE_MAX: 1.3,
  STEER_FOLLOW: 10, // steer follows the finger at this rate per second
  LEAN_MAX: 32 * DEG, // visual only
  MAGNET_RATE: 0.7, // rad/s
  MAGNET_STEER_MAX: 0.15,
  MAGNET_RANGE: 28,
  MAGNET_CONE: 22 * DEG, // plan 14; tuned so an idle rider finds K6 after K4 (see README)
  EDGE_ASSIST_RANGE: 6,
  GLUE_TIME: 0.22,
  GLUE_HEIGHT: 0.35,
  LEAVE_GROUND_GAP: 0.02,
  POP_UP: 3.0,
  POP_ZONE_LEN: 3.0, // last metres of every kicker
  PERFECT_POP_UP: 4.2,
  PERFECT_POP_SPEED: 1.05,
  BOX_LOOKAHEAD: 0.35, // s
  BOX_HOP_MIN: 0.45,
  BOX_HOP_MAX: 1.8,
  WALL_TURN_TIME: 0.15,
  WALL_SPEED_MUL: 0.85,
  STUCK_SPEED: 2,
  STUCK_TIME: 1,
  RESPAWN_WIPE: 0.25,
};

// ---- AIR ----
export const AIR = {
  GRAVITY: 15,
  GAP_CARRY_PAST: 1.5, // step 12: a PERFECT POP off K1 or K4 clears the box by this far past its far side
  GAP_CARRY_ABOVE: 0.6, // and this high above its top there
  GAP_CARRY_MAX_GAIN: 4, // m/s: at most this much extra ground speed
  PREDICT_EVERY: 0.25,
  PREDICT_DT: 1 / 60,
  PREDICT_MAX: 4,
  STEER_ACCEL: 4,
  RAIL_MAGNET: 5,
  RAIL_MAGNET_RANGE: 1.6,
  RAIL_LOCK_SIDE: 0.5,
  RAIL_LOCK_ABOVE: 0.4,
  RAIL_LOCK_BELOW: 0.25, // a lock also catches a rider up to this far under the riding line (one step's fall)
  RAIL_LOCK_ANGLE: 50 * DEG, // travel within this of the rail, either way
  RAIL_TARGET_SIDE: 0.8, // wider lock window for the rail a hop-on or gap pop aims at
  RAIL_TARGET_BELOW: 0.7,
  HOOP_MAGNET: 2,
  QP_TRIGGER: 0.4, // fraction of the quarter's height (or a face steeper than QP_STEEP) that launches the rider
  QP_STEEP: 0.8, // rise over run
  QP_LAND_TURN: 40 * DEG, // landing back in a quarter turns the travel this far toward the centre to ride out
  AUTO_LEVEL: 0.15,
  LAND_SNAP: 0.12,
  SLOPPY_COST: 0.25, // speed *= 1 - SLOPPY_COST * e
  PERFECT_E: 0.08,
  PERFECT_EARLY: 0.1,
  PERFECT_SPEED: 1.05,
  CLEAN_E: 0.35,
  QP_MIN_UP: 5,
  QP_RETURN: 1.2,
  STEP_UP: 0.6, // a box edge met in the air this far above the feet is stepped up onto (not in the plan)
};

// ---- GRIND ----
export const GRIND = {
  SAMPLE: 0.5,
  SPEED_MIN: 8,
  SPEED_MAX: 20,
  SLOPE_ACCEL: 6,
  FRICTION: 0.3,
  HOP_ON_RANGE: 5,
  HOP_ON_ANGLE: 25 * DEG,
  HOP_ON_SIDE: 1.5,
  HOP_ON_BETWEEN: 1.0, // step 12: rails on both sides whose distances differ by less than this: the rider is riding between them
  POP_ZONE_TIME: 0.35,
  PERFECT_POP_UP: 5.0,
  PERFECT_POP_SPEED: 1.08,
  EARLY_POP_UP: 3.6,
  END_HOP_UP: 2.5,
  TOW_SPEED: 26,
  TOW_GRAB_RANGE: 3,
  TOW_ACCEL: 20,
  TOW_RELEASE_SPEED: 16,
  TOW_SWING: 2.5,
  TOW_SWING_RATE: 3, // m/s sideways while swinging on the tow
  TOW_RELEASE_AIM: [0, 21], // the rider leaves the tow heading for K1's run-up (not in the plan)
  BERM_GUIDE_Z: 190, // past here an idle rider is steered to the nearer tow gate (replaces the step 4 lap reset)
  BERM_GUIDE_GAIN: 1.6,
  STYLE_LEAN: 0.35, // steer past this on a rail: boardslide (left) or lipslide (right)
  EXCLUDE_TIME: 0.3, // the rail just left cannot be locked again for this long
  GAP_AIM_MAX: 30 * DEG, // a pop toward a gap's next rail turns the launch at most this far toward it
  END_HOP_AWAY: 14 * DEG, // a no-input hop off a gap's first rail turns this far away from the next rail
  HOP_ON_TARGET_S: 0.6, // the auto hop-on aims at this far along the rail
  HOP_ON_MIN_UP: 1.5,
  RIDE_INTO_SIDE: 0.7, // riding along under a low rail this close to its line hops onto it (not in the plan)
};

// ---- Gestures (CSS pixels, milliseconds) ----
export const GESTURE = {
  STEER_PX: 70,
  DEAD_ZONE_PX: 6,
  ANCHOR_FOLLOW_PX: 90,
  TAP_MS: 200,
  TAP_MOVE_PX: 14,
  FLICK_PX: 34,
  FLICK_MS: 150,
  FLICK_REARM_SPEED: 0.2, // px/ms
  HOLD_MS: 200,
  GRAB_DEAD_PX: 16,
  PRESS_PX: 30, // drag down this far below the anchor and keep it there for a press (not in the plan)
  EDGE_GUARD_PX: 20,
};

// ---- Tricks ----
export const TRICK = {
  SAFETY: 0.12,
  HALF_TURN_TIME: 0.34,
  SPIN_END_EARLY: 0.05,
  SPIN_RATE_MIN: 360 * DEG,
  SPIN_RATE_MAX: 640 * DEG,
  SPIN_RATE_HOLD_MAX: 880 * DEG,
  SPIN_RATE_RESCUE: 1000 * DEG,
  SPIN_ADD_WITHIN: 60 * DEG,
  SPIN_MAX_HALVES: 8, // 1440
  SPIN_FLICK_MAX_HALVES: 4,
  SHIFTY_BELOW: 0.2,
  FLIP_MIN: 0.5,
  FLIP_MAX: 1.1,
  CORK_MIN_AIR: 0.7,
  CORK_TILT: 40 * DEG,
  GRAB_BLEND: 0.12,
  TWEAK_AFTER: 0.5,
  SECOND_TRICK_MIN: 0.3,
  SHIFTY_TIME: 0.3, // a quick twist and back (not in the plan)
  HOLD_SPIN_RATE: 760 * DEG, // holding after a spin flick turns at this pace so more half turns fit (not in the plan)
  HOLD_FLIP_TIME: 0.55, // and a held flip takes this long, so a second fits off K6 and the quarters
  AUTO_LEVEL: 0.15, // release any grab this long before the landing
};

// ---- Scoring ----
export const SCORE = {
  SPIN_HALF: 150,
  FLIP: 500,
  CORK_BONUS: 300,
  GRAB: 100,
  GRAB_PER_S: 200,
  TWEAK_MUL: 1.5,
  RAIL_LAND: 100,
  RAIL_PER_S: 300,
  RAIL_NEW_LEAN: 150,
  PRESS_PER_S: 200,
  SHIFTY: 50,
  SLASH: 50,
  BONK: 200,
  BONK_RANGE: 0.9,
  PERFECT_POP_KICKER: 250,
  PERFECT_POP_RAIL: 300,
  ROOF_RIDE: 300,
  CONTAINER_HOP: 500,
  NAMED_GAP: 400,
  BUS_GAP: 1000,
  THREADED: 1500,
  GRADE_PERFECT: 1.5,
  GRADE_SKETCHY: 0.5,
  LINE_OPEN: 2.0,
  MULT_STEP: 0.5,
  MULT_MAX: 8,
  REPEAT_2: 0.5,
  REPEAT_N: 0.25,
  FLOW_PER_POINTS: 80, // 1% per 80 points
  FLOW_DRAIN: 6, // % per second outside a line
  FLOW_TIME: 10,
  FLOW_CRUISE_BOOST: 2,
  FLOW_MUL: 1.25,
};

// ---- Camera ----
export const CAMERA = {
  BLEND: 0.35,
  RIDE: { dist: 5.2, height: 2.3, swing: 0 },
  AIR: { dist: 6.8, height: 3.1, swing: 0, toLanding: 0.35 },
  RAIL: { dist: 6.4, height: 3.0, swing: 25 * DEG, ahead: 8 },
  LOOK_UP: 1.1,
  LOOK_AHEAD: 3.5,
  FOV_LANDSCAPE: 58,
  FOV_PORTRAIT: 84,
  FOV_SPEED_ADD: 8,
  FOV_SPEED_FROM: 12,
  FOV_SPEED_TO: 22,
  POS_HALF_LIFE: 0.18,
  DIR_HALF_LIFE: 0.25,
  MIN_CLEARANCE: 0.6,
  RISE_MAX: 3,
  LAND_DIP: 0.15,
  LAND_DIP_TIME: 0.12,
  NEAR: 0.1,
  FAR: 2600,
  TITLE_RADIUS: 40,
  TITLE_HEIGHT: 18,
};

// ---- Art direction: palette and light (plan, "Art direction") ----
export const PALETTE = {
  snowSun: '#FFFFFF',
  snowAway: '#C9D8FA',
  snowShadow: '#9DB4F0',
  track: '#C3D2F7',
  skyTop: '#1E4FB8',
  skyMid: '#4F86E0',
  skyHorizon: '#CFE3FF',
  sun: '#FFF4D6',
  haze: '#DCE9FF',
  ink: '#1B1F3B',
  concreteLight: '#8C9099',
  concreteDark: '#5B5F6B',
  rust: '#A4532A',
  primerRed: '#B5432F',
  fadedBlue: '#2F6DB5',
  teal: '#1FA6A0',
  craneYellow: '#F2B91E',
  busYellow: '#F5B400',
  pink: '#FF2E88',
  cyan: '#19D3F3',
  lime: '#B6F01E',
  orange: '#FF7A1A',
  hoodie: '#E9DFC8',
  pants: '#23252E',
  beanie: '#E0A12B',
  boots: '#F2F0EA',
  board: '#E5242E',
  cloudShade: '#B9C6F2',
  mountainRock: '#5A6480',
  birchTrunk: '#3A3F52',
  firGreen: '#2E4A46',
};

export const LIGHT = {
  SUN_ELEVATION: 22 * DEG,
  SUN_AZIMUTH: 25 * DEG, // to the LEFT of straight downhill
  SUN_COLOUR: '#FFF1DC',
  SUN_INTENSITY: 3.0,
  HEMI_SKY: '#BFD4FF',
  HEMI_GROUND: '#EEF3FF',
  HEMI_INTENSITY: 0.9,
  FOG_DENSITY: 0.0022,
  PROP_SHADOW: 0.55, // props in shadow: base colour at 55% with a violet shift
  TOON_STEPS: [1.0, 0.72, 0.5],
  OUTLINE_PX: 2.2,
  OUTLINE_RIDER_PX: 2.5,
  OUTLINE_FADE_END: 70,
  SPARKLE_CELL: 0.03,
  SPARKLE_FADE: 30,
  GROOM_SPACING: 0.12,
  GROOM_CONTRAST: 0.06,
};

// ---- Quality tiers and budgets ----
export const QUALITY = {
  // cheapShadow: the snow samples the shadow map with 4 taps (one bilinear texel) instead of 16
  high: { shadowMap: 4096, sparkle: true, particles: 1, riderShadow: 'map', maxPixelRatio: 2, cheapShadow: false },
  medium: { shadowMap: 2048, sparkle: true, particles: 1, riderShadow: 'map', maxPixelRatio: 1.5, cheapShadow: true },
  low: { shadowMap: 1024, sparkle: false, particles: 0.5, riderShadow: 'ellipse', maxPixelRatio: 1.25, cheapShadow: true },
  PIXEL_RATIO_STEP: 0.25,
  SLOW_FRAME_MS: 20,
  SLOW_FOR_S: 2,
};

export const BUDGET = { DRAW_CALLS: 120, TRIANGLES: 250000, DOWNLOAD_MB: 8 };
