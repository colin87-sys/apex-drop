// The landing (FEEL.md 6.3): three speed-graded zones over the runout, ROOKIE, PRO, LEGEND.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flyFlight, PILOTS } from './lib/flight-pilots.mjs';
import { FLIGHT_LANDING, FLIGHT_MOM, FLIGHT_LAND, FLIGHT_TIERS, landingTier, tierTouch, flightSchedule, flightFor } from '../src/sim/flight.js';
import { TICK } from '../src/sim/constants.js';

const RANK = { ROOKIE: 0, PRO: 1, LEGEND: 2 };
const EXPECT = { HANDS_OFF: 'ROOKIE', RING_LINE: 'PRO', ACE: 'LEGEND', KISS: 'LEGEND' };

/** Wrap a pilot so it flares `at` s before its zone's touchdown (null: never). */
function flaring(pilot, at) {
  return (g, f) => {
    const inp = pilot(g, f);
    const fl = g.fl;
    if (at != null && fl && fl.phase === 'wing' && fl.tier && fl.flared == null) {
      const t = (fl.landS - g.s) / Math.max(1, g.speed);
      if (t <= at) return { ...inp, deployPressed: true, tapPressed: true };
    }
    return inp;
  };
}
const landOf = (r) => r.ev.find((e) => e.type === 'flightLand');
const tierOf = (r) => r.ev.find((e) => e.type === 'flightTier');

test('L1 each pilot lands in its zone on every lap', () => {
  for (const lap of [0, 1, 2]) {
    for (const [name, want] of Object.entries(EXPECT)) {
      const r = flyFlight({ lap, pilot: PILOTS[name](5) });
      const t = tierOf(r);
      assert.ok(t, `lap ${lap + 1} ${name}: a zone is latched`);
      assert.equal(t.tier, want, `lap ${lap + 1} ${name}: zone`);
    }
  }
});

test('L2 the bridge and an arch alone never earn LEGEND', () => {
  // the meter those pays give on their own, on top of a full momentum bar
  const m = FLIGHT_MOM.bridge + FLIGHT_MOM.arch + FLIGHT_MOM.max;
  assert.ok(RANK[landingTier(m)] <= RANK.PRO, `bridge + arch + a full bar: ${landingTier(m)}`);
  // and in flight: the hands-off line (which flies the bridge on laps 1 and 3) is not LEGEND
  for (const lap of [0, 1, 2]) {
    const r = flyFlight({ lap, pilot: PILOTS.HANDS_OFF() });
    assert.ok(RANK[tierOf(r).tier] <= RANK.PRO, `lap ${lap + 1}`);
  }
});

test('L3 the flare: LEGEND without PERFECT pays as PRO; PERFECT on a PRO line stays PRO', () => {
  const mid = (FLIGHT_LAND.perfect[0] + FLIGHT_LAND.perfect[1]) / 2;
  const leg = landOf(flyFlight({ pilot: flaring(PILOTS.ACE(5), mid) }));
  assert.equal(leg.aimed, 'LEGEND');
  assert.equal(leg.grade, 'perfect');
  assert.equal(leg.tier, 'LEGEND');
  assert.equal(leg.points, FLIGHT_LANDING.pay.LEGEND);
  const late = landOf(flyFlight({ pilot: flaring(PILOTS.ACE(5), FLIGHT_LAND.promptT - 0.02) }));
  assert.equal(late.aimed, 'LEGEND');
  assert.notEqual(late.grade, 'perfect');
  assert.equal(late.tier, 'PRO');
  const none = landOf(flyFlight({ pilot: flaring(PILOTS.ACE(5), null) }));
  assert.equal(none.grade, 'hard');
  assert.equal(none.tier, 'PRO');
  const pro = landOf(flyFlight({ pilot: flaring(PILOTS.RING_LINE(), mid) }));
  assert.equal(pro.grade, 'perfect');
  assert.equal(pro.tier, 'PRO');
  assert.equal(pro.points, FLIGHT_LANDING.pay.PRO);
});

test('L4 the line down into each zone is smooth', () => {
  for (const lap of [0, 1, 2]) {
    for (const name of ['HANDS_OFF', 'RING_LINE', 'ACE']) {
      const r = flyFlight({ lap, pilot: PILOTS[name](5) });
      // from the bullseye's plane (where the zone is latched) down to touchdown
      const bullS = r.rift.biomeS0 + flightSchedule(lap).find((p) => p.kind === 'bull').x;
      const air = r.ticks.filter((k) => k.phase === 'wing' && k.s >= bullS);
      for (let i = 2; i < air.length; i++) {
        const a = air[i - 2], b = air[i - 1], c = air[i];
        if (c.f - a.f !== 2) continue;
        const v0 = (b.lineH - a.lineH) / TICK, v1 = (c.lineH - b.lineH) / TICK;
        assert.ok(Math.abs(v1 - v0) <= 1.5, `lap ${lap + 1} ${name} at ${c.s.toFixed(0)}: line vy steps ${(v1 - v0).toFixed(2)} m/s`);
        const y0 = (b.y - a.y) / TICK, y1 = (c.y - b.y) / TICK;
        assert.ok(Math.abs(y1 - y0) <= 1.5 + 40 * TICK, `lap ${lap + 1} ${name} at ${c.s.toFixed(0)}: rider vy steps ${(y1 - y0).toFixed(2)} m/s`);
      }
    }
  }
});

