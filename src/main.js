// APEX DROP — Main 3D WebGL Game Orchestrator (60Hz Fixed-Step Arcade Loop)

import * as THREE from 'three';
import { ApexGame } from './sim/game.js';
import { TICK, VEHICLES } from './sim/constants.js';
import { SkyDome } from './render/sky.js';
import { MountainWorld } from './render/world.js';
import { RiderRig } from './render/rider.js';
import { TrailTracks } from './render/tracks.js';
import { ParticleSystem } from './render/particles.js';
import { PostPipeline } from './render/post.js';
import { ChaseCamera } from './render/camera.js';
import { SynthAudio } from './audio/synthAudio.js';
import { InputController } from './input/controls.js';
import { ApexHud } from './ui/hud.js';

const STORAGE_KEY = 'apexdrop.best.v1';

function loadBest() {
  try {
    return Number(localStorage.getItem(STORAGE_KEY) || 0) || 0;
  } catch (_) {
    return 0;
  }
}

function saveBest(val) {
  try {
    localStorage.setItem(STORAGE_KEY, String(Math.round(val)));
  } catch (_) {
    /* ignore */
  }
}

const app = document.getElementById('app');

// ---------- WebGL Scene & Sunlit Alpine Lighting ----------
const canvas = document.createElement('canvas');
canvas.className = 'apx-canvas';
app.appendChild(canvas);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const fog = new THREE.FogExp2('#8ec6f5', 0.00072);
scene.fog = fog;

const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.3, 1800);
scene.add(camera);

// Crisp sunlit key light with real-time alpine shadows + sky/snow hemisphere fill light
const hemiLight = new THREE.HemisphereLight('#98c3f5', '#c9def5', 1.1);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight('#fff6d8', 2.25);
sunLight.position.set(80, 120, -140);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 20;
sunLight.shadow.camera.far = 360;
sunLight.shadow.camera.left = -52;
sunLight.shadow.camera.right = 52;
sunLight.shadow.camera.top = 52;
sunLight.shadow.camera.bottom = -52;
sunLight.shadow.bias = -0.0006;
sunLight.shadow.normalBias = 0.04;
scene.add(sunLight);
scene.add(sunLight.target);

const post = new PostPipeline(renderer, scene, camera);

function handleResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  post.setSize(w, h);
}
window.addEventListener('resize', handleResize);
handleResize();

// ---------- Game State & Subsystems ----------
let uiState = 'title'; // 'title' | 'play' | 'pause' | 'results'
let bestScore = loadBest();
let selectedVehicle = 'board';
let runSeed = 1337;

const game = new ApexGame({ seed: runSeed, vehicle: selectedVehicle });
const sky = new SkyDome(scene);
const world = new MountainWorld(scene, game.terrain);
const rider = new RiderRig(scene);
const tracks = new TrailTracks(scene);
const particles = new ParticleSystem(scene);
const chaseCam = new ChaseCamera(camera);
const audio = new SynthAudio();
const controls = new InputController(canvas);

const hud = new ApexHud(app, {
  onSelectStartVehicle: (vehId) => {
    selectedVehicle = vehId;
    game.vehicle = vehId;
    game.swapFlashT = 0.4;
    audio.unlock();
    audio.playSwap(false);
  },
  onPlay: (vehId) => startRun(vehId || selectedVehicle),
  onPause: () => togglePause(),
  onResume: () => resumeRun(),
  onRestart: () => startRun(selectedVehicle),
  onShowTitle: () => showTitle(),
  onToggleMute: () => {
    audio.unlock();
    return audio.toggleMute();
  },
  onSwapVehicle: (vehId) => {
    audio.unlock();
    controls.triggerSwap(vehId);
  },
  onSmartSwap: () => {
    audio.unlock();
    controls.triggerSmartSwap();
  },
  onApex: () => {
    audio.unlock();
    controls.triggerApex();
  },
  onBoostHold: (down) => {
    audio.unlock();
    controls.setTouchBoost(down);
  },
  onJumpHold: (down) => {
    audio.unlock();
    controls.setTouchJump(down);
  },
});

controls.isGameplayActive = () => uiState === 'play';

