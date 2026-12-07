// Step 10: the chase camera never goes under the snow or inside a box on the three autopilot lines, and over a
// quarter pipe it holds its position and only tilts.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRider } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { createChaseCamera, overQuarter, portraitFov } from '../src/render/camera.js';
import { measure } from '../tools/camera-view.mjs';
import { snowAt, groundAt } from '../src/park/terrain.js';
import { SOLIDS } from '../src/park/solids.js';
import { LAP, gardenRider } from './garden.mjs';
import { CAMERA } from '../src/config.js';

// Park v2: today's park is the Scrap Garden (pz + G); its lines end in a tow gate as today's did via the berm.

const DT = 1 / 120;
const view = (r) => ({ ...r, heading: r.mode === 'AIR' ? Math.atan2(r.vx, r.vz) : r.heading });

function check(cam, worst) {
  const px = cam.position.x, pz = -cam.position.z, y = cam.position.y;
  const clear = y - snowAt(px, pz);
  worst.snow = Math.min(worst.snow, clear);
  worst.ground = Math.min(worst.ground, y - groundAt(px, pz));
  for (const s of SOLIDS) {
    if (px > s.px0 && px < s.px1 && pz > s.pz0 && pz < s.pz1 && y < s.top && y > s.bottom) worst.inside.push(s.id);
  }
}

for (const line of ['centre', 'left', 'right']) for (const portrait of [false, true]) {
  test(`camera stays above the snow and out of every box on the ${line} line${portrait ? ' (portrait)' : ''}`, (tc) => {
    const r = gardenRider();
    const ap = createAutopilot({ line: LAP[line], railPops: true, tricks: true });
    const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1000);
    const chase = createChaseCamera(cam);
    chase.reset(view(r));
    const worst = { snow: Infinity, ground: Infinity, inside: [] };
    let t = 0, frames = 0;
    while (t < 70 && r.stats.laps < 1) {
      r.step(DT, ap.input(r)); t += DT;
      for (const e of r.events.splice(0)) if (e.type === 'land') chase.onLand();
      if (Math.round(t / DT) % 2 === 0) { chase.update(view(r), 1 / 60, { portrait }); check(cam, worst); frames++; }
    }
    tc.diagnostic(`${line}: ${frames} frames, lowest over snow ${worst.snow.toFixed(2)} m, over snow or box top ${worst.ground.toFixed(2)} m`);
    assert.equal(r.stats.laps, 1, `${line}: lap finished`);
    assert.ok(frames > 1000);
    assert.ok(worst.snow > 0.3, `${line}: lowest clearance over the snow ${worst.snow.toFixed(2)} m`);
    assert.ok(worst.ground > 0.3, `${line}: lowest clearance over snow or box top ${worst.ground.toFixed(2)} m`);
    assert.deepEqual(worst.inside, [], `${line}: inside ${worst.inside}`);
  });
}

test('over a quarter pipe the camera holds its position and only turns to follow the rider', (tc) => {
  const r = gardenRider({ x: 36, z: 96, heading: Math.PI / 2 - 0.35 });
  r.speed = 13;
  const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1000);
  const chase = createChaseCamera(cam);
  chase.reset(view(r));
  let held = null, moved = 0, tilted = 0, n = 0, t = 0;
  const dir0 = new THREE.Vector3(), dir = new THREE.Vector3();
  while (t < 6) {
    r.step(DT, { steer: 0 }); t += DT;
    if (Math.round(t / DT) % 2) continue;
    chase.update(view(r), 1 / 60);
    if (overQuarter(r) && r.mode === 'AIR') {
      if (!held) { held = cam.position.clone(); cam.getWorldDirection(dir0); }
      moved = Math.max(moved, cam.position.distanceTo(held));
      cam.getWorldDirection(dir);
      tilted = Math.max(tilted, dir.angleTo(dir0));
      n++;
    }
  }
  tc.diagnostic(`held ${n} frames, moved ${moved.toFixed(3)} m, turned ${tilted.toFixed(2)} rad`);
  assert.ok(n > 10, `frames in the air over the quarter: ${n}`);
  assert.ok(moved < 0.05, `camera moved ${moved.toFixed(3)} m while held`);
  assert.ok(tilted > 0.05, `camera turned ${tilted.toFixed(3)} rad to follow`);
  assert.ok(cam.position.x < 47, 'the camera stays on the centre side of the lip');
});