test('L5 from touchdown to the end of the span: on the ground, never ground mode, no pickups', () => {
  for (const lap of [0, 1, 2]) {
    for (const name of ['HANDS_OFF', 'RING_LINE', 'SLOPPY']) {
      const r = flyFlight({ lap, pilot: PILOTS[name](7) });
      const land = landOf(r);
      assert.ok(land, `lap ${lap + 1} ${name}: lands`);
      const after = r.ticks.filter((k) => k.f > land.f && k.s < r.rift.s1);
      for (const k of after) {
        assert.equal(k.mode, 'air', `lap ${lap + 1} ${name}: mode at ${k.s.toFixed(0)}`);
        assert.equal(k.phase, 'landed', `lap ${lap + 1} ${name}: relaunched at ${k.s.toFixed(0)}`);
        assert.equal(k.h, 0);
        assert.notEqual(k.vehicle, 'wing');
      }
      const picks = r.ev.filter((e) => e.f > land.f && e.s < r.rift.s1 && (e.type === 'ringPass' || e.type === 'shardCollect') && e.flight);
      assert.equal(picks.length, 0, `lap ${lap + 1} ${name}: pickups after touchdown`);
    }
  }
});

test('L6 the zones: no land pickups, ROOKIE has 1.2 s after the bullseye, centres 40 m apart', () => {
  for (const lap of [0, 1, 2]) {
    const pk = flightSchedule(lap);
    assert.equal(pk.filter((p) => p.kind === 'land').length, 0, `lap ${lap + 1}: land pickups`);
    const bull = pk.find((p) => p.kind === 'bull');
    assert.ok((tierTouch(lap, 'ROOKIE') - bull.x) / 125 >= 1.2, `lap ${lap + 1}: ROOKIE ${(tierTouch(lap, 'ROOKIE') - bull.x).toFixed(0)} m after the bullseye`);
    const xs = FLIGHT_TIERS.map((t) => tierTouch(lap, t));
    for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] >= FLIGHT_LANDING.zone, `lap ${lap + 1}: zones ${xs[i - 1]} and ${xs[i]}`);
    assert.ok(xs[2] <= flightFor(lap).sOut + FLIGHT_LANDING.touch.LEGEND + 1e-6);
  }
});

test('L7 the zones are painted across the lane, face up, in the boss colours, the rider\'s lit', async () => {
  const THREE = await import('three');
  const { MountainTerrain } = await import('../src/sim/terrain.js');
  const { FlightScenery, ZONES } = await import('../src/render/flightScenery.js');
  const { TIER_COLORS } = await import('../src/render/bossScenery.js');
  for (const lap of [0, 1, 2]) {
    const terrain = new MountainTerrain(1337, { flight: true });
    const fs = new FlightScenery(new THREE.Group(), { terrain, terrainTex: null, terrainBump: null });
    const r = terrain.flightAt(terrain.layout.biomeStart(lap, 2) + 10);
    fs.update({ s: r.s0 - 200 }, 0);
    const bands = [];
    fs.group.traverse((o) => { if (o.name === 'flightZone') bands.push(o); });
    assert.deepEqual(bands.map((b) => b.userData.tier), FLIGHT_TIERS, `lap ${lap + 1}: three zones in order`);
    for (const b of bands) {
      const [s0, s1] = b.userData.s;
      const c = (s0 + s1) / 2;
      assert.ok(Math.abs(c - (r.biomeS0 + tierTouch(lap, b.userData.tier))) < 1e-6, `lap ${lap + 1} ${b.userData.tier}: centred on its touchdown`);
      b.geometry.computeBoundingBox();
      const bb = b.geometry.boundingBox;
      assert.ok(bb.max.x - bb.min.x >= 2 * 28.8, `lap ${lap + 1}: full width`);
      // faces up (a backwards winding hides the paint from above)
      const n = b.geometry.attributes.normal;
      for (let i = 0; i < n.count; i += 17) assert.ok(n.getY(i) > 0.5, `lap ${lap + 1} ${b.userData.tier}: normal ${n.getY(i).toFixed(2)}`);
    }
    const flags = [];
    fs.group.traverse((o) => { if (o.name === 'flightZoneFlag') flags.push(o); });
    for (const t of FLIGHT_TIERS) {
      const f = flags.filter((o) => o.userData.tier === t);
      assert.ok(f.length >= 2 * ZONES.poleU.length * 4, `lap ${lap + 1} ${t}: flag lines`);
      assert.equal(f[0].material.color.getHex(), TIER_COLORS[t]);
    }
    fs.update({ s: r.s1 - 100, fl: { tier: 'PRO' } }, 0.016);
    const op = Object.fromEntries(bands.map((b) => [b.userData.tier, b.material.opacity]));
    assert.ok(op.PRO > op.ROOKIE && op.PRO > op.LEGEND, `lap ${lap + 1}: the rider's zone is lit`);
  }
});
