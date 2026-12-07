// The held crouch keeps the head up (coin, 7 Dec: "the head fully flops forward when carving"). With CROUCH.ANYWHERE a
// swipe down kept down is the crouch on any snow, often for seconds through a carve; the pose animator showed it as
// WINDUP, the 76 deg fold held for a beat before a pop, and through the carve's lean the chest went flat and the head
// hung at the snow (chest to head 83 deg off vertical, the spine 59). The held crouch is now the TUCK
// (src/render/poseAnim/poses.js); the full fold stays for the pop itself (gold zone, armed, the finger's pull).
import test from 'node:test';
import assert from 'node:assert/strict';
import { POSEANIM } from '../src/config.js';
import { runScenario } from './jank.mjs';
import { POSES } from '../src/render/poseAnim/poses.js';

POSEANIM.ON = true;
const D = 180 / Math.PI;
function measure(name) {
  const fr = runScenario(name).frames.filter((f) => f.t >= 0 && f.m);
  let spine = 0, head = 0;
  for (const f of fr) {
    spine = Math.max(spine, f.m.pitch);
    const h = f.body.head, c = f.body.chest;
    head = Math.max(head, Math.atan2(Math.hypot(h[0] - c[0], h[2] - c[2]), h[1] - c[1]) * D);
  }
  return { spine, head, phases: new Set(fr.map((f) => f.pa && f.pa.ph)) };
}

test('the tuck keeps the ride\'s gaze and a torso under 45 deg; the windup keeps its fold', () => {
  const g = (p) => p.bend + p.lean + p.headP;
  assert.ok(Math.abs(g(POSES.TUCK) - g(POSES.RIDE)) < 0.02, `tuck gaze ${g(POSES.TUCK)} vs ride ${g(POSES.RIDE)}`);
  assert.ok((POSES.TUCK.bend + POSES.TUCK.lean) * D < 45);
  assert.ok((POSES.WINDUP.bend + POSES.WINDUP.lean) * D > 70);
});

test('a crouch held through a carve: the head stays up (chest to head no further over than a plain carve)', (tc) => {
  const plain = measure('carveWeave'), crouch = measure('crouchCarve');
  tc.diagnostic(`plain carve: spine ${plain.spine.toFixed(1)}, head ${plain.head.toFixed(1)}; crouched: spine ${crouch.spine.toFixed(1)}, head ${crouch.head.toFixed(1)} (was 59 / 83)`);
  assert.ok(crouch.phases.has('windup'), 'the crouch shows');
  assert.ok(crouch.head <= plain.head + 5, `crouched head ${crouch.head.toFixed(1)} deg vs plain ${plain.head.toFixed(1)}`);
  assert.ok(crouch.spine <= 45, `crouched spine ${crouch.spine.toFixed(1)} deg`);
});
