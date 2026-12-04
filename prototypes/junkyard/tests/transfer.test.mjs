// Transfers, stage N0 (junkyard-proto/v2-natural/FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN.md 4.1 and 7): airs that land
// on a rail, a roof or into a wall ride, per line, held at today's numbers on the mountain. Stage N3 (4.3, 4.4): six
// kicker-to-rail transfers (X1 to X4, X6, X8), each ridden here, and the TRANSFER score (rule T7).
// The table: node tools/transfer-report.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { allTransferStats, TRANSFER_LINES } from './transfer.mjs';
import { rideTrace } from './objects.mjs';
import { createScore } from '../src/sim/score.js';
import { createRider, popZoneAt } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { RAILS } from '../src/park/layout.js';
import { TRANSFER } from '../src/config.js';

const STATS = Object.fromEntries(allTransferStats().map((s) => [s.line, s]));

// Ratchet rows: mountain transfers per line on the no-pop ride, at least. spurRight's rail is the Spine's bench lip
// onto the Spur log (X6, SPG2), courts' is Buzzer Beater onto the Court kerb (X2, CTR11); the roofs are the Roof
// kicker BTK2 onto the Longhouse (BTD5).
const MIN = {
  rail: { spurRight: 1, courts: 1 },
  roof: { main: 1, forkLeft: 1, provingLeft: 1, provingRight: 1, spurRight: 1 },
  wall: {},
};

// Stage N3: each transfer, the line it is on, its take-off and its rail. `pop` is the ride that lands on the rail
// (null: no input; 'gold': a PERFECT POP). `hopOn`: the no-pop ride still takes the rail, by the auto hop-on.
const N3 = [
  { id: 'X1', line: 'courts', from: 'CTK0', rail: 'CTR9', pop: 'gold', hopOn: true },
  { id: 'X2', line: 'courts', from: 'CTK6', rail: 'CTR11', pop: null },
  { id: 'X2 popped', line: 'courts', from: 'CTK6', rail: 'CTR11', pop: 'gold' },
  { id: 'X3', line: 'yard', from: 'YDK4', rail: 'YDR9', pop: 'gold', hopOn: true },
  { id: 'X4', line: 'yard', from: 'YDK5', rail: 'YDR8', pop: 'gold', hopOn: true },
  { id: 'X6', line: 'spurRight', from: null, rail: 'SPG2', pop: null },
  { id: 'X8', line: 'blockRight', from: 'BTK4', rail: 'BTR10', pop: 'gold', hopOn: true },
];
// Ratchet (plan 7, N3): named transfers per line, with or without a pop
const NAMED_MIN = { courts: 2, yard: 2, spurRight: 1, blockRight: 1 };
const RAIL = Object.fromEntries(RAILS.map((q) => [q.id, q]));

/** The landing after this transfer's take-off, and the take-off itself, on its ride. */
function flight(x, pop) {
  const zEnd = RAIL[x.rail].pts.at(-1)[1] + 20;
  const r = rideTrace(x.line, 0, { popAt: pop ? x.from : null, pop, zEnd });
  const z0 = RAIL[x.rail].pts[0][1];
  // the last take-off before the rail's first point that is not a hop: the transfer's launch
  const tos = r.ev.filter((e) => e.k === 'to' && e.z < z0 && e.kind !== 'hop-on' && e.kind !== 'hop');
  const to = tos.at(-1);
  const i = r.ev.indexOf(to);
  const ld = r.ev.slice(i + 1).find((e) => e.k === 'ld');
  const grind = r.ev.slice(i + 1).find((e) => e.k === 'gr' && e.id === x.rail);
  return { r, to, ld, grind };
}

test('transfer: every line is measured', () => {
  for (const l of ['main', 'yard', 'courts', 'spurRight']) assert.ok(TRANSFER_LINES.includes(l), l);
  assert.equal(Object.keys(STATS).length, TRANSFER_LINES.length);
});

test('transfer: mountain transfers per line hold (ratchet)', () => {
  for (const [kind, rows] of Object.entries(MIN)) {
    for (const l of TRANSFER_LINES) {
      const want = rows[l] || 0, got = STATS[l][kind];
      assert.ok(got >= want, `${l}: ${got} transfers onto a ${kind}, want ${want}`);
    }
  }
});

test('transfer: the Garden keeps its two kicker-to-roof gaps on the lines that ride them', () => {
  for (const l of ['main', 'blockLeft', 'blockRight', 'provingLeft', 'provingRight', 'spurRight']) assert.ok(STATS[l].garden >= 2, `${l}: ${STATS[l].garden}`);
});

