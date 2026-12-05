// APEX DROP — Course 2 speed model (plans/terrain-course/PLAN.md, sections 2.2 and 6.5).
//
// Terrain now changes speed: benches slow you, faces speed you up (R7), and every biome in a lap
// is faster than the one before it (BIOME_RAMP). The runtime (terrain.paceMul) and the generator's
// speed budget (refSpeed) use the same functions, so the jumps are sized for the speed you have.

import { C2 } from './tuning.js';

/** Cruise and accel multiplier for a ground grade (negative = downhill). */
export function paceMulForGrade(grade) {
  const k = C2.PACE_K * (C2.PACE_PIVOT - grade);
  return 1 + Math.max(C2.PACE_MIN, Math.min(C2.PACE_MAX, k));
}

/** The biome's place in the speed ramp (1 for anything unknown). */
export function biomeRamp(id) {
  return C2.BIOME_RAMP[id] ?? 1;
}

/** Reference cruise for a biome on a lap: its home vehicle, no boost, on 13 degree ground. */
export function refCruise(id, lap) {
  return ((C2.V_HOME[id] ?? 60) + C2.LAP_SPEED_STEP * Math.min(lap, C2.LAP_CAP)) * biomeRamp(id);
}

/**
 * The speed budget: the reference rider integrated over a biome's profile, sampled every metre
 * from s0 to s1. `grade(s)` is the profile's grade. Returns { s0, v: Float32Array } where v[i] is
 * the speed at s0 + i.
 */
export function refSpeed(grade, s0, s1, id, lap, v0) {
  const V = refCruise(id, lap);
  const acc = C2.REF_ACCEL[id] ?? 20;
  const n = Math.ceil(s1 - s0) + 1;
  const v = new Float32Array(n);
  const t = new Float32Array(n);
  let sp = v0;
  let time = 0;
  const ds = 0.25;
  let s = s0;
  v[0] = sp;
  for (let i = 1; i < n; i++) {
    for (let k = 0; k < 4; k++) {
      const m = paceMulForGrade(grade(s));
      const top = V * m;
      const a = acc * m;
      const dt = ds / Math.max(5, sp);
      sp = sp < top ? Math.min(top, sp + a * dt) : Math.max(top, sp - C2.REF_DRAG * dt);
      time += dt;
      s += ds;
    }
    v[i] = sp;
    t[i] = time;
  }
  return { s0, v, t, at: (x) => v[Math.max(0, Math.min(n - 1, Math.round(x - s0)))], timeAt: (x) => t[Math.max(0, Math.min(n - 1, Math.round(x - s0)))] };
}
