// APEX DROP next — sun, sky light, shadows, post and grade (owned by WS2).
//
// Interface (kept from WS0):
//   new NextLighting(ctx)     ctx = { scene, renderer, camera, tier, scaler, sky }
//   update(frame)             frame = { cameraPos, biomeInfo, riderPos, time }
//   render()                  renders the scene through post to the canvas
//   resize(w, h)              also picks up tier / resolution-scale changes from the AutoScaler
//   setApexIntensity(k)       0..1, the apex boost (bloom, saturation and exposure lift)
//   nearCascadeOnly(root)     meshes under root cast into the near cascade only
//   adoptRider(rider)         local rider: near-cascade caster + soft tinted contact shadow
//
// Lights: one sun (the CSM cascade lights share colour, intensity and direction; direction comes
// from atmosphere.uSunDir, set by sky/), one hemisphere light whose sky colour is what shadowed
// up-facing surfaces receive (the coloured shadows), and scene.environment from the sky for IBL.
// Shadows: lighting/shadows.js. Post: lighting/post.js. Parameters: lighting/params.js.
// Display: the post chain tone-maps and grades itself (renderer.toneMapping = None); its exact
// transform (lighting/grade.js) is registered with sky/tonemap.js setDisplayCurve, per biome, so
// the sky's display-referred colours land on screen as authored. Contract: the curve reaches
// white at `white` (2.5, after exposure), the sky stays below it, the bloom threshold sits just
// above it, so only the sun and light-source emissives (lifted by `emissive`) bloom.
// Toy render style: 'toon' (lighting/toon.js: banded sun ramp, coloured shade, matte specular;
// opt out with material.userData.noToon), ink outlines from depth in the post chain's final
// pass (high: 8 taps, medium: 4, low: off), flat grade (no clarity, sharpen, shafts or
// starburst; bloom kept small and only above the white point = emissives and the sun).
// Shader hooks on every lit adopted material: 'toon', 'rim' (thin banded sun rim + sky edge
// light) and 'glow' (emissive lift).
// Debug: ?greykit=1 turns every adopted material neutral grey (judge the light alone);
//        ?tonemap=agx swaps the parametric Neutral curve for AgX for comparison.

import * as THREE from 'three';
import { atmosphere } from '../core/atmosphere.js';
import { registry, chainHook } from '../core/materials.js';
import { SKY_PARAMS } from '../sky/params.js';
import { LIGHT_PARAMS, LIGHT_TIERS } from './params.js';
import { SunShadows } from './shadows.js';
import { PostChain } from './post.js';
import { makeDisplayCurve, neutralPeak } from './grade.js';
import { setDisplayCurve } from '../sky/tonemap.js';
import { TOON, injectToon } from './toon.js';

const NUM = [
  'contactTint', 'clarity', 'rim', 'rimSky', 'sunIntensity', 'hemiIntensity', 'envIntensity', 'hemiWithEnv', 'exposure', 'shadowSoftness',
  'saturation', 'contrast', 'pivot', 'shadowAmt', 'highAmt', 'balance', 'vignette', 'bloom',
  'bloomThreshold', 'bloomScatter', 'shafts', 'starburst', 'sunHalo', 'white', 'emissive',
  'toon', 'toonEdge', 'toonEdge2', 'toonMid', 'toonSoft', 'shadeAmt', 'toonSpec', 'ink', 'inkNear', 'inkFar',
];
const COL = ['sunColor', 'hemiSky', 'hemiGround', 'shadowTint', 'highTint', 'vignetteColor', 'shade'];
const VEC = ['lift', 'gamma', 'gain', 'tone'];

function compile(p) {
  const out = {};
  for (const k of NUM) out[k] = p[k];
  for (const k of COL) out[k] = new THREE.Color(p[k]); // sRGB hex -> linear
  for (const k of VEC) out[k] = p[k].slice();
  return out;
}

