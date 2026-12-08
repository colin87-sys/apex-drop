// TRAIL (map-neutral): every size and spacing in one place (PARAMS.trail of a map overrides any of these; plan: "Trail markers plan: Three Lines"). Metres and degrees.
// `on` is the one switch: ?trail=0 in the address (or JJ_TRAIL=0 in the environment of a tool or test) draws no trail at all.
export const TRAIL_DEFAULTS = {
  start: 22,            // the lane and paint begin this far from the hub (the hub's own lead-in paint covers the first metres)
  landingRun: 8,        // plain snow resumes this far after a kicker's landing point
  bendDeg: 20, bendWindow: 40, // a bend: the heading changes this much within this many metres
  lane: { step: 4, width: 7, feather: 1.5, narrowOver: 20, minWidth: 4 },
  paint: { width: 1.1, dash: 2, period: 5, lead: 6 },       // lead: no dash within this of a stretch's ends
  lip: { bar: 0.5, over: 0.3 },                              // the take-off bar: thickness; how far it runs past the ramp's edges
  landing: { width: 8, length: 8, line: 0.35 },              // the open landing box
  banner: { clearances: [3, 2, 1.2], line: 4.5, mast: 7.5, tower: 12, option: 3, out: 1.5, railFlag: 2.3 }, // heights and the distance outside a ramp's edge
  gate: { start: 30, straight: 40, bend: 20, afterLanding: 20, afterFor: 60, side: 7, offsets: [7, 9, 11] },
  chevron: { n: 3, gap: 5, width: 2.4, bar: 0.35, skew: 25 },
  board: { post: 1.5, nBend: 3, nSharp: 5, sharpDeg: 45, out: 8, gap: 8 },
  fence: { start: 12, end: 8, length: 45, pole: 1.2, span: 5.5, boardEvery: 16.5, after: 8 },
  ret: { period: 7, maxLen: 140, perZone: 2, apart: 40, rejoinMin: 25, rejoinMax: 40, banner: 3, climb: 1.5, reach: 200 }, // climb: the most a return path may rise anywhere (a rider cannot ride up); reach: how far down the line it may rejoin
  fork: { before: 18, arrive: 6, maxWays: 3, groupWithin: 15, sign: 12, reachMin: 0.6, optMin: 2.5, optMax: 25 },
  sight: { addAhead: [20, 25, 30, 15, 35, 12, 40, 45, 50, 10, 55], offsets: [7, 9, 11, 5, 13], range: 60, cone: 60, eye: 1.6 },
  landingBoard: { turnDeg: 25, h: 2.6, ahead: [10, 14, 18, 22, 8, 26, 32], lateral: [0, 5, -5, 8, -8, 12, -12] }, // a bold arrow board ahead of a landing whose way on is off the rider's heading or hidden
  census: { letGo: 6, steer: 0.3, leaveDist: 15, mergeWithin: 45 },
};
export const trailParams = (over = {}) => {
  const o = {}; for (const k of Object.keys(TRAIL_DEFAULTS)) o[k] = TRAIL_DEFAULTS[k] && typeof TRAIL_DEFAULTS[k] === 'object' && !Array.isArray(TRAIL_DEFAULTS[k]) ? { ...TRAIL_DEFAULTS[k], ...(over[k] || {}) } : (over[k] ?? TRAIL_DEFAULTS[k]);
  return o;
};
/** The switch: JJ_TRAIL=0 in the environment, or ?trail=0 in the address, turns the trail off. */
export function trailOn() {
  try { if (typeof process !== 'undefined' && process.env && process.env.JJ_TRAIL === '0') return false; } catch (e) { /* no process */ }
  try { if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('trail') === '0') return false; } catch (e) { /* no location */ }
  return true;
}
