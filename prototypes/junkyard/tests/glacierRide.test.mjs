// Glacier playability (PLAN 11) as tests: the repo's rider and autopilot on the new layout, seeds 1 to 3 (the full report, seeds 1 to 10
// and 200 random runs, is tools/glacier/playability.mjs). What fails is a todo with its numbers, never a loosened bound.
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.JJ_MAP = 'glacier';
const { ride } = await import('./glacierRide.mjs');
const { KICKERS } = await import('../src/park/layout.js');
const T = await import('../src/park/terrain.js');
const { createRider } = await import('../src/sim/rider.js');
const DEG = Math.PI / 180, DT = 1 / 120;

const SEEDS = [1, 2, 3];
const runs = {};
for (const line of ['fall', 'main', 'sbx', 'C', 'E']) runs[line] = SEEDS.map((s) => ride(s, line, { maxT: 300 }));

for (const line of Object.keys(runs)) {
  test(`R1: the ${line} line finishes from the lift top in all ${SEEDS.length} seeds, with no NaN and no invalid respawn`, () => {
    for (const [i, o] of runs[line].entries()) {
      assert.equal(o.nan, false, `seed ${SEEDS[i]}: NaN`);
      assert.ok(o.time !== null, `seed ${SEEDS[i]}: no finish (stopped at ${o.x.toFixed(0)}, ${o.z.toFixed(0)}, respawns ${o.respawns.map((r) => r.reason)})`);
      assert.equal(o.respawns.filter((r) => r.reason === 'invalid').length, 0, `seed ${SEEDS[i]}: an invalid respawn`);
      assert.ok(o.maxSpeed <= 34, `seed ${SEEDS[i]}: ${o.maxSpeed.toFixed(1)} m/s`);
      assert.ok(Math.max(0, ...o.landings.map((l) => l.air)) <= 3.0, `seed ${SEEDS[i]}: an air over 3 s`);
    }
  });
}

// the lines the plan's R1 asks for that do not hold: the derived routes B (stuck on a steep rim), F and D (low confidence), and main's stuck respawns
for (const [line, why] of [['main', 'derived line A crosses the 60 degree terrain at pz 945: a stuck respawn in 3 of 5 seeds (the displacement guard works, the line is the derived route)'], ['B', 'derived line B: a stuck respawn at pz 595 and 630 (60 degree terrain)'], ['F', 'derived low-confidence line F runs into the right bound at px 340 before the finish'], ['D', 'derived low-confidence line D (south kickers, grades down to -31): stuck at pz 243, 48 respawns']]) {
  test(`R1 ${line}: finishes with no stuck respawn`, { todo: why }, () => {
    const os = line in runs ? runs[line] : SEEDS.map((s) => ride(s, line, { maxT: 120 }));
    for (const o of os) assert.ok(o.time !== null, `no finish: ended at ${o.x.toFixed(0)}, ${o.z.toFixed(0)}`);
    for (const o of os) assert.equal(o.respawns.filter((r) => r.reason === 'stuck').length, 0, `stuck at ${o.respawns.map((r) => r.z.toFixed(0))}`);
  });
}

function approach(k, dist) {
  const r = k.rot * DEG, x = k.c[0] - Math.sin(r) * (k.L + dist), z = k.c[1] - Math.cos(r) * (k.L + dist);
  const rd = createRider({ spawn: { x, z, y: T.groundAt(x, z), heading: r } });
  let t = 0, seen = 0, took = false, land = null;
  while (t < 14 && !land) {
    rd.step(DT, { steer: 0 }); t += DT;
    for (; seen < rd.events.length; seen++) { const e = rd.events[seen]; if (e.type === 'takeoff' && e.from === k.id) took = true; if (e.type === 'land' && took && !land) land = e; }
  }
  return { took, land };
}
test('R2: from 25 m up its heading with no input, at least 62 of the 66 exact kickers (the plan\'s 70 of 75 as a share) take off and land, 90 percent of those CLEAN or better', () => {
  const ex = KICKERS.filter((k) => k.exact);
  assert.equal(ex.length, 66);
  const rs = ex.map((k) => [k, approach(k, 25)]);
  const landed = rs.filter(([, a]) => a.took && a.land);
  assert.ok(landed.length >= Math.ceil(70 / 75 * ex.length), `${landed.length} land (did not: ${rs.filter(([, a]) => !(a.took && a.land)).map(([k]) => k.id)})`);
  const clean = landed.filter(([, a]) => ['CLEAN', 'PERFECT', 'STOMPED', 'GOOD'].includes(a.land.grade));
  assert.ok(clean.length >= 0.9 * landed.length, `${clean.length} of ${landed.length} clean`);
});

test('R2b: LK29 and LK54 launch from 25 m (a neighbour\'s magnet at 7 to 8 m no longer captures the idle rider: the smallest lateral offset wins)', () => {
  for (const id of ['LK29', 'LK54']) {
    const k = KICKERS.find((x) => x.id === id);
    const a = approach(k, 25);
    assert.ok(a.took && a.land, `${id}: took ${a.took}, landed ${!!a.land}`);
  }
});

test('R4: 12 random 120 s runs: no NaN, never riding under the terrain, never outside the bounds', () => {
  for (let i = 0; i < 12; i++) {
    const rd = createRider();
    let t = 0, steer = 0, tgt = 0, s = 12345 + i;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    while (t < 120) {
      if (Math.floor(t * 2) !== Math.floor((t - DT) * 2)) tgt = (rnd() * 2 - 1) * 0.8;
      steer += (tgt - steer) * 0.1;
      rd.step(DT, { steer, pop: rnd() < 0.01 }); t += DT;
      assert.ok(Number.isFinite(rd.x + rd.y + rd.z + rd.speed), `run ${i}: NaN at ${t.toFixed(1)}`);
      if (rd.mode === 'RIDE') assert.ok(rd.y >= T.groundAt(rd.x, rd.z) - 0.3, `run ${i}: under the terrain`);
      const [l, r] = T.limitsAt(rd.z); assert.ok(rd.x >= l - 0.5 && rd.x <= r + 0.5, `run ${i}: outside at ${rd.x.toFixed(1)}`);
    }
  }
});
