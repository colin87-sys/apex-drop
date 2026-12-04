// Air plan L2 (FABLE-AIR-CONTROLS-AND-LANDING-PLAN 2.3, 9.2): the landing ring on the ground.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createLandRing, ringRadius, bandWidth, ringLead, ringShown } from '../src/render/landRing.js';
import { LANDING } from '../src/config.js';

const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;
const lv = (o = {}) => ({ left: 0.3, T: 1.5, W: 0.13, arm: 0.26, lead: ringLead(1.5), x: 0, z: 20, y: 0, rail: false, hit: false, touched: false, ...o });

test('L2: the lead is clamp(0.3 T, 0.45, 0.6); the white ring grows from 0.35 R to R; the band is as long as the window', () => {
  assert.equal(ringLead(0.8), 0.45);
  assert.ok(near(ringLead(1.8), 0.54));
  assert.equal(ringLead(4), 0.6);
  const R = 1.6, lead = 0.6;
  assert.ok(near(ringRadius(lead, lead, R), 0.35 * R));
  assert.ok(near(ringRadius(0, lead, R), R));
  // the white ring reaches the band's inner edge exactly when the window opens (left = W)
  for (const W of [0.11, 0.14, 0.18]) assert.ok(near(ringRadius(W, lead, R), R - bandWidth(R, W, lead)), `W ${W}`);
  // the plan's numbers: a 0.22 m band at R 1.6, lead 0.6 is W 0.127 s
  assert.ok(near(bandWidth(1.6, 0.127, 0.6), 0.22, 0.001));
});

test('L2: no ring under RING_MIN_AIR, before the lead, after the landing touch, or for a smack', () => {
  assert.equal(ringShown(lv()), true);
  assert.equal(ringShown(lv({ T: LANDING.RING_MIN_AIR - 0.01 })), false, 'short air');
  assert.equal(ringShown(lv({ left: 0.9 })), false, 'before the lead');
  assert.equal(ringShown(lv({ touched: true })), false, 'the landing touch was made');
  assert.equal(ringShown(lv({ hit: true })), false, 'a smack ahead');
  assert.equal(ringShown(null), false);
});

test('L2: drawn on the ground when in view; the rider ring (fallback) when off screen, behind the camera or hidden by terrain', () => {
  const scene = new THREE.Scene();
  const ring = createLandRing(scene);
  const cam = new THREE.PerspectiveCamera(58, 844 / 390, 0.1, 500);
  // the camera behind and above the rider, looking down the hill (sim +z is three's -z)
  cam.position.set(0, 4, 0); cam.lookAt(0, 0, -20); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const flat = () => 0;
  let r = ring.update(lv({ z: 14 }), { camera: cam, groundAt: flat });
  assert.deepEqual(r, { shown: true, fallback: false });
  assert.equal(ring.mesh.visible, true);
  ring.update(null, { camera: cam, groundAt: flat, dt: 1 });
  r = ring.update(lv({ z: -14 }), { camera: cam, groundAt: flat }); // behind the camera
  assert.equal(r.fallback, true);
  ring.update(null, { camera: cam, groundAt: flat, dt: 1 });
  r = ring.update(lv({ x: 60, z: 14 }), { camera: cam, groundAt: flat }); // off to the side
  assert.equal(r.fallback, true);
  ring.update(null, { camera: cam, groundAt: flat, dt: 1 });
  r = ring.update(lv({ z: 120 }), { camera: cam, groundAt: flat }); // far away: under RING_MIN_PX wide
  assert.equal(r.fallback, true);
  ring.update(null, { camera: cam, groundAt: flat, dt: 1 });
  const knuckle = (x, z) => (z > 8 && z < 11 ? 3.5 : 0); // a ridge between the camera and the landing
  r = ring.update(lv({ z: 16 }), { camera: cam, groundAt: knuckle });
  assert.equal(r.fallback, true, 'hidden behind terrain');
  ring.update(null, { camera: cam, groundAt: flat, dt: 1 });
  // a short air shows neither
  r = ring.update(lv({ z: 14, T: 0.6 }), { camera: cam, groundAt: flat });
  assert.deepEqual(r, { shown: false, fallback: false });
  assert.equal(ring.mesh.visible, false);
});

test('L2: a STOMP bursts the ring gold and it is gone; RING_STYLE rider draws only the fallback', () => {
  const scene = new THREE.Scene();
  const ring = createLandRing(scene);
  const cam = new THREE.PerspectiveCamera(58, 844 / 390, 0.1, 500);
  cam.position.set(0, 4, 0); cam.lookAt(0, 0, -20); cam.updateMatrixWorld();
  ring.update(lv({ z: 14 }), { camera: cam, groundAt: () => 0 });
  ring.flash('STOMPED');
  let r = ring.update(lv({ z: 14, touched: true }), { camera: cam, groundAt: () => 0, dt: 0.1 });
  assert.equal(r.shown, true, 'the burst plays');
  ring.update(lv({ z: 14, touched: true }), { camera: cam, groundAt: () => 0, dt: 0.25 });
  r = ring.update(lv({ z: 14, touched: true }), { camera: cam, groundAt: () => 0, dt: 0.1 });
  assert.equal(r.shown, false); assert.equal(ring.mesh.visible, false);
  const was = LANDING.RING_STYLE;
  LANDING.RING_STYLE = 'rider';
  try { assert.deepEqual(ring.update(lv({ z: 14 }), { camera: cam, groundAt: () => 0 }), { shown: false, fallback: true }); } finally { LANDING.RING_STYLE = was; }
});
