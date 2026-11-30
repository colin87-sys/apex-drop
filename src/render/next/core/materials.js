// APEX DROP next — material registry and shader-chunk composition.
//
// Every lit material in the next backend is created here (makeMaterial) or adopted here
// (adoptMaterial, for materials made elsewhere such as the local rider's). The registry composes
// the shared shader chunks (fog/aerial perspective now; wind, snow cover, CSM via lighting/)
// into ONE onBeforeCompile chain per material. Never assign material.onBeforeCompile directly
// in the next backend: use chainHook(), or wrapExternalHook() right after a library (CSM)
// assigned its own.

import * as THREE from 'three';
import { atmosphere } from './atmosphere.js';
import { AERIAL_PARS, AERIAL_FRAGMENT } from '../sky/aerial.js';

export const registry = {
  materials: new Set(),
  onCreate: [], // callbacks (mat) => void, e.g. lighting/ registers CSM setup here
};

const AERIAL_VERTEX_PARS = /* glsl */ `
varying vec3 vApWorldPos;
`;
/** Paste after #include <project_vertex> in custom ShaderMaterials. */
export const AERIAL_VERTEX = /* glsl */ `
{
  vec4 apWP = vec4(transformed, 1.0);
  #ifdef USE_BATCHING
    apWP = batchingMatrix * apWP;
  #endif
  #ifdef USE_INSTANCING
    apWP = instanceMatrix * apWP;
  #endif
  vApWorldPos = (modelMatrix * apWP).xyz;
}
`;
export { AERIAL_PARS, AERIAL_FRAGMENT };

/** Uniform map to merge into custom ShaderMaterials that use the aerial chunk. */
export function atmosphereUniforms() {
  return { ...atmosphere };
}

/** Append fn(shader, renderer) to the material's onBeforeCompile chain under a stable key. */
export function chainHook(mat, key, fn) {
  const ud = mat.userData;
  if (!ud.__hooks) {
    ud.__hooks = [];
    // Keep a hook the material's creator assigned directly (e.g. the rider's vertex-colour
    // emissive in wearables.js): it becomes the first link of the chain instead of being lost.
    if (Object.prototype.hasOwnProperty.call(mat, 'onBeforeCompile') && typeof mat.onBeforeCompile === 'function') {
      ud.__hooks.push({ key: 'own', fn: mat.onBeforeCompile });
    }
    const base = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
    mat.onBeforeCompile = function (shader, renderer) {
      for (const h of ud.__hooks) h.fn.call(this, shader, renderer);
    };
    mat.customProgramCacheKey = function () {
      return base() + '|' + ud.__hooks.map((h) => h.key).join(',');
    };
  }
  if (ud.__hooks.some((h) => h.key === key)) return mat;
  ud.__hooks.push({ key, fn });
  mat.needsUpdate = true;
  return mat;
}

/**
 * A library (three's CSM) just overwrote material.onBeforeCompile. Fold its hook into the chain
 * so ours still run. Call right after csm.setupMaterial(mat).
 */
export function wrapExternalHook(mat, key) {
  const external = mat.onBeforeCompile;
  const hooks = mat.userData.__hooks || [];
  mat.userData.__hooks = null;
  delete mat.onBeforeCompile; // captured above; do not let chainHook capture it twice as 'own'
  chainHook(mat, key, function (shader, renderer) {
    external.call(this, shader, renderer);
  });
  for (const h of hooks) chainHook(mat, h.key, h.fn);
  return mat;
}

function injectAerial(shader) {
  Object.assign(shader.uniforms, atmosphere);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\n' + AERIAL_VERTEX_PARS)
    .replace('#include <project_vertex>', '#include <project_vertex>\n' + AERIAL_VERTEX);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\n' + AERIAL_PARS)
    .replace('#include <fog_fragment>', AERIAL_FRAGMENT + '\n#include <fog_fragment>');
}

/** Give a material the shared atmosphere chunk (idempotent) and register it. */
export function adoptMaterial(mat) {
  if (!mat || mat.userData.__adopted) return mat;
  mat.userData.__adopted = true;
  if (mat.isShaderMaterial || mat.isRawShaderMaterial || mat.isSpriteMaterial || mat.isPointsMaterial) {
    registry.materials.add(mat);
    return mat;
  }
  chainHook(mat, 'aerial', injectAerial);
  registry.materials.add(mat);
  for (const cb of registry.onCreate) cb(mat);
  return mat;
}

/** Adopt every material under an object tree (cheap when already adopted). */
export function adoptTree(root) {
  root.traverse((o) => {
    if (!o.material) return;
    if (Array.isArray(o.material)) o.material.forEach(adoptMaterial);
    else adoptMaterial(o.material);
  });
}

const FAMILY_CTORS = {
  standard: THREE.MeshStandardMaterial,
  physical: THREE.MeshPhysicalMaterial,
  lambert: THREE.MeshLambertMaterial,
  basic: THREE.MeshBasicMaterial,
};

/**
 * Create a registered material. family is a key of FAMILY_CTORS or a function returning a
 * material. Families agreed in the plan (Terrain, Rock, Ice, Foliage, Kit, Neon, Decal, Water,
 * Crowd, Cloud, Vista, RiderPalette, Particle) are built by their owners on top of these and
 * passed through adoptMaterial.
 */
export function makeMaterial(family, params = {}) {
  const Ctor = FAMILY_CTORS[family];
  const mat = Ctor ? new Ctor(params) : family(params);
  mat.userData.family = typeof family === 'string' ? family : family.name;
  return adoptMaterial(mat);
}

/** Compile every program in the scene up front so nothing hitches on first use. */
export async function precompile(renderer, scene, camera) {
  if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
  else renderer.compile(scene, camera);
}
