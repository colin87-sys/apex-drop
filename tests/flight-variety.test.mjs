// Flight variety, round 3 (plans/flight-paths/VARIETY.md section 8): the bridge, the built arch,
// and what scrapes and hits cost.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { TICK } from '../src/sim/constants.js';
import { FLIGHT_ARCH_R, FLIGHT_BRIDGE, flightSchedule } from '../src/sim/flight.js';
import { PILOTS, flyFlight } from './lib/flight-pilots.mjs';

const P0 = flightSchedule(0);
const BRIDGE = P0.find((p) => p.kind === 'bridge');
const touchT = (r) => r.ev.find((e) => e.type === 'flightTouchdown').f * TICK;

/** RING_LINE, but at each floor arch and the bridge hold `act` (pitch) from 1 s out until past it
 * (a wall arch is taken by steering out to its wall: RING_LINE does that). */
function obstaclePilot(act) {
  const base = PILOTS.RING_LINE();
  return (g, f) => {
    const i = base(g, f);
    const fl = g.fl;
    if (!fl || fl.phase !== 'wing') return i;
    const x = g.s - fl.b0;
    const p = P0.find((q) => ((q.kind === 'arch' && !q.side) || q.kind === 'bridge') && q.x - x < g.speed * 1.0 && q.x - x > -2);
    if (p) i.pitch = act;
    return i;
  };
}

/** Wrap a pilot: call `inject(g)` once, the first tick past local x. */
function withAt(pilot, xs, inject) {
  const done = new Set();
  return (g, f) => {
    if (g.fl && g.fl.phase === 'wing') for (const x of xs) {
      if (!done.has(x) && g.s - g.fl.b0 >= x) { done.add(x); inject(g); }
    }
    return pilot(g, f);
  };
}

test('V8 bridge: under pays, over pays nothing, no input takes one hit and comes out still flying', () => {
  assert.ok(BRIDGE, 'lap 1 has a bridge');
  const evOf = (r) => r.ev.filter((e) => (e.type === 'ringPass' && e.kind === 'bridge') || e.type === 'flightHit' || (e.type === 'flightMiss' && e.kind === 'bridge'));
  // under: a full dive
  const under = flyFlight({ pilot: obstaclePilot(-1) });
  assert.ok(evOf(under).some((e) => e.type === 'ringPass'), 'full dive: FLY UNDER');
  assert.ok(!under.ev.some((e) => e.type === 'flightHit'), 'full dive: no hit anywhere');
  // over: a full climb
  const over = flyFlight({ pilot: obstaclePilot(1) });
  const ob = evOf(over);
  assert.ok(!ob.some((e) => e.type === 'ringPass') && !over.ev.some((e) => e.type === 'flightHit'), `full climb: nothing (${ob.map((e) => e.type)})`);
  // nothing: one hit at the bridge, then on to touchdown
  const none = flyFlight({ pilot: PILOTS.HANDS_OFF() });
  const hits = none.ev.filter((e) => e.type === 'flightHit' && e.kind === 'bridge');
  assert.equal(hits.length, 1, 'hands off: one bridge hit');
  assert.ok(none.ev.some((e) => e.type === 'flightTouchdown'), 'hands off: still flying to touchdown');
  const after = none.ticks.filter((k) => k.s - none.rift.biomeS0 > BRIDGE.x && k.phase === 'wing');
  assert.ok(after.length && after.every((k) => k.speed > 0.4 * 80), 'never stopped');
});

test('V7 one held input clears each gate: full dive under every floor arch and the bridge, full climb over the bridge', () => {
  const dive = flyFlight({ pilot: obstaclePilot(-1) });
  const arches = P0.filter((p) => p.kind === 'arch').map((p) => p.i);
  const got = new Set(dive.ev.filter((e) => e.type === 'ringPass').map((e) => e.i));
  for (const i of arches) assert.ok(got.has(i), `arch #${i} taken on a full dive`);
  assert.ok(got.has(BRIDGE.i), 'bridge taken on a full dive');
  assert.equal(FLIGHT_ARCH_R, 7, 'arches are 7 m (round 3: "too tight and low" at 5.5)');
  // the bridge's deck sits in the flight line's band: the line (7 m up) is in it, the low line is not
  assert.ok(FLIGHT_BRIDGE.under - FLIGHT_BRIDGE.hang > 2.5 + 1.5 && FLIGHT_BRIDGE.under < 7 && FLIGHT_BRIDGE.top > 7);
});

test('V13 penalties: a scrape costs 0.2-0.5 s, a hit 1-2 s; risks made beat none taken beat risks failed', () => {
  // the ace line, clean; then the same line with one scrape, and with one hit, mid pull-out
  const X = 1000;
  const clean = touchT(flyFlight({ pilot: PILOTS.ACE() }));
  const scraped = touchT(flyFlight({ pilot: withAt(PILOTS.ACE(), [X], (g) => g._flightScrape(g.fl)) }));
  const hit = touchT(flyFlight({ pilot: withAt(PILOTS.ACE(), [X], (g) => g._flightHit(g.fl, 'test')) }));
  const cs = scraped - clean, ch = hit - clean;
  assert.ok(cs >= 0.2 && cs <= 0.5, `one scrape cost ${cs.toFixed(2)} s`);
  assert.ok(ch >= 1 && ch <= 2, `one hit cost ${ch.toFixed(2)} s`);
  // a second hit inside the grace counts as a scrape
  const two = flyFlight({ pilot: withAt(PILOTS.ACE(), [X, X + 20], (g) => g._flightHit(g.fl, 'test')) });
  assert.equal(two.ev.filter((e) => e.type === 'flightHit').length, 1, 'one hit, then the grace');
  // risk: dive under every arch and the bridge; none: climb over them; failed: risk with two hits
  const risky = touchT(flyFlight({ pilot: obstaclePilot(-1) }));
  const safe = touchT(flyFlight({ pilot: obstaclePilot(1) }));
  const failed = touchT(flyFlight({ pilot: withAt(obstaclePilot(-1), [800, 1250], (g) => g._flightHit(g.fl, 'test')) }));
  assert.ok(risky < safe, `risks made ${risky.toFixed(2)} s vs none taken ${safe.toFixed(2)} s`);
  assert.ok(failed > safe, `risks failed ${failed.toFixed(2)} s vs none taken ${safe.toFixed(2)} s`);
});

test('V12 models: the half ring and the bridge are built, under budget, with a lit trim mesh', () => {
  for (const [name, budget] of [['arch-ring', 3000], ['bridge-rope', 6000]]) {
    const f = `public/assets/flight/${name}.glb`;
    assert.ok(existsSync(f), `${f} exists`);
    const b = readFileSync(f);
    const len = b.readUInt32LE(12);
    const j = JSON.parse(b.subarray(20, 20 + len).toString('utf8'));
    let tris = 0;
    for (const m of j.meshes) for (const p of m.primitives) tris += j.accessors[p.indices].count / 3;
    assert.ok(tris <= budget, `${name}: ${tris} triangles (budget ${budget})`);
    assert.ok(j.meshes.some((m) => /^Trim/.test(m.name)) || j.nodes.some((n) => /^Trim/.test(n.name)), `${name}: has a Trim mesh`);
  }
});
