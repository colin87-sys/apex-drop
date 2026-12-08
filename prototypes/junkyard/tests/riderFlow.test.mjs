// The flow layer's rows (FABLE-FLOW-LAYER-PORT-PLAN 3.3): J27 to J33 on the flow windows of tests/jank.mjs. Each row
// belongs to the stage that makes it hard (FLOW_METRICS[].stage: F2 the landing, F3 the pop); a later stage's row is
// measured and reported as a todo, so the numbers of "today" show in the diagnostics. J26 (the body is where the
// layer says) and J32 (the gates) need the layer itself and come with it (stage F1 and F2).
import test from 'node:test';
import assert from 'node:assert/strict';
import { flowVerdicts, FLOW_METRICS } from './jank.mjs';
import { POSEANIM as _POSEANIM } from '../src/config.js';
// rider animation overhaul: these rows measure the old clip animator and its layers (still shown by ANIM: OLD and wherever
// the pose animator falls back); the pose animator has its own gates in tests/poseAnim.test.mjs
_POSEANIM.ON = false;

export const FLOW_DONE = 5;
const v = flowVerdicts();
for (const M of FLOW_METRICS) {
  const todo = M.stage > FLOW_DONE ? `stage F${M.stage} of the flow layer port` : false;
  test(`flow ${M.id}: ${M.what}`, { todo }, (tc) => {
    tc.diagnostic(v[M.id].text);
    assert.ok(v[M.id].ok, `${M.id}: ${v[M.id].text} (pass ${M.limit})`);
  });
}

// ---- J32: the gates (plan 2.4). On a rail, a wall ride, a lip stall, a knockback and a full grab hold the layer owns
// nothing (own under 0.02), and the pose is within 0.5 cm of the flag-off run: the stance clips own the body there. Hard
// from F1 on (and it stays hard: every later stage must keep these gates shut).
import { runScenario } from './jank.mjs';
import { FLOWLAYER } from '../src/config.js';
import { createRiderAnim, riderState } from '../src/render/riderAnim.js';
import { createRider } from '../src/sim/rider.js';
import { SPAWN } from '../src/park/zones.js';

const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function both(name) {
  const on = FLOWLAYER.ON;
  FLOWLAYER.ON = true; const a = runScenario(name, { fps: 60 });
  FLOWLAYER.ON = false; const b = runScenario(name, { fps: 60 });
  FLOWLAYER.ON = on;
  return [a, b];
}
for (const [name, mode, settle] of [['rail', 'GRIND', 0.5], ['railCarve', 'GRIND', 0.5], ['railStance', 'GRIND', 0.5]]) {
  test(`flow J32: on ${name} the layer owns nothing and the pose is the flag-off run's`, () => {
    const [A, B] = both(name);
    assert.equal(A.frames.length, B.frames.length);
    let n = 0, own = 0, move = 0, prevMode = null, since = 0;
    for (let i = 0; i < A.frames.length; i++) {
      const f = A.frames[i];
      since = f.mode === prevMode ? since + f.dt : 0; prevMode = f.mode;
      if (f.mode !== mode || since < settle) continue;
      n++; own = Math.max(own, f.flow ? f.flow.own : 0);
      for (const k of ['hips', 'chest', 'head', 'handL', 'handR', 'kneeL', 'kneeR']) move = Math.max(move, dist3(f.body[k], B.frames[i].body[k]) * 100);
    }
    assert.ok(n > 20, `${n} frames on the rail`);
    assert.ok(own < 0.02, `own ${own}`);
    assert.ok(move <= 0.5, `${move.toFixed(2)} cm from the flag-off run`);
  });
}
function drive(mut, frames, setup) {
  const anim = createRiderAnim(), r = createRider({ spawn: SPAWN });
  if (setup) setup(anim);
  const s = riderState(r);
  mut(s);
  for (let i = 0; i < frames; i++) anim.update(1 / 60, s);
  return anim.flow;
}
test('flow J32: a lip stall, a handplant, a press, a pause and the tow own nothing', () => {
  assert.ok(drive((s) => { s.lip = { kind: 'stall', end: 'tail', side: 1 }; }, 60).own < 0.02, 'lip stall');
  assert.ok(drive((s) => { s.lip = { kind: 'plant', end: 'tail', side: 1 }; }, 60).own < 0.02, 'handplant');
  assert.ok(drive((s) => { s.press = true; s.pressEnd = 'tail'; }, 60).own < 0.02, 'press');
  assert.ok(drive((s) => { s.paused = true; }, 60).own < 0.02, 'pause');
  assert.ok(drive((s) => { s.mode = 'GRIND'; s.grind = { kind: 'tow' }; }, 60).own < 0.02, 'tow');
  assert.ok(drive((s) => { s.mode = 'GRIND'; s.grind = { kind: 'rail', style: 'boardslide' }; }, 60).own < 0.02, 'rail');
  assert.ok(drive((s) => { s.mode = 'GRIND'; s.grind = { kind: 'rail', style: '5050', shape: 'wall' }; }, 60).own < 0.02, 'wall ride');
});
test('flow J32: a knockback keeps the layer off for its 0.7 s, a stagger for 0.2 s, and it comes back after', () => {
  const k = (frames, ev) => drive(() => {}, frames, (a) => a.event(ev));
  assert.ok(k(40, { type: 'smack', knockback: true }).own < 0.02, 'knockback at 0.67 s');
  assert.ok(k(120, { type: 'smack', knockback: true }).own > 0.9, 'back after');
  assert.ok(k(120, { type: 'smack' }).own > 0.95, 'stagger over');
});
test('flow J32: a full grab hold owns nothing: the grab body shapes move the hips and the board up to 0.3 m', () => {
  const run = runScenario('plainMethod', { fps: 60 });
  let own = 0, n = 0;
  // (from 0.9 s after the hand is at full reach: the body shape and the ownership each follow on their own spring)
  let full = null;
  for (const f of run.frames) {
    if (f.mode !== 'AIR') { full = null; continue; }
    if (Math.max(f.rL, f.rR) >= 0.99) full ??= f.t; else full = null;
    if (full !== null && f.t - full > 0.9 && f.t < 2.1) { n++; own = Math.max(own, f.flow.own); }
  }
  assert.ok(n > 5, `${n} frames at full grab`);
  assert.ok(own < 0.02, `own ${own}`);
});
