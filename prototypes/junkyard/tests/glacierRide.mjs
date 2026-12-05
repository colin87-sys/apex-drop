// Helper (not a test): rides a glacier line with the repo's autopilot and records what the tests check.
// Needs process.env.JJ_MAP = 'glacier' set before this is imported. The rider, launch law and autopilot are map 1's, unchanged.
import { createRider } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { mulberry32 } from '../src/park/layout.js';

const DT = 1 / 120;

/** One ride from the lift top to the finish (or `maxT` s). `seed` adds a smooth steering wobble of up to 0.04 (0 for none). */
export function ride(seed = 0, line = 'fall', { maxT = 300, wobbleAmp = 0.04, ap: apOpts = {} } = {}) {
  const r = createRider();
  const ap = createAutopilot({ line, ...apOpts });
  const rnd = mulberry32(seed || 1);
  let wobble = 0, target = 0, t = 0, seen = 0, finish = null, minSpeed = Infinity, maxSpeed = 0, nan = false;
  const out = { landings: [], takeoffs: [], rails: new Set(), gaps: [], respawns: [], grades: {}, walls: 0, bonks: 0, samples: [] };
  while (t < maxT && finish === null) {
    if (seed && Math.floor(t * 2) !== Math.floor((t - DT) * 2)) target = (rnd() * 2 - 1) * wobbleAmp;
    wobble += (target - wobble) * 0.05;
    const inp = ap.input(r);
    const before = r.speed;
    r.step(DT, { ...inp, steer: Math.max(-1, Math.min(1, (inp.steer || 0) + (seed ? wobble : 0))) });
    t += DT;
    if (!Number.isFinite(r.x + r.y + r.z + r.speed)) { nan = true; break; }
    minSpeed = Math.min(minSpeed, r.speedNow); maxSpeed = Math.max(maxSpeed, r.speedNow);
    if (Math.floor(t) !== Math.floor(t - DT)) out.samples.push([+t.toFixed(0), +r.x.toFixed(1), +r.y.toFixed(1), +r.z.toFixed(1), +r.speedNow.toFixed(1)]);
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'takeoff' && e.from) out.takeoffs.push({ id: e.from, t, x: r.x, z: r.z, speed: before, predicted: r.landing ? { x: r.landing.x, z: r.landing.z, T: r.landing.time } : null, air: e.air });
      if (e.type === 'land' && e.from) { out.landings.push({ id: e.from, x: e.x, z: e.z, t, air: e.airTime, grade: e.grade, speed: e.speed }); out.grades[e.grade] = (out.grades[e.grade] || 0) + 1; }
      if (e.type === 'grind') out.rails.add(e.rail);
      if (e.type === 'gap') out.gaps.push(e.id);
      if (e.type === 'respawn') out.respawns.push({ t, reason: e.reason, x: r.x, z: r.z });
      if (e.type === 'wall') out.walls++;
      if (e.type === 'finish') finish = e.time;
    }
  }
  return { ...out, time: finish, x: r.x, y: r.y, z: r.z, minSpeed, maxSpeed, nan, elapsed: t, stats: { ...r.stats } };
}
