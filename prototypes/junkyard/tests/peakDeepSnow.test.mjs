// PEAK PARK AAA deep snow (WP3, /mnt/project-files/aaa-peakpark/PLAN.md 2.8): the pure sink / tilt / trench filter (src/render/peak/deepSnow.js) and
// the rider frame's use of it. Step response, the lift rate, a landing's plunge, the release in the air, the standing sinks, nose up with speed, no
// step over 1 cm per 60 Hz frame, frame-rate independence, and the old binary sink when the filter is off.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDeepSnow, sinkTarget, plungeOf } from '../src/render/peak/deepSnow.js';
import { DEEP } from '../src/render/peak/tables/deep.js';

const DEG = Math.PI / 180;
/** Run the filter over a script of segments [seconds, input]; returns per-frame samples { t, sink, raw, base, plunge, pitch, trench, step }. */
function run(script, hz = 60, f = createDeepSnow(DEEP)) {
  const dt = 1 / hz, out = [];
  let t = 0, last = f.out.sink;
  for (const [secs, inp] of script) {
    const n = Math.round(secs * hz);
    for (let i = 0; i < n; i++) {
      const o = f.step({ dt, d: 1, vReal: 0, mode: 'RIDE', airTime: 0, impact: 0, ...(typeof inp === 'function' ? inp(i) : inp) });
      t += dt;
      out.push({ t, sink: o.sink, raw: o.raw, base: o.base, plunge: o.plunge, pitch: o.pitch, trench: o.trench, step: o.sink - last });
      last = o.sink;
    }
  }
  return out;
}
const maxStep = (s) => Math.max(...s.map((x) => Math.abs(x.step)));
const at = (s, t) => s[Math.min(s.length - 1, Math.round(t * 60) - 1)];

test('standing sinks: full powder 0.20-0.24 m at a standstill, 0.06-0.10 m above 18 m/s real, none on groomed', () => {
  for (const v of [0, 2, 4]) { const s = run([[2, { vReal: v }]]); assert.ok(at(s, 2).sink >= 0.20 && at(s, 2).sink <= 0.24, `v ${v}: ${at(s, 2).sink}`); }
  for (const v of [18, 20, 25]) { const s = run([[2, { vReal: v }]]); assert.ok(at(s, 2).sink >= 0.06 && at(s, 2).sink <= 0.10, `v ${v}: ${at(s, 2).sink}`); }
  assert.equal(at(run([[2, { d: 0, vReal: 5 }]]), 2).sink, 0);
  // in between, monotone in speed and in d
  let prev = 1; for (let v = 0; v <= 20; v += 1) { const k = sinkTarget(DEEP, 1, v); assert.ok(k <= prev + 1e-12); prev = k; }
  assert.ok(Math.abs(sinkTarget(DEEP, 0.5, 0) - 0.11) < 1e-9);
});

test('step response: into full powder at 5 m/s real it settles smoothly (90% in under 0.45 s), no overshoot, no step over 1 cm', () => {
  const s = run([[0.2, { d: 0 }], [1.5, { vReal: 5 }]]);
  const want = sinkTarget(DEEP, 1, 5);
  const t90 = s.find((x) => x.t > 0.2 && x.sink >= 0.9 * want).t - 0.2;
  assert.ok(t90 < 0.45 && t90 > 0.1, `t90 ${t90}`);
  assert.ok(Math.max(...s.map((x) => x.sink)) <= want + 1e-9, 'no overshoot');
  assert.ok(Math.abs(s[s.length - 1].sink - want) < 1e-3);
  assert.ok(maxStep(s) <= 0.01, `max step ${maxStep(s)}`);
  // the onset has no kink: the first frames' steps grow
  const first = s.filter((x) => x.t > 0.2).slice(0, 4).map((x) => x.step);
  assert.ok(first[0] < first[1] && first[1] < first[2], `onset ${first}`);
});

