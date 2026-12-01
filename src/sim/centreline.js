// APEX DROP — the run's centreline: designed bends that make the descent feel like it turns.
//
// The sim lives in (s, u) track coordinates, so a bend changes nothing about how a feature is
// ridden: it only bends the world the track is drawn into (x = centreX(s) + u) and swings the
// camera and rider heading with it. Bends come in series of 2-3 linked turns with straights
// between (flow-trail berms; ski cross keeps the run-in to each hit straight), they never sit on
// a designed jump's run-in or take-off (landings may sweep), or the Rift's Exit, and each biome has its own
// character: alpine sweeps, canyon twists for the bike, the Rift meanders, sunset is long and
// open. Every lap starts and ends straight on x = 0, so laps join seamlessly.

import { BIOMES, TRACK } from './constants.js';
import { BIOME_DESIGN } from './grammar.js';
import { rngFor } from './rng.js';

const DEG = Math.PI / 180;
export const CENTRE_STEP = 2; // metres between centreline samples

// heading target (deg), bend duration (s), straight between bends in a series (s), series size,
// straight after a series (s)
const CHARACTER = {
  alpine: { mag: [12, 22], dur: [2.0, 3.0], link: [0.3, 0.9], series: [2, 3], rest: [0.8, 2.2] },
  canyon: { mag: [16, 26], dur: [1.6, 2.4], link: [0.2, 0.7], series: [2, 3], rest: [0.8, 2.2] },
  chasm: { mag: [5, 9], dur: [3.0, 4.0], link: [0.6, 1.2], series: [2, 2], rest: [1.5, 2.5] }, // slow sweeps: a steady camera in flight
  sunset: { mag: [10, 18], dur: [2.0, 3.0], link: [0.4, 1.0], series: [2, 3], rest: [1.0, 2.4] },
};
const MAX_HEADING = 30 * DEG;

const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/**
 * Build one lap's centreline. `blocked` is a list of [s0, s1] where the run must be straight.
 * Returns { s0, step, x: Float64Array, slope: Float64Array, bends }.
 */
export function buildCentreline(seed, lap, lapS0, lapLen, blocked, layout = null, straight = null) {
  const rng = rngFor(seed, lap, 4711);
  const BL = TRACK.biomeLength;
  const bends = [];
  const blockedAt = (a, b) => {
    for (const [x0, x1] of blocked) if (a < x1 && b > x0) return x1;
    return 0;
  };
  let s = lapS0 + 80;
  const end = lapS0 + lapLen - 90;
  let seriesLeft = 0;
  let side = rng.sign();
  let xEst = 0; // running lateral drift, so each new series turns back toward the middle
  // Each bend swings the heading out to its peak and back to straight (a turn and its exit),
  // so the run is straight at every bend boundary: jumps and windups are always ridden square
  while (s < end) {
    const b = layout ? layout.biomeAt(s).b : Math.min(BIOMES.length - 1, Math.floor((s - lapS0) / BL));
    const id = BIOMES[b].id;
    const ch = CHARACTER[id] || CHARACTER.alpine;
    const v = BIOME_DESIGN[id].designSpeed;
    if (seriesLeft <= 0) {
      seriesLeft = rng.int(ch.series[0], ch.series[1]);
      s += rng.range(ch.rest[0], ch.rest[1]) * v;
      side = xEst > 30 ? -1 : xEst < -30 ? 1 : rng.sign();
      continue;
    }
    const len = rng.range(ch.dur[0], ch.dur[1]) * v;
    if (s + len > end) break;
    const hit = blockedAt(s - 6, s + len + 6);
    if (hit) {
      s = hit + 8; // pick the series up again right after the blocked stretch
      continue;
    }
    const peak = Math.min(MAX_HEADING, rng.range(ch.mag[0], ch.mag[1]) * DEG) * side;
    bends.push({ s0: s, s1: s + len, peak, biome: id });
    xEst += Math.tan(peak) * len * 0.5;
    side = -side;
    seriesLeft--;
    s += len + (seriesLeft > 0 ? rng.range(ch.link[0], ch.link[1]) * v : 0);
  }

  // Integrate x = ∫ tan(theta) ds
  const n = Math.ceil(lapLen / CENTRE_STEP) + 1;
  const x = new Float64Array(n);
  const slope = new Float64Array(n);
  // heading at s: inside a bend it swings out to the peak and back (sin^2: smooth at both ends)
  const thetaAtFull = (ss) => {
    for (const bd of bends) {
      if (ss < bd.s0) return 0;
      if (ss <= bd.s1) {
        const w = Math.sin(((ss - bd.s0) / (bd.s1 - bd.s0)) * Math.PI);
        return bd.peak * w * w;
      }
    }
    return 0;
  };
  let acc = 0;
  let prevT = Math.tan(thetaAtFull(lapS0));
  slope[0] = prevT;
  for (let i = 1; i < n; i++) {
    const ss = lapS0 + i * CENTRE_STEP;
    const t = Math.tan(thetaAtFull(ss));
    acc += 0.5 * (prevT + t) * CENTRE_STEP;
    x[i] = acc;
    slope[i] = t;
    prevT = t;
  }
  // Remove the lap's net drift with a smootherstep (zero slope change at both ends), so every
  // lap starts and ends straight on x = 0
  const E = x[n - 1];
  if (straight && straight.length) {
    // flight (plans/flight-paths): the drift is taken out only outside the straight spans, so the
    // run-in and the whole flight stay dead straight (centerXSlope exactly 0)
    const w = new Float64Array(n);
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const ss = lapS0 + i * CENTRE_STEP;
      const t = i / (n - 1);
      const inside = straight.some(([a, c]) => ss >= a && ss <= c);
      w[i] = inside ? 0 : t * t * (1 - t) * (1 - t);
      if (i > 0) sum += 0.5 * (w[i] + w[i - 1]) * CENTRE_STEP;
    }
    let acc2 = 0;
    for (let i = 0; i < n; i++) {
      if (i > 0) acc2 += 0.5 * (w[i] + w[i - 1]) * CENTRE_STEP;
      x[i] -= E * (sum > 0 ? acc2 / sum : 0);
      slope[i] -= sum > 0 ? (E * w[i]) / sum : 0;
    }
    return { s0: lapS0, step: CENTRE_STEP, x, slope, bends, drift: E };
  }
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    x[i] -= E * smoother(t);
    slope[i] -= (E / lapLen) * 30 * t * t * (1 - t) * (1 - t);
  }
  return { s0: lapS0, step: CENTRE_STEP, x, slope, bends, drift: E };
}

/** Sample a built centreline at s (linear between samples). */
export function sampleCentre(c, s, arr) {
  const f = (s - c.s0) / c.step;
  const i = Math.max(0, Math.min(arr.length - 2, Math.floor(f)));
  const t = Math.min(1, Math.max(0, f - i));
  return arr[i] + (arr[i + 1] - arr[i]) * t;
}
