// FEEL 2.3 (node): the run-in kicker is built in the boss kickers' language. The real
// FlightScenery, no renderer: the groomed deck takes shadows, the lip is painted, and the masts
// stand every 8 m along the lip.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MountainTerrain } from '../src/sim/terrain.js';
import { FlightScenery, KICKER } from '../src/render/flightScenery.js';
import { FLIGHT_DESIGN } from '../src/sim/flight.js';

function build(lap) {
  const terrain = new MountainTerrain(1337, { flight: true });
  const root = new THREE.Group();
  const fs = new FlightScenery(root, { terrain, terrainTex: null, terrainBump: null });
  const r = terrain.flightAt(terrain.layout.biomeStart(lap, 2) + 10);
  fs.update({ s: r.s0 - 200 }, 0); // dt 0: build the whole span at once
  return { fs, r, terrain };
}

test('FEEL 2.3 kicker: groomed deck takes shadows, masts every 8 m along the lip, lip painted', () => {
  for (const lap of [0, 1, 2]) {
    const { fs, r, terrain } = build(lap);
    const deck = fs.group.getObjectByName('flightKicker');
    assert.ok(deck, `lap ${lap}: kicker built`);
    assert.equal(deck.receiveShadow, true, `lap ${lap}: kicker receives shadows`);
    deck.geometry.computeBoundingBox();
    const bb = deck.geometry.boundingBox;
    const cx = terrain.centerX(r.s0);
    assert.ok(Math.abs(bb.max.x - cx - KICKER.half) < 0.01 && Math.abs(bb.min.x - cx + KICKER.half) < 0.01, `lap ${lap}: built ${KICKER.half * 2} m wide`);
    for (const n of ['flightKickerShoulder']) {
      let k = 0;
      fs.group.traverse((o) => { if (o.name === n) { k++; assert.equal(o.receiveShadow, true); } });
      assert.equal(k, 2, `lap ${lap}: two shoulders`);
    }
    const masts = [];
    fs.group.traverse((o) => { if (o.name === 'flightLipMast') masts.push(o.userData.u); });
    masts.sort((a, b) => a - b);
    assert.deepEqual(masts, [-24, -16, -8, 8, 16, 24], `lap ${lap}: masts at 8, 16 and 24 m either side`);
    // the masts stand on the lip and rise well over it
    fs.group.traverse((o) => {
      if (o.name !== 'flightLipMast') return;
      const top = o.position.y + o.scale.y / 2;
      const lipY = terrain.toDeckWorld(r.s0, o.userData.u, FLIGHT_DESIGN.lipH).y;
      assert.ok(top - lipY >= KICKER.mastH - 0.3, `lap ${lap}: mast ${o.userData.u} rises ${(top - lipY).toFixed(1)} m`);
      assert.ok(Math.abs(-o.position.z - r.s0) < 1, `lap ${lap}: mast on the lip`);
    });
    // the painted lip and the timber walls use the boss kicker colours
    const dress = fs.group.getObjectByName('flightKickerDress');
    const colours = new Set();
    dress.traverse((o) => { if (o.isMesh) colours.add(o.material.color.getHexString()); });
    assert.ok(colours.has('ff3b8d'), `lap ${lap}: coping paint`);
    assert.ok(colours.has('2a2622'), `lap ${lap}: timber walls`);
    fs.clear();
  }
});
