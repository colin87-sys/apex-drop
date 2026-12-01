// Flight variety, round 3 (plans/flight-paths/VARIETY.md section 8): the bridge, the built arch,
// and what scrapes and hits cost.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { TICK } from '../src/sim/constants.js';
import { FLIGHT_ARCH_R, FLIGHT_BRIDGE, flightCorridor, flightSchedule } from '../src/sim/flight.js';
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

test('V13 penalties: a scrape costs 0.2-0.55 s, a hit 1-2 s; risks made beat none taken beat risks failed', () => {
  // the ace line, clean; then the same line with one scrape, and with one hit, mid pull-out
  const X = 1000;
  const clean = touchT(flyFlight({ pilot: PILOTS.ACE() }));
  const scraped = touchT(flyFlight({ pilot: withAt(PILOTS.ACE(), [X], (g) => g._flightScrape(g.fl)) }));
  const hit = touchT(flyFlight({ pilot: withAt(PILOTS.ACE(), [X], (g) => g._flightHit(g.fl, 'test')) }));
  const cs = scraped - clean, ch = hit - clean;
  assert.ok(cs >= 0.2 && cs <= 0.55, `one scrape cost ${cs.toFixed(2)} s`);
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

test('V12 models: the half ring, the bridge and the spire are built, under budget, with a lit trim mesh', () => {
  for (const [name, budget] of [['arch-ring', 3000], ['bridge-rope', 6000], ['spire-ice', 2000]]) {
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

// ---- round 3, the lap 1 beat sheet (VARIETY.md section 3) ----

test('V1 beat rules, lap 1: no verb twice in a row, no beat over 5 s, rings lead at most 3 of 8, 6+ verbs', () => {
  const B = flightSchedule(0).beats;
  assert.ok(B && B.length === 8, `8 beats (${B && B.map((b) => b.verb)})`);
  assert.deepEqual(B.map((b) => b.verb), ['RINGS', 'SWOOP', 'ARCH', 'STREAM', 'KISS', 'BRIDGE', 'THREAD', 'LAND']);
  for (let i = 1; i < B.length; i++) assert.notEqual(B[i].verb, B[i - 1].verb, `beat ${i} repeats ${B[i].verb}`);
  for (const b of B) assert.ok(b.t1 - b.t0 <= 5, `${b.verb}: ${(b.t1 - b.t0).toFixed(2)} s`);
  assert.ok(B.filter((b) => b.verb === 'RINGS').length <= 3);
  assert.ok(new Set(B.map((b) => b.verb)).size >= 6);
  // and the lap holds each of them: a stream, 4 spires, a bridge, a race, about 10 rings
  const P = flightSchedule(0);
  const n = (k) => P.filter((p) => p.kind === k).length;
  assert.equal(n('stream'), 1);
  assert.equal(n('spire'), 4);
  assert.equal(n('bridge'), 1);
  assert.equal(n('race'), 1);
  assert.ok(n('ring') >= 9 && n('ring') <= 12, `${n('ring')} rings`);
});

test('V2 optional: following the canyon centre without pitching touches no spire', () => {
  const centre = (g) => {
    const fl = g.fl;
    if (!fl || fl.phase !== 'wing') return {};
    const uc = flightCorridor(g.s - fl.b0 + g.speed * 0.35, fl.lap, {}).uc;
    return { steer: Math.max(-1, Math.min(1, (uc - g.u) * 0.35)), pitch: 0 };
  };
  for (const [name, pilot] of [['CENTRE', centre], ['RING_LINE', PILOTS.RING_LINE()], ['ACE', PILOTS.ACE()]]) {
    const r = flyFlight({ pilot });
    const hits = r.ev.filter((e) => e.type === 'flightHit' && e.kind === 'spire');
    assert.equal(hits.length, 0, `${name}: ${hits.length} spire hits`);
  }
});

test('V5 each verb pays: kisses, the stream and the race add momentum and boost over the centre line', () => {
  const P = flightSchedule(0);
  const firstSpire = P.find((p) => p.kind === 'spire');
  // momentum and boost gained over the spires (both zeroed 30 m before the first)
  const momAt = (pilot, x) => {
    let m = null, b = null, z = false;
    flyFlight({
      pilot: (g, f) => {
        if (g.fl && !z && g.s - g.fl.b0 >= firstSpire.x - 30) { z = true; g.fl.mom = 0; g.boost = 0; }
        if (m === null && g.fl && g.s - g.fl.b0 >= x) { m = g.fl.mom; b = g.boost; }
        return pilot(g, f);
      },
    });
    return { m, b };
  };
  // KISS: the kiss pilot ends the spires with more momentum and boost than the same line without them
  const kissR = flyFlight({ pilot: PILOTS.KISS() });
  const kisses = kissR.ev.filter((e) => e.type === 'ringPass' && e.kind === 'spire');
  assert.ok(kisses.length >= 2, `${kisses.length} kisses`);
  assert.ok(kisses.some((e) => e.run >= 2), 'kisses in a row');
  // (measured just past the third spire: from there the ace line is already diving for the pinch
  // arch, and a dive builds momentum of its own)
  const third = P.filter((p) => p.kind === 'spire')[2];
  const k = momAt(PILOTS.KISS(), third.x + 5), a = momAt(PILOTS.ACE(), third.x + 5);
  assert.ok(k.m > a.m + 0.015 && k.b > a.b + 0.04, `kiss mom ${k.m.toFixed(3)} boost ${k.b.toFixed(2)} vs ${a.m.toFixed(3)} ${a.b.toFixed(2)}`);
  // STREAM: on its line it pulses every half second
  const st = P.find((p) => p.kind === 'stream');
  const pulses = kissR.ev.filter((e) => e.type === 'streamPulse');
  assert.ok(pulses.length >= Math.floor((st.len / 90) / 0.5) - 1, `${pulses.length} stream pulses`);
  // RACE: the rival drops in ahead; the ace drafts or passes it before the thread
  const ace = flyFlight({ pilot: PILOTS.ACE() });
  assert.ok(ace.ev.some((e) => e.type === 'raceStart'), 'a rival drops in');
  assert.ok(ace.ev.some((e) => e.type === 'overtake' && e.flight), 'and is passed');
});

test('V6 streams never lift: the stream changes your speed, never your height or line', () => {
  const st = flightSchedule(0).find((p) => p.kind === 'stream');
  const run = () => {
    const out = [];
    // steer onto the stream's line and hold the flight line's height
    const pilot = (g) => {
      const fl = g.fl;
      if (!fl || fl.phase !== 'wing') return {};
      const x = g.s - fl.b0;
      if (fl.inStream) out.push([fl.off, g.u]);
      const uc = flightCorridor(x + g.speed * 0.35, fl.lap, {}).uc + (x > st.x - 150 && x < st.x + st.len ? st.du : 0);
      return { steer: Math.max(-1, Math.min(1, (uc - g.u) * 0.35)), pitch: Math.max(-1, Math.min(1, -fl.off * 0.35)) };
    };
    flyFlight({ pilot });
    return out;
  };
  const rec = run();
  assert.ok(rec.length > 30, `${rec.length} ticks in the stream`);
  // a rider in the stream holds the line it steered to (the stream adds no lift)
  for (const [off, u] of rec) assert.ok(Math.abs(off) < 1.5, `off ${off.toFixed(2)} in the stream`);
  assert.ok(st.len >= 110 && st.len <= 220, `stream ${st.len.toFixed(0)} m`);
});

test('V15 close-call chain: kisses and fly-unders add up, 2 s clean banks it, a scrape loses it', () => {
  const r = flyFlight({ pilot: PILOTS.KISS() });
  const banks = r.ev.filter((e) => e.type === 'closeCallBank');
  assert.ok(banks.length >= 1 && banks.some((e) => e.n >= 2), `banks ${banks.map((e) => e.n)}`);
  // a scrape with calls not yet banked loses them
  let lost = null;
  flyFlight({
    pilot: (g, f) => {
      const fl = g.fl;
      if (fl && fl.cc && fl.cc.n >= 1 && lost === null) { g._flightScrape(fl); lost = fl.cc.n; }
      return PILOTS.KISS()(g, f);
    },
  });
  assert.equal(lost, 0, 'a scrape empties the running count');
});
