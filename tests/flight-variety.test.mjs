// Flight variety, round 3 (plans/flight-paths/VARIETY.md section 8): the bridge, the built arch,
// and what scrapes and hits cost.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { TICK } from '../src/sim/constants.js';
import * as THREE from 'three';
import { ChaseCamera } from '../src/render/camera.js';
import { FLIGHT_ARCH_R, FLIGHT_BRIDGE, FLIGHT_WINDOW, FLIGHT_CAVE, FLIGHT_MOM, FLIGHT_OVERHANG, flightCave, flightCorridor, flightDrifts, flightLine, flightSchedule, flightSec } from '../src/sim/flight.js';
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

test('V12 models: the half ring, the bridge, the spire, the balloon, the balloon bunch and the rock window are built, under budget, with a lit trim mesh', () => {
  for (const [name, budget] of [['arch-ring', 3000], ['bridge-rope', 6000], ['spire-ice', 2000], ['balloon', 1500], ['balloons', 2400], ['rock-window', 3000]]) {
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
  // and the lap holds each of them: a stream, 3 spires (1.0 s apart: 4 do not fit before the
  // pinch with the gaps the plan asks for), a bridge, a race, about 10 rings
  const P = flightSchedule(0);
  const n = (k) => P.filter((p) => p.kind === k).length;
  assert.equal(n('stream'), 1);
  assert.equal(n('spire'), 3);
  assert.equal(n('bridge'), 1);
  assert.equal(n('race'), 1);
  assert.ok(n('ring') >= 9 && n('ring') <= 12, `${n('ring')} rings`);
});

test('V2 spires stand in the way: the canyon centre hits them, a line that steers round them touches none', () => {
  // (they stagger 2 m either side of the centre, so you weave between them, FEEL follow-up)
  const centre = (g) => {
    const fl = g.fl;
    if (!fl || fl.phase !== 'wing') return {};
    const uc = flightCorridor(g.s - fl.b0 + g.speed * 0.35, fl.lap, {}).uc;
    return { steer: Math.max(-1, Math.min(1, (uc - g.u) * 0.35)), pitch: 0 };
  };
  const hitsOf = (r) => r.ev.filter((e) => e.type === 'flightHit' && e.kind === 'spire').length;
  assert.ok(hitsOf(flyFlight({ pilot: centre })) >= 1, 'the centre runs into one');
  for (const [name, pilot] of [['RING_LINE', PILOTS.RING_LINE()], ['ACE', PILOTS.ACE()], ['KISS', PILOTS.KISS()]]) {
    const n = hitsOf(flyFlight({ pilot }));
    assert.equal(n, 0, `${name}: ${n} spire hits`);
  }
});

test('V2b rivals weave round the spires too: none flies through one, on any lap', () => {
  for (const lap of [0, 1, 2]) {
    const SP = flightSchedule(lap).filter((p) => p.kind === 'spire');
    const bad = [];
    let n = 0;
    const last = new Map();
    flyFlight({
      lap, after: 400, maxT: 120,
      setup: (g) => { for (const r of g.rivals) r.s = g.s - 60 - r.id * 3; },
      pilot: (g) => {
        for (const r of g.rivals) {
          const rift = g.terrain.flightAt(r.s);
          if (!rift || !r.fl) continue;
          const x = r.s - rift.biomeS0, x0 = last.get(r.id);
          last.set(r.id, x);
          if (x0 === undefined) continue;
          for (const q of SP) if (x0 < q.x && x >= q.x) { n++; if (Math.abs(r.u - q.u) < q.r + 1.2) bad.push(`${r.id} at ${q.x.toFixed(0)}: ${(r.u - q.u).toFixed(1)}`); }
        }
        return {};
      },
    });
    assert.ok(n >= 6, `lap ${lap}: ${n} rival passes`);
    assert.deepEqual(bad, [], `lap ${lap}`);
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
  for (const lap of [0, 1, 2]) for (const q of flightSchedule(lap).filter((p) => p.kind === 'stream')) assert.ok(q.len >= 120 && q.len <= 220, `lap ${lap} stream ${q.len.toFixed(0)} m (the plan: 120 to 200)`);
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

// ---- the lap 2 beat sheet (VARIETY.md section 3): POP, SKIM, WALL ARCH, STREAM, BRIDGE x2, KISS
// with RACE, THREAD the rock window, LAND ----

const P1 = flightSchedule(1);
const centrePilot = (lead) => (g) => {
  const fl = g.fl;
  if (!fl || fl.phase !== 'wing') return {};
  const uc = flightCorridor(g.s - fl.b0 + g.speed * lead, fl.lap, {}).uc;
  return { steer: Math.max(-1, Math.min(1, (uc - g.u) * 0.35)), pitch: 0 };
};

test('V1 beat rules, lap 2: its own order, a verb lap 1 does not have, no verb twice in a row, no beat over 5 s', () => {
  const B = P1.beats, A = flightSchedule(0).beats;
  assert.deepEqual(B.map((b) => b.verb), ['POP', 'SKIM', 'WALL ARCH', 'STREAM', 'BRIDGE', 'KISS', 'THREAD', 'LAND']);
  for (let i = 1; i < B.length; i++) assert.notEqual(B[i].verb, B[i - 1].verb);
  for (const b of B) assert.ok(b.t1 - b.t0 <= 5, `${b.verb}: ${(b.t1 - b.t0).toFixed(2)} s`);
  assert.ok(new Set(B.map((b) => b.verb)).size >= 6);
  assert.ok(B.some((b) => !A.some((a) => a.verb === b.verb)), 'a verb lap 1 does not have');
  assert.notDeepEqual(B.map((b) => b.verb), A.map((b) => b.verb));
  const n = (k) => P1.filter((p) => p.kind === k).length;
  assert.equal(n('balloon'), 3);
  assert.equal(P1.filter((p) => p.kind === 'arch' && p.side).length, 2);
  assert.deepEqual(P1.filter((p) => p.side).map((p) => p.side), [-1, 1], 'wall arches left then right');
  assert.equal(n('bridge'), 2);
  const [b1, b2] = P1.filter((p) => p.kind === 'bridge');
  assert.ok(b2.under < b1.under, 'the second bridge is lower');
  assert.ok(P1.find((p) => p.kind === 'stream').bend, 'the stream bends');
  assert.ok(P1.find((p) => p.kind === 'bull').hole, 'the thread is the rock window');
});

test('V2 lap 2: the canyon centre (and a line cutting the bends) touches no balloon or window rock; the spires are in its way, a line steering round them touches none', () => {
  for (const [name, pilot] of [['CENTRE', centrePilot(0.35)], ['CUTTER', centrePilot(0.9)], ['RING_LINE', PILOTS.RING_LINE()], ['ACE', PILOTS.ACE()]]) {
    const r = flyFlight({ pilot, lap: 1 });
    const spires = r.ev.filter((e) => e.type === 'flightHit' && e.kind === 'spire').length;
    if (name === 'CENTRE') assert.ok(spires >= 1, 'the centre runs into a spire');
    else if (name !== 'CUTTER') assert.equal(spires, 0, `${name}: ${spires} spire hits`);
    const hits = r.ev.filter((e) => e.type === 'flightHit' && e.kind === 'window');
    assert.equal(hits.length, 0, `${name}: ${hits.map((e) => e.kind)}`);
    if (name === 'CENTRE') {
      const got = r.ev.filter((e) => e.type === 'ringPass' && e.kind === 'balloon');
      assert.equal(got.length, 0, `the centre pops nothing (${got.map((e) => e.kind)})`);
    }
  }
});

test('V5 lap 2 pays skill: balloons popped, both wall arches, kisses in a row, the window threaded', () => {
  const r = flyFlight({ pilot: PILOTS.KISS(), lap: 1 });
  const got = (k) => r.ev.filter((e) => e.type === 'ringPass' && e.kind === k);
  assert.equal(got('balloon').length, 3, 'three balloons popped');
  const walls = P1.filter((p) => p.side).map((p) => p.i);
  assert.ok(walls.every((i) => r.ev.some((e) => e.type === 'ringPass' && e.i === i)), 'both wall arches');
  assert.ok(got('spire').length >= 2 && got('spire').some((e) => e.run >= 2), `${got('spire').length} kisses`);
  assert.equal(got('bull').length, 1, 'threaded');
  assert.ok(!r.ev.some((e) => e.type === 'flightHit'), `no hits (${r.ev.filter((e) => e.type === 'flightHit').map((e) => e.kind)})`);
  // the wall skim pays: whole seconds of skim along the left wall, before the first wall arch
  const skims = r.ev.filter((e) => e.type === 'closeCall' && e.what === 'WALL SKIM' && e.s - r.rift.biomeS0 < P1.find((p) => p.side).x + 5);
  assert.ok(skims.length >= 2, `${skims.length} seconds of wall skim`);
});

test('V7 lap 2: full left, then full right, clears each wall arch; full dive clears the low bridge by 1.5 m', () => {
  const walls = P1.filter((p) => p.side);
  const base = PILOTS.RING_LINE();
  const pilot = (g, f) => {
    const i = base(g, f);
    const fl = g.fl;
    if (!fl || fl.phase !== 'wing') return i;
    const x = g.s - fl.b0;
    const p = walls.find((q) => q.x - x < g.speed * 1.2 && q.x - x > -2);
    if (p) i.steer = p.side;
    return i;
  };
  const r = flyFlight({ pilot, lap: 1 });
  for (const p of walls) assert.ok(r.ev.some((e) => e.type === 'ringPass' && e.i === p.i), `wall arch ${p.side < 0 ? 'left' : 'right'} on full ${p.side < 0 ? 'left' : 'right'}`);
  assert.ok(!r.ev.some((e) => e.type === 'flightHit' && e.kind === 'arch'), 'no arch hit');
  // the lowest bridge: its pennants over the full-dive line (the low line), with 1.5 m to spare
  const low = Math.min(...P1.filter((p) => p.kind === 'bridge').map((p) => p.under));
  assert.ok(low - FLIGHT_BRIDGE.hang - 2.5 >= 1.5, `${(low - FLIGHT_BRIDGE.hang - 2.5).toFixed(2)} m over a full dive`);
});

test('THREAD, lap 2: no input goes through the rock window clean, the rock round it is a hit, every rival fits', () => {
  const W = P1.find((p) => p.kind === 'bull');
  const none = flyFlight({ pilot: PILOTS.HANDS_OFF(), lap: 1 });
  assert.ok(!none.ev.some((e) => e.type === 'flightHit' && e.kind === 'window'), 'hands off: through clean');
  // aimed at the rock beside the hole: a hit, and still flying after it
  const wide = flyFlight({
    lap: 1,
    pilot: (g) => {
      const fl = g.fl;
      if (!fl || fl.phase !== 'wing') return {};
      const x = g.s - fl.b0;
      const tu = x > W.x - 200 ? W.u + 12 : flightCorridor(x + g.speed * 0.35, fl.lap, {}).uc;
      return { steer: Math.max(-1, Math.min(1, (tu - g.u) * 0.35)), pitch: 0 };
    },
  });
  assert.ok(wide.ev.some((e) => e.type === 'flightHit' && e.kind === 'window'), 'into the rock: a hit');
  assert.ok(wide.ev.some((e) => e.type === 'flightTouchdown'), 'and on to touchdown');
  // every rival crossing the window is inside its hole
  const seen = [];
  flyFlight({
    lap: 1, after: 400, maxT: 120, flags: { boss: true, bots: 2, handling: 1, air: 1, balance: 1 },
    setup: (g) => { for (const r of g.rivals) r.s = g.s - 60 - r.id * 3; },
    pilot: (g) => {
      for (const r of g.rivals) {
        if (!r.fl || r.fl.lastS === undefined) continue;
        const rift = g.terrain.flightAt(r.s);
        if (!rift) continue;
        const x = r.s - rift.biomeS0;
        if (Math.abs(x - W.x) < 1.5 && !seen.some((q) => q.id === r.id)) seen.push({ id: r.id, du: r.u - W.u, off: r.fl.off - W.off });
      }
      return {};
    },
  });
  assert.ok(seen.length >= 3, `${seen.length} rivals crossed the window`);
  for (const q of seen) assert.ok((q.du / (FLIGHT_WINDOW.hw - 1.2)) ** 2 + (q.off / (FLIGHT_WINDOW.hh - 0.5)) ** 2 <= 1, `rival ${q.id} at ${q.du.toFixed(1)}, ${q.off.toFixed(1)}`);
});

// ---- the lap 3 beat sheet: RINGS off centre, SWOOP x3 for FEVER, KISS x3 close together,
// OVERHANG, STREAM through the S-bends, BRIDGE then 5 rings with RACE, THREAD the cave, LAND ----

const P2 = flightSchedule(2);

test('V1 beat rules, lap 3: its own order, a verb lap 2 does not have, no beat over 5 s', () => {
  const B = P2.beats;
  assert.deepEqual(B.map((b) => b.verb), ['RINGS', 'SWOOP', 'KISS', 'OVERHANG', 'STREAM', 'BRIDGE', 'THREAD', 'LAND']);
  for (let i = 1; i < B.length; i++) assert.notEqual(B[i].verb, B[i - 1].verb);
  for (const b of B) assert.ok(b.t1 - b.t0 <= 5, `${b.verb}: ${(b.t1 - b.t0).toFixed(2)} s`);
  assert.ok(B.some((b) => !P1.beats.some((a) => a.verb === b.verb)), 'a verb lap 2 does not have');
  const n = (k) => P2.filter((p) => p.kind === k).length;
  assert.equal(P2.filter((p) => p.bottom).length, 3, 'three swoops graded for fever');
  assert.equal(n('spire'), 3);
  assert.equal(n('overhang'), 1);
  assert.equal(n('stream'), 1);
  assert.equal(P2.filter((p) => p.beat === 'race' && p.kind === 'ring').length, 5, 'five rings after the bridge');
  assert.ok(P2.find((p) => p.kind === 'bull').cave && flightCave(2), 'the thread is the cave');
  assert.equal(P2.filter((p) => p.kind === 'land').length, 0, 'no landing lanes (FEEL 6.2: three zones)');
  assert.ok(P2.filter((p) => p.beat === 'dive').filter((p) => Math.abs(p.u) > 2).length >= 2, 'dive rings off centre');
});

test('V2 lap 3: the centre (and a line cutting the bends) touches no overhang or cave rock; the spires are in its way, a line steering round them touches none', () => {
  for (const [name, pilot] of [['CENTRE', centrePilot(0.35)], ['CUTTER', centrePilot(0.9)], ['RING_LINE', PILOTS.RING_LINE()], ['ACE', PILOTS.ACE()]]) {
    const r = flyFlight({ pilot, lap: 2 });
    const hits = r.ev.filter((e) => e.type === 'flightHit' && ['overhang', 'cave'].includes(e.kind));
    assert.equal(hits.length, 0, `${name}: ${hits.map((e) => e.kind)}`);
    const spires = r.ev.filter((e) => e.type === 'flightHit' && e.kind === 'spire').length;
    if (name === 'CENTRE') assert.ok(spires >= 1, 'the centre runs into a spire');
    else if (name !== 'CUTTER') assert.equal(spires, 0, `${name}: ${spires} spire hits`);
  }
});

test('V11 fever: three perfect swoops start it, a missed one ends the count, momentum never passes its cap', () => {
  let maxMom = 0;
  const kiss = PILOTS.KISS();
  const r = flyFlight({ lap: 2, pilot: (g, f) => { if (g.fl) maxMom = Math.max(maxMom, g.fl.mom || 0); return kiss(g, f); } });
  const perfect = r.ev.filter((e) => e.type === 'perfectSwoop');
  assert.deepEqual(perfect.map((e) => e.run), [1, 2, 3], 'three in a row');
  assert.equal(r.ev.filter((e) => e.type === 'feverStart').length, 1, 'FEVER');
  assert.ok(maxMom <= FLIGHT_MOM.max + 1e-9, `momentum ${maxMom.toFixed(3)} within its cap`);
  // high through the second swoop's bottom: the count starts again, no fever
  const second = P2.filter((p) => p.bottom)[1];
  const base = PILOTS.KISS();
  const miss = flyFlight({
    lap: 2,
    pilot: (g, f) => {
      const i = base(g, f);
      if (g.fl && g.fl.phase === 'wing' && Math.abs(g.s - g.fl.b0 - second.x) < g.speed * 0.6) i.pitch = 1;
      return i;
    },
  });
  assert.ok(!miss.ev.some((e) => e.type === 'feverStart'), 'a missed swoop: no fever');
  assert.ok(miss.ev.filter((e) => e.type === 'perfectSwoop').every((e) => e.run === 1), 'the run starts again');
});

test('V7 lap 3 overhang: diving under it pays each second, the line and the open half pass clean, climbing into its lip is a hit', () => {
  const oh = P2.find((p) => p.kind === 'overhang');
  const shelfHit = (e) => (e.type === 'flightHit' || e.type === 'flightScrape') && (e.kind === 'overhang' || e.shelf);
  // under: the ace line takes the trail under it
  const under = flyFlight({ pilot: PILOTS.ACE(), lap: 2 });
  assert.ok(under.ev.filter((e) => e.type === 'overhangPulse').length >= 2, 'momentum under the shelf');
  assert.ok(!under.ev.some(shelfHit));
  // open: hands off down the centre
  const open = flyFlight({ pilot: PILOTS.HANDS_OFF(), lap: 2 });
  assert.ok(!open.ev.some(shelfHit), 'the open half is clear');
  // on the line, on the shelf's side: its underside is over the line, so nothing (and no pay)
  const sidePilot = (pitch) => (g) => {
    const fl = g.fl;
    if (!fl || fl.phase !== 'wing') return {};
    const x = g.s - fl.b0;
    const near = x > oh.x - 150 && x < oh.x + oh.len;
    const tu = flightCorridor(x, fl.lap, {}).uc + (near ? oh.side * 8 : 0);
    return { steer: Math.max(-1, Math.min(1, (tu - g.u) * 0.35)), pitch: near && pitch ? pitch : Math.max(-1, Math.min(1, -fl.off * 0.5)) };
  };
  const line = flyFlight({ lap: 2, pilot: sidePilot(0) });
  assert.ok(!line.ev.some(shelfHit), 'the line under its side is clear');
  assert.ok(!line.ev.some((e) => e.type === 'overhangPulse'), 'and pays nothing (the pay is for the dive)');
  // climbing into it on its side: the lip is a hit
  const lip = flyFlight({ lap: 2, pilot: sidePilot(1) });
  assert.ok(lip.ev.some((e) => e.type === 'flightHit' && e.kind === 'overhang'), 'into its lip: a hit');
  assert.ok(lip.ev.some((e) => e.type === 'flightTouchdown'), 'and still flying');
  // its underside rides above the chase camera on the line (about 4 m over the rider)
  assert.ok(FLIGHT_OVERHANG.over - FLIGHT_OVERHANG.camClear >= 5);
});

test('V7b the chase camera never sits inside the overhang (dive, line, climb, open half)', () => {
  const oh = P2.find((p) => p.kind === 'overhang');
  for (const [mode, sideU, pitch] of [['dive', 8, -1], ['line', 8, 0], ['climb', 8, 1], ['open', -6, 0]]) {
    const bad = [];
    let n = 0;
    const cam = new THREE.PerspectiveCamera(64, 390 / 844, 0.3, 2200);
    const cc = new ChaseCamera(cam);
    const rider = new THREE.Vector3();
    const riderAt = (g) => { const wp = g.terrain.toDeckWorld(g.s, g.u, g.h); return rider.set(wp.x, wp.y, wp.z); };
    flyFlight({
      lap: 2,
      setup: (g) => cc.snap(g, riderAt(g)),
      pilot: (g) => {
        cc.update(g, riderAt(g), TICK, 'play');
        const fl = g.fl;
        if (!fl || fl.phase !== 'wing') return {};
        const x = g.s - fl.b0;
        const near = x > oh.x - 150 && x < oh.x + oh.len;
        // the camera, against the rock: inside the lip's run and over its underside on its side
        const cs = -cam.position.z, cu = cam.position.x - g.terrain.centerX(cs), cx = cs - fl.b0;
        if (cx > oh.x && cx < oh.x + oh.len) {
          n++;
          const rel = oh.side * (cu - flightCorridor(cx, 2, {}).uc);
          const camH = cam.position.y - g.terrain.deckY(cs, cu);
          const und = flightLine(cx, 2, { h: 0, slope: 0 }).h + FLIGHT_OVERHANG.over * flightSec(cx, 2);
          if (rel > FLIGHT_OVERHANG.edge + 0.4 && camH > und - 0.3 && camH < und + FLIGHT_OVERHANG.thick) bad.push(`${(cx - oh.x).toFixed(0)}: ${camH.toFixed(1)} vs ${und.toFixed(1)}`);
        }
        const tu = flightCorridor(x, fl.lap, {}).uc + (near ? oh.side * sideU : 0);
        return { steer: Math.max(-1, Math.min(1, (tu - g.u) * 0.35)), pitch: near ? pitch : Math.max(-1, Math.min(1, -fl.off * 0.5)) };
      },
    });
    assert.ok(n > 20, `${mode}: the camera passed it (${n})`);
    assert.deepEqual(bad, [], `${mode}: camera in the rock`);
  }
});

test('THREAD, lap 3: no input goes through the cave clean, climbing into its mouth is a hit, every rival fits', () => {
  const C = flightCave(2);
  const none = flyFlight({ pilot: PILOTS.HANDS_OFF(), lap: 2 });
  assert.ok(!none.ev.some((e) => e.type === 'flightHit' && e.kind === 'cave'), 'hands off: through clean');
  assert.ok(C.x1 - C.x0 >= 100, `${(C.x1 - C.x0).toFixed(0)} m of cave`);
  const high = flyFlight({
    lap: 2,
    pilot: (g) => {
      const fl = g.fl;
      if (!fl || fl.phase !== 'wing') return {};
      const x = g.s - fl.b0;
      return x > C.x0 - 150 && x < C.x0 + 5 ? { pitch: 1 } : {};
    },
  });
  assert.ok(high.ev.some((e) => e.type === 'flightHit' && e.kind === 'cave'), 'high into the mouth: a hit');
  assert.ok(high.ev.some((e) => e.type === 'flightTouchdown'), 'and on to touchdown');
  // rivals: inside its walls and under its roof all the way through
  const bad = [];
  let n = 0;
  flyFlight({
    lap: 2, after: 400, maxT: 120,
    setup: (g) => { for (const r of g.rivals) r.s = g.s - 60 - r.id * 3; },
    pilot: (g) => {
      for (const r of g.rivals) {
        if (!r.fl) continue;
        const rift = g.terrain.flightAt(r.s);
        if (!rift) continue;
        const x = r.s - rift.biomeS0;
        if (x < C.x0 || x > C.x1) continue;
        n++;
        const c = flightCorridor(x, 2, {});
        if (Math.abs(r.u - c.uc) > c.w - 1.2 + 1e-6 || r.fl.off > FLIGHT_CAVE.roof - 0.5) bad.push(`${r.id} at ${x.toFixed(0)}: ${(r.u - c.uc).toFixed(1)}, ${r.fl.off.toFixed(1)}`);
      }
      return {};
    },
  });
  assert.ok(n > 50, `${n} rival ticks in the cave`);
  assert.deepEqual(bad.slice(0, 5), []);
});

test('G1 ground: a held full dive skims the floor and clips the snow drifts (a scrape each); a low line reading them, and the line, never touch', () => {
  for (const lap of [0, 1, 2]) {
    const D = flightDrifts(lap);
    assert.ok(D.length >= 4, `lap ${lap}: ${D.length} drifts`);
    // clear of every gate, arch, bridge, spire, balloon and the overhang
    for (const p of flightSchedule(lap).filter((q) => !['shard', 'race', 'land', 'stream'].includes(q.kind))) {
      for (const d of D) assert.ok(p.len ? d.x + d.len < p.x - 20 || d.x > p.x + p.len + 20 : Math.abs(p.x - (d.x + d.len / 2)) >= 30, `lap ${lap}: drift at ${d.x.toFixed(0)} near the ${p.kind} at ${p.x.toFixed(0)}`);
    }
    // a full dive held along the floor, on each drift's side: clips them
    const ground = (r) => r.ev.filter((e) => e.type === 'flightScrape' && e.ground).length;
    const held = flyFlight({
      lap,
      pilot: (g) => {
        const fl = g.fl;
        if (!fl || fl.phase !== 'wing') return {};
        const x = g.s - fl.b0;
        const d = D.find((q) => q.x + q.len > x - 5) || D[D.length - 1];
        const tu = flightCorridor(x + g.speed * 0.35, fl.lap, {}).uc + d.side * 4;
        return { steer: Math.max(-1, Math.min(1, (tu - g.u) * 0.35)), pitch: x > D[0].x - 150 && x < D[D.length - 1].x + 20 ? -1 : 0 };
      },
    });
    assert.ok(ground(held) >= Math.min(3, D.length - 1), `lap ${lap}: ${ground(held)} ground scrapes holding a full dive`);
    for (const [name, pilot] of [['HANDS_OFF', PILOTS.HANDS_OFF()], ['ACE', PILOTS.ACE()]]) {
      const n = ground(flyFlight({ lap, pilot }));
      assert.equal(n, 0, `lap ${lap} ${name}: ${n} ground scrapes`);
    }
  }
});