hud.setBestScore(bestScore);
hud.setState('title');

controls.onPauseToggle = () => {
  if (uiState === 'play') togglePause();
  else if (uiState === 'pause') resumeRun();
};
controls.onMuteToggle = () => {
  audio.unlock();
  hud.setMuted(audio.toggleMute());
};
controls.onStartOrRestart = () => {
  if (uiState === 'title') {
    startRun(selectedVehicle);
    return true;
  }
  if (uiState === 'results') {
    startRun(selectedVehicle);
    return true;
  }
  return false;
};

function startRun(vehId = selectedVehicle) {
  audio.unlock();
  if (document.activeElement && document.activeElement.blur) {
    document.activeElement.blur();
  }
  window.focus();
  selectedVehicle = vehId;
  runSeed = ((Date.now() ^ (Math.random() * 65535)) & 0xffff) || 1337;
  game.reset(selectedVehicle, runSeed);
  tracks.clear();
  world.terrain = game.terrain;
  // Clear cached meshes from previous run cleanly
  for (const m of world.featureMeshes.values()) world.root.remove(m);
  world.featureMeshes.clear();
  for (const m of world.chasmMeshes.values()) world.root.remove(m);
  world.chasmMeshes.clear();
  for (const m of world.obstacleMeshes.values()) world.root.remove(m);
  world.obstacleMeshes.clear();
  for (const m of world.pickupMeshes.values()) world.root.remove(m);
  world.pickupMeshes.clear();
  for (const m of world.sceneryBuckets.values()) world.root.remove(m);
  world.sceneryBuckets.clear();

  uiState = 'play';
  hud.setState('play');
  world.update(game, 0.016);
  rider.update(game, 0.016);
  chaseCam.snap(game, rider.root.position);
  hud.showBiomeBanner('BLUEBIRD SNOWPARK', 'board');
  audio.playPop(true);
}

function showTitle() {
  uiState = 'title';
  tracks.clear();
  game.reset(selectedVehicle, runSeed);
  world.terrain = game.terrain;
  hud.setBestScore(bestScore);
  hud.setState('title');
}

function togglePause() {
  if (uiState !== 'play') return;
  uiState = 'pause';
  hud.setState('pause');
}

function resumeRun() {
  if (uiState !== 'pause') return;
  uiState = 'play';
  hud.setState('play');
  lastTs = performance.now();
}

// ---------- Process Simulation Events -> Juice, FX, Audio & Callouts ----------
let hitstopT = 0;

