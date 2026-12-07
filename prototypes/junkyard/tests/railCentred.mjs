// Feel pass R1 and S2 (fun-research/FEEL_PASS_PLAN.md): the centred rail approach of the Yard gaps thread's
// raillock.mjs. A rider starts 9 m back from a rail's first point, in line with the rail (and `off` metres to its side),
// at 12 m/s with no input, for up to 2.5 s; which rail it locks, and (ride on) its speed when it leaves the rail.
import { createRider, MODE } from '../src/sim/rider.js';
import { RAILS_Q, railAt } from '../src/sim/railQuery.js';

const DT = 1 / 120;
export { RAILS_Q };

/** `uphill`: from the higher end. { got: the id of the rail locked, or null; vIn: the speed at the lock; vOut: the speed after leaving it; how } */
export function centred(q, { off = 0, back = 9, speed = 12, maxT = 2.5, leave = false, uphill = false } = {}) {
  // `uphill`: ride in from the rail's higher end (Glacier: rails are ridden down the fall line from either end)
  const s0 = uphill && railAt(q, q.length).y > railAt(q, 0).y ? q.length : 0, sg = s0 ? -1 : 1;
  const a = railAt(q, s0), th = Math.hypot(a.tx, a.tz), ux = sg * a.tx / th, uz = sg * a.tz / th;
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

/** Feel pass R1: every rail locks its own rail from the centred approach at 0 and +/- 0.5 m, less `exceptions`
 *  ({ id: reason }); the list may only shrink (an exception that now locks at all three fails the test). */
export async function railCentredTests({ exceptions, uphill = false, minRails }) {
  const { test } = await import('node:test');
  const assert = (await import('node:assert/strict')).default;
  const L = await import('../src/park/layout.js');
  const OFFS = [0, 0.5, -0.5];
  test(`R1 ${L.MAP_ID}: every rail locks on a centred approach at 0 and +/- 0.5 m, less the named exceptions`, () => {
    assert.ok(RAILS_Q.length >= minRails, `${RAILS_Q.length} rails`);
    const bad = [], fixed = [];
    const n = Object.fromEntries(OFFS.map((o) => [o, 0]));
    for (const q of RAILS_Q) {
      const got = OFFS.map((off) => centred(q, { off, uphill }).got);
      OFFS.forEach((o, i) => { if (got[i] === q.id) n[o]++; });
      const ok = got.every((g) => g === q.id);
      if (!ok && !exceptions[q.id]) bad.push(`${q.id}: ${OFFS.map((o, i) => `${o} m ${got[i] || 'nothing'}`).join(', ')}`);
      if (ok && exceptions[q.id]) fixed.push(`${q.id} locks now: take it off the list`);
    }
    for (const id of Object.keys(exceptions)) assert.ok(RAILS_Q.some((q) => q.id === id), `${id} is not a rail`);
    console.log(`# ${L.MAP_ID}: ${RAILS_Q.length} rails; own rail at 0 m ${n[0]}, +0.5 m ${n[0.5]}, -0.5 m ${n[-0.5]}; ${Object.keys(exceptions).length} exceptions`);
    assert.deepEqual(bad, []);
    assert.deepEqual(fixed, []);
  });
}