function makeBlend() {
  const o = {};
  for (const k of NUM) o[k] = 0;
  for (const k of COL) o[k] = new THREE.Color();
  for (const k of VEC) o[k] = [0, 0, 0];
  return o;
}

const _v = new THREE.Vector3();
const _f = new THREE.Vector3();
const _sunUv = new THREE.Vector2();
const _size = new THREE.Vector2();
// Sun rim / back light: a fresnel edge term on lit materials, strongest when the camera looks
// toward the sun (backlit riders, props and ridges get a warm rim). Up-facing surfaces (track
// and terrain floors) are excluded so the ground never washes out. Shared uniform objects: one
// update per frame for every material. Opt out with material.userData.noRim = true.
const RIM = {
  uApexRim: { value: new THREE.Vector3() }, // sun colour x strength (linear)
  uApexRimSky: { value: new THREE.Vector3() }, // sky colour x strength: view-facing edge light
  uApexRimSun: atmosphere.uSunDir,
};
const RIM_PARS = /* glsl */ `
uniform vec3 uApexRim;
uniform vec3 uApexRimSky;
uniform vec3 uApexRimSun;
`;
const RIM_FRAG = /* glsl */ `
{
  // toy rim: a thin band on the silhouette (smoothstep on 1 - N.V, not a soft fresnel glow)
  vec3 rimS = normalize( ( viewMatrix * vec4( uApexRimSun, 0.0 ) ).xyz );
  vec3 rimV = geometryViewDir;
  vec3 rimN = normalize( geometryNormal );
  float rimF = smoothstep( 0.5, 0.8, 1.0 - saturate( dot( rimN, rimV ) ) );
  float rimBack = saturate( dot( -rimV, rimS ) * 0.6 + 0.4 );
  float rimWrap = saturate( dot( rimN, rimS ) * 0.66 + 0.34 );
  float rimUp = ( vec4( rimN, 0.0 ) * viewMatrix ).y;
  float rimK = rimF * rimBack * rimWrap * ( 1.0 - smoothstep( 0.5, 0.85, rimUp ) );
  outgoingLight += uApexRim * rimK * mix( diffuseColor.rgb, vec3( 1.0 ), 0.45 );
  // sky-coloured edge light in every view direction: silhouettes separate from the ground
  float rimE = rimF * ( 1.0 - smoothstep( 0.3, 0.8, rimUp ) );
  outgoingLight += uApexRimSky * rimE * mix( diffuseColor.rgb, vec3( 1.0 ), 0.6 );
}
`;
function injectRim(shader) {
  if (!shader.fragmentShader.includes('#include <opaque_fragment>')) return;
  if (!shader.fragmentShader.includes('#include <lights_fragment_begin>')) return;
  Object.assign(shader.uniforms, RIM);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\n' + RIM_PARS)
    .replace('#include <opaque_fragment>', RIM_FRAG + '\n#include <opaque_fragment>');
}
// Emissive glow: light-source emissives (emissive x intensity >= ~1: rider lights, gate lamps,
// jets) are lifted above the display white point so they, and only they (plus the sun), reach
// the bloom threshold. Self-lit tints (< ~0.8, e.g. pickups and trims) keep their shading.
// One shared uniform, per-biome strength.
const GLOW = { uApexGlow: { value: 1 } };
const GLOW_FRAG = /* glsl */ `
{
  float glowE = max( totalEmissiveRadiance.r, max( totalEmissiveRadiance.g, totalEmissiveRadiance.b ) );
  totalEmissiveRadiance *= mix( 1.0, uApexGlow, smoothstep( 0.8, 1.1, glowE ) );
}
`;
function injectGlow(shader) {
  if (!shader.fragmentShader.includes('#include <aomap_fragment>')) return;
  if (!shader.fragmentShader.includes('totalEmissiveRadiance')) return;
  Object.assign(shader.uniforms, GLOW);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uApexGlow;')
    .replace('#include <aomap_fragment>', GLOW_FRAG + '\n#include <aomap_fragment>');
}

