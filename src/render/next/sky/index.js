// APEX DROP next — sky dome, sun, clouds and atmosphere (owned by WS1).
//
// Interface (kept from WS0):
//   new NextSky(ctx)        ctx = { scene, renderer, camera, tier, ground? }
//   update(frame)           frame = { cameraPos, biomeInfo, time }
//   environment             the PMREM texture assigned to scene.environment
//
// Draws (budget category 'sky', 4 main / 0 shadow): sky dome (1, incl. the baked far ranges of
// sky/pano.js), mist slices (1), cloud cards (1).
// Per frame it blends the per-biome parameters of sky/params.js across biome borders
// (biomeInfo.blend) and writes them to the shared atmosphere uniforms (core/atmosphere.js) that
// the fog/aerial chunk in every lit material reads, and to its own dome/mist uniforms.
// The environment map is regenerated from the sky (PMREM, 256 px cube) only when the biome or the
// quantised blend changes, inside update() (before the frame's draw-call counters reset).
// No per-frame allocation.

import * as THREE from 'three';
import { atmosphere } from '../core/atmosphere.js';
import { DISPLAY_KEYS, SKY_DEFAULTS, resolveSkyParams } from './params.js';
import { displayToScene } from './tonemap.js';
import { makeSkyMaterial, makeSkyUniforms } from './dome.js';
import { MistLayers } from './mist.js';
import { CloudCards } from './cards.js';
import { SkyPano } from './pano.js';

const DEG = Math.PI / 180;
const COLOR_KEYS = Object.keys(SKY_DEFAULTS).filter((k) => typeof SKY_DEFAULTS[k] === 'string');
const NUM_KEYS = Object.keys(SKY_DEFAULTS).filter((k) => typeof SKY_DEFAULTS[k] === 'number');
const TRACK_DESCENT = 0.26; // mean dY/d(-s) of terrain.baseY: the deck rises 0.26 m per metre of +Z

function compile(raw, renderer) {
  const out = { colors: {}, nums: {}, sunDir: new THREE.Vector3() };
  for (const k of COLOR_KEYS) {
    out.colors[k] = DISPLAY_KEYS.includes(k) && renderer ? displayToScene(raw[k], renderer) : new THREE.Color(raw[k]);
  }
  for (const k of NUM_KEYS) out.nums[k] = raw[k];
  const az = raw.sunAzimuth * DEG;
  const el = raw.sunElevation * DEG;
  out.sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
  return out;
}

