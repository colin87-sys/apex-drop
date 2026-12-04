// Step 12: the plan's "Final acceptance checks" that run without a person, apart from those already covered
// elsewhere (named in the README's acceptance table): 500 jumps with random flicks and holds; all three lines
// with their features; one scripted approach per feature in the feature list; the six named gaps; both tows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider, MODE, popZoneAt } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { RAIL_Q_BY_ID, railAt } from '../src/sim/railQuery.js';
import { KICKERS, RAMPS, MOUNDS, SPINES, QUARTERS, GARDEN_DECK, BOXES, STAIRS, RAILS, BONKS, HOOP, TOWS, GAPS } from '../src/park/layout.js';
import { G, LAP, gardenRider } from './garden.mjs';

// Park v2: today's park is the Scrap Garden, pz + G. Positions below are written in today's frame and moved
// with G; today's start pad S0 is the Garden deck (GD); today's lines end in a tow gate, as they did via the berm.
const START_PAD = GARDEN_DECK;
const g = (pts) => pts.map(([x, z]) => [x, z + G]);
const gs = (sp) => ({ ...sp, z: sp.z + G });
import { shapeInfo, snowAt } from '../src/park/terrain.js';
import { solidAt } from '../src/park/solids.js';
import { RIDE } from '../src/config.js';

const DT = 1 / 120;
const DIRS = ['right', 'down-right', 'down', 'down-left', 'left', 'up-left', 'up', 'up-right'];
function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// A rail that belongs to a feature uses that feature too: R2 is D2's roof-edge ledge, R5 the funbox's bar and
// R6 the rainbow rail that arcs over the spine.
const PART_OF = { R2: 'D2', R5: 'F1', R6: 'SP' };

/** Everything the rider used this step: features ridden on, taken off from, ground, bonked, threaded, towed. */
function usage(r, used, from) {
  for (; from.i < r.events.length; from.i++) {
    const e = r.events[from.i];
    if (e.type === 'takeoff' && e.from) used.add(e.from);
    if (e.type === 'grind') { used.add(e.rail); if (PART_OF[e.rail]) used.add(PART_OF[e.rail]); }
    if (e.type === 'roof' || e.type === 'hop') used.add(e.solid || e.rail);
    if (e.type === 'land' && e.surface && e.surface !== 'snow') used.add(e.surface);
    if (e.type === 'bonk') used.add(e.id);
    if (e.type === 'gap') used.add(e.id);
    if (e.type === 'gap' && e.id === 'THREADED') used.add(HOOP.id);
    if (e.type === 'tow' && e.phase === 'on') used.add(e.tow);
  }
  // the stairs: ridden down, or jumped from the dock top over them
  for (const st of STAIRS) if (r.mode !== MODE.GRIND && r.x > st.px0 && r.x < st.px1 && r.z > st.pz0 && r.z < st.pz1) used.add(st.id);
  if (r.mode === MODE.RIDE) {
    const sh = shapeInfo(r.x, r.z);
    if (sh.id && sh.h > 0.1) used.add(sh.id);
    const s = solidAt(r.x, r.z);
    if (s && r.y > snowAt(r.x, r.z) + 0.3) used.add(s.id);
    if (r.x > START_PAD.px0 && r.x < START_PAD.px1 && r.z > START_PAD.pz0 && r.z < START_PAD.pz1) used.add(START_PAD.id);
  }
}

