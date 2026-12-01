// Flight pickups and meters (plans/flight-paths PLAN 12): T5 reach, T6 density, T7 meters.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ApexGame } from '../src/sim/game.js';
import { TICK, VEHICLES } from '../src/sim/constants.js';
import { flightCorridor, flightSchedule, flyDesign, streamDu, FLIGHT_PAY } from '../src/sim/flight.js';
import { flyFlight, PILOTS, DEFAULT_FLAGS } from './lib/flight-pilots.mjs';

const RINGS = (P) => P.filter((p) => p.kind !== 'shard');

test('T5b canyon: the walls never ask more than 60% of the suit\'s sideways speed, and every pickup is 3 m inside them', () => {
  for (const lap of [0, 1, 2]) {
    const { F, samples } = flyDesign(lap);
    const c0 = {}, c1 = {};
    for (const z of samples) {
      if (z.s < F.lip || z.s > F.sOut) continue;
      flightCorridor(z.s, lap, c0);
      flightCorridor(z.s + 1, lap, c1);
      const demand = Math.abs(c1.uc - c0.uc) * z.vs; // m/s sideways to stay centred
      assert.ok(demand <= 0.6 * VEHICLES.wing.carveSpeed, `lap ${lap} at ${z.s.toFixed(0)}: ${demand.toFixed(1)} m/s sideways`);
      assert.ok(c0.w >= 8, `lap ${lap} at ${z.s.toFixed(0)}: half-width ${c0.w.toFixed(1)}`);
    }
    for (const p of flightSchedule(lap)) {
      if (p.kind === 'race') continue; // (a marker, not a thing in the canyon)
      flightCorridor(p.x, lap, c0);
      // (a wall arch stands in the wall: its opening reaches r back into the canyon)
      assert.ok(Math.abs(p.u - c0.uc) - (p.side ? p.r : 0) <= c0.w - 3, `lap ${lap} ${p.kind} at ${p.x.toFixed(0)}: ${Math.abs(p.u - c0.uc).toFixed(1)} m off centre in ${c0.w.toFixed(1)}`);
    }
  }
});

