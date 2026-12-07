// 540 INDY play layer: the shared assists (real/play.js) with the windows the rail audit tuned for this map (REVIEW_C 4.1, "tuned"): a ground hop and magnet wide enough to lock every box-top,
// raised and billboard rail from a good line, but tight enough that a rider well off the line (more than about 3 m) rides snow. No region, fences or per-feature overrides (the course is open);
// nothing here moves or resizes a feature. The nearest-to-the-line rail still wins (entryChoice).
import { ASSIST } from '../real/play.js';
const DEG = Math.PI / 180;

export const PLAY = {
  ...ASSIST,
  hop: { ...ASSIST.hop, side: 1.5, angle: 25 * DEG },
  magnet: { ...ASSIST.magnet, railCone: 14 * DEG, railSide: 3.0 }, // a rail entry more than 3 m off the heading line does not pull (REVIEW_C 6.4 C)
  airAim: { ...ASSIST.airAim, side: 1.2 },
  sideHop: { speed: 3.0 }, // m/s of sideways speed at full steer when a hop leaves a rail (rider.js leaveRail): RL11 to RL14 / RL15 lie 2.8 m to the side
  /** The run-in governor (rider.accel): pushes a slow rider toward each kicker's design speed (the real speed whose flight meets the real landing best, x sqrt(15/10)) AT ITS LIP (lipTarget: the target below the lip
   *  is the speed that climbs to it), with `gain` per s; it never brakes a faster rider up to `cap` x that. Without it the tall take-offs out of their dips (JUMP1 8.8 m, AJ1, AJ2) were met at 13 to 15 m/s against 17 to 20,
   *  so their flights cased the tables (and met the ball and the big X square). */
  gov: { brake: false, cap: 1.35, lipTarget: true, gain: 4 },
  /** A rail met from slightly under its line just before its body's face (rider.railCatch): ridden, not smacked. The main line off Zone 1's deck met ST1's rail box 0.8 m under RL05. */
  railCatch: { below: 1.0, side: 0.8, ahead: 0.6, angle: 25 * DEG },
  region: null, regionAt: null, fences: [], features: {},
};