const LIT = (m) =>
  m && (m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshToonMaterial);

let _contactTex = null;
/** Tight radial falloff: dark core under the board/wheels, gone by ~0.8 m. */
function contactTexture() {
  if (_contactTex) return _contactTex;
  const n = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const g = cv.getContext('2d');
  const grd = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  grd.addColorStop(0.0, 'rgba(255,255,255,0.92)');
  grd.addColorStop(0.2, 'rgba(255,255,255,0.7)');
  grd.addColorStop(0.38, 'rgba(255,255,255,0.3)');
  grd.addColorStop(0.55, 'rgba(255,255,255,0.08)');
  grd.addColorStop(0.72, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, n, n);
  _contactTex = new THREE.CanvasTexture(cv);
  _contactTex.colorSpace = THREE.SRGBColorSpace;
  return _contactTex;
}

const LUMA = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

/** Luma-normalised tint, mixed toward white by (1 - amt), into a Vector3. */
function tintInto(out, col, amt) {
  const l = Math.max(1e-4, LUMA(col));
  out.set(1 + (col.r / l - 1) * amt, 1 + (col.g / l - 1) * amt, 1 + (col.b / l - 1) * amt);
}

export class NextLighting {
  constructor(ctx) {
    this.ctx = ctx;
    const { scene, renderer, camera } = ctx;
    const q = new URLSearchParams(window.location.search);
    this.greykit = q.get('greykit') === '1';
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = true;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.toneMappingExposure = 1.0;

    this.params = {};
    for (const [id, p] of Object.entries(LIGHT_PARAMS)) this.params[id] = compile(p);
    this.cur = makeBlend();

    this.hemi = new THREE.HemisphereLight('#7d93ff', '#e8eef8', 2.0);
    this.hemi.name = 'next:hemi';
    scene.add(this.hemi);

    if (this.greykit) registry.onCreate.push((m) => this._grey(m));
    for (const m of registry.materials) if (this.greykit) this._grey(m);
    this.shadows = new SunShadows(ctx);
    const rim = (m) => {
      if (LIT(m) && !m.userData.noToon) chainHook(m, 'toon', injectToon);
      if (LIT(m) && !m.userData.noRim) chainHook(m, 'rim', injectRim);
      if (LIT(m) && !this.greykit) chainHook(m, 'glow', injectGlow);
    };
    registry.onCreate.push(rim);
    for (const m of registry.materials) rim(m);
    this.post = new PostChain(renderer, scene, camera);
    const tone = q.get('tonemap');
    if (tone === 'agx') this.post.toneOverride = 'agx';
    this._registerDisplayCurve(tone === 'agx');

    // Fallback image-based light until the sky provides scene.environment: one tiny PMREM per
    // biome of an analytic sky gradient (sky/params.js colours + a soft sun lobe), built once.
    this.fallbackEnv = {};
    if (!this.greykit) this._buildFallbackEnv();
    this.contact = null;

    this.apex = 0;
    this.apexTarget = 0;
    this._tierKey = '';
    this._sunVisible = 0;
    this._configure();
    this.resize();
  }

  /** The sky authors display-referred colours and inverts the display curve at load: give it
   *  the post chain's real transform (exposure, tone map and grade) for the biome it compiles. */
  _registerDisplayCurve(skip) {
    if (skip) return;
    const curves = {};
    for (const [id, p] of Object.entries(this.params)) curves[id] = makeDisplayCurve(p);
    let biome = 'alpine';
    const sky = this.ctx.sky;
    // sky/index.js compiles each biome lazily through _get(id): note which one it is compiling.
    if (sky && typeof sky._get === 'function' && !sky.__apexCurve) {
      sky.__apexCurve = true;
      const get = sky._get.bind(sky);
      sky._get = (id) => {
        biome = curves[id] ? id : 'alpine';
        return get(id);
      };
    }
    setDisplayCurve((lin, out) => curves[biome](lin, out));
  }