test('lift rate: out of powder the filter lifts at exactly 0.7 m/s, the drawn sink never faster', () => {
  const s = run([[2, { vReal: 0 }], [1, { d: 0, vReal: 0 }]]);
  const lift = s.filter((x) => x.t > 2 && x.base > 0.01);
  for (let i = 1; i < lift.length; i++) assert.ok(Math.abs((lift[i - 1].base - lift[i].base) * 60 - 0.7) < 1e-9, `base lift ${(lift[i - 1].base - lift[i].base) * 60}`);
  assert.ok(Math.min(...s.map((x) => x.step)) * 60 >= -0.7 - 1e-9);
  assert.ok(maxStep(s) <= 0.01);
  assert.ok(at(s, 3).sink < 0.002, `out after 1 s: ${at(s, 3).sink}`);
  // gaining speed in powder (slow to fast) planes up at the lift rate too
  const g = run([[2, { vReal: 2 }], [1, { vReal: 20 }]]);
  assert.ok(Math.abs(at(g, 3).sink - sinkTarget(DEEP, 1, 20)) < 1e-3);
});

test('landing plunge: a hard landing in powder sinks up to 0.18 m more, softly, and rises back; none on groomed, none on a soft landing', () => {
  assert.ok(Math.abs(plungeOf(DEEP, 1, 15) - 0.18) < 1e-12 && plungeOf(DEEP, 1, 2) === 0 && plungeOf(DEEP, 0, 15) === 0);
  const s = run([[1, { vReal: 10 }], [1 / 60, { vReal: 10, impact: 15 }], [2, { vReal: 10 }]]);
  const before = at(s, 1).sink, peak = Math.max(...s.map((x) => x.sink));
  assert.ok(peak - before > 0.12 && peak <= DEEP.maxSink, `plunge ${peak - before}`);
  const tPeak = s.find((x) => x.sink === peak).t - 1;
  assert.ok(tPeak > 0.1 && tPeak < 0.45, `peak after ${tPeak} s`);
  assert.ok(Math.abs(s[s.length - 1].sink - before) < 0.005, 'back to the riding sink');
  assert.ok(maxStep(s) <= 0.01, `max step ${maxStep(s)}`);
  const soft = run([[1, { vReal: 10 }], [1 / 60, { vReal: 10, impact: 2 }], [1, { vReal: 10 }]]);
  assert.ok(Math.max(...soft.map((x) => x.sink)) <= at(soft, 1).sink + 1e-4);
  const groomed = run([[1 / 60, { d: 0, impact: 15 }], [1, { d: 0 }]]);
  assert.equal(Math.max(...groomed.map((x) => x.sink)), 0);
  // the total is capped
  const big = run([[2, { vReal: 0 }], [1 / 60, { impact: 40 }], [1, {}]]);
  assert.ok(Math.max(...big.map((x) => x.raw)) <= DEEP.maxSink + 1e-12);
});

test('air release: the sink eases out in the air instead of snapping, and comes back on the next powder landing', () => {
  const s = run([[1, { vReal: 3 }], [0.8, (i) => ({ mode: 'AIR', airTime: i / 60, vReal: 3 })]]);
  const take = at(s, 1).sink;
  assert.ok(take > 0.15);
  assert.ok(maxStep(s) <= 0.01, `max step ${maxStep(s)}`);
  assert.ok(at(s, 1 + 1 / 60).sink > take - 0.011, 'no snap');
  assert.ok(at(s, 1.6).sink < 0.01, `still ${at(s, 1.6).sink} after 0.6 s`);
  assert.equal(at(s, 1.6).trench, 0, 'no trench in the air');
});

test('nose up: 10 deg x d with speed (none at a standstill), filtered at 4/s, back to 0 off the snow', () => {
  const s = run([[3, { vReal: 12 }]]);
  assert.ok(Math.abs(at(s, 3).pitch - 10 * DEG) < 0.002, `${at(s, 3).pitch / DEG} deg`);
  const t63 = s.find((x) => x.pitch >= 0.632 * 10 * DEG).t;
  assert.ok(Math.abs(t63 - 0.25) < 0.03, `tau ${t63}`);
  assert.ok(at(run([[3, { vReal: 0 }]]), 3).pitch < 1e-9);
  assert.ok(Math.abs(at(run([[3, { vReal: 12, d: 0.5 }]]), 3).pitch - 5 * DEG) < 0.002);
  const a = run([[3, { vReal: 12 }], [2, { mode: 'AIR', airTime: 1 }]]);
  assert.ok(at(a, 5).pitch < 0.001);
});

