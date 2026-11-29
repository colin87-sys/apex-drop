// APEX DROP next — far-range panorama strip in the sky dome (owned by WS1).
//
// tools/envgen/skypano.py bakes, per biome, 3 flat layered silhouettes of far ranges (toy style:
// rounded snowy peaks or banded mesas at ~7, 16 and 35 km, beyond WS3's camera-relative vista)
// into public/assets/env/<biome>/skypano.webp (flat colour + coverage) and skypanod.png (log
// distance, one value per layer, so whole layers take one haze step). The dome samples them by
// (azimuth, elevation) and applies aerial perspective with the live sky colours, valley mist by
// altitude and the cloud sea in front of the bases. Zero draws, 2-4 taps per sky fragment in the
// strip. Across a biome border the two biomes' strips cross-fade (biomeInfo.blend).
//
// Strip layout (keep in sync with skypano.py): azimuth AZ0..AZ1 deg (0 = -Z, + right),
// elevation EL0..EL1 deg, stored radiance = linear * 0.5, distance = 1 km * 80^v.

import * as THREE from 'three';
import { loadTexture } from '../core/assets.js';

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
  constructor(uniforms) {
    this.u = uniforms;
    this.tex = {};
    this._a = '';
    this._b = '';
    for (const b of BIOMES) {
      const entry = { c: null, d: null };
      this.tex[b] = entry;
      loadTexture(`assets/env/${b}/skypano.webp`, { srgb: true, repeat: false }).then((t) => {
        entry.c = t;
        this._a = this._b = ''; // rebind
      });
      loadTexture(`assets/env/${b}/skypanod.png`, { srgb: false, repeat: false }).then((t) => {
        t.generateMipmaps = false;
        t.minFilter = THREE.LinearFilter;
        entry.d = t;
        this._a = this._b = '';
      });
    }
  }

  _bind(id, cKey, dKey) {
    const e = this.tex[id];
    const ok = e && e.c && e.d;
    this.u[cKey].value = ok ? e.c : blankTex();
    this.u[dKey].value = ok ? e.d : blankTex();
  }

  /** a, b: biome ids, t: blend toward b. */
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

// GLSL: expects AERIAL_SKY_PARS (apexSkyBase, uFogRGB, uInscatter*) and the uniforms above.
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
  float el = asin(clamp(d.y, -1.0, 1.0)) * 57.29578;
  float az = atan(d.x, -d.z) * 57.29578;
  vec2 uv = vec2((az - (${PANO_AZ[0].toFixed(1)})) / ${(PANO_AZ[1] - PANO_AZ[0]).toFixed(1)},
                 (el - (${PANO_EL[0].toFixed(1)})) / ${(PANO_EL[1] - PANO_EL[0]).toFixed(1)});
  if (uv.y > 1.0 || uv.y < 0.0 || uv.x < 0.0 || uv.x > 1.0 || uPanoMist.w < 0.001) return vec4(0.0);
  vec4 c = texture2D(uPanoA, uv);
  float dn = texture2D(uPanoDA, uv).r;
  if (uPanoFx.x > 0.001) {
    c = mix(c, texture2D(uPanoB, uv), uPanoFx.x);
    dn = mix(dn, texture2D(uPanoDB, uv).r, uPanoFx.x);
  }
  c.a *= smoothstep(0.0, 0.06, uv.x) * smoothstep(1.0, 0.94, uv.x) * uPanoMist.w;
  if (c.a < 0.002) return vec4(0.0);
  dist = 1000.0 * exp(dn * 4.3820266); // ln 80
  alt = dist * d.y;
  vec3 col = c.rgb * uPanoFx.y;
  // aerial perspective, thinning with altitude, blue first (uFogRGB). Grows with sqrt(distance)
  // (not linearly) so the 3 flat layers at ~7, 16 and 35 km land on evenly spaced haze steps.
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
