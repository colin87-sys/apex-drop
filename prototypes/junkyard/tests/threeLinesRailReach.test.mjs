// THREE LINES rail reach pass (coin, 9 Dec: "run through basically every rail and make sure there's a way to launch onto it"): every rail of a line, every
// approach (tools/threelines/railreach.mjs), and the engine rules the pass added: the flight capture (sim/rider.js flightCapture), a tap riding up a rail
// that rises out of the snow (PARAMS.rideIntoEither), the snow feeders (index.js FEEDERS) and the lift gate sparing Peak's tanker. These run a few rails
// with fewer tries.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'threelines';
const L = await import('../src/park/layout.js');
const { createRider } = await import('../src/sim/rider.js');
const { groundAt } = await import('../src/park/terrain.js');
const { hfAt } = await import('../src/park/heightfield.js');
const RR = await import('../tools/threelines/railreach.mjs');
const C = await import('../tools/threelines/connect.mjs');
const DT = 1 / 120;
const best = (only, tries = 12) => RR.runLine('peak', { tries, seed: 5, only: [only] })[0];

test('RR1: the audit finds every Peak rail and an approach for each (a kicker that points at a rail ridden the other way counts)', () => {
  const N = C.nodes('peak').filter((n) => n.kind === 'R');
  assert.equal(N.length, 87);
  const fe = RR.feeders(N.find((n) => n.id === 'PEAK-go7798'), C.nodes('peak'));
  assert.ok(fe.some((p) => p.A.id === 'PEAK-go7768' && p.rev), 'Jump Takeoff 03 Small into the tanker it points at, ridden back toward it');
});

test('RR2: a pop off Jump Takeoff 03 Small into the tanker 4.5 m on (it rides back along the flight) connects: 70% or more', () => {
  const r = best('go7798');
  const k = r.approaches.find((a) => a.from === 'PEAK-go7768');
  assert.ok(k && k.ok / Math.max(1, k.used) >= 0.7, JSON.stringify(k));
});

test('RR3: a tap at the foot of the thin bar on ParkKickFeature08 (154)\'s ramp rides up it (it was hopped onto 0 of 20 times)', () => {
  const r = best('go8384');
  assert.ok(r.best >= 0.7, JSON.stringify(r.approaches.map((a) => [a.how, a.ok, a.used])));
});

test('RR4: the snow feeders: run-ups into the wall pipe, the terrace rail and the tanker deck, and each rail is reached', () => {
  const end = (id, e, s) => { const q = L.RAILS.find((x) => x.id === id), P = e ? q.pts.slice().reverse() : q.pts, a = P[0], b = P[1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + (b[0] - a[0]) / l * s, a[1] + (b[1] - a[1]) / l * s]; };
  for (const [id, e, s] of [['PEAK-go1280', 0, -2], ['PEAK-go720', 1, -3], ['PEAK-go5724', 0, -12]]) {
    const p = end(id, e, s);
    assert.ok(groundAt(p[0], p[1]) - hfAt(p[0], p[1]) > 0.3, `${id}: the run-up raises the snow ${s} m before it`);
  }
  for (const id of ['go1280', 'go5724']) { const r = best(id); assert.ok(r.best >= 0.5, `${id} ${r.best}`); }
});

test('RR5: the lift gate spares a rider on the tanker\'s deck and run-in, and still catches one beside it', () => {
  const g = L.LIFT_GATES.find((q) => q.line === 'peak');
  assert.ok(g.spare && g.spare[0].rail === 'PEAK-go5724');
  const ride = (x, z, h) => { const r = createRider({ spawn: { x, z, y: groundAt(x, z), heading: h } }); r.speed = 8; let lift = false; for (let t = 0; t < 0.5; t += DT) { r.step(DT, { steer: 0 }); if (r.events.some((e) => e.type === 'lift')) lift = true; } return lift; };
  assert.equal(ride(-541, -1291.06, Math.PI / 2), false, 'on the run-in to the tanker');
  assert.equal(ride(-528, -1283, Math.PI / 2), true, 'off to the side of it, at the gate');
});

