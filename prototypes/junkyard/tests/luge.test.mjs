// The Luge is a banked slalom (junkyard-proto/v3-yard-controls/luge/PLAN.md): its berms carry the rider up and drop
// them back in, nothing bounces, the firs stand back from the rims, and the autopilot shows the line.
// Copy to tests/luge.test.mjs. Run: node --test tests/luge.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider, WALL_GEOM, wallSurfacePoint } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { QUARTERS, TERRAFORM } from '../src/park/layout.js';
import { GROUND_WALLS } from '../src/park/colliders.js';

const DT = 1 / 120, RAD = Math.PI / 180;
const LUGE = TERRAFORM.find((t) => t.id === 'LUGE'), P = LUGE.pts;
const BERMS = QUARTERS.filter((q) => /^LUB/.test(q.id));
const cx = (z) => { for (let i = 0; i + 1 < P.length; i++) if (z <= P[i + 1][1]) { const t = (z - P[i][1]) / (P[i + 1][1] - P[i][1]); return P[i][0] + t * (P[i + 1][0] - P[i][0]); } return P[P.length - 1][0]; };
const distToLine = (x, z) => { let b = 1e9; for (let i = 0; i + 1 < P.length; i++) { const ex = P[i + 1][0] - P[i][0], ez = P[i + 1][1] - P[i][1], t = Math.max(0, Math.min(1, ((x - P[i][0]) * ex + (z - P[i][1]) * ez) / (ex * ex + ez * ez))); b = Math.min(b, Math.hypot(x - P[i][0] - ex * t, z - P[i][1] - ez * t)); } return b; };

/** Ride `T` s from a spawn at speed v with `input(r)`; returns the events and the worst numbers. */
function ride(spawn, v, T, input = () => ({ steer: 0 })) {
  const r = createRider({ spawn }); r.speed = v;
  const o = { r, ev: [], turn: 0, minV: 99, wallT: 0, far: 0, offAt: null, first: null };
  for (let t = 0; t < T; t += DT) {
    const h0 = r.heading, was = !!r.wallRide;
    r.step(DT, input(r));
    let dh = Math.abs(r.heading - h0); if (dh > Math.PI) dh = 2 * Math.PI - dh;
    if (was && r.wallRide) { o.turn = Math.max(o.turn, dh / RAD); o.wallT += DT; }
    if (t > 0.1) o.minV = Math.min(o.minV, r.speed);
    if (r.wallRide && !o.first) o.first = r.wallRide.g.q.id;
    if (was && !r.wallRide && o.offAt === null) o.offAt = t;
    // (once back off a berm: how far from the gully's centre line the rider gets)
    if (o.offAt !== null && !r.wallRide && r.z < P[P.length - 1][1]) o.far = Math.max(o.far, Math.abs(r.x - cx(r.z)));
    for (const e of r.events) o.ev.push(e);
    r.events.length = 0;
  }
  return o;
}
/** Into a berm's face: from 2 m inside its foot, 8 m up the hill of its middle, `deg` off its axis toward it. */
const into = (q, deg) => {
  const g = WALL_GEOM[q.id], [x, z] = wallSurfacePoint(g, -2, (q.pz0 + q.pz1) / 2 - 8);
  return { x, z, heading: Math.atan2(g.V[0], g.V[1]) + g.sR * deg * RAD };
};

test('the Luge: four berms on alternating sides, each covering the outside of its bend', () => {
  assert.equal(BERMS.length, 4);
  assert.deepEqual(BERMS.map((q) => q.side), [-1, 1, -1, 1]);
  for (const q of BERMS) {
    assert.ok(q.berm && q.bank && q.contour, `${q.id} is a contour berm`);
    assert.ok(q.H >= 2.4 && q.H / q.run <= 0.45, `${q.id}: 2.4 m or taller, 24 degrees or less`);
  }
  // no stretch of the gully's bends without a berm on one side
  for (let z = BERMS[0].pz0; z <= BERMS[3].pz1; z += 1) assert.ok(BERMS.some((q) => z >= q.pz0 - 1 && z <= q.pz1 + 1), `a berm at pz ${z}`);
});

test('the gully is rideable snow: 28 m rim to rim, its walls 25 degrees or less at their steepest', () => {
  assert.ok(LUGE.hw >= 14);
  // a ridge's wall is depth x cos^2 of the distance: steepest half way up, depth x pi / (2 hw)
  const depth = Math.max(...P.map((p) => -p[2]));
  assert.ok(Math.atan(depth * Math.PI / (2 * LUGE.hw)) / RAD <= 25, `steepest wall ${(Math.atan(depth * Math.PI / (2 * LUGE.hw)) / RAD).toFixed(1)} degrees`);
});