test('500 jumps with random flicks and holds released at random times: every landing is ridden away', () => {
  const rnd = mulberry32(512);
  const r = gardenRider();
  const lines = [LAP.centre, LAP.left, LAP.right];
  let laps = 0, ap = createAutopilot({ line: lines[0], railPops: true });
  let jumps = 0, flicked = 0, held = 0, seen = 0, t = 0;
  let flickAt = -1, holdFrom = -1, holdTo = -1, lastTakeoff = -1;
  while (jumps < 500 && t < 3 * 3600) {
    if (r.stats.laps !== laps) { laps = r.stats.laps; ap = createAutopilot({ line: lines[laps % 3], railPops: laps % 2 === 0 }); }
    const inp = ap.input(r);
    const input = { steer: inp.steer, pop: inp.pop };
    if (r.mode === MODE.AIR) {
      if (r.stats.takeoffs !== lastTakeoff) {
        // a new air: pick when to flick, when to hold and when to let go, anywhere in (and past) the air
        lastTakeoff = r.stats.takeoffs;
        const air = r.landing ? r.landing.time : 1;
        flickAt = rnd() < 0.85 ? r.airTime + rnd() * air * 1.1 : -1;
        holdFrom = rnd() < 0.6 ? r.airTime + rnd() * air : -1;
        holdTo = holdFrom + rnd() * air * 1.5;
      }
      if (flickAt >= 0 && r.airTime >= flickAt) { input.flick = DIRS[Math.floor(rnd() * 8)]; flickAt = -1; flicked++; }
      if (holdFrom >= 0 && r.airTime >= holdFrom && r.airTime < holdTo) { input.hold = true; input.grab = ['indy', 'method', 'tail', 'mute', 'stalefish'][Math.floor(rnd() * 5)]; }
    }
    if (input.hold && holdFrom >= 0 && r.airTime - DT < holdFrom) held++;
    r.step(DT, input);
    t += DT;
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type !== 'land' || e.rail) continue;
      jumps++;
      assert.ok(r.mode === MODE.RIDE || r.mode === MODE.GRIND, `landing ${jumps} ridden away: ${r.mode}`);
    }
    assert.ok(r.mode === MODE.RIDE || r.mode === MODE.AIR || r.mode === MODE.GRIND);
  }
  assert.equal(jumps, 500);
  assert.equal(r.stats.respawns, 0, 'no stuck respawn');
  assert.equal(r.stats.invalid, 0);
  assert.ok(flicked > 350 && held > 200, `flicks ${flicked}, holds ${held}`);
  console.log(`  500 jumps in ${(t / 60).toFixed(1)} simulated minutes: ${flicked} flicks, ${held} holds, 0 respawns`);
});

// ---- the three lines, top to bottom, with the features the plan names for each ----
// The plan's lists, less three features one descent cannot take with the park as laid out (README, "Acceptance"):
// F1 lies under K5's air (lip pz 118, landing about pz 134, the funbox pz 120 to 132), Q1 beside the crane boom
// R4a-R4b (both pz 86 to 114) and Q2 beside the pipes P3-P4 (both pz 152 to 182). Each has its own approach in
// the reach test below.
const PLAN_LINES = {
  centre: ['K1', 'K3', 'K4', 'K6', 'SP'],
  left: ['R1', 'D2', 'R2', 'R3a', 'R3b', 'K5', 'F1', 'D5', 'R7'],
  right: ['P1', 'P2', 'K2', 'R4a', 'R4b', 'Q1', 'P3', 'P4', 'Q2'],
};
const NOT_ON_LINE = { left: ['F1'], right: ['Q1', 'Q2'] };
const LINE_FEATURES = Object.fromEntries(Object.entries(PLAN_LINES).map(([k, v]) => [k, v.filter((f) => !(NOT_ON_LINE[k] || []).includes(f))]));
for (const [line, want] of Object.entries(LINE_FEATURES)) {
  test(`the ${line} line works top to bottom: ${want.join(', ')}`, () => {
    const r = gardenRider();
    const ap = createAutopilot({ line: LAP[line], railPops: true });
    const used = new Set(), from = { i: 0 };
    let t = 0;
    while (t < 90 && r.stats.laps < 1) { r.step(DT, ap.input(r)); usage(r, used, from); t += DT; }
    assert.equal(r.stats.laps, 1, `${line}: reached a tow and the top`);
    assert.equal(r.stats.respawns, 0);
    const missing = want.filter((f) => !used.has(f));
    assert.deepEqual(missing, [], `${line}: not used ${missing}; used ${[...used].sort()}`);
  });
}

