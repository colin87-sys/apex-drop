// T12 flight camera (plans/flight-paths PLAN 7): the real ChaseCamera with a three.js camera, from
// the run-in to 3 s after touchdown, every pilot, both aspects.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ChaseCamera } from '../src/render/camera.js';
import { FLIGHT_CAM } from '../src/render/flightCam.js';
import { ApexGame } from '../src/sim/game.js';
import { TICK } from '../src/sim/constants.js';
import { PILOTS, DEFAULT_FLAGS } from './lib/flight-pilots.mjs';

const DEG = Math.PI / 180;
const ASPECTS = [844 / 390, 390 / 844];
const PILOT_SET = {
  HANDS_OFF: () => PILOTS.HANDS_OFF(),
  SLOPPY: () => PILOTS.SLOPPY(77),
  BOOST_HELD: () => PILOTS.BOOST_HELD(),
  DIVE: () => (g) => (g.fl && g.fl.phase === 'wing' ? { pitch: -1 } : {}),
  CLIMB_WEAVE: () => (g, f) => (g.fl && g.fl.phase === 'wing' ? { pitch: 1, steer: Math.sin(f / 25) } : {}),
};

/** Fly the flight with the real chase camera; returns per-frame camera records. */
function flyCam({ aspect, pilot, flags = DEFAULT_FLAGS, wobble = 0, seed = 1337 }) {
  const g = new ApexGame({ seed, flight: true, massDrop: true, packSize: 6, ...flags });
  const rift = g.terrain.flightAt(g.terrain.layout.biomeStart(0, 2) + 10);
  g.s = rift.s0 - 120;
  g.speed = 50;
  for (const r of g.rivals) r.s = g.s - 300;
  const cam = new THREE.PerspectiveCamera(64, aspect, 0.3, 2200);
  const cc = new ChaseCamera(cam);
  const rider = new THREE.Vector3();
  const riderAt = () => {
    const wp = g.terrain.toDeckWorld(g.s, g.u, g.h);
    rider.set(wp.x, wp.y + wobble * Math.sin(2 * Math.PI * 2 * g.time), wp.z);
    return rider;
  };
  cc.snap(g, riderAt());
  const out = [];
  let touchT = null;
  const fwd = new THREE.Vector3();
  for (let f = 0; f < 90 / TICK; f++) {
    g.shields = 3;
    g.step(TICK, pilot(g, f));
    for (const e of g.consumeEvents()) if (e.type === 'flightTouchdown') touchT = g.time;
    cc.update(g, riderAt(), TICK, 'play');
    cam.updateMatrixWorld();
    fwd.set(0, 0, -1).applyQuaternion(cam.quaternion);
    out.push({
      t: g.time, s: g.s, lip: rift.s0, fl: g.fl, phase: g.fl ? g.fl.phase : null, apexS: g.fl ? g.fl.apexS : null,
      active: cc.flightCam.active, w: cc.flightCam.lastW, flT: cc.flightCam.t,
      pos: cam.position.clone(), q: cam.quaternion.clone(), fwd: fwd.clone(), fov: cam.fov, aspect,
      rider: rider.clone(), roll: cc.flightCam.roll,
    });
    if (touchT !== null && g.time > touchT + 3) break;
  }
  return { g, out, rift, touchT };
}

