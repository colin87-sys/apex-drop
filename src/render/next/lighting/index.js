// APEX DROP next — sun, sky light, shadows, post and grade (owned by WS2).
//
// Interface (kept from WS0):
//   new NextLighting(ctx)     ctx = { scene, renderer, camera, tier, scaler, sky }
//   update(frame)             frame = { cameraPos, biomeInfo, riderPos, time }
//   render()                  renders the scene through post to the canvas
//   resize(w, h)              also picks up tier / resolution-scale changes from the AutoScaler
//   setApexIntensity(k)       0..1, the apex boost (bloom, saturation and exposure lift)
//   nearCascadeOnly(root)     meshes under root cast into the near cascade only
//
// Lights: one sun (the CSM cascade lights share colour, intensity and direction; direction comes
// from atmosphere.uSunDir, set by sky/), one hemisphere light whose sky colour is what shadowed
// up-facing surfaces receive (the coloured shadows), and scene.environment from the sky for IBL.
// Shadows: lighting/shadows.js. Post: lighting/post.js. Parameters: lighting/params.js.
// Debug: ?greykit=1 turns every adopted material neutral grey (judge the light alone);
//        ?tonemap=agx swaps the parametric Neutral curve for AgX for comparison.

import * as THREE from 'three';
import { atmosphere } from '../core/atmosphere.js';
import { registry } from '../core/materials.js';
import { LIGHT_PARAMS, LIGHT_TIERS } from './params.js';
import { SunShadows } from './shadows.js';
import { PostChain } from './post.js';

const NUM = [
  'sunIntensity', 'hemiIntensity', 'envIntensity', 'hemiWithEnv', 'exposure', 'shadowSoftness',
  'saturation', 'contrast', 'pivot', 'shadowAmt', 'highAmt', 'balance', 'vignette', 'bloom',
  'bloomThreshold', 'shafts', 'starburst',
];
const COL = ['sunColor', 'hemiSky', 'hemiGround', 'shadowTint', 'highTint', 'vignetteColor'];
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
    this.post = new PostChain(renderer, scene, camera);
    const tone = q.get('tonemap');
    if (tone === 'agx') this.post.toneOverride = 'agx';

    this.apex = 0;
    this.apexTarget = 0;
    this._tierKey = '';
    this._sunVisible = 0;
    this._configure();
    this.resize();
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
    const shafts = !!(scaler ? scaler.knob('lightShafts') : tier.lightShafts);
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
    });
  }

  _blend(info) {
    const a = this.params[info.biome.id] || this.params.alpine;
    const b = this.params[info.nextBiome.id] || a;
    const t = info.blend || 0;
    const c = this.cur;
    for (const k of NUM) c[k] = a[k] + (b[k] - a[k]) * t;
    for (const k of COL) c[k].copy(a[k]).lerp(b[k], t);
    for (const k of VEC) for (let i = 0; i < a[k].length; i++) c[k][i] = a[k][i] + (b[k][i] - a[k][i]) * t;
    return c;
  }

  nearCascadeOnly(root) {
    this.shadows.nearCascadeOnly(root);
  }

  update(frame) {
    const { scene, camera, sky } = this.ctx;
    const p = this._blend(frame.biomeInfo);
    const sunDir = atmosphere.uSunDir.value;

    // apex boost eases in and out
    this.apex += (this.apexTarget - this.apex) * 0.12;
    const ax = this.apex;

    // sun: dims and warms as it nears the horizon so a grazing sun never reads harsh
    const el = Math.max(0, sunDir.y);
    const horizon = THREE.MathUtils.smoothstep(el, 0.0, 0.12);
    const sunI = p.sunIntensity * (0.55 + 0.45 * horizon);
    this.shadows.update(sunDir, p.sunColor, sunI);
    this.shadows.setSoftness(p.shadowSoftness);

    // sky light / IBL
    if (sky && sky.environment && scene.environment !== sky.environment) scene.environment = sky.environment;
    const env = !!scene.environment;
    this.hemi.color.copy(p.hemiSky);
    this.hemi.groundColor.copy(p.hemiGround);
    this.hemi.intensity = p.hemiIntensity * (env ? p.hemiWithEnv : 1);
    if (env) scene.environmentIntensity = p.envIntensity;

    // grade uniforms
    const u = this.post.u;
    const exposure = p.exposure * (1 + 0.05 * ax);
    u.uExposure.value = exposure;
    atmosphere.uExposure.value = exposure;
    const levels = Math.max(1, this.post.levels);
    u.uBloom.value = (p.bloom * (1 + 0.7 * ax)) / levels;
    this.post.uPre.uThreshold.value.set(p.bloomThreshold * (1 - 0.08 * ax), 0.45, 48);
    u.uTone.value.set(p.tone[0], p.tone[1]);
    u.uLift.value.set(p.lift[0], p.lift[1], p.lift[2]);
    u.uGammaInv.value.set(1 / p.gamma[0], 1 / p.gamma[1], 1 / p.gamma[2]);
    u.uGain.value.set(p.gain[0] * (1 + 0.03 * ax), p.gain[1] * (1 + 0.015 * ax), p.gain[2]);
    u.uSat.value = p.saturation + 0.1 * ax;
    u.uContrast.value.set(p.contrast, p.pivot);
    tintInto(u.uShadowTint.value, p.shadowTint, p.shadowAmt);
    tintInto(u.uHighTint.value, p.highTint, p.highAmt);
    u.uBalance.value = p.balance;
    u.uVig.value.x = p.vignette;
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
    u.uSunColor.value.set(p.sunColor.r, p.sunColor.g, p.sunColor.b);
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
