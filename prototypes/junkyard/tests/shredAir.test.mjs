// ?air=shred (src/sim/shred): Shredders' air movement through our trick API. The body turns on angular momentum over
// the blended pose's MOI (their FlipInput tuck speeds a backflip up and the prepare-land pose slows it), their
// pose scoring picks the shapes, and the landing names what the body turned. Today's air (flag off) is not touched.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SHRED_AIR, simTime, realTime } from '../src/config.js';
import { setShredLib } from '../src/sim/shred/index.js';
import lib from '../src/sim/shred/airLibData.js';
import { createTricks, shredStickGrab } from '../src/sim/tricks.js';
import { finalizeTakeoff, sticksOf, TAKEOFF } from '../src/sim/shred/engine.js';
import { createTrickPose } from '../src/render/trickPose.js';

const DT = 1 / 120;
setShredLib(lib);

function air(Treal, script, { hold = false, assist = false, sw = false } = {}) {
  SHRED_AIR.ON = true; SHRED_AIR.ASSIST = assist;
  const r = { time: 0, airTime: 0, switch: sw }, ev = [];
  const tr = createTricks(r, (e) => ev.push(e)), tp = createTrickPose();
  SHRED_AIR.ON = false;
  const T = simTime(Treal);
  tr.takeoff(null); tr.setAir(T);
  const rates = [], todo = script.map((s) => ({ ...s }));
  let inv = 0, wasInv = false;
  while (r.airTime < T - 1e-9) {
    const left = T - r.airTime;
    for (const s of todo) if (!s.fired && r.airTime >= simTime(s.at) - 1e-9) { s.fired = true; if (s.roll) tr.grabLatch({ stick: s.dir }, {}); else tr.flick(s.dir, left, s.len ? { len: s.len } : {}); }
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
  return { land, inv, rates, ev, names: land.tricks.map((t) => t.name), view: tr.view() };
}

test('shred air: a backflip (swipe down) on a 1.6 s air turns over once, speeds up into the tuck and slows into the landing', () => {
  const { names, inv, rates, land } = air(1.6, [{ dir: 'down', at: 0.05 }], { hold: true }); // (the finger kept down: the stick held, the tuck)
  assert.equal(inv, 1);
  assert.deepEqual(names, ['BACKFLIP']); // (a held finger is the stick, never a grab)
  const n = rates.length, early = rates[Math.round(n * 0.1)], mid = Math.max(...rates.slice(Math.round(n * 0.3), Math.round(n * 0.7))), late = rates[n - 1];
  assert.ok(mid > early * 1.2, `tuck: ${early.toFixed(0)} -> ${mid.toFixed(0)} deg/s`);
  assert.ok(late < mid * 0.8, `opens to land: ${mid.toFixed(0)} -> ${late.toFixed(0)} deg/s`);
  assert.ok(land.e < 0.5, `lands near flat, e ${land.e.toFixed(2)}`);
});

test('shred air: a full spin flick turns a 540 on a 1.6 s air the way it was thrown, a half one less', () => {
  const R = air(1.6, [{ dir: 'right', at: 0.05 }], {});
  assert.match(R.names[0] || '', /^BS 540$/, R.names.join());
  const L = air(1.6, [{ dir: 'left', at: 0.05 }], {});
  assert.match(L.names[0] || '', /^FS 540$/, L.names.join());
  const H = air(1.6, [{ dir: 'left', at: 0.05, len: 40 }], {});
  assert.match(H.names[0] || '', /^FS (180|360)$/, H.names.join());
});

// ---- the air moves rebuild: their take-off tables, swipe up the Frontflip, the somersault, the counts ----
test('rebuild: FinalizeTakeoff reads every table by the two sticks, as their formula', () => {
  const sp = (o) => [Math.round(o.flip) + 0, Math.round(o.spin) + 0, Math.round(o.roll) + 0];
  assert.equal(finalizeTakeoff(sticksOf('right').l, sticksOf('right').r).name, 'RightFullFlick');
  assert.deepEqual(sp(finalizeTakeoff(sticksOf('right').l, sticksOf('right').r)), [0, Math.round((530 + 770) * 1.2), 0]); // (RSFS.y + RN.y) x 1.2
  assert.equal(finalizeTakeoff(sticksOf('right', { len: 30 }).l, sticksOf('right', { len: 30 }).r).name, 'RightHalfFlick');
  assert.deepEqual(sp(finalizeTakeoff(sticksOf('up').l, sticksOf('up').r)), [1300, 0, 0]); // LSFS.x + LN.x, the stick forward
  assert.deepEqual(sp(finalizeTakeoff(sticksOf('down').l, sticksOf('down').r)), [-1300, 0, 0]);
  const c = sticksOf('up-left'); assert.equal(finalizeTakeoff(c.l, c.r).name, 'BothFullFlick');
  assert.deepEqual(sp(finalizeTakeoff(c.l, c.r)), [1900, -1560, 0]);
  const so = sticksOf('right', { roll: true }); assert.equal(finalizeTakeoff(so.l, so.r).name, 'LeftFullRollFlick');
  assert.deepEqual(sp(finalizeTakeoff(so.l, so.r)), [0, 0, Math.round((-500 - 1100) * 1.1)]);
  assert.equal(finalizeTakeoff({ cat: 2, z: 1, x: 0 }, { cat: 1, x: 1, y: 0 }).name, 'LeftFullRightHalfFlick');
  assert.equal(finalizeTakeoff({ cat: 2, x: 1, z: 0, roll: true }, { cat: 1, x: 1, y: 0 }).name, 'LeftFullRollRightHalfFlick');
  assert.equal(finalizeTakeoff({ cat: 1, z: 1, x: 0 }, { cat: 2, x: 1, y: 0 }).name, 'LeftHalfRightFullFlick');
  assert.equal(finalizeTakeoff({ cat: 1, z: 1, x: 0 }, { cat: 1, x: 1, y: 0 }).name, 'BothHalfFlick');
  assert.equal(Object.keys(TAKEOFF).length, 11); // Scale and their ten tables
});

test('rebuild: swipe up is the Frontflip (the nose goes down first), down the Backflip', () => {
  const nose = (dir) => { const R = air(2.4, [{ dir, at: 0.05 }]); return R; };
  const F = nose('up'), B = nose('down');
  assert.deepEqual(F.names, ['FRONTFLIP']); assert.deepEqual(B.names, ['BACKFLIP']);
});

test('rebuild: with the air for it the flip keeps going: doubles from a held finger or the auto-tuck', () => {
  assert.deepEqual(air(3.0, [{ dir: 'up', at: 0.05 }]).names, ['FRONTFLIP']); // (lifted at once, no assist: one)
  assert.deepEqual(air(3.0, [{ dir: 'up', at: 0.05 }], { assist: true }).names, ['DOUBLE FRONTFLIP']);
  assert.deepEqual(air(3.0, [{ dir: 'down', at: 0.05 }], { assist: true }).names, ['DOUBLE BACKFLIP']);
  assert.deepEqual(air(3.0, [{ dir: 'up', at: 0.05 }], { hold: true }).names, ['DOUBLE FRONTFLIP']);
  const sp = air(3.0, [{ dir: 'right', at: 0.05 }], { assist: true }).names[0];
  assert.ok(/^BS (900|1080)$/.test(sp), sp); // (their spin is uncapped: maxAngularVelocity 5000)
});

test('rebuild: the somersault: a sideways hold-thumb swipe off the lip, head the way swiped, TAMEDOG to the toes, WILDCAT to the heels', () => {
  const R = air(2.4, [{ dir: 'right', at: 0.1, roll: true }], { assist: true });
  assert.deepEqual(R.names, ['TAMEDOG']);
  assert.equal(R.ev.find((e) => e.type === 'shred-flick').takeoff, 'LeftFullRollFlick');
  assert.deepEqual(air(2.4, [{ dir: 'left', at: 0.1, roll: true }], { assist: true }).names, ['WILDCAT']);
  assert.deepEqual(air(2.4, [{ dir: 'right', at: 0.1, roll: true }], { assist: true, sw: true }).names, ['SW WILDCAT']); // (switch: the toes are the other side)
  assert.deepEqual(air(3.6, [{ dir: 'right', at: 0.1, roll: true }], { assist: true }).names, ['DOUBLE TAMEDOG']);
});

test('rebuild: their grab chart on the hold thumb, a swipe the back hand (RB), a press then drag the front hand (LB)', () => {
  const g = (d, lb) => shredStickGrab(d, lb, true);
  assert.equal(g('right').grab, 'indy'); assert.equal(g('left').grab, 'stalefish'); assert.equal(g('up').grab, 'tail'); assert.equal(g('down').grab, 'crail');
  assert.equal(g('up', true).grab, 'seatbelt'); assert.equal(g('down', true).grab, 'nose'); assert.equal(g('left', true).grab, 'melon');
  assert.equal(g('down-left', true).grab, 'japan'); assert.equal(g('down-right', true).grab, 'method');
  assert.equal(g('right', true).alias, 'weddle'); assert.equal(g('up-right', true).alias, 'methoda');
  assert.equal(shredStickGrab('right', false, false).grab, 'stalefish'); // (switch mirrors the hands)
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
  assert.equal(R.inv, 1, R.names.join()); // (no auto-tuck in this harness unless asked)
  const H = air(2.2, [{ dir: 'up', at: 0.05 }], { hold: true });
  assert.ok(H.inv >= R.inv, `held ${H.inv} vs lifted ${R.inv}`);
});

test('fix: the auto-tuck lets go when the turn will finish open, and the landing reach waits for upright (no handstand)', () => {
  // Frame by frame the old build kept the stick held the whole air (the FlipInput tuck never let go: a ball all the
  // way) and started the prepare-land on the clock with the body still over (legs out upside down: the "handstand").
  for (const T of [1.8, 2.3]) { // (single flips: a double needs the tuck all the way)
    SHRED_AIR.ON = true; SHRED_AIR.ASSIST = true;
    const r = { time: 0, airTime: 0, switch: false }, tr = createTricks(r, () => {});
    SHRED_AIR.ON = false;
    const Ts = simTime(T); tr.takeoff(null); tr.setAir(Ts);
    let fired = false, heldAt = 0, prepUp = null;
    while (r.airTime < Ts - 1e-9) {
      if (!fired && r.airTime > simTime(0.05)) { fired = true; tr.flick('up', Ts - r.airTime, {}); }
      tr.step(DT, { hold: false, left: Ts - r.airTime }); r.time += DT; r.airTime += DT;
      const v = tr.view();
      if (v.shred.held) heldAt = r.airTime / Ts;
      if (prepUp === null && v.shred.job === 'prep') { const q = v.shred.q; prepUp = 1 - 2 * (q[0] * q[0] + q[2] * q[2]); }
    }
    const land = tr.land();
    assert.ok(/^(DOUBLE )?FRONTFLIP$/.test(land.tricks.map((t) => t.name).join()), `T ${T}: ${land.tricks.map((t) => t.name)}`);
    assert.ok(heldAt < 0.75, `T ${T}: the tuck let go at ${heldAt.toFixed(2)} of the air`);
    assert.ok(prepUp !== null && prepUp > 0.5, `T ${T}: prepare-land began with up.y ${prepUp}`);
  }
});
