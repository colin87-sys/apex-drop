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
//   core/      quality tiers, budget counters, SBandPool, atmosphere, materials, assets,
//              transition (WS11 biome hand-off: the weather front)
//
// Integration (WS11):
//   - every frame updateLighting() turns the sim's biomeInfo into one transition state
//     (core/transition.js, frame.transition / gfx.transition) that sky, lighting and the vista
//     all read, so the hand-off is one coherent event (fog thickens, swap at its densest point);
//   - it wants the current and the next biome's assets (core/assets.js wantBiomes) and runs the
//     sliced streaming jobs under a per-frame budget (STREAM_BUDGET_MS);
//   - the first frame with the terrain around the camera built and nothing pending is marked
//     'apex:first-playable' (performance.mark) for tools/visual/load.mjs.

import * as THREE from 'three';
import { AutoScaler, pickInitialTier, TIERS } from './core/quality.js';
import { BudgetCounters, createBudgetOverlay } from './core/budget.js';
import { createPerfLog } from './core/perflog.js';
import { withQueryDefaults } from '../backend.js';
import { updateAtmosphereFrame } from './core/atmosphere.js';
import { adoptTree, precompile } from './core/materials.js';
import { settle, wantBiomes, runJobs, jobStats, pendingAssets, queuedJobs, biomeStreamState } from './core/assets.js';
import { computeTransition, makeTransition } from './core/transition.js';
import { NextSky } from './sky/index.js';
import { NextLighting } from './lighting/index.js';
import { NextTerrain } from './terrain/index.js';
import { NextCourse } from './course/index.js';
import { BiomeKits } from './biomes/index.js';
import { NextRiders } from './riders/index.js';
import { RiderShadowProxy } from './riders/shadowProxy.js';
import { createFx } from './fx/index.js';

/** Main-thread budget per frame for sliced streaming jobs (decode, upload) (ms). */
const STREAM_BUDGET_MS = 2;

