// Take-off identity (FABLE-REVIEW stage 1 follow-up): every take-off from a built feature carries that feature's
// id in `from`, so it names, links and scores like a kicker: turned kickers (hips), spines, quarters and banks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider, MAGNET_ENTRIES, kickerAt, takeoffIdAt } from '../src/sim/rider.js';
import { createScore } from '../src/sim/score.js';
import * as L from '../src/park/layout.js';
import { quarterExtent } from '../src/park/footprints.js';

const DT = 1 / 120;
// the first take-off from a feature, or of 0.5 s of air or more (a terrain hop on the run-in to a face kicker is not it)
function firstTakeoff(spawn, v, T = 4) {
  const r = createRider({ spawn });
  r.speed = v;
  for (let t = 0; t < T; t += DT) {
    r.step(DT, { steer: 0 });
    const e = r.events.find((ev) => ev.type === 'takeoff' && (ev.air >= 0.5 || ev.from));
    if (e) return { e, r };
    r.events.length = 0;
  }
  return { e: null, r };
}

test('a turned kicker (a hip) is found in its own turned frame', () => {
  for (const k of L.KICKERS.filter((q) => q.rot)) {
    const e = MAGNET_ENTRIES.find((m) => m.id === k.id);
    // 2 m up its run from the ramp's foot, along its turn
    const x = e.x + Math.sin(e.dir) * 2, z = e.z + Math.cos(e.dir) * 2;
    assert.equal(kickerAt(x, z), k.id, `${k.id} at its own run`);
  }
});

test('hips take off with their id, at a bench and a face speed', () => {
  const miss = [];
  for (const k of L.KICKERS.filter((q) => q.rot)) {
    const m = MAGNET_ENTRIES.find((q) => q.id === k.id);
    for (const v of [10, 14]) {
      const back = k.id === 'TRK4' ? 6 : 12; // the pipe-exit kicker stands 10 m below the pipe's left wall
      const { e } = firstTakeoff({ x: m.x - Math.sin(m.dir) * back, z: m.z - Math.cos(m.dir) * back, heading: m.dir }, v);
      if (!e || e.from !== k.id) miss.push(`${k.id} at ${v} m/s: ${e ? e.from : 'no take-off'}`);
    }
  }
  assert.deepEqual(miss, []);
});

test('spines take off with their id', () => {
  for (const s of L.SPINES.filter((q) => q.id !== 'SP')) { // SP (the Garden's) stands behind its rail: the rider hops on
    for (const v of [10, 14, 18]) {
      const { e } = firstTakeoff({ x: s.px, z: s.pz0 - 10, heading: 0 }, v);
      assert.ok(e, `${s.id} at ${v}`);
      assert.equal(e.from, s.id, `${s.id} at ${v} m/s`);
    }
  }
  assert.equal(takeoffIdAt(L.SPINES[0].px, L.SPINES[0].pzPeak), L.SPINES[0].id);
});

test('banks take off with their id, and the take-off links the line', () => {
  // (contour banks are carved below their lip: these two are ridden fast enough to air off it)
  for (const [id, v] of [['LUB1', 18], ['BTB2', 14]]) {
    const q = L.QUARTERS.find((b) => b.id === id), x = quarterExtent(q);
    const { e } = firstTakeoff({ x: x.x0 - x.side * 5, z: (q.pz0 + q.pz1) / 2 - 8, heading: Math.atan2(x.side, 1.2) }, v, 3);
    assert.ok(e, id);
    assert.equal(e.from, id);
  }
  // a named take-off is a feature for the LINE link
  const s = createScore();
  const r = { x: -100, z: 1300, mode: 'AIR', speedNow: 10 };
  s.step(0.1, r);
  s.event({ type: 'takeoff', kind: 'lip', from: 'WRT1' });
  s.step(1, r);
  s.event({ type: 'takeoff', kind: 'lip', from: 'WRA9' });
  assert.equal(s.link.steps, 1);
});
