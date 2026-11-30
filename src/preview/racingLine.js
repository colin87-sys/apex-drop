// APEX DROP — level previewer: the design rider's racing line (no three.js, runs in node tests).
//
// Everything here is read from the live course code, never copied: the lap planner's designed
// jumps (lip, knuckle, sweet spot, speed band), the terrain's surface (groundY / deckY), the
// Rift corridor and its glide height, and the sim's own flight model (air.js). The line is what
// a rider at each biome's design speed does: rides the centre, lines up on each designed kicker,
// flies the speed-solved launch exactly like ApexGame._solveKickerVy, and glides the Rift.

import { BIOMES, TICK, TRACK } from '../sim/constants.js';
import { BIOME_DESIGN, gradeLanding } from '../sim/grammar.js';
import { LAP_LENGTH, RIFT_PHASE1 } from '../sim/planner.js';
import { flyToTouchdown, gravityAccel, solveLaunchVy } from '../sim/air.js';

export const LINE_STEP = 1; // metres between line samples
export const MODE_GROUND = 0;
export const MODE_AIR = 1;
export const MODE_GLIDE = 2;

const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** Design speed (m/s) at s, blended across each biome boundary like the visuals. */
export function designSpeedAt(terrain, s) {
  const b = terrain.getBiomeInfo(s);
  const a = BIOME_DESIGN[b.biome.id].designSpeed;
  const n = BIOME_DESIGN[b.nextBiome.id].designSpeed;
  return a + (n - a) * b.blend;
}

/** Home vehicle of the biome at s (the ride the design rider is on). */
export function homeVehicleAt(terrain, s) {
  return BIOME_DESIGN[terrain.getBiomeInfo(s).biome.id].home;
}

/** Every lap plan touching [s0, s1]. */
export function plansIn(terrain, s0, s1) {
  const out = [];
  const l0 = terrain.layout.lapOf(Math.max(0, s0));
  const l1 = terrain.layout.lapOf(Math.max(0, s1 - 1e-6));
  for (let lap = l0; lap <= l1; lap++) out.push(terrain.planner.plan(lap));
  return out;
}

/**
 * Fly one designed jump at a given speed, the way the sim does: vy is solved for the speed
 * clamped into the jump's band, then the rider flies at their real speed (so slow riders case
 * short and fast riders overshoot). Returns the arc as world-y samples and the landing grade.
 */
export function flyJump(terrain, j, speed) {
  const u = j.u;
  const ground = (s) => terrain.groundY(s, u);
  const y0 = terrain.deckY(j.lipS, u) + j.lipH;
  const ref = terrain.baseYSlope(j.lipS);
  const vBand = Math.min(j.band[1], Math.max(j.band[0], speed));
  const vy = solveLaunchVy(ground, j.lipS, y0, ref, vBand, j.targetS);
  // Same integration order as air.js flyToTouchdown, keeping every tick for drawing
  const res = flyToTouchdown(ground, j.lipS, y0, vy, ref, speed);
  const pts = [[j.lipS, y0]];
  let s = j.lipS;
  let y = y0;
  let v = vy;
  let t = 0;
  while (t < res.t - 1e-9) {
    s += speed * TICK;
    t += TICK;
    v -= gravityAccel(v, t) * TICK;
    y += (v + speed * ref) * TICK;
    pts.push([s, Math.max(y, ground(s))]);
  }
  const grade = gradeLanding(j, res.s);
  return { speed, vy, pts, touchS: res.s, airTime: res.t, apex: res.apex, grade, u };
}

/**
 * Build the racing line over [s0, s1]. Returns typed arrays sampled every LINE_STEP metres:
 * u (lateral), y (world height of the rider's feet), mode (ground / air / glide), speed and
 * t (seconds since s0 at design speed), plus the designed jumps and their flights.
 */