export function createBackend({ canvas, isMobile }) {
  const params = withQueryDefaults(new URLSearchParams(window.location.search));
  const { tier, forced } = pickInitialTier(params.toString(), isMobile);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    stencil: false,
    depth: true,
    powerPreference: 'high-performance',
  });
  renderer.info.autoReset = false;
  // Error checks call getProgramParameter/getProgramInfoLog right after linking, which makes the
  // browser finish every compile synchronously (a long stall on iPhone Safari). Keep them for
  // debugging and the visual tools (?shot).
  renderer.debug.checkShaderErrors = params.has('debug') || params.has('shot');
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
  const overlayPerf = params.get('perf') === '1' ? createPerfOverlay() : null;
  const log = params.get('log') === '1' ? createPerfLog(renderer, scaler) : null;
  // one sink for both: ?perf=1 shows the numbers, ?log=1 records them
  const perf =
    overlayPerf || log
      ? {
          work(ms) {
            if (overlayPerf) overlayPerf.work(ms);
            if (log) log.work(ms);
          },
          frame(now, submitMs, info, sc) {
            if (overlayPerf) overlayPerf.frame(now, submitMs, info, sc);
            if (log) log.frame(now, submitMs, info);
          },
        }
      : null;

  let terrainView = null;
  let course = null;
  let kits = null;
  let lastGame = null;
  let localRider = null;
  const riderShadow = new RiderShadowProxy(); // low tier: the local rider casts from a proxy
  let frameNo = 0;
  let lastFrameTs = performance.now();
  const transition = makeTransition();
  const frameInfo = { cameraPos: camera.position, biomeInfo: null, riderPos: null, time: 0, transition };
  let firstPlayable = false;
  const world = {
    terrain: null,
    update(game, dt) {
      const t0 = perf ? performance.now() : 0;
      lastGame = game;
      world.terrain = game.terrain;
      terrainView.update(game, dt);
      course.update(game, dt);
      kits.update(game, dt);
      if (perf) perf.work(performance.now() - t0);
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
    transition,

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
      const t0 = perf ? performance.now() : 0;
      frameInfo.biomeInfo = biomeInfo;
      computeTransition(biomeInfo, transition);
      wantBiomes(transition.a, transition.b);
      runJobs(STREAM_BUDGET_MS);
      frameInfo.riderPos = riderPos;
      frameInfo.time = lastGame ? lastGame.time : 0;
      updateAtmosphereFrame(camera, frameInfo.time);
      sky.update(frameInfo);
      lighting.update(frameInfo);
      terrainView.frame(frameInfo);
      kits.frame(frameInfo);
      if (perf) perf.work(performance.now() - t0);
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
      if (lastGame && course.buildAllNow) course.buildAllNow(lastGame); // WS4: flank pieces are built one per frame
      await settle();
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
      const r0 = perf ? performance.now() : 0;
      lighting.render();
      if (perf) perf.frame(now, performance.now() - r0, renderer.info, scaler);
      if (budget) {
        gfx.budgetSnapshot = budget.snapshot();
        if (overlay && (frameNo & 7) === 0) overlay.show(gfx.budgetSnapshot, renderer.info, `tier ${scaler.tierId} res ${scaler.resScale.toFixed(2)}`);
      }
      frameNo++;
      if (!firstPlayable && lastGame && pendingAssets() === 0 && terrainView.readyAround && terrainView.readyAround(lastGame.s)) {
        firstPlayable = true;
        performance.mark('apex:first-playable');
      }
    },

    /** Streaming / load state for tools/visual/load.mjs. */
    streamStats() {
      return { pending: pendingAssets(), jobs: queuedJobs(), firstPlayable, ...biomeStreamState(), jobStats: { ...jobStats, slow: jobStats.slow.slice() } };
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

/**
 * ?perf=1: a one-glance frame readout for testing on a phone (no console there). Per second:
 * fps, average / p90 / worst frame interval, the CPU time of the scene update (terrain, course,
 * kits, streaming jobs, sky and lighting) and of the render submit, frames over
 * 50 ms (hitches), draw calls, triangles, shader programs (a rising count means compiles during
 * play), and the auto-scaler's tier and resolution scale.
 */
function createPerfOverlay() {
  const el = document.createElement('pre');
  el.style.cssText =
    'position:fixed;left:6px;top:38%;' +
    'z-index:99999;margin:0;padding:4px 8px;background:rgba(0,0,0,.72);color:#9f9;' +
    'font:10px/1.3 monospace;pointer-events:none;white-space:pre;border-radius:4px';
  document.body.appendChild(el);
  let last = 0;
  let win = 0;
  const iv = [];
  let cpu = 0;
  let work = 0;
  let hitches = 0;
  return {
    work(ms) {
      work += ms;
    },
    frame(now, cpuMs, info, scaler) {
      if (last) {
        const d = now - last;
        iv.push(d);
        if (d > 50) hitches++;
      }
      last = now;
      cpu += cpuMs;
      if (now - win < 1000) return;
      win = now;
      const n = iv.length || 1;
      const s = iv.slice().sort((a, b) => a - b);
      const avg = s.reduce((a, b) => a + b, 0) / n;
      const p90 = s[Math.min(s.length - 1, Math.floor(s.length * 0.9))] || 0;
      const worst = s[s.length - 1] || 0;
      el.textContent =
        `${(1000 / avg).toFixed(0)} fps  avg ${avg.toFixed(1)}  p90 ${p90.toFixed(1)}  max ${worst.toFixed(0)} ms\n` +
        `world ${(work / n).toFixed(1)}  submit ${(cpu / n).toFixed(1)} ms  hitches ${hitches}\n` +
        `calls ${info.render.calls}  tris ${(info.render.triangles / 1000).toFixed(0)}k  progs ${info.programs ? info.programs.length : '?'}\n` +
        `${scaler.tierId} x${scaler.resScale.toFixed(2)}${scaler.shed.size ? ' -' + [...scaler.shed].join(',-') : ''}  vsync ${(scaler.refreshMs || 0).toFixed(1)} ms`;
      iv.length = 0;
      cpu = 0;
      work = 0;
    },
  };
}
