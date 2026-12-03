// APEX DROP next — alpine kit layout and deterministic scatter (WS5). Pure math, no three.js
// objects, so tests can run it in node against the sim terrain and the WS3 height model.
//
// Track-relative coordinates: s along the track, u lateral (u < 0 left), d = |u| - LIP_U the
// distance beyond the sim's banking lip. The playable half width is 16.5 m and WS4's flank walls
// stand at |u| 17.4 to 20; every prop here stays at d >= 2.6 (|u| >= 20.9), tall props further.
//
// Layout per alpine instance (local s 0..ALPINE_LEN, repeats every cycle of four biomes):
//   set pieces  lodge (left flank, frames hero shot H1 over the fork at s 698), two small chalets,
//               two chairlift lines (towers + stations; chairs move), two parked snowcats
//   scatter     pines on both flanks out to d ~380 (sparse singles near the piste, dense groves
//               with clearings further out and up the valley walls), boulder clusters (more on
//               the stream banks), drifts and berms, neon piste poles with fence runs
// Everything is keyed by a seeded hash of (cycle, s, u), so every client sees the same forest.

import { LIP_U } from '../../terrain/heights.js';
import { TRACK } from '../../../../sim/constants.js';

export const ALPINE_LEN = TRACK.biomeLength;
export const CYCLE_LEN = 4 * ALPINE_LEN;
// The set pieces below were placed for 840 m biomes; K keeps each at the same share of the
// biome (plans/course-pacing Phase B: 1120 m biomes)
const K = ALPINE_LEN / 840;
const k = (ls) => Math.round(ls * K);

// ---------------------------------------------------------------------------------------------
// Set pieces (local s, u). Lodge front faces the track.

export const LODGE = { ls: k(709), u: -51, len: 18, dep: 12 };
export const CHALETS = [
  { ls: k(262), u: -54, len: 11, dep: 8, side: -1 },
  { ls: k(548), u: 52, len: 11, dep: 8, side: 1 },
];
/** Lift lines: tower positions (ls, u); the first and last are stations. */
export const LIFTS = [
  {
    id: 0,
    // hero line framing H1: the first station sits behind the chase cameras, the tall tower at
    // ls 712 stands right of the lodge, and the cable runs on down the left flank
    pts: [
      [k(598), -34],
      [k(655), -31],
      [k(712), -30],
      [k(762), -32],
      [k(810), -35],
      [k(839), -38.5],
    ],
    height: 24,
    hero: 2,
  },
  {
    id: 1,
    pts: [
      [k(168), 44],
      [k(206), 47],
      [k(244), 50.5],
      [k(282), 54],
      [k(320), 58],
      [k(358), 62],
      [k(396), 66],
      [k(434), 70],
      [k(462), 73],
    ],
    height: 10.5,
  },
];
/** Hand-placed slim hero pines (ls, u, scale) framing hero shot H1: between the left flank wall
 *  and the stream, past the lodge, canopy clear of the walls (|u| - 2.5 * scale > 20). */
export const HERO_PINES = [
  [k(726), -24.2, 1.4],
  [k(743), -23.8, 1.3],
  [k(761), -24.4, 1.5],
  [k(779), -24.0, 1.3],
];
/** Round 3: a tall grove (ls, u, scale) behind the lodge and around the lift's lower end, so the
 *  H1 trees_rocks / lodge_lift views get the key art's big snow-loaded pines (24-30 m). */
export const HERO_GROVE = [
  [k(774), -49, 2.6],
  [k(788), -60, 3.2],
  [k(797), -47, 2.5],
  [k(807), -69, 3.5],
  [k(819), -54, 3.0],
  [k(831), -64, 3.4],
  [k(781), -76, 3.1],
  [k(823), -80, 3.2],
  [k(812), -45, 2.6],
  [k(834), -49, 2.7],
  [k(764), -73, 2.9],
  [k(796), -86, 3.4],
];
export const SNOWCATS = [
  { ls: k(764), u: -55, yaw: 0.5 },
  { ls: k(322), u: 34, yaw: -2.6 },
];

/**
 * Vista dressing (range.js): massifs and forested foothills ahead of and beside the alpine valley,
 * [ls, u, H, R, ridges, kind]. They stand where the valley opens toward the next biome (local s
 * 950..1750, below the canyon rim) so the chase camera sees them over the course's horizon, and
 * they are shown only while the alpine far layer is (core/transition.js farId). Footprints stay
 * >= 40 m clear of the course at every s (tested).
 */
export const RANGE = [
  // forested foothills (massifGeo 'hill': [ls, u, H, R, ridges, kind])
  [k(1080), 178, 150, 112, 3, 'hill'],
  [k(1150), -215, 120, 130, 3, 'hill'],
  [k(1040), -180, 100, 110, 3, 'hill'],
  [k(950), -265, 120, 150, 3, 'hill'],
];

