// The tow handle: while the rider is on a tow rope, a short line hangs from the rope to a T-bar in the rider's
// hands, so the ride up reads as being pulled. Hidden otherwise.
import * as THREE from 'three';
import { towAt } from '../sim/railQuery.js';
import { ROPE_HEIGHT, ropeSag } from './props/tows.js';
import { PALETTE } from '../config.js';

export function createTowHandle(scene) {
  const g = new THREE.Group();
  g.name = 'towHandle';
  const mat = new THREE.MeshBasicMaterial({ color: PALETTE.ink, fog: true });
  const line = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 5, 1, true).translate(0, 0.5, 0), mat);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: PALETTE.craneYellow, fog: true }));
  g.add(line, bar);
  g.visible = false;
  scene.add(g);
  const p = {}, a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
  return {
    update(r, view) {
      const on = r.mode === 'GRIND' && r.grind && r.grind.kind === 'tow';
      g.visible = on;
      if (!on) return;
      const s = r.grind.s;
      towAt(r.grind.tow, s + 2.5, p);
      a.set(p.x, p.y + ROPE_HEIGHT + ropeSag(s + 2.5), -p.z); // where the line meets the rope, a little ahead
      const dx = Math.sin(view.yaw), dz = Math.cos(view.yaw);
      b.set(view.x + dx * 0.35, view.y + 1.15, -(view.z + dz * 0.35)); // the hands
      const d = a.clone().sub(b);
      line.position.copy(b);
      line.scale.set(1, d.length(), 1);
      line.quaternion.copy(q.setFromUnitVectors(up, d.normalize()));
      bar.position.copy(b);
      bar.rotation.set(0, -view.yaw, 0);
    },
  };
}