// ---- every feature in the feature list, each with one scripted approach ----
// An approach: a spawn, the path the autopilot steers along (park px, pz), a start speed, and optionally when to
// pop. The rider must use the feature (ride it, take off from it, grind it, land on it, bonk it, thread it or
// take it) within 20 simulated seconds.
const down = (px, pz0, pz1, o = {}) => ({ spawn: { x: px, z: pz0 + G, heading: 0 }, path: [[px, pz0 + G], [px, pz1 + G]], ...o });
function railApproach(id) {
  const q = RAIL_Q_BY_ID[id];
  const a = railAt(q, 0);
  const th = Math.hypot(a.tx, a.tz), ux = a.tx / th, uz = a.tz / th;
  const b = railAt(q, q.length);
  return { spawn: { x: a.x - ux * 7, z: a.z - uz * 7, heading: Math.atan2(ux, uz) }, path: [[a.x - ux * 7, a.z - uz * 7], [a.x, a.z], [b.x, b.z]], speed: 11 };
}
const popNear = (x, z, before = 2.6) => (r) => r.mode === MODE.RIDE && Math.hypot(r.x - x, r.z - G - z) < before;
const APPROACH = {
  GD: down(0, -8, 10),
  K0: down(28, 6, 30), K1: down(0, 10, 45, { speed: 14 }), K2: down(22, 46, 75), K3: down(0, 57, 80), K4: down(0, 78, 110, { speed: 15 }),
  K5: down(-24, 104, 130), K6: down(6, 118, 150, { speed: 16 }),
  W1: down(-28, 34.5, 60), W2: down(-26, 70, 90), W5: down(-30, 138, 165),
  // the funbox: ridden straight, the auto hop-on takes its bar (R5, which counts as the funbox); its up ramp
  // from the side; its down ramp only from on top (riding in, the bar or a hop always carries the rider past it)
  F1a: { spawn: gs({ x: -6, z: 113, heading: -0.5 }), path: g([[-6, 113], [-11.2, 123], [-11.2, 135]]) },
  F1b: down(-12.8, 127.5, 140),
  L1: down(0, 39, 60), L2: down(0, 104, 125), L3: down(-28, 57.6, 70), L4: down(6, 146, 168),
  SP: down(2.5, 165, 190),
  Q1: { spawn: gs({ x: 36, z: 96, heading: Math.PI / 2 - 0.35 }), path: g([[36, 96], [52, 102]]), speed: 13 },
  Q2: { spawn: gs({ x: 38, z: 160, heading: Math.PI / 2 - 0.35 }), path: g([[38, 160], [54, 166]]), speed: 13 },
  D1: down(0, 10, 45, { speed: 10.5 }), D2: down(-28, 34.5, 60), D3: down(0, 72, 115), F1: down(-13, 110, 135), D5: down(-30, 138, 165),
  // the stairs: the lane between the handrail R7 and the side ledge R8
  S1: down(-31.65, 156, 180),
  // the drums on D1: off K1 onto the roof, then a pop beside the drum
  B1: { spawn: gs({ x: -2.5, z: 12, heading: 0 }), path: g([[-2.5, 12], [-2.5, 26], [-3.2, 37], [-3.2, 50]]), speed: 13.5, pop: (r) => r.mode === MODE.RIDE && r.z - G > 35.7 && r.z - G < 38 },
  B2: { spawn: gs({ x: 2.5, z: 12, heading: 0 }), path: g([[2.5, 12], [2.5, 26], [3.2, 37], [3.2, 50]]), speed: 13.5, pop: (r) => r.mode === MODE.RIDE && r.z - G > 35.7 && r.z - G < 38 },
  B3: down(-21.5, 86, 105, { pop: popNear(-21.5, 98) }),
  B4: down(20.6, 112, 132, { pop: popNear(20.6, 124) }),
  // the barrel on the dock: up W5 (the ramp's camber pulls the rider about a metre right), a pop at the top
  B5: { spawn: gs({ x: -36, z: 140, heading: 0 }), path: g([[-36, 140], [-36, 150], [-35.3, 157], [-35.3, 165]]), pop: (r) => r.mode === MODE.RIDE && Math.abs(r.z - G - 155) < 1.2 },
  B6: down(5.4, 156, 178, { pop: popNear(5.4, 167.5) }),
  H1: down(6, 118, 150, { speed: 16 }),
  // park v2: the lap tows' gates are at today's pz 192 (1826)
  T1: { spawn: gs({ x: -48, z: 181, heading: -0.15 }), path: g([[-48, 181], [-50, 192]]), speed: 9 },
  T2: { spawn: gs({ x: 48, z: 181, heading: 0.15 }), path: g([[48, 181], [50, 192]]), speed: 9 },
};
// Park v2: this is today's feature list, the Scrap Garden's. The mountain's features are checked by the main
// line in tests/lines.test.mjs (step 4) and by their own approaches in step 6.
const garden = (list) => list.filter((f) => f.zone === 'garden');
for (const rl of garden(RAILS)) APPROACH[rl.id] = railApproach(rl.id);

// the Garden's tows (park v2 step 6 adds the Winch, YDT1, on the mountain: tests/lines.test.mjs rides it)
const GARDEN_TOWS = TOWS.filter((t) => !t.zone || t.zone === 'garden');
const FEATURES = [...garden(KICKERS), ...garden(RAMPS), ...garden(MOUNDS), ...garden(SPINES), ...garden(QUARTERS), START_PAD, ...garden(BOXES), ...garden(STAIRS), ...garden(RAILS), ...garden(BONKS), HOOP, ...GARDEN_TOWS];
const GARDEN_GAPS = garden(GAPS);