test('T5 reach: every consecutive pair is reachable at 1.15 x the authored pace', () => {
  for (const lap of [0, 1, 2]) {
    const P = flightSchedule(lap);
    const { samples } = flyDesign(lap);
    const tOf = (x) => (samples.find((z) => z.s >= x) || samples[samples.length - 1]).t;
    // (the landing lanes are a choice of three side by side, not a sequence: left out)
    // (nor the race marker; a spire is reached on its kiss line, 2.5 m off it, at any height; a
    // stream on its line where it starts)
    // a stream is a choice beside the shard trail: checked on its own below
    const Q = P.filter((p) => p.kind !== 'land' && p.kind !== 'race' && p.kind !== 'stream' && p.kind !== 'overhang'); // (the overhang is a stretch: its trail is checked)
    // the stream: reachable from the last thing before it (entered a third of the way in), and the
    // first thing after it reachable from its end
    for (const st of P.filter((p) => p.kind === 'stream')) {
      const relIn = streamDu(st, st.x + st.len * 0.3), relS = streamDu(st, st.x + st.len); // (it may bend: entered a third of the way in, left at its end)
      const before = [...Q].reverse().find((p) => p.x < st.x && p.kind !== 'shard');
      const after = Q.find((p) => p.x > st.x + st.len && p.kind !== 'shard');
      const relOf = (p) => p.u - flightCorridor(p.x, lap, {}).uc - (p.kind === 'spire' ? p.sd * (p.r + 1.2 + 2.5) : 0);
      const tIn = tOf(st.x + st.len * 0.3), tOut = tOf(st.x + st.len);
      const reachable = (du, dt) => du <= (dt <= 0.55 ? (4 * dt) / 0.55 : 4 + ((dt - 0.55) * 2) / 0.2) + 1e-6; // (the rule below)
      assert.ok(reachable(Math.abs(relIn - relOf(before)), (tIn - tOf(before.x)) / 1.15), `lap ${lap} stream entry from ${before.kind}`);
      assert.ok(reachable(after.kind === 'bridge' ? 0 : Math.abs(relOf(after) - relS), (tOf(after.x) - tOut) / 1.15), `lap ${lap} stream exit to ${after.kind}: ${Math.abs(relOf(after) - relS).toFixed(1)} m in ${((tOf(after.x) - tOut) / 1.15).toFixed(2)} s`);
    }
    for (let i = 1; i < Q.length; i++) {
      const a = Q[i - 1], b = Q[i];
      const dt = (tOf(b.x) - tOf(a.x)) / 1.15;
      // sideways is measured from the canyon's centre: following the canyon itself is checked below
      // (a wall arch is reached just inside its rim: r - 1 m off the wall)
      const rel = (p) => p.u - flightCorridor(p.x, lap, {}).uc - (p.side ? p.side * (p.r - 1) : 0) - (p.kind === 'spire' ? p.sd * (p.r + 1.2 + 2.5) : 0);
      // an arch stands on the surface: the height to reach is just under its top, not its foot
      // a bridge is flown under: the height to reach is under its pennants
      const reach = (p) => (p.kind === 'arch' && !p.side ? p.off + p.r - 1 : p.kind === 'bridge' ? p.off - 1.5 : p.off);
      // a wall arch's opening is upright in the wall: any height within it, 1.5 m inside the rim
      const span = (p) => (p.kind === 'spire' ? [-99, 99] : p.side ? [p.off - p.r + 1.5, p.off + p.r - 1.5] : [reach(p), reach(p)]);
      const [a0, a1] = span(a), [b0, b1] = span(b);
      // (a bridge spans the canyon: flown under anywhere across it)
      // (a wall arch's opening runs from 1.5 m inside its rim out to the suit touching the wall:
      // anywhere across that is in it)
      const relSpan = (p) => {
        if (!p.side) return [rel(p), rel(p)];
        const c = flightCorridor(p.x, lap, {});
        const lo = p.u - c.uc - p.side * (p.r - 1.5), hi = p.side * (c.w - 1.2);
        return [Math.min(lo, hi), Math.max(lo, hi)];
      };
      const [ra0, ra1] = relSpan(a), [rb0, rb1] = relSpan(b);
      const du = a.kind === 'bridge' || b.kind === 'bridge' ? 0 : Math.max(0, rb0 - ra1, ra0 - rb1), dh = Math.max(0, b0 - a1, a0 - b1);
      const tag = `lap ${lap} #${i} ${a.kind}->${b.kind} at ${b.x.toFixed(0)}`;
      assert.ok(!(du > 0.01 && dh > 0.01), `${tag}: two axes change`);
      const allowed = dt <= 0.55 ? (4 * dt) / 0.55 : 4 + ((dt - 0.55) * 2) / 0.2;
      assert.ok(du <= allowed + 1e-6, `${tag}: ${du.toFixed(1)} m sideways in ${dt.toFixed(2)} s (max ${allowed.toFixed(1)})`);
      assert.ok(dh <= 4.5 + 1e-6, `${tag}: ${dh.toFixed(1)} m height step`);
      assert.ok(du / Math.max(dt, 1e-3) <= 8 + 1e-6 || dt > 0.55, `${tag}: drift ${(du / dt).toFixed(1)} m/s`);
    }
  }
  // RING_LINE takes at least 90% of the rings on every vehicle
  for (const vehicle of ['board', 'ski', 'bike', 'wing']) {
    for (const seed of [1337, 229]) {
      const r = flyFlight({ seed, vehicle, pilot: PILOTS.RING_LINE() });
      const td = r.ev.find((e) => e.type === 'flightTouchdown');
      assert.ok(td.ringsGot / td.rings >= 0.9, `${vehicle} ${seed}: RING_LINE took ${td.ringsGot}/${td.rings}`);
    }
  }
});

