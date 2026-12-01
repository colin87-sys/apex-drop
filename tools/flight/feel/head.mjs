import * as THREE from 'three';
import { ChaseCamera } from '../../../src/render/camera.js';
import { ApexGame } from '../../../src/sim/game.js';
import { TICK } from '../../../src/sim/constants.js';
import { DEFAULT_FLAGS } from '../../../tests/lib/flight-pilots.mjs';
const g = new ApexGame({ seed: 1337, flight: true, massDrop: true, packSize: 6, ...DEFAULT_FLAGS });
const rift = g.terrain.flightAt(g.terrain.layout.biomeStart(1, 2) + 10);
g.s = rift.s0 - 120; g.speed = 46;
const cam = new THREE.PerspectiveCamera(64, 390/844, 0.3, 2200); const cc = new ChaseCamera(cam);
const rider = new THREE.Vector3(); const riderAt = () => { const wp = g.terrain.toDeckWorld(g.s, g.u, g.h); return rider.set(wp.x, wp.y, wp.z); };
cc.snap(g, riderAt()); const pv = new THREE.Vector3();
for (let f = 0; f < 12 / TICK; f++) {
  g.step(TICK, {}); cc.update(g, riderAt(), TICK, 'play'); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  const d = g.s - rift.s0;
  if (f % 6 === 0 && d > -70 && (!g.fl || g.fl.phase !== 'wing' || d < 300)) {
    const head = pv.set(rider.x, rider.y + 1.8, rider.z).project(cam).y;
    const fwd = new THREE.Vector3(0,0,-1).applyQuaternion(cam.quaternion);
    // lip on screen
    const L = g.terrain.toDeckWorld(rift.s0, g.u, 6); const lip = new THREE.Vector3(L.x,L.y,L.z).project(cam).y;
    console.log(d.toFixed(1), g.fl?g.fl.phase:'gnd', 'head', head.toFixed(2), 'lipNdc', lip.toFixed(2), 'pitch', (Math.asin(-fwd.y)*57.3).toFixed(1), 'w', cc.flightCam.lastW.toFixed(2), 'fov', cam.fov.toFixed(0));
  }
}
