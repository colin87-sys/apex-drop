// Diagnostic: what the flight camera does on its own (no player input) and with a centre-following pilot.
import * as THREE from 'three';
import { ChaseCamera } from '../../../src/render/camera.js';
import { ApexGame } from '../../../src/sim/game.js';
import { TICK } from '../../../src/sim/constants.js';
import { flightCorridor } from '../../../src/sim/flight.js';
import { DEFAULT_FLAGS } from '../../../tests/lib/flight-pilots.mjs';
const DEG = Math.PI / 180;
const lap = Number(process.argv[2] ?? 1), pilotName = process.argv[3] ?? 'canyon';
const aspect = 390 / 844;
const g = new ApexGame({ seed: 1337, flight: true, massDrop: true, packSize: 6, ...DEFAULT_FLAGS });
const rift = g.terrain.flightAt(g.terrain.layout.biomeStart(lap, 2) + 10);
g.s = rift.s0 - 120; g.speed = 50;
for (const r of g.rivals) r.s = g.s - 300;
const cam = new THREE.PerspectiveCamera(64, aspect, 0.3, 2200);
const cc = new ChaseCamera(cam);
const rider = new THREE.Vector3();
const riderAt = () => { const wp = g.terrain.toDeckWorld(g.s, g.u, g.h); return rider.set(wp.x, wp.y, wp.z); };
cc.snap(g, riderAt());
const cor = { uc: 0, w: 0 };
const pilot = () => {
  const fl = g.fl; if (!fl || fl.phase !== 'wing' || pilotName === 'off') return {};
  const x = g.s - fl.b0; const tu = flightCorridor(x + g.speed * 0.35, fl.lap, cor).uc;
  return { steer: Math.max(-1, Math.min(1, (tu - g.u) * 0.35)) };
};
const rows = []; let touchT = null; const fwd = new THREE.Vector3(), v = new THREE.Vector3();
const project = (p) => { v.copy(p).project(cam); return [v.x, v.y]; };
for (let f = 0; f < 120 / TICK; f++) {
  g.shields = 3; g.step(TICK, pilot());
  for (const e of g.consumeEvents()) if (e.type === 'flightTouchdown') touchT = g.time;
  cc.update(g, riderAt(), TICK, 'play'); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  fwd.set(0, 0, -1).applyQuaternion(cam.quaternion);
  const fl = g.fl;
  if (fl) {
    const x = g.s - fl.b0; flightCorridor(x, fl.lap, cor);
    // a fixed world point on the track axis (u = 0) one second ahead on the line: where it lands on screen
    const sA = g.s + g.speed * 1.0; const lineA = g.terrain.riftLine(sA);
    const wpA = g.terrain.toDeckWorld(sA, 0, lineA ? lineA.h : 0);
    const pa = project(new THREE.Vector3(wpA.x, wpA.y, wpA.z));
    const pr = project(rider);
    rows.push({ t: fl.t, x, phase: fl.phase, u: g.u, uc: cor.uc, w: cor.w, yaw: Math.atan2(-fwd.x, -fwd.z) / DEG, roll: cc.flightCam.roll / DEG, camDx: cam.position.x - rider.x, riderSx: pr[0], riderSy: pr[1], aheadSx: pa[0], speed: g.speed, real: fl.real, mom: fl.mom || 0, pace: g.speed / (1 + (fl.mom || 0)), fov: cam.fov, pitch: Math.asin(-fwd.y) / DEG, n: (g.h) });
  }
  if (touchT !== null) break;
}
const wing = rows.filter((r) => r.phase === 'wing');
const stat = (k) => { const a = wing.map((r) => r[k]); return `${k}: min ${Math.min(...a).toFixed(2)} max ${Math.max(...a).toFixed(2)}`; };
console.log(`lap ${lap} pilot ${pilotName}: flight ${rows[rows.length - 1].t.toFixed(1)} s`);
for (const k of ['yaw', 'roll', 'camDx', 'riderSx', 'riderSy', 'aheadSx', 'uc', 'u', 'w', 'speed', 'real', 'mom', 'fov']) console.log('  ' + stat(k));
// yaw rate
let maxRate = 0; for (let i = 1; i < wing.length; i++) maxRate = Math.max(maxRate, Math.abs(wing[i].yaw - wing[i - 1].yaw) / TICK);
console.log('  max yaw rate deg/s', maxRate.toFixed(1));
if (process.argv[4]) for (let i = 0; i < rows.length; i += Math.round(0.5 / TICK)) { const r = rows[i]; console.log([r.t.toFixed(1), r.x.toFixed(0), r.phase, 'u', r.u.toFixed(1), 'uc', r.uc.toFixed(1), 'w', r.w.toFixed(0), 'yaw', r.yaw.toFixed(1), 'roll', r.roll.toFixed(1), 'rSx', r.riderSx.toFixed(2), 'rSy', r.riderSy.toFixed(2), 'aSx', r.aheadSx.toFixed(2), 'v', r.speed.toFixed(0), 'real', (r.real||0).toFixed(0), 'mom', r.mom.toFixed(3), 'fov', r.fov.toFixed(0), 'pitch', r.pitch.toFixed(0), 'h', r.n.toFixed(1)].join(' ')); }