export class NextSky {
  constructor(ctx) {
    this.ctx = ctx;
    this.environment = null;
    this.compiled = new Map();
    this.p = compile(resolveSkyParams('alpine'), null);
    this._toneKey = -1;
    this._blendKey = '';
    this._envKey = '';
    this.overrides = {}; // biomeId -> partial params (biome kits may set these)

    const tierId = ctx.tier && ctx.tier.id;
    const lq = tierId === 'medium' || tierId === 'low';
    this.uniforms = makeSkyUniforms();
    // Kept for WS0 compatibility (old placeholder exposed these two).
    this.uniforms.uZenith = atmosphere.uSkyZenith;
    this.uniforms.uHorizon = atmosphere.uSkyHorizon;

    this.pano = new SkyPano(this.uniforms);
    this.material = makeSkyMaterial(this.uniforms, { lq });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), this.material);
    this.mesh.name = 'sky:dome';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
    this.mesh.userData.budget = 'sky';
    ctx.scene.add(this.mesh);

    this.mist = new MistLayers(tierId === 'high' || !tierId ? 3 : 2);
    ctx.scene.add(this.mist.mesh);

    this.cards = new CloudCards(tierId === 'high' || !tierId ? 8 : 6);
    ctx.scene.add(this.cards.mesh);

    // Environment capture: a dome without the sun disc, rendered into a PMREM on biome change.
    this.envScene = new THREE.Scene();
    this.envMesh = new THREE.Mesh(this.mesh.geometry, makeSkyMaterial(this.uniforms, { env: true, lq: true }));
    this.envMesh.frustumCulled = false;
    this.envScene.add(this.envMesh);
    this.pmrem = null;
    this.envRT = null;
  }

  /** Let a biome kit override sky parameters for its biome (merged over sky/params.js). */
  setBiomeOverrides(biomeId, overrides) {
    this.overrides[biomeId] = overrides || {};
    this.compiled.delete(biomeId);
    this._blendKey = '';
    this._envKey = '';
  }

  _get(id) {
    let c = this.compiled.get(id);
    if (!c) {
      c = compile(resolveSkyParams(id, this.overrides[id]), this.ctx.renderer);
      this.compiled.set(id, c);
    }
    return c;
  }

  _blend(a, b, t) {
    const p = this.p;
    for (const k of COLOR_KEYS) p.colors[k].copy(a.colors[k]).lerp(b.colors[k], t);
    for (const k of NUM_KEYS) p.nums[k] = a.nums[k] + (b.nums[k] - a.nums[k]) * t;
    p.sunDir.copy(a.sunDir).lerp(b.sunDir, t).normalize();
    this._apply();
  }

  _apply() {
    const { colors: c, nums: n, sunDir } = this.p;
    const A = atmosphere;
    const U = this.uniforms;
    A.uSunDir.value.copy(sunDir);
    A.uSunColor.value.copy(c.sunColor);
    A.uSkyZenith.value.copy(c.zenith);
    A.uSkyMid.value.copy(c.skyMid);
    A.uSkyHorizon.value.copy(c.horizon);
    A.uSkyHorizonSun.value.copy(c.horizonSun);
    A.uSkyBelow.value.copy(c.below);
    A.uSkyShape.value.set(n.midHeight, n.horizonSharp, n.horizonSunPow, n.horizonSunHeight);
    A.uSkyGlow.value.set(n.coronaWide, n.coronaMid, 0, n.skyIntensity);
    A.uFogColor.value.copy(c.horizon);
    A.uFogDensity.value = n.fogDensity;
    A.uFogHeightFalloff.value = n.fogHeightFalloff;
    A.uFogStart.value = n.fogStart;
    A.uFogRGB.value.set(n.fogR, n.fogG, n.fogB, n.fogMax);
    A.uInscatterColor.value.copy(c.inscatter);
    A.uInscatterPower.value = n.inscatterPower;
    A.uInscatterStrength.value = n.inscatterStrength;
    A.uAbyssColor.value.copy(c.abyssColor);
    A.uAbyssRange.value = n.abyssRange;
    A.uAbyssAmount.value = n.abyssAmount;
    U.uEnvBelow.value.copy(c.envBelow);

    const cA = (Math.PI * 2) / Math.max(1, Math.round(n.cloudACells));
    const cB = (Math.PI * 2) / Math.max(1, Math.round(n.cloudBCells));
    U.uCloudA.value.set(n.cloudAEl * DEG, n.cloudASpread * DEG, cA, n.cloudACover);
    U.uCloudA2.value.set(n.cloudASquash, n.cloudASize, n.cloudAHaze, n.cloudAOpacity);
    U.uCloudB.value.set(n.cloudBEl * DEG, n.cloudBSpread * DEG, cB, n.cloudBCover);
    U.uCloudB2.value.set(n.cloudBSquash, n.cloudBSize, n.cloudBHaze, n.cloudBOpacity);
    U.uCloudLit.value.copy(c.cloudLit);
    U.uCloudShade.value.copy(c.cloudShade);
    U.uCloudRim.value.copy(c.cloudRim);
    U.uCloudFx.value.set(n.cloudTopBias, n.cloudRimAmount, n.cloudSoft, n.cloudToon);
    U.uCloudFx2.value.set(n.cloudFront, 0, 0, 0);
    U.uSea.value.set(n.seaAmount, n.seaDepth, n.seaCover, n.seaPuff);
    U.uSeaRows.value.set(n.seaFar, n.seaMid, n.seaNear, n.seaPuffy);
    U.uSeaLit.value.copy(c.seaLit);
    U.uSeaShade.value.copy(c.seaShade);
    U.uSeaGap.value.copy(c.seaGap);
    U.uSeaShape.value.set(n.seaHaze, n.seaRim, 0, 0);
    U.uSun.value.set(n.sunDisc, n.sunSize * DEG, n.sunHalo, n.sunHaloSize);
    U.uSunGlowCol.value.copy(c.sunGlow);
    U.uPanoFx.value.set(U.uPanoFx.value.x, n.panoGain, n.panoHaze, n.panoHazeHeight);
    U.uPanoMist.value.set(n.panoMistTop, n.panoMistSoft, n.panoMistAmount, n.panoAmount);
    U.uPanoMistCol.value.copy(c.panoMist);

    this.mist.uniforms.uMistColor.value.copy(c.mistColor);
    this.mist.set(n.mistAmount, n.mistCover, n.mistNear, n.mistFar, n.mistOffset, n.mistSpacing);

    const CU = this.cards.uniforms;
    CU.uCardLit.value.copy(c.cardLit);
    CU.uCardShade.value.copy(c.cardShade);
    CU.uCardFx.value.set(n.cloudTopBias, n.cloudToon, 0, 0);
    this.cards.set(n.cardDensity, n.cardCell, n.cardWidth, n.cardAspect, n.cardOffset, n.cardJitter, n.cardNear);
  }

  _regenEnv() {
    const { renderer, scene } = this.ctx;
    if (!this.pmrem) this.pmrem = new THREE.PMREMGenerator(renderer);
    const rt = this.pmrem.fromScene(this.envScene, 0, 0.1, 1000, { size: 256 });
    if (this.envRT) this.envRT.dispose();
    this.envRT = rt;
    this.environment = rt.texture;
    scene.environment = rt.texture;
  }

  update(frame) {
    const info = frame.biomeInfo;
    const cam = frame.cameraPos;
    // Display-referred colours depend on the tone-map curve, which lighting/ sets after we are
    // built. Exposure is deliberately ignored (it is part of WS2's per-biome grade).
    const toneKey = this.ctx.renderer.toneMapping;
    if (toneKey !== this._toneKey) {
      this._toneKey = toneKey;
      this.compiled.clear();
      this._blendKey = '';
      this._envKey = '';
    }
    if (info) {
      const t = info.blend || 0;
      const key = info.biome.id + '|' + info.nextBiome.id + '|' + t;
      if (key !== this._blendKey) {
        this._blendKey = key;
        this._blend(this._get(info.biome.id), this._get(info.nextBiome.id), t);
      }
      this.pano.update(info.biome.id, info.nextBiome.id, t);
      // Regenerate the environment only on biome change or every quarter of a border blend.
      const envKey = info.biome.id + '|' + info.nextBiome.id + '|' + Math.round(t * 4);
      if (envKey !== this._envKey) {
        this._envKey = envKey;
        this._regenEnv();
      }
    }
    const n = this.p.nums;
    // Track deck under the camera (sim terrain, read-only).
    const terrain = this.ctx.ground && this.ctx.ground.terrain;
    const deckY = terrain ? terrain.baseY(Math.max(0, -cam.z)) : cam.y - 3;
    atmosphere.uDeck.value.set(deckY, TRACK_DESCENT, 400);
    atmosphere.uFogBaseY.value = deckY - n.fogBaseOffset;
    atmosphere.uAbyssY.value = deckY - n.abyssDepth;
    this.ctx.scene.environmentIntensity = n.envIntensity;
    this.mesh.position.copy(cam);
  }
}
