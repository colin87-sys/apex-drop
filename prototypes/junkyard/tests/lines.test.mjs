// Park v2, step 4 (docs-plan/PLAN-v2.md section 8, with V2-CORRECTIONS.md): the main line with its features.
// The `main` autopilot rides from the summit pad to the finish arch 20 times, each with a small, seeded wobble in
// its steering; every run takes and lands every jump on the line inside its landing zone, rides its rails, scores
// its named gaps and never respawns. One clean run also meets the speed table's lip rows (section 2i), the
// rest-hit-rest rhythm (N01) and the governor checks (C43, C46). The bare lane is tests/speed.test.mjs.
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
const JUMPS = ['WRK1', 'WRC', 'BFS1', 'BFS2', 'BFS3', 'BTK2', 'WAK1', 'PLF1', 'PLX1', 'PLX2', 'PLX3', 'PLU1', 'LSK0', 'LSK1'];
const RAILS_RIDDEN = ['BTR1', 'BTWR1', 'BTR4', 'BTWR2', 'PLR1', 'PLR2', 'PLP0'];
const GAPS = ['CABIN_FEVER', 'HAUL_ROAD', 'ROOF_GAP', 'TRIPLE_CROWN', 'THE_LAST_SEND'];

/** One ride from the summit to the arch. `seed` adds a smooth steering wobble of up to 0.04 (0 for none). */
function ride(seed = 0) {
  const r = createRider();
  const ap = createAutopilot({ line: 'main' });
  const rnd = mulberry32(seed || 1);
  let wobble = 0, target = 0, t = 0, seen = 0, finish = null;
  const out = { landings: {}, rails: new Set(), gaps: [], hits: [], lips: {}, respawns: 0 };
  while (t < 240 && finish === null) {
    if (seed && Math.floor(t * 2) !== Math.floor((t - DT) * 2)) target = (rnd() * 2 - 1) * 0.04;
    wobble += (target - wobble) * 0.05;
    const inp = ap.input(r);
    const before = r.speed;
    r.step(DT, { ...inp, steer: Math.max(-1, Math.min(1, (inp.steer || 0) + (seed ? wobble : 0))) });
    t += DT;
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'takeoff' && JUMPS.includes(e.from)) { out.lips[e.from] = before; out.hits.push([t, r.z]); }
      else if (e.type === 'takeoff' && e.air >= 1.0) out.hits.push([t, r.z]);
      if (e.type === 'land' && JUMPS.includes(e.from) && !(e.from in out.landings)) out.landings[e.from] = e.z;
      if (e.type === 'grind') { out.rails.add(e.rail); out.hits.push([t, r.z]); }
      if (e.type === 'gap') out.gaps.push(e.id);
      if (e.type === 'respawn') out.respawns++;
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
      assert.ok(inLandingZone(id, o.landings[id]), `${tag}: ${id} landed at pz ${o.landings[id].toFixed(1)}, zone ${KICKERS.find((k) => k.id === id).land}`);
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

test('the rest-hit-rest rhythm (N01): median gap 3.8 to 5.5 s, a rest in every 30 s, no gap over 10 s outside the Garden', () => {
  const o = ride(0);
  // a hit is a jump, a rail or a wall ride, or any air of a second or more; a hit that starts within 1 s of the
  // last one is the same hit (a hop onto a rail, a rail's end)
  const hits = [];
  for (const h of o.hits) if (!hits.length || h[0] - hits[hits.length - 1][0] > 1.0) hits.push(h);
  const gaps = hits.slice(1).map((h, i) => ({ dt: h[0] - hits[i][0], t: hits[i][0], z: hits[i][1], z1: h[1] }));
  const sorted = gaps.map((g) => g.dt).sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  assert.ok(median >= 3.8 && median <= 5.5, `median ${median.toFixed(2)} s over ${gaps.length} gaps`);
  const end = o.time;
  for (let w = 0; w + 30 <= end; w += 5) {
    assert.ok(gaps.some((g) => g.dt > 5 && g.t < w + 30 && g.t + g.dt > w), `no rest over 5 s in ${w} to ${w + 30} s`);
  }
  for (const g of gaps) {
    // (a gap that ends in the Garden, the run-out of The Step-Up into it, is the Garden's: the corrections list
    // it as a rest, 7.9 s on the centre line)
    const outside = (z) => z < GARDEN.pz0 || z >= GARDEN.pz1;
    assert.ok(!(outside(g.z) && outside(g.z1)) || g.dt <= 10, `${g.dt.toFixed(1)} s without a hit from pz ${g.z.toFixed(0)}`);
  }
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
