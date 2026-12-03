// T12 flight camera (plans/flight-paths PLAN 7): the real ChaseCamera with a three.js camera, from
// the run-in to 3 s after touchdown, every pilot, both aspects.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ChaseCamera } from '../src/render/camera.js';
import { FLIGHT_CAM, boostKick, boostTrail } from '../src/render/flightCam.js';
import { ApexGame } from '../src/sim/game.js';
import { TICK } from '../src/sim/constants.js';
import { PILOTS, DEFAULT_FLAGS } from './lib/flight-pilots.mjs';
import { FLIGHT_DESIGN, flightCorridor } from '../src/sim/flight.js';

const DEG = Math.PI / 180;
const ASPECTS = [844 / 390, 390 / 844];
const PILOT_SET = {
  HANDS_OFF: () => PILOTS.HANDS_OFF(),
  SLOPPY: () => PILOTS.SLOPPY(77),
  BOOST_HELD: () => PILOTS.BOOST_HELD(),
  DIVE: () => (g) => (g.fl && g.fl.phase === 'wing' ? { pitch: -1 } : {}),
  CLIMB_WEAVE: () => (g, f) => (g.fl && g.fl.phase === 'wing' ? { pitch: 1, steer: Math.sin(f / 25) } : {}),
  CANYON: () => canyonPilot(),
};

/** Follows the canyon's centre 0.35 s ahead (FEEL 3.1's "follows the canyon" pilot). */
function canyonPilot() {
  const cor = { uc: 0, w: 0 };
  return (g) => {
    const fl = g.fl;
    if (!fl || fl.phase !== 'wing') return {};
    const tu = flightCorridor(g.s - fl.b0 + g.speed * 0.35, fl.lap, cor).uc;
    return { steer: Math.max(-1, Math.min(1, (tu - g.u) * 0.35)) };
  };
}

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
  const fwd = new THREE.Vector3(), right = new THREE.Vector3(), pv = new THREE.Vector3();
  const cor = { uc: 0, w: 0 };
  let deployT = null;
  for (let f = 0; f < 90 / TICK; f++) {
    g.shields = 3;
    g.step(TICK, pilot(g, f));
    for (const e of g.consumeEvents()) if (e.type === 'flightTouchdown') touchT = g.time;
    cc.update(g, riderAt(), TICK, 'play');
    cam.updateMatrixWorld();
    fwd.set(0, 0, -1).applyQuaternion(cam.quaternion);
    right.set(1, 0, 0).applyQuaternion(cam.quaternion);
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    if (deployT === null && g.fl && g.fl.phase === 'wing') deployT = g.time;
    // the rider and the canyon's centre 1.0 s ahead, on screen (-1 left edge, 1 right edge)
    const riderSx = pv.copy(rider).project(cam).x;
    const headNdc = pv.set(rider.x, rider.y + 1.8, rider.z).project(cam).y;
    const lipW = g.terrain.toDeckWorld(rift.s0, g.u, FLIGHT_DESIGN.lipH);
    const lipNdc = pv.set(lipW.x, lipW.y, lipW.z).project(cam).y;
    let aheadSx = 0;
    if (g.fl) {
      const sA = g.s + g.speed * 1.0, lineA = g.terrain.riftLine(sA);
      const uc = flightCorridor(sA - g.fl.b0, g.fl.lap, cor).uc;
      const wa = g.terrain.toDeckWorld(sA, uc, lineA ? lineA.h : 0);
      aheadSx = pv.set(wa.x, wa.y, wa.z).project(cam).x;
    }
    out.push({
      heading: Math.atan2(-fwd.x, -fwd.z) / DEG, camRoll: Math.asin(Math.max(-1, Math.min(1, right.y))) / DEG,
      riderSx, aheadSx, deployT, headNdc, lipNdc, mode: g.mode,
      t: g.time, s: g.s, lip: rift.s0, fl: g.fl, phase: g.fl ? g.fl.phase : null, apexS: g.fl ? g.fl.apexS : null,
      active: cc.flightCam.active, w: cc.flightCam.lastW, flT: cc.flightCam.t,
      pos: cam.position.clone(), q: cam.quaternion.clone(), fwd: fwd.clone(), fov: cam.fov, kick: cc.flightCam.fovB, aspect,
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
        // view width: at most 6 deg/s for the base and 16 for the rush term (FEEL 4.2 A), 86 vertical,
        // 128 horizontal; the boost kick on top is fast on purpose (speed-feel analysis A), at most
        // capOver past 86
        const fa = a.fov - a.kick, fb = b.fov - b.kick;
        assert.ok(Math.abs(fb - fa) / TICK <= 6 + 16 + 1e-6, `${tag}: fov rate ${((fb - fa) / TICK).toFixed(2)}`);
        assert.ok(fb <= 86 + 1e-6, `${tag}: fov ${fb}`);
        assert.ok(b.fov <= 86 + FLIGHT_CAM.kick.capOver + 1e-6 && b.kick <= FLIGHT_CAM.kick.peak + 1e-6, `${tag}: fov ${b.fov} kick ${b.kick}`);
        const hfov = 2 * Math.atan(Math.tan((b.fov * DEG) / 2) * aspect) / DEG;
        assert.ok(hfov <= 128 + 1e-6, `${tag}: horizontal fov ${hfov.toFixed(1)}`);
        // clearance: 1.5 m square to the surface
        const cs = -b.pos.z;
        const gy = g.terrain.groundY(cs, b.pos.x - g.terrain.centerX(cs));
        const gr = g.terrain.baseYSlope(cs);
        const n = (b.pos.y - gy) / Math.sqrt(1 + gr * gr);
        assert.ok(n >= 1.5 - 1e-6, `${tag}: camera ${n.toFixed(2)} m off the surface at ${(b.s - b.lip).toFixed(0)}`);
        // one heading (FEEL 3.3): from 0.8 s after the deploy to touchdown the view looks down the
        // fall line (-Z) and never rolls, whatever the pilot does
        if (b.fl && b.deployT !== null && b.t >= b.deployT + 0.8) {
          assert.ok(Math.abs(b.heading) <= 0.5, `${tag}: heading ${b.heading.toFixed(2)} deg at ${(b.s - b.lip).toFixed(0)}`);
          assert.ok(Math.abs(b.camRoll) <= 0.5, `${tag}: roll ${b.camRoll.toFixed(2)} deg at ${(b.s - b.lip).toFixed(0)}`);
          if (name === 'CANYON' || name === 'SLOPPY' || name === 'HANDS_OFF') {
            assert.ok(Math.abs(b.riderSx) <= 0.06, `${tag}: rider at screen x ${b.riderSx.toFixed(3)}`);
          }
          if (name === 'CANYON') {
            assert.ok(Math.abs(b.aheadSx) <= 0.8, `${tag}: canyon centre 1 s ahead at screen x ${b.aheadSx.toFixed(2)}`);
          }
        }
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
      if (a[i].fl && a[i].phase === 'landed') continue; // (down in the landing zone: on the snow, it cannot wobble)
      const da = a[i].pos.distanceTo(a[i].rider), db = b[i].pos.distanceTo(b[i].rider);
      dMax = Math.max(dMax, Math.abs(da - db));
      angMax = Math.max(angMax, a[i].fwd.angleTo(b[i].fwd) / DEG);
    }
    assert.ok(dMax < 0.1, `distance ripple ${dMax.toFixed(3)} m`);
    assert.ok(angMax < 0.5, `view ripple ${angMax.toFixed(3)} deg`);
  }
});

