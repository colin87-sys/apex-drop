// Loads the copied clip pack and board rig through the vendored game code, to prove the copies work.
import * as THREE from 'three';
import { loadPack, sampleClip } from '../vendor/apex/library.js';
import { Pose } from '../vendor/apex/pose.js';
import { loadVehicleRigGeometry, VehicleRig } from '../vendor/apex/vehicleRig.js';

export async function vendorCheck(scene) {
  const out = { ok: false };
  try {
    const pack = await loadPack('board', './assets/anim/');
    out.clips = pack.clips.size;
    out.bones = pack.layout.nb;
    out.fps = pack.index.fps;
    const pose = new Pose(pack.layout);
    sampleClip(pack.clips.get('board_ride'), 0.3, pose);
    out.sampled = Array.from(pose.getQ('hips')).every(Number.isFinite);
    const parts = await loadVehicleRigGeometry('board', './assets/vehicles/');
    out.boardParts = parts.length;
    const holder = new THREE.Group();
    scene.add(holder);
    scene.add(new THREE.HemisphereLight('#ffffff', '#8899bb', 2.5));
    const rig = new VehicleRig('board', parts, holder, {});
    rig.apply(pose);
    out.boardMeshes = rig.meshes.length;
    out.ok = out.clips === 40 && out.bones === 22 && out.sampled && out.boardMeshes > 0;
  } catch (e) {
    out.error = String(e && e.stack || e);
  }
  console.log('[vendor]', JSON.stringify(out));
  return out;
}
