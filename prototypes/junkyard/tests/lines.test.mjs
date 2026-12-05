// Park v2, step 4 (docs-plan/PLAN-v2.md section 8, with V2-CORRECTIONS.md): the main line with its features.
// The `main` autopilot rides from the summit pad to the finish arch 20 times, each with a small, seeded wobble in
// its steering; every run takes and lands every jump on the line inside its landing zone, rides its rails, scores
// its named gaps and never respawns. One clean run also meets the speed table's lip rows (section 2i), the
// rhythm (FLOW-RULES 1, was N01) and the governor checks (C43, C46). The bare lane is tests/speed.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider, inLandingZone, GOV_ZONES } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { KICKERS, FINISH, GARDEN, mulberry32 } from '../src/park/layout.js';
import { slopeAlong } from '../src/park/terrain.js';

const DT = 1 / 120;
const KMH = 1 / 3.6;

// The time window. PLAN-v2 asks 120 to 150 s; with the plan's and the corrections' numbers the line measures
// about 153 s (V2-CHANGES, step 4, "The time check"). Widened to 160 s on the coordinator's instruction while
// the owner judges the length on a phone at test link A; the plan's 150 is not met.
const TIME = [120, 160];

// The main line's jumps, top to bottom (the Garden's own kickers are the Garden tests' business)
// (dense park, FABLE-REVIEW 3.2: the spine fills WRD0, CRK0, BTK0, PLK6, PLT1, LSK2, LSB0 and the rails WRR1, BTR0,
// FKR0, WAR1 are on the main line too)
// lane themes L2 (FABLE-LANE-THEMES-PLAN 4.1, X1): the main line takes the Sawblade PLK5 in the flow section (the pad
// PLP0 is provingRight's)
const JUMPS = ['WRD0', 'WRK1', 'WRC', 'BFS1', 'BFS2', 'BFS3', 'CRK0', 'BTK0', 'BTK2', 'WAK1', 'PLK5', 'PLF1', 'PLX1', 'PLX2', 'PLX3', 'PLK6', 'PLU1', 'PLT1', 'LSK0', 'LSK2', 'LSK1', 'LSB0'];
const RAILS_RIDDEN = ['WRR1', 'BTR0', 'BTR1', 'BTWR1', 'BTR4', 'BTWR2', 'FKR0', 'WAR1', 'PLR1', 'PLR2'];
const GAPS = ['CABIN_FEVER', 'HAUL_ROAD', 'ROOF_GAP', 'TRIPLE_CROWN', 'THE_LAST_SEND'];

/** One ride from the summit to the arch. `seed` adds a smooth steering wobble of up to 0.04 (0 for none). */
function ride(seed = 0, line = 'main', JUMPS_OF = JUMPS) {
  const r = createRider();
  const ap = createAutopilot({ line });
  const rnd = mulberry32(seed || 1);
  let wobble = 0, target = 0, t = 0, seen = 0, finish = null;
  const out = { landings: {}, rails: new Set(), gaps: [], hits: [], lips: {}, respawns: 0, walls: [], tows: new Set() };
  while (t < 240 && finish === null) {
    if (seed && Math.floor(t * 2) !== Math.floor((t - DT) * 2)) target = (rnd() * 2 - 1) * 0.04;
    wobble += (target - wobble) * 0.05;
    const inp = ap.input(r);
    const before = r.speed;
    r.step(DT, { ...inp, steer: Math.max(-1, Math.min(1, (inp.steer || 0) + (seed ? wobble : 0))) });
    t += DT;
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'takeoff' && JUMPS_OF.includes(e.from)) { out.lips[e.from] = before; out.hits.push([t, r.z]); }
      // any other air of 0.6 s or more is a hit too (a terrain hop off a roller or a bank's end)
      else if (e.type === 'takeoff' && e.kind !== 'hop-on' && e.kind !== 'rail-end' && e.air >= 0.6) out.hits.push([t, r.z]);
      if (e.type === 'land' && JUMPS_OF.includes(e.from) && !(e.from in out.landings)) out.landings[e.from] = e.z;
      if (e.type === 'grind') { out.rails.add(e.rail); out.hits.push([t, r.z]); }
      if (e.type === 'gap') out.gaps.push(e.id);
      if (e.type === 'respawn') out.respawns++;
      if (e.type === 'takeoff' && e.kind === 'quarter') out.walls.push([t, e.from, before]);
      // a contour wall ridden without leaving it (FABLE-REVIEW 2a): a carve or a lip slash is a wall hit too
      if (e.type === 'wall' && e.kind) { out.walls.push([t, e.id, before]); out.hits.push([t, r.z]); }
      if (e.type === 'tow' && e.phase === 'on') out.tows.add(e.tow);
      if (e.type === 'finish') finish = e.time;
    }
  }
  return { ...out, time: finish, z: r.z };
}

