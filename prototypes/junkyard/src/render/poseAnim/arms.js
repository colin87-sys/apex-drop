// The hands: poses author each wrist as a board-frame offset from the hips (hLx, hLy, hLz, as the chase camera sees
// it); the springs run on the wrist's direction from its shoulder (azimuth, elevation) and its reach, so a hand
// swings on an arc around the shoulder. NOMINAL: the shoulders' place over the hips in a standing figure (board frame).
export const ARM = 0.435; // m, upper arm + forearm
export const REACH_MIN = 0.58, REACH_MAX = 0.98; // of ARM: never folded onto the shoulder, never locked straight
export const NOMINAL = { L: [0.05, 0.4, -0.22], R: [0.05, 0.4, 0.22] };

/** Board-frame offset from the hips -> { a, e, r } for side L | R. Azimuth 0 = the shoulder's outward side, + toward the toes. */
export function toArc(side, x, y, z, out) {
  const n = NOMINAL[side], o = side === 'L' ? -1 : 1;
  const dx = x - n[0], dy = y - n[1], dz = z - n[2];
  const d = Math.hypot(dx, dy, dz) || 1e-6;
  out.a = Math.atan2(dx, dz * o); // outward is -Z for L, +Z for R
  out.e = Math.asin(Math.max(-1, Math.min(1, dy / d)));
  out.r = Math.max(REACH_MIN, Math.min(REACH_MAX, d / ARM));
  return out;
}

/** { a, e, r } -> a wrist target from the given shoulder (board frame), into `t`. */
export function fromArc(side, a, e, r, shoulder, t) {
  const o = side === 'L' ? -1 : 1, rr = Math.max(REACH_MIN, Math.min(REACH_MAX, r)) * ARM, c = Math.cos(e);
  t[0] = shoulder[0] + rr * c * Math.sin(a);
  t[1] = shoulder[1] + rr * Math.sin(e);
  t[2] = shoulder[2] + rr * c * Math.cos(a) * o;
  return t;
}
