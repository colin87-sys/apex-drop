// APEX DROP — Course 2 tuning (plans/terrain-course/PLAN.md, section 7).
//
// Every number here was derived from this game's own speeds, gravity and trick rates (PLAN 2A),
// not copied from the video research: the research supplies the shapes (staircase terrain, a
// speed budget, designed landings, split-and-funnel lanes), the game supplies the numbers.

const DEG = Math.PI / 180;
const g = (deg) => -Math.tan(deg * DEG);

export const C2 = {
  // Terrain pace (R7): multiplier on cruise and accel from the ground's grade
  PACE_PIVOT: -0.23,
  PACE_K: 1.2,
  PACE_MIN: -0.16,
  PACE_MAX: 0.15,
  // Speed ramps up biome by biome within a lap (owner request, PLAN addendum): alpine is the slow opener
  BIOME_RAMP: { alpine: 1.0, canyon: 1.07, chasm: 1.12, sunset: 1.17 },

  // Piece grades (R1): bench, face, landing pitch per biome; deck and carry 13 deg everywhere
  GRADE: {
    alpine: { B: g(6.5), F: g(22), P: g(28) },
    canyon: { B: g(8.5), F: g(25), P: g(31) },
    sunset: { B: g(9), F: g(23), P: g(30) },
  },
  DECK_GRADE: -0.23,
  CARRY_GRADE: -0.23,
  KAPPA_ROLL: { alpine: 0.006, canyon: 0.005, sunset: 0.005 }, // grade change per metre, convex
  KAPPA_COMP: 0.012, // concave
  EDGE_BLEND: 30,
  SCALE_RANGE: [0.6, 1.4],
  JITTER: 0.12,

  // Speed budget (R8, R9)
  V_HOME: { alpine: 52.3, canyon: 64.5, sunset: 63.7, chasm: 75.6 },
  LAP_SPEED_STEP: 4.5,
  LAP_CAP: 2,
  REF_ACCEL: { alpine: 17, canyon: 24, sunset: 24, chasm: 24 },
  REF_DRAG: 8.5,
  START_SPEED: 32,

  // Arcs (R10 to R17)
  G_REF: 28,
  ARC_V_MIN: 0.82, // a slow off-biome rider is carried at 0.82 x vRef: at most 1.22 x the class air
  ARC_V_MAX: 1.3,
  T_CLASS: { S: 0.85, M: 1.15, L: 1.45, XL: 1.75 },
  RAMP_T: {
    S: { alpine: 0.45, canyon: 0.45, sunset: 0.45 },
    M: { alpine: 0.6, canyon: 0.55, sunset: 0.55 },
    L: { alpine: 0.75, canyon: 0.7, sunset: 0.75 },
    XL: { alpine: 0.85, canyon: 0.85, sunset: 0.85 },
  },
  PEAK: { S: [2.0, 3.8], M: [5.0, 6.6], L: [6.8, 8.5], XL: [9.0, 12.0] },
  DELTA_MAX: 16,
  XR_RANGE: [4, 70],
  KICKER_WIDTH: { S: 6, M: 9, L: 9, XL: 12 },
  KICKER_WIDTH_SPLIT: 5.4,
  LAND_TOL: 4,
  KEEPOUT_BEFORE: 8,
  KEEPOUT_AFTER_T: 0.6,
  APRON_T: 1.2,
  FIRST_M_MIN_S: 130,
  ARC_END_MARGIN: 40,
  ARC_END_MARGIN_SMALL: 10, // S and M may land in the last 40 m (the edge blend steepens under them)
  STEP_DOWN: { XL: 'L', L: 'M', M: 'S', S: null },

  // Small pops (R18)
  POP_VY_MAX: 9.0,
  ROLLER_VY: 4.0,
  SIDEHIT_VY: 8.0,
  POP_AIR_MAX: 0.8,

  // Benches and lanes (R20 to R26)
  RAIL_END_T: 0.9,
  BEAT_T: 1.1,
  BENCH_HEAD_T: 0.6,
  LINE_GAP_MIN: 7,
  SPLIT_LANES: [-8.6, 0, 8.6],
  SPLIT_WIDTH_MAX: 5.4,
  SPLIT_T: [2.0, 2.6],
  FUNNEL: { taperT: 0.8, taperMinT: 0.6, throatT: 0.4, hw0: 13.8, hw1: 7, push: 8 }, // push m/s (plus a firm 22 m/s once over the line)

  // Stunts (section 5)
  HOOP: {
    M: { r: 2.2, tube: 0.6, frac: [0.4, 0.55], offset: 3.0, minArcH: 4.1 },
    L: { r: 2.8, tube: 0.8, frac: [0.4, 0.5], offset: 4.5, minArcH: 5.1 },
    XL: { r: 2.8, tube: 0.8, frac: [0.4, 0.5], offset: 4.5, minArcH: 5.1 },
  },
  HOOP_BODY: 0.9,
  HOOP_PASS_IN: 0.3, // pass when d <= r - this
  HOOP_RIM_OUT: 0.4, // rim touch when d <= r + tube + this
  HOOP_CLEAR: 2.4,
  HOOP_ASSIST: { t: 0.4, rate: 3, reach: 1.5 },
  OVER: { frac: [0.2, 0.42], clearS: 1.2, clear: 2.0, pass: 0.3, catchMargin: 1 },
  GLANCE_SPEED: 0.82,
  POINTS: { hoop: 900, hoopOffset: 1500, overLow: 600, overHigh: 1000, combo: 1.5, rimChain3: 1500, rimChain6: 4000 },
  HOOP_REWARD: { boost: 0.18, apex: 0.1, landSpeed: 4, mult: 1, multOffset: 2 },
  RETRIES: 6,
};

export const DEG_C2 = DEG;
