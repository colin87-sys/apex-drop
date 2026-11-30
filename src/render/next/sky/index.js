// APEX DROP next — sky dome, sun, clouds and atmosphere (owned by WS1).
//
// Interface (kept from WS0):
//   new NextSky(ctx)        ctx = { scene, renderer, camera, tier, ground? }
//   update(frame)           frame = { cameraPos, biomeInfo, time }
//   environment             the PMREM texture assigned to scene.environment
//
// Draws (budget category 'sky', 4 main / 0 shadow): sky dome (1, incl. the baked far ranges of
// sky/pano.js), mist slices (1), cloud cards (1).
// Per frame it blends the per-biome parameters of sky/params.js across biome borders and writes
// them to the shared atmosphere uniforms (core/atmosphere.js) that the fog/aerial chunk in every
// lit material reads, and to its own dome/mist uniforms. Borders follow the WS11 weather front
// (core/transition.js, frame.transition): the parameter sets cross inside a short window at the
// densest point (transition.swap), the front thickens the fog / mist and veils the dome around
// it (transition.front), and one far-range strip is shown at a time (farId, farVis).
// The environment map is regenerated from the sky (PMREM, 256 px cube) at most twice per border:
// once mid-swap and once with the incoming biome, each captured from the exact quantised state
// (no front, full strip), inside update() (before the frame's draw-call counters reset).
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
    this._lowTier = tierId === 'low'; // coarser halftone, thinner ink
    this.uniforms = makeSkyUniforms();
    // Kept for WS0 compatibility (old placeholder exposed these two).
    this.uniforms.uZenith = atmosphere.uSkyZenith;
    this.uniforms.uHorizon = atmosphere.uSkyHorizon;

    this.pano = new SkyPano(this.uniforms, ctx.renderer);
    this._front = 0;
    this._farVis = 1;
    this._fp = null; // transition params (core/transition.js)
    this.material = makeSkyMaterial(this.uniforms, { lq });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), this.material);
    this.mesh.name = 'sky:dome';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
    this.mesh.userData.budget = 'sky';
    ctx.scene.add(this.mesh);

    this.mist = new MistLayers(tierId === 'high' || !tierId ? 3 : 2);
    ctx.scene.add(this.mist.mesh);

    this.cards = new CloudCards(tierId === 'high' || !tierId ? 8 : 6, this.uniforms);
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

  _blend(a, b, t, front = 0, farVis = 1) {
    this._front = front;
    this._farVis = farVis;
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
    // weather front (core/transition.js): fog thickens, starts nearer, climbs, reaches its max
    const f = this._fp ? this._front : 0;
    const F = this._fp;
    A.uFogColor.value.copy(c.horizon);
    A.uFogDensity.value = n.fogDensity * (1 + (f ? F.fogDensity * f : 0));
    A.uFogHeightFalloff.value = n.fogHeightFalloff * (1 - (f ? F.fogClimb * f : 0));
    A.uFogStart.value = n.fogStart * (1 - (f ? F.fogStart * f : 0));
    A.uFogRGB.value.set(n.fogR, n.fogG, n.fogB, n.fogMax + (1 - n.fogMax) * (f ? F.fogMax * f : 0));
    U.uFront.value.set(f ? F.skyVeil * f : 0, f ? F.skyVeilZenith * f : 0, F ? F.skyVeilReach : 0.5, 0);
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
    U.uCloudShape.value.set(n.cloudTower, n.cloudTail, n.cloudSculpt, 0);
    U.uCloudHi.value.copy(c.cloudHi);
    U.uCloudLit.value.copy(c.cloudLit);
    U.uCloudShade.value.copy(c.cloudShade);
    U.uCloudDeep.value.copy(c.cloudDeep);
    U.uCloudRim.value.copy(c.cloudRim);
    const cC = (Math.PI * 2) / Math.max(1, Math.round(n.cirrusCells));
    U.uCirrus.value.set(n.cirrusEl * DEG, n.cirrusSpread * DEG, cC, n.cirrusCover);
    U.uCirrus2.value.set(n.cirrusLength, n.cirrusThick * DEG, n.cirrusSlant * DEG, n.cirrusOpacity);
    U.uCirrusTop.value.copy(c.cirrusTop);
    U.uCirrusUnder.value.copy(c.cirrusUnder);
    U.uCloudFx.value.set(n.cloudTopBias, n.cloudRimAmount, n.cloudSoft, n.cloudToon);
    U.uCloudFx2.value.set(n.cloudFront, n.cloudHiThreshold, n.cloudHalftone, n.cloudTerminator);
    U.uInk.value.copy(c.inkColor);
    U.uInkFx.value.set(n.inkOuter, n.inkInner, n.panoInk, U.uInkFx.value.w);
    U.uHalf.value.y = 1;
    this._halfPx = n.halftonePx;
    U.uRays.value.set(Math.round(n.raysCount), n.raysStrength, n.raysLength * DEG, n.raysOverCloud);
    U.uRaysCol.value.copy(c.raysColor);
    U.uRays2.value.set(n.raysFan > 0.5 ? 1 : 0, n.raysSpread * DEG, n.raysWidth, 0);
    U.uRaysCol2.value.copy(c.raysColor2);
    U.uSunWarm.value.set(n.sunWarm, n.sunWarmSize * DEG, 0, 0);
    U.uSunWarmCol.value.copy(c.sunWarmColor);
    U.uSea.value.set(n.seaAmount, n.seaDepth, n.seaCover, n.seaPuff);
    U.uSeaRows.value.set(n.seaFar, n.seaMid, n.seaNear, n.seaPuffy);
    U.uSeaLit.value.copy(c.seaLit);
    U.uSeaShade.value.copy(c.seaShade);
    U.uSeaGap.value.copy(c.seaGap);
    U.uSeaShape.value.set(n.seaHaze, n.seaRim, 0, 0);
    U.uSun.value.set(n.sunDisc, n.sunSize * DEG, n.sunHalo, n.sunHaloSize);
    U.uSun2.value.set(n.sunCore, n.sunDiscDots, n.sunRingDots, 0);
    U.uSunDiscCol.value.copy(c.sunDiscColor);
    U.uSunDiscShade.value.copy(c.sunDiscShade);
    U.uSunGlowCol.value.copy(c.sunGlow);
    U.uBrush.value.set(n.skyBrush, n.skyBrushX, n.skyBrushY, 0);
    U.uPanoFx.value.set(U.uPanoFx.value.x, n.panoGain, n.panoHaze, n.panoHazeHeight);
    U.uPanoMist.value.set(n.panoMistTop, n.panoMistSoft, n.panoMistAmount, n.panoAmount * this._farVis);
    U.uPanoMistCol.value.copy(c.panoMist);

    this.mist.uniforms.uMistColor.value.copy(c.mistColor);
    this.mist.set(n.mistAmount + (f ? F.mist * f : 0), n.mistCover, n.mistNear, n.mistFar, n.mistOffset, n.mistSpacing);

    const CU = this.cards.uniforms;
    CU.uCardLit.value.copy(c.cardLit);
    CU.uCardShade.value.copy(c.cardShade);
    CU.uCardFx.value.set(n.cloudTopBias, n.cloudToon, 0, 0);
    this.cards.set(n.cardDensity, n.cardCell, n.cardWidth, n.cardAspect, n.cardOffset, n.cardJitter, n.cardNear);
  }

  // Halftone cell (radians) and ink pixel scale from the camera FOV and viewport height. The cell
  // is quantised (quarter octaves) so a FOV kick does not make the dome-anchored dots swim.
  _screenScale() {
    const cam = this.ctx.camera;
    const r = this.ctx.renderer;
    if (!r || !r.getDrawingBufferSize) return;
    r.getDrawingBufferSize(this._dbs || (this._dbs = new THREE.Vector2()));
    const hpx = Math.max(1, this._dbs.y);
    const fov = cam && cam.fov ? cam.fov * DEG : 60 * DEG;
    const scale = hpx / 941;
    const lowTier = this._lowTier ? 1.35 : 1;
    const cell = ((this._halfPx || 5.5) * scale * lowTier * fov) / hpx;
    const q = Math.pow(2, Math.round(Math.log2(cell) * 4) / 4);
    const U = this.uniforms;
    U.uHalf.value.x = q;
    U.uInkFx.value.w = scale * (this._lowTier ? 0.8 : 1);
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
    const tr = frame.transition;
    if (info && tr) {
      this._fp = tr.params;
      const key = tr.a + '|' + tr.b + '|' + tr.t;
      const A = this._get(tr.a);
      const B = this._get(tr.b);
      // Environment: captured at most twice per border, from the quantised state (0, 0.5, 1 of
      // the swap) without the front, so the incoming biome's map is exact once the swap is done
      // and the sim's index flip (b, blend 0 == a, blend 1) costs nothing.
      const q = tr.swap < 0.25 ? 0 : tr.swap < 0.75 ? 0.5 : 1;
      const envKey = q === 0 ? tr.a : q === 1 ? tr.b : tr.a + '|' + tr.b;
      if (envKey !== this._envKey) {
        this._envKey = envKey;
        this.pano.update(q < 1 ? tr.a : tr.b, q < 1 ? tr.a : tr.b, 0);
        this._blend(A, B, q, 0, 1);
        this._regenEnv();
        this._blendKey = '';
      }
      if (key !== this._blendKey) {
        this._blendKey = key;
        this._blend(A, B, tr.swap, tr.front, tr.farVis);
      }
      this.pano.update(tr.farId, tr.farId, 0);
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
    this._screenScale();
  }
}
