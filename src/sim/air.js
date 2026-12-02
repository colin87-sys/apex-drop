// APEX DROP — shared flight model (plans/course-redesign, section 6).
//
// Airborne riders keep `vy` RELATIVE to a reference grade line (the slope they took off from),
// exactly like before, but their world height is integrated: y += (vy + speed * refGrade) * dt.
// On a uniform slope nothing changes; over landforms the ground falls away (step-downs, landings)
// or rises (step-ups), so terrain under a jump finally matters. The planner and the game use the
// same integrator so designed landings match what the sim does.

import { GRAVITY, PHYSICS, TICK } from './constants.js';

/** Apex float on trick launches under air tricks v2 (?air=2): gravity x FLOAT_MUL while |vy| < FLOAT_BAND. */
export const FLOAT_BAND = 8;
export const FLOAT_MUL = 0.5;

/**
 * Vertical acceleration (m/s², positive = down) for the sim's arcade gravity. The one gravity
 * formula: the game (air v1 and v2), the air-trick predictor and the jump solver all call it.
 * `floated`: the air v2 apex float (no long-air extra downforce when floated).
 */
export function gravityAccel(vy, airT, floated = false) {
  const fm = vy < 0 ? PHYSICS.fallGravityMul : 1.0;
  let g = GRAVITY * fm;
  if (floated && Math.abs(vy) < FLOAT_BAND) g *= FLOAT_MUL;
  const extraDown = !floated && airT > 1.15 ? (airT - 1.15) * 16 : 0;
  return g + extraDown;
}

/**
 * Fly a ballistic ground-vehicle trajectory over `groundAt(s)` (world y of the surface under the
 * rider) from the lip and return where it touches down. Mirrors ApexGame.step + _stepAir order:
 * s advances first, then gravity, then height, then the touchdown check.
 */
export function flyToTouchdown(groundAt, s0, y0, vyRel, refGrade, speed, maxT = 5, floated = false) {
  let s = s0;
  let y = y0;
  let vy = vyRel;
  let t = 0;
  let apex = y0;
  const dt = TICK;
  while (t < maxT) {
    s += speed * dt;
    t += dt;
    vy -= gravityAccel(vy, t, floated) * dt;
    y += (vy + speed * refGrade) * dt;
    if (y > apex) apex = y;
    const g = groundAt(s);
    if (y <= g) {
      return { s, t, y, vyRel: vy, vyWorld: vy + speed * refGrade, apex: apex - y0, ground: g };
    }
  }
  return { s, t, y, vyRel: vy, vyWorld: vy + speed * refGrade, apex: apex - y0, ground: groundAt(s), timedOut: true };
}

/** Bisection: relative launch vy that touches down at `targetS` (fixed iteration count = deterministic). */
export function solveLaunchVy(groundAt, s0, y0, refGrade, speed, targetS, vyLo = -6, vyHi = 48, floated = false) {
  let lo = vyLo;
  let hi = vyHi;
  for (let i = 0; i < 28; i++) {
    const m = (lo + hi) * 0.5;
    const r = flyToTouchdown(groundAt, s0, y0, m, refGrade, speed, 5, floated);
    if (r.timedOut || r.s > targetS) hi = m;
    else lo = m;
  }
  return (lo + hi) * 0.5;
}

/** Descent angle (deg, positive = falling) of a touchdown relative to horizontal. */
export function descentDeg(vyWorld, speed) {
  return (Math.atan2(-vyWorld, Math.max(1, speed)) * 180) / Math.PI;
}