test('trench: sink / maxSink while riding over 2 cm of sink, 0 on groomed and in the air', () => {
  const s = run([[2, { vReal: 0 }]]);
  assert.ok(Math.abs(at(s, 2).trench - at(s, 2).sink / DEEP.maxSink) < 1e-12);
  assert.ok(s.filter((x) => x.sink <= DEEP.trench.minSink).every((x) => x.trench === 0));
  assert.equal(at(run([[2, { d: 0 }]]), 2).trench, 0);
});

test('frame-rate independent: 30, 60 and 120 Hz follow the same curve (within 1 cm) on a ride with a landing', () => {
  const script = [[0.5, { d: 0, vReal: 8 }], [1.5, { vReal: 8 }], [0.4, (i) => ({ mode: 'AIR', airTime: i / 60 })], [1 / 30, { vReal: 8, impact: 12 }], [1, { vReal: 8 }]];
  const s30 = run(script, 30), s120 = run(script, 120);
  for (const x of s30) {
    const y = s120[Math.round(x.t * 120) - 1];
    assert.ok(Math.abs(x.sink - y.sink) < 0.01, `t ${x.t.toFixed(3)}: ${x.sink.toFixed(4)} vs ${y.sink.toFixed(4)}`);
  }
});

test('a powder ride with noisy speed and powder: no step over 1 cm at 60 Hz, never negative, never past maxSink', () => {
  let r = 7; const R = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const f = createDeepSnow(DEEP);
  let last = 0, worst = 0, d = 0, v = 10;
  for (let i = 0; i < 60 * 60; i++) {
    d = Math.max(0, Math.min(1, d + (R() - 0.48) * 0.2)); v = Math.max(0, Math.min(25, v + (R() - 0.5) * 2));
    const air = i % 400 > 360;
    const o = f.step({ dt: 1 / 60, d, vReal: v, mode: air ? 'AIR' : 'RIDE', airTime: 0.1, impact: i % 400 === 361 + 39 ? 4 + R() * 12 : 0 });
    worst = Math.max(worst, Math.abs(o.sink - last)); last = o.sink;
    assert.ok(o.sink >= 0 && o.sink <= DEEP.maxSink);
  }
  assert.ok(worst <= 0.01, `worst step ${worst}`);
});

test('no filter (or filter "old"): the old binary sink, as riderFrame.js drew before', () => {
  const f = createDeepSnow({ ...DEEP, filter: 'old' });
  let o; for (let i = 0; i < 60; i++) o = f.step({ dt: 1 / 60, d: 1, mode: 'RIDE' });
  assert.ok(Math.abs(o.sink - 0.1) < 1e-9);
  assert.equal(o.pitch, 0);
});

test('the rider frame: out.pitch and out.deep (one object) under the deep config, untouched without it', async () => {
  const { createRiderFrame, snapRider } = await import('../src/render/riderFrame.js');
  const { createRider } = await import('../src/sim/rider.js');
  const { SPAWN } = await import('../src/park/zones.js');
  const rider = createRider(SPAWN);
  const plain = createRiderFrame({ deep: null });
  const s0 = snapRider(rider);
  const a = plain.frame({ dt: 1 / 60, adt: 1 / 60, alpha: 1, prev: null, now: s0, rider });
  assert.equal(a.pitch, undefined); assert.equal(a.deep, undefined);
  const rf = createRiderFrame({ deep: DEEP });
  const b = rf.frame({ dt: 1 / 60, adt: 1 / 60, alpha: 1, prev: null, now: s0, rider });
  const d1 = b.deep;
  assert.ok(d1 && typeof d1.sink === 'number' && typeof b.pitch === 'number');
  assert.equal(rf.frame({ dt: 1 / 60, adt: 1 / 60, alpha: 1, prev: null, now: s0, rider }).deep, d1, 'the same object each frame');
});

