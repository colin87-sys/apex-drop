// APEX DROP — level previewer: the design rider's racing line (no three.js, runs in node tests).
//
// Everything here is read from the live course code, never copied: the lap planner's designed
// jumps (lip, knuckle, sweet spot, speed band), the terrain's surface (groundY / deckY), the
// Rift corridor and its glide height, and the sim's own flight model (air.js). The line is what
// a rider at each biome's design speed does: rides the centre, lines up on each designed kicker,
// flies the speed-solved launch exactly like ApexGame._solveKickerVy, and glides the Rift.

import { flightCorridor, flightPace } from '../sim/flight.js';
import { BIOMES, GRAVITY, TICK, TRACK } from '../sim/constants.js';
import { BIOME_DESIGN, gradeLanding, v1TargetX } from '../sim/grammar.js';
import { LAP_LENGTH, RIFT_PHASE1 } from '../sim/planner.js';
import { flyToTouchdown, gravityAccel, solveLaunchVy } from '../sim/air.js';
import { bossKick, bossPerch, bossPerchDeck, bossPerchFloat, solveBossLaunch } from '../sim/boss.js';
import { VEHICLES } from '../sim/constants.js';
import { railH, railT, railU } from '../sim/rails.js';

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

/**
 * Pace speed (m/s) at s (plans/course-pacing 6.1): the speed riders really ride each biome at,
 * which every feature length is designed for. The racing line and its time axis use it.
 */
