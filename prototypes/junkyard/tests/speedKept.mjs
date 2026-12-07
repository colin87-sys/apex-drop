// Feel pass S1 (fun-research/FEEL_PASS_PLAN.md S1): the shared checks of tests/speedKept.test.mjs (the Yard) and
// tests/speedKeptGlacier.test.mjs (JJ_MAP=glacier). A landing that is neither SKETCHY nor cased gives back the speed of
// its take-off: "speed in" is the rider's own takeIn, its speed at the take-off before the launch law takes the
// upward share. Landings onto a rail keep the rail's own rules (S2) and are left out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { flyKicker } from '../tools/kicker-census.mjs';
import { rideLine, featureAirs, cleanOnGround } from '../tools/speed-kept.mjs';
import { createRider } from '../src/sim/rider.js';
import * as L from '../src/park/layout.js';
import { AIR } from '../src/config.js';

const DEG = Math.PI / 180, DT = 1 / 120;

/** One straight no-input flight off kicker k from 30 m: the take-off speed (takeIn) and the land event. */
function straight(k) {
  const r0 = (k.rot || 0) * DEG, x = k.c[0] - Math.sin(r0) * (k.L + 30), z = k.c[1] - Math.cos(r0) * (k.L + 30);
  const rd = createRider({ spawn: { x, z, heading: r0 } });
  let took = null;
  for (let t = 0; t < 20; t += DT) {
    rd.step(DT, {});
    for (const e of rd.events) {
      if (e.type === 'takeoff' && e.from === k.id && !took) took = rd.takeIn;
      if (e.type === 'land' && took !== null) return { vIn: took, land: e };
      if (e.type === 'respawn' && took !== null) return null;
    }
    rd.events.length = 0;
  }
  return null;
}

export function speedKeptTests({ lines }) {
  test(`S1 ${L.MAP_ID}: every kicker from a straight approach lands at or above its take-off speed unless SKETCHY, cased or onto a rail`, () => {
    assert.equal(AIR.LAND_KEEP, true);
    let n = 0;
    const bad = [];
    for (const k of L.KICKERS) {
      const o = straight(k);
      if (!o || o.land.grade === 'SKETCHY' || o.land.cased || o.land.rail) continue;
      n++;
      if (o.land.speed < o.vIn - 1e-6) bad.push(`${k.id}: ${o.vIn.toFixed(2)} -> ${o.land.speed.toFixed(2)} m/s (${o.land.grade})`);
    }
    console.log(`# ${L.MAP_ID}: ${n} straight landings kept their take-off speed`);
    assert.ok(n >= Math.min(90, L.KICKERS.length * 0.6), `${n} landings`);
    assert.deepEqual(bad, []);
  });

  const rides = {};
  const ride = (ln) => (rides[ln] ||= rideLine(ln));
  for (const ln of lines) {
    test(`S1 ${L.MAP_ID} line ${ln}: every clean feature air of 0.5 s or more lands at or above its speed in; no slow stretch right after a clean landing`, () => {
      const o = ride(ln);
      assert.ok(o.time !== null, `${ln} finishes`);
      const airs = featureAirs(o).filter(cleanOnGround);
      assert.ok(airs.length >= 3, `${airs.length} airs`);
      const bad = airs.filter((h) => h.vLand < h.vIn - 1e-6).map((h) => `${h.id}: ${h.vIn.toFixed(2)} -> ${h.vLand.toFixed(2)}`);
      assert.deepEqual(bad, []);
      // a stretch under 9 m/s (sim) of 0.4 s or more that starts within 1 s of a CLEAN landing whose take-off was at 9 m/s or
      // more: the landing kept that speed, so the stretch is the landing's doing (a terrain lip taken already slow is not)
      const slow = o.stretches.filter((s) => {
        if (!s.after || s.after.type !== 'land' || s.after.grade === 'SKETCHY' || s.after.cased || s.t0 - s.after.t > 1) return false;
        const h = o.hops.filter((x) => x.tl <= s.t0 + 1e-6).at(-1);
        return h && h.vIn >= 9;
      }).map((s) => `${s.dur.toFixed(1)} s at (${s.x.toFixed(0)}, ${s.z.toFixed(0)})`);
      assert.deepEqual(slow, []);
    });
  }
}

/** A cased landing (on a face rising more than LAUNCH.CASE_SLOPE) still loses speed: the first one the census finds. */
export function casedTest() {
  test(`S1 ${L.MAP_ID}: a cased landing still loses speed`, () => {
    for (const k of L.KICKERS) {
      const o = straight(k);
      if (o && o.land.cased) { assert.ok(o.land.speed < o.vIn, `${k.id}: ${o.vIn.toFixed(2)} -> ${o.land.speed.toFixed(2)}`); assert.equal(o.land.grade, 'SKETCHY'); return; }
    }
    assert.fail('no cased landing found');
  });
}
export { flyKicker };

/** Feel pass S2: from the centred approach (tests/railCentred.mjs), a park rail left cleanly gives back the speed at the
 * lock; street rails (every Glacier rail is one) still brake: most of them end slower than they were locked. */
export function railKeepTests({ minPark }) {
  test(`S2 ${L.MAP_ID}: a park rail ends at or above its lock speed; street rails still brake`, async () => {
    const { centred, RAILS_Q } = await import('./railCentred.mjs');
    const { GRIND } = await import('../src/config.js');
    assert.equal(GRIND.KEEP, true);
    let park = 0, street = 0, streetLoss = 0;
    const bad = [];
    for (const q of RAILS_Q) {
      const o = centred(q, { leave: true });
      if (o.got !== q.id || o.vOut === undefined) continue;
      if (q.rail.street || q.rail.keep === false) { street++; // (keep: false, the Siding rail YGR1, opts out of the give-back like a street rail)
        if (o.vOut < o.vIn - 1e-6) streetLoss++; continue; }
      park++;
      if (o.vOut < o.vIn - 1e-6) bad.push(`${q.id}: ${o.vIn.toFixed(2)} -> ${o.vOut.toFixed(2)} (${o.how})`);
    }
    console.log(`# ${L.MAP_ID}: ${park} park rails kept their lock speed; ${streetLoss} of ${street} street rails braked`);
    assert.ok(park >= minPark, `${park} park rails`);
    assert.deepEqual(bad, []);
    assert.ok(streetLoss >= street * 0.9, `${streetLoss} of ${street} street rails braked`);
  });
}