test('the main line, 20 runs with a small wobble: every jump landed in its zone, the rails, the gaps, no respawn, the time', () => {
  const times = [];
  for (let run = 0; run < 20; run++) {
    const o = ride(run + 1);
    const tag = `run ${run + 1}`;
    assert.ok(o.time !== null, `${tag}: no finish (stopped at pz ${o.z.toFixed(0)})`);
    assert.equal(o.respawns, 0, `${tag}: respawned`);
    for (const id of JUMPS) {
      assert.ok(id in o.landings, `${tag}: ${id} not jumped`);
      // (as the side lines: a kicker with no landing zone, the Sawblade PLK5 since lane themes L2, is only jumped)
      if (KICKERS.find((k) => k.id === id).land) assert.ok(inLandingZone(id, o.landings[id]), `${tag}: ${id} landed at pz ${o.landings[id].toFixed(1)}, zone ${KICKERS.find((k) => k.id === id).land}`);
    }
    for (const id of RAILS_RIDDEN) assert.ok(o.rails.has(id), `${tag}: ${id} not ridden (rode ${[...o.rails].join(' ')})`);
    for (const id of GAPS) assert.ok(o.gaps.includes(id), `${tag}: no ${id} (scored ${o.gaps.join(' ')})`);
    times.push(o.time);
  }
  const lo = Math.min(...times), hi = Math.max(...times);
  assert.ok(lo >= TIME[0] && hi <= TIME[1], `times ${lo.toFixed(1)} to ${hi.toFixed(1)} s`);
  assert.ok(hi - lo < 4, `spread ${lo.toFixed(1)} to ${hi.toFixed(1)} s`);
});

test('the speed table at the lips (section 2i): every governed lip within 1.5 m/s', () => {
  // [kicker, km/h]: Windlip 52, the Sisters 70, 74, 85, the roof kicker 63, the Fork Table 62, the Kings 70,
  // the Last Send 87 (C43: plus or minus 4 km/h, inside the 1.5 m/s)
  const ROWS = [['WRC', 52], ['BFS1', 70], ['BFS2', 74], ['BFS3', 85], ['BTK2', 63], ['WAK1', 62], ['PLX1', 70], ['PLX2', 70], ['PLX3', 70], ['LSK1', 87]];
  const o = ride(0);
  const report = ROWS.map(([id, v]) => `${id}: ${(o.lips[id] / KMH).toFixed(0)} km/h, table ${v}`).join('\n');
  for (const [id, v] of ROWS) assert.ok(Math.abs(o.lips[id] - v * KMH) <= 1.5, `${id}\n${report}`);
  assert.ok(Math.abs(o.lips.LSK1 / KMH - 87) <= 4, `LSK1 ${(o.lips.LSK1 / KMH).toFixed(1)} km/h`);
});

// The rest-hit-rest rhythm (N01: a median start-to-start gap of 3.8 to 5.5 s and a rest of 5 s in every 30 s) is
// replaced by the owner's flow rules (junkyard-proto/park-v2/FLOW-RULES.md 1: "dead space is the death of this
// game", 1.5 to 3 s between hits, 4 s at most, one rest a zone of 6 s at most), measured end to start on all eight
// lines by tests/flow.test.mjs. What stays here: the main line's start-to-start median is 1.5 to 3.8 s, and no gap
// is over 10 s outside the Scrap Garden (whose own kickers are not in JUMPS: tests/flow.test.mjs counts them).
test('the rhythm (FLOW-RULES 1, was N01): median start-to-start gap 1.5 to 3.8 s, no gap over 10 s', () => {
  const o = ride(0);
  // a hit is a jump, a rail or a wall ride, or any other air of 0.6 s or more; a hit that starts within 1 s of the
  // last one is the same hit (a hop onto a rail, a rail's end)
  const hits = [];
  for (const h of o.hits) if (!hits.length || h[0] - hits[hits.length - 1][0] > 1.0) hits.push(h);
  const gaps = hits.slice(1).map((h, i) => ({ dt: h[0] - hits[i][0], t: hits[i][0], z: hits[i][1], z1: h[1] }));
  const sorted = gaps.map((g) => g.dt).sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  assert.ok(median >= 1.5 && median <= 3.8, `median ${median.toFixed(2)} s over ${gaps.length} gaps`);
  const outside = (z) => z < GARDEN.pz0 || z >= GARDEN.pz1;
  for (const g of gaps) assert.ok(!(outside(g.z) && outside(g.z1)) || g.dt <= 10, `${g.dt.toFixed(1)} s without a hit from pz ${g.z.toFixed(0)}`);
});