  _grey(m) {
    if (!m || m.isShaderMaterial || m.isRawShaderMaterial) return;
    if (m.color) m.color.setRGB(0.42, 0.42, 0.42);
    const cutout = m.transparent || m.alphaTest > 0;
    if ('map' in m && !cutout) m.map = null; // keep alpha maps (blob shadows, cutout cards)
    if ('emissive' in m && m.emissive) m.emissive.setRGB(0, 0, 0);
    if ('emissiveMap' in m) m.emissiveMap = null;
    m.vertexColors = false;
    if ('metalness' in m) m.metalness = 0;
    if ('roughness' in m) m.roughness = 0.85;
    m.needsUpdate = true;
  }

  _configure() {
    const { scaler } = this.ctx;
    const tier = scaler ? scaler.tier : this.ctx.tier;
    const id = tier.id || 'high';
    const lt = LIGHT_TIERS[id] || LIGHT_TIERS.high;
    // toy style: shafts are off in every biome (no bloom haze); skip their target unless a biome
    // turns them back on
    const anyShafts = Object.values(LIGHT_PARAMS).some((b) => b.shafts > 0);
    const shafts = anyShafts && !!(scaler ? scaler.knob('lightShafts') : tier.lightShafts);
    const slowFar = !!(scaler && scaler.shed.has('farCascade'));
    const key = `${id}|${shafts}|${slowFar}`;
    if (key === this._tierKey) return;
    this._tierKey = key;
    this.shadows.configure(lt);
    this.shadows.setSlowFar(slowFar);
    this.post.configure({
      msaa: tier.msaa || 0,
      bloomLevels: tier.bloom ? lt.bloomLevels : 0,
      bloomToHalf: lt.bloomToHalf,
      fxaa: lt.fxaa,
      sharpen: lt.sharpen,
      shafts,
      ink: this.greykit ? 0 : lt.ink,
    });
  }

  /** Per-biome light + grade at the WS11 weather front's swap weight (core/transition.js). */
  _blend(tr) {
    const a = this.params[tr.a] || this.params.alpine;
    const b = this.params[tr.b] || a;
    const t = tr.swap;
    const c = this.cur;
    for (const k of NUM) c[k] = a[k] + (b[k] - a[k]) * t;
    for (const k of COL) c[k].copy(a[k]).lerp(b[k], t);
    for (const k of VEC) for (let i = 0; i < a[k].length; i++) c[k][i] = a[k][i] + (b[k][i] - a[k][i]) * t;
    return c;
  }

  nearCascadeOnly(root) {
    this.shadows.nearCascadeOnly(root);
  }

  /** Local rider: cast into the near cascade only, and turn its legacy blob into a tight,
   *  sky-tinted contact shadow (the cascades draw the real cast shadow). */
  adoptRider(rider) {
    if (!rider) return;
    if (rider.root) this.nearCascadeOnly(rider.root);
    const blob = rider.shadow;
    if (!blob || !blob.material || blob.userData.__apexContact) return;
    blob.userData.__apexContact = true;
    blob.userData.budget = 'localRider';
    const m = blob.material;
    m.map = contactTexture();
    m.color.setRGB(0.05, 0.06, 0.12);
    m.needsUpdate = true;
    this.contact = blob;
  }

