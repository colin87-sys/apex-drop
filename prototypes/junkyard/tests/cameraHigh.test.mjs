// The high chase camera option (CAMERA.HIGH, off by default): with it off the camera is exactly the standard one;
// with it on, in portrait, the horizon sits in the top half of the screen, the rider stays on screen, and the camera
// never goes under the snow. On the centre line of the Scrap Garden, the autopilot riding.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createAutopilot } from '../src/sim/autopilot.js';
import { createChaseCamera, portraitFov } from '../src/render/camera.js';
import { snowAt } from '../src/park/terrain.js';
import { LAP, gardenRider } from './garden.mjs';
import { CAMERA } from '../src/config.js';

const DT = 1 / 120;
const view = (r) => ({ ...r, heading: r.mode === 'AIR' ? Math.atan2(r.vx, r.vz) : r.heading });

function ride(on, portrait, each) {
  const was = CAMERA.HIGH.ON;
  CAMERA.HIGH.ON = on;
  try {
    const r = gardenRider();
    const ap = createAutopilot({ line: LAP.centre, railPops: true, tricks: true });
    const aspect = portrait ? 390 / 844 : 844 / 390;
    const cam = new THREE.PerspectiveCamera(portrait ? portraitFov(aspect) : 58, aspect, 0.1, 1000);
    const chase = createChaseCamera(cam);
    chase.reset(view(r));
    let t = 0;
    while (t < 40) {
      r.step(DT, ap.input(r)); t += DT;
      for (const e of r.events.splice(0)) if (e.type === 'land') chase.onLand();
      if (Math.round(t / DT) % 2 === 0) { chase.update(view(r), 1 / 60, { portrait }); cam.updateMatrixWorld(); each(cam, r, t); }
    }
  } finally { CAMERA.HIGH.ON = was; }
}

test('high camera is off by default', () => assert.equal(CAMERA.HIGH.ON, false));

test('with the option off its values change nothing (the standard camera)', () => {
  const a = [], b = [];
  ride(false, true, (c) => a.push(c.position.toArray().concat(c.quaternion.toArray())));
  const keep = { ...CAMERA.HIGH };
  Object.assign(CAMERA.HIGH, { DIST_K: 3, RISE: 9, HORIZON: 0.9, RIDER_LOW: 0.1 });
  try { ride(false, true, (c) => b.push(c.position.toArray().concat(c.quaternion.toArray()))); } finally { Object.assign(CAMERA.HIGH, keep); }
  assert.ok(a.length > 1000);
  assert.deepEqual(a, b);
});

test('portrait: the horizon is in the upper half, the rider on screen, the camera over the snow', (tc) => {
  const hor = [], rid = [];
  let low = Infinity;
  const v = new THREE.Vector3(), dir = new THREE.Vector3();
  ride(true, true, (c, r, t) => {
    if (t < 3 || r.mode === 'GRIND') return;
    // the level line straight ahead: a far point at the camera's height along the view's heading
    c.getWorldDirection(dir); dir.y = 0; dir.normalize();
    v.copy(c.position).addScaledVector(dir, 5000).project(c); hor.push(v.y);
    v.set(r.x, r.y + 0.9, -r.z).project(c); rid.push({ x: v.x, y: v.y });
    low = Math.min(low, c.position.y - snowAt(c.position.x, -c.position.z));
  });
  hor.sort((a, b) => a - b); const med = hor[hor.length >> 1];
  const worstRider = rid.reduce((m, p) => Math.max(m, Math.abs(p.x), Math.abs(p.y)), 0);
  tc.diagnostic(`horizon NDC y median ${med.toFixed(2)} (p10 ${hor[Math.floor(hor.length * 0.1)].toFixed(2)}); rider worst |NDC| ${worstRider.toFixed(2)}; lowest over snow ${low.toFixed(2)} m`);
  assert.ok(med > 0.15 && med < 0.6, `horizon median ${med}`);
  assert.ok(worstRider < 0.95, `rider off screen ${worstRider}`);
  assert.ok(low > 0.3, `camera under the snow ${low}`);
});

test('glacier only: on another map (high: false) the option changes nothing', () => {
  const a = [], b = [];
  const once = (on, out) => {
    CAMERA.HIGH.ON = on;
    try {
      const r = gardenRider(), ap = createAutopilot({ line: LAP.centre, railPops: true, tricks: true });
      const cam = new THREE.PerspectiveCamera(60, 390 / 844, 0.1, 1000), chase = createChaseCamera(cam, { high: false });
      chase.reset(view(r));
      for (let t = 0; t < 15; t += DT) { r.step(DT, ap.input(r)); chase.update(view(r), DT, { portrait: true }); out.push(cam.position.toArray().concat(cam.quaternion.toArray())); }
    } finally { CAMERA.HIGH.ON = false; }
  };
  once(false, a); once(true, b);
  assert.deepEqual(a, b);
  assert.deepEqual(CAMERA.HIGH.MAPS, ['glacier']);
});
