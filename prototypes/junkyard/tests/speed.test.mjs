// Park v2, step 2 (docs-plan/PLAN-v2.md section 6): the new speed rule. A rider with no input rides the main
// lane from the summit (no main-line features yet, only the Scrap Garden's) and meets the speed table; the
// governor, the surfaces and the Garden's legacy rule each do what the plan says.
//
// Since step 4 the main line has its features. This file keeps measuring what step 2 measured, the bare lane:
// JJ_BARE_LANE=1 leaves every zone but the Scrap Garden out of the layout (src/park/layout/index.js), so the
// modules are imported after setting it. The same run with the features is tests/lines.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.JJ_BARE_LANE = '1';
const { createRider, GOV_ZONES, MODE, popZoneAt } = await import('../src/sim/rider.js');
const { createAutopilot } = await import('../src/sim/autopilot.js');
const { RIDE } = await import('../src/config.js');
const { GARDEN, PARK, KICKERS } = await import('../src/park/layout.js');
const { slopeAlong, surfaceAt } = await import('../src/park/terrain.js');

const DT = 1 / 120;
const KMH = 1 / 3.6;

// The speed table of section 6, as corrected by docs-plan/V2-CORRECTIONS.md section 2i, as [place, pz, km/h low,
// km/h high]. Rows at a kicker's lip (the Windlip, the Sisters, the roof kicker, the Fork Table, the Kings, the
// Last Send) and the run-in after the Big Fin are set by those kickers' run-in governors, so they are checked
// with the features in step 4 (tests/lines.test.mjs). The foot of The Plunge keeps the plan's 121: the corrected
// 125 to 130 comes from an integration along the slope, while the rider's speed is its speed across the ground
// (V2-CHANGES, step 2 corrections).
const TABLE = [
  ['Summit pad', PARK.SPAWN.pz, 40, 40],
  ['Between the Sisters', 300, 85, 98],
  ['Between the Sisters', 340, 85, 98],
  // dense park (FABLE-REVIEW 3.2): the Crossroads powder ends at pz 480 (was 530) and no longer drains the bench, so
  // the bare lane leaves it at 64 km/h (was 37 to 40) and enters Blocktown at 56; on the lines the Crossroads
  // kickers' governors set the speed there (CRK0 50 km/h, tests/lines.test.mjs and tests/flow.test.mjs)
  ['Leaving The Crossroads', 530, 60, 66],
  ['Blocktown benches', 600, 50, 58],
  ['Blocktown benches', 650, 32, 50],
  ['Blocktown benches', 700, 32, 50],
  ['Proving Line rails', 950, 45, 53],
  // dense park: the powder after The Step-Up ends at pz 1575 (was 1620), so the Funnel row is ridden at 53 km/h
  ['After The Step-Up, in powder', 1560, 35, 47],
  // (feel pass S1: the Step-Up's clean landing keeps its speed, so the bare lane meets the Funnel 1 km/h faster: 62 km/h,
  // was 61, against a top of 56 plus the 1.5 m/s tolerance; the row's top moves by that 1 km/h)
  ['The Funnel', 1595, 48, 57],
  ['Scrap Garden', 1660, 46, 48],
  ['Scrap Garden', 1760, 46, 48],
  ['Foot of The Plunge', 1995, 121, 121],
  ['Finish arch', 2289, 60, 60],
];

function rideMain() {
  const r = createRider();
  const seen = [];
  let t = 0, k = 0;
  const marks = [...TABLE].sort((a, b) => a[1] - b[1]);
  seen.push({ row: marks[k++], speed: r.speedNow ?? r.speed, t: 0 }); // the summit, before the first step
  // (since step 4 the main line's tail ends in lift gate LG2 at pz 2325, which lifts the rider to the summit:
  // the ride ends there or at pz 2339, whichever comes first)
  let end = r.z;
  while (t < 200 && end < 2339) {
    r.step(DT, { steer: 0 });
    t += DT;
    const lift = r.events.find((e) => e.type === 'lift');
    if (lift) { end = 2325; break; }
    end = r.z;
    while (k < marks.length && r.z >= marks[k][1]) seen.push({ row: marks[k++], speed: r.speedNow, t });
  }
  return { r, t, seen, end };
}