  _buildFallbackEnv() {
    const { renderer } = this.ctx;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const geo = new THREE.SphereGeometry(10, 32, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZen: { value: new THREE.Color() },
        uHor: { value: new THREE.Color() },
        uGnd: { value: new THREE.Color() },
        uSun: { value: new THREE.Color() },
        uDir: { value: new THREE.Vector3() },
      },
      vertexShader: /* glsl */ `varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uZen, uHor, uGnd, uSun, uDir; varying vec3 vD;
        void main() {
          vec3 d = normalize(vD);
          float up = clamp(d.y, -1.0, 1.0);
          vec3 sky = mix(uHor, uZen, pow(max(up, 0.0), 0.45));
          vec3 c = up >= 0.0 ? sky : mix(uHor, uGnd, smoothstep(0.0, 0.25, -up));
          float s = max(dot(d, uDir), 0.0);
          c += uSun * (pow(s, 24.0) * 1.5 + pow(s, 4.0) * 0.25);
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    const mesh = new THREE.Mesh(geo, mat);
    const sc = new THREE.Scene();
    sc.add(mesh);
    const u = mat.uniforms;
    for (const [id, sp] of Object.entries(SKY_PARAMS)) {
      const lp = LIGHT_PARAMS[id] || LIGHT_PARAMS.alpine;
      u.uZen.value.set(sp.zenith);
      u.uHor.value.set(sp.horizon);
      u.uGnd.value.set(lp.hemiGround).multiplyScalar(0.55);
      u.uSun.value.set(sp.sunColor);
      const az = THREE.MathUtils.degToRad(sp.sunAzimuth);
      const el = THREE.MathUtils.degToRad(sp.sunElevation);
      u.uDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
      const rt = pmrem.fromScene(sc, 0, 0.1, 100, { size: 64 });
      this.fallbackEnv[id] = rt.texture;
    }
    geo.dispose();
    mat.dispose();
    pmrem.dispose();
  }

  update(frame) {
    const { scene, camera, sky } = this.ctx;
    const tr = frame.transition;
    const p = this._blend(tr);
    const sunDir = atmosphere.uSunDir.value;

    // apex boost eases in and out
    this.apex += (this.apexTarget - this.apex) * 0.12;
    const ax = this.apex;

    // sun: dims and warms as it nears the horizon so a grazing sun never reads harsh
    const el = Math.max(0, sunDir.y);
    const horizon = THREE.MathUtils.smoothstep(el, 0.0, 0.12);
    // weather front at a biome border: the sun dims (overcast) around the swap
    const sunI = p.sunIntensity * (0.55 + 0.45 * horizon) * (1 - tr.params.sunDip * tr.front);
    this.shadows.update(sunDir, p.sunColor, sunI);
    this.shadows.setSoftness(p.shadowSoftness);

    // sky light / IBL (the sky's env map when it has one, else the per-biome fallback)
    const envTex = (sky && sky.environment) || this.fallbackEnv[tr.swap < 0.5 ? tr.a : tr.b] || null;
    if (scene.environment !== envTex) scene.environment = envTex;
    const env = !!scene.environment;
    this.hemi.color.copy(p.hemiSky);
    this.hemi.groundColor.copy(p.hemiGround);
    this.hemi.intensity = p.hemiIntensity * (env ? p.hemiWithEnv : 1);
    if (env) scene.environmentIntensity = p.envIntensity;

    // rim / back light from the sun
    RIM.uApexRim.value.set(p.sunColor.r, p.sunColor.g, p.sunColor.b).multiplyScalar(p.rim);
    RIM.uApexRimSky.value.set(p.hemiSky.r, p.hemiSky.g, p.hemiSky.b).multiplyScalar(p.rimSky);

    // toon ramp and coloured shade (lighting/toon.js)
    TOON.uApexToonKey.value = Math.max(p.sunColor.r, p.sunColor.g, p.sunColor.b) * sunI;
    TOON.uApexToonBand.value.set(p.toonEdge, p.toonEdge2, p.toonMid, p.toonSoft);
    TOON.uApexToonAmt.value = p.toon;
    {
      const l = Math.max(1e-4, LUMA(p.shade));
      TOON.uApexToonShade.value.set(p.shade.r / l, p.shade.g / l, p.shade.b / l, this.greykit ? 0 : p.shadeAmt);
    }
    TOON.uApexToonSpec.value = p.toonSpec;

    // ink outlines (post.js final pass)
    this.post.setInk(p.ink, p.inkNear, p.inkFar, this.ctx.camera);

    // contact shadow: tinted by the shadowed-sky colour, never neutral grey/black
    if (this.contact && !this.greykit) {
      this.contact.material.color.copy(p.hemiSky).multiplyScalar(p.contactTint);
    }

    // grade uniforms
    const u = this.post.u;
    const exposure = p.exposure * (1 + 0.05 * ax);
    u.uExposure.value = exposure;
    atmosphere.uExposure.value = exposure;
    this.post.bloomStrength = p.bloom * (1 + 0.7 * ax); // post normalises by the level weights
    this.post.scatter = p.bloomScatter;
    this.post.uPre.uThreshold.value.set(p.bloomThreshold * (1 - 0.08 * ax), 0.15, 8);
    u.uTone.value.set(p.tone[0], p.tone[1], 1 / neutralPeak(p.white, p.tone[0]));
    u.uWhite.value = p.white;
    GLOW.uApexGlow.value = p.emissive * (1 + 0.3 * ax);
    u.uLift.value.set(p.lift[0], p.lift[1], p.lift[2]);
    u.uGammaInv.value.set(1 / p.gamma[0], 1 / p.gamma[1], 1 / p.gamma[2]);
    u.uGain.value.set(p.gain[0] * (1 + 0.03 * ax), p.gain[1] * (1 + 0.015 * ax), p.gain[2]);
    u.uSat.value = p.saturation + 0.1 * ax;
    u.uContrast.value.set(p.contrast, p.pivot);
    tintInto(u.uShadowTint.value, p.shadowTint, p.shadowAmt);
    tintInto(u.uHighTint.value, p.highTint, p.highAmt);
    u.uBalance.value = p.balance;
    u.uVig.value.x = p.vignette;
    u.uClarity.value.x = p.clarity;
    u.uVigColor.value.set(p.vignetteColor.r, p.vignetteColor.g, p.vignetteColor.b);

    // sun on screen: light shafts (high tier) and the starburst
    this._shaft = 0;
    let sunVis = 0;
    camera.getWorldDirection(_f);
    const facing = _f.dot(sunDir);
    if (facing > 0.05) {
      _v.copy(camera.position).addScaledVector(sunDir, 1000).project(camera);
      const edge = Math.max(Math.abs(_v.x), Math.abs(_v.y));
      sunVis = THREE.MathUtils.smoothstep(1.6 - edge, 0.0, 0.6) * THREE.MathUtils.smoothstep(facing, 0.05, 0.35);
      _sunUv.set(_v.x * 0.5 + 0.5, _v.y * 0.5 + 0.5);
    }
    if (this.post.shaftsOn && p.shafts > 0.001) this._shaft = p.shafts * sunVis;
    u.uShaft.value.set(p.sunColor.r, p.sunColor.g, p.sunColor.b).multiplyScalar(this._shaft);
    const onScreen = sunVis > 0 && _sunUv.x > 0 && _sunUv.x < 1 && _sunUv.y > 0 && _sunUv.y < 1;
    u.uSun.value.set(_sunUv.x, _sunUv.y, onScreen ? p.starburst * sunVis : 0, u.uVig.value.y);
    u.uSunHalo.value = onScreen ? p.sunHalo * sunVis : 0;
    // starburst / halo take the SKY's sun colour (the disc's hue), not the light's
    // (pushed toward white: added to an already sun-coloured sky, a pure hue would not show)
    const sc = atmosphere.uSunColor.value;
    u.uSunColor.value.set(sc.r * 0.5 + 0.5, sc.g * 0.5 + 0.5, sc.b * 0.5 + 0.5);
  }

  resize() {
    this._configure();
    const size = this.ctx.renderer.getDrawingBufferSize(_size);
    this.post.setSize(size.x, size.y);
  }

  setApexIntensity(k) {
    this.apexTarget = Math.max(0, Math.min(1, Number(k) || 0));
  }

  render() {
    this.post.render(this._shaft > 0 ? _sunUv : null, this._shaft || 0);
  }
}
