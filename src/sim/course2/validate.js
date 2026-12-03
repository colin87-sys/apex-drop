// APEX DROP — Course 2 validation (plans/terrain-course/PLAN.md, section 6.7).
//
// The generator's gate and the tests' oracle: every rule the course promises is re-checked on
// the finished biome. A failing biome is regenerated with the next salt.

import { C2 } from './tuning.js';
import { arcHeightAt, solveArcLaunch } from './arc.js';

const SPEED_FACTORS = [0.5, 0.8, 1.0, 1.3, 1.6];

/**
 * Fly an arc kicker the way the sim does (60 Hz): returns { x, t, peak } of the touchdown for a
 * rider arriving at the lip at `speed`. `prof` is the profile, used for the real ground.
 */
export function flyArc(arc, speed, prof, dt = 1 / 60) {
  const { vAir, g, vy: vy0 } = solveArcLaunch(arc, speed);
  let h = arc.lipH; // over the take-off line
  let vy = vy0;
  let x = 0;
  let t = 0;
  let peak = 0;
  const yL = prof.y(arc.lipS);
  for (let i = 0; i < 600; i++) {
    vy -= g * dt;
    h += vy * dt;
    x += vAir * dt;
    t += dt;
    const over = h + yL + arc.gA * x - prof.y(arc.lipS + x);
    if (over > peak) peak = over;
    if (over <= 0) return { x, t, peak, vAir };
  }
  return { x, t, peak, vAir };
}

export function validateBiome(out, G2) {
  const errors = [];
  const warn = [];
  const { prof, speed } = G2;
  const err = (m) => errors.push(m);
  // Crest launches (R6): no roll-over launches the reference rider
  for (const p of G2.pieces) {
    if (p.kind !== 'trans' || !p.convex) continue;
    const kap = Math.abs(p.g1 - p.g0) / p.len;
    const v = speed.at(p.s1);
    if (v * v * kap > 40.3) err(`crest launch at ${p.s0.toFixed(0)}: v ${v.toFixed(1)}`);
    if ((v + 18) * (v + 18) * kap > 40.3) warn.push(`nitro crest air at ${p.s0.toFixed(0)}`);
  }
  // Arcs
  const firstFace = G2.slots.find((s) => s.cls === 'F');
  for (const j of out.jumps) {
    const arc = j.arc;
    if (!arc) continue;
    const [p0, p1] = C2.PEAK[j.size];
    if (arc.peak < p0 - 0.3 || arc.peak > p1 + 0.3) err(`peak ${arc.peak.toFixed(1)} outside ${j.size}`);
    if (arc.delta > C2.DELTA_MAX) err(`landing mismatch ${arc.delta.toFixed(1)}`);
    for (const f of SPEED_FACTORS) {
      const r = flyArc(arc, arc.vRef * f, prof);
      if (Math.abs(arc.lipS + r.x - arc.targetS) > C2.LAND_TOL) err(`${j.size} at ${f}x lands ${(arc.lipS + r.x - arc.targetS).toFixed(1)} m off`);
    }
    if ((j.size === 'L' || j.size === 'XL') && firstFace && j.rampS < firstFace.s0) err(`${j.size} before the first face`);
    if (G2.opening && (j.size !== 'S') && j.rampS < G2.s0 + C2.FIRST_M_MIN_S) err('M or bigger before s = 130 on lap 0');
  }
  // Landing keep-outs (R24): nothing starts on a landing
  const starts = [];
  for (const f of out.features) if (f.type !== 'kicker') starts.push([f.s, f.sEnd, f.u, f.type]);
  for (const k of out.miniKickers) starts.push([k.s, k.s + (k.length || 9), k.u, 'mini']);
  for (const p of out.pads) starts.push([p.s, p.s + p.length, p.u, 'pad']);
  for (const j of out.jumps) {
    const a = j.targetS - C2.KEEPOUT_BEFORE;
    const b = j.landEnd;
    for (const [s, e, , t] of starts) if (e > a && s < b) err(`${t} at ${s.toFixed(0)} on the landing of ${j.size} at ${j.targetS.toFixed(0)}`);
    for (const k of out.features) if (k.type === 'kicker' && k.s > a && k.s < b) err('kicker ramp on a landing');
  }
  // Jib safety (R26): rails only on benches, decks and the carry
  const flat = G2.slots.filter((s) => s.cls === 'B' || s.cls === 'D' || s.cls === 'K');
  for (const f of out.features) {
    if (f.type !== 'rail') continue;
    if (!flat.some((s) => f.s >= s.s0 - 0.5 && f.sEnd <= s.s1 + 0.5)) err(`rail at ${f.s.toFixed(0)} off a bench`);
  }
  // Pops (R18)
  for (const k of out.miniKickers) if ((k.launchVy || 0) > C2.POP_VY_MAX) err(`pop ${k.launchVy} too strong`);
  for (const f of out.features) if (f.type === 'kicker' && !f.arc && f.launchVy > C2.POP_VY_MAX) err('legacy kicker in course 2');
  // Hoops and jump-overs
  const jumpOf = new Map(out.jumps.map((j) => [j.id, j]));
  const featOf = new Map(out.features.filter((f) => f.jump).map((f) => [f.jump.id, f]));
  for (const st of out.stunts || []) {
    const j = jumpOf.get(st.jumpId);
    if (!j) {
      err('stunt without a jump');
      continue;
    }
    const x = st.sc - j.lipS;
    const ah = arcHeightAt(j.arc, x);
    if (st.kind === 'hoop') {
      if (!st.box && st.h - st.r - st.tube < C2.HOOP_CLEAR) err('hoop rim too low');
      if (!st.offset && Math.abs(ah + C2.HOOP_BODY - st.h) > 0.3) err('line hoop off the arc');
    } else {
      const feat = featOf.get(j.id);
      if (Math.abs(st.u - feat.u) + st.w / 2 > 0.72 * feat.width - C2.OVER.catchMargin + 1e-6) err(`prop ${st.skin} outside the catch shadow`);
      const need = st.top + (j.size === 'S' ? C2.OVER.clearS : C2.OVER.clear);
      for (let s = st.s; s <= st.sEnd; s += 0.5) if (arcHeightAt(j.arc, s - j.lipS) < need - 0.05) err(`prop ${st.skin} not cleared`);
    }
  }
  for (const f of out.funnels || []) if (f.sEnd > G2.s1 - 30) err('funnel too close to the biome end');
  return { ok: errors.length === 0, errors, warn };
}
