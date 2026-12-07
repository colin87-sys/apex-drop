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
  region: null, regionAt: null, fences: [], features: {},
};