export function buildRacingLine(terrain, s0, s1) {
  const n = Math.max(2, Math.floor((s1 - s0) / LINE_STEP) + 1);
  const u = new Float32Array(n);
  const y = new Float32Array(n);
  const mode = new Uint8Array(n);
  const speed = new Float32Array(n);
  const t = new Float64Array(n);
  const plans = plansIn(terrain, s0, s1);
  const jumps = [];
  const rifts = [];
  for (const p of plans) {
    for (const j of p.jumps) if (j.exitS >= s0 && j.rampS <= s1) jumps.push(j);
    if (p.rift && p.rift.s1 >= s0 && p.rift.s0 <= s1) rifts.push(p.rift);
  }

  // Lateral line: centre of the run, easing onto each designed kicker's lane and back
  for (let i = 0; i < n; i++) {
    const s = s0 + i * LINE_STEP;
    let uu = 0;
    for (const j of jumps) {
      const w = smooth((s - (j.rampS - 60)) / 50) * (1 - smooth((s - j.landEnd) / 45));
      if (w > 0) uu = uu * (1 - w) + j.u * w;
    }
    for (const r of rifts) {
      const w = smooth((s - (r.s0 - 80)) / 60) * (1 - smooth((s - r.s1) / 60));
      if (w > 0) uu = uu * (1 - w) + r.uc * w;
    }
    u[i] = uu;
    y[i] = terrain.groundY(s, uu);
    speed[i] = designSpeedAt(terrain, s);
  }

  // Kicker ramps and flights
  const flights = [];
  for (const j of jumps) {
    const vc = designSpeedAt(terrain, j.lipS);
    const f = flyJump(terrain, j, vc);
    flights.push({ jump: j, design: f });
    // ramp: deck to lip height over the kicker
    for (let s = Math.ceil(j.rampS); s <= j.lipS; s++) {
      const i = Math.round((s - s0) / LINE_STEP);
      if (i < 0 || i >= n) continue;
      const k = (s - j.rampS) / (j.lipS - j.rampS);
      y[i] = terrain.deckY(s, j.u) + j.lipH * k * k;
    }
    for (let k = 1; k < f.pts.length; k++) {
      const [sa, ya] = f.pts[k - 1];
      const [sb, yb] = f.pts[k];
      for (let s = Math.ceil(sa); s < sb; s++) {
        const i = Math.round((s - s0) / LINE_STEP);
        if (i < 0 || i >= n) continue;
        y[i] = ya + ((yb - ya) * (s - sa)) / (sb - sa);
        u[i] = j.u;
        mode[i] = MODE_AIR;
      }
    }
  }

  // The Rift: the wingsuit glide line RIFT_PHASE1.glide metres above the corridor floor,
  // eased in off the cliff edge and back down to the deck after the Out
  for (const r of rifts) {
    const G = RIFT_PHASE1.glide;
    for (let i = 0; i < n; i++) {
      const s = s0 + i * LINE_STEP;
      if (s < r.s0 || s > r.s1 + 70) continue;
      const floor = terrain.groundY(s, r.uc);
      const deck = terrain.deckY(s, r.uc);
      let target;
      if (s <= r.s1) {
        // off the Exit the rider stays near deck height and dives onto the glide line
        const dive = smooth((s - r.s0) / 70);
        target = deck * (1 - dive) + (floor + G) * dive;
        target = Math.max(target, floor + 2);
      } else {
        target = floor + G * (1 - smooth((s - r.s1) / 70));
      }
      y[i] = target;
      mode[i] = s <= r.s1 + 50 ? MODE_GLIDE : MODE_GROUND;
    }
  }

  // Time at design speed
  for (let i = 1; i < n; i++) t[i] = t[i - 1] + LINE_STEP / Math.max(5, speed[i - 1]);

  return { s0, s1, n, step: LINE_STEP, u, y, mode, speed, t, jumps, flights, rifts, duration: t[n - 1] };
}

/** Sample the line at s (linear interpolation). Writes into `out` and returns it. */
export function sampleLine(line, s, out = {}) {
  const f = Math.min(line.n - 1.000001, Math.max(0, (s - line.s0) / line.step));
  const i = Math.floor(f);
  const k = f - i;
  out.s = s;
  out.u = line.u[i] + (line.u[i + 1] - line.u[i]) * k;
  out.y = line.y[i] + (line.y[i + 1] - line.y[i]) * k;
  out.mode = line.mode[k < 0.5 ? i : i + 1];
  out.speed = line.speed[i] + (line.speed[i + 1] - line.speed[i]) * k;
  out.t = line.t[i] + (line.t[i + 1] - line.t[i]) * k;
  return out;
}

/** Inverse of the line's time axis: s at time t (seconds since line.s0). */
export function sAtTime(line, time) {
  const T = line.t;
  if (time <= 0) return line.s0;
  if (time >= T[line.n - 1]) return line.s0 + (line.n - 1) * line.step;
  let lo = 0;
  let hi = line.n - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (T[m] <= time) lo = m;
    else hi = m;
  }
  const k = (time - T[lo]) / Math.max(1e-9, T[hi] - T[lo]);
  return line.s0 + (lo + k) * line.step;
}

/** Lap range helpers (lap numbers start at 1 for people; the planner counts from 0). */
export function lapRange(lap, terrain = null) {
  if (terrain) return [terrain.layout.lapStart(lap - 1), terrain.layout.lapStart(lap)];
  return [(lap - 1) * LAP_LENGTH, lap * LAP_LENGTH];
}

export const BIOME_IDS = BIOMES.map((b) => b.id);
export { LAP_LENGTH, TRACK };
