// Feel plan F0 to F2 (junkyard-proto/v2-feel/FABLE-FEEL-AND-CAMERA-PLAN.md 5.1): the flow camera measured the way the
// plan measured the reference video, on the main line with the autopilot, both orientations (tools/feel-report.mjs).
// Each metric asserts the plan's target band; the arcade profile (?feel=arcade) must still be today's camera.
// M8 (the view never still) waits for the phone test of F3; M10 (idle arcs) is tests/flowMotion.test.mjs; M11 (steering softness) waits for F5.
import test from 'node:test';
import assert from 'node:assert/strict';
import { feel, report, TARGETS } from '../tools/feel-report.mjs';
import { CAMERA, FEEL } from '../src/config.js';

const land = feel({ portrait: false }), port = feel({ portrait: true });
const arcade = feel({ portrait: false, profile: 'arcade' });
const T = TARGETS;
const inBand = (v, [a, b]) => v >= a && v <= b;

test('feel report (calm against arcade)', (tc) => {
  tc.diagnostic('\n' + report([land, port, arcade], ['landscape calm', 'portrait calm', 'landscape arcade']));
  assert.equal(FEEL.PROFILE, 'calm', 'calm is the default profile');
  assert.equal(CAMERA.FLOW.ON, true);
  assert.ok(land.bigAirs >= 6 && land.landings > 40, `${land.bigAirs} big airs, ${land.landings} landings`);
});

for (const [name, m] of [['landscape', land], ['portrait', port]]) {
  test(`M1 ${name}: the view pitch follows the slope (${T.M1.what})`, () => assert.ok(inBand(m.M1, T.M1.target), `${m.M1.toFixed(1)} deg`));
  test(`M3 ${name}: the rider sits high enough to see the next thing (${T.M3.what})`, () => {
    assert.ok(inBand(m.M3.median, name === 'portrait' ? [60, 70] : T.M3.target), `median ${m.M3.median.toFixed(1)}%`);
    assert.ok(m.M3.p90 < T.M3.p90, `p90 ${m.M3.p90.toFixed(1)}%`);
  });
  test(`M4 ${name}: the camera never scrapes the snow (${T.M4.what})`, () => {
    assert.ok(m.M4.lowest >= T.M4.target[0] - 0.005, `lowest ${m.M4.lowest.toFixed(2)} m`);
    assert.ok(m.M4.share06 < T.M4.share, `${(m.M4.share06 * 100).toFixed(2)}% of frames at 0.6 m or less`);
  });
  test(`M5 ${name}: the distance breathes with the speed (${T.M5.what})`, () => assert.ok(inBand(m.M5, T.M5.target), `${m.M5.toFixed(2)}`));
  test(`M6 ${name}: a big landing drops the rider in the frame, and the camera lets go after (${T.M6.what})`, () => {
    assert.ok(m.M6.drop >= T.M6.drop, `drop ${m.M6.drop.toFixed(1)} %H`);
    assert.ok(inBand(m.M6.tPeak, T.M6.tPeak), `peak at +${m.M6.tPeak.toFixed(2)} s`);
    assert.ok(m.M6.ratio >= T.M6.ratio, `figure before / after ${m.M6.ratio.toFixed(2)}`);
  });
  test(`M7 ${name}: no shake at touchdown (${T.M7.what})`, () => {
    assert.ok(m.M7.jitter < T.M7.jitter, `jitter ${m.M7.jitter.toFixed(2)} %H`);
    assert.ok(m.M7.roll < 0.05, `roll ${m.M7.roll.toFixed(2)} deg`);
  });
  test(`M9 ${name}: the view follows a carve quickly (${T.M9.what})`, () => assert.ok(inBand(m.M9.lag, T.M9.target) && m.M9.corr > 0.95, `${m.M9.lag.toFixed(2)} s (corr ${m.M9.corr.toFixed(2)})`));
  test(`M12 ${name}: the view is no jerkier than the video's (${T.M12.what})`, () => assert.ok(inBand(m.M12, T.M12.target), `${m.M12.toFixed(0)} %H/s^2`));
}

test(`M2 landscape: the sky opens at the lip (${T.M2.what})`, () => assert.ok(land.M2 >= T.M2.target[0], `${land.M2.toFixed(1)} %H`));

test('arcade profile: still the camera from before the plan (shake, fixed pitch, slow yaw)', () => {
  assert.equal(CAMERA.FLOW.ON, true, 'the profile is put back after the run');
  assert.ok(arcade.M1 > 10, `pitch minus travel ${arcade.M1.toFixed(1)} deg`);
  assert.ok(arcade.M7.roll > 0.5, `landing shake roll ${arcade.M7.roll.toFixed(2)} deg`);
  assert.ok(arcade.M9.lag > 0.4, `yaw lag ${arcade.M9.lag.toFixed(2)} s`);
});

test('a long render frame (dt 0.25 s, as main.js allows) cannot blow up the landing sink spring', async () => {
  const THREE = await import('three');
  const { createChaseCamera } = await import('../src/render/camera.js');
  const { createRider } = await import('../src/sim/rider.js');
  const { SPAWN } = await import('../src/park/zones.js');
  const r = createRider({ spawn: SPAWN });
  const c = createChaseCamera(new THREE.PerspectiveCamera(60, 2, 0.3, 5000));
  c.reset(r); c.onLand(10);
  let mx = 0;
  for (let i = 0; i < 20; i++) { c.update(r, 0.25); mx = Math.max(mx, Math.abs(c.state.sink)); }
  assert.ok(mx < 1.5 && Math.abs(c.state.sink) < 0.01, `sink peaked at ${mx.toFixed(2)} m, ended at ${c.state.sink.toFixed(3)} m`);
});
