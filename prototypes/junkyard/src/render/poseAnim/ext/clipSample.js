// Sampling the port's clip records (shredClipData_<b>.js, tools/shredders/gen_shredClips.py) in the animator (PLAN_REV.md
// 6.4). A record is { frames: [{channel: value}], loop, delta, at, src, ... }: absolute (mix it with X.mixP) or a delta
// (add it with X.addP), as its `delta` says. No allocation: the default `out` is one shared scratch object, so copy what
// you keep before the next call.
// (variants.js SIDEWAYS, copied: a batch module that imports this file is itself imported by variants.js through the
// registry; tests/animPortB0.test.mjs checks the two are the same)
export const SIDEWAYS = new Set(['twist', 'roll', 'side', 'yaw', 'bYaw', 'bRoll', 'headY']);

const _s = {}, _m = {};
const clear = (out, keep) => { for (const k in out) if (!(k in keep)) delete out[k]; };

/**
 * The record at `phase` (0..1 over its frames; a loop wraps, a one-shot holds its ends), linear between evenly spaced
 * frames, into out. A one-frame record (at 'end' or a single time) is that frame.
 */
export function sample(rec, phase, out = _s) {
  const F = rec.frames, n = F.length;
  const a0 = F[0];
  if (n === 1 || !Number.isFinite(phase)) { clear(out, a0); for (const k in a0) out[k] = a0[k]; return out; }
  let x, i, j;
  if (rec.loop) { const u = phase - Math.floor(phase); x = u * n; i = Math.floor(x) % n; j = (i + 1) % n; }
  else { const u = phase < 0 ? 0 : phase > 1 ? 1 : phase; x = u * (n - 1); i = Math.min(n - 2, Math.floor(x)); j = i + 1; }
  const f = rec.loop ? x - Math.floor(x) : x - i, a = F[i], b = F[j];
  clear(out, a);
  for (const k in a) out[k] = a[k] + ((b[k] ?? a[k]) - a[k]) * f;
  return out;
}

/** A frame mirrored (PLAN_REV.md 3.4): the SIDEWAYS channels negated, the hands swapped L <-> R with z negated. */
export function mirror(fr, out = _m) {
  clear(out, fr);
  for (const k in fr) out[k] = SIDEWAYS.has(k) ? -fr[k] : fr[k];
  if ('hLx' in fr && 'hRx' in fr) {
    const lx = fr.hLx, ly = fr.hLy, lz = fr.hLz;
    out.hLx = fr.hRx; out.hLy = fr.hRy; out.hLz = -fr.hRz;
    out.hRx = lx; out.hRy = ly; out.hRz = -lz;
  }
  return out;
}