test('the run-in governors (C46, C43): a King reaches its lip speed from any run-up speed, the Last Send never brakes early', () => {
  const lipFrom = (id, z0, speed) => {
    const k = KICKERS.find((q) => q.id === id);
    const r = createRider({ spawn: { x: k.c[0], z: z0, heading: 0 } });
    r.speed = speed;
    r.vy = -Math.tan(slopeAlong(r.x, r.z, 0, 0.25)) * r.speed;
    let minBefore = Infinity, lip = null, seen = 0;
    for (let i = 0; i < 120 * 30 && lip === null; i++) {
      const s0 = r.speed;
      r.step(DT, { steer: 0 });
      if (r.z < k.c[1] - 40) minBefore = Math.min(minBefore, r.speed - s0);
      for (; seen < r.events.length; seen++) if (r.events[seen].type === 'takeoff' && r.events[seen].from === id) lip = s0;
    }
    return { lip, minBefore };
  };
  // C46: the Kings (H 9, gain 3, one-sided): foot speeds 14 to 26 m/s give the lip speed within 1.5 m/s of 70 km/h
  for (const v of [14, 18, 22, 26]) {
    const { lip } = lipFrom('PLX2', 1262, v);
    assert.ok(lip !== null && Math.abs(lip - 70 * KMH) <= 1.5, `PLX2 from ${v} m/s: lip ${lip && (lip / KMH).toFixed(1)} km/h`);
  }
  // C43: 121 km/h at the ramp foot (2037) reaches the lip at 87 km/h plus or minus 4, with no braking before 2037
  const ls = lipFrom('LSK1', 2017, 121 * KMH);
  assert.ok(ls.lip !== null && Math.abs(ls.lip / KMH - 87) <= 4, `LSK1 lip ${ls.lip && (ls.lip / KMH).toFixed(1)} km/h`);
  assert.ok(ls.minBefore > -6 * DT, `braking before the foot: ${(ls.minBefore / DT).toFixed(1)} m/s^2`);
  assert.equal(FINISH.pz, 2289);
  assert.ok(GOV_ZONES.length > 0);
});

