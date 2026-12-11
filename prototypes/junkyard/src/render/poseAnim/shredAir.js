// Sampling Shredders' air-arm sequences (shredAirData.js) in our frame: a sequence is keys at phases over its length;
// between keys the hands ease (smoothstep), a loop wraps from its last key back to its first.
import { DATA, SCALE, OFFSET } from './shredAirData.js';
import { ARM, NOMINAL } from './arms.js';
import { GRAB3 } from './shredGrabData3.js';

export { DATA };
// (slice 3) the free-arm sequences of Crail and Seatbelt
for (const g in GRAB3) DATA.grabs[g] = GRAB3[g].arms;

// (arm retarget) their target is taken from their shoulder (the standing skeleton's, over the pelvis: 0.04 toward the
// toes, 0.44 up, 0.18 out) and scaled by the arms' lengths (ours 0.435 m, theirs 0.511), then placed from our NOMINAL
// shoulder: our arm takes their arm's direction and bend. (Scaled from the pelvis instead, our hands sat ~10 cm off
// theirs: our shoulders are 9 cm lower and 7 cm wider, our forearm shorter.)
const K = ARM / 0.511, SH = { L: [0.04, 0.44, -0.18], R: [0.04, 0.44, 0.18] };
/** Their target -> ours (board frame from the hips joint, the nose at -Z), into out[o..o+2]. */
function conv(v, out, o) {
  const side = o === 0 ? 'L' : 'R', n = NOMINAL[side], h = SH[side];
  out[o] = n[0] + (v[0] * SCALE + OFFSET[0] - h[0]) * K;
  out[o + 1] = n[1] + (v[1] * SCALE + OFFSET[1] - h[1]) * K;
  out[o + 2] = n[2] + (-v[2] * SCALE + OFFSET[2] - h[2]) * K;
}
/** ?air=shred: both hands from their arm targets (their frame), into out = [Lx, Ly, Lz, Rx, Ry, Rz]. */
export function convArms(l, r, out) { conv(l, out, 0); conv(r, out, 3); return out; }
const ease = (t) => t * t * (3 - 2 * t);
const _a = [0, 0, 0, 0, 0, 0], _b = [0, 0, 0, 0, 0, 0];

/**
 * Both hands of `seq` at phase u (0..1; a loop wraps it), into out = [Lx, Ly, Lz, Rx, Ry, Rz].
 * A one-key sequence is that key.
 */
export function sampleArms(seq, u, loop, out) {
  const k = seq.keys, n = k.length;
  if (loop) u -= Math.floor(u); else u = Math.max(0, Math.min(1, u));
  let i = n - 1;
  while (i > 0 && k[i][0] > u) i--;
  let a = k[i], b, span;
  if (u < k[0][0]) { // before the first key: a loop comes from its last key, a one-shot holds the first
    if (!loop) { a = b = k[0]; span = 1; } else { a = k[n - 1]; b = k[0]; span = k[0][0] + 1 - a[0]; }
  } else if (i < n - 1) { b = k[i + 1]; span = b[0] - a[0]; }
  else if (loop) { b = k[0]; span = k[0][0] + 1 - a[0]; }
  else { b = a; span = 1; }
  let t = span > 1e-6 ? (u - a[0] + (u < a[0] ? 1 : 0)) / span : 0;
  t = ease(Math.max(0, Math.min(1, t)));
  conv(a[1], _a, 0); conv(a[2], _a, 3); conv(b[1], _b, 0); conv(b[2], _b, 3);
  for (let j = 0; j < 6; j++) out[j] = _a[j] + (_b[j] - _a[j]) * t;
  return out;
}

/** out's hands written onto a pose-like object's hLx..hRz, mixed by w (1 = set), or only one side (side 'L' | 'R'). */
export function mixArms(want, h, w, side = null) {
  if (w <= 0) return;
  if (side !== 'R') { want.hLx += (h[0] - want.hLx) * w; want.hLy += (h[1] - want.hLy) * w; want.hLz += (h[2] - want.hLz) * w; }
  if (side !== 'L') { want.hRx += (h[3] - want.hRx) * w; want.hRy += (h[4] - want.hRy) * w; want.hRz += (h[5] - want.hRz) * w; }
}
