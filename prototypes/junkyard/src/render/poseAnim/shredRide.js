// Sampling Shredders' ride and carve (shredRideData.js): a carve table scrubbed by depth, the ride's arm swing and
// breathing as loops.
import { RIDE_DATA } from './shredRideData.js';

export { RIDE_DATA };
const ease = (t) => t * t * (3 - 2 * t);

/** The table `tab` (frames at even depths 0..1) at depth u, into out (only the channels the frames carry). */
export function sampleTable(tab, u, out) {
  const n = tab.length, x = Math.max(0, Math.min(1, u)) * (n - 1);
  const i = Math.min(n - 2, Math.floor(x)), t = x - i, a = tab[i], b = tab[i + 1];
  for (const k in a) if (k !== 'roll0') out[k] = a[k] + (b[k] - a[k]) * t;
  return out;
}

/** A looping keyed sequence ({ len, keys: [[phase, ...values]] }) at time t (s): the values eased between keys. */
export function sampleLoop(seq, t, out) {
  const k = seq.keys, n = k.length;
  let u = t / seq.len; u -= Math.floor(u);
  let i = n - 1;
  while (i > 0 && k[i][0] > u) i--;
  const a = u < k[0][0] ? k[n - 1] : k[i], b = u < k[0][0] ? k[0] : i < n - 1 ? k[i + 1] : k[0];
  let span = b[0] - a[0]; if (span <= 0) span += 1;
  let d = u - a[0]; if (d < 0) d += 1;
  const w = ease(Math.max(0, Math.min(1, d / span)));
  for (let j = 1; j < a.length; j++) {
    if (Array.isArray(a[j])) { const o = out[j - 1] || (out[j - 1] = [0, 0, 0]); for (let c = 0; c < 3; c++) o[c] = a[j][c] + (b[j][c] - a[j][c]) * w; }
    else out[j - 1] = a[j] + (b[j] - a[j]) * w;
  }
  return out;
}
