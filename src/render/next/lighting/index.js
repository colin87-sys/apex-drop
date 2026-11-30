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
// Graffiti cel style: 'toon' (lighting/toon.js: hard 2-tone sun ramp, deep saturated shade hue,
// matte specular; opt out with material.userData.noToon), 'halftone' (toon.js: screen-space dot
// screen + shade multiplier on every lit material incl. WS3's TOON_LIGHT family, chained last;
// opt out with userData.noHalftone), weight-varied ink outlines and a hard coloured screen-space
// rim from depth in the post chain's final pass (high: silhouette 8 + crease 4 + rim 2 taps,
// medium/low: 4 + 1), saturated high-contrast grade, bloom only above the white point
// (emissives and the sun).
// Shader hooks on every lit adopted material: 'toon', 'rim' (hard rim band in the biome rim
// colour + rim-class alpha tag for the post rim), 'glow' (emissive lift), 'halftone'.
// Debug: ?greykit=1 turns every adopted material neutral grey (judge the light alone);
//        ?tonemap=agx swaps the parametric Neutral curve for AgX for comparison.

import * as THREE from 'three';
import { atmosphere } from '../core/atmosphere.js';
import { registry, chainHook } from '../core/materials.js';
import { SKY_PARAMS } from '../sky/params.js';
import { LIGHT_PARAMS, LIGHT_TIERS, KEY_DEFAULTS } from './params.js';
import { SunShadows } from './shadows.js';
import { PostChain } from './post.js';
import { makeDisplayCurve, neutralPeak } from './grade.js';
import { setDisplayCurve } from '../sky/tonemap.js';
import { TOON, HALFTONE, FORM, HERO, injectToon, injectHalftone, injectForm, injectHeroKey } from './toon.js';

const NUM = [
  'contactTint', 'clarity', 'rim', 'rimSky', 'sunIntensity', 'hemiIntensity', 'envIntensity', 'hemiWithEnv', 'exposure', 'shadowSoftness',
  'saturation', 'contrast', 'pivot', 'shadowAmt', 'highAmt', 'balance', 'vignette', 'bloom',
  'bloomThreshold', 'bloomScatter', 'shafts', 'starburst', 'sunHalo', 'white', 'emissive',
  'toon', 'toonEdge', 'toonEdge2', 'toonMid', 'toonSoft', 'toonForm', 'shadeAmt', 'toonSpec', 'ink', 'inkNear', 'inkFar',
  'inkFarW', 'inkTaper0', 'inkTaper1', 'inkCrease', 'shadeMulAmt', 'dotCell', 'dotCov', 'dotFringe', 'dotAmt',
  'rimPost', 'rimTerrain', 'rimTop', 'rimNear', 'rimFar',
  'keySwing', 'keyAz', 'keyElev', 'rimHero', 'rimHeroStart', 'toonGrad',
  'formLit', 'formCore', 'formWarm', 'formAmt', 'formGnd', 'formGndAt', 'formGndTo', 'heroSide', 'heroUp', 'heroFront',
];
const COL = ['sunColor', 'hemiSky', 'hemiGround', 'shadowTint', 'highTint', 'vignetteColor', 'shade', 'shadeMul', 'dotColor', 'rimColor', 'formLo', 'formHi', 'formCoreCol'];
const VEC = ['lift', 'gamma', 'gain', 'tone'];

