// Camera feel harness (tools/camera-feel.mjs): the chase camera over the first 60 s of the main line, portrait and
// landscape. Today these are guard rails (the figure stays framed, the camera stays calm, the lens breathes with
// the speed); the feel plan's targets tighten them as each camera behaviour lands.
import test from 'node:test';
import assert from 'node:assert/strict';
import { feelRun, table, applyOverrides } from '../tools/camera-feel.mjs';
import { CAMERA } from '../src/config.js';

const runs = [true, false].map((portrait) => feelRun({ line: 'main', seconds: 60, portrait, trace: true }));

test('camera feel: the figure stays framed and the camera stays calm (portrait and landscape)', (tc) => {
  tc.diagnostic('\n' + table(runs.map((r) => ({ ...r, rows: undefined })), ['portrait', 'landscape']));
  for (const o of runs) {
    const tag = o.portrait ? 'portrait' : 'landscape';
    assert.ok(o.frames > 3000 && o.land.n > 10, `${tag}: ${o.frames} frames, ${o.land.n} landings`);
    assert.ok(Math.abs(o.frame.meanX) < 0.15, `${tag}: figure mean across ${o.frame.meanX.toFixed(2)}`);
    assert.ok(o.frame.meanY > -0.6 && o.frame.meanY < 0.2, `${tag}: figure mean up ${o.frame.meanY.toFixed(2)}`);
    assert.ok(o.frame.sdX < 0.3 && o.frame.sdY < 0.3, `${tag}: figure spread ${o.frame.sdX.toFixed(2)} / ${o.frame.sdY.toFixed(2)}`);
    assert.ok(o.breathe.fovSpeedCorr > 0.5, `${tag}: lens follows the speed (corr ${o.breathe.fovSpeedCorr.toFixed(2)})`);
    assert.ok(o.smooth.p99AngA < 40, `${tag}: p99 angular acceleration ${o.smooth.p99AngA.toFixed(1)} rad/s^2`);
    assert.ok(o.roll.allMaxDeg < 15, `${tag}: roll at most ${o.roll.allMaxDeg.toFixed(1)} deg`);
  }
});

test('camera feel: overrides apply for one run and are undone', () => {
  const before = CAMERA.POS_HALF_LIFE, beforeP = CAMERA.PORTRAIT.RIDE.dist;
  const undo = applyOverrides(CAMERA, { POS_HALF_LIFE: 0.5, PORTRAIT: { RIDE: { dist: 9 } } });
  assert.equal(CAMERA.POS_HALF_LIFE, 0.5); assert.equal(CAMERA.PORTRAIT.RIDE.dist, 9); assert.equal(CAMERA.PORTRAIT.RIDE.height, 2.0);
  undo();
  assert.equal(CAMERA.POS_HALF_LIFE, before); assert.equal(CAMERA.PORTRAIT.RIDE.dist, beforeP);
  const base = feelRun({ line: 'main', seconds: 15, portrait: true });
  const far = feelRun({ line: 'main', seconds: 15, portrait: true, set: { PORTRAIT: { RIDE: { dist: 6 } } } });
  assert.equal(CAMERA.PORTRAIT.RIDE.dist, beforeP);
  assert.ok(far.breathe.dist[1] > base.breathe.dist[1] + 1.5, `override moved the camera back (${far.breathe.dist[1].toFixed(2)} m, was ${base.breathe.dist[1].toFixed(2)} m)`);
});