test('T6 density: 10+ rings, 30+ shards, no gap over 1.6 s but one breath; the ridge fills the meter', () => {
  // (round 3, the beat sheet: lap 1 has 10 rings or so and its other verbs fill the gaps; a stream
  // counts from its start to its end, the race marker and the landing lanes are not things to fly)
  const P = [];
  for (const p of flightSchedule(0)) {
    if (p.kind === 'race' || p.kind === 'land') continue;
    P.push(p);
    if (p.kind === 'stream') for (let x = p.x + 40; x < p.x + p.len + 40; x += 40) P.push({ kind: 'inStream', x: Math.min(x, p.x + p.len) });
  }
  P.sort((a, b) => a.x - b.x);
  const rings = P.filter((p) => p.kind === 'ring').length;
  assert.ok(rings >= 10, `${rings} rings`);
  assert.ok(P.filter((p) => p.kind === 'shard').length >= 30, 'shards');
  for (const [name, pilot] of [['HANDS_OFF', PILOTS.HANDS_OFF()], ['ACE', PILOTS.ACE()]]) {
    // times the rider passes each pickup, from the first dive ring to the thread
    // (the layout is measured at speed: a gap flown while slowed by a hit says nothing about it)
    const times = new Array(P.length).fill(null);
    const slowed = new Array(P.length).fill(false);
    flyFlight({
      pilot: (g, f) => {
        if (g.fl) for (let i = 0; i < P.length; i++) {
          if (times[i] === null && g.s - g.fl.b0 >= P[i].x) {
            times[i] = g.time;
            slowed[i] = g.fl.hitT != null && g.fl.hitT < 4.5; // (back to pace 3.5 s after, plus the ease)
          }
        }
        return pilot(g, f);
      },
    });
    let breaths = 0;
    for (let i = 1; i < P.length; i++) {
      if (slowed[i]) continue;
      const gap = times[i] - times[i - 1];
      assert.ok(gap <= 1.6, `${name}: ${gap.toFixed(2)} s with nothing at ${P[i].x.toFixed(0)}`);
      if (gap > 1.05) {
        breaths++;
        assert.ok(gap >= 1.0 && gap <= 1.4, `${name}: breath of ${gap.toFixed(2)} s at ${P[i].x.toFixed(0)}`);
      }
    }
    // (the first slot arch now sits in the old breath between the chains: the quiet is the slot)
    assert.ok(breaths <= 1, `${name}: ${breaths} breaths`);
  }
  // ridge: four features and a boost gain of 0.15 before the kicker for a ground rider on the line
  const g = new ApexGame({ seed: 1337, flight: true, massDrop: true, packSize: 6, ...DEFAULT_FLAGS });
  const rift = g.terrain.flightAt(g.terrain.layout.biomeStart(0, 2) + 10);
  g.s = rift.biomeS0 + 1;
  g.boost = 0;
  for (const r of g.rivals) r.s = g.s - 300;
  const seen = new Map();
  for (let f = 0; f < 30 / TICK && g.s < rift.s0 - 30; f++) {
    g.shields = 3;
    g.step(TICK, {});
    g.consumeEvents();
    for (const x of [...g.course.features, ...g.course.pads, ...g.course.miniKickers]) if (x.s > rift.biomeS0 && x.s < rift.s0 - 30) seen.set(x.id, x);
  }
  const ridge = [...seen.values()];
  assert.ok(ridge.length >= 4, `${ridge.length} ridge features`);
  assert.ok(g.boost >= 0.15, `ridge boost ${g.boost.toFixed(2)}`);
});

test('T7 meters: boost bands by pilot, every ring pays boost and APEX, hands off takes 50-85% of rings', () => {
  const bands = {
    HANDS_OFF: [0, 0.55], // (round 3: doing nothing at an arch or the bridge is a hit, and a hit costs boost)
    RING_LINE: [0.6, 1],
    ACE: [0, 1], // from 0.3 entry this arrives full (checked below)
  };
  for (const balance of [1, 2]) {
    for (const entry of [0, 0.3, 0.73]) {
      for (const name of ['HANDS_OFF', 'RING_LINE', 'ACE', 'LOW_LINE', 'BOOST_HELD']) {
        const pre = [];
        const pilot = PILOTS[name]();
        const r = flyFlight({
          flags: { ...DEFAULT_FLAGS, balance },
          setup: (g) => { g.boost = entry; },
          pilot: (g, f) => { pre[f] = { boost: g.boost, apex: g.apex, active: g.apexActiveT > 0 }; return pilot(g, f); },
        });
        const tag = `${name} balance ${balance} entry ${entry}`;
        const st = r.ev.find((e) => e.type === 'flightStart');
        const td = r.ev.find((e) => e.type === 'flightTouchdown');
        const gained = td.boost - st.boost;
        if (entry === 0.3 && bands[name]) {
          const [lo, hi] = bands[name];
          assert.ok(gained >= lo - 1e-6 && (gained <= hi + 1e-6 || td.boost >= 0.999), `${tag}: gained ${gained.toFixed(2)} (band ${lo}-${hi})`);
          if (name === 'ACE') assert.ok(td.boost >= 0.999, `${tag}: arrives full (${td.boost.toFixed(2)})`);
        }
        if (name === 'HANDS_OFF') {
          const k = td.ringsGot / td.rings;
          assert.ok(k >= 0.5 && k <= 0.85, `${tag}: hands off took ${(k * 100).toFixed(0)}% of rings`);
          assert.ok(td.flow <= 0.6, `${tag}: hands-off flow ${td.flow.toFixed(2)}`);
        }
        if (name === 'RING_LINE') assert.ok(td.flow >= 0.75, `${tag}: rings-only flow ${td.flow.toFixed(2)}`);
        // (momentum makes the ace line faster through the bends: it may drop a ring or two)
        if (name === 'ACE') assert.ok(td.flow >= 0.95, `${tag}: ACE flow ${td.flow.toFixed(3)}`);
        for (const e of r.ev.filter((x) => x.type === 'ringPass' && x.flight)) {
          const p = pre[e.f];
          if (p.boost < 0.999 && !p.active) assert.ok(e.boost > p.boost, `${tag}: ring ${e.i} paid no boost`);
          if (!p.active && p.apex < 0.999) assert.ok(e.apex > p.apex, `${tag}: ring ${e.i} paid no APEX`);
        }
      }
    }
  }
  assert.ok(FLIGHT_PAY.ring.boost > 0 && FLIGHT_PAY.ring.apex > 0);
});