/**
 * Round 3: crest-line ridges (range.js ridgeGeo) replace the lone spires. Each one shows the
 * camera its broad side (summits along u at one ls) and runs away from the course, so the H1 /
 * G-c view gets layered ranges right and left of the canyon pass. summits: [u, h, Df, Db];
 * heights were tuned so the crests land where the key art has its range (tools: alpine-cam +
 * a projection of the summits through the staged cameras). endL [low u end, high u end]: the end
 * facing the course is a steep buttress. Everything stays < ~880 m from the H1 / G-c cameras
 * (the WS3 vista ring hides what is farther).
 */
export const RIDGES = [
  // right, far: the big snow range over the pass
  { ls: k(1320), endL: [95, 160], summits: [[138, 320, 288, 192], [235, 453, 408, 272], [385, 471, 424, 283]] },
  // right, near: lower, more forest, in front of it
  { ls: k(1150), endL: [80, 150], forest: 1.6, snow: 0.6, summits: [[140, 222, 200, 133], [285, 267, 240, 160], [450, 286, 257, 172]] },
  // left, far
  { ls: k(1380), endL: [160, 120], summits: [[-465, 326, 293, 196], [-305, 337, 303, 202], [-190, 236, 212, 142]] },
];

// ---------------------------------------------------------------------------------------------
// Hash / noise

