// APEX DROP next — the AAA render backend (?gfx=next). See plans/aaa-visual-overhaul/PLAN.md.
//
// Composition (each directory is owned by one work stream):
//   sky/       NextSky        sky dome, sun, clouds, fog/aerial chunk       (WS1)
//   lighting/  NextLighting   sun, hemi, shadows, post, grade               (WS2)
//   terrain/   NextTerrain    track surface, mid-ground shell, vista, water (WS3)
//   course/    NextCourse     gameplay features                              (WS4)
//   biomes/    BiomeKits      per-biome scenery kits                         (WS5-WS8)
//   riders/    NextRiders     63 remote riders                               (WS9)
//   fx/        createFx       particles, tracks                              (WS10)
//   core/      quality tiers, budget counters, SBandPool, atmosphere, materials, assets

import * as THREE from 'three';
import { AutoScaler, pickInitialTier, TIERS } from './core/quality.js';
import { BudgetCounters, createBudgetOverlay } from './core/budget.js';
import { updateAtmosphereFrame } from './core/atmosphere.js';
import { adoptTree, precompile } from './core/materials.js';
import { whenAssetsReady } from './core/assets.js';
import { NextSky } from './sky/index.js';
import { NextLighting } from './lighting/index.js';
import { NextTerrain } from './terrain/index.js';
import { NextCourse } from './course/index.js';
import { BiomeKits } from './biomes/index.js';
import { NextRiders } from './riders/index.js';
import { RiderShadowProxy } from './riders/shadowProxy.js';
import { createFx } from './fx/index.js';