// ---- Park v2, step 6: the side lines and the lane switches (PLAN-v2 sections 5 and 8, step 6) ----
// Each line: its jumps (landed in their zones where a zone is given), its rails and wall rides, its named gaps
// and tows, 20 of 20 with the same small wobble, never respawned, inside its time window. Windows: section 1's
// times with its "expect plus or minus 15 s": the Yard and the Courts 150, so 135 to 165. The lane switches
// inside Blocktown and the Proving Line ride the main line's length and take its window. The Fork-left line is
// the main line to The Fork and the Yard's line from the pipe: section 1 gives 142 s, measured from the plan's
// 135 s main line; with the main line at 153.6 s it measures about 164 s and takes the Yard's window
// (V2-CHANGES, step 6).
// Dense park (FABLE-REVIEW 3.2): the spine fills add 5 to 10 s to the side lines (more hits, and the governed
// kickers on the benches hold 50 km/h where the powder bench used to be crossed at 64): measured yard 167 to 170,
// courts 173, forkLeft 168. Windows: yard and forkLeft 135 to 175, courts 135 to 180.
// The lane switches inside Blocktown and the Proving Line ride 1 to 5 s longer than the main line since the spine
// fills (blockLeft 161 to 162 s): 120 to 165.
const BRANCH = [120, 165];
const SIDE = {
  yard: { time: [135, 175], jumps: ['YDK1', 'YDK1b', 'YDK2', 'YDK4', 'YDK5', 'YDK3', 'TPK1', 'TPH1', 'TPB1', 'TRK1', 'LUK1', 'LUT1', 'LSA3', 'LSK1'], rails: ['YDR3', 'YDR5', 'TRR1'], gaps: ['YARD_GATE', 'SUMP_JUMP', 'FENCE_HOPPER', 'THE_LAST_SEND'], tows: ['YDT1'], pipe: 5 },
  // stage N3 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 4.3 X2): Buzzer Beater lands on the kinked kerb CTR11 (a TRANSFER),
  // not on the snow past pz 688, so BUZZER_BEATER is no longer on the list (CTR11 still is)
  // the courts street lane (FABLE-LANE-THEMES-PLAN 4.4): the stair rail CTR5 for the Baseline drop CTK5, the Backstop
  // kink CTR10 for the hip CTK8, the rim rail FKC7 for the Rim kicker FKC1, the plaza funbox PLA8 for its step
  courts: { time: [135, 180], jumps: ['CTK1', 'CTK2', 'CTK3', 'CTK0', 'CTK4d', 'CTK6', 'WAK2', 'PLK2', 'PLK3', 'PLK4', 'PLT2', 'LSA4', 'LSK1'], rails: ['CTR9', 'CTR2', 'CTR3', 'CTR5', 'CTR7', 'CTR11', 'CTR10', 'CTR8', 'FKC5', 'FKC7', 'WAR2', 'PLA8b', 'PLRA', 'PLRB', 'PLRC', 'PLRD'], gaps: ['PUMP_HOUSE', 'THE_LAST_SEND'], walls: ['CTQ1'] },
  // forkLeft and yard drop in off the roll-in wall TRB0 (FABLE-REVIEW 2a) and ride the contour pipe's walls: five
  // pipe walls on the Yard's line and four on forkLeft's (it leaves from the left wall straight for TRR1)
  forkLeft: { time: [135, 175], jumps: ['BFS1', 'BFS2', 'BFS3', 'BTK2', 'WAK1', 'TRK1', 'LSK1'], rails: ['BTR1', 'BTWR1', 'BTWR2', 'TRR1'], gaps: ['CABIN_FEVER', 'HAUL_ROAD', 'ROOF_GAP', 'FENCE_HOPPER', 'THE_LAST_SEND'], pipe: 4 },
  blockLeft: { time: BRANCH, jumps: ['BFS3', 'BTK3', 'WAK1', 'PLX1', 'LSK1'], rails: ['BTR6', 'BTWR2', 'PLR1'], gaps: ['HAUL_ROAD', 'TRIPLE_CROWN', 'THE_LAST_SEND'] },
  // lane themes L2 (X2): Scaffold Alley, the STREET way: CRA2, BTA24, BTA5, BTR7, the Block Hop BTK4, BTA18, the Big Lean
  blockRight: { time: BRANCH, jumps: ['BFS3', 'BTK4', 'WAK1', 'PLX1', 'LSK1'], rails: ['BTA24', 'BTA5', 'BTR7', 'BTWR2', 'PLR1'], gaps: ['HAUL_ROAD', 'BLOCK_HOP', 'TRIPLE_CROWN', 'THE_LAST_SEND'] },
  provingLeft: { time: BRANCH, jumps: ['BTK2', 'WAK1', 'PLK1', 'PLF1', 'PLX1', 'PLX2', 'PLX3', 'LSK1'], rails: ['BTR1', 'PLR1'], gaps: ['ROOF_GAP', 'TRIPLE_CROWN', 'THE_LAST_SEND'] },
  // lane themes L2 (X1): the pad to the cannon rail, the STREET way (the main line's route before L2)
  provingRight: { time: BRANCH, jumps: ['BTK2', 'WAK1', 'PLF1', 'PLX1', 'PLX2', 'PLX3', 'LSK1'], rails: ['BTR1', 'PLR1', 'PLR2', 'PLP0'], gaps: ['ROOF_GAP', 'TRIPLE_CROWN', 'THE_LAST_SEND'] },
};

