// The drawn carve (FABLE-RIDE-LEAN-AND-FLOW-PLAN 2.2, 4.3): src/render/carveLean.js on its own. The cap, the speed
// share, the spring (no overshoot, the same at 30 and 120 fps), the modes as targets (no snap), and the reset.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCarveLean, speedShare, modeShare } from '../src/render/carveLean.js';
import { CARVE } from '../src/config.js';

const DEG = 180 / Math.PI;
const ride = (o = {}) => ({ steer: 0, speed: 14, mode: 'RIDE', flowLean: 0, trick: null, grab: false, grind: null, press: false, lip: null, wall: false, paused: false, ...o });
const run = (cl, s, secs, fps = 60) => { let c; for (let i = 0; i < Math.round(secs * fps); i++) c = cl.update(1 / fps, s); return c; };

test('carve lean: capped for every steer, speed and mode; K(4) = 0.55, K(14) = 1; monotonic in steer', () => {
  assert.ok(Math.abs(speedShare(4) - 0.55) < 1e-9 && Math.abs(speedShare(14) - 1) < 1e-9 && speedShare(0) === speedShare(4));
  let last = -Infinity;
  for (const steer of [-1, -0.5, 0, 0.3, 0.7, 1]) {
    const c = run(createCarveLean(), ride({ steer }), 1.5);
    assert.ok(c.roll >= last - 1e-9, `monotonic at ${steer}`); last = c.roll;
  }
  for (const speed of [0, 4, 9, 14, 30]) for (const mode of ['RIDE', 'AIR', 'GRIND']) for (const steer of [-1, 1]) {
    const c = run(createCarveLean(), ride({ steer, speed, mode, flowLean: steer * 0.3, grind: mode === 'GRIND' ? { kind: 'rail', style: '5050' } : null }), 1.5);
    assert.ok(Math.abs(c.roll) <= CARVE.ROLL_HARD + 1e-9, `${mode} ${speed} m/s steer ${steer}: ${(c.roll * DEG).toFixed(1)} deg`);
  }
  assert.ok(Math.abs(run(createCarveLean(), ride({ steer: 1 }), 2).roll - CARVE.ROLL_MAX) < 1e-3, 'full steer at speed: ROLL_MAX');
  assert.ok(Math.abs(run(createCarveLean(), ride({ steer: 1, speed: 3 }), 2).roll - 0.55 * CARVE.ROLL_MAX) < 1e-3, 'walking pace: 55%');
});

test('carve lean: no overshoot on a step of steer', () => {
  const cl = createCarveLean();
  let peak = 0;
  for (let i = 0; i < 120; i++) peak = Math.max(peak, cl.update(1 / 60, ride({ steer: 1 })).roll);
  assert.ok(peak <= CARVE.ROLL_MAX + 1e-9, `peak ${(peak * DEG).toFixed(2)} deg`);
});

test('carve lean: a step of mode with the steer held moves the roll at most 4 deg in 1/60 s', () => {
  const modes = [{ mode: 'AIR' }, { mode: 'RIDE' }, { mode: 'GRIND', grind: { kind: 'rail', style: 'boardslide' } }, { mode: 'AIR', trick: { active: 'spin' } }, { mode: 'RIDE' }];
  const cl = createCarveLean();
  let prev = run(cl, ride({ steer: 1 }), 1).roll, worst = 0;
  for (const m of modes) for (let i = 0; i < 40; i++) { const r = cl.update(1 / 60, ride({ steer: 1, ...m })).roll; worst = Math.max(worst, Math.abs(r - prev)); prev = r; }
  assert.ok(worst * DEG <= 4, `worst step ${(worst * DEG).toFixed(2)} deg`);
});

test('carve lean: the same roll within 0.3 deg at 30 and 120 frames a second on a hard weave', () => {
  // (the spring's own frame-rate independence: both see the same steer, sampled every 1/30 s and linear between, a
  // square weave ramped edge to edge in 0.13 s; a steer that curves between two 30 fps frames is the sampling's,
  // judged with the whole rider by J23)
  const a = createCarveLean(), b = createCarveLean();
  let worst = 0;
  a.update(1 / 30, ride()); b.update(1 / 120, ride()); // (both start from a frame at steer 0)
  for (let i = 0; i < 30 * 3; i++) {
    const sq = (u) => Math.max(-1, Math.min(1, (Math.floor(u / 0.65) % 2 ? -1 : 1) * 7.5 * Math.min(u % 0.65, 0.65)));
    const s0 = sq(i / 30), s1 = sq((i + 1) / 30);
    a.update(1 / 30, ride({ steer: s1 }));
    for (let j = 1; j <= 4; j++) b.update(1 / 120, ride({ steer: s0 + (s1 - s0) * (j / 4) }));
    worst = Math.max(worst, Math.abs(a.out.roll - b.out.roll));
  }
  assert.ok(worst * DEG <= 0.3 + 1e-6, `${(worst * DEG).toFixed(3)} deg apart`);
});

test('carve lean: modes are targets (air 0.35, tricks and grabs 0, styled rails 0); a respawn resets', () => {
  assert.equal(modeShare(ride({ mode: 'AIR' })), 0.35);
  assert.equal(modeShare(ride({ mode: 'AIR', grab: true })), 0);
  assert.equal(modeShare(ride({ mode: 'GRIND', grind: { kind: 'rail', style: 'lipslide' } })), 0);
  assert.equal(modeShare(ride({ mode: 'GRIND', grind: { kind: 'tow' } })), CARVE.M.TOW);
  const cl = createCarveLean();
  run(cl, ride({ steer: 1 }), 1);
  cl.reset();
  assert.equal(cl.out.roll, 0);
  assert.ok(Math.abs(cl.update(1 / 60, ride()).roll) < 1e-9, 'starts from flat after a reset');
});
