// PEAK PARK AAA look: the sky dome, the sun glare and the haze colours (PLAN_REV2 R2.2.2-3; owner: WP1). Numbers: tables/sky.js SKY (LOOK.aaa.sky).
// Every colour in the table is the sRGB the screen should show. The dome is JJ_NO_GRADE (its gradient mixes in display terms) except the sun disc, which
// goes above 1.0 through jjGrade's shoulder; the haze colours written to SHARED for graded materials carry the grade's inverse (grade.js ungradeColour).
// The glare is additive and JJ_NO_GRADE.
import * as THREE from 'three';
import { SHARED } from '../shaderLib.js';
import { LOOK } from '../look.js';
import { sharedCirrus } from '../skyTex.js';
import { buildSkyDome, buildGlare } from '../sky.js';
import { ungradeColour } from './grade.js';
import { loadPeakTexture, peakTexturesSettled } from './textures.js';

const AAA = () => LOOK?.aaa || {};
const gradeCfg = () => (AAA().grade && !AAA().grade.identity ? AAA().grade : null);
/** A table sRGB hex as the linear uniform value that grades back to it (the grade off: plain linear). */
export function peakColour(hex) { const c = new THREE.Color(hex); return gradeCfg() ? ungradeColour(c, gradeCfg()) : c; }

/** The haze colour for scene.fog (graded materials) where the AAA sky is on: the table's haze, through the grade's inverse. */
export function peakHazeColour() { return peakColour(AAA().sky?.haze?.col || LOOK.haze.col); }

/** The sky dome for Peak Park: a THREE.Object3D added once to the scene (renderOrder -10 like sky.js's). It also writes the haze colours into SHARED
 *  (uHazeCol, uHazeSunCol), so every jjHaze material fades to the colour at the dome's horizon and the panorama's foot. */
