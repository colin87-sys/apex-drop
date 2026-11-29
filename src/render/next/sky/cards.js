// APEX DROP next — instanced cumulus cards for the cloud sea and valley mist banks (owned by WS1).
//
// One draw for every card. The instances form an N x N grid of world cells around the camera
// cell; the vertex shader hashes each world cell to decide whether it holds a cloud, where, how
// big. So the clouds are world anchored (real parallax as the rider moves), cost no CPU per frame
// and never allocate. Cards fade in at the grid's edge (no pops) and out near the camera.
// Each card is an upright (Y-axis) billboard painted in the fragment shader: a domed cumulus
// silhouette eroded by noise, lit by the sun from a pseudo-normal of the dome (so a low sun lights
// one side and under-lights the base), then hazed with the shared aerial chunk.

import * as THREE from 'three';
import { atmosphere } from '../core/atmosphere.js';
import { AERIAL_PARS } from './aerial.js';
import { NOISE_GLSL, getSkyNoise } from './noise.js';

const VERT = /* glsl */ `
attribute vec2 aCell; // cell offset from the camera cell (integer)
uniform vec3 uCameraPos;
uniform vec3 uDeck;
uniform vec4 uCards;  // density, cell size (m), width (m), height/width
uniform vec4 uCards2; // offset below deck (m), height jitter (m), near fade (m), grid half-extent (cells)
varying vec3 vApWorldPos;
varying vec2 vUv;
varying float vSeed;
varying float vFade;
varying vec3 vRight;
varying vec3 vToCam;

float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  float C = uCards.y;
  vec2 camCell = floor(uCameraPos.xz / C);
  vec2 cell = camCell + aCell;
  float r0 = h1(cell);
  float r1 = h1(cell + 17.31);
  float r2 = h1(cell + 41.77);
  float r3 = h1(cell + 73.13);
  float present = step(r0, uCards.x);
  vec2 cxz = (cell + 0.15 + 0.7 * vec2(r1, r2)) * C;
  float dz = clamp(cxz.y - uCameraPos.z, -uDeck.z, uDeck.z);
  float baseY = uDeck.x + uDeck.y * dz - uCards2.x - r3 * uCards2.y;
  float w = uCards.z * (0.55 + 0.9 * r1 * r2 + 0.25 * r3);
  float h = w * uCards.w * (0.75 + 0.5 * r2);
  vec3 center = vec3(cxz.x, baseY, cxz.y);
  vec3 toCam = uCameraPos - center;
  toCam.y = 0.0;
  float dist = length(toCam);
  toCam /= max(dist, 1e-3);
  vec3 right = vec3(toCam.z, 0.0, -toCam.x);
  // Fade at the grid edge (no pop when a cell scrolls in) and near the camera.
  float edge = uCards2.w * C;
  vFade = present * (1.0 - smoothstep(edge * 0.6, edge * 0.95, dist)) * smoothstep(uCards2.z, uCards2.z * 1.8, dist);
  vec3 wp = center + right * (position.x * w) + vec3(0.0, (position.y + 0.5) * h, 0.0);
  if (vFade <= 0.0) wp = center; // degenerate: rasterises nothing
  vApWorldPos = wp;
  vUv = vec2(position.x + 0.5, position.y + 0.5);
  vSeed = r0 * 7.0 + r1 * 13.0;
  vRight = right;
  vToCam = toCam;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;

const FRAG = /* glsl */ `
${AERIAL_PARS}
uniform sampler2D uNoise;
uniform float uTime;
uniform vec3 uCardLit;
uniform vec3 uCardShade;
uniform vec3 uCloudUnder;
uniform vec2 uCloudFx; // underLight, silver
uniform vec4 uCards;
varying vec2 vUv;
varying float vSeed;
varying float vFade;
varying vec3 vRight;
varying vec3 vToCam;
${NOISE_GLSL}
void main() {
  if (vFade <= 0.001) discard;
  // Dome silhouette: flat soft base, rounded top, three overlapping heaps.
  vec2 q = vec2(vUv.x * 2.0 - 1.0, vUv.y);
  float s1 = 1.0 - length(q * vec2(1.05, 1.12));
  float s2 = 1.0 - length((q - vec2(-0.45, 0.0)) * vec2(1.6, 1.55));
  float s3 = 1.0 - length((q - vec2(0.48, 0.0)) * vec2(1.7, 1.8));
  float shape = max(s1, max(s2, s3));
  vec2 np = vUv * vec2(1.6, 1.6 * uCards.w) + vec2(vSeed, vSeed * 0.37) + vec2(uTime * 0.002, 0.0);
  float n = skyFbm(np);
  float n2 = skyFbm(np * 2.9 + 0.5);
  float dens = shape + (n - 0.5) * 0.75 + (n2 - 0.5) * 0.3;
  float a = smoothstep(0.0, 0.2, dens) * smoothstep(0.0, 0.14, vUv.y);
  if (a < 0.004) discard;
  // Pseudo-normal of the heap in world space (billboard basis), bumped by the noise.
  float nx = q.x * 0.9 + (n - n2) * 0.6;
  float ny = 0.2 + q.y * 1.4;
  float nz = sqrt(max(0.05, 1.0 - nx * nx * 0.6));
  vec3 N = normalize(vRight * nx + vec3(0.0, ny, 0.0) + vToCam * nz);
  float ndl = dot(N, uSunDir);
  float lit = clamp(ndl * 0.75 + 0.4 + (dens - 0.3) * 0.3, 0.0, 1.0);
  lit = lit * lit * (3.0 - 2.0 * lit);
  vec3 col = mix(uCardShade, uCardLit * mix(vec3(1.0), uSunColor, 0.4), lit);
  // Under-light from a low sun on the base; silver lining on thin edges toward the sun.
  float lowSun = 1.0 - smoothstep(0.05, 0.45, uSunDir.y);
  float facing = max(dot(-vToCam, normalize(vec3(uSunDir.x, 0.0, uSunDir.z) + 1e-4)), 0.0);
  col += uCloudUnder * (uCloudFx.x * lowSun * (1.0 - smoothstep(0.0, 0.5, vUv.y)) * 0.6);
  col += uSunColor * (uCloudFx.y * pow(facing, 4.0) * (1.0 - smoothstep(0.0, 0.25, dens)) * 1.2);
  col *= uSkyGlow.w;
  col = apexAerial(col, vApWorldPos);
  gl_FragColor = vec4(col, a * vFade);
}
`;

export class CloudCards {
  constructor(grid = 8) {
    this.grid = grid;
    const half = grid / 2;
    const base = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = base.index;
    geo.setAttribute('position', base.attributes.position);
    const cells = new Float32Array(grid * grid * 2);
    let k = 0;
    for (let j = 0; j < grid; j++) {
      for (let i = 0; i < grid; i++) {
        cells[k++] = i - half;
        cells[k++] = j - half;
      }
    }
    geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 2));
    geo.instanceCount = grid * grid;
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
    this.uniforms = {
      ...atmosphere,
      uNoise: { value: getSkyNoise() },
      uCards: { value: new THREE.Vector4(0, 600, 260, 0.45) },
      uCards2: { value: new THREE.Vector4(40, 30, 140, half) },
      uCardLit: { value: new THREE.Color() },
      uCardShade: { value: new THREE.Color() },
      uCloudUnder: { value: new THREE.Color() },
      uCloudFx: { value: new THREE.Vector2() },
    };
    this.material = new THREE.ShaderMaterial({
      name: 'sky:cards',
      uniforms: this.uniforms,
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.name = 'sky:cards';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -4; // after the mist sheets (they are huge planes under the cards)
    this.mesh.userData.budget = 'sky';
  }

  set(density, cell, width, aspect, offset, jitter, near) {
    this.uniforms.uCards.value.set(density, cell, width, aspect);
    const c2 = this.uniforms.uCards2.value;
    c2.x = offset;
    c2.y = jitter;
    c2.z = near;
    this.mesh.visible = density > 0.002;
  }
}
