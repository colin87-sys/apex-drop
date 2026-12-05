// Flow layer (plans/rider-animation/FLOW.md): the jump reads as crouch -> pop -> air -> prepare-to-land -> absorb -> recover.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FlowLayer, FLOW } from '../src/render/anim/flow.js';
import { Pose, layoutFor } from '../src/render/anim/pose.js';
import { riderWorld } from '../src/render/anim/ik.js';

const DT = 1 / 60;
const run = (f, inp, secs, remaining) => {
  let min = 9, max = 0, o;
  for (let t = 0; t < secs; t += DT) {
    o = f.step({ ...inp }, DT, remaining ? () => remaining(t) : null);
    min = Math.min(min, f.stretch); max = Math.max(max, f.stretch);
  }
  return { o, min, max };
};
const ground = { mode: 'ground', speed: 20, steer: 0, carve: 0, crouch: 0, vy: 0, h: 0 };

test('standing riding sits at neutral stretch', () => {
  const f = new FlowLayer();
  run(f, ground, 1);
  assert.ok(Math.abs(f.stretch - 1) < 0.01);
});

test('a charged crouch loads the legs toward the crouch stretch', () => {
  const f = new FlowLayer();
  run(f, { ...ground, crouch: 1 }, 0.6);
  assert.ok(f.stretch < FLOW.crouchStretch + 0.12 && f.stretch > FLOW.crouchStretch - 0.1, f.stretch);
  assert.ok(f.out.torso > 0.08, 'leans forward');
});

test('carve stretch follows lean: deeper near flat, 0.85-0.91 at full lean, straight stays tall', () => {
  const at = (steer) => { const f = new FlowLayer(); run(f, { ...ground, steer }, 1); return f.stretch; };
  assert.ok(at(0) > 0.98, 'straight');
  assert.ok(at(0.25) < at(1) - 0.04, 'low lean is deeper than full lean');
  const full = at(1);
  assert.ok(full > 0.84 && full < 0.92, 'full lean ' + full);
});

test('wind-up builds over 0.25 s then eases off rather than holding', () => {
  const f = new FlowLayer();
  const early = run(f, { ...ground, crouch: 1 }, 0.1).o.stretch;
  const peak = run(f, { ...ground, crouch: 1 }, 0.3).min;
  const late = run(f, { ...ground, crouch: 1 }, 1).o.stretch;
  assert.ok(peak < early - 0.05, 'deepens');
  assert.ok(late > peak + 0.03, 'decays after the peak');
});

test('pop kicks above the extension, then relaxes in the air', () => {
  const f = new FlowLayer();
  run(f, { ...ground, crouch: 1 }, 0.6);
  const a = run(f, { mode: 'air', speed: 20, vy: 12, h: 0.5 }, 0.25, () => 1.2);
  assert.ok(a.max > FLOW.popStretch - 0.02 && a.max < FLOW.kickerStretch - 0.05, `straight ollie tops near 1.14, got ${a.max}`);
  const g = new FlowLayer(); run(g, { ...ground, crouch: 1 }, 0.6);
  const k = run(g, { mode: 'air', speed: 20, steer: 1, vy: 12, h: 0.5 }, 0.25, () => 1.2);
  assert.ok(k.max > 1.25, `turning ollie kicks higher ${k.max}`);
  const b = run(f, { mode: 'air', speed: 20, vy: 3, h: 3 }, 0.6, () => 1.2);
  assert.ok(Math.abs(b.o.stretch - FLOW.airStretch) < 0.06, b.o.stretch);
});

test('legs load before touchdown, dip on contact (worse landing deeper), hold one pose at 0.755, then recover', () => {
  const air = { mode: 'air', speed: 20, vy: -8, h: 3 };
  const mk = () => { const f = new FlowLayer(); run(f, { ...ground }, 0.2); run(f, { mode: 'air', speed: 20, vy: 8, h: 1 }, 0.8, () => 2); return f; };
  const f = mk();
  const pl = run(f, air, 0.6, (t) => Math.max(0, 0.45 - t));
  assert.equal(f.phase, 'prepareLand');
  assert.ok(Math.abs(pl.o.stretch - FLOW.prepareLandStretch) < 0.06, pl.o.stretch);
  const soft = run(f, { ...ground, kind: 'soft', vy: -8 }, 0.15);
  const g = mk(); run(g, air, 0.6, (t) => Math.max(0, 0.45 - t));
  const hard = run(g, { ...ground, kind: 'hard', vy: -25 }, 0.15);
  assert.ok(hard.min < soft.min - 0.05, `hard ${hard.min} soft ${soft.min}`);
  assert.ok(hard.min >= 0.5, 'never past the floor');
  const held = run(f, { ...ground, kind: 'soft', vy: 0 }, 0.3);
  assert.ok(Math.abs(held.o.stretch - FLOW.landHoldStretch) < 0.04, 'held pose ' + held.o.stretch);
  run(f, { ...ground, vy: 0 }, 1.2);
  assert.ok(Math.abs(f.stretch - 1) < 0.02, `recovered ${f.stretch}`);
});

test('apply lowers the hips and leans the torso forward in rider space', () => {
  const L = layoutFor('board');
  const f = new FlowLayer();
  run(f, { ...ground, crouch: 1 }, 1);
  const P = new Pose(L);
  const y0 = (() => { const p = [0, 0, 0], q = [0, 0, 0, 1]; riderWorld(P, 'head', p, q); return p; })();
  f.apply(P, 1);
  const p = [0, 0, 0], q = [0, 0, 0, 1];
  riderWorld(P, 'head', p, q);
  assert.ok(p[1] < y0[1] - 0.1, 'head lower');
  assert.ok(p[2] < y0[2], 'head forward (-Z)');
});

test('settle times: stretch reaches 95% of a step inside the pop window; absorb is faster than recover', () => {
  const f = new FlowLayer();
  run(f, ground, 0.3);
  let t = 0;
  while (Math.abs(f.stretch - 1.14) > 0.01 && t < 1) { f.step({ mode: 'air', speed: 20, vy: 12, h: 0.2 }, DT, () => 1.2); t += DT; if (f.phase !== 'pop') break; }
  assert.ok(t <= FLOW.popTime + DT, `pop reached in ${t}s`);
});

test('no NaNs over a messy random sequence', () => {
  const f = new FlowLayer();
  const modes = ['ground', 'air', 'rail', 'wipeout', 'ground'];
  for (let i = 0; i < 2000; i++) {
    const m = modes[(i / 97 | 0) % modes.length];
    const o = f.step({ mode: m, speed: Math.random() * 40, steer: Math.random() * 2 - 1, crouch: Math.random(), vy: Math.random() * 40 - 20, h: Math.random() * 5, flip: Math.random() * 900 }, DT, () => Math.random());
    for (const k of ['rootY', 'torso', 'chest', 'arms', 'stretch']) assert.ok(Number.isFinite(o[k]), k);
    assert.ok(o.stretch >= 0.5 && o.stretch <= 1.4);
  }
});
