// APEX DROP — course grammar data (plans/course-redesign, sections 4 to 6; mirrors grammar.json).

export const COURSE_VERSION = 2;

/** Biome design data, indexed like BIOMES. Drops sum to 0.26 x lap length so laps stay seamless. */
export const BIOME_DESIGN = {
  alpine: { designSpeed: 49, band: [42, 56], drop: -205.0, home: 'board', calmGradeOff: 0.07, approach: -0.24 },
  canyon: { designSpeed: 63, band: [56, 70], drop: -252.0, home: 'bike', calmGradeOff: 0.03, approach: -0.3 },
  chasm: { designSpeed: 66, band: [55, 85], drop: -184.8, home: 'wing', calmGradeOff: 0.05, approach: -0.3 },
  sunset: { designSpeed: 67, band: [60, 74], drop: -268.8, home: 'ski', calmGradeOff: 0.02, approach: -0.3 },
};

/** Fixed grade at every biome boundary (the old mean mountain grade). */
export const BOUNDARY_GRADE = -0.26;

/**
 * Jump sizes. rampLen and lipH describe the kicker prop; K is the deck/plateau from lip to
 * knuckle; landLen is the landing slope length; landDeg is a first guess that the planner
 * refines so the landing matches the design trajectory (PLAN 6.3). plateauGrade is absolute.
 */
// Table-style jumps designed from the sim's own flight model (planner.jump):
// pop = relative launch vy at the biome design speed, clear = knuckle clearance (m above the
// deck where the design arc crosses the knuckle), drop = how far below the deck the design arc
// touches down. The deck length, landing angle and sweet spot all follow from these.
export const JUMP_SIZES = {
  S: { rampLen: 9.5, lipH: 1.9, width: 6.0, pop: 7, clear: 0.8, drop: 1.5, intensity: 0.5, beat: 'pop' },
  M: { rampLen: 12, lipH: 2.6, width: 6.4, pop: 10, clear: 0.8, drop: 3.0, intensity: 0.65, beat: 'hit-M' },
  L: { rampLen: 14, lipH: 3.4, width: 6.8, pop: 13, clear: 0.8, drop: 5.5, intensity: 0.82, beat: 'hit-L' },
  XL: { rampLen: 17, lipH: 4.4, width: 7.4, pop: 16, clear: 0.8, drop: 9.0, intensity: 0.98, beat: 'hit-XL' },
};

/**
 * Phase 1 act templates: [phrase, seconds]. Seconds are scaled so the act fills its biome.
 * Variants rotate between laps so the same biome never repeats its template back to back.
 */
export const ACTS_PHASE1 = {
  // Every act opens on an arrival calm (the breath after the zone gate: about 4 s in the long
  // alpine biome, 3 s in the faster 12 s canyon and sunset biomes), builds, and ends on a hit or
  // a chain so it never merges into the next biome's arrival calm.
  alpine: [
    [['Calm', 4.2], ['Rhythm', 3.5], ['Build', 5], ['Chain', 3.2]],
    [['Calm', 4.2], ['Line', 8.5], ['Chain', 3.2]],
    [['Calm', 4.2], ['Fork', 2.4], ['Swing', 2.4], ['Build', 5], ['Chain', 1.9]],
  ],
  canyon: [
    [['Calm', 3.1], ['Swing', 2.6], ['Build', 4.4], ['Chain', 2.3]],
    [['Calm', 3.1], ['Rhythm', 2.4], ['Choice', 4.2], ['Chain', 2.7]],
    [['Calm', 3.1], ['Fork', 2.2], ['Swing', 2], ['Build', 5.1]],
  ],
  chasm: [[['Rift', 12.7]]],
  sunset: [
    [['Calm', 3.1], ['Swing', 2.4], ['Build', 4.4], ['Chain', 1.8]],
    [['Calm', 3.1], ['Rhythm', 1.6], ['Stadium', 7]],
    [['Calm', 3.1], ['Fork', 2.2], ['Swing', 1.8], ['Build', 4.6]],
  ],
};


/** Intensity weights for the pacing analyzer and the course timeline. */
export const BEAT_INTENSITY = {
  cruise: 0.05, carve: 0.3, pop: 0.4, jib: 0.55, 'hit-M': 0.65, 'hit-L': 0.82, 'hit-XL': 0.98,
  land: 0.3, windup: 0.2, rest: 0.1, flow: 0.12,
};

/**
 * Landing grades (PLAN 6.5): where a rider touches down on a designed jump decides the feel.
 * The sweet spot keeps (and adds) speed; knuckling or overshooting to the flat costs it.
 */
export const LANDING_GRADES = {
  knuckle: { label: 'KNUCKLED!', speedMul: 0.9, points: 0 },
  short: { label: 'SHORT', speedMul: 0.97, points: 0 },
  sweet: { label: 'SWEET SPOT!', speedMul: 1, speedAdd: 4, points: 400, mult: 1, boost: 0.12 },
  deep: { label: 'DEEP', speedMul: 1, speedAdd: 1, points: 120 },
  flat: { label: 'FLAT LANDING!', speedMul: 0.86, points: 0 },
};

/** Grade a touchdown at world s against a jump record. */
export function gradeLanding(j, s) {
  if (s < j.landS + 1) return 'knuckle';
  if (s < j.sweet0) return 'short';
  if (s <= j.sweet1) return 'sweet';
  if (s <= j.landEnd) return 'deep';
  return 'flat';
}
