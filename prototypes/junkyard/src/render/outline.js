// Inverted-hull ink outline: back faces pushed out along smoothed normals by a fixed number of screen
// pixels (2.2 px props, 2.5 px rider), with a hand-drawn wobble in width, fading to nothing by 70 m.
import * as THREE from 'three';
import { GLSL_COMMON, GLSL_MOVE, withShared } from './shaderLib.js';
import { LIGHT } from '../config.js';

/** Add an `oNormal` attribute: normals averaged over coincident positions, so hard-edged boxes get a closed hull. */
export function addOutlineNormals(geo) {
  const pos = geo.getAttribute('position'), nrm = geo.getAttribute('normal');
  const n = pos.count;
  const map = new Map();
  const acc = [];
  const key = (i) => `${Math.round(pos.getX(i) * 1000)},${Math.round(pos.getY(i) * 1000)},${Math.round(pos.getZ(i) * 1000)}`;
  const ids = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const k = key(i);
    let id = map.get(k);
    if (id === undefined) { id = acc.length / 3; map.set(k, id); acc.push(0, 0, 0); }
    ids[i] = id;
    acc[id * 3] += nrm.getX(i); acc[id * 3 + 1] += nrm.getY(i); acc[id * 3 + 2] += nrm.getZ(i);
  }
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const id = ids[i];
    let x = acc[id * 3], y = acc[id * 3 + 1], z = acc[id * 3 + 2];
    const l = Math.hypot(x, y, z) || 1;
    out[i * 3] = x / l; out[i * 3 + 1] = y / l; out[i * 3 + 2] = z / l;
  }
  geo.setAttribute('oNormal', new THREE.BufferAttribute(out, 3));
  return geo;
}

export function createOutlineMaterial({ widthPx = LIGHT.OUTLINE_PX, fadeEnd = LIGHT.OUTLINE_FADE_END } = {}) {
  return new THREE.ShaderMaterial({
    name: 'Ink',
    fog: true,
    side: THREE.BackSide,
    uniforms: withShared({ uWidth: { value: widthPx }, uFadeEnd: { value: fadeEnd } }),
    vertexShader: /* glsl */ `
      attribute vec3 oNormal;
      uniform vec2 uResolution;
      uniform float uPixelRatio, uWidth, uFadeEnd;
      ${GLSL_COMMON}
      ${GLSL_MOVE}
      #include <fog_pars_vertex>
      void main() {
        vec4 lp = vec4(position, 1.0);
        vec3 ln = oNormal;
        #ifdef USE_INSTANCING
        lp = instanceMatrix * lp;
        ln = mat3(instanceMatrix) * ln;
        #endif
        vec4 wp = modelMatrix * lp;
        wp.xyz = jjMove(wp.xyz);
        vec4 mvPosition = viewMatrix * wp;
        vec4 clip = projectionMatrix * mvPosition;
        vec3 nv = normalize(mat3(viewMatrix) * normalize(mat3(modelMatrix) * ln));
        vec2 dir = (projectionMatrix * vec4(nv, 0.0)).xy;
        float dl = length(dir);
        dir = dl > 1e-5 ? dir / dl : vec2(0.0);
        float dist = -mvPosition.z;
        float fade = 1.0 - smoothstep(uFadeEnd * 0.15, uFadeEnd, dist);
        float wobble = 0.7 + 0.6 * jjNoise3(wp.xyz * 1.7);
        float px = uWidth * uPixelRatio * fade * wobble;
        clip.xy += dir * px * 2.0 / uResolution * clip.w;
        // push slightly back so the hull never covers its own front faces
        clip.z += 0.0006 * clip.w;
        gl_Position = clip;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uInk;
      #include <fog_pars_fragment>
      void main() {
        gl_FragColor = vec4(uInk, 1.0);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/** Make a hull mesh for a mesh (shares its geometry; needs oNormal). */
export function makeHull(mesh, material) {
  const geo = mesh.geometry;
  if (!geo.getAttribute('oNormal')) addOutlineNormals(geo);
  const hull = mesh.isInstancedMesh
    ? new THREE.InstancedMesh(geo, material, mesh.count)
    : new THREE.Mesh(geo, material);
  if (mesh.isInstancedMesh) hull.instanceMatrix = mesh.instanceMatrix;
  hull.name = `${mesh.name}:ink`;
  hull.matrixAutoUpdate = mesh.matrixAutoUpdate;
  hull.position.copy(mesh.position); hull.quaternion.copy(mesh.quaternion); hull.scale.copy(mesh.scale);
  hull.renderOrder = mesh.renderOrder;
  return hull;
}
