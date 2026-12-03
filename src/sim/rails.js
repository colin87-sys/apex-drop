// APEX DROP — rail and box shapes (shared by the sim and the renderer).
//
// A rail is laid along the run from s to sEnd. Its shape sets the lateral line and the height
// above the snow along the way, so one module drives grinding, transfers and the mesh:
//   straight  flat bar or box
//   kink      the legacy gentle kink (kinkU at mid-length)
//   arc       C-rail: bows out `curve` m to one side and back
//   s         S-rail: out one way, then the other
//   dfd       down-flat-down: a raised entry that steps down twice
//   rainbow   arches `rise` m up through the middle
//   down      down rail: starts `drop` m higher and runs straight down to its height
//   fd        flat-down-flat: a raised flat, one kink down `drop` m, a low flat
//   dogleg    kinked rail: straight, a sharp jog of `kinkU` m to one side, straight
//
// Jib lines (plans/course-pacing, round 3): a line of 2-3 short segments with a pop gap between
// them. A segment carries exitVy (the hop off its end: a link hop or a step-down) and hopTo (the
// next segment's start), so the sim, the bots and the previewer fly the same gap.

import { JIB } from './constants.js';

export const RAIL_SHAPES = ['straight', 'kink', 'arc', 's', 'dfd', 'rainbow', 'down', 'fd', 'dogleg'];

const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const smooth = (t) => t * t * (3 - 2 * t);

/** Lateral position of the rail line at parameter t in [0, 1]. */
export function railU(feat, t) {
  const shape = feat.shape || 'kink';
  if (shape === 'straight' || shape === 'dfd' || shape === 'rainbow') return feat.u;
  if (shape === 'arc') return feat.u + Math.sin(t * Math.PI) * (feat.curve || 0);
  if (shape === 's') return feat.u + Math.sin(t * Math.PI * 2) * (feat.curve || 0);
  if (shape === 'dogleg') return feat.u + (feat.kinkU || 0) * clamp01((t - 0.42) / 0.16);
  return feat.u + Math.sin(t * Math.PI) * (feat.kinkU || 0);
}

/** Height of the rail top above the snow at parameter t in [0, 1]. */
export function railH(feat, t) {
  const h = feat.height;
  const shape = feat.shape || 'kink';
  if (shape === 'rainbow') return h + Math.sin(t * Math.PI) * (feat.rise || 1.2);
  if (shape === 'down') return h + (feat.drop || 1.2) * (1 - t);
  if (shape === 'fd') return h + (feat.drop || 1.0) * (1 - clamp01((t - 0.35) / 0.3));
  if (shape === 'dfd') {
    // two 0.8 m steps down: entry deck, flat, exit (each step a short smooth ramp; plans/course-pacing 4.3)
    const step = 0.8;
    return h + step * (1 - smooth(clamp01((t - 0.22) / 0.1))) + step * (1 - smooth(clamp01((t - 0.7) / 0.1)));
  }
  return h;
}

export function railT(feat, s) {
  return clamp01((s - feat.s) / feat.length);
}

/**
 * jib=2: where a segment's pop zone starts at `speed` (JIB-PLAN 3.3). The last JIB.popZoneT
 * seconds, never under JIB.popZoneMinM metres and never before the segment's middle. Shared by the
 * sim, the renderer (gold tube, at pace speed) and the probes, so they agree.
 */
export function popZoneStart(feat, speed) {
  const len = Math.max(JIB.popZoneMinM, JIB.popZoneT * Math.max(0, speed || 0));
  return Math.max(feat.s + feat.length * 0.5, feat.sEnd - len);
}

/** A jib segment is the last of its line when nothing is hopped onto after it (singles too). */
export function isLineEnd(feat) {
  return feat.hopTo === undefined;
}