test('T12 run-in and reveal (FEEL 2.3): the lip framed with sky above, never looked over; head on screen in the look-down', () => {
  for (const aspect of ASPECTS) {
    for (const name of ['HANDS_OFF', 'SLOPPY']) {
      const tag = `${name} aspect ${aspect.toFixed(2)}`;
      const { out } = flyCam({ aspect, pilot: PILOT_SET[name]() });
      let framed = 0;
      for (const b of out) {
        const d = b.lip - b.s;
        if (!b.fl && b.mode === 'ground' && d > 0 && d <= 60) {
          // the centre of the view lands on the kicker (the lip line is at or above the centre)
          assert.ok(b.lipNdc >= -0.03, `${tag}: looked over the lip at ${d.toFixed(1)} m (lip at ndc ${b.lipNdc.toFixed(2)})`);
          if (d >= 8 && d <= 40) {
            // 40 to 45% down the screen, give or take the ease (ndc 0.1 to 0.2)
            assert.ok(b.lipNdc >= 0.06 && b.lipNdc <= 0.24, `${tag}: lip at ndc ${b.lipNdc.toFixed(2)} at ${d.toFixed(1)} m`);
            framed++;
          }
        }
        // the look-down, portrait: the rider's head stays 12% or more below the top edge
        if (aspect < 1 && b.fl && b.phase !== 'wing') {
          assert.ok(b.headNdc <= 0.76 + 1e-3, `${tag}: head at ndc ${b.headNdc.toFixed(2)} at lip + ${(-d).toFixed(1)}`);
        }
      }
      if (name === 'HANDS_OFF') assert.ok(framed > 20, `${tag}: run-in frames checked (${framed})`);
    }
  }
});

test('T12 boost rush: the view kicks 8 to 10 deg wider within 0.15 s, settles to 4 to 5, the camera trails 12 to 15% and is back in 0.8 s', () => {
  assert.ok(boostKick(0.15) >= 8 && boostKick(0.15) <= 10, `kick ${boostKick(0.15).toFixed(1)} at 0.15 s`);
  assert.ok(boostKick(0.5) >= 4 && boostKick(0.5) <= 5, `held ${boostKick(0.5)}`);
  assert.ok(FLIGHT_CAM.kick.release >= 0.5 && FLIGHT_CAM.kick.release <= 0.7);
  const peak = Math.max(...Array.from({ length: 100 }, (_, i) => boostTrail(i / 100)));
  assert.ok(FLIGHT_CAM.trail.k >= 0.12 && FLIGHT_CAM.trail.k <= 0.15 && peak > 0.99);
  assert.equal(boostTrail(0.8), 0);
  // in a flight: boosting from the deploy, the camera's view kicks
  const { out } = flyCam({ aspect: 390 / 844, pilot: (g) => ({ boost: !!(g.fl && g.fl.phase === 'wing') }) });
  assert.ok(out.some((k) => k.kick >= 8), `kick reached ${Math.max(...out.map((k) => k.kick)).toFixed(1)}`);
});
