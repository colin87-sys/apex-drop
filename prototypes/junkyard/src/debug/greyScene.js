// Step 2 view: grey snow, grey-box features, coloured rail lines, simple sun and fill.
import * as THREE from 'three';
import { buildSnowGeometries } from '../render/snow.js';
import { buildGreybox } from './greybox.js';
import { LIGHT, PALETTE } from '../config.js';
import { groundAt } from '../park/terrain.js';

export function sunDirection(out = new THREE.Vector3()) {
  // 22 degrees up, 25 degrees to the left of straight downhill (downhill = world -z, left = world -x)
  const e = LIGHT.SUN_ELEVATION, a = LIGHT.SUN_AZIMUTH;
  return out.set(-Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).normalize();
}

export function buildGreyScene(scene, cam) {
  scene.background = new THREE.Color('#b9c6dc');
  scene.fog = new THREE.FogExp2(PALETTE.haze, LIGHT.FOG_DENSITY);
  const snowMat = new THREE.MeshLambertMaterial({ color: '#d9dce3' });
  for (const g of buildSnowGeometries()) scene.add(new THREE.Mesh(g, snowMat));
  scene.add(buildGreybox());
  const sun = new THREE.DirectionalLight('#ffffff', 2.2);
  sun.position.copy(sunDirection()).multiplyScalar(100);
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight('#c8d6f0', '#808890', 1.4));
  if (cam.rider) {
    const r = cam.rider;
    const y = groundAt(r.px, r.pz);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 1.1, 4, 10), new THREE.MeshLambertMaterial({ color: '#e5242e' }));
    body.position.set(r.px, y + 0.8, -r.pz);
    scene.add(body);
  }
}
