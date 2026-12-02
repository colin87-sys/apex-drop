// APEX DROP — Legacy render backend.
//
// Wraps the original renderer setup and render modules exactly as src/main.js used to build
// them (same construction order, same parameters), so ?gfx=legacy stays pixel-identical to the
// game before the AAA overhaul. Selected by src/render/backend.js.

import * as THREE from 'three';
import { SkyDome } from '../sky.js';
import { MountainWorld } from '../world.js';
import { RivalPackView } from '../rivals.js';
import { TrailTracks } from '../tracks.js';
import { ParticleSystem } from '../particles.js';
import { PostPipeline } from '../post.js';
import {
  computeOptimalDpr,
  getRendererOptions,
  getShadowConfig,
  snapShadowTargetToTexels,
} from '../perfConfig.js';

export function createBackend({ canvas, isMobile }) {
  const shadowCfg = getShadowConfig(isMobile);

  const renderer = new THREE.WebGLRenderer(getRendererOptions(canvas, true));
  renderer.setPixelRatio(
    computeOptimalDpr(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1, isMobile)
  );
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2('#8ec6f5', 0.00072);
  scene.fog = fog;

  const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.3, 2200); // far enough for the horizon landmarks (Fuji sits 1-1.3 km out and 3 km wide)
  scene.add(camera);

  const hemiLight = new THREE.HemisphereLight('#98c3f5', '#c9def5', 1.1);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#fff6d8', 2.25);
  sunLight.position.set(80, 120, -140);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(shadowCfg.mapSize, shadowCfg.mapSize);
  sunLight.shadow.camera.near = shadowCfg.near;
  sunLight.shadow.camera.far = shadowCfg.far;
  sunLight.shadow.camera.left = -shadowCfg.frustumHalf;
  sunLight.shadow.camera.right = shadowCfg.frustumHalf;
  sunLight.shadow.camera.top = shadowCfg.frustumHalf;
  sunLight.shadow.camera.bottom = -shadowCfg.frustumHalf;
  sunLight.shadow.bias = shadowCfg.bias;
  sunLight.shadow.normalBias = shadowCfg.normalBias;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const post = new PostPipeline(renderer, scene, camera);

  const gfx = {
    kind: 'legacy',
    renderer,
    scene,
    camera,
    sky: null,
    world: null,
    rivals: null,
    tracks: null,
    particles: null,

    resize(w, h) {
      const dpr = computeOptimalDpr(w, h, window.devicePixelRatio || 1, isMobile);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      post.setSize(w, h);
    },

    /** Built after the sim exists and before the local rider (keeps scene order identical). */
    initWorld(game) {
      gfx.sky = new SkyDome(scene);
      gfx.world = new MountainWorld(scene, game.terrain);
    },

    /** Built after the local rider. */
    initActors() {
      gfx.rivals = new RivalPackView(scene);
      gfx.tracks = new TrailTracks(scene);
      gfx.particles = new ParticleSystem(scene);
    },

    adoptRider() {},

    resetForRun(game, bestDist) {
      const world = gfx.world;
      world.terrain = game.terrain;
      for (const map of [
        world.featureMeshes,
        world.chasmMeshes,
        world.obstacleMeshes,
        world.pickupMeshes,
        world.sceneryBuckets,
        world.slalomMeshes,
        world.miniKickerMeshes,
      ]) {
        if (!map) continue;
        for (const m of map.values()) world.root.remove(m);
        map.clear();
      }
      if (world.syncRecordArch) world.syncRecordArch(bestDist || 0);
    },

    setTerrain(game) {
      gfx.world.terrain = game.terrain;
    },

    updateLighting(cameraPos, biomeInfo, riderPos, heightAbove = 0) {
      gfx.sky.update(cameraPos, biomeInfo, sunLight, hemiLight, fog);
      if (!riderPos) return;
      const sunDir = gfx.sky.uniforms.uSunDir.value;
      // High off the ground (the flight skims, big airs) the rider's shadow falls metres away
      // down-sun: centre the shadow box between the rider and its shadow, or the shadow sits on
      // the box's edge and blinks in and out frame to frame as the box snaps along
      let focus = riderPos;
      if (heightAbove > 0.5 && sunDir.y > 0.05) {
        const k = Math.min(heightAbove / sunDir.y, (shadowCfg.frustumHalf - 4) * 2) * 0.5;
        _focus.copy(riderPos).addScaledVector(sunDir, -k);
        focus = _focus;
      }
      snapShadowTargetToTexels(_snapped, focus, sunDir, shadowCfg.frustumHalf, shadowCfg.mapSize);
      sunLight.target.position.copy(_snapped);
      sunLight.position.set(
        _snapped.x + sunDir.x * 110,
        _snapped.y + sunDir.y * 110 + 28,
        _snapped.z + sunDir.z * 110
      );
      sunLight.target.updateMatrixWorld();
    },

    setApexIntensity(k) {
      post.setApexIntensity(k);
    },

    setSpeedBlur(b) {
      post.setSpeedBlur(b);
    },

    render() {
      post.render();
    },
  };
const _focus = new THREE.Vector3();
const _snapped = new THREE.Vector3();
  return gfx;
}
