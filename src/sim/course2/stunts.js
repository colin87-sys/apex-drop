// APEX DROP — Course 2 stunt checks (plans/terrain-course/PLAN.md, section 5).
//
// Pure functions: given a stunt record and the rider's step (previous and current s, u, h), say
// what happened. The sim applies the result (points, boost, glance). Nothing here allocates on
// the common path (no crossing).

import { C2 } from './tuning.js';

export const MISS = 0;
export const THREADED = 1;
export const RIM = 2;
export const CLEARED = 3;
export const GLANCE = 4;
export const SMASH = 5;

/**
 * Hoop: when the rider crosses its plane (prevS < sc <= s), interpolate u and h there and test the
 * body centre against the opening. Returns MISS when not crossing or nowhere near.
 */
export function hoopCross(st, prevS, s, prevU, u, prevH, h, inAir) {
  if (!(prevS < st.sc && s >= st.sc)) return -1;
  const t = s > prevS ? (st.sc - prevS) / (s - prevS) : 1;
  const pu = prevU + (u - prevU) * t;
  const ph = prevH + (h - prevH) * t + C2.HOOP_BODY;
  if (st.box) {
    const du = Math.abs(pu - st.u);
    const half = st.box.w / 2;
    if (inAir && du <= half - 0.3 && ph >= st.box.h0 + 0.3 && ph <= st.box.h1 - 0.3) return THREADED;
    if (du <= half + 0.8 && ph <= st.box.h1 + 0.8) return RIM;
    return MISS;
  }
  const d = Math.hypot(pu - st.u, ph - st.h);
  if (inAir && d <= st.r - C2.HOOP_PASS_IN) return THREADED;
  if (d <= st.r + st.tube + C2.HOOP_RIM_OUT) return RIM;
  return MISS;
}

/** Jump-over prop: when the rider passes its centre line inside its width. */
export function overCross(st, prevS, s, u, h, inAir, canSmash) {
  if (!(prevS < st.sc && s >= st.sc)) return -1;
  if (Math.abs(u - st.u) > st.w / 2 + 0.5) return MISS;
  if (inAir && h > st.top + C2.OVER.pass) return CLEARED;
  if (st.smashable && canSmash) return SMASH;
  return GLANCE;
}

/** Lateral assist toward a hoop in the last HOOP_ASSIST.t seconds before its plane (m/s, signed). */
export function hoopAssist(st, s, u, speed) {
  const ahead = st.sc - s;
  if (ahead <= 0 || ahead > C2.HOOP_ASSIST.t * speed) return 0;
  const du = st.u - u;
  const reach = (st.box ? st.box.w / 2 : st.r) + C2.HOOP_ASSIST.reach;
  if (Math.abs(du) > reach || Math.abs(du) < 0.05) return 0;
  return Math.sign(du) * Math.min(C2.HOOP_ASSIST.rate, Math.abs(du) * 6);
}