test('RR6: a plain pop (no tap, no steer) off a kicker with a rail 6.5 m off its flight lands on the snow (the wider capture takes no plain landing)', () => {
  // Peak's Jump Takeoff 03 Small (18) go7754 and the wall pipe go1280 17 m on, 6.5 m to the side
  const k = L.KICKERS.find((q) => q.id === 'PEAK-go7754'), h = k.rot * Math.PI / 180, u = [Math.sin(h), Math.cos(h)];
  const go = (tap, steer) => {
    const x0 = k.c[0] - u[0] * (k.L + 20), z0 = k.c[1] - u[1] * (k.L + 20);
    const r = createRider({ spawn: { x: x0, z: z0, y: groundAt(x0, z0), heading: h } }); r.speed = 16;
    let popped = false, off = false, tapped = false;
    for (let t = 0; t < 6; t += DT) {
      const toLip = ((k.c[0] - r.x) * u[0] + (k.c[1] - r.z) * u[1]) / Math.max(1, r.speed);
      const inp = { steer: off ? steer : 0 };
      if (!popped && r.mode === 'RIDE' && toLip < 0.08) { popped = true; inp.pop = true; }
      if (off && tap && !tapped && r.airTime > 0.15) { tapped = true; inp.pop = true; }
      r.step(DT, inp);
      if (r.events.some((e) => e.type === 'takeoff' && e.from === k.id)) off = true;
      if (off && r.mode === 'GRIND') return 'rail';
      if (off && r.mode === 'RIDE') return 'snow';
    }
    return 'none';
  };
  assert.equal(go(false, 0), 'snow');
});

// ---- the second pass (coin, 9 Dec: "every rail should be 100% success or close to"; kickers and snow platforms may be changed) ----

test('RR7: the Battleship bar: the run-up over the low kicker ParkKickFeature08 (148) meets the deck at the bar\'s foot, and the bar is reached', () => {
  const q = L.RAILS.find((x) => x.id === 'PEAK-go9919'), a = q.pts[0], b = q.pts[1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), at = (s) => [a[0] + (b[0] - a[0]) / l * s, a[1] + (b[1] - a[1]) / l * s];
  const p = at(-5.5); // the kicker's lip was 1.2 m under the bar's foot, a 1.7 m step to the deck 1 m past it
  assert.ok(groundAt(p[0], p[1]) > a[2] - 0.2, `the snow at the old lip ${groundAt(p[0], p[1]).toFixed(2)} vs the bar ${a[2]}`);
  const r = best('go9919');
  assert.ok(r.best >= 0.85, JSON.stringify(r.approaches.map((x) => [x.how, x.ok, x.used])));
});

test('RR8: the Moustache bar is reached up the thin bar on 154\'s ramp; a hop at a buried end aims where the rail stands clear', () => {
  const r = best('go9445');
  assert.ok(r.best >= 0.85, JSON.stringify(r.approaches.map((x) => [x.how, x.ok, x.used])));
  const P = L.PARAMS.play;
  assert.ok(P.hopAboveGround && P.rideIntoFirst && P.underRail);
});

test('RR9: twin rails (Peak\'s Pipe 11 Rainbow pair, 1.6 m apart) are one feature to the audit; the billboard\'s rail is ridden under it', () => {
  assert.ok(C.twinsOf('PEAK-go8394')?.has('PEAK-go8399'));
  assert.equal(C.twinsOf('PEAK-go9919'), null);
  const r = best('go5887', 20); // (speed pass: 20 tries, 12 swung 0.5 to 0.9 by seed alone; mean over 6 seeds 0.84 at Shredders' pace, 0.80 at the old)
  assert.ok(r.best >= 0.6, JSON.stringify(r.approaches.map((x) => [x.how, x.ok, x.used])));
});
