// Helper (not a test): rides a glacier line with the autopilot and records what the plan's tests check.
// Same pattern as tests/lines.test.mjs ride(). Needs process.env.JJ_MAP = 'glacier' set before this is imported.
import { createRider } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { mulberry32 } from '../src/park/layout.js';

const DT = 1 / 120;

/** One ride from the summit to the arch. `seed` adds a smooth steering wobble of up to 0.04 (0 for none). */
export function ride(seed = 0, line = 'main', ids = []) {
  const r = createRider();
  const ap = createAutopilot({ line });
  const rnd = mulberry32(seed || 1);
  let wobble = 0, target = 0, t = 0, seen = 0, finish = null;
  const out = { landings: {}, takeoffs: {}, rails: new Set(), gaps: [], respawns: 0, airs: [], cases: 0, lips: {}, stomp: {} };
  while (t < 240 && finish === null) {
    if (seed && Math.floor(t * 2) !== Math.floor((t - DT) * 2)) target = (rnd() * 2 - 1) * 0.04;
    wobble += (target - wobble) * 0.05;
    const inp = ap.input(r);
    const before = r.speed;
    r.step(DT, { ...inp, steer: Math.max(-1, Math.min(1, (inp.steer || 0) + (seed ? wobble : 0))) });
    t += DT;
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'takeoff' && e.from) {
        out.takeoffs[e.from] = { t, z: r.z, x: r.x, speed: before, predicted: r.landing ? { z: r.landing.z, T: r.landing.time } : null, air: e.air };
        if (ids.includes(e.from)) out.lips[e.from] = before;
      }
      if (e.type === 'land' && e.from && !(e.from in out.landings)) out.landings[e.from] = { z: e.z, t, air: e.airTime, grade: e.grade };
      if (e.type === 'grind') out.rails.add(e.rail);
      if (e.type === 'gap') out.gaps.push(e.id);
      if (e.type === 'respawn') out.respawns++;
      if (e.type === 'land' && e.cased && e.from) out.cases++;
      if (e.type === 'finish') finish = e.time;
    }
  }
  return { ...out, time: finish, z: r.z };
}
