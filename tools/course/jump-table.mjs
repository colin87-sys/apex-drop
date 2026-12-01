// APEX DROP course redesign: jump sizing with the sim's own air model (plans/course-redesign).
// Run: node tools/course/jump-table.mjs
// World-space flight: GRAVITY on the way up, x fallGravityMul on the way down, plus the
// long-air extraDown term, horizontal speed held constant (air drag ignored, it is small).
// For each jump: the sweet-spot centre sits X metres past the lip and H metres below it.
// Inside the speed band the launch solves vy so the rider lands on the centre; outside the
// band vy is clamped to the band-edge value, so slow riders case short and fast riders fly long.
import { GRAVITY, PHYSICS } from '../../src/sim/constants.js';

const dt = 1 / 240;
const deg = 180 / Math.PI;

export function flyTo(v, vy, X) {
  let x = 0, y = 0, t = 0, w = vy, apex = 0;
  while (x < X && t < 6) {
    const fm = w < 0 ? PHYSICS.fallGravityMul : 1;
    const ex = t > 1.15 ? (t - 1.15) * 16 : 0;
    w -= (GRAVITY * fm + ex) * dt;
    y += w * dt; x += v * dt; t += dt;
    if (y > apex) apex = y;
  }
  return { y, t, apex, descentDeg: Math.atan2(-w, v) * deg };
}

export function solveVy(v, X, H) {
  let lo = -10, hi = 60;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (flyTo(v, m, X).y > -H) hi = m; else lo = m;
  }
  return (lo + hi) / 2;
}

/** Where a rider at speed v with launch vy actually touches a landing that runs from the
 *  knuckle (K m past the lip, at lip height minus kDrop) down at slopeDeg, then flattens at
 *  depth H + extra. Returns horizontal distance. */
export function touchdown(v, vy, K, kDrop, slopeDeg, bottomDrop) {
  const tanA = Math.tan(slopeDeg / deg);
  const ground = (x) => (x < K ? -kDrop : Math.max(-bottomDrop, -kDrop - (x - K) * tanA));
  let x = 0, y = 0, t = 0, w = vy;
  while (t < 6) {
    const fm = w < 0 ? PHYSICS.fallGravityMul : 1;
    const ex = t > 1.15 ? (t - 1.15) * 16 : 0;
    w -= (GRAVITY * fm + ex) * dt;
    y += w * dt; x += v * dt; t += dt;
    if (t > 0.05 && y <= ground(x)) return x;
  }
  return Infinity;
}

export const JUMPS = [
  // id, biome, sweet-spot centre X (m past lip), drop H (m below lip), speed band (m/s)
  ['park-S-table', 'alpine', 30, 3, [42, 54]],
  ['park-M-table', 'alpine', 46, 6, [42, 54]],
  ['park-L-gap', 'alpine', 64, 10, [43, 55]],
  ['park-XL-hero', 'alpine', 85, 16, [44, 56]],
  ['canyon-S-double', 'canyon', 38, 4, [56, 70]],
  ['canyon-M-double', 'canyon', 58, 7, [56, 70]],
  ['canyon-L-stepdown', 'canyon', 80, 24, [56, 70]],
  ['canyon-XL-gap', 'canyon', 130, 40, [58, 72]],
  ['sunset-M-windlip', 'sunset', 60, 10, [58, 72]],
  ['sunset-L-booter', 'sunset', 90, 16, [58, 72]],
  ['sunset-XL-stadium', 'sunset', 120, 24, [60, 74]],
  ['any-M-stepup', 'any', 50, -3, [46, 72]],
];

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('| jump | X m | H m | band m/s | v | vy | air s | apex m | descent deg |');
  console.log('|---|---|---|---|---|---|---|---|---|');
  for (const [id, , X, H, [a, b]] of JUMPS) {
    for (const v of [a, Math.round((a + b) / 2), b]) {
      const vy = solveVy(v, X, H);
      const r = flyTo(v, vy, X);
      console.log(`| ${id} | ${X} | ${H} | ${a}-${b} | ${v} | ${vy.toFixed(1)} | ${r.t.toFixed(2)} | ${r.apex.toFixed(1)} | ${r.descentDeg.toFixed(0)} |`);
    }
  }
}
