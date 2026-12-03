// APEX DROP — course grammar data (plans/course-redesign, sections 4 to 6; mirrors grammar.json).

export const COURSE_VERSION = 3;

/**
 * Biome design data, indexed like BIOMES. Drops sum to 0.26 x lap length so laps stay seamless.
 * designSpeed: the act scale, boss and flight layouts (do not move). paceSpeed: the speed riders
 * really ride the biome at (plans/course-pacing 6.1); every feature length and gap is seconds x
 * paceSpeed. band: lip speeds every designed jump lands in the sweet zone for (p10 to p90 of the
 * real lip speeds on the live and the balance v2 flags).
 */
// rampSpeed: the speed riders really carry up a table's ramp (measured in the sim on both flag
// sets: alpine 46 / 56.5, canyon 63 / 66.5, sunset 63 / 66 m/s), so ramp seconds hold in game
export const BIOME_DESIGN = {
  alpine: { designSpeed: 49, paceSpeed: 56, rampSpeed: 49, band: [46, 66], drop: -273.33, home: 'board', calmGradeOff: 0.07, approach: -0.24 },
  canyon: { designSpeed: 63, paceSpeed: 70, rampSpeed: 64, band: [60, 80], drop: -336.0, home: 'bike', calmGradeOff: 0.03, approach: -0.3 },
  chasm: { designSpeed: 66, paceSpeed: 66, rampSpeed: 66, band: [55, 85], drop: -246.4, home: 'wing', calmGradeOff: 0.05, approach: -0.3 },
  sunset: { designSpeed: 67, paceSpeed: 73, rampSpeed: 64, band: [62, 84], drop: -358.4, home: 'ski', calmGradeOff: 0.02, approach: -0.3 },
};

/**
 * Course pacing (plans/course-pacing/PLAN.md section 6.1): the one place to tune how long a rider
 * spends on and between features. All values are seconds at the biome's paceSpeed.
 */
export const PACING = {
  railScale: 1, rampScale: 1, gapScale: 1,
  // [min s, max s] of grind per single rail (round 3: a single is a shaped medium rail; no plain
  // straight bar or box over ~1.2 s; the long grinds are jib lines of short segments now)
  rail: {
    box: [0.9, 1.2], straight: [0.9, 1.2], arc: [1.4, 1.8], dogleg: [1.3, 1.7], s: [1.5, 1.9],
    dfd: [1.5, 1.9], fd: [1.3, 1.7], down: [1.1, 1.5], rainbow: [1.2, 1.5], stub: [0.7, 1.0],
  },
  stubMaxShare: 0.125,
  // Jib lines (plans/course-pacing, round 3; Shredders' rail gardens): 2-3 short segments, each
  // 0.7-1.2 s of grind (1.8-3.0 s in all), with a pop gap of 0.35-0.5 s of air at pace speed
  // between them; the next segment starts on the line the rider exits on. The link hop (hopVy)
  // carries the rider over the gap; the rail magnet catches them on the next segment (snapLead m
  // before its start). Some lines end in a step-down (stepVy, ~0.75 s of air) onto a box or into
  // a small kicker in line with the landing.
  jib: {
    lineChance: 0.85, threeChance: 0.7, seg2: [0.95, 1.2], seg3: [0.7, 1.0], total: [1.8, 3.0],
    popGap: [0.35, 0.5], snapLead: 2, hopVy: 7.5, stepChance: 0.35, stepVy: 11,
    stepBoxGap: 0.6, stepBox: [0.6, 0.9], stepKickGap: 1.15,
    room: 3.4, // the chained jib after a landing gets room for a three-segment line
  },
  forkRail: 1.6, pipe: [1.2, 1.7], forkPipe: 1.3, pad: 0.9, crateGap: [0.28, 0.35],
  setGap: [1.2, 1.7], // touchdown or rail end -> next lip / rail in a set
  jumpRunIn: [0.6, 0.9], // after the landing transition, to the next ramp
  breather: [3.0, 3.5], // arrival calm
  flowGap: [1.4, 1.9], // calm hits
  dressGap: [1.2, 1.7], meterGap: [0.2, 0.35], // boss build dressing (the meter run stays dense: it fills the APEX meter)
  roller: 0.25, sideHit: 0.45, whoop: 0.35, pop: 0.45,
  forkRamp: 0.8, forkHeroRamp: 0.95,
  railExitVy: 6.0,
  jibMax: { rhythm: 3, chain: 1, sideWindow: 1 },
};

/** Fixed grade at every biome boundary (the old mean mountain grade). */
export const BOUNDARY_GRADE = -0.26;