function tryApproach(id, a) {
  const r = createRider({ spawn: a.spawn });
  if (a.speed) r.speed = a.speed;
  const ap = createAutopilot({ line: a.path, lookAhead: 6 });
  const used = new Set(), from = { i: 0 };
  for (let t = 0; t < 20; t += DT) {
    const inp = ap.input(r);
    r.step(DT, { steer: r.mode === MODE.GRIND ? 0 : inp.steer, pop: a.pop ? a.pop(r) : false });
    usage(r, used, from);
    if (used.has(id)) return { ok: true, t, respawns: r.stats.respawns };
  }
  return { ok: false, used: [...used], at: [r.x.toFixed(1), r.z.toFixed(1)], mode: r.mode, respawns: r.stats.respawns };
}

test(`every feature in the feature list can be reached and used (${FEATURES.length} features)`, (tc) => {
  const failed = [];
  for (const f of FEATURES) {
    const a = APPROACH[f.id];
    assert.ok(a, `an approach for ${f.id}`);
    const res = tryApproach(f.id, a);
    if (!res.ok || res.respawns) failed.push(`${f.id}: ${JSON.stringify(res)}`);
  }
  tc.diagnostic(`${FEATURES.length - failed.length} of ${FEATURES.length} features used`);
  assert.deepEqual(failed, []);
});

// ---- the six named gaps ----
const lateGold = (r) => { const z = popZoneAt(r.x, r.z); return r.mode === MODE.RIDE && !!z && r.z > z.pz1 - 1; };
const GAP_RUNS = {
  // a tap in the last metre of the kicker's gold zone: the PERFECT POP carries the rider over the box
  CONTAINER_HOP: () => ({ ...down(0, -8, 50), pop: lateGold }),
  BUS_GAP: () => ({ ...down(0, 72, 115), pop: lateGold }),
  THREADED: () => ({ ...down(6, 118, 150), speed: 16 }),
  PIPE_TO_PIPE: () => ({ ...railApproach('P1'), pop: (r) => r.mode === MODE.GRIND && r.railZone }),
  CAR_TO_CAR: () => ({ ...railApproach('R3a'), pop: (r) => r.mode === MODE.GRIND && r.railZone }),
  BOOM_TO_BOOM: () => ({ ...railApproach('R4a'), pop: (r) => r.mode === MODE.GRIND && r.railZone }),
};
test('the six named gaps trigger', (tc) => {
  assert.deepEqual(Object.keys(GAP_RUNS).sort(), GARDEN_GAPS.map((g) => g.id).sort());
  for (const g of GARDEN_GAPS) {
    const res = tryApproach(g.id, GAP_RUNS[g.id]());
    assert.ok(res.ok, `${g.id}: ${JSON.stringify(res)}`);
    tc.diagnostic(`${g.id} after ${res.t.toFixed(2)} s`);
  }
});

// ---- both tows ----
for (const tow of GARDEN_TOWS) {
  test(`${tow.id} returns the rider to the start pad (the Garden deck) in about 9 s`, (tc) => {
    const a = APPROACH[tow.id];
    const r = createRider({ spawn: a.spawn });
    r.speed = a.speed;
    const ap = createAutopilot({ line: a.path, lookAhead: 6 });
    let on = -1, off = -1;
    for (let t = 0; t < 30 && off < 0; t += DT) {
      r.step(DT, { steer: r.mode === MODE.GRIND ? 0 : ap.input(r).steer });
      for (const e of r.events.splice(0)) {
        if (e.type === 'tow' && e.phase === 'on') on = r.time;
        if (e.type === 'tow' && e.phase !== 'on') off = r.time;
      }
    }
    assert.ok(on >= 0 && off > on, `${tow.id} taken and released`);
    const ride = off - on;
    // the release point sits at the start pad's side (px +-22, pz -8); measure to the pad's rectangle
    const dx = Math.max(START_PAD.px0 - r.x, 0, r.x - START_PAD.px1), dz = Math.max(START_PAD.pz0 - r.z, 0, r.z - START_PAD.pz1);
    tc.diagnostic(`${tow.id}: ${ride.toFixed(2)} s on the rope, released at (${r.x.toFixed(1)}, ${r.z.toFixed(1)}), ${Math.hypot(dx, dz).toFixed(1)} m from the pad, heading for it`);
    assert.ok(ride > 7.5 && ride < 10.5, `${ride.toFixed(2)} s`);
    assert.ok(Math.hypot(dx, dz) < 11, 'at the start pad');
    // and it rides onto the pad without input
    let reached = false;
    for (let t = 0; t < 4 && !reached; t += DT) { r.step(DT, {}); reached = r.x > START_PAD.px0 && r.x < START_PAD.px1 && r.z < START_PAD.pz1 + 6; }
    assert.ok(reached, `rides onto the pad (${r.x.toFixed(1)}, ${r.z.toFixed(1)})`);
    assert.ok(r.speed >= RIDE.SPEED_MIN - 1e-6);
  });
}
