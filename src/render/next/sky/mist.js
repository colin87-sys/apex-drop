// APEX DROP next — valley mist / cloud-sea slices (owned by WS1).
//
// One draw: 2-3 stacked horizontal sheets of soft noise below the track deck, merged into one
// geometry. They follow the camera in XZ but their noise is world anchored, so they parallax
// against each other and against the terrain. Near the camera each sheet tilts with the track's
// mean descent (so the sheets stay under the deck instead of cutting through the track ahead) and
// flattens beyond uMistShape.w metres so the far sheets run out to the horizon. Faint, stacked
// sheets soften the lines where they cross terrain (there is no depth texture to fade against).

import * as THREE from 'three';
import { atmosphere } from '../core/atmosphere.js';
import { AERIAL_PARS } from './aerial.js';
import { NOISE_GLSL, getSkyNoise } from './noise.js';

const RADIUS = 3600;

function buildGeometry(layers) {
  const base = new THREE.PlaneGeometry(2, 2, 6, 40);
  base.rotateX(-Math.PI / 2);
  const n = base.attributes.position.count;
  const idx = base.index.array;
  const pos = new Float32Array(n * 3 * layers);
  const slice = new Float32Array(n * layers);
  const index = [];
  for (let l = 0; l < layers; l++) {
    pos.set(base.attributes.position.array, l * n * 3);
    slice.fill(l, l * n, (l + 1) * n);
    for (let i = 0; i < idx.length; i++) index.push(idx[i] + l * n);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSlice', new THREE.BufferAttribute(slice, 1));
  geo.setIndex(index);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
  base.dispose();
  return geo;
}

const VERT = /* glsl */ `
attribute float aSlice;
uniform vec3 uCameraPos;
uniform vec3 uDeck;
uniform vec4 uMistShape; // offset below deck, spacing, radius, flat-beyond distance
varying vec3 vApWorldPos;
varying float vSlice;
void main() {
  vec2 xz = position.xz * uMistShape.z + uCameraPos.xz;
  float dz = clamp(xz.y - uCameraPos.z, -uMistShape.w, uMistShape.w);
  float y = uDeck.x - uMistShape.x - aSlice * uMistShape.y + uDeck.y * dz;
  vec3 wp = vec3(xz.x, y, xz.y);
  vApWorldPos = wp;
  vSlice = aSlice;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;

const FRAG = /* glsl */ `
${AERIAL_PARS}
uniform sampler2D uNoise;
uniform float uTime;
uniform vec4 uMist; // amount, cover, near, far
uniform vec3 uMistColor;
uniform vec4 uMistShape;
uniform float uLayers;
varying float vSlice;
${NOISE_GLSL}
void main() {
  vec3 wp = vApWorldPos;
  vec2 p = wp.xz * 0.0016 + vec2(uTime * 0.003 * (1.0 + vSlice * 0.4), vSlice * 0.371);
  float n = skyFbm(p) * 0.68 + skyFbm(p * 3.1 + vec2(0.17, 0.53) + vSlice * 0.13) * 0.32;
  float a = smoothstep(uMist.y, uMist.y + 0.24, n);
  float dist = length(wp.xz - uCameraPos.xz);
  a *= smoothstep(uMist.z, uMist.w, dist) * (1.0 - smoothstep(uMistShape.z * 0.55, uMistShape.z * 0.95, dist));
  // Top sheet densest; lower sheets thin out and darken slightly (self-shadowed).
  float layerK = 1.0 - vSlice / max(uLayers, 1.0) * 0.45;
  a *= uMist.x * layerK * (1.6 / uLayers);
  vec3 dir = normalize(wp - uCameraPos);
  float mu = max(dot(dir, uSunDir), 0.0);
  vec3 col = uMistColor * uSkyGlow.w * (0.8 + 0.2 * layerK);
  col *= mix(vec3(1.0), uSunColor, 0.25 + 0.25 * smoothstep(0.55, 0.8, n));
  col += uInscatterColor * uSunColor * (pow(mu, uInscatterPower) * uInscatterStrength * 0.6);
  col = apexAerial(col, wp);
  gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
}
`;

export class MistLayers {
  constructor(layers = 3) {
    this.layers = layers;
    this.uniforms = {
      ...atmosphere,
      uNoise: { value: getSkyNoise() },
      uMist: { value: new THREE.Vector4(0.5, 0.5, 160, 420) },
      uMistColor: { value: new THREE.Color('#e6eefa') },
      uMistShape: { value: new THREE.Vector4(55, 14, RADIUS, 450) },
      uLayers: { value: layers },
    };
    this.material = new THREE.ShaderMaterial({
      name: 'sky:mist',
      uniforms: this.uniforms,
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    this.mesh = new THREE.Mesh(buildGeometry(layers), this.material);
    this.mesh.name = 'sky:mist';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -5; // before other transparents (fx particles)
    this.mesh.userData.budget = 'sky';
  }

  /** p = blended sky params (linear colours already resolved into the Color objects). */
  set(amount, cover, near, far, offset, spacing) {
    this.uniforms.uMist.value.set(amount, cover, near, far);
    const s = this.uniforms.uMistShape.value;
    s.x = offset;
    s.y = spacing;
    this.mesh.visible = amount > 0.002;
  }
}