test('transfer N3: each ride lands on its rail from the air (event land with rail)', () => {
  for (const x of N3) {
    const { to, ld } = flight(x, x.pop);
    assert.ok(to, `${x.id}: no take-off before ${x.rail}`);
    assert.equal(to.id, x.from, `${x.id}: took off from ${to.id}, want ${x.from}`);
    if (x.pop === 'gold') assert.ok(to.perfect, `${x.id}: the take-off was not a PERFECT POP`);
    assert.ok(ld && ld.rail && ld.surface === x.rail, `${x.id}: landed on ${ld && ld.surface} at pz ${ld && ld.z.toFixed(1)}, want ${x.rail}`);
    assert.ok(ld.air >= TRANSFER.AIR_MIN, `${x.id}: air ${ld.air.toFixed(2)} s`);
  }
});

test('transfer N3: without a pop the rider still takes the gold rails, by the hop-on (rule T3)', () => {
  for (const x of N3.filter((q) => q.hopOn)) {
    const { ld, grind } = flight(x, null);
    assert.ok(ld && ld.surface === 'snow', `${x.id}: the no-pop flight landed on ${ld && ld.surface}`);
    assert.ok(grind, `${x.id}: the no-pop ride never grinds ${x.rail}`);
  }
});

test('transfer N3: named transfers per line (ratchet)', () => {
  const named = {};
  for (const x of N3) if (RAIL[x.rail].transfer) (named[x.line] ||= new Set()).add(x.rail);
  for (const [l, n] of Object.entries(NAMED_MIN)) assert.ok((named[l] || new Set()).size >= n, `${l}: ${(named[l] || new Set()).size} named transfers, want ${n}`);
  for (const x of N3) assert.ok(RAIL[x.rail].transfer && RAIL[x.rail].transfer.name, `${x.rail}: no transfer name`);
});

// Rule T7: TRANSFER 500 x (1 + air / 2), family jib; GOLD 1,250 x the same off a PERFECT POP onto a gold rail
test('transfer N3: the score pays a TRANSFER and a GOLD TRANSFER, never a hop-on or rail to rail', () => {
  const land = (sc, rail, air) => sc.event({ type: 'land', grade: 'CLEAN', airTime: air, surface: rail, rail: true, tricks: [] });
  const entries = (sc) => sc.out.filter((o) => o.type === 'entry');
  let sc = createScore();
  sc.event({ type: 'takeoff', kind: 'lip', from: 'CTK6' });
  land(sc, 'CTR11', 1.2);
  let e = entries(sc).find((q) => q.name === 'BUZZER TO KERB');
  assert.ok(e, 'no BUZZER TO KERB entry');
  assert.equal(e.family, 'jib');
  assert.ok(sc.out.some((o) => o.type === 'gap' && o.label === 'BUZZER TO KERB'), 'no banner');
  sc = createScore();
  sc.event({ type: 'takeoff', kind: 'perfect-pop', from: 'CTK0', pop: true, perfect: true });
  land(sc, 'CTR9', 0.92);
  e = entries(sc).find((q) => q.name === 'GOLD ROLLER TO MAIN');
  assert.ok(e, 'no GOLD ROLLER TO MAIN entry');
  assert.ok(e.pts >= TRANSFER.GOLD * (1 + 0.92 / 2) - 1, `gold pays ${e.pts}`);
  sc = createScore(); // a plain take-off onto a gold rail is a plain TRANSFER
  sc.event({ type: 'takeoff', kind: 'lip', from: 'CTK0' });
  land(sc, 'CTR9', 0.6);
  assert.ok(entries(sc).some((q) => q.name === 'ROLLER TO MAIN'));
  for (const [kind, from, air] of [['hop-on', null, 0.7], ['rail-end', 'YDR8', 0.9], ['lip', 'CTK0', 0.3]]) {
    sc = createScore();
    sc.event({ type: 'takeoff', kind, from });
    land(sc, 'CTR9', air);
    assert.ok(!entries(sc).some((q) => /TRANSFER|ROLLER/.test(q.name)), `${kind} from ${from}, ${air} s: scored`);
  }
});

test('transfer N3: the courts ride banks GOLD ROLLER TO MAIN off a PERFECT POP, then BUZZER TO KERB', () => {
  const r = createRider(), ap = createAutopilot({ line: 'courts' }), sc = createScore();
  const DT = 1 / 120, banners = [];
  let popped = false;
  for (let t = 0; t < 120 && r.z < 720; t += DT) {
    const inp = ap.input(r);
    const zone = r.mode === 'RIDE' && !popped ? popZoneAt(r.x, r.z) : null;
    const tap = !!(zone && zone.id === 'CTK0'); // the first step in the Roller's gold zone: a PERFECT POP
    if (tap) popped = true;
    r.step(DT, { ...inp, pop: !!inp.pop || tap });
    for (const ev of r.events) sc.event(ev, r);
    r.events.length = 0;
    sc.step(DT, r);
    for (const o of sc.out.splice(0)) if (o.type === 'gap' && o.transfer) banners.push(o.label);
  }
  assert.deepEqual(banners, ['GOLD ROLLER TO MAIN', 'BUZZER TO KERB']);
});
