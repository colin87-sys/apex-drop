// J52 (FABLE-TRICK-JUMP-LANDING-ANIMATION-PLAN 6.3): the gates stay shut. On a rail, a wall ride, the tow, a lip stall or handplant, a
// press, a pause and through a knockback the trick layer's outputs are neutral (phase 'off') and the pose is within 0.5 cm of the
// flag-off run's. Hard from T1 on, and every later stage must keep it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runScenario } from './jank.mjs';
import { TRICKLAYER } from '../src/config.js';
import { createRiderAnim, riderState } from '../src/render/riderAnim.js';
import { createRider } from '../src/sim/rider.js';
import { SPAWN } from '../src/park/zones.js';

const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function both(name) {
  const on = TRICKLAYER.ON;
  TRICKLAYER.ON = true; const a = runScenario(name, { fps: 60 });
  TRICKLAYER.ON = false; const b = runScenario(name, { fps: 60 });
  TRICKLAYER.ON = on;
  return [a, b];
}
for (const name of ['rail', 'railCarve', 'railStance']) {
  test(`trick J52: on ${name} the trick layer is off and the pose is the flag-off run's`, () => {
    const [A, B] = both(name);
    assert.equal(A.frames.length, B.frames.length);
    let n = 0, move = 0, live = 0, prevMode = null, since = 0, seenAir = false;
    for (let i = 0; i < A.frames.length; i++) {
      const f = A.frames[i];
      since = f.mode === prevMode ? since + f.dt : 0; prevMode = f.mode;
      // (from T3 the layer reaches for the snow in a long air before the rail and lands it: that part is the stage's own; the gate is
      // the pose on the rail itself, from 0.5 s after the grab on, and the ground before the first air)
      if (f.mode === 'AIR') seenAir = true;
      if (f.mode === 'GRIND' && since >= 0.5) for (const k of ['hips', 'chest', 'head', 'handL', 'handR', 'kneeL', 'kneeR']) move = Math.max(move, dist3(f.body[k], B.frames[i].body[k]) * 100);
      if (f.mode !== 'GRIND' || since < 0.5) continue;
      n++; if (f.trick && f.trick.phase !== 'off') live++;
    }
    assert.ok(n > 20, `${n} frames on the rail`);
    assert.equal(live, 0, `${live} frames with the trick layer not off`);
    assert.ok(move <= 0.5, `${move.toFixed(2)} cm from the flag-off run`);
  });
}
test("trick J52: the pipe's wall take-off window is the flag-off run's (the layer gives nothing before a trick starts)", () => {
  const [A, B] = both('pipeCarve');
  let move = 0;
  for (let i = 0; i < A.frames.length; i++) { if (A.frames[i].mode === 'AIR') break; for (const k of ['hips', 'chest', 'head', 'handL', 'handR', 'kneeL', 'kneeR']) move = Math.max(move, dist3(A.frames[i].body[k], B.frames[i].body[k]) * 100); }
  assert.ok(move <= 0.5, `${move.toFixed(2)} cm`);
});
function drive(mut, frames, setup) {
  const anim = createRiderAnim(), r = createRider({ spawn: SPAWN });
  if (setup) setup(anim);
  const s = riderState(r);
  mut(s);
  for (let i = 0; i < frames; i++) anim.update(1 / 60, s);
  return anim.trick;
}
test('trick J52: a lip stall, a handplant, a press, a pause, the tow and a rail are off', () => {
  assert.equal(drive((s) => { s.lip = { kind: 'stall', end: 'tail', side: 1 }; }, 60).phase, 'off', 'lip stall');
  assert.equal(drive((s) => { s.lip = { kind: 'plant', end: 'tail', side: 1 }; }, 60).phase, 'off', 'handplant');
  assert.equal(drive((s) => { s.press = true; s.pressEnd = 'tail'; }, 60).phase, 'off', 'press');
  assert.equal(drive((s) => { s.paused = true; }, 60).phase, 'off', 'pause');
  assert.equal(drive((s) => { s.mode = 'GRIND'; s.grind = { kind: 'tow' }; }, 60).phase, 'off', 'tow');
  assert.equal(drive((s) => { s.mode = 'GRIND'; s.grind = { kind: 'rail', style: 'boardslide' }; }, 60).phase, 'off', 'rail');
});
test('trick J52: a knockback keeps the layer off for its 0.7 s and it comes back after', () => {
  const k = (frames) => drive(() => {}, frames, (a) => a.event({ type: 'smack', knockback: true }));
  assert.equal(k(40).phase, 'off', 'knockback at 0.67 s');
  assert.notEqual(k(120).phase, 'off', 'back after');
});
