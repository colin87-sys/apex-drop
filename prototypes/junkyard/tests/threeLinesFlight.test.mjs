// THREE LINES PR 2 (PLAN 6.3): the flight fixture. The rider leaves Jump Takeoff 06 Large (Peak Park go3331) at the pack's launch point, angle and
// speed (real speeds x 1.225) and flies over the composite terrain; its horizontal distance and drop match the pack's ballistic_landing_game within 2 m
// at every listed speed. Shredders' horizontal air drag (PARAMS.airDrag) is what makes it: without it the same flight is 48.5 m. The drag is this map's
// parameter only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
process.env.JJ_MAP = 'threelines';
const { toMap } = await import('../src/park/layout/threelines/build.js');
const TL = await import('../src/park/layout/threelines/index.js');
const { createRider } = await import('../src/sim/rider.js');
const FX = JSON.parse(fs.readFileSync(new URL('./fixtures/threelines_jt06.json', import.meta.url)));
const DT = 1 / 120;

function fly(vReal) {
  const [x, y, z] = toMap(...FX.launch_xyz), [fx, fz] = FX.forward_xz, a = FX.angle_deg * Math.PI / 180, v = vReal * TL.ADAPT.SPEED_FACTOR;
  const r = createRider({ spawn: { x, z, heading: Math.atan2(fx, fz) } });
  r.step(DT, {});
  r.mode = 'AIR'; r.x = x; r.y = y; r.z = z; r.vx = fx * v * Math.cos(a); r.vz = fz * v * Math.cos(a); r.vy = v * Math.sin(a); r.airTime = 0;
  let t = 0, landed = false;
  for (; t < 8 && !landed; t += DT) { r.step(DT, {}); landed = r.events.some((e) => e.type === 'land'); r.events.length = 0; }
  return { landed, dist: Math.hypot(r.x - x, r.z - z), drop: y - r.y, airReal: t * TL.ADAPT.SPEED_FACTOR };
}

test('F1: Jump Takeoff 06 at the pack speed flies the pack distance within 2 m (and drop within 2 m)', () => {
  const g = FX.flights.v_sim, f = fly(FX.v_real);
  assert.ok(f.landed);
  assert.ok(Math.abs(f.dist - g.distance_m) < 2, `distance ${f.dist.toFixed(2)} against ${g.distance_m}`);
  assert.ok(Math.abs(f.dist - FX.sim.air_distance_m) < 2, `distance ${f.dist.toFixed(2)} against the recorded ${FX.sim.air_distance_m}`);
  assert.ok(Math.abs(f.drop - g.drop_m) < 2, `drop ${f.drop.toFixed(2)} against ${g.drop_m}`);
  assert.ok(Math.abs(f.airReal - g.air_time_s) < 0.2, `air ${f.airReal.toFixed(2)} s against ${g.air_time_s}`);
});

test('F2: the same take-off at 8, 12, 16 and 20 m/s matches the pack within 2 m', () => {
  for (const k of ['v8', 'v12', 'v16', 'v20']) {
    const g = FX.flights[k], f = fly(g.speed_mps);
    assert.ok(Math.abs(f.dist - g.distance_m) < 2, `${k}: distance ${f.dist.toFixed(2)} against ${g.distance_m}`);
  }
});

test('F3: the air drag is this map\'s parameter only', () => {
  assert.equal(TL.PARAMS.airDrag, 0.01914);
  const dir = new URL('../src/park/layout/', import.meta.url);
  for (const m of fs.readdirSync(dir)) {
    const p = new URL(`${m}/index.js`, dir);
    if (m === 'threelines' || !fs.existsSync(p)) continue;
    assert.ok(!/airDrag/.test(fs.readFileSync(p, 'utf8')), `${m} declares airDrag`);
  }
});