function handleEvents(events) {
  const rp = rider.root.position;
  for (const ev of events) {
    switch (ev.type) {
      case 'pop':
        rider.triggerSquash(3.8);
        audio.playPop(false);
        particles.burst(rp.x, rp.y, rp.z, 10, { color: 0xffffff, speed: 6, up: 4 });
        break;
      case 'perfectPop':
        rider.triggerSquash(5.2);
        audio.playPop(true);
        hud.showToast('PERFECT POP! +550', '#ffb800');
        particles.burst(rp.x, rp.y, rp.z, 18, { color: 0xffd000, speed: 10, up: 8 });
        break;
      case 'kickerLaunch':
        rider.triggerSquash(4.5);
        audio.playPop(true);
        particles.burst(rp.x, rp.y, rp.z, 16, { color: 0xffb800, speed: 9, up: 7 });
        break;
      case 'landClean':
        rider.triggerSquash(ev.stomped ? -6.5 : -4.0);
        audio.playLand(true, ev.stomped);
        particles.burst(rp.x, rp.y, rp.z, ev.stomped ? 22 : 12, {
          color: ev.stomped ? 0x00f5ff : 0xf4faff,
          speed: ev.stomped ? 14 : 8,
          up: 5,
        });
        if (ev.stomped) {
          chaseCam.addShake(0.65);
          hud.showToast('STOMP SLAM! +700', '#00e5ff', true);
        }
        break;
      case 'landSketchy':
        rider.triggerSquash(-3.2);
        chaseCam.addShake(0.35);
        audio.playLand(false, false);
        hud.showToast('SKETCHY LANDING', '#ff7b47');
        break;
      case 'trickLanded':
        audio.playTrick(game.comboMult);
        if (hud.pushTrickFeed) {
          hud.pushTrickFeed(ev.title, ev.points, ev.freshness === 'FRESH', ev.uber);
        }
        if (ev.uber) {
          hud.showToast(`${ev.title}! +${ev.points.toLocaleString()}`, '#ffd000', true);
        } else if (ev.freshness === 'FRESH' && ev.points >= 900) {
          hud.showToast(`FRESH! ${ev.title}`, '#10e88a');
        }
        break;
      case 'railStart':
        audio.playPop(false);
        hud.showToast(ev.name, '#00e5ff');
        break;
      case 'railSwitch':
        audio.playTrick(game.comboMult);
        hud.showToast(`${ev.name} +1×`, '#00e5ff');
        particles.burst(rp.x, rp.y, rp.z, 12, { color: 0x00f5ff, speed: 9, up: 6 });
        break;
      case 'ringPass':
        audio.playRing();
        chaseCam.addShake(0.25);
        hud.showToast(ev.chasm ? 'CHASM RING! +2×' : 'SKY RING! +1×', '#10e88a', !!ev.chasm);
        particles.burst(rp.x, rp.y, rp.z, 24, { color: 0x10ff96, speed: 14, up: 6, gravity: 4 });
        break;
      case 'crateSmash':
        audio.playSmash();
        chaseCam.addShake(0.45);
        hitstopT = 0.03;
        particles.burst(rp.x, rp.y + 0.8, rp.z, 22, {
          color: ev.repair ? 0x10ff96 : 0xf59e0b,
          speed: 14,
          up: 10,
          size: 1.5,
          gravity: 22,
        });
        hud.showToast(ev.repair ? 'REPAIR SHARD! +1' : 'SMASH! +NITRO', ev.repair ? '#10e88a' : '#ff5533');
        break;
      case 'starCollect':
        audio.playRing();
        particles.burst(rp.x, rp.y + 1, rp.z, 16, { color: 0xffe14d, speed: 11, up: 6, gravity: 6 });
        hud.showToast('MULTIPLIER STAR ★ +1×', '#ff3b8d');
        break;
      case 'shardCollect':
        audio.playShard();
        break;
      case 'nearMiss':
        audio.playTrick(game.comboMult);
        hud.showToast('CLOSE CALL! +400', '#00e5ff');
        break;
      case 'proximity':
        hud.showToast('PROXIMITY SKIM!', '#ffd000');
        break;
      case 'vehicleSwap': {
        const v = VEHICLES[ev.to];
        audio.playSwap(false);
        particles.burst(rp.x, rp.y + 0.8, rp.z, 14, { color: v.color, speed: 9, up: 4, gravity: 4 });
        break;
      }
      case 'perfectSwap': {
        const v = VEHICLES[ev.to];
        audio.playSwap(true);
        chaseCam.addShake(0.32);
        particles.burst(rp.x, rp.y + 0.8, rp.z, 26, { color: v.color, speed: 14, up: 7, gravity: 4 });
        hud.showToast(`PERFECT SWAP → ${v.short}! +1500`, v.color, true);
        break;
      }
      case 'apexReady':
        audio.playApexIgnite();
        hud.showToast('APEX READY! PRESS [F]', '#ffb800', true);
        break;
      case 'apexIgnite':
        audio.playApexIgnite();
        chaseCam.addShake(0.7);
        hitstopT = 0.055;
        particles.burst(rp.x, rp.y + 1, rp.z, 36, { color: 0xffb800, speed: 18, up: 10, gravity: 6 });
        hud.showToast('APEX OVERDRIVE! 2× SCORE', '#ffb800', true);
        break;
      case 'uberTrigger':
        audio.playUber();
        chaseCam.addShake(0.5);
        hitstopT = 0.045;
        particles.burst(rp.x, rp.y + 1, rp.z, 30, { color: 0xff3b8d, speed: 16, up: 8, gravity: 4 });
        hud.showToast(`★ ÜBER ${ev.name}!`, '#ffd000', true);
        break;
      case 'shieldRepair':
        audio.playApexIgnite();
        hud.showToast(`SHIELD RESTORED! (${ev.source})`, '#10e88a', true);
        break;
      case 'biomeChange':
        hud.showBiomeBanner(ev.name, ev.optimal);
        break;
      case 'comboBank':
        if (ev.total >= 2000) {
          audio.playBank();
          hud.showToast(`BANKED +${ev.total.toLocaleString()}!`, '#ffe14d');
        }
        break;
      case 'wipeout':
        audio.playWipeout();
        chaseCam.addShake(1.1);
        hitstopT = 0.06;
        particles.burst(rp.x, rp.y + 0.8, rp.z, 30, { color: 0xff4522, speed: 14, up: 9, gravity: 20 });
        hud.showToast(ev.reason, '#ff3b5c', true);
        break;
      case 'gameOver': {
        uiState = 'results';
        const isNewBest = ev.score > bestScore;
        if (isNewBest) {
          bestScore = ev.score;
          saveBest(bestScore);
          hud.setBestScore(bestScore);
        }
        hud.setState('results', ev, isNewBest);
        break;
      }
    }
  }
}

