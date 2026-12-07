// The toy riders and the new animator are the default; ?anim=1 and ?toy=0 opt out, and stale pre-default
// localStorage values never pin a player to the old rider.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { animVersion, ANIM_OPT_OUT_KEY, TOY_OPT_OUT_KEY } from '../src/render/anim/flags.js';
import { ToyRiderController } from '../src/render/toy/toyController.js';

function memStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
}

function withPage(search, store, fn) {
  const prevLoc = Object.getOwnPropertyDescriptor(globalThis, 'location');
  const prevLs = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'location', { value: { search }, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true });
  try {
    return fn();
  } finally {
    if (prevLoc) Object.defineProperty(globalThis, 'location', prevLoc); else delete globalThis.location;
    if (prevLs) Object.defineProperty(globalThis, 'localStorage', prevLs); else delete globalThis.localStorage;
  }
}

test('rider defaults: the new animator is on with no flags', () => {
  assert.equal(withPage('', memStorage(), animVersion), 2);
});

test('rider defaults: ?anim=1 opts out and is remembered until ?anim=2', () => {
  const s = memStorage();
  assert.equal(withPage('?anim=1', s, animVersion), 1);
  assert.equal(s.getItem(ANIM_OPT_OUT_KEY), '1');
  assert.equal(withPage('', s, animVersion), 1);
  assert.equal(withPage('?anim=2', s, animVersion), 2);
  assert.equal(s.getItem(ANIM_OPT_OUT_KEY), null);
  assert.equal(withPage('', s, animVersion), 2);
});

test('rider defaults: ?toy=0 turns the new animator off too', () => {
  const s = memStorage({ [TOY_OPT_OUT_KEY]: '1' });
  assert.equal(withPage('?toy=0', memStorage(), animVersion), 1);
  assert.equal(withPage('', s, animVersion), 1);
  assert.equal(withPage('?toy=1', s, animVersion), 2);
});

test('rider defaults: old apexAnim / apexToyRiders values are dropped, not obeyed', () => {
  const s = memStorage({ apexAnim: '1', apexToyRiders: '0' });
  assert.equal(withPage('', s, animVersion), 2);
  assert.equal(s.getItem('apexAnim'), null);
  assert.equal(s.getItem('apexToyRiders'), null);
});

function fakeRig() {
  const g = () => new THREE.Group();
  const rig = {
    hipsGroup: g(), torso: g(), head: g(), leftHip: g(), leftKnee: g(), rightHip: g(), rightKnee: g(),
    leftArm: g(), leftElbow: g(), rightArm: g(), rightElbow: g(), chest: g(), leftHand: g(), rightHand: g(),
    leftFoot: g(), rightFoot: g(), acc0: g(), acc1: g(), animRoot: g(), bodyGroup: g(), skiPoles: [],
  };
  rig.body = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  rig.hipsGroup.add(rig.body);
  return rig;
}

test('toy controller: the procedural body hides at once, and returns only if the toy parts fail to load', async () => {
  const rig = fakeRig();
  const origWarn = console.warn;
  console.warn = () => {};
  try {
    const toy = new ToyRiderController(rig, { loadPart: () => Promise.reject(new Error('offline')) });
    assert.equal(rig.body.visible, false, 'hidden before any part has loaded (no old-rider flash)');
    assert.equal(toy.active, true, 'owns the body while loading');
    // the parts fail to load, so the procedural rider must come back
    const ok = await toy.setOutfit({});
    assert.equal(ok, false);
    assert.equal(toy.active, false);
    assert.equal(rig.body.visible, true, 'fallback rider shows when loading fails');
  } finally {
    console.warn = origWarn;
  }
});
