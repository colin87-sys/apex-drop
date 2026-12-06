// Helper (not a test): rides a 540 INDY line with the repo's autopilot and records what the tests check. Needs process.env.JJ_MAP = 'indy540' before import.
import { createRider } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { mulberry32 } from '../src/park/layout.js';

const DT = 1 / 120;
export function ride(seed = 0, line = 'main', { maxT = 300, wobbleAmp = 0.04, ap: apOpts = {} } = {}) {
  const r = createRider();
  const ap = createAutopilot({ line, ...apOpts });
  const rnd = mulberry32(seed || 1);
  let wobble = 0, target = 0, t = 0, seen = 0, finish = null, minSpeed = Infinity, maxSpeed = 0, nan = false;
  const out = { landings: [], takeoffs: [], rails: new Set(), respawns: [], grades: {}, walls: 0, samples: [], path: [] };
  while (t < maxT && finish === null) {
    if (seed && Math.floor(t * 2) !== Math.floor((t - DT) * 2)) target = (rnd() * 2 - 1) * wobbleAmp;
    wobble += (target - wobble) * 0.05;
    const inp = ap.input(r);
    r.step(DT, { ...inp, steer: Math.max(-1, Math.min(1, (inp.steer || 0) + (seed ? wobble : 0))) });
    t += DT;
    if (!Number.isFinite(r.x + r.y + r.z + r.speed)) { nan = true; break; }
    minSpeed = Math.min(minSpeed, r.speedNow); maxSpeed = Math.max(maxSpeed, r.speedNow);
    if (Math.floor(t) !== Math.floor(t - DT)) out.samples.push([+t.toFixed(0), +r.x.toFixed(1), +r.y.toFixed(1), +r.z.toFixed(1), +r.speedNow.toFixed(1)]);
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'land' && e.from) { out.landings.push({ id: e.from, t, air: e.airTime, grade: e.grade, speed: e.speed }); out.grades[e.grade] = (out.grades[e.grade] || 0) + 1; }
      if (e.type === 'grind') out.rails.add(e.rail);
      if (e.type === 'respawn') out.respawns.push({ t: +t.toFixed(1), reason: e.reason, x: +r.x.toFixed(1), z: +r.z.toFixed(1) });
      if (e.type === 'wall') out.walls++;
      if (e.type === 'finish') finish = e.time;
    }
  }
  return { ...out, rails: [...out.rails], time: finish, x: r.x, y: r.y, z: r.z, minSpeed, maxSpeed, nan, elapsed: t, stats: { ...r.stats } };
}
