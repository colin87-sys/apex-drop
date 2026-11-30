// APEX DROP — keep ?anim=2 riders out of the course geometry (render side only; the sim is unchanged).
//
//  * floorAt: the height of the ramp under (s, u): kickers, thermal ramps and bonus rollers rise as t^2 * lip over
//    their length (the same profile the sim rides). A rider sliding through a crash, or a bot, never sinks into a
//    ramp, and the body pitches with the ramp face (nose up toward the lip) instead of meeting it flat.
//  * pushOutU: a sideways nudge (in u) out of rocks, trees, unsmashed crates and rails while tumbling, so a crash
//    slides past an obstacle rather than through it.

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function rampFloor(f, s, u, len, width, lip, out) {
  if (s < f.s || s > f.s + len || Math.abs(u - f.u) > width * 0.5) return false;
  const t = clamp((s - f.s) / len, 0, 1);
  const h = t * t * lip;
  if (h > out.h) { out.h = h; out.slope = (2 * t * lip) / len; }
  return true;
}

/** Ramp floor under (s, u): { h, slope } (dh/ds), zero on open snow. Reuses `out`. */
export function floorAt(course, s, u, out = { h: 0, slope: 0 }) {
  out.h = 0; out.slope = 0;
  if (!course) return out;
  const feats = course.features || [];
  for (let i = 0; i < feats.length; i++) {
    const f = feats[i];
    if (f.type !== 'kicker' && f.type !== 'rings') continue;
    rampFloor(f, s, u, f.length || 9, f.width || 6, f.lipHeight || 2, out);
  }
  const mks = course.miniKickers || [];
  for (let i = 0; i < mks.length; i++) {
    const mk = mks[i];
    rampFloor(mk, s, u, mk.length || 9, mk.width || 5, mk.lipHeight || 1.9, out);
  }
  return out;
}

/**
 * Sideways offset (u) that keeps a body of half-width `body` clear of obstacles and rails near (s, u).
 * Only for low bodies (a crash, a slide): riders on their feet already collide in the sim.
 */
export function pushOutU(course, s, u, h, body = 0.55) {
  if (!course) return 0;
  let du = 0;
  const obs = course.obstacles || [];
  for (let i = 0; i < obs.length; i++) {
    const o = obs[i];
    if (o.smashed) continue;
    const r = (o.radius || 1.2) + body;
    const ds = s - o.s;
    if (Math.abs(ds) >= r || h > (o.height || 2) + 0.2) continue;
    const reach = Math.sqrt(r * r - ds * ds); // the obstacle's half-width at this s (round footprint)
    const d = u + du - o.u;
    if (Math.abs(d) < reach) du += (d >= 0 ? 1 : -1) * reach - d;
  }
  const feats = course.features || [];
  for (let i = 0; i < feats.length; i++) {
    const f = feats[i];
    if (f.type !== 'rail' || s < f.s || s > (f.sEnd ?? f.s + (f.length || 36)) || h > (f.height || 1.5)) continue;
    const reach = 0.25 + body;
    const t = clamp((s - f.s) / (f.length || 36), 0, 1);
    const d = u + du - (f.u + Math.sin(t * Math.PI) * (f.kinkU || 0)); // same curve as the sim's rail
    if (Math.abs(d) < reach) du += (d >= 0 ? 1 : -1) * reach - d;
  }
  return du;
}