test('T7 print: boost gained, flight vs the old Rift (hands off, entry 0.3)', () => {
  const r = flyFlight({ setup: (g) => { g.boost = 0.3; } });
  const st = r.ev.find((e) => e.type === 'flightStart');
  const td = r.ev.find((e) => e.type === 'flightTouchdown');
  // today's Rift: flag-off boss course, hands off across the chasm biome
  const g = new ApexGame({ seed: 1337, massDrop: true, packSize: 6, ...DEFAULT_FLAGS });
  const b0 = g.terrain.layout.biomeStart(0, 2);
  const b1 = g.terrain.layout.biomeStart(0, 3);
  g.s = b0;
  g.boost = 0.3;
  for (const x of g.rivals) x.s = g.s - 300;
  for (let f = 0; f < 120 / TICK && g.s < b1; f++) {
    g.shields = 3;
    g.step(TICK, {});
    g.consumeEvents();
  }
  console.log(`# boost gained hands off: flight ${(td.boost - st.boost).toFixed(2)} vs today's Rift biome ${(g.boost - 0.3).toFixed(2)}`);
});

test('T19 landing: lanes pick the landing vehicle, the flare grades the landing, never a fail', () => {
  const lane = (u, flareAt) => {
    let tapped = false;
    return flyFlight({
      pilot: (g) => {
        const fl = g.fl;
        if (!fl || fl.phase !== 'wing') return {};
        const inp = { steer: Math.max(-1, Math.min(1, (u - g.u) * 0.35)) };
        if (g.s - fl.b0 < fl.F.sOut - 60) inp.steer = 0; // fly the canyon hands off, then pick a lane
        const t = (fl.touchS - g.s) / g.speed;
        if (flareAt != null && !tapped && t <= flareAt) { tapped = true; inp.deployPressed = true; }
        return inp;
      },
    });
  };
  const td = (r) => r.ev.find((e) => e.type === 'flightTouchdown');
  const ski = lane(-13, 0.3);
  assert.equal(td(ski).landVeh, 'ski');
  assert.equal(td(ski).landing, 'perfect');
  assert.equal(ski.g.vehicle, 'ski');
  const bike = lane(13, 0.9);
  assert.equal(td(bike).landVeh, 'bike');
  assert.equal(td(bike).landing, 'good');
  const none = lane(0, null);
  assert.equal(td(none).landing, 'hard');
  assert.ok(!none.ev.some((e) => e.type === 'wipeout' || e.type === 'crash'), 'a hard landing is never a crash');
  // on the same lane, a perfect landing carries more speed onto the ground than a hard one
  const boardPerfect = lane(0, 0.3);
  assert.equal(td(boardPerfect).landing, 'perfect');
  assert.ok(td(boardPerfect).landSpeed > td(none).landSpeed, `perfect ${td(boardPerfect).landSpeed.toFixed(1)} vs hard ${td(none).landSpeed.toFixed(1)}`);
});
