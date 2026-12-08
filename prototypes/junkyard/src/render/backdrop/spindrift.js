// Glacier look plan PR 5: cloud rolling off the ridges and lying in the valley. One mesh, one material ('Spindrift'), 7 large soft quads:
//   5 spindrift plumes anchored on the sun-side crests of the nearer named peaks, streaming downwind (+px), and
//   2 flat "valley cloud" sheets lying in the trough below the camera.
// The alpha comes from the sky's cirrus texture (shared, no new texture), drifting slowly; the colour goes through jjHaze like the ranges. Dropped on tier low.
import * as THREE from 'three';
import { SHARED, GLSL_HAZE, withShared } from '../shaderLib.js';
import { sharedCirrus } from '../skyTex.js';

export function buildSpindrift(B) {
  const pos = [], uv = [], kind = [];
  const quad = (c, right, up, k) => { // c centre (world), right/up half-extent vectors
    const P = (sx, sy) => [c[0] + right[0] * sx + up[0] * sy, c[1] + right[1] * sx + up[1] * sy, c[2] + right[2] * sx + up[2] * sy];
    const v = [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)], t = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...v[i]); uv.push(...t[i]); kind.push(k); }
  };
  const peaks = B.comp.peaks;
  for (const i of [0, 1, 2, 3, 5]) {
    const p = peaks[i], y = B.heightAt(p.x, p.z) * 0.8 + 40;
    // face the middle of the park; the plume streams along +px (downwind), so its long axis is px
    const toX = -128 - p.x, toZ = 700 - p.z, l = Math.hypot(toX, toZ), nx = toX / l, nz = toZ / l; // normal (toward the park), in park axes
    const rx = -nz, rz = nx; // right vector across the view
    const w = 700, h = 330;
    // world = (px, y, -pz)
    quad([p.x + 220, y, -p.z], [rx * w, 0, -rz * w], [0, h, 0], 0);
  }
  // two valley sheets: flat quads in the trough (park axes (x, z) -> world (x, y, -z))
  for (const [z, dx, w, h] of [[6700, 0, 1700, 1100], [4400, -1300, 900, 650]]) {
    const x = B.axisX(z) + dx, y = B.floorY(z) + 80;
    quad([x, y, -z], [w, 0, 0], [0, 0, h], 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(-128, -400, -2000), 20000);
  const mat = new THREE.ShaderMaterial({
    name: 'Spindrift', transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: withShared({ uMap: { value: sharedCirrus() } }),
    vertexShader: /* glsl */ `
      attribute float kind; varying vec2 vUv; varying vec3 vWorld; varying float vKind;
      void main() { vUv = uv; vKind = kind; vWorld = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform float uTime; uniform vec3 uSunDir;
      ${GLSL_HAZE}
      varying vec2 vUv; varying vec3 vWorld; varying float vKind;
      void main() {
        vec2 uvm = vKind < 0.5 ? vUv * vec2(0.9, 0.45) + vec2(uTime * 0.004, 0.31) : vUv * vec2(2.4, 1.6) + vec2(uTime * 0.0025, 0.0);
        vec2 t = texture2D(uMap, uvm).rg;
        float edge = smoothstep(0.0, 0.5, vUv.x) * (1.0 - smoothstep(0.45, 1.0, vUv.x)) * smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(vKind < 0.5 ? 0.3 : 0.6, 1.0, vUv.y));
        float a = smoothstep(0.05, 0.75, t.g * 1.7 + t.r * 0.5) * edge * (vKind < 0.5 ? 0.9 : 0.8);
        if (a < 0.01) discard;
        vec3 col = mix(vec3(0.82, 0.85, 0.94), vec3(1.0, 1.0, 1.0), smoothstep(0.05, 0.7, vUv.y));
        gl_FragColor = vec4(jjHaze(col, vWorld), a);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'spindrift'; mesh.renderOrder = -4; mesh.frustumCulled = false;
  void SHARED;
  return mesh;
}
