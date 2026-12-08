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
  /** Backcountry flow (PLAN backcountry-flow S1): the playable region opens to the south shelf and bowl of the video, and line V exists. Off (JJ_GLACIER_BC=0) is the old region and no line V. */
  BACKCOUNTRY: flag('JJ_GLACIER_BC', true),
  /** S4: the natural hits, the natural pop and the faster backcountry snow (play.js PLAY.natural). Off (JJ_GLACIER_NAT=0, or JJ_GLACIER_BC=0): the S1 backcountry exactly (the region and line V stay). */
  NATURAL: flag('JJ_GLACIER_NAT', true),
  /** S5: the invented tree glade of the backcountry (layout/glacier/glade.js, at most 260 trees). Off (JJ_GLACIER_BC_TREES=0, or JJ_GLACIER_BC=0): no trees there. */
  BC_TREES: flag('JJ_GLACIER_BC_TREES', true),
  /** S7 dense: the invented backcountry snow shapes (data/stamps.real.js, layout/glacier/stamps.js: wind lips, pillow stacks, ledges, whoops, side hits as height patches, each a natural hit). Needs the natural layer. Off (JJ_GLACIER_BC_STAMPS=0, or JJ_GLACIER_NAT=0 / JJ_GLACIER_BC=0): the real terrain only. */
  BC_STAMPS: flag('JJ_GLACIER_BC_STAMPS', true),
  /** S6: the run-in governor no longer brakes a fast rider at a jump (play.js PLAY.gov). Off (JJ_GLACIER_GOV=0): the engine's governor. */
  GOV: flag('JJ_GLACIER_GOV', true),
  /** S2c: the capture rule (play.js PLAY.capture: automatic reach 1.5 m, tap 2.5 m, never beyond 3.0 / 4.5 m). Off (JJ_GLACIER_CAPTURE=0): the D17 to D19 windows as before (A/B for the audit). */
  CAPTURE: flag('JJ_GLACIER_CAPTURE', true),
  /** Open interior (thread: perimeter only): the 24 snow fences (FN01 to FN24, solid net colliders and posts) wind through the middle of the map and stop a rider crossing between lines.
   *  On: they are not built (no collider, no drawing); only the play region's perimeter fence stands. Needs the play layer (the perimeter). Off (JJ_GLACIER_OPEN=0): the faithful fences. */
  OPEN_INTERIOR: flag('JJ_GLACIER_OPEN', true),
  /** The perimeter is solid: the play region's edge is a sliding wall like the faithful hard edges (the rider is turned along it, never stopped), so nothing leaves it, on the ground or in the air.
   *  Off (JJ_GLACIER_HARD=0): the soft guide only (a rider steering out can leave, up to the faithful band). Needs the play layer. */
  HARD_PERIMETER: flag('JJ_GLACIER_HARD', true),
  /** The snowmobile (S3): the tow button, the sim and the sled. Off (JJ_GLACIER_SLED=0): no `PARAMS.sled`, no button. */
  SLED: flag('JJ_GLACIER_SLED', true),
};

/** The design speed of a jump: the real speed whose flight meets the real landing at the smallest angle, mapped (AD1). */
export const designSpeedOf = (rec) => designSpeed(rec, ADAPT, GLACIER.DEFAULT_REAL_V);