test('T12 flight camera: rates, caps, look-down, clearance, hand-offs', () => {
  for (const aspect of ASPECTS) {
    for (const [name, mk] of Object.entries(PILOT_SET)) {
      const tag = `${name} aspect ${aspect.toFixed(2)}`;
      const { g, out, touchT } = flyCam({ aspect, pilot: mk() });
      assert.ok(touchT !== null, `${tag}: touched down`);
      let look = 0, lookBest = 0;
      for (let i = 1; i < out.length; i++) {
        const a = out[i - 1], b = out[i];
        if (!b.active) continue;
        // turn rate: 110 deg/s in the reveal (lip + 0.3 s to the apex), 45 elsewhere
        const ang = a.q.angleTo(b.q) / TICK;
        const reveal = b.fl && b.flT >= FLIGHT_CAM.blendIn0 - 1e-9 && b.s <= b.apexS + 2;
        assert.ok(ang <= (reveal ? 110 : 45) * DEG + 1e-3, `${tag}: turned ${(ang / DEG).toFixed(1)} deg/s at ${(b.s - b.lip).toFixed(0)}`);
        // view width: at most 6 deg/s, 86 vertical, 128 horizontal
        assert.ok(Math.abs(b.fov - a.fov) / TICK <= 6 + 1e-6, `${tag}: fov rate ${((b.fov - a.fov) / TICK).toFixed(2)}`);
        assert.ok(b.fov <= 86 + 1e-6, `${tag}: fov ${b.fov}`);
        const hfov = 2 * Math.atan(Math.tan((b.fov * DEG) / 2) * aspect) / DEG;
        assert.ok(hfov <= 128 + 1e-6, `${tag}: horizontal fov ${hfov.toFixed(1)}`);
        // clearance: 1.5 m square to the surface
        const cs = -b.pos.z;
        const gy = g.terrain.groundY(cs, b.pos.x - g.terrain.centerX(cs));
        const gr = g.terrain.baseYSlope(cs);
        const n = (b.pos.y - gy) / Math.sqrt(1 + gr * gr);
        assert.ok(n >= 1.5 - 1e-6, `${tag}: camera ${n.toFixed(2)} m off the surface at ${(b.s - b.lip).toFixed(0)}`);
        // roll: at most today's 0.16 x full bank
        assert.ok(Math.abs(b.roll) <= 0.16 + 1e-6, `${tag}: roll ${b.roll}`);
        // look-down: pitched 50 degrees or more
        const pitch = Math.asin(-b.fwd.y) / DEG;
        if (b.fl && pitch >= 50) { look += TICK; lookBest = Math.max(lookBest, look); } else look = 0;
      }
      assert.ok(lookBest >= 2.5, `${tag}: look-down held ${lookBest.toFixed(2)} s`);
      // hand-offs: the camera never jumps relative to the rider (in or out)
      for (let i = 1; i < out.length; i++) {
        const a = out[i - 1], b = out[i];
        if (!(a.active || b.active)) continue;
        const d = b.pos.clone().sub(b.rider).distanceTo(a.pos.clone().sub(a.rider));
        assert.ok(d <= 1.0, `${tag}: camera stepped ${d.toFixed(2)} m against the rider at ${(b.s - b.lip).toFixed(0)}`);
      }
      // back on the ground camera within 0.6 s of touchdown
      const after = out.find((k) => k.t >= touchT + FLIGHT_CAM.outT + 2 * TICK);
      assert.equal(after.active, false, `${tag}: flight camera handed back`);
    }
  }
});

test('T12 wobble: the rider height wobbling 0.4 m at 2 Hz barely moves the view', () => {
  for (const aspect of ASPECTS) {
    const a = flyCam({ aspect, pilot: PILOTS.HANDS_OFF() }).out;
    const b = flyCam({ aspect, pilot: PILOTS.HANDS_OFF(), wobble: 0.4 }).out;
    let dMax = 0, angMax = 0;
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      if (!a[i].active || a[i].w < 1) continue;
      const da = a[i].pos.distanceTo(a[i].rider), db = b[i].pos.distanceTo(b[i].rider);
      dMax = Math.max(dMax, Math.abs(da - db));
      angMax = Math.max(angMax, a[i].fwd.angleTo(b[i].fwd) / DEG);
    }
    assert.ok(dMax < 0.1, `distance ripple ${dMax.toFixed(3)} m`);
    assert.ok(angMax < 0.5, `view ripple ${angMax.toFixed(3)} deg`);
  }
});