// smooth trick animation, stage 4: the velocity lead keeps the real distance near the configured one at speed, and
// the camera follows the travel, never the board (a spin turns the rider, not the view)
test('portrait: the lead holds the camera near its distance at speed, and spins never turn the view', (tc) => {
  const r = gardenRider();
  const ap = createAutopilot({ line: LAP.centre, railPops: true, tricks: true });
  const cam = new THREE.PerspectiveCamera(74, 390 / 844, 0.1, 1000);
  const chase = createChaseCamera(cam);
  chase.reset(view(r));
  let t = 0, n = 0, sum = 0, worstTurn = 0, spun = 0, lastYaw = 0;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  while (t < 70 && r.stats.laps < 1) {
    r.step(DT, ap.input(r)); t += DT;
    r.events.splice(0);
    if (Math.round(t / DT) % 2) continue;
    chase.update(view(r), 1 / 60, { portrait: true });
    const dh = Math.hypot(cam.position.x - r.x, -cam.position.z - r.z);
    if (r.mode === 'RIDE' && r.speed > 12 && chase.state.dipT > 1 && chase.state.blend === 0 && chase.state.rail === 0 && chase.state.rise < 0.01) { sum += dh; n++; }
    if (r.mode === 'AIR') {
      worstTurn = Math.max(worstTurn, Math.abs(wrap(chase.state.yaw - Math.atan2(r.vx, r.vz))));
      spun += Math.abs(r.tricks.state.yaw - lastYaw);
    }
    lastYaw = r.tricks.state.yaw;
  }
  const mean = sum / Math.max(1, n);
  tc.diagnostic(`riding over 12 m/s: ${n} frames, mean distance ${mean.toFixed(2)} m (configured ${CAMERA.PORTRAIT.RIDE.dist}); in the air the tricks turned ${(spun * 180 / Math.PI).toFixed(0)} deg, the view at most ${(worstTurn * 180 / Math.PI).toFixed(1)} deg off the travel`);
  assert.ok(n > 200, `riding frames ${n}`);
  assert.ok(mean < CAMERA.PORTRAIT.RIDE.dist + 1, `mean riding distance ${mean.toFixed(2)} m`);
  assert.ok(spun > 2 * Math.PI, 'the lap spins');
  assert.ok(worstTurn < 0.35, `the view turned ${worstTurn.toFixed(2)} rad off the travel`);
});

// portrait view width: on a tall phone the lens is at least PORTRAIT.HFOV_MIN across, so the snow either side of
// the line ahead is in view, and the closer camera keeps the rider its size (the J13 check holds the floor)
test('portrait: the lens is at least HFOV_MIN across and shows the park wider than before', (tc) => {
  const o = measure(true), l = measure(false);
  tc.diagnostic(`portrait riding: lens ${o.ride.vfov.toFixed(0)} / ${o.ride.hfov.toFixed(0)} deg, ${o.ride.wNear.toFixed(1)} m across at the rider, ${o.ride.wFar.toFixed(1)} m 20 m on, figure ${o.ride.stand.toFixed(1)}% of the height; landscape ${l.ride.wNear.toFixed(1)} m and ${l.ride.wFar.toFixed(1)} m, figure ${l.ride.stand.toFixed(1)}%`);
  assert.ok(o.ride.hfov >= CAMERA.PORTRAIT.HFOV_MIN - 1, `riding: ${o.ride.hfov.toFixed(1)} deg across`);
  // in the air the trick framing narrows the lens a little (TRICK_FOV)
  assert.ok(o.air.hfov >= CAMERA.PORTRAIT.HFOV_MIN - 3, `air: ${o.air.hfov.toFixed(1)} deg across`);
  assert.ok(o.ride.wFar > 24, `width 20 m past the rider ${o.ride.wFar.toFixed(1)} m (was 17.7)`);
  assert.ok(o.ride.stand > 15 && o.air.standMin > 13, `figure ${o.ride.stand.toFixed(1)}%, in the air at least ${o.air.standMin.toFixed(1)}%`);
  for (const a of [0.4, 0.462, 0.75]) assert.ok(portraitFov(a) <= CAMERA.PORTRAIT.VFOV_MAX);
});

// Feel pass R2 (fun-research/FEEL_PASS_PLAN.md R2, tools/rail-camera.mjs): on a centred approach that locks, the
// rail's first 3 m are on screen, beside the rider and not behind them or the ground, 1.5 s and 1.0 s before the
// lock in at least 90% of the approaches, portrait and landscape, on the Yard and on Glacier (counted: the approaches
// with a sample that long before the lock, less rails whose first point is under the ground). Before R2: Yard
// portrait 6% and 4%, landscape 21% and 15%; Glacier portrait 63% and 54%, landscape 70% and 70%.
import { execFileSync } from 'node:child_process';
for (const map of ['junkyard', 'glacier']) {
  test(`R2 ${map}: the camera shows the rail 1.5 s and 1.0 s before the lock (90% of centred approaches)`, () => {
    assert.ok(CAMERA.RAIL_APPROACH, 'CAMERA.RAIL_APPROACH is on');
    const out = execFileSync(process.execPath, [new URL('../tools/rail-camera.mjs', import.meta.url).pathname, '--json'], { env: { ...process.env, JJ_MAP: map }, maxBuffer: 1 << 24 }).toString();
    const bad = [];
    for (const o of JSON.parse(out)) {
      console.log(`# ${o.map} ${o.portrait ? 'portrait' : 'landscape'}: ${o.locked} locks; seen at 1.5 s ${Math.round(100 * o.share['1.5'])}% of ${o.counted['1.5']}, at 1.0 s ${Math.round(100 * o.share['1'])}% of ${o.counted['1']}`);
      assert.ok(o.counted['1.5'] >= o.locked * 0.8, `${o.counted['1.5']} of ${o.locked} counted`);
      for (const ts of ['1.5', '1']) if (o.share[ts] < 0.9) bad.push(`${o.map} ${o.portrait ? 'portrait' : 'landscape'} ${ts} s: ${Math.round(100 * o.share[ts])}%`);
    }
    assert.deepEqual(bad, []);
  });
}
