// Glacier map: the adaptation layer and the one switch for approximate objects (PLAN section 8, trimmed by the owner's
// brief to what is faithful to the real map): the ONLY adaptation is the design speed, mapped through gravity (AD1).
// Terrain, lengths, heights and angles stay 1:1; there is no launch floor, no rail pad, no tuning of ours.
//
// Both switches can be set from the environment for tests and tools (JJ_GLACIER_APPROX=0, JJ_GLACIER_SPEED_MAP=0) or on
// globalThis before the first import; defaults are on.
import { flag, GRAVITY, designSpeedOf as designSpeed, insideBand as insideBandOf } from '../real/adapt.js';

export { GRAVITY };

export const ADAPT = {
  /** AD1: design speed = SPEED_FACTOR x the real speed whose ballistic landing meets the real landing; off = the real speed. */
  SPEED_MAP: flag('JJ_GLACIER_SPEED_MAP', true),
  SPEED_FACTOR: Math.sqrt(GRAVITY.OURS / GRAVITY.REAL),
};

// the band of PLAN 3.4 (D3: starts at pz -130, the left bound on the same straight line): left px -522.7 at pz -130 (-531.4 at pz -100), straight to -740 at pz 615.3, -740 to pz 1660.6, straight to -466.4 at pz 1740; right +340
export const LIMIT_KEYS = { pz: [-130, 615.3, 1660.6, 1740], left: [-522.7, -740, -740, -466.4], right: [340, 340, 340, 340] };
/** Is a map point inside the band (linear between the keys)? */
export const insideBand = (px, pz) => insideBandOf(LIMIT_KEYS, px, pz);

export const GLACIER = {
  /** One switch for every object that is not exact: placeholders and derived shapes. Off: only the EXACT records are built
   *  (the heightmap, the 75 exact kickers, 18 exact rails, gate poles, lift, fences, coping lines). */
  SHOW_APPROX: flag('JJ_GLACIER_APPROX', true),
  /** The real speed used where a record has no ballistic table: the 12 m/s of the plan's reference set. */
  DEFAULT_REAL_V: 12,
  /** The PLAY LAYER (layout/glacier/play.js): assists on top of the faithful geometry (hop-on reach, rail lock windows, magnets, the perimeter guide). One switch;
   *  off (JJ_GLACIER_PLAY=0) is the first pass exactly. Never touches a feature, the terrain or a collider. */
  PLAY_ASSIST: flag('JJ_GLACIER_PLAY', true),
  /** D19: the predictive, smooth capture inside the play layer (sim/approachPredict.js; PLAY.predict). Off (JJ_GLACIER_PREDICT=0, or the play layer off) is the D18 layer exactly. */
  PLAY_PREDICT: flag('JJ_GLACIER_PREDICT', true),
};

/** The design speed of a jump: the real speed whose flight meets the real landing at the smallest angle, mapped (AD1). */
export const designSpeedOf = (rec) => designSpeed(rec, ADAPT, GLACIER.DEFAULT_REAL_V);
