// APEX DROP — Course 2 designed arcs (plans/terrain-course/PLAN.md, section 6.6).
//
// Every course-2 kicker flies ONE spatial arc. In the air, gravity is scaled to the rider's speed
// (g = -2 b v^2), so any rider between ARC_V_MIN and ARC_V_MAX of the reference speed traces the
// same curve, lands on the same spot and threads the same hoop. Coordinates are lip-local: x metres
// past the lip; heights are relative to the take-off grade line through the top of the lip (the
// frame the sim's air uses), and arcHeightAt() converts to height over the real ground.

import { C2, DEG_C2 } from './tuning.js';

const ATAN_DEG = (x) => Math.atan(x) / DEG_C2;

/**
 * Design one arc on a profile.
 *   prof   { y(s), grade(s) }   the solved biome profile (world s)
 *   speed  refSpeed result      (speed budget, .at(s))
 *   cls    'S' | 'M' | 'L' | 'XL'
 *   slot   { s0, s1 }           the bench or deck the kicker stands on
 *   opts   { biomeId, endS, minRampS, xr: [lo, hi] }
 * Returns null when the class does not fit this slot.
 */
export function designArc(prof, speed, cls, slot, opts) {
  const T = C2.T_CLASS[cls];
  const rampT = C2.RAMP_T[cls][opts.biomeId] ?? C2.RAMP_T[cls].alpine;
  const [pk0, pk1] = C2.PEAK[cls];
  const [xr0, xr1] = opts.xr || C2.XR_RANGE;
  let best = null;
  for (let xR = xr0; xR <= xr1; xR++) {
    const lipS = slot.s1 - xR;
    const v = speed.at(lipS);
    const X = v * T;
    const L = rampT * v;
    const rampS = lipS - L;
    if (rampS < slot.s0 + 2) break;
    if (opts.minRampS != null && rampS < opts.minRampS) break;
    if (lipS + X > opts.endS - (cls === 'S' || cls === 'M' ? C2.ARC_END_MARGIN_SMALL : C2.ARC_END_MARGIN)) continue;
    const gA = prof.grade(lipS);
    const yL = prof.y(lipS);
    const D = (x) => yL + gA * x - prof.y(lipS + x);
    const b = -C2.G_REF / (2 * v * v);
    const a = (C2.G_REF * T * T / 2 - D(X)) / (X + L / 2);
    if (a <= 0.02) continue;
    const lipH = (a * L) / 2;
    let peak = 0;
    let low = Infinity;
    for (let x = 0; x <= X; x += 1) {
      const h = lipH + a * x + b * x * x + D(x);
      if (h > peak) peak = h;
      if (x > 4 && x < X - 4 && h < low) low = h;
    }
    const descent = ATAN_DEG(-(a + 2 * b * X + gA));
    const ground = ATAN_DEG(-prof.grade(lipS + X));
    const delta = descent - ground;
    if (peak < pk0 || peak > pk1 || delta > C2.DELTA_MAX || low < 0.4) continue;
    if (!best || delta < best.delta) {
      best = { cls, lipS, rampS, rampLen: L, X, T, a, b, lipH, vRef: v, targetS: lipS + X, peak, delta, landDeg: ground, lipDeg: ATAN_DEG(a), gA };
    }
  }
  if (!best) return null;
  // Height samples over the real ground every 2 m (bots, renderer, stunt placement, tests)
  const hs = [];
  const yL = prof.y(best.lipS);
  for (let x = 0; x <= best.X + 1e-6; x += 2) hs.push(best.lipH + best.a * x + best.b * x * x + yL + best.gA * x - prof.y(best.lipS + x));
  best.hs = hs;
  best.step = 2;
  return best;
}

/** Height over the ground x metres past the lip, from the stored samples (0 outside the arc). */
export function arcHeightAt(arc, x) {
  if (x <= 0) return arc.lipH;
  const f = x / arc.step;
  const i = Math.floor(f);
  if (i >= arc.hs.length - 1) return Math.max(0, arc.hs[arc.hs.length - 1] ?? 0);
  return arc.hs[i] + (arc.hs[i + 1] - arc.hs[i]) * (f - i);
}

/** Height over the take-off grade line (no ground term): what the rider's vy integrates. */
export function arcLineHeight(arc, x) {
  return arc.lipH + arc.a * x + arc.b * x * x;
}

/** Air speed and gravity for a rider leaving the lip at `speed` (clamped to the arc's band). */
export function solveArcLaunch(arc, speed) {
  const vAir = Math.max(C2.ARC_V_MIN * arc.vRef, Math.min(C2.ARC_V_MAX * arc.vRef, speed));
  return { vAir, g: -2 * arc.b * vAir * vAir, vy: arc.a * vAir };
}
