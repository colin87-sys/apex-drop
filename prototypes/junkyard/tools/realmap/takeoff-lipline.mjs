// FROZEN WOOD F11: the lip line of a take-off, read from the record's own collider triangles (the game's geometry; no reviewer file). Works in world axes (x east, z north).
// Along a heading hb, for lateral offsets u (step 0.1 m) from a point p, the crest is the highest point of the top over s in [-4, +1.5] (step 0.05) that has risen >= 0.3 m over the 4 m
// before it and whose top 0.3 m beyond it does not rise more than 0.05 m (a lip or a deck edge). The lip line is the contiguous run of u around the point where a crest exists,
// each crest within 1.5 m (in s) of the previous offset's crest. Its centre and length are the take-off's launch point (lateral) and width. u points to the rider's right (lat = [hz, -hx]).
import { triTop } from './takeoff-measure.mjs';
const S0 = -4, S1 = 1.5, DS = 0.05, NS = Math.round((S1 - S0) / DS) + 1;
/** The crest s at lateral offset u from p (null if none). V = prepTris of the ground collider. */
export function crestAt(V, p, hb, u) {
  const lat = [hb[1], -hb[0]], y = new Float64Array(NS);
  for (let i = 0; i < NS; i++) { const s = S0 + i * DS; y[i] = triTop(V, p[0] + lat[0] * u + hb[0] * s, p[1] + lat[1] * u + hb[1] * s); }
  let best = -1;
  for (let i = 80; i < NS - 6; i++) {
    if (Number.isNaN(y[i]) || Number.isNaN(y[i - 80])) continue;
    if (!(y[i] - y[i - 80] >= 0.3)) continue;
    let mx = -Infinity; for (let k = i + 1; k <= i + 6; k++) if (!Number.isNaN(y[k]) && y[k] > mx) mx = y[k];
    if (mx > y[i] + 0.05) continue;
    if (best < 0 || y[i] > y[best]) best = i;
  }
  return best < 0 ? null : { s: S0 + best * DS, y: y[best] };
}
/** { up, um, len, centre } the lip line through p along hb (up >= 0 to the right, um <= 0 to the left, in metres from p), or null. */
export function lipLine(V, p, hb) {
  const c0 = crestAt(V, p, hb, 0); if (!c0) return null;
  const ends = [];
  for (const sg of [1, -1]) {
    let u = 0, prev = c0.s;
    while (Math.abs(u) < 25) { const c = crestAt(V, p, hb, u + sg * 0.1); if (!c || Math.abs(c.s - prev) > 1.5) break; u += sg * 0.1; prev = c.s; }
    ends.push(u);
  }
  return { up: ends[0], um: ends[1], len: ends[0] - ends[1], centre: (ends[0] + ends[1]) / 2 };
}