/**
 * Table jump sizes (plans/course-pacing 6.1): rampT is the time on the kicker at the biome's
 * rampSpeed (ramp length = rampT x rampSpeed x PACING.rampScale), airT the design air at
 * the band centre (air v2, with the float), airT1 the air of an air v1 rider (no float: the
 * launch is solved for a constant air time, so a slow rider lands earlier on the landing instead
 * of flying longer and higher), lipH the kicker lip, clear the knuckle clearance of the flattest (band top)
 * arc, drop how far below the deck line the design arc touches down, overrun the landing past
 * the touchdown in seconds at band top (so a rider 8 m/s over the band still lands deep).
 * The deck, landing angle and sweet spot follow from these (planner designJump).
 */
export const JUMP_SIZES = {
  S: { rampT: 0.6, airT: 0.9, airT1: 0.85, lipH: 3.0, clear: 0.6, drop: 1.5, overrun: 0.4, width: 6.0, intensity: 0.5, beat: 'pop' },
  M: { rampT: 0.8, airT: 1.3, airT1: 1.15, lipH: 4.5, clear: 0.7, drop: 3.5, overrun: 0.55, width: 6.4, intensity: 0.65, beat: 'hit-M' },
  L: { rampT: 0.95, airT: 1.6, airT1: 1.45, lipH: 6.0, clear: 0.8, drop: 6.0, overrun: 0.7, width: 6.8, intensity: 0.82, beat: 'hit-L' },
  XL: { rampT: 1.1, airT: 2.0, airT1: 1.55, lipH: 8.0, clear: 0.8, drop: 10.0, overrun: 0.9, width: 7.4, intensity: 0.98, beat: 'hit-XL' },
};

/**
 * Phase 1 act templates: [phrase, seconds]. Seconds are scaled so the act fills its biome.
 * Variants rotate between laps so the same biome never repeats its template back to back.
 */
export const ACTS_PHASE1 = {
  // Every act opens on an arrival calm (the breather between sets, 3.0-3.5 s with at most two
  // optional low hits), then one set of 3-4 of the long, slow features on two lines; the last
  // landing rolls into one chained piece (plans/course-pacing Phase B). Seconds are at the
  // biome's pace speed; a Build's seconds include its chained piece.
  alpine: [
    [['Calm', 2.6], ['Rhythm', 5.4], ['Build', 10.1]],
    [['Calm', 1.9], ['Park', 17.0]],
    [['Calm', 2.3], ['Fork', 3.0], ['Bowl', 4.0], ['Build', 9.6]],
  ],
  canyon: [
    [['Calm', 2.5], ['Bowl', 3.8], ['Build', 8.8]],
    [['Calm', 3.0], ['Rhythm', 3.6], ['Chain', 8.5]],
    [['Calm', 2.6], ['Fork', 3.0], ['Build', 9.5]],
  ],
  chasm: [[['Rift', 12.7]]],
  sunset: [
    [['Calm', 2.6], ['Bowl', 3.6], ['Build', 8.3]],
    [['Calm', 2.4], ['Stadium', 12.1]],
    [['Calm', 2.6], ['Fork', 2.9], ['Build', 9.0]],
  ],
};

/**
 * Feature timing at the biome's pace speed (plans/course-pacing 8.1): the one helper behind the
 * pacing tool (tools/course/feature-times.mjs) and the level previewer's readout. Takes a
 * designed jump record, a kicker or a rail; returns seconds on the ramp, in the air, on the rail.
 */
export function featureTiming(x) {
  const D = BIOME_DESIGN[x.biomeId] || BIOME_DESIGN.alpine;
  const v = D.paceSpeed;
  if (x.lipS !== undefined && x.rampS !== undefined) return { rampT: (x.lipS - x.rampS) / D.rampSpeed, airT: x.airTime, airT1: x.airT1, paceSpeed: v };
  if (x.type === 'rail') return { grindT: x.length / v, paceSpeed: v };
  return { rampT: (x.length || 0) / v, paceSpeed: v };
}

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

/**
 * Where an air v1 rider (no float) at speed v is aimed on a table, metres past the lip: a constant
 * air time (airT1) inside the sweet zone. sweet0 / sweet1 are lip-relative.
 */
export function v1TargetX(airT1, sweet0, sweet1, v) {
  return Math.min(sweet1 - 2, Math.max(sweet0 + 2, airT1 * v));
}

/** Grade a touchdown at world s against a jump record. */
export function gradeLanding(j, s) {
  if (s < j.landS + 1) return 'knuckle';
  if (s < j.sweet0) return 'short';
  if (s <= j.sweet1) return 'sweet';
  if (s <= j.landEnd) return 'deep';
  return 'flat';
}
