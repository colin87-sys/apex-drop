// The diamond run (src/park/diamonds.js, src/sim/diamonds.js): the yard line's flights off the Luge kicker thread every
// frame with no pop, a plain pop and a PERFECT POP; the run scores; other lines never arm it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { createScore } from '../src/sim/score.js';
import { createDiamondSense } from '../src/sim/diamonds.js';
import { DIAMOND_RUNS, diamondMiss, framePlane } from '../src/park/diamonds.js';
import { KICKERS, RAILS } from '../src/park/layout.js';
import { OBJECTS } from '../src/park/objects.js';
import { snowAt } from '../src/park/terrain.js';
import { popRide, rideTrace } from './objects.mjs';

const DT = 1 / 120;
const RUN = DIAMOND_RUNS[0];

/** Ride `line` with the autopilot (and a score beside it) until pz `zEnd`; keep the diamond events. */
function ride(line, zEnd) {
  const r = createRider(), ap = createAutopilot({ line }), sc = createScore();
  const ev = [], out = [];
  for (let t = 0; t < 120 && r.z < zEnd; t += DT) {
    r.step(DT, ap.input(r));
    for (const e of r.events) { if (e.type === 'diamond' || e.type === 'diamond-run') ev.push(e); sc.event(e, r); }
    sc.step(DT, r);
    for (const o of sc.out) if (o.type === 'diamond-run' || (o.type === 'entry' && /DIAMOND/.test(o.name))) out.push(o);
    sc.out.length = 0;
    r.events.length = 0;
  }
  return { ev, out };
}

test('the run stands on a kicker of the yard line, its frames in order past the lip, big and in open land', () => {
  const k = KICKERS.find((q) => q.id === RUN.via);
  assert.ok(k, `${RUN.via} is a kicker`);
  for (let i = 1; i < RUN.frames.length; i++) assert.ok(RUN.frames[i][0] > RUN.frames[i - 1][0]);
  assert.ok(RUN.frames[0][0] > k.c[1] && RUN.frames.at(-1)[0] - k.c[1] < 9, 'the frames sit on the first metres of the air');
  // owner feedback: as wide as the kicker (the video's frames span its lip), the opening well over a rider's height x 3
  assert.ok(2 * (RUN.R + RUN.tube) >= k.W, 'the frame is as wide as the kicker');
  assert.ok(2 * RUN.R >= 6, 'the opening is 6 m or more corner to corner');
  // open land: no other kicker, rail, box or object within 15 m of the run's frames
  const others = [...KICKERS.filter((q) => q.id !== k.id).map((q) => [q.id, q.c]), ...RAILS.flatMap((r) => (r.pts || []).map((p) => [r.id, p])), ...OBJECTS.map((o) => [o.id, o.at])];
  for (const [z, x] of RUN.frames) for (const [id, at] of others) assert.ok(Math.hypot(at[0] - x, at[1] - z) > 15, `${id} is within 15 m of the frame at pz ${z}`);
});

test('the no-pop, plain-pop and PERFECT POP flights thread every frame (traces)', () => {
  const rides = { none: rideTrace('yard', 0, { zEnd: RUN.frames.at(-1)[0] + 20 }), plain: popRide('yard', RUN.via, 'plain'), gold: popRide('yard', RUN.via, 'gold') };
  const A = { s: 0, u: 0 }, B = { s: 0, u: 0 };
  for (const [k, rd] of Object.entries(rides)) {
    const to = rd.ev.find((e) => e.k === 'to' && e.id === RUN.via);
    assert.ok(to, `${k}: takes off from ${RUN.via}`);
    const s = rd.s.filter((p) => p.t >= to.t);
    for (const fr of RUN.frames) {
      let miss = Infinity;
      for (let i = 1; i < s.length; i++) {
        const a = framePlane(RUN, fr, s[i - 1].x, s[i - 1].z, A), b = framePlane(RUN, fr, s[i].x, s[i].z, B);
        if (!(a.s < 0 && b.s >= 0)) continue;
        const f = -a.s / (b.s - a.s);
        miss = diamondMiss(RUN, fr[2], a.u + (b.u - a.u) * f, s[i - 1].y + (s[i].y - s[i - 1].y) * f + 0.8);
        break;
      }
      assert.ok(miss < -0.4, `${k}: frame at pz ${fr[0]} threaded with 0.4 m to spare (miss ${miss.toFixed(2)})`);
    }
  }
});

test('the yard line rides the run: four frames, then DIAMOND RUN scored once', () => {
  const { ev, out } = ride('yard', RUN.frames.at(-1)[0] + 30);
  const frames = ev.filter((e) => e.type === 'diamond');
  assert.equal(frames.length, RUN.frames.length);
  assert.ok(frames.every((e) => e.through), 'every frame threaded');
  assert.deepEqual(frames.map((e) => e.n), [1, 2, 3, 4]);
  assert.equal(ev.filter((e) => e.type === 'diamond-run').length, 1);
  assert.ok(out.some((o) => o.type === 'diamond-run' && o.label === RUN.label), 'the run is stamped');
  assert.equal(out.filter((o) => o.type === 'entry' && o.name === 'DIAMOND').length, 4);
});

test('the main line never arms the run', () => {
  const { ev } = ride('main', 1600);
  assert.equal(ev.length, 0);
});

test('a frame missed: no run bonus (sensor alone)', () => {
  const evs = [], sense = createDiamondSense((e) => evs.push(e));
  // a rider in the air off the run's kicker, flying 3 m left of the frames
  // a rider in the air off the run's kicker, flying down the frames' facing 5 m left of them
  const sn = Math.sin(RUN.yaw), cs = Math.cos(RUN.yaw), [z0, x0, y0] = RUN.frames[0];
  const r = { mode: 'AIR', takeoffFrom: RUN.via, x: x0 - 5 * cs - sn, y: y0 - 0.8, z: z0 + 5 * sn - cs };
  for (let i = 0; i < 120; i++) { const ox = r.x, oy = r.y, oz = r.z; r.x += 0.1 * sn; r.z += 0.1 * cs; sense.step(r, ox, oy, oz); }
  assert.equal(evs.filter((e) => e.type === 'diamond').length, 4);
  assert.ok(evs.every((e) => e.type !== 'diamond' || !e.through));
  assert.equal(evs.filter((e) => e.type === 'diamond-run').length, 0);
});