test('no input from the summit: every speed checkpoint within 1.5 m/s, and the lift gate (or pz 2339) in 120 to 150 s', () => {
  assert.ok(KICKERS.every((k) => k.zone === 'garden'), 'the bare lane: only the Scrap Garden has features');
  const { r, t, seen, end } = rideMain();
  const report = seen.map(({ row: [name, pz, lo, hi], speed }) => `${name} (pz ${pz}): ${(speed / KMH).toFixed(0)} km/h, table ${lo === hi ? lo : `${lo} to ${hi}`}`);
  for (const { row: [name, pz, lo, hi], speed } of seen) {
    const off = Math.max(0, lo * KMH - speed, speed - hi * KMH);
    assert.ok(off <= 1.5, `${name} at pz ${pz}: ${speed.toFixed(2)} m/s, table ${lo} to ${hi} km/h\n${report.join('\n')}`);
  }
  assert.equal(seen.length, TABLE.length);
  assert.ok(end >= 2325, `stopped at pz ${end.toFixed(1)}`);
  assert.ok(t >= 120 && t <= 150, `${t.toFixed(1)} s`);
  assert.equal(r.stats.respawns, 0);
});

test('the speed rule: drag and friction settle the speed on a steady slope, and nothing pulls it down to the floor', () => {
  // the rule alone, integrated on an endless slope: the plan's settling speeds within 1 m/s
  const settle = (deg, surface = { F: 1, D: 1 }) => {
    let s = 20;
    for (let i = 0; i < 120 * 120; i++) {
      const a = RIDE.SLOPE_ACCEL * Math.sin((deg * Math.PI) / 180) - RIDE.FRICTION * surface.F - RIDE.DRAG * surface.D * s * s + RIDE.KUP * Math.max(0, RIDE.FLOOR - s);
      s = Math.min(RIDE.SPEED_MAX, Math.max(RIDE.SPEED_MIN, s + a * DT));
    }
    return s;
  };
  // (the plan's 26 on 24 degrees is 27.4 by its own constants: the same 1.5 m/s as the speed table)
  assert.ok(Math.abs(settle(12) - 18) < 1.5, `12 degrees: ${settle(12).toFixed(2)}`);
  assert.ok(Math.abs(settle(24) - 26) < 1.5, `24 degrees: ${settle(24).toFixed(2)}`);
  assert.ok(Math.abs(settle(30) - 31) < 1.5, `30 degrees: ${settle(30).toFixed(2)}`);
  // on the flat the floor holds (KUP pushes up only)
  assert.ok(settle(0) > RIDE.FLOOR - 1.5 && settle(0) < RIDE.FLOOR, `flat: ${settle(0).toFixed(2)}`);
  // powder: friction 1.5 m/s^2 and twice the drag (corrections N02); what it does to a rider is the Crossroads
  // row of the speed table (85 km/h at its top; since the dense park it ends at pz 480)
  assert.equal(RIDE.FRICTION * RIDE.SURFACES.powder.F, 1.5);
  assert.equal(RIDE.SURFACES.powder.D, 2);
  assert.equal(surfaceAt(0, 460), 'powder');
  assert.equal(surfaceAt(0, 1900), 'fast');
  assert.equal(surfaceAt(0, 1000), 'groomed');
});

test('the run-in governor eases the speed to a kicker\'s design speed inside its zone, and only there', () => {
  // a governor zone on the open Big Face (no kicker there yet): v 20 over pz 230 to 290
  const zone = { id: 'TEST', v: 20, px0: -10, px1: 10, pz0: 230, pz1: 290 };
  GOV_ZONES.push(zone);
  try {
    const run = (x) => {
      const r = createRider({ spawn: { x, z: 200, heading: 0 } });
      r.speed = 26;
      r.vy = -Math.tan(slopeAlong(r.x, r.z, 0, 0.25)) * r.speed;
      while (r.z < 288) r.step(DT, { steer: 0 });
      return r.speedNow;
    };
    const inside = run(0), outside = run(-30);
    assert.ok(Math.abs(inside - 20) < 1.2, `inside the zone ${inside.toFixed(2)}`);
    assert.ok(outside > 23, `outside ${outside.toFixed(2)}`);
  } finally {
    GOV_ZONES.splice(GOV_ZONES.indexOf(zone), 1);
  }
});

