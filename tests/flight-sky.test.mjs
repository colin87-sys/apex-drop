// T16 flight sky (plans/flight-paths PLAN 12, FEEL 2.2): the camera-attached cloud sea and mountain
// rings stand behind the lip on the run-in, are gone by the end of the rise (lip + 1.2 s) to touchdown, and the fade never reverses mid-flight. The real SkyDome, stubbed lights.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SkyDome } from '../src/render/sky.js';
import { flightSky } from '../src/render/vista.js';
import { stepFlightSky, SKY_RISE } from '../src/render/flightScenery.js';
import { FLIGHT_DESIGN } from '../src/sim/flight.js';
import { TICK } from '../src/sim/constants.js';
import { flyFlight, PILOTS } from './lib/flight-pilots.mjs';

// stub: a canvas whose 2D context accepts every call (the sky's glow textures draw into one)
const noop = () => {};
const ctx2d = new Proxy({}, { get: (_, k) => (k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop: noop }) : k === 'getImageData' || k === 'createImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : noop), set: () => true });
globalThis.document = globalThis.document || { createElement: () => ({ width: 1, height: 1, getContext: () => ctx2d, style: {} }) };

test('T16 sky: rings behind the lip on the run-in, hidden from the end of the rise to touchdown, no reversal mid-flight', () => {
  for (const [name, pilot] of [['HANDS_OFF', PILOTS.HANDS_OFF()], ['SLOPPY', PILOTS.SLOPPY(5)]]) {
    const scene = new THREE.Scene();
    const sky = new SkyDome(scene);
    const fog = new THREE.FogExp2(0xffffff, 0.002);
    flightSky.hide = 0;
    let rift = null, prevHide = 0, reversed = 0, shown = 0, frames = 0, runIn = 0, runInShown = 0;
    flyFlight({
      before: 420, after: 300, pilot: (g, f) => {
        rift = rift || g.terrain.flightAt(g.s);
        flightSky.hide = stepFlightSky(flightSky.hide, g.s, rift, TICK);
        sky.update(new THREE.Vector3(0, g.terrain.baseY(g.s) + g.h, -g.s), g.getBiomeInfo(), null, null, fog);
        if (rift && g.s >= rift.s0 && g.s <= rift.s1 && flightSky.hide < prevHide - 1e-9) reversed++;
        if (rift && g.s >= rift.s0 - 60 && g.s < rift.s0) {
          runIn++;
          if (sky.mountainRing.visible && flightSky.hide === 0) runInShown++;
        }
        if (rift && g.s >= rift.s0 + SKY_RISE[1] * FLIGHT_DESIGN.floatPace && g.s <= rift.s1) {
          frames++;
          if (sky.cloudSea.visible || sky.mountainRing.visible) shown++;
        }
        prevHide = flightSky.hide;
        return pilot(g, f);
      },
    });
    assert.ok(frames > 1000, `${name}: flew the span (${frames})`);
    assert.equal(shown, 0, `${name}: cloud sea or rings visible on ${shown} frames in the flight`);
    assert.ok(runIn > 30 && runInShown === runIn, `${name}: rings up behind the lip on the run-in (${runInShown} of ${runIn})`);
    assert.equal(reversed, 0, `${name}: the fade reversed ${reversed} times`);
    assert.equal(flightSky.hide < 1, true, `${name}: fading back in after touchdown`);
  }
  flightSky.hide = 0;
});