for (const [line, want] of Object.entries(SIDE)) {
  test(`the ${line} line, 20 runs with a small wobble: its jumps, rails, gaps, no respawn, ${want.time[0]} to ${want.time[1]} s`, () => {
    const times = [];
    for (let run = 0; run < 20; run++) {
      const o = ride(run + 1, line, want.jumps);
      const tag = `${line} run ${run + 1}`;
      assert.ok(o.time !== null, `${tag}: no finish (stopped at pz ${o.z.toFixed(0)})`);
      assert.equal(o.respawns, 0, `${tag}: respawned`);
      for (const id of want.jumps) {
        assert.ok(id in o.landings, `${tag}: ${id} not jumped`);
        const k = KICKERS.find((q) => q.id === id);
        if (k.land) assert.ok(inLandingZone(id, o.landings[id]), `${tag}: ${id} landed at pz ${o.landings[id].toFixed(1)}, zone ${k.land}`);
      }
      for (const id of want.rails) assert.ok(o.rails.has(id), `${tag}: ${id} not ridden (rode ${[...o.rails].join(' ')})`);
      for (const id of want.gaps) assert.ok(o.gaps.includes(id), `${tag}: no ${id} (scored ${o.gaps.join(' ')})`);
      for (const id of want.tows || []) assert.ok(o.tows.has(id), `${tag}: no tow ${id}`);
      for (const id of want.walls || []) assert.ok(o.walls.some((w) => w[1] === id), `${tag}: no hit on ${id} (an air, a carve or a lip slash)`);
      if (want.pipe) {
        const hits = o.walls.filter((w) => w[1] === 'TRQL' || w[1] === 'TRQR');
        assert.ok(hits.length >= want.pipe, `${tag}: ${hits.length} wall hits in The Trough`);
        for (let i = 1; i < hits.length; i++) assert.notEqual(hits[i][1], hits[i - 1][1], `${tag}: two hits on the same wall`);
      }
      times.push(o.time);
    }
    const lo = Math.min(...times), hi = Math.max(...times);
    assert.ok(lo >= want.time[0] && hi <= want.time[1], `${line}: times ${lo.toFixed(1)} to ${hi.toFixed(1)} s`);
  });
}

test('reachability (step 6): each new feature from a scripted approach, one line of points and no gesture', () => {
  // [feature, kind, spawn [px, pz], points]: the rider starts at the spawn at the speed the lane gives there
  const CASES = [
    ['BTK1', 'jump', [-12, 540], [[-16, 556], [-16, 566], [-16, 590]]],
    ['YDWR1', 'rail', [-115, 612], [[-113, 622], [-110.5, 626], [-108, 632]]],
    ['YDR6', 'rail', [-118.5, 612], [[-118.5, 624], [-118.5, 634]]],
    ['YDR4', 'rail', [-116, 696], [[-118, 702], [-118, 714]]],
    ['YDR2', 'rail', [-92, 560], [[-92, 577], [-92, 596]]],
    ['CTR0', 'rail', [135, 530], [[135, 545.5], [135, 552]]],
    ['CTR4', 'rail', [108.5, 600], [[108.5, 615], [108.5, 625]]],
    ['CTK4b', 'jump', [103, 522], [[103, 542], [103, 556]]],
    ['WAR1', 'rail', [-26, 858], [[-20, 880], [-12, 896]]],
    ['TRP1', 'rail', [-96, 1170], [[-98, 1188], [-98, 1200]]],
    ['TRR2', 'rail', [-74, 1172], [[-72, 1190], [-72, 1202]]],
    ['TRK2', 'jump', [-77.5, 1222], [[-77.5, 1250], [-77.5, 1270]]],
    ['PLR4', 'rail', [-21, 962], [[-21, 984], [-21, 1018]]],
  ];
  const fails = [];
  for (const [id, kind, [x, z], pts] of CASES) {
    const r = createRider({ spawn: { x, z, heading: 0 } });
    const ap = createAutopilot({ line: [[x, z], ...pts], runOn: true });
    let seen = 0, hit = false;
    for (let i = 0; i < 120 * 20 && !hit; i++) {
      r.step(DT, ap.input(r));
      for (; seen < r.events.length; seen++) {
        const e = r.events[seen];
        if (kind === 'jump' && e.type === 'takeoff' && e.from === id) hit = true;
        if (kind === 'rail' && e.type === 'grind' && e.rail === id) hit = true;
        if (kind === 'roof' && e.type === 'roof' && e.solid === id) hit = true;
      }
    }
    if (!hit) fails.push(`${id} (rider at ${r.x.toFixed(1)}, ${r.z.toFixed(1)})`);
  }
  assert.deepEqual(fails, []);
});
