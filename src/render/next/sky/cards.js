// APEX DROP next — instanced cumulus cards for the cloud sea and valley mist banks (owned by WS1).
//
// One draw for every card. The instances form an N x N grid of world cells around the camera
// cell; the vertex shader hashes each world cell to decide whether it holds a cloud, where, how
// big. So the clouds are world anchored (real parallax as the rider moves), cost no CPU per frame
// and never allocate. Cards fade in at the grid's edge (no pops) and out near the camera.
// Each card is an upright (Y-axis) billboard painted in the fragment shader in the toy style: a
// smooth union of 7 round puffs of varied size with a flat base and an anti-aliased silhouette, toon lit from the
// puff's sphere normal (lit top, cool coloured underside, no noise), then hazed with the shared
// aerial chunk.

import * as THREE from 'three';
import { atmosphere } from '../core/atmosphere.js';
import { AERIAL_PARS } from './aerial.js';
import { HALFTONE_GLSL } from './dome.js';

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
  vSeed = floor(r0 * 97.0) + floor(r1 * 89.0) * 101.0; // integer: the fragment hash needs it exact
  vRight = right;
  vToCam = toCam;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;

const FRAG = /* glsl */ `
${AERIAL_PARS}
${HALFTONE_GLSL}
uniform vec3 uCloudDeep;
uniform vec3 uCloudRim;
uniform vec3 uCloudHi;
uniform vec3 uCardLit;
uniform vec3 uCardShade;
uniform vec4 uCardFx; // top bias, toon step width
uniform vec4 uCards;
varying vec2 vUv;
varying float vSeed;
varying float vFade;
varying vec3 vRight;
varying vec3 vToCam;
float hsh(float n) { return fract(sin(n * 91.3458 + 17.137) * 47453.5453); }
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
void main() {
  if (vFade <= 0.001) discard;
  // Painted cumulus: smooth union of 7 round puffs of varied size (round in world space), flat base.
  float hgt = 2.0 * uCards.w; // card height in half widths
  vec2 q = vec2(vUv.x * 2.0 - 1.0, vUv.y * hgt);
  float fit = min(1.0, hgt / 0.78);
  float s = floor(vSeed + 0.5) * 0.0137; // varyings interpolate inexactly: snap back to the integer
  float sd = 1e5;
  float own = 1e5;
  float frontMin = 1e5;
  float inner = 1e5;
  float near = 1e5;
  vec3 pc = vec3(0.0, 0.0, 1.0);
  vec3 pn = pc;
  // centre puff in front, then outward: the first puff containing the pixel owns it, and ink runs
  // along the edge of any puff in front of the owner
  for (int i = 0; i < 7; i++) {
    // centre first, then alternating outward: big billows in the middle, smaller toward the ends,
    // sizes and heights varied per card (a billowing cumulus crown, not a row of equal humps)
    float fi = i == 0 ? 3.0 : i == 1 ? 2.0 : i == 2 ? 4.0 : i == 3 ? 1.0 : i == 4 ? 5.0 : i == 5 ? 0.0 : 6.0;
    float x = -0.72 + fi * 0.24 + (hsh(s + fi * 3.1) - 0.5) * 0.14;
    float r = (0.16 + 0.24 * hsh(s + fi * 7.3)) * (1.0 - abs(x) * 0.55) * fit;
    vec2 c = vec2(x, r * (0.55 + 0.5 * hsh(s + fi * 1.7)) + 0.02);
    float d = length(q - c) - r;
    sd = smin(sd, d, 0.05);
    if (d < 0.0 && own >= 0.0) { own = d; pc = vec3(c, r); inner = frontMin; }
    if (d < near) { near = d; pn = vec3(c, r); }
    frontMin = min(frontMin, d);
  }
  if (own >= 0.0) pc = pn;
  sd = max(sd, -q.y + 0.02);
  float aa = max(fwidth(sd), 1e-4) * 1.2;
  float a = 1.0 - smoothstep(-aa, aa, sd);
  if (a < 0.004) discard;
  vec2 n2 = mix((q - pc.xy) / pc.z, vec2(q.x * 0.9, (q.y - hgt * 0.35) / (hgt * 0.5)), 0.5);
  float l2 = min(dot(n2, n2), 1.0);
  vec3 N = vRight * n2.x + vec3(0.0, n2.y, 0.0) + vToCam * sqrt(1.0 - l2);
  // painted light: never fully from behind (a backlit card still shows a lit side), tops biased lit
  float back = min(dot(uSunDir, vToCam), 0.0);
  vec3 Lp = normalize(uSunDir - vToCam * back + vToCam * 0.45 + vec3(0.0, uCardFx.x, 0.0));
  float t = dot(N, Lp);
  float lit = smoothstep(-uCardFx.y, uCardFx.y, t - 0.05);
  // painted lit gradient: pink-gold toward a hot highlight on the tops facing the light
  vec3 col = mix(uCardShade, mix(uCardLit, uCloudHi, smoothstep(0.35, 0.75, t) * 0.75), lit);
  // halftone (dome anchored, like the sky): shade dots across the terminator, deep dots in the shade
  vec3 dir = normalize(vApWorldPos - uCameraPos);
  float el = asin(clamp(dir.y, -1.0, 1.0));
  vec2 g = vec2(atan(dir.x, -dir.z) * cos(el), el) / uHalf.x;
  float px = max(length(fwidth(dir)), 1e-5) * 0.7;
  float hdot = px / uHalf.x;
  col = mix(col, uCardShade, apexDots(g, (1.0 - smoothstep(0.05, 0.4, t)) * lit * 0.7, hdot));
  col = mix(col, uCloudDeep, apexDots(g + 0.5, (1.0 - lit) * (0.2 + 0.5 * (1.0 - q.y / hgt)), hdot));
  // rim on the sun side, ink on the silhouette (heavier underneath) and between puffs
  float ow = aa / 1.2 * uInkFx.w;
  float inkO = 1.0 - smoothstep(ow * 1.6, ow * 2.6, -sd);
  float inkI = 1.0 - smoothstep(ow * 0.7, ow * 1.5, inner);
  col = mix(col, uCloudRim, (1.0 - smoothstep(ow * 2.6, ow * 5.0, -sd)) * smoothstep(0.3, 0.7, t) * 0.8);
  col = mix(col, uInk, max(inkO * smoothstep(0.08, 0.3, q.y / hgt), inkI * 0.7 * step(0.0, -sd - ow * 3.0)));
  col *= uSkyGlow.w;
  // half the aerial fade: the sea keeps its cel colours and ink instead of turning to milk
  col = mix(col, apexAerial(col, vApWorldPos), 0.5);
  // the base melts into the haze below (cards stand in a sea: no hard flat bottoms)
  a *= smoothstep(0.0, 0.35, q.y / hgt);
  gl_FragColor = vec4(col, a * vFade);
}
`;

export class CloudCards {
  /** shared: the sky uniforms (halftone, ink, deep shade and rim colours come from the dome). */
  constructor(grid = 8, shared = null) {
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
      uCards: { value: new THREE.Vector4(0, 600, 260, 0.45) },
      uCards2: { value: new THREE.Vector4(40, 30, 140, half) },
      uCardLit: { value: new THREE.Color() },
      uCardShade: { value: new THREE.Color() },
      uCardFx: { value: new THREE.Vector4(0.5, 0.12, 0, 0) },
      uHalf: shared ? shared.uHalf : { value: new THREE.Vector4(0.004, 1, 0, 0) },
      uInk: shared ? shared.uInk : { value: new THREE.Color() },
      uInkFx: shared ? shared.uInkFx : { value: new THREE.Vector4(2.4, 1.2, 1, 1) },
      uCloudDeep: shared ? shared.uCloudDeep : { value: new THREE.Color() },
      uCloudRim: shared ? shared.uCloudRim : { value: new THREE.Color() },
      uCloudHi: shared ? shared.uCloudHi : { value: new THREE.Color(1, 1, 1) },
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