function compile(p0) {
  const p = { ...KEY_DEFAULTS, ...p0 };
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
const _ink = { strength: 1, near: 90, far: 320, farWidth: 0.4, taperStart: 12, taperEnd: 120, crease: 0.7 };
const _rim = { strength: 1, near: 45, far: 110, terrain: 0, top: 0.5, dir: new THREE.Vector2(-1, 0) };
// Material rim: a thin HARD band on curved silhouettes (smoothstep on 1 - N.V), in the biome's
// rim colour, strongest on the side facing away from the sun (the graffiti "kicker" light).
// Up-facing surfaces (track and terrain floors) are excluded so the ground never washes out.
// The screen-space rim in the post pass (lighting/post.js) does the bold silhouette rim; this
// one adds the rim on curved interior forms (helmets, rails, tubes). Rim-class materials also
// tag the scene target's alpha (OPAQUE only: alpha 0 = rim class, 1 = everything else) so the
// post rim is full strength on riders / course / props and weak on terrain.
// Shared uniform objects: one update per frame for every material. Opt out with
// material.userData.noRim = true.
const RIM = {
  uApexRim: { value: new THREE.Vector3() }, // rim colour x strength (linear)
  uApexRimSky: { value: new THREE.Vector3() }, // sky colour x strength: view-facing edge light
  uApexRimSun: { value: new THREE.Vector3(0, 1, 0) }, // the cel KEY direction (not the sky's sun)
  uApexRimHero: { value: new THREE.Vector2(0.5, 0.95) }, // hero band start (1 - N.V), strength
};
const RIM_PARS = /* glsl */ `
uniform vec3 uApexRim;
uniform vec3 uApexRimSky;
uniform vec3 uApexRimSun;
uniform vec2 uApexRimHero;
`;
function rimFrag(hero) {
  return /* glsl */ `
{
  vec3 rimS = normalize( ( viewMatrix * vec4( uApexRimSun, 0.0 ) ).xyz );
  vec3 rimV = geometryViewDir;
  vec3 rimN = normalize( geometryNormal );
  float rimX = 1.0 - saturate( dot( rimN, rimV ) );
  // away from the key in screen space (kicker side)
  float rimSd = smoothstep( -0.15, 0.25, -dot( normalize( rimN.xy + 1e-4 ), normalize( rimS.xy + 1e-4 ) ) );
  // toward the key in screen space (the hero's lit side)
  float rimSk = smoothstep( -0.05, 0.35, dot( normalize( rimN.xy + 1e-4 ), normalize( rimS.xy + 1e-4 ) ) );
  float rimUp = ( vec4( rimN, 0.0 ) * viewMatrix ).y;
${
  hero
    ? `  // hero (rider): a wide HARD band on the KEY side only (lit edge), none on the shade side;
  // the rider's ramp reads the hero key (uApexHeroKey, view space)
  rimS = uApexHeroKey;
  rimSk = smoothstep( -0.05, 0.35, dot( normalize( rimN.xy + 1e-4 ), normalize( rimS.xy + 1e-4 ) ) );
  float rimF = smoothstep( uApexRimHero.x, uApexRimHero.x + 0.025, rimX );
  float rimK = rimF * rimSk * smoothstep( 0.0, 0.2, dot( rimN, rimS ) ) * ( 1.0 - smoothstep( 0.4, 0.75, rimUp ) ) * uApexRimHero.y;`
    : `  float rimF = smoothstep( 0.66, 0.7, rimX );
  float rimK = rimF * ( 0.35 + 0.65 * rimSk ) * ( 1.0 - smoothstep( 0.45, 0.8, rimUp ) ) * 0.8;`
}
  outgoingLight = mix( outgoingLight, uApexRim, saturate( rimK ) );
  float rimE = smoothstep( 0.66, 0.7, rimX ) * ( 1.0 - smoothstep( 0.3, 0.8, rimUp ) );
  outgoingLight += uApexRimSky * rimE * mix( diffuseColor.rgb, vec3( 1.0 ), 0.6 );
}
`;
}
const RIM_TAG = /* glsl */ `
#if defined( OPAQUE ) && !defined( PREMULTIPLIED_ALPHA )
  gl_FragColor.a = 0.0; // rim class for the post rim
#endif
`;
function rimHook(hero) {
  const frag = rimFrag(hero);
  return function injectRim(shader) {
    if (!shader.fragmentShader.includes('#include <opaque_fragment>')) return;
    if (!shader.fragmentShader.includes('#include <lights_fragment_begin>')) return;
    Object.assign(shader.uniforms, RIM);
    if (hero) Object.assign(shader.uniforms, HERO);
    const pars = hero && !shader.fragmentShader.includes('uniform vec3 uApexHeroKey;') ? RIM_PARS + 'uniform vec3 uApexHeroKey;\n' : RIM_PARS;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + pars)
      .replace('#include <opaque_fragment>', frag + '\n#include <opaque_fragment>\n' + RIM_TAG);
  };
}
const injectRim = rimHook(false);
const injectRimHero = rimHook(true);
/** Riders: adopted with no registry family (rider.js / rivals.js wearables), or tagged. */
const isHero = (m) => !!m.userData.apexHero || (!m.userData.family && !m.userData.noHero);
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
    // halftone goes LAST in the chain (after the creator's own hooks, e.g. WS3's TOON_LIGHT):
    // onCreate runs inside makeMaterial, before the creator chains its hooks, so defer it
    // rim class and halftone are decided after the creator has named / tagged the material.
    // Riders (hero) get a one-sided hard rim and NO dot screen (clean flat cel blocks); fx:*
    // (puffs) get no rim.
    const late = (m) => {
      if (!LIT(m)) return;
      const hero = isHero(m);
      // riders: the cel ramp reads a side-on hero key (2-tone cloth seen from behind);
      // everything else: the painted form gradient (lit-band gradient, warm highlight, core shade)
      if (hero && !m.userData.noToon) chainHook(m, 'heroKey', injectHeroKey);
      if (!hero && !m.userData.noForm && !this.greykit) chainHook(m, 'form', injectForm);
      if (!m.userData.noRim && !/^fx:/.test(m.name || '')) chainHook(m, 'rim', hero ? injectRimHero : injectRim);
      if (!hero && !m.userData.noHalftone && !this.greykit) chainHook(m, 'halftone', injectHalftone);
    };
    const rim = (m, now) => {
      if (LIT(m) && !m.userData.noToon) chainHook(m, 'toon', injectToon);
      if (LIT(m) && !this.greykit) chainHook(m, 'glow', injectGlow);
      if (now) late(m);
      else queueMicrotask(() => late(m));
    };
    registry.onCreate.push((m) => rim(m, false));
    for (const m of registry.materials) rim(m, true);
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
    this._dotScale = 1;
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
    this._dotScale = lt.dotScale || 1;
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
    // the rider's cel ramp reads the side-on hero key (toon.js HERO); its own cast shadow from
    // the WORLD key would put the whole back in shade whenever the key is in front of the
    // camera, so the local rider casts (near cascade) but does not receive
    // (re-applied in update(): a vehicle or customisation change rebuilds the meshes)
    this._riderRoot = rider.root || null;
    this._riderBlob = rider.shadow || null;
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
    const sunDir = this._keyDir(atmosphere.uSunDir.value, p);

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

    // material rim in the biome's rim colour
    RIM.uApexRim.value.set(p.rimColor.r, p.rimColor.g, p.rimColor.b).multiplyScalar(p.rim);
    RIM.uApexRimSky.value.set(p.hemiSky.r, p.hemiSky.g, p.hemiSky.b).multiplyScalar(p.rimSky);
    RIM.uApexRimSun.value.copy(sunDir);
    RIM.uApexRimHero.value.set(p.rimHeroStart, this.greykit ? 0 : p.rimHero);

    // cel ramp and coloured shade (lighting/toon.js)
    TOON.uApexToonKey.value = Math.max(p.sunColor.r, p.sunColor.g, p.sunColor.b) * sunI;
    TOON.uApexToonBand.value.set(p.toonEdge, p.toonEdge2, p.toonMid, p.toonSoft);
    TOON.uApexToonAmt.value = p.toon;
    TOON.uApexToonForm.value = p.toonForm;
    {
      const m = Math.max(1e-4, p.shade.r, p.shade.g, p.shade.b);
      TOON.uApexToonShade.value.set(p.shade.r / m, p.shade.g / m, p.shade.b / m, this.greykit ? 0 : p.shadeAmt);
    }
    TOON.uApexToonSpec.value = p.toonSpec;
    TOON.uApexToonGrad.value = this.greykit ? 0 : p.toonGrad;

    // painted form gradient (toon.js 'form' hook, every lit non-rider material incl. WS3/WS4)
    FORM.uApexForm.value.set(p.formLit, p.formCore, p.formWarm, this.greykit ? 0 : p.formAmt);
    FORM.uApexFormLo.value.set(p.formLo.r, p.formLo.g, p.formLo.b);
    FORM.uApexFormHi.value.set(p.formHi.r, p.formHi.g, p.formHi.b);
    FORM.uApexFormCore.value.set(p.formCoreCol.r, p.formCoreCol.g, p.formCoreCol.b);
    FORM.uApexFormEl.value.set(p.formGndAt, p.formGndTo, p.formGnd);

    // hero key: the world key in view space, swung side-on on its own screen side (smooth across
    // the centre), a little above and in front, so a rider seen from behind splits lit / shade
    {
      _v.copy(sunDir).transformDirection(camera.matrixWorldInverse);
      const side = THREE.MathUtils.clamp(_v.x * 3, -1, 1);
      HERO.uApexHeroKey.value.set(side * p.heroSide, p.heroUp, p.heroFront).normalize();
    }

    // halftone dot screen + shade multiplier (toon.js 'halftone' hook, all lit materials)
    {
      const H = HALFTONE;
      const k = this._dotScale * Math.max(0.5, this.post.size.y / 1080);
      H.uApexDot.value.set(Math.max(3, p.dotCell * k), p.dotCov, p.dotFringe, p.dotAmt);
      H.uApexDotCol.value.set(p.dotColor.r, p.dotColor.g, p.dotColor.b);
      H.uApexShadeMul.value.set(p.shadeMul.r, p.shadeMul.g, p.shadeMul.b, p.shadeMulAmt);
      H.uApexDotEdge.value.set(p.toonEdge, p.toonSoft);
    }

    // ink outlines + screen-space rim (post.js final pass). Rim direction: on screen, TOWARD the
    // key (round 4: a hard coloured edge on the lit side only, none on the shade side)
    {
      _v.copy(sunDir).transformDirection(camera.matrixWorldInverse);
      let dx = _v.x;
      let dy = _v.y;
      const l = Math.hypot(dx, dy);
      if (l < 1e-3) { dx = 0; dy = -1; } else { dx /= l; dy /= l; }
      _ink.strength = p.ink; _ink.near = p.inkNear; _ink.far = p.inkFar;
      _ink.farWidth = p.inkFarW; _ink.taperStart = p.inkTaper0; _ink.taperEnd = p.inkTaper1; _ink.crease = p.inkCrease;
      _rim.strength = this.greykit ? 0 : p.rimPost; _rim.near = p.rimNear; _rim.far = p.rimFar;
      _rim.terrain = p.rimTerrain; _rim.top = p.rimTop; _rim.dir.set(dx, dy);
      this.post.setInk(_ink, _rim, camera);
      // display-space rim colour (the final pass applies it after the grade)
      const rc = this.post.u.uRimCol.value;
      rc.set(p.rimColor.r, p.rimColor.g, p.rimColor.b);
      rc.set(Math.pow(rc.x, 1 / 2.2), Math.pow(rc.y, 1 / 2.2), Math.pow(rc.z, 1 / 2.2));
    }

    if (this._riderRoot) {
      const blob = this._riderBlob;
      this._riderRoot.traverse((o) => {
        if (o.isMesh && o !== blob && o.receiveShadow) o.receiveShadow = false;
      });
    }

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
    const skySun = atmosphere.uSunDir.value;
    camera.getWorldDirection(_f);
    const facing = _f.dot(skySun);
    if (facing > 0.05) {
      _v.copy(camera.position).addScaledVector(skySun, 1000).project(camera);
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

  /** The cel key direction (points TO the light): the sky's sun swung toward a fixed world
   *  direction up the track on the sun's side (params.js KEY_DEFAULTS). */
  _keyDir(sun, p) {
    const k = this._key || (this._key = new THREE.Vector3());
    if (!(p.keySwing > 0)) return k.copy(sun);
    // the sun's side, smooth across sun.x = 0 (the two keys average to straight up the track)
    const right = THREE.MathUtils.smoothstep(sun.x, -0.12, 0.12);
    const az = THREE.MathUtils.degToRad(p.keyAz);
    const el = THREE.MathUtils.degToRad(p.keyElev);
    const sx = Math.sin(az) * Math.cos(el);
    k.set(sx * (2 * right - 1), Math.sin(el), -Math.cos(az) * Math.cos(el));
    return k.normalize().lerp(sun, 1 - Math.min(1, p.keySwing)).normalize();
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