test('a berm never throws the rider: ridden up at any speed and angle, it carries them and drops them back in', () => {
  const bad = [];
  for (const q of BERMS) for (const v of [8, 12, 16, 20, 24]) for (const deg of [35, 50, 65, 80]) {
    const o = ride(into(q, deg), v, 5), tag = `${q.id} at ${v} m/s, ${deg} deg`;
    const offLip = o.ev.find((e) => e.type === 'takeoff' && e.from === q.id);
    if (offLip) bad.push(`${tag}: thrown off the lip (${offLip.kind}, ${offLip.air.toFixed(2)} s)`);
    if (!o.ev.some((e) => e.type === 'wall' && e.id === q.id)) bad.push(`${tag}: never rode the berm`);
    if (o.turn > 20) bad.push(`${tag}: the heading jumped ${o.turn.toFixed(1)} degrees in one step on the berm`);
    if (o.ev.some((e) => e.type === 'smack' || e.type === 'respawn')) bad.push(`${tag}: hit something`);
    if (o.minV < 5) bad.push(`${tag}: slowed to ${o.minV.toFixed(1)} m/s`);
    if (o.offAt === null) bad.push(`${tag}: still on the berm after 5 s`);
    // (on the rim's shoulder at most: the firs start 8 m beyond the rim)
    if (o.far > LUGE.hw + 2) bad.push(`${tag}: came off the berm and left the gully (${o.far.toFixed(1)} m from its centre line)`);
  }
  assert.deepEqual(bad, []);
});

test('a tap on the way up a berm is an air off it, by choice', () => {
  for (const q of BERMS) {
    const o = ride(into(q, 55), 20, 3, (r) => ({ steer: 0, tap: !!(r.wallRide && r.wallRide.ws > 0 && !r.wallRide.pop) }));
    const e = o.ev.find((x) => x.type === 'takeoff' && x.from === q.id);
    assert.ok(e, `${q.id}: a popped berm takes off`);
    assert.ok(!o.ev.some((x) => x.type === 'smack'), `${q.id}: and lands clear`);
  }
});

test('from anywhere on the floor, at any heading up to 60 degrees: no bounce, no stuck rider, no respawn', () => {
  const bad = []; let n = 0, trees = 0;
  for (const steer of [-1, 0, 1]) for (let z0 = 1305; z0 <= 1430; z0 += 12.5) for (const v of [8, 14, 20]) for (const deg of [-60, -40, -20, 20, 40, 60]) {
    const o = ride({ x: cx(z0), z: z0, heading: deg * RAD }, v, 3, () => ({ steer })), tag = `pz ${z0}, ${v} m/s, ${deg} deg, steer ${steer}`;
    n++;
    if (o.ev.some((e) => e.type === 'takeoff' && e.kind === 'quarter' && /^LUB/.test(e.from || ''))) bad.push(`${tag}: thrown off a berm's lip`);
    if (o.ev.some((e) => e.type === 'respawn')) bad.push(`${tag}: respawned`);
    // (with no input. A held hard steer can stall a slow carve at the top of any contour wall, where it pivots: not a bounce)
    if (steer === 0 && o.turn > 20) bad.push(`${tag}: heading jumped ${o.turn.toFixed(1)} degrees in a step on a berm`);
    if (o.ev.some((e) => e.type === 'smack')) trees++;
    else if (steer === 0 && o.r.z - z0 < 12) bad.push(`${tag}: made ${(o.r.z - z0).toFixed(0)} m down the hill in 3 s`);
  }
  assert.deepEqual(bad, []);
  // a fir can still be reached by leaving the gully at speed across its open inside rim: rare, and 8 m or more out
  assert.ok(trees <= n * 0.04, `${trees} of ${n} rides reached a fir`);
});

test('the firs stand 8 m or more back from the rims', () => {
  const near = GROUND_WALLS.filter((w) => /^TREE/.test(w.id) && w.pz1 > 1296 && w.pz0 < 1446)
    .map((w) => [w.id, distToLine((w.px0 + w.px1) / 2, (w.pz0 + w.pz1) / 2)]).filter(([, d]) => d < LUGE.hw + 8 - 0.5);
  assert.deepEqual(near, []);
});

for (const line of ['yard', 'forkLeft']) {
  test(`the ${line} line shows the way: four gates, the berms ridden, the Luge kicker and its diamond run`, () => {
    const r = createRider(), ap = createAutopilot({ line }), ev = [];
    for (let t = 0; t < 260 && r.z < 1500; t += DT) { r.step(DT, ap.input(r)); for (const e of r.events) if (r.z > 1290) ev.push(e); r.events.length = 0; }
    assert.deepEqual(ev.filter((e) => e.type === 'gate').map((e) => e.id), ['G-LU1', 'G-LU2', 'G-LU3', 'G-LU4']);
    // it rides the berms (a carve to 60% of the berm's height or a crest counts as a hit of the lane's flow family)
    const rode = new Set(ev.filter((e) => e.type === 'wall' && /^LUB/.test(e.id || '') && (e.kind === 'lip' || e.top >= 0.6 * e.height)).map((e) => e.id));
    assert.ok(rode.size >= 3, `rides 3 berms or more to score (${[...rode].join(' ')})`);
    assert.ok(!ev.some((e) => e.type === 'takeoff' && /^LUB/.test(e.from || '')), 'no air off a berm');
    assert.ok(!ev.some((e) => e.type === 'smack' || e.type === 'respawn'));
    assert.ok(ev.some((e) => e.type === 'takeoff' && e.from === 'LUK1'), 'takes the Luge kicker');
    assert.ok(ev.some((e) => e.type === 'diamond-run' && e.id === 'DR-LU1'), 'and threads its diamonds');
  });
}
