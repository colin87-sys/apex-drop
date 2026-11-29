// APEX DROP next — far-range panorama strip in the sky dome (owned by WS1).
//
// tools/envgen/skypano.py bakes, per biome, 3 flat layered silhouettes of far ranges (toy style:
// rounded snowy peaks or banded mesas at ~7, 16 and 35 km, beyond WS3's camera-relative vista)
// into public/assets/env/<biome>/skypano.webp (flat colour + coverage) and skypanod.png (log
// distance, one value per layer, so whole layers take one haze step). The dome samples them by
// (azimuth, elevation) and applies aerial perspective with the live sky colours, valley mist by
// altitude and the cloud sea in front of the bases. Zero draws, 2-4 taps per sky fragment in the
// strip. Across a biome border only one strip is shown: the WS11 weather front
// (core/transition.js) fades the outgoing strip out behind the haze, swaps it at the densest
// point and fades the incoming one in (sky/index.js scales the strip amount by farVis). The
// shader keeps its A/B cross-fade path (uPanoFx.x) for a later art pass; it is driven at 0.
// Streaming: a biome's two textures load only when that biome is wanted (core/assets.js
// onBiomeAssets) and are uploaded to the GPU in a sliced job, not on the frame they first show.
//
// Strip layout (keep in sync with skypano.py): azimuth AZ0..AZ1 deg (0 = -Z, + right),
// elevation EL0..EL1 deg, stored radiance = linear * 0.5, distance = 1 km * 80^v.

import * as THREE from 'three';
import { loadTexture, onBiomeAssets, sliceJob } from '../core/assets.js';

export const PANO_AZ = [-105, 105];
export const PANO_EL = [-10, 12];
const BIOMES = ['alpine', 'canyon', 'chasm', 'sunset'];

let blank = null;
function blankTex() {
  if (!blank) {
    blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    blank.needsUpdate = true;
  }
  return blank;
}

export function makePanoUniforms() {
  return {
    uPanoA: { value: blankTex() },
    uPanoDA: { value: blankTex() },
    uPanoB: { value: blankTex() },
    uPanoDB: { value: blankTex() },
    // x: blend toward B, y: radiance gain, z: haze per sqrt(km) at the camera's altitude, w: haze scale height (m)
    uPanoFx: { value: new THREE.Vector4(0, 2, 0.05, 1500) },
    // x: valley-mist top (m relative to the camera), y: mist softness (m), z: mist amount, w: strip amount
    uPanoMist: { value: new THREE.Vector4(-600, 250, 0.6, 1) },
    uPanoMistCol: { value: new THREE.Color() },
  };
}

export class SkyPano {
  constructor(uniforms, renderer = null) {
    this.u = uniforms;
    this.renderer = renderer;
    this.tex = {};
    this._a = '';
    this._b = '';
    onBiomeAssets((b) => this._load(b));
  }

  _load(b) {
    if (!BIOMES.includes(b) || this.tex[b]) return null;
    const entry = { c: null, d: null };
    this.tex[b] = entry;
    const renderer = this.renderer;
    const upload = (t) =>
      sliceJob(`pano:${b}`, (function* () {
        if (renderer && renderer.initTexture) renderer.initTexture(t);
        yield;
        return t;
      })());
    const pc = loadTexture(`assets/env/${b}/skypano.webp`, { srgb: true, repeat: false, bitmap: true })
      .then(upload)
      .then((t) => {
        entry.c = t;
        this._a = this._b = ''; // rebind
      });
    const pd = loadTexture(`assets/env/${b}/skypanod.png`, { srgb: false, repeat: false, bitmap: true })
      .then((t) => {
        t.generateMipmaps = false;
        t.minFilter = THREE.LinearFilter;
        return upload(t);
      })
      .then((t) => {
        entry.d = t;
        this._a = this._b = '';
      });
    return Promise.all([pc, pd]);
  }

  _bind(id, cKey, dKey) {
    const e = this.tex[id];
    const ok = e && e.c && e.d;
    this.u[cKey].value = ok ? e.c : blankTex();
    this.u[dKey].value = ok ? e.d : blankTex();
  }

