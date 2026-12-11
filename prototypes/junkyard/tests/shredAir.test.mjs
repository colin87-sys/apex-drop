// ?air=shred (src/sim/shred): Shredders' air movement through our trick API. The body turns on angular momentum over
// the blended pose's MOI (their FlipInput tuck speeds a backflip up and the prepare-land pose slows it), their
// pose scoring picks the shapes, and the landing names what the body turned. Today's air (flag off) is not touched.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SHRED_AIR, simTime, realTime } from '../src/config.js';
import { setShredLib } from '../src/sim/shred/index.js';
import lib from '../src/sim/shred/airLibData.js';
import { createTricks } from '../src/sim/tricks.js';
import { createTrickPose } from '../src/render/trickPose.js';

const DT = 1 / 120;
setShredLib(lib);

function air(Treal, script, { hold = false } = {}) {
  SHRED_AIR.ON = true;
  const r = { time: 0, airTime: 0, switch: false }, ev = [];
  const tr = createTricks(r, (e) => ev.push(e)), tp = createTrickPose();
  SHRED_AIR.ON = false;
  const T = simTime(Treal);
  tr.takeoff(null); tr.setAir(T);
  const rates = [], todo = script.map((s) => ({ ...s }));
  let inv = 0, wasInv = false;
  while (r.airTime < T - 1e-9) {
    const left = T - r.airTime;
    for (const s of todo) if (!s.fired && r.airTime >= simTime(s.at) - 1e-9) { s.fired = true; tr.flick(s.dir, left, {}); }
    tr.step(DT, { hold, left });
    r.time += DT; r.airTime += DT;
    const v = tr.view();
    const o = tp.update(DT, { ...v, hold, airLeft: T - r.airTime, mode: 'AIR', switch: false });
    rates.push(v.shred.omega);
    const q = o.q, up = 1 - 2 * (q[0] * q[0] + q[2] * q[2]);
    if (up < -0.5 && !wasInv) inv++;
    wasInv = up < -0.5 ? true : up > 0 ? false : wasInv;
  }
  const land = tr.land();
  return { land, inv, rates, names: land.tricks.map((t) => t.name), view: tr.view() };
}

test('shred air: a backflip on a 1.6 s air turns over once, speeds up into the tuck and slows into the landing', () => {
  const { names, inv, rates, land } = air(1.6, [{ dir: 'up', at: 0.05 }], { hold: true }); // (the finger kept down: the stick held, the tuck)
  assert.equal(inv, 1);
  assert.deepEqual(names.filter((n) => n !== 'TWEAKED INDY'), ['BACKFLIP']); // (this harness's held finger is also a grab)
  const n = rates.length, early = rates[Math.round(n * 0.1)], mid = Math.max(...rates.slice(Math.round(n * 0.3), Math.round(n * 0.7))), late = rates[n - 1];
  assert.ok(mid > early * 1.2, `tuck: ${early.toFixed(0)} -> ${mid.toFixed(0)} deg/s`);
  assert.ok(late < mid * 0.8, `opens to land: ${mid.toFixed(0)} -> ${late.toFixed(0)} deg/s`);
  assert.ok(land.e < 0.5, `lands near flat, e ${land.e.toFixed(2)}`);
});

test('shred air: a spin flick turns a 360 on a 1.6 s air the way it was thrown', () => {
  const R = air(1.6, [{ dir: 'right', at: 0.05 }], {});
  assert.match(R.names[0] || '', /^BS 360$/, R.names.join());
  const L = air(1.6, [{ dir: 'left', at: 0.05 }], {});
  assert.match(L.names[0] || '', /^FS 360$/, L.names.join());
});

test('shred air: no flick, no rotation; the view carries the rigid body and their pose', () => {
  const { names, rates, land } = air(1.2, []);
  assert.deepEqual(names, []);
  assert.ok(Math.max(...rates) < 1, `${Math.max(...rates)}`);
  assert.ok(land.e < 1e-3);
});

test('shred air: the flag off leaves the trick lifecycle as it was', () => {
  const r = { time: 0, airTime: 0, switch: false };
  const tr = createTricks(r, () => {});
  tr.takeoff(null); tr.setAir(simTime(1.6));
  tr.flick('right', simTime(1.6), {});
  assert.equal(tr.view().active, 'spin');
  assert.equal(tr.view().shred, undefined);
});

test('shred air: a flick with the finger lifted at once turns one flip, not two (the stick is let go)', () => {
  const R = air(2.2, [{ dir: 'up', at: 0.05 }]);
  assert.equal(R.inv, 1, R.names.join());
  const H = air(2.2, [{ dir: 'up', at: 0.05 }], { hold: true });
  assert.ok(H.inv >= R.inv, `held ${H.inv} vs lifted ${R.inv}`);
});
