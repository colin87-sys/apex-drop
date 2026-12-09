// Sun shadows. Objects cast when they are on layer CAST_LAYER; every snow and junk material samples the one
// depth map in SHARED (shaderLib.GLSL_SHADOW), which fades to lit over the map's last 2%.
//
// Park v2 (docs-plan/PLAN-v2.md section 7, "Shadows"): the near map is a one-shot depth render of a 220 by 220 m
// box centred 60 m ahead of the rider, rendered again only when the rider is more than 50 m from the box's
// centre, never in a frame that uploaded a snow tile. The light camera keeps one orientation and a fixed
// extent, and its window snaps to whole texels, so a re-render draws the same shadow edges where the two boxes
// overlap. (The far map is step 5.) The snow receives but does not cast: at a 22 degree sun the banks would throw
// long stair-stepped shadows over the run; faces turned from the sun already take the pale-blue tone.
import * as THREE from 'three';
import { SHARED } from './shaderLib.js';
import { snowAt } from '../park/terrain.js';

export const CAST_LAYER = 1;

export const NEAR_SHADOW = {
  BOX: 220, // m, square, centred AHEAD m in front of the rider
  AHEAD: 60,
  MOVE: 50, // re-render when the rider is this far from the last centre
  CASTER_HEIGHT: 30, // m above the snow that can cast into the box (trees, containers on end, the mast)
};

const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

// opts (PEAK PARK's AAA look, peak/lighting.js peakShadowOpts; absent elsewhere): colour 'r8' makes the unused colour attachment one byte a texel
// (RGBA8 otherwise); depthBits 16 a 16-bit depth texture (32 otherwise). The shaders read the depth texture's .r either way.
function makeTarget(w, h, { colour = 'rgba8', depthBits = 32 } = {}) {
  const rt = new THREE.WebGLRenderTarget(w, h, colour === 'r8' ? { depthBuffer: true, format: THREE.RedFormat, type: THREE.UnsignedByteType } : { depthBuffer: true });
  rt.depthTexture = new THREE.DepthTexture(w, h, depthBits === 16 ? THREE.UnsignedShortType : THREE.UnsignedIntType);
  rt.depthTexture.minFilter = THREE.NearestFilter;
  rt.depthTexture.magFilter = THREE.NearestFilter;
  return rt;
}

let depthOnly = null;
function renderDepth(renderer, scene, cam, rt) {
  depthOnly ||= new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  const prevOverride = scene.overrideMaterial, prevBg = scene.background, prevFog = scene.fog;
  const prevTarget = renderer.getRenderTarget();
  scene.overrideMaterial = depthOnly;
  scene.background = null; scene.fog = null;
  renderer.setRenderTarget(rt);
  renderer.clear();
  renderer.render(scene, cam);
  renderer.setRenderTarget(prevTarget);
  scene.overrideMaterial = prevOverride; scene.background = prevBg; scene.fog = prevFog;
  SHARED.uShadowMatrix.value.copy(BIAS).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  SHARED.uShadowMap.value = rt.depthTexture;
  SHARED.uShadowTexel.value.set(1 / rt.width, 1 / rt.height);
  SHARED.uShadowOn.value = 1;
}