export function createBackend({ canvas, isMobile }) {
  const params = new URLSearchParams(window.location.search);
  const { tier, forced } = pickInitialTier(window.location.search, isMobile);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    stencil: false,
    depth: true,
    powerPreference: 'high-performance',
  });
  renderer.info.autoReset = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = null; // fog/aerial perspective is computed in every material (sky/aerial.js)
  const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.3, 6000);
  scene.add(camera);

  const scaler = new AutoScaler({
    tier,
    forced,
    enabled: params.get('autoscale') !== '0' && !params.has('shot'),
    onChange: () => gfx.resize(window.innerWidth, window.innerHeight),
  });

  const ctx = { scene, renderer, camera, isMobile, scaler, get tier() { return scaler.tier; } };
  const sky = new NextSky(ctx);
  ctx.sky = sky; // before lighting: it registers its display curve with the sky
  const lighting = new NextLighting(ctx);
  ctx.lighting = lighting;

  const budget = params.get('debug') === 'budget' || window.__apexBudget ? new BudgetCounters() : null;
  const overlay = params.get('debug') === 'budget' ? createBudgetOverlay() : null;

  let terrainView = null;
  let course = null;
  let kits = null;
  let lastGame = null;
  let localRider = null;
  const riderShadow = new RiderShadowProxy(); // low tier: the local rider casts from a proxy
  let frameNo = 0;
  let lastFrameTs = performance.now();
  const frameInfo = { cameraPos: camera.position, biomeInfo: null, riderPos: null, time: 0 };

  const world = {
    terrain: null,
    update(game, dt) {
      lastGame = game;
      world.terrain = game.terrain;
      terrainView.update(game, dt);
      course.update(game, dt);
      kits.update(game, dt);
    },
  };

  const gfx = {
    kind: 'next',
    renderer,
    scene,
    camera,
    world,
    sky,
    lighting,
    scaler,
    budget,
    rivals: null,
    tracks: null,
    particles: null,

    resize(w, h) {
      const t = scaler.tier;
      const raw = Math.min(window.devicePixelRatio || 1, t.maxDpr);
      const dpr = Math.max(0.5, Math.min(raw, Math.sqrt(t.pixelBudget / Math.max(1, w * h))) * scaler.resScale);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      lighting.resize(w, h);
    },

    initWorld(game) {
      terrainView = new NextTerrain(ctx);
      ctx.ground = terrainView;
      terrainView.setTerrain(game.terrain);
      course = new NextCourse(ctx);
      course.setTerrain(game.terrain);
      kits = new BiomeKits(ctx);
      kits.setTerrain(game.terrain);
      world.terrain = game.terrain;
      gfx.terrainView = terrainView;
      gfx.course = course;
      gfx.kits = kits;
    },

    initActors() {
      const riders = new NextRiders(ctx);
      gfx.rivals = riders;
      const fx = createFx(ctx);
      gfx.fx = fx;
      gfx.tracks = fx.tracks;
      gfx.particles = fx.particles;
    },

    adoptRider(rider) {
      localRider = rider;
      rider.root.userData.budget = 'localRider';
      adoptTree(rider.root);
      if (gfx.fx) gfx.fx.setLocalRider(rider); // WS10: jet trail accent colour
      if (lighting.adoptRider) lighting.adoptRider(rider);
      else if (lighting.nearCascadeOnly) lighting.nearCascadeOnly(rider.root);
      riderShadow.sync(rider.root, scaler.tier.riderShadowProxy);
    },

    resetForRun(game, bestDist) {
      world.terrain = game.terrain;
      terrainView.setTerrain(game.terrain);
      course.reset(game, bestDist);
      kits.setTerrain(game.terrain);
    },

    setTerrain(game) {
      world.terrain = game.terrain;
      terrainView.setTerrain(game.terrain);
      course.setTerrain(game.terrain);
      kits.setTerrain(game.terrain);
    },

    updateLighting(cameraPos, biomeInfo, riderPos) {
      frameInfo.biomeInfo = biomeInfo;
      frameInfo.riderPos = riderPos;
      frameInfo.time = lastGame ? lastGame.time : 0;
      updateAtmosphereFrame(camera, frameInfo.time);
      sky.update(frameInfo);
      lighting.update(frameInfo);
      terrainView.frame(frameInfo);
      kits.frame(frameInfo);
    },

    setApexIntensity(k) {
      lighting.setApexIntensity(k);
    },

    /** Staged shots: replay ~0.9 s of riding through the effects so a still shows them (WS10). */
    async shotWarmup(game, rider) {
      if (gfx.fx) gfx.fx.warmup(game, rider.root.position, camera);
    },

    async whenReady() {
      if (lastGame && terrainView.buildAllNow) terrainView.buildAllNow(lastGame);
      await whenAssetsReady();
      adoptTree(scene); // everything gets the shared chunks (aerial, CSM) before compiling
      await precompile(renderer, scene, camera);
    },

    render() {
      const now = performance.now();
      const dt = (now - lastFrameTs) / 1000;
      scaler.sample(now - lastFrameTs, dt);
      lastFrameTs = now;
      if (localRider && (frameNo & 31) === 0) {
        adoptTree(localRider.root);
        if (lighting.nearCascadeOnly) lighting.nearCascadeOnly(localRider.root);
      }
      if (localRider) riderShadow.sync(localRider.root, scaler.tier.riderShadowProxy);
      renderer.info.reset();
      if (budget) {
        budget.instrument(scene);
        budget.reset();
      }
      lighting.render();
      if (budget) {
        gfx.budgetSnapshot = budget.snapshot();
        if (overlay && (frameNo & 7) === 0) overlay.show(gfx.budgetSnapshot, renderer.info, `tier ${scaler.tierId} res ${scaler.resScale.toFixed(2)}`);
      }
      frameNo++;
    },

    /** Programs, textures, geometries for the budget gate. */
    stats() {
      const i = renderer.info;
      return {
        tier: scaler.tierId,
        resScale: scaler.resScale,
        programs: i.programs ? i.programs.length : 0,
        textures: i.memory.textures,
        geometries: i.memory.geometries,
        calls: i.render.calls,
        triangles: i.render.triangles,
        budget: gfx.budgetSnapshot || null,
        riderShadowProxy: riderShadow.enabled ? riderShadow.stats() : null,
      };
    },
  };
  void TIERS;
  return gfx;
}
