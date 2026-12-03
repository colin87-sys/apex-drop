// The one-time park shadow: nothing in the park moves, so the sun's depth map is rendered once at load
// and every snow and junk material samples it (shaderLib.GLSL_SHADOW). Objects cast when they are on layer
// CAST_LAYER. The box covers the rideable park and the near banks only (the far banks take no cast shadow,
// faded out at the border), and the map is rectangular to match the box as the sun sees it: its long side is
// the tier's size (4096 desktop, 3072 phones, 1024 low), which gives about 7 and 9 cm texels.
import * as THREE from 'three';
import { SHARED } from './shaderLib.js';
import { GARDEN } from '../park/layout.js';

export const CAST_LAYER = 1;

// the box over today's park, moved to the Scrap Garden (world y + DY, world z - DZ) until the moving maps of step 3
const MIN = [-96, -34 + GARDEN.DY, -228 - GARDEN.DZ], MAX = [92, 46 + GARDEN.DY, 32 - GARDEN.DZ];
export function renderParkShadow(renderer, scene, { size = 2048, min = MIN, max = MAX } = {}) {
  const sun = SHARED.uSunDir.value.clone();
  const centre = new THREE.Vector3((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2000);
  cam.position.copy(centre).addScaledVector(sun, 800);
  cam.up.set(0, 1, 0);
  cam.lookAt(centre);
  cam.updateMatrixWorld(true);
  // fit the box in light space
  const inv = cam.matrixWorldInverse;
  const lo = new THREE.Vector3(Infinity, Infinity, Infinity), hi = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  for (let i = 0; i < 8; i++) {
    const p = new THREE.Vector3(i & 1 ? max[0] : min[0], i & 2 ? max[1] : min[1], i & 4 ? max[2] : min[2]).applyMatrix4(inv);
    lo.min(p); hi.max(p);
  }
  cam.left = lo.x; cam.right = hi.x; cam.bottom = lo.y; cam.top = hi.y;
  cam.near = -hi.z - 50; cam.far = -lo.z + 50;
  cam.updateProjectionMatrix();
  cam.layers.set(CAST_LAYER);

  const aspect = (cam.right - cam.left) / (cam.top - cam.bottom);
  const w = aspect >= 1 ? size : Math.round(size * aspect), h = aspect >= 1 ? Math.round(size / aspect) : size;
  const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: true });
  rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
  rt.depthTexture.minFilter = THREE.NearestFilter;
  rt.depthTexture.magFilter = THREE.NearestFilter;
  const prevOverride = scene.overrideMaterial, prevBg = scene.background, prevFog = scene.fog;
  scene.overrideMaterial = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  scene.background = null; scene.fog = null;
  renderer.setRenderTarget(rt);
  renderer.clear();
  renderer.render(scene, cam);
  renderer.setRenderTarget(null);
  scene.overrideMaterial = prevOverride; scene.background = prevBg; scene.fog = prevFog;

  const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  SHARED.uShadowMatrix.value.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  SHARED.uShadowMap.value = rt.depthTexture;
  SHARED.uShadowTexel.value.set(1 / w, 1 / h);
  SHARED.uShadowOn.value = 1;
  return { rt, camera: cam, width: w, height: h, texelMetres: [(cam.right - cam.left) / w, (cam.top - cam.bottom) / h] };
}
