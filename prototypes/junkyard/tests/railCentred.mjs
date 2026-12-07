// Feel pass R1 and S2 (fun-research/FEEL_PASS_PLAN.md): the centred rail approach of the Yard gaps thread's
// raillock.mjs. A rider starts 9 m back from a rail's first point, in line with the rail (and `off` metres to its side),
// at 12 m/s with no input, for up to 2.5 s; which rail it locks, and (ride on) its speed when it leaves the rail.
import { createRider, MODE } from '../src/sim/rider.js';
import { RAILS_Q, railAt } from '../src/sim/railQuery.js';

const DT = 1 / 120;
export { RAILS_Q };

/** { got: the id of the rail locked, or null; vIn: the speed at the lock; vOut: the speed after leaving it; how } */
export function centred(q, { off = 0, back = 9, speed = 12, maxT = 2.5, leave = false } = {}) {
  const a = railAt(q, 0), th = Math.hypot(a.tx, a.tz), ux = a.tx / th, uz = a.tz / th;
  const r = createRider({ spawn: { x: a.x - ux * back + uz * off, z: a.z - uz * back - ux * off, heading: Math.atan2(ux, uz) } });
  r.speed = speed;
  let t = 0;
  for (; t < maxT; t += DT) { r.step(DT, {}); if (r.mode === MODE.GRIND && r.grind?.q) break; r.events.length = 0; }
  if (r.mode !== MODE.GRIND || !r.grind?.q) return { got: null };
  const got = r.grind.q.id, vIn = r.grind.vIn;
  if (!leave) return { got, vIn };
  r.events.length = 0;
  for (let u = 0; u < 20; u += DT) {
    r.step(DT, {});
    const e = r.events.find((x) => x.type === 'grind-end');
    if (e) return { got, vIn, vOut: r.speed, how: e.how, rail: e.rail };
    r.events.length = 0;
  }
  return { got, vIn };
}
