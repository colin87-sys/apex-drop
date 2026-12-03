// The moving stand-in rider until step 8 builds the real one: the step 3 figure (toon material and ink) on a
// holder that follows the simulation, leaning into carves, with a live shadow made by projecting the figure
// along the sun onto the snow's tangent plane under the rider each frame.
import * as THREE from 'three';
import { buildPlaceholderRider } from './placeholderRider.js';
import { createJunkMaterial } from './junk.js';
import { createOutlineMaterial } from './outline.js';
import { SHARED } from './shaderLib.js';
import { LIGHT, PALETTE } from '../config.js';
import { groundAt, normalAt } from '../park/terrain.js';

export function createRiderStandIn(scene) {
  const rp = buildPlaceholderRider();
  const holder = new THREE.Group();
  holder.name = 'rider';
  // tricks turn the whole figure about the hips: holder -> pivot (at the hips) -> body (back down) -> lean
  const pivot = new THREE.Group();
  pivot.position.y = 0.9;
  const body = new THREE.Group();
  body.position.y = -0.9;
  const lean = new THREE.Group();
  holder.add(pivot);
  pivot.add(body);
  body.add(lean);
  lean.add(new THREE.Mesh(rp.geo, createJunkMaterial({ name: 'Rider' })));
  lean.add(new THREE.Mesh(rp.ink, createOutlineMaterial({ widthPx: LIGHT.OUTLINE_RIDER_PX })));
  scene.add(holder);

  // shadow: a copy of the figure's positions, re-projected every frame
  const src = rp.geo.getAttribute('position');
  const sg = new THREE.BufferGeometry();
  const pos = new THREE.Float32BufferAttribute(new Float32Array(src.count * 3), 3);
  pos.setUsage(THREE.DynamicDrawUsage);
  sg.setAttribute('position', pos);
  if (rp.geo.index) sg.setIndex(rp.geo.index);
  const shadow = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({
    color: PALETTE.snowShadow, fog: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
  }));
  shadow.name = 'rider:shadow';
  shadow.frustumCulled = false;
  scene.add(shadow);

  const v = new THREE.Vector3(), n = new THREE.Vector3(), feet = new THREE.Vector3();
  return {
    holder,
    /** Place from a rider pose { x, y, z, yaw, lean, air } in park axes. */
    update(p) {
      holder.position.set(p.x, p.y, -p.z);
      // travel direction in world is (sin h, 0, -cos h); the figure's board runs along local -z
      holder.rotation.set(0, -p.yaw, 0);
      // lean into the carve: roll about the board's long axis (toward the inside of the turn)
      lean.rotation.set(0, 0, -p.lean);
      // trick rotation: spin (and shifty) about the vertical, flip about the board's cross axis, cork tilt
      const tr = p.trick;
      if (tr) {
        pivot.rotation.set(tr.pitch, -(tr.yaw + tr.shifty * 0.6) + (p.switch ? Math.PI : 0), tr.tilt, 'YXZ');
        body.scale.y = 1 - 0.18 * tr.grabBlend; // a grab tucks the body
      } else pivot.rotation.set(0, p.switch ? Math.PI : 0, 0);
      holder.updateMatrixWorld(true);
      // ground plane under the rider
      const gy = groundAt(p.x, p.z);
      const [nx, ny, nz] = normalAt(p.x, p.z);
      n.set(nx, ny, -nz).normalize();
      feet.set(p.x, gy + 0.02, -p.z);
      const s = SHARED.uSunDir.value;
      const sn = s.dot(n);
      const m = lean.matrixWorld;
      for (let i = 0; i < src.count; i++) {
        v.fromBufferAttribute(src, i).applyMatrix4(m);
        const t = ((v.x - feet.x) * n.x + (v.y - feet.y) * n.y + (v.z - feet.z) * n.z) / Math.max(0.05, sn);
        pos.setXYZ(i, v.x - s.x * t, v.y - s.y * t, v.z - s.z * t);
      }
      pos.needsUpdate = true;
    },
  };
}