export function paceSpeedAt(terrain, s) {
  const b = terrain.getBiomeInfo(s);
  const a = BIOME_DESIGN[b.biome.id].paceSpeed;
  const n = BIOME_DESIGN[b.nextBiome.id].paceSpeed;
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
export function flyJump(terrain, j, speed, floated = false) {
  const u = j.u;
  const ground = (s) => terrain.groundY(s, u);
  const y0 = terrain.deckY(j.lipS, u) + j.lipH;
  const ref = terrain.baseYSlope(j.lipS);
  const vBand = Math.min(j.band[1], Math.max(j.band[0], speed));
  const target = floated || !j.airT1 ? j.targetS : j.lipS + v1TargetX(j.airT1, j.sweet0 - j.lipS, j.sweet1 - j.lipS, vBand);
  const vy = solveLaunchVy(ground, j.lipS, y0, ref, vBand, target, -6, 48, floated);
  // Same integration order as air.js flyToTouchdown, keeping every tick for drawing
  const res = flyToTouchdown(ground, j.lipS, y0, vy, ref, speed, 5, floated);
  const pts = [[j.lipS, y0]];
  let s = j.lipS;
  let y = y0;
  let v = vy;
  let t = 0;
  while (t < res.t - 1e-9) {
    s += speed * TICK;
    t += TICK;
    v -= gravityAccel(v, t, floated) * TICK;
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
const _cor = { uc: 0, w: 0 };
export function buildRacingLine(terrain, s0, s1, opts = {}) {
  const bossTier = opts.bossTier || 'LEGEND';
  const n = Math.max(2, Math.floor((s1 - s0) / LINE_STEP) + 1);
  const u = new Float32Array(n);
  const y = new Float32Array(n);
  const mode = new Uint8Array(n);
  const speed = new Float32Array(n);
  const t = new Float64Array(n);
  const plans = plansIn(terrain, s0, s1);
  const jumps = [];
  const rifts = [];
  const bosses = [];
  const feats = [];
  for (const p of plans) {
    for (const j of p.jumps) if (j.exitS >= s0 && j.rampS <= s1) jumps.push(j);
    if (p.rift && p.rift.s1 >= s0 && p.rift.s0 <= s1) rifts.push(p.rift);
    for (const b of p.bossJumps || []) if (b.exitS >= s0 && b.windupS <= s1) bosses.push(b);
    // Kickers, mini kickers and rails the design rider takes (one per fork, never into a designed jump)
    for (const f of p.features || []) {
      if (f.boss || f.jump || !(f.type === 'kicker' || f.type === 'rail')) continue;
      feats.push({ kind: f.type, s: f.s, sEnd: f.sEnd ?? f.s + f.length, u: f.u, lipH: f.lipHeight, vy: f.launchVy, h: f.height, rail: f.type === 'rail' ? f : null });
    }
    for (const m of p.miniKickers || []) feats.push({ kind: 'kicker', s: m.s, sEnd: m.s + m.length, u: m.u, lipH: m.lipHeight, vy: m.launchVy, mini: true });
  }
  // Busy spans: designed jumps, boss jumps and the Rift; a feature is taken only clear of them
  // and of the feature taken before it (forks offer several at once: take the kicker)
  const busy = [];
  for (const j of jumps) busy.push([j.rampS - 70, j.landEnd + 30]);
  for (const b of bosses) busy.push([b.windupS - 30, b.exitS + 10]);
  for (const r of rifts) busy.push([r.s0 - 90, r.s1 + 70]);
  feats.sort((a, b) => a.s - b.s || a.u - b.u);
  // Forks offer several at once: take a different one each time so the preview shows them all
  const groups = [];
  for (const f of feats) {
    const last = groups[groups.length - 1];
    if (last && Math.abs(last[0].s - f.s) < 2) last.push(f);
    else groups.push([f]);
  }
  const taken = [];
  let freeFrom = -Infinity;
  let pick = 0;
  for (const grp of groups) {
    const f = grp[pick % grp.length];
    if (f.s < s0 || f.sEnd > s1 || f.s < freeFrom) continue;
    if (busy.some(([a, b]) => f.sEnd + 25 > a && f.s - 20 < b)) continue;
    taken.push(f);
    if (grp.length > 1) pick++;
    // a jib line's next segment follows its pop gap (round 3), so the line takes it too
    freeFrom = f.rail && f.rail.hopTo !== undefined ? f.rail.hopTo - 1 : f.sEnd + (f.kind === "kicker" ? 45 : 20);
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
      // the flight: down the canyon's centre (it bends and pinches)
      const cu = r.flight ? flightCorridor(s - r.biomeS0, r.flight.lap, _cor).uc : 0;
      if (w > 0) uu = uu * (1 - w) + (r.uc + cu) * w;
    }
    for (const f of taken) {
      const w = smooth((s - (f.s - 45)) / 35) * (1 - smooth((s - (f.sEnd + (f.kind === 'kicker' ? 40 : 10))) / 35));
      if (w > 0) uu = uu * (1 - w) + f.u * w;
    }
    // Boss jumps: dead centre from the windup to the end of the landing
    for (const b of bosses) {
      const w = smooth((s - (b.windupS - 40)) / 35) * (1 - smooth((s - b.exitS) / 30));
      if (w > 0) uu *= 1 - w;
    }
    u[i] = uu;
    y[i] = terrain.groundY(s, uu);
    speed[i] = paceSpeedAt(terrain, s);
  }

  // Kicker ramps and flights
  const flights = [];
  for (const j of jumps) {
    const vc = paceSpeedAt(terrain, j.lipS);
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
        y[i] = Math.max(terrain.groundY(s, j.u), ya + ((yb - ya) * (s - sa)) / (sb - sa));
        u[i] = j.u;
        mode[i] = MODE_AIR;
      }
    }
  }

  // Rails: ride the rail top. Kickers: up the ramp and fly the sim's own air model off the lip
  const featFlights = [];
  for (const f of taken) {
    const v = paceSpeedAt(terrain, f.s);
    if (f.kind === 'rail') {
      // ride the rail top along its shape, then the jib line's hop over the pop gap
      const R = f.rail;
      for (let s = Math.ceil(f.s); s <= f.sEnd; s++) {
        const i = Math.round((s - s0) / LINE_STEP);
        if (i >= 0 && i < n) {
          const t = railT(R, s);
          u[i] = railU(R, t);
          y[i] = terrain.groundY(s, u[i]) + railH(R, t);
        }
      }
      if (R.hopTo !== undefined) {
        const eu = railU(R, 1);
        const h0 = railH(R, 1);
        for (let s = Math.ceil(f.sEnd); s < R.hopTo; s++) {
          const i = Math.round((s - s0) / LINE_STEP);
          const k = (s - f.sEnd) / (R.hopTo - f.sEnd);
          if (i >= 0 && i < n) {
            u[i] = eu;
            y[i] = terrain.groundY(s, eu) + h0 * (1 - k) + 1.0 * k + 4 * k * (1 - k) * (R.stepDown ? 1.8 : 0.9);
            mode[i] = MODE_AIR;
          }
        }
      }
      continue;
    }
    const len = Math.max(1, f.sEnd - f.s);
    for (let s = Math.ceil(f.s); s <= f.sEnd; s++) {
      const i = Math.round((s - s0) / LINE_STEP);
      const k = (s - f.s) / len;
      if (i >= 0 && i < n) {
        y[i] = terrain.groundY(s, f.u) + f.lipH * k * k;
        u[i] = f.u;
      }
    }
    const veh = VEHICLES[homeVehicleAt(terrain, f.s)] || VEHICLES.board;
    const ground = (s) => terrain.groundY(s, f.u);
    const ref = terrain.baseYSlope(f.sEnd);
    let ys = ground(f.sEnd) + f.lipH;
    let vv = f.vy * (veh.kickerMul || 1);
    let ss = f.sEnd;
    let tt = 0;
    const pts = [[ss, ys]];
    while (tt < 8) {
      ss += v * TICK;
      tt += TICK;
      vv -= gravityAccel(vv, tt) * TICK;
      ys += (vv + v * ref) * TICK;
      if (ys <= ground(ss) && tt > 0.05) break;
      pts.push([ss, ys]);
    }
    featFlights.push({ feature: f, pts, airTime: tt });
    for (let k = 1; k < pts.length; k++) {
      const [sa, ya] = pts[k - 1];
      const [sb, yb] = pts[k];
      for (let s = Math.ceil(sa); s < sb; s++) {
        const i = Math.round((s - s0) / LINE_STEP);
        if (i < 0 || i >= n) continue;
        y[i] = Math.max(terrain.groundY(s, f.u), ya + ((yb - ya) * (s - sa)) / (sb - sa));
        u[i] = f.u;
        mode[i] = MODE_AIR;
      }
    }
  }

  // Boss jumps: up the tower kicker and the float arc the sim solves for the chosen tier
  // (LEGEND by default; APEX only exists on the finale, ROOKIE/PRO land short of it)
  const bossFlights = [];
  for (const b of bosses) {
    const tier = b.zones[bossTier] ? bossTier : b.zones.LEGEND ? 'LEGEND' : b.tierNames[b.tierNames.length - 1];
    const z = b.zones[tier];
    const v = designSpeedAt(terrain, b.lipS) * bossKick(b.n).fwd;
    const len = b.lipS - b.rampS;
    for (let s = Math.ceil(b.rampS); s <= b.lipS; s++) {
      const i = Math.round((s - s0) / LINE_STEP);
      const k = (s - b.rampS) / len;
      if (i >= 0 && i < n) y[i] = terrain.groundY(s, 0) + b.lipH * k * k;
    }
    const y0 = terrain.groundY(b.lipS, 0) + b.lipH;
    const g0 = terrain.baseYSlope(b.lipS);
    const X = z.x;
    const H = y0 + g0 * X - terrain.groundY(b.lipS + X, 0);
    const sol = solveBossLaunch(v, X, z.apex, H);
    const setAir = (x, yy) => {
      const s = b.lipS + x;
      const i = Math.round((s - s0) / LINE_STEP);
      if (i < 0 || i >= n) return;
      y[i] = Math.max(terrain.groundY(s, 0), yy);
      u[i] = 0;
      mode[i] = MODE_AIR;
    };
    // A LEGEND flight with a perch (the sim's _bossPerch): the float ends on the deck's near
    // edge, rides the deck, and leaves its far edge at full gravity down to the landing
    const d = tier === 'LEGEND' ? bossPerchDeck(b, terrain) : null;
    const floatEnd = d ? d.x0 : X;
    for (let x = 0; x <= floatEnd; x += 1) {
      const t = x / sol.v;
      setAir(x, y0 + g0 * x + sol.vy * t - 0.5 * sol.g * t * t);
    }
    let x1 = X;
    if (d) {
      const slope = (d.y1 - d.y0) / (d.x1 - d.x0);
      for (let x = Math.ceil(d.x0); x <= d.x1; x += 1) setAir(x, d.y0 + slope * (x - d.x0));
      x1 = d.x1;
      if (bossPerch(b.n).float) {
        // a float perch floats on to the LEGEND zone (the sim's bossPerchFloat)
        const fl = bossPerchFloat(b, terrain, d.x1, d.y1, sol.v, g0);
        for (let x = 1; x <= X - d.x1; x += 1) {
          const t = x / fl.v;
          setAir(d.x1 + x, d.y1 + g0 * x + fl.vy * t - 0.5 * fl.g * t * t);
        }
        x1 = X;
      } else {
        // off the far edge: world vertical speed along the deck plus the pop, then GRAVITY
        let vy = slope * sol.v + bossPerch(b.n).pop;
        let yy = d.y1;
        const dt = 1 / sol.v;
        for (let k = 0; k < 2000; k++) {
          x1 += 1;
          vy -= GRAVITY * dt;
          yy += vy * dt;
          if (yy <= terrain.groundY(b.lipS + x1, 0)) break;
          setAir(x1, yy);
        }
      }
    }
    bossFlights.push({ boss: b, tier, T: sol.T, g: sol.g, apex: sol.apex, s0: b.lipS, s1: b.lipS + x1, speed: sol.v, perch: d || null });
  }

  // The Rift: the wingsuit glide line RIFT_PHASE1.glide metres above the corridor floor,
  // eased in off the cliff edge and back down to the deck after the Out
  for (const r of rifts) {
    if (r.flight) {
      // the flight: the authored flight line, from the lip to touchdown
      for (let i = 0; i < n; i++) {
        const s = s0 + i * LINE_STEP;
        if (s < r.s0 || s > r.s1) continue;
        const line = terrain.riftLine(s);
        y[i] = terrain.toDeckWorld(s, u[i], line ? line.h : 0).y;
        mode[i] = MODE_GLIDE;
        speed[i] = flightPace(s - r.biomeS0, r.flight.lap);
      }
      continue;
    }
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
      y[i] = Math.max(target, terrain.groundY(s, u[i]));
      mode[i] = s <= r.s1 + 50 ? MODE_GLIDE : MODE_GROUND;
    }
  }

  // Time at pace speed
  for (let i = 1; i < n; i++) t[i] = t[i - 1] + LINE_STEP / Math.max(5, speed[i - 1]);

  return { s0, s1, n, step: LINE_STEP, u, y, mode, speed, t, jumps, flights, rifts, bossFlights, featFlights, taken, bossTier, duration: t[n - 1] };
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