export function buildPeakSky({ tier = 'medium' } = {}) {
  const S = AAA().sky;
  if (!S?.stops) return buildSkyDome({ cirrus: tier !== 'low' }); // (a table without the WP1 rows: today's dome)
  SHARED.uHazeCol.value.copy(peakColour(S.haze.col));
  SHARED.uHazeSunCol.value.copy(peakColour(S.haze.sunCol));
  const taps = S.cirrusTaps?.[tier] ?? 1;
  const cirrus = { value: taps > 0 ? sharedCirrus() : null };
  // WP7's generated cirrus replaces the painted one when it loads (same sampler: no recompile); absent, sharedCirrus() stays
  // (WP7: through loadPeakTexture, so the .ktx2 (ETC1S, ~0.3 MB on the GPU instead of 2.7) is used where it can be; the uniform switches once the
  //  texture has settled as loaded, never to the black placeholder)
  if (taps > 0 && S.cirrus?.tex) {
    const t = loadPeakTexture(S.cirrus.tex, { repeat: true, fallback: [0, 0, 0, 255] });
    peakTexturesSettled().then((st) => { if (/^(ktx2|image)$/.test(st.entries.find((e) => e.name === S.cirrus.tex)?.state)) cirrus.value = t; });
  }
  const sun = S.sun, ci = S.cirrus;
  const mat = new THREE.ShaderMaterial({
    name: 'PeakSky', side: THREE.BackSide, depthWrite: false, fog: false,
    // the gradient is mixed in display terms (JJ_NO_GRADE: the stops show as written); only the disc goes through jjGrade, so its value above 1.0 rolls off
    defines: { CIRRUS_TAPS: taps, JJ_NO_GRADE: 1, ...(gradeCfg() ? { SKY_GRADE_DISC: 1 } : {}) },
    uniforms: {
      uSunDir: SHARED.uSunDir, uTime: SHARED.uTime,
      uZen: { value: new THREE.Color(S.stops.zenith) }, uS25: { value: new THREE.Color(S.stops.at25) }, uS4: { value: new THREE.Color(S.stops.at4) }, uHaze0: { value: new THREE.Color(S.haze.col) },
      uGlowCol: { value: new THREE.Color(sun.glow) },
      uSun: { value: new THREE.Vector4(Math.cos(sun.discDeg * Math.PI / 180), sun.disc, sun.glowTight, sun.glowWide) },
      uCirrusMap: cirrus,
      uCirrus: { value: new THREE.Vector4(ci.amount, ci.toSun, ci.cut[0], ci.cut[1]) },
      uCirrusScale: { value: new THREE.Vector2(...(ci.scale || [0.18, 0.3])) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww; // on the far plane
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir, uZen, uS25, uS4, uHaze0, uGlowCol;
      uniform vec4 uSun, uCirrus;
      uniform float uTime;
      uniform vec2 uCirrusScale;
      uniform sampler2D uCirrusMap;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float e = d.y; // sin(elevation): 4 deg 0.0698, 25 deg 0.4226
        // four stops; at and below the horizon the haze (the panorama's foot, the cloud sea's far edge)
        vec3 col = mix(uHaze0, uS4, smoothstep(0.0, 0.0698, e));
        col = mix(col, uS25, smoothstep(0.0698, 0.4226, e));
        col = mix(col, uZen, smoothstep(0.4226, 1.0, e));
        float c = dot(d, uSunDir), cp = max(c, 0.0);
        // cirrus: thin streaks only (no cloud mass), brighter toward the sun, gone below 4 degrees
#if CIRRUS_TAPS > 0
        float fade = smoothstep(0.07, 0.25, e);
        vec2 uv = d.xz / (e + 0.12) * uCirrusScale + vec2(uTime * 0.0012, 0.0);
        float s = texture2D(uCirrusMap, uv).r;
#if CIRRUS_TAPS > 1
        s = s * 0.7 + texture2D(uCirrusMap, uv * 2.3 + vec2(0.37, 0.11)).r * 0.3;
#endif
        float streak = smoothstep(uCirrus.z, uCirrus.w, s) * uCirrus.x * fade * (0.45 + uCirrus.y * pow(cp, 6.0));
        col = mix(col, uGlowCol, clamp(streak, 0.0, 1.0));
#endif
        // the glow: tight round the sun, a breath wider (no bloom over half the sky)
        float glow = uSun.z * pow(cp, 900.0) + uSun.w * pow(cp, 14.0);
        col = mix(col, uGlowCol, clamp(glow, 0.0, 1.0));
        // the disc, above 1.0: the grade's shoulder rolls it to near white
#ifdef SKY_GRADE_DISC
        vec3 disc = jjGrade(vec3(uSun.y));
#else
        vec3 disc = vec3(1.0);
#endif
        col = mix(col, disc, smoothstep(uSun.x - 0.00002, uSun.x + 0.00002, c));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2000, 48, 24), mat);
  dome.name = 'sky';
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  dome.onBeforeRender = (r, s, cam) => { dome.position.copy(cam.position); dome.updateMatrixWorld(); };
  return dome;
}

/** The sun glare: a small additive quad (±halfDeg), gain * exp2(-k r^2) (r in degrees), JJ_NO_GRADE, on the far plane with the depth test ON, so it never
 *  covers the rider, a ridge or the snow: only the sky and the panorama round the sun. */
export function buildPeakGlare(/* { tier } */) {
  const G = AAA().sky?.glare;
  if (!G?.gain) return buildGlare();
  const mat = new THREE.ShaderMaterial({
    name: 'PeakGlare', transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    defines: { JJ_NO_GRADE: 1 },
    uniforms: { uSunDir: SHARED.uSunDir, uSun: { value: new THREE.Color(AAA().sky.sun?.glow || '#FFFFFF') }, uG: { value: new THREE.Vector3(G.gain, G.k, G.halfDeg) } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        vec4 p = projectionMatrix * viewMatrix * w;
        gl_Position = p.xyww; // on the far plane: anything drawn in front of the sky hides it
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir, uSun, uG;
      varying vec3 vWorld;
      void main() {
        float c = dot(normalize(vWorld - cameraPosition), uSunDir);
        float r2 = max(2.0 * (1.0 - c), 0.0) * 3282.8; // (degrees from the sun)^2: 2(1 - cos r) ~ r^2, 3282.8 = (180 / pi)^2
        float g = uG.x * exp2(-uG.y * r2) * (1.0 - smoothstep(uG.z * uG.z * 0.6, uG.z * uG.z, r2));
        gl_FragColor = vec4(uSun * g, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const size = 2 * 1000 * Math.tan(THREE.MathUtils.degToRad(G.halfDeg));
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  quad.name = 'glare';
  quad.frustumCulled = false;
  quad.renderOrder = 100;
  quad.onBeforeRender = (r, s, cam) => {
    quad.position.copy(cam.position).addScaledVector(SHARED.uSunDir.value, 1000);
    quad.lookAt(cam.position);
    quad.updateMatrixWorld();
  };
  return quad;
}
