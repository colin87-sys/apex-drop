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

export const RAIL_SHAPES = ['straight', 'kink', 'arc', 's', 'dfd', 'rainbow'];

const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const smooth = (t) => t * t * (3 - 2 * t);

/** Lateral position of the rail line at parameter t in [0, 1]. */
export function railU(feat, t) {
  const shape = feat.shape || 'kink';
  if (shape === 'straight' || shape === 'dfd' || shape === 'rainbow') return feat.u;
  if (shape === 'arc') return feat.u + Math.sin(t * Math.PI) * (feat.curve || 0);
  if (shape === 's') return feat.u + Math.sin(t * Math.PI * 2) * (feat.curve || 0);
  return feat.u + Math.sin(t * Math.PI) * (feat.kinkU || 0);
}

/** Height of the rail top above the snow at parameter t in [0, 1]. */
export function railH(feat, t) {
  const h = feat.height;
  const shape = feat.shape || 'kink';
  if (shape === 'rainbow') return h + Math.sin(t * Math.PI) * (feat.rise || 1.2);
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
