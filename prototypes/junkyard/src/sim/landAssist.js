// Landing assist (the landing pass, after the feel pass): an air off a kicker never flies past its landing.
//
// Shredders trues a jump onto its landing in the air (JumpPhysics: JumpGroundVelocityCorrection.LimitVelocity, a
// pre-landing velocity correction). Ours: at the take-off off a kicker (and again on a pop or a flick that re-predicts),
// the snow is read along the take-off heading for the jump's landing slope (from the end of the kicker's own shape, the
// stretch where the snow falls at AIR.ASSIST.FALL degrees or more and at least KEEP of the steepest fall met). When
// the free flight would come down past the end of that slope (onto the flat, the next kicker's ramp or a run-out), the
// horizontal speed eases (time constant TAU) toward the speed that lands it MARGIN short of the end, never under
// (1 - MAX_CUT) of the take-off's. Upward speed and air time are untouched; a flight that lands on its slope is not
// changed at all, so a designed landing (the faithful maps') stays where it is. The landing then gives back the
// take-off speed as before (AIR.LAND_KEEP), so the trim costs no speed on the snow.
import { AIR } from '../config.js';
import { groundAt } from '../park/terrain.js';

const DEG = Math.PI / 180;

/** The fall of the snow (degrees, downhill positive) d m along (sx, sz) from (x, z), over 1 m. */
export function fallAt(x, z, d, sx, sz) {
  const a = groundAt(x + sx * (d - 0.5), z + sz * (d - 0.5)), b = groundAt(x + sx * (d + 0.5), z + sz * (d + 0.5));
  return Math.atan2(a - b, 1) / DEG;
}

/**
 * The landing slopes of a flight from (x, z) on heading h off kicker k (a KICKERS record), read along h from the end
 * of the kicker's own shape (its 45 degree back face, or its deck and the deck's fall) out to SEARCH m: each stretch
 * where the snow falls FALL degrees or more and at least KEEP of the steepest fall met in it (falls capped at CAP: a
 * terrace's step is a wall, not a landing), LEN m long or more; a dip under BRIDGE m does not end one. Fills `out`
 * (an array of { start, end, steep } in m along h, reused) and returns how many there are (0: a kicker on the open
 * hill, nothing to land on but the hill as it is). `P` the parameters (AIR.ASSIST).
 */
export function landingSlopes(k, x, z, h, out, P = AIR.ASSIST) {
  const sx = Math.sin(h), sz = Math.cos(h);
  const d0 = (k.deck ? k.deck + 6 : k.H) + 1;
  let n = 0, start = -1, steep = 0;
  const close = (end) => {
    if (end - start >= P.LEN) { const o = out[n] || (out[n] = { start: 0, end: 0, steep: 0 }); o.start = start; o.end = end; o.steep = steep; n++; }
    start = -1; steep = 0;
  };
  for (let d = d0; d < P.SEARCH; d += P.STEP) {
    const f = fallAt(x, z, d, sx, sz);
    if (start < 0) { if (f >= P.FALL) { start = d; steep = Math.min(f, P.CAP); } continue; }
    steep = Math.max(steep, Math.min(f, P.CAP));
    if (f < P.FALL || f < P.KEEP * steep) {
      let back = false;
      for (let e = d + P.STEP; e <= d + P.BRIDGE; e += P.STEP) { const fe = fallAt(x, z, e, sx, sz); if (fe >= P.FALL && fe >= P.KEEP * steep) { back = true; break; } }
      if (!back) close(d);
    }
  }
  if (start >= 0) close(P.SEARCH);
  return n;
}

/**
 * Where a touchdown `dist` m along the take-off heading lands against the slopes found (landingSlopes): { where, i }
 * with where IN (on slope i), SHORT (before the first, or in a gap between two that it had to clear: i the next one),
 * OVER (past the end of slope i and before the next one or none) or NONE (no slope). Past the last slope's end by
 * more than `tol` is OVER. `fall`: the snow's fall at the touchdown (degrees); a touchdown past a slope on snow that
 * still falls P.FLAT degrees or more is a run-out landing, IN (only a flat, an uphill or a feature is an overshoot).
 */
export function placeOn(slopes, n, dist, tol = 0, fall = -90, P = AIR.ASSIST) {
  const at = placeOn0(slopes, n, dist, tol);
  if (at.where === 'OVER' && fall >= P.FLAT) at.where = 'IN';
  return at;
}
function placeOn0(slopes, n, dist, tol) {
  if (!n) return { where: 'NONE', i: -1 };
  for (let i = 0; i < n; i++) {
    const s = slopes[i];
    if (dist < s.start - tol) return i === 0 ? { where: 'SHORT', i: 0 } : { where: 'OVER', i: i - 1 };
    if (dist <= s.end + tol) return { where: 'IN', i };
  }
  return { where: 'OVER', i: n - 1 };
}

/** The horizontal speed an assisted air eases toward this step: hs -> target + (hs - target) e^(-dt / TAU). */
export function assistStep(hs, target, dt) {
  if (!(target > 0) || hs <= target) return hs;
  return target + (hs - target) * Math.exp(-dt / AIR.ASSIST.TAU);
}
