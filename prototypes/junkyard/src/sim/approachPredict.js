// Approach prediction (play assist, PARAMS.play.predict; null on map 1, where the engine's own rules apply): while a rider closes on a rail or take-off the path it is on
// (a straight line on the ground, the ballistic arc in the air) is read forward over a short horizon and compared with each candidate: the closest-approach point, the miss
// distance there, the time to it. The candidate the path passes closest to wins (the D18 fit score stays as a small tie-break), a switch needs a clearly better prediction (hysteresis),
// and the capture itself is eased (steering assist at a bounded turn rate, and a short smooth blend at the lock: see rider.js lockBlend). Pure: no three.js, no DOM.

const _o = { miss: 0, s: 0, w: 0 };

/** Closest approach of the straight path P(s) = (rx, rz) + (ux, uz) s, s in [0, H] (u a unit vector) to the segment Q(w) = (ex, ez) + (tx, tz) w, w in [0, L] (t a unit vector).
 *  Returns the shared out object { miss (m), s (m along the path), w (m along the segment) }: the 2D segment-to-segment distance (0 where they cross). */
export function pathMiss(rx, rz, ux, uz, H, ex, ez, tx, tz, L, out = _o) {
  const wx = rx - ex, wz = rz - ez;
  const b = ux * tx + uz * tz, d = ux * wx + uz * wz, e = tx * wx + tz * wz, den = 1 - b * b;
  let bm = Infinity, bs = 0, bw = 0;
  const tryPt = (s, w) => {
    s = s < 0 ? 0 : s > H ? H : s; w = w < 0 ? 0 : w > L ? L : w;
    const dx = rx + ux * s - ex - tx * w, dz = rz + uz * s - ez - tz * w, m = dx * dx + dz * dz;
    if (m < bm) { bm = m; bs = s; bw = w; }
  };
  if (den > 1e-9) { const s = (b * e - d) / den; tryPt(s, b * s + e); } // (the infinite lines' crossing; clamped)
  tryPt(0, e); tryPt(H, e + b * H); // (the path's ends against the segment)
  tryPt(-d, 0); tryPt(b * L - d, L); // (the segment's ends against the path)
  tryPt(0, 0); tryPt(H, L);
  out.miss = Math.sqrt(bm); out.s = bs; out.w = bw;
  return out;
}

/** The score of a candidate: miss beyond `free` m, the time to the closest approach (a later one is weaker), the height error there, and the D18 fit score as the tie-break. Lower wins. */
export function predictScore(P, miss, tClose, dy, fit) {
  return P.wMiss * Math.max(0, miss - P.free) + P.wTime * tClose + P.wDy * Math.abs(dy) + P.wFit * fit;
}