  /** a, b: biome ids, t: blend toward b (0 = only a's strip is sampled). */
  update(a, b, t) {
    if (a !== this._a) {
      this._a = a;
      this._bind(a, 'uPanoA', 'uPanoDA');
    }
    if (b !== this._b) {
      this._b = b;
      this._bind(b, 'uPanoB', 'uPanoDB');
    }
    this.u.uPanoFx.value.x = a === b ? 0 : t;
  }
}

// GLSL: expects AERIAL_SKY_PARS (apexSkyBase, uFogRGB, uInscatter*), HALFTONE_GLSL (dome.js:
// apexDots, uHalf, uInk, uInkFx) and the uniforms above.
// Returns fogged radiance (rgb) and coverage (a); out: alt = altitude of the hit relative to the
// camera (m), dist = its distance (m).
export const PANO_GLSL = /* glsl */ `
uniform sampler2D uPanoA;
uniform sampler2D uPanoDA;
uniform sampler2D uPanoB;
uniform sampler2D uPanoDB;
uniform vec4 uPanoFx;
uniform vec4 uPanoMist;
uniform vec3 uPanoMistCol;

vec4 apexPano(vec3 d, out float alt, out float dist) {
  alt = 0.0;
  dist = 1e6;
  float elr = asin(clamp(d.y, -1.0, 1.0));
  float azr = atan(d.x, -d.z);
  float el = elr * 57.29578;
  float az = azr * 57.29578;
  vec2 uv = vec2((az - (${PANO_AZ[0].toFixed(1)})) / ${(PANO_AZ[1] - PANO_AZ[0]).toFixed(1)},
                 (el - (${PANO_EL[0].toFixed(1)})) / ${(PANO_EL[1] - PANO_EL[0]).toFixed(1)});
  if (uv.y > 1.0 || uv.y < 0.0 || uv.x < 0.0 || uv.x > 1.0 || uPanoMist.w < 0.001) return vec4(0.0);
  vec4 c = texture2D(uPanoA, uv);
  // r: log distance, g: shadow-face mask (halftone), b: ink (silhouettes and ridge lines)
  vec3 dn = texture2D(uPanoDA, uv).rgb;
  if (uPanoFx.x > 0.001) {
    c = mix(c, texture2D(uPanoB, uv), uPanoFx.x);
    dn = mix(dn, texture2D(uPanoDB, uv).rgb, uPanoFx.x);
  }
  c.a *= smoothstep(0.0, 0.06, uv.x) * smoothstep(1.0, 0.94, uv.x) * uPanoMist.w;
  if (c.a < 0.002) return vec4(0.0);
  dist = 1000.0 * exp(dn.r * 4.3820266); // ln 80
  alt = dist * d.y;
  vec3 col = c.rgb * uPanoFx.y;
  // halftone screen on the shadow faces (dome anchored, like the clouds), darker toward the foot
  float px = max(length(fwidth(d)), 1e-5) * 0.7;
  vec2 g = vec2(azr * cos(elr), elr) / uHalf.x;
  col *= 1.0 - 0.38 * apexDots(g, smoothstep(0.15, 0.9, dn.g) * 0.55, px / uHalf.x);
  // ink: the baked mask is soft after magnification; re-sharpen it
  float ink = smoothstep(0.3, 0.6, dn.b) * uInkFx.z;
  col = mix(col, uInk, ink);
  // aerial perspective, thinning with altitude, blue first (uFogRGB). Grows with sqrt(distance)
  // (not linearly) so the 3 layers land on evenly spaced haze steps.
  float tau = sqrt(dist * 0.001) * uPanoFx.z * exp(-max(alt, -400.0) / uPanoFx.w);
  vec3 amount = vec3(1.0) - exp(-tau * uFogRGB.xyz);
  vec3 sd = normalize(vec3(d.x, max(d.y, 0.0) + 0.004, d.z));
  vec3 fogCol = apexSkyBase(sd);
  float mu = max(dot(sd, uSunDir), 0.0);
  fogCol += uInscatterColor * uSunColor * (pow(mu, uInscatterPower) * uInscatterStrength);
  col = mix(col, fogCol, amount);
  // valley mist banks: the low ground fades into a soft mist layer
  float m = smoothstep(uPanoMist.x + uPanoMist.y, uPanoMist.x - uPanoMist.y, alt);
  col = mix(col, uPanoMistCol * uSkyGlow.w, m * uPanoMist.z);
  return vec4(col, c.a);
}
`;