/** A sun camera looking along -sunDir; `min`/`max` is a world box it is fitted to (a one-time render). */
export function renderParkShadow(renderer, scene, { size = 2048, min, max }) {
  const sun = SHARED.uSunDir.value.clone();
  const centre = new THREE.Vector3((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2000);
  cam.position.copy(centre).addScaledVector(sun, 800);
  cam.up.set(0, 1, 0);
  cam.lookAt(centre);
  cam.updateMatrixWorld(true);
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
  const rt = makeTarget(w, h);
  renderDepth(renderer, scene, cam, rt);
  return { rt, camera: cam, width: w, height: h, texelMetres: [(cam.right - cam.left) / w, (cam.top - cam.bottom) / h] };
}

/**
 * The moving near map. `update(px, pz, heading, { force, blocked })` re-renders when the rider has moved MOVE m
 * from the last centre (or `force`), unless `blocked` (a tile was uploaded this frame); returns true when it did.
 * `off` (?shadow=0) never renders, so uShadowOn stays 0.
 */
const EARLY = 0.8; // of NEAR_SHADOW.MOVE: from here a quiet frame re-renders

export function createNearShadow(renderer, scene, { size = 2048, off = false, colour = 'rgba8', depthBits = 32 } = {}) {
  const S = NEAR_SHADOW;
  const sun = SHARED.uSunDir.value.clone().normalize();
  // the light's frame: fixed for the whole run (the sun does not move)
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 4000);
  cam.up.set(0, 1, 0);
  cam.position.copy(sun).multiplyScalar(1000);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld(true);
  cam.layers.set(CAST_LAYER);
  const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
  const up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
  // light-space extent of a BOX square on the ground with up to BOX x 0.75 m of height change and the casters on
  // it: computed once, so the texel size never changes
  const B = S.BOX / 2, rise = S.BOX * 0.75;
  let ex = 0, ey = 0;
  for (const [x, z] of [[-B, -B], [B, -B], [B, B], [-B, B]]) for (const y of [-rise / 2, rise / 2 + S.CASTER_HEIGHT]) {
    const p = new THREE.Vector3(x, y, z);
    ex = Math.max(ex, Math.abs(p.dot(right))); ey = Math.max(ey, Math.abs(p.dot(up)));
  }
  const aspect = ex / ey;
  const w = aspect >= 1 ? size : Math.round(size * aspect), h = aspect >= 1 ? Math.round(size / aspect) : size;
  const tx = (2 * ex) / w, ty = (2 * ey) / h;
  const rt = makeTarget(w, h, { colour, depthBits });
  const state = { cx: NaN, cz: NaN, renders: 0, lastMs: 0, texelMetres: [tx, ty], width: w, height: h };
  const c = new THREE.Vector3();

  function render(px, pz) {
    const t0 = performance.now();
    // the box centre on the snow, then its light-space position snapped to whole texels
    c.set(px, snowAt(px, pz) + S.CASTER_HEIGHT / 2, -pz);
    const cu = c.dot(right), cv = c.dot(up);
    const du = Math.round(cu / tx) * tx - cu, dv = Math.round(cv / ty) * ty - cv;
    // the camera sits 1000 m up the sun ray from the centre (same orientation every time); the window is shifted
    // by the snap, so texel edges fall on the same world lines every time
    cam.position.copy(c).addScaledVector(sun, 1000);
    cam.updateMatrixWorld(true);
    cam.left = du - ex; cam.right = du + ex; cam.bottom = dv - ey; cam.top = dv + ey;
    cam.near = 1000 - S.BOX - 300; cam.far = 1000 + S.BOX + 300;
    cam.updateProjectionMatrix();
    renderDepth(renderer, scene, cam, rt);
    state.cx = px; state.cz = pz; state.renders++;
    state.lastMs = performance.now() - t0;
  }

  return {
    state,
    camera: cam,
    rt,
    update(px, pz, heading, { force = false, blocked = false, quiet = false } = {}) {
      if (off) return false; // ?shadow=0 (perf plan stage 0): no map, the shaders read uShadowOn 0
      const ax = px + Math.sin(heading) * S.AHEAD, az = pz + Math.cos(heading) * S.AHEAD;
      const dx = px - state.cx, dz = pz - state.cz, moved = Math.sqrt(dx * dx + dz * dz);
      // (perf plan stage 3.3) from EARLY of MOVE on, the re-render takes the first quiet frame (no tile uploaded, no
      // miss), so it rarely lands on top of other work; at MOVE it happens on the next frame that uploaded no tile
      const due = moved > S.MOVE || Number.isNaN(state.cx) || (quiet && moved > S.MOVE * EARLY);
      if (!force && (blocked || !due)) return false;
      // state.cx/cz track the rider, the box is AHEAD of them
      render(ax, az);
      state.cx = px; state.cz = pz;
      return true;
    },
  };
}
