// Step 10: the chase camera never goes under the snow or inside a box on the three autopilot lines, and over a
// quarter pipe it holds its position and only tilts.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRider } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { createChaseCamera, overQuarter } from '../src/render/camera.js';
import { snowAt, groundAt } from '../src/park/terrain.js';
import { SOLIDS } from '../src/park/solids.js';
import { LAP, gardenRider } from './garden.mjs';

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

for (const line of ['centre', 'left', 'right']) {
  test(`camera stays above the snow and out of every box on the ${line} line`, (tc) => {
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
      if (Math.round(t / DT) % 2 === 0) { chase.update(view(r), 1 / 60); check(cam, worst); frames++; }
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
