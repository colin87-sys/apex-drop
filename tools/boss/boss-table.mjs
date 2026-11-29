// APEX DROP boss jumps: tier sizing (plans/boss-jumps/PLAN.md, section 6).
// Run: node tools/boss/boss-table.mjs
//
// A boss jump has one landing with three marked zones (ROOKIE, PRO, LEGEND) at fixed
// distances past the lip. Each rider's entry speed picks a tier band relative to their own
// vehicle's cruise speed; the launch then solves BOTH the vertical speed and a per-rider
// "boss float" gravity scale so that the arc peaks at the tier's apex height and comes down
// on the tier's zone centre. Because the arc is fixed by (X, apex, drop), the descent angle
// is the same for every vehicle, so one landing slope serves everyone. Faster vehicles get a
// heavier, flatter-feeling arc; the board floats longest.
//
// Closed form (constant gravity g', no fall multiplier, no long-air extraDown during boss air):
//   T = X / v,  apex A = vy^2 / 2g',  T = sqrt(2A/g') + sqrt(2(A+H)/g')
//   => g' = ((sqrt(2A) + sqrt(2(A+H))) / T)^2
// g' is clamped to [FLOAT_MIN, 1.0] x GRAVITY. When the clamp bites, the apex is re-solved
// (bisection) so the rider still lands on the zone centre.

const GRAVITY = 31; // src/sim/constants.js
const FLOAT_MIN = 0.4;
const FLOAT_MAX = 1.0;
const deg = 180 / Math.PI;

export const CRUISE = { board: 47.5, ski: 63.7, bike: 64.5 }; // m/s, src/sim/constants.js
// Tier band centres as a fraction of the rider's own cruise speed (bands are +-4% around them)
export const TIERS = [
  // tier, band centre (x cruise), zone centre X (m past lip), apex A (m above lip), drop H (m below lip)
  ['ROOKIE', 0.97, 170, 12, 22],
  ['PRO', 1.05, 210, 16, 36],
  ['LEGEND', 1.13, 250, 22, 52],
];

function airTime(g, A, H) {
  return Math.sqrt((2 * A) / g) + Math.sqrt((2 * (A + H)) / g);
}

export function solveTier(v, X, A, H) {
  const T = X / v;
  let g = ((Math.sqrt(2 * A) + Math.sqrt(2 * (A + H))) / T) ** 2;
  let apex = A;
  const gMin = FLOAT_MIN * GRAVITY;
  const gMax = FLOAT_MAX * GRAVITY;
  if (g > gMax || g < gMin) {
    g = Math.min(gMax, Math.max(gMin, g));
    let lo = 0, hi = 80;
    for (let i = 0; i < 60; i++) {
      const m = (lo + hi) / 2;
      if (airTime(g, m, H) < T) lo = m; else hi = m;
    }
    apex = (lo + hi) / 2;
  }
  const vy = Math.sqrt(2 * g * apex);
  const vDown = Math.sqrt(2 * g * (apex + H));
  return { T, g, k: g / GRAVITY, apex, vy, descentDeg: Math.atan2(vDown, v) * deg };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('| vehicle | tier | entry v (m/s) | zone X (m) | apex (m) | drop H (m) | air (s) | float k | launch vy | descent (deg) |');
  console.log('|---|---|---|---|---|---|---|---|---|---|');
  for (const [veh, c] of Object.entries(CRUISE)) {
    for (const [tier, f, X, A, H] of TIERS) {
      const v = c * f;
      const r = solveTier(v, X, A, H);
      console.log(`| ${veh} | ${tier} | ${v.toFixed(1)} | ${X} | ${r.apex.toFixed(1)} | ${H} | ${r.T.toFixed(2)} | ${r.k.toFixed(2)} | ${r.vy.toFixed(1)} | ${r.descentDeg.toFixed(0)} |`);
    }
  }
}