test('bonePointWorld matches the view\'s transform chain with the pitch (holder > lean (roll, pitch about PITCH_PIVOT) > pivot > body)', async () => {
  const THREE = await import('three');
  const { createRiderFrame, snapRider, bonePointWorld, PITCH_PIVOT, PIVOT_Y } = await import('../src/render/riderFrame.js');
  const { riderWorld } = await import('../src/vendor/apex/ik.js');
  const { createRider } = await import('../src/sim/rider.js');
  const { SPAWN } = await import('../src/park/zones.js');
  const rider = createRider(SPAWN), rf = createRiderFrame({ deep: null });
  rf.frame({ dt: 1 / 60, adt: 1 / 60, alpha: 1, prev: null, now: snapRider(rider), rider });
  const pose = rf.anim.pose;
  const f = { p: { x: 3, y: 2, z: 5 }, viewYaw: 0.4, q: [0, 0.3826834, 0, 0.9238795], squash: 0.1, roll: 0.2, pitch: 9 * DEG };
  // the view's chain (riderView.js update)
  const holder = new THREE.Group(), lean = new THREE.Group(), pivot = new THREE.Group(), body = new THREE.Group(), pt = new THREE.Object3D();
  holder.add(lean); lean.add(pivot); pivot.add(body); body.add(pt);
  holder.position.set(f.p.x, f.p.y, -f.p.z); holder.rotation.set(0, -f.viewYaw, 0); holder.scale.set(1 + f.squash * 0.5, 1 - f.squash, 1 + f.squash * 0.5);
  lean.rotation.set(f.pitch, 0, -f.roll); lean.position.set(0, PITCH_PIVOT * Math.sin(f.pitch), PITCH_PIVOT * (1 - Math.cos(f.pitch)));
  pivot.position.y = PIVOT_Y; pivot.quaternion.fromArray(f.q); body.position.y = -PIVOT_Y;
  const bp = [0, 0, 0], bq = [0, 0, 0, 1];
  for (const bone of ['head', 'hips', 'torso']) {
    riderWorld(pose, bone, bp, bq);
    pt.position.fromArray(bp); holder.updateMatrixWorld(true);
    const w = new THREE.Vector3().setFromMatrixPosition(pt.matrixWorld), mine = bonePointWorld(pose, f, bone, [0, 0, 0], [0, 0, 0]);
    assert.ok(Math.hypot(w.x - mine[0], w.y - mine[1], w.z - mine[2]) < 1e-5, `${bone}: ${w.toArray()} vs ${mine}`);
  }
  // the pivot point behind the centre stays put under the pitch alone
  const lone = new THREE.Vector3(0, 0, PITCH_PIVOT).applyEuler(new THREE.Euler(f.pitch, 0, 0)).add(lean.position);
  assert.ok(Math.abs(lone.y) < 1e-9 && Math.abs(lone.z - PITCH_PIVOT) < 1e-9);
});

test('the powder weight: powderAt follows the game\'s rule (groomed where R >= 0.49, a built shape groomed) with a soft edge on the powder side; no second curve', async () => {
  const { deepWeight } = await import('../src/render/peak/deepSnow.js');
  const { surfaceRamps } = await import('../src/render/peak/powder.js');
  const { SURFACE_MAP } = await import('../src/park/layout.js');
  const R = surfaceRamps();
  assert.equal(R.groomed, SURFACE_MAP?.GROOMED ?? 0.49); assert.equal(R.rock, SURFACE_MAP?.ROCK ?? 0.3);
  assert.ok(R.g1 >= R.groomed && R.g1 <= 0.51, `the ramp ends between the rule (0.49) and the map's groomed texels (0.51): ${R.g1}`);
  assert.ok(R.g0 < R.groomed && R.g0 > 0.3, `the soft edge starts on the powder side: ${R.g0}`);
  assert.equal(DEEP.dRange, null); // the filter takes powderAt's weight as it is
  assert.equal(deepWeight(DEEP, 1), 1); assert.equal(deepWeight(DEEP, 0), 0); assert.equal(deepWeight(DEEP, 0.37), 0.37);
});