// Expose reapx-only inspection / testing helper for automated visual checks
window.__apexDrop = {
  game,
  getState: () => uiState,
  startRun,
  swapVehicle: (v) => game.swapVehicle(v),
  snapCamera: () => {
    world.update(game, 0.016);
    rider.update(game, 0.016);
    chaseCam.snap(game, rider.root.position);
  },
  jumpToBiome: (biomeIdx) => {
    tracks.clear();
    game.s = biomeIdx * 480 + 18;
    game.u = 0;
    game.h = 0;
    game.mode = 'ground';
    game.course.update(game.s);
    world.update(game, 0.016);
    rider.update(game, 0.016);
    chaseCam.snap(game, rider.root.position);
  },
};

// ---------- Main Fixed-Step Animation Loop ----------
let acc = 0;
let lastTs = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;

  if (uiState === 'play') {
    if (hitstopT > 0) {
      hitstopT -= rawDt;
    } else {
      acc += rawDt;
      while (acc >= TICK) {
        const input = controls.sample();
        game.step(TICK, input);
        handleEvents(game.consumeEvents());
        acc -= TICK;
        if (uiState !== 'play') {
          acc = 0;
          break;
        }
      }
    }
    world.update(game, rawDt);
    rider.update(game, rawDt);
    tracks.update(game, rider.root.position, rawDt);
    particles.emitContinuous(game, rider.root.position, rawDt);
    particles.update(rawDt, camera, game);
    chaseCam.update(game, rider.root.position, rawDt, 'play');
    sky.update(camera.position, game.getBiomeInfo(), sunLight, hemiLight, fog);
    post.setApexIntensity(game.apexActiveT > 0 ? 1 : 0);
    hud.update(game, rawDt);
    audio.update(game, rawDt, true);
  } else if (uiState === 'title') {
    // Rider poised at the sunlit summit start gate, ready to drop in!
    game.time += rawDt;
    game.s = 0;
    game.u = 0;
    game.h = 0;
    game.mode = 'ground';
    game.steerSmooth = Math.sin(game.time * 0.9) * 0.12;
    game.carveIntensity = 0;
    if (game.swapFlashT > 0) game.swapFlashT = Math.max(0, game.swapFlashT - rawDt);
    world.update(game, rawDt);
    rider.update(game, rawDt);
    particles.update(rawDt, camera, game);
    chaseCam.update(game, rider.root.position, rawDt, 'title');
    sky.update(camera.position, game.getBiomeInfo(), sunLight, hemiLight, fog);
    post.setApexIntensity(0);
    audio.update(game, rawDt, false);
  } else {
    // Pause or Results keeps crisp frozen 3D backdrop
    particles.update(rawDt * 0.25, camera, game);
    audio.update(game, rawDt, false);
  }

  post.render();
}

// Initial world sync before first paint
world.update(game, 0.016);
rider.update(game, 0.016);
chaseCam.update(game, rider.root.position, 0.016, 'title');
sky.update(camera.position, game.getBiomeInfo(), sunLight, hemiLight, fog);

requestAnimationFrame(frame);