test('inside the Scrap Garden the speed follows today\'s rule exactly', () => {
  const r = createRider({ spawn: { x: 0, z: GARDEN.pz0 + 30, heading: 0 } });
  assert.equal(r.speed, RIDE.CRUISE);
  for (let i = 0; i < 240; i++) {
    const s0 = r.speed, slope = slopeAlong(r.x, r.z, r.heading);
    r.step(DT, { steer: 0 });
    if (r.mode !== MODE.RIDE) break;
    const want = Math.min(RIDE.SPEED_MAX, Math.max(RIDE.SPEED_MIN, s0 + ((RIDE.CRUISE + r.boost - s0) * RIDE.RELAX + RIDE.SLOPE_ACCEL * Math.sin(slope)) * DT));
    assert.ok(Math.abs(r.speed - want) < 1e-9, `step ${i}: ${r.speed} vs ${want}`);
  }
});

test('a carve costs speed (scrub), and the fall line turns a rider on a side slope', () => {
  const go = (steer) => {
    const r = createRider({ spawn: { x: 0, z: 160, heading: 0 } });
    r.speed = 24;
    r.vy = -Math.tan(slopeAlong(r.x, r.z, 0, 0.25)) * r.speed; // riding the face, not leaving it
    for (let i = 0; i < 60; i++) r.step(DT, { steer });
    return r.speed;
  };
  assert.ok(go(0) - go(1) > 0.2, `full steer scrubs speed: ${go(0).toFixed(2)} vs ${go(1).toFixed(2)}`);
  // the same light right turn (steer 0.15: the magnet and the line guide stay off) either side of the valley's
  // centre: the fall line pulls each rider toward the centre, so the left one turns right further
  const turn = (x) => {
    const r = createRider({ spawn: { x, z: 220, heading: 0 } });
    for (let i = 0; i < 240; i++) r.step(DT, { steer: 0.15 });
    return r.heading;
  };
  const left = turn(-30), right = turn(30);
  assert.ok(left - right > 0.02, `left ${left.toFixed(3)}, right ${right.toFixed(3)}`);
});

// The Scrap Garden's three box and hoop gaps, 20 runs each with a spread of line, speed and tap timing (the rail
// gaps run 20 of 20 in rails.test.mjs). The Garden keeps today's rule, so they behave as today.
const GAP_RUNS = {
  CONTAINER_HOP: { px: 0, pz0: -8, pz1: 50, speed: null, pop: true },
  BUS_GAP: { px: 0, pz0: 72, pz1: 115, speed: null, pop: true },
  THREADED: { px: 6, pz0: 118, pz1: 150, speed: 16, pop: false },
};
for (const [gap, a] of Object.entries(GAP_RUNS)) {
  test(`${gap} in the Scrap Garden: 20 of 20`, () => {
    let seed = gap.length * 7919;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
    const misses = [];
    for (let i = 0; i < 20; i++) {
      const px = a.px + (rnd() * 2 - 1) * 0.4;
      const r = createRider({ spawn: { x: px, z: a.pz0 + GARDEN.DZ, heading: (rnd() * 2 - 1) * 0.02 } });
      if (a.speed) r.speed = a.speed + (rnd() * 2 - 1) * 0.3;
      const ap = createAutopilot({ line: [[px, a.pz0 + GARDEN.DZ], [px, a.pz1 + GARDEN.DZ]], lookAhead: 6 });
      const late = 0.15 + rnd() * 0.8; // tap this far before the lip, inside the last metre of the gold zone
      let hit = false;
      for (let t = 0; t < 12 && !hit; t += DT) {
        const z = popZoneAt(r.x, r.z);
        const pop = a.pop && r.mode === MODE.RIDE && !!z && r.z > z.pz1 - late;
        r.step(DT, { steer: ap.input(r).steer, pop });
        hit = r.events.some((e) => e.type === 'gap' && e.id === gap);
      }
      if (!hit || r.stats.respawns) misses.push(`${i}: px ${px.toFixed(2)} at ${r.x.toFixed(1)}, ${(r.z - GARDEN.DZ).toFixed(1)}`);
    }
    assert.deepEqual(misses, []);
  });
}