export function hash2(a, b, seed = 0) {
  let h = Math.imul((a * 73856093) ^ (b * 19349663) ^ (seed * 83492791), 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function rng(seed) {
  let a = (seed >>> 0) ^ 0x2545f491;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const sm = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 2D value noise in [0, 1]. */
export function vnoise(x, y, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/** Lateral distance beyond the lip of the resort stream centre (left flank): WS3 heights.js. */
export function streamD(s) {
  return 7.2 + 2.2 * Math.sin(s * 0.019 + 1.3) + 1.1 * Math.sin(s * 0.051);
}

function segDist(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(px - ax - vx * t, py - ay - vy * t);
}

/** True when a prop of radius r at (ls, u) would touch a set piece. */
export function inSetPiece(ls, u, r = 0) {
  if (Math.abs(ls - LODGE.ls) < LODGE.len / 2 + 9 + r && u < LODGE.u + LODGE.dep / 2 + 9 + r && u > LODGE.u - LODGE.dep / 2 - 10 - r) return true;
  for (const c of CHALETS) {
    if (Math.abs(ls - c.ls) < c.len / 2 + 6 + r && Math.abs(u - c.u) < c.dep / 2 + 7 + r) return true;
  }
  for (const L of LIFTS) {
    const P = L.pts;
    for (let i = 0; i < P.length - 1; i++) {
      if (segDist(ls, u, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]) < 6.5 + r) return true;
    }
    // stations
    const a = P[0];
    const b = P[P.length - 1];
    if (Math.hypot(ls - a[0], u - a[1]) < 9 + r || Math.hypot(ls - b[0], u - b[1]) < 9 + r) return true;
  }
  for (const c of SNOWCATS) if (Math.hypot(ls - c.ls, u - c.u) < 7 + r) return true;
  return false;
}

// ---------------------------------------------------------------------------------------------
// Scatter

/** Trees closer than this lateral distance beyond the lip are drawn by the merged near layer. */
export const NEAR_D = 50;
export const MIN_D = 2.6;

/**
 * Scatter one alpine instance. T: sim terrain (centerX), height(s, u): visual ground height.
 * cycle: index of the four-biome cycle (local s 0 = cycle * CYCLE_LEN). density in (0, 1] thins the
 * scatter (tier knob). Returns { trees, rocks, drifts, poles } arrays of plain records with world
 * positions (x, y, z) and track coordinates (s, u, d).
 */
export function scatterAlpine(T, height, cycle = 0, density = 1, seed = 229) {
  const g = scatterAlpineGen(T, height, cycle, density, seed);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** Generator form for core/assets.js sliceJob: yields between small batches of work. */
export function* scatterAlpineGen(T, height, cycle = 0, density = 1, seed = 229) {
  const S0 = cycle * CYCLE_LEN;
  const key = (seed * 31 + cycle * 7919) | 0;
  const R = rng(key ^ 0x51a7);
  const trees = [];
  const rocks = [];
  const drifts = [];
  const poles = [];
  const groundMin = (s, u, r) => {
    let y = height(s, u);
    y = Math.min(y, height(s + r, u), height(s - r, u), height(s, u + r), height(s, u - r));
    return y;
  };
  const slope = (s, u) => Math.max(Math.abs(height(s, u + 2) - height(s, u - 2)), Math.abs(height(s + 2, u) - height(s - 2, u))) / 4;
  const world = (rec, s, u, y) => {
    rec.s = s;
    rec.u = u;
    rec.x = T.centerX(s) + u;
    rec.y = y;
    rec.z = -s;
    return rec;
  };

  let work = 0;
  // --- pines -----------------------------------------------------------------------------------
  for (const side of [-1, 1]) {
    let d = 5.5;
    let row = 0;
    while (d < 480) {
      const cell = 6.2 + d * 0.03;
      const off = R() * cell;
      for (let ls = off; ls < ALPINE_LEN; ls += cell) {
        if (++work % 3 === 0) yield;
        const r0 = R();
        const r1 = R();
        const r2 = R();
        const r3 = R();
        const r4 = R();
        const lsj = ls + (r1 - 0.5) * cell * 0.85;
        const dj = d + (r2 - 0.5) * cell * 0.85;
        if (lsj < 2 || lsj > ALPINE_LEN - 8 || dj < 5) continue;
        const g = vnoise(lsj / 68 + side * 31, dj / 52, key);
        const g2 = vnoise(lsj / 23 + side * 17, dj / 19 + 5, key + 1);
        let p;
        if (dj < 13) p = 0.22 + 0.4 * sm(0.5, 0.75, g);
        else if (dj < 60) p = 0.34 + 0.62 * sm(0.36, 0.62, g);
        else p = 0.1 + 0.88 * sm(0.3, 0.56, g);
        p *= 0.75 + 0.5 * g2;
        p *= 1 - sm(380, 480, dj);
        p *= 1 - sm(ALPINE_LEN - 40, ALPINE_LEN - 4, lsj);
        if (r0 > p * density) continue;
        const u = side * (LIP_U + dj);
        if (side < 0 && Math.abs(dj - streamD(S0 + lsj)) < 5.2) continue;
        if (inSetPiece(lsj, u, 2.5)) continue;
        const s = S0 + lsj;
        if (slope(s, u) > (dj < 90 ? 1.15 : 1.7)) continue;
        const far = sm(40, 340, dj);
        const v = r3 < 0.46 ? 0 : r3 < 0.78 ? 1 : 2;
        const sc = (0.9 + 0.5 * r4) * (1 + 0.5 * far);
        const y = groundMin(s, u, 1.3 * sc) - 0.12;
        const rec = world({ kind: 'pine', v, sc, sy: sc * (0.92 + 0.2 * R()), yaw: R() * 6.283, d: dj, side, tag: 0 }, s, u, y);
        // hero trees near the piste carry a tag (crown on the trunk / X on the boughs)
        if (dj < 36 && R() < 0.14) rec.tag = R() < 0.5 ? 1 : 2;
        rec.col = 0.92 + 0.14 * R();
        // (after every draw from R, so the rest of the scatter keeps its layout)
        if (HERO_GROVE.some((g) => Math.hypot(g[0] - lsj, g[1] - u) < 3.2 * g[2])) continue;
        trees.push(rec);
      }
      d += cell;
      row++;
      yield;
    }
  }

  for (const [ls, u, sc] of HERO_PINES) {
    const s = S0 + ls;
    const y = groundMin(s, u, 1.6) - 0.15;
    trees.push(world({ kind: 'pine', v: 2, sc, sy: sc * 1.08, yaw: R() * 6.283, d: Math.abs(u) - LIP_U, side: -1, tag: ls === 743 ? 1 : 0, col: 1, hero: true }, s, u, y));
  }
  for (let i = 0; i < HERO_GROVE.length; i++) {
    const [ls, u, sc] = HERO_GROVE[i];
    if (inSetPiece(ls, u, 1)) continue;
    const s = S0 + ls;
    const y = groundMin(s, u, 1.5 * sc) - 0.2;
    const v = i % 3 === 1 ? 2 : 0;
    trees.push(world({ kind: 'pine', v, sc, sy: sc * (1.02 + 0.1 * R()), yaw: R() * 6.283, d: Math.abs(u) - LIP_U, side: -1, tag: i === 2 ? 2 : 0, col: 0.9 + 0.12 * R(), hero: true }, s, u, y));
  }
  yield;

  // --- boulders ---------------------------------------------------------------------------------
  for (const side of [-1, 1]) {
    for (let ls = 6 + R() * 8; ls < ALPINE_LEN - 10; ls += 8 + R() * 10) {
      const s = S0 + ls;
      const sd = streamD(s);
      let dj;
      let p;
      const r = R();
      if (side < 0 && r < 0.45) {
        // on the stream banks
        dj = sd + (R() < 0.5 ? -1 : 1) * (4.6 + R() * 2.4);
        p = 0.75;
      } else {
        dj = 4 + R() * R() * 110;
        p = 0.55;
      }
      if (R() > p * (0.6 + 0.4 * density)) continue;
      if (dj < 3.2) continue;
      if (side < 0 && Math.abs(dj - sd) < 4.2) continue;
      const u = side * (LIP_U + dj);
      if (inSetPiece(ls, u, 2)) continue;
      const n = 1 + Math.floor(R() * 3);
      const big = 1.0 + R() * 1.4 + (dj > 30 ? 0.8 : 0);
      for (let k = 0; k < n; k++) {
        const sc = k === 0 ? big : big * (0.35 + 0.3 * R());
        const a = R() * 6.283;
        const rr = k === 0 ? 0 : big * (1.1 + 0.6 * R());
        const ss = s + Math.cos(a) * rr;
        let uu = u + Math.sin(a) * rr * 0.8;
        if (Math.abs(uu) < LIP_U + 3) uu = side * (LIP_U + 3);
        if (side < 0 && Math.abs(Math.abs(uu) - LIP_U - streamD(ss)) < 3.4) continue;
        const y = groundMin(ss, uu, sc * 0.9) - 0.18 * sc;
        const rec = world({ kind: 'rock', v: Math.floor(R() * 4), sc, sy: sc * (0.75 + 0.4 * R()), yaw: R() * 6.283, d: Math.abs(uu) - LIP_U, side, tag: 0 }, ss, uu, y);
        if (k === 0 && sc > 1.5 && dj < 40 && R() < 0.3) rec.tag = 1 + Math.floor(R() * 3);
        rocks.push(rec);
      }
      if ((rocks.length & 15) === 0) yield;
    }
    yield;
  }

  // --- drifts and berms -------------------------------------------------------------------------
  for (const side of [-1, 1]) {
    for (let ls = 4 + R() * 12; ls < ALPINE_LEN - 8; ls += 11 + R() * 16) {
      const s = S0 + ls;
      if (R() > 0.7) continue;
      let dj;
      if (side < 0) {
        const sd = streamD(s);
        dj = R() < 0.35 ? 3.0 + R() * Math.max(0, sd - 6.6) : sd + 5 + R() * 9;
      } else dj = 3.2 + R() * 10 + (R() < 0.3 ? R() * 40 : 0);
      const u = side * (LIP_U + dj);
      if (inSetPiece(ls, u, 1)) continue;
      const sc = 0.7 + R() * 0.9;
      const y = height(s, u) - 0.05;
      drifts.push(world({ kind: 'drift', v: Math.floor(R() * 3), sc, sy: sc * (0.7 + 0.5 * R()), yaw: Math.PI / 2 + (R() - 0.5) * 0.7, d: dj, side, mirror: side > 0 }, s, u, y));
    }
  }

  // --- snow banks: a lumpy berm chain hugging the outside of the flank walls ------------------
  for (const side of [-1, 1]) {
    for (let ls = 3 + R() * 4; ls < ALPINE_LEN - 6; ls += 5.5 + R() * 3.5) {
      const s = S0 + ls;
      const dj = 3.9 + R() * 1.4;
      const u = side * (LIP_U + dj);
      const rr = R();
      if (inSetPiece(ls, u, 0.5) || rr < 0.12) continue;
      if (side < 0 && dj + 2.2 > streamD(s) - 1.5) continue;
      const sc = 1.0 + R() * 0.5;
      const y = height(s, u) - 0.1;
      // tall enough to show over the WS4 wall tops (3 to 4.4 m): snow heaped behind the walls
      drifts.push(world({ kind: 'drift', v: Math.floor(R() * 3), sc, sy: sc * (2.0 + 0.9 * R()), yaw: Math.PI / 2 + (R() - 0.5) * 0.3 + (side > 0 ? Math.PI : 0), d: dj, side, mirror: side > 0, berm: true }, s, u, y));
    }
  }

  yield;
  // --- piste marker poles and fence runs --------------------------------------------------------
  const POLE_D = 2.6;
  for (const side of [-1, 1]) {
    let k = 0;
    for (let ls = 6; ls < ALPINE_LEN - 6; ls += 12, k++) {
      const s = S0 + ls;
      const u = side * (LIP_U + POLE_D);
      if (inSetPiece(ls, u, 0)) continue;
      const y = height(s, u);
      const fence = vnoise(ls / 60, side * 9.3, key + 5) > 0.5;
      poles.push(world({ kind: 'pole', v: k % 2, d: POLE_D, side, fence }, s, u, y));
    }
  }

  return { trees, rocks, drifts, poles, cycle, S0 };
}
