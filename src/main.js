// APEX DROP — Main 3D WebGL Game Orchestrator (60Hz Fixed-Step Arcade Loop)

import { FLIGHT_LINE, flightCorridor, flightDrift, flightLine, flightSec } from './sim/flight.js';
import * as THREE from 'three';
import { ApexGame } from './sim/game.js';
import { TICK, TRACK, VEHICLES } from './sim/constants.js';
import { RiderRig } from './render/rider.js';
import { ChaseCamera } from './render/camera.js';
import { LobbyStage } from './render/lobbyStage.js';
import { isMobileDevice } from './render/perfConfig.js';
import { createRenderBackend, getRenderBackendKind } from './render/backend.js';
import { SynthAudio } from './audio/synthAudio.js';
import { InputController } from './input/controls.js';
import { ApexHud } from './ui/hud.js';
import { CharacterLobbyUI } from './ui/lobby.js';
import { InputDebugOverlay, inputDebugEnabled } from './ui/inputDebug.js';
import { ProgressionStore } from './meta/progression.js';
import { loadOutfit, normalizeOutfit, saveOutfit } from './meta/customization.js';
import { getUrlRoomCode, MultiplayerClient, sanitizePlayerName } from './net/multiplayer.js';
import { Haptics } from './fx/haptics.js';

// Handling version toggle: ?handling=2 turns on per-vehicle handling v2 (remembered), ?handling=1 turns it off.
function readHandlingFlag() {
  try {
    const q = new URLSearchParams(window.location.search).get('handling');
    if (q === '1' || q === '2') {
      localStorage.setItem('apexdrop_handling', q);
      return Number(q);
    }
    const saved = localStorage.getItem('apexdrop_handling');
    if (saved === '1' || saved === '2') return Number(saved);
  } catch {}
  // Preview builds can default to v2 (VITE_HANDLING_DEFAULT=2); the live build defaults to v1
  return import.meta.env?.VITE_HANDLING_DEFAULT === '2' ? 2 : 1;
}
const HANDLING = readHandlingFlag();
let lastEdgeSide = 0;

// v2 first-ride coaching: one line per vehicle, shown the first 3 times you ride it
const COACH_LINES = {
  board: 'BOARD: COMMIT TO EDGES · THUMB DOWN + SIDEWAYS = BUTTER SPIN',
  ski: 'SKIS: FLICK LEFT-RIGHT FOR RHYTHM · THUMB DOWN = TUCK',
  bike: 'MTB: FLICK DOWN AS YOU LAND = PERFECT PUMP · SWING & RETURN IN AIR = WHIP',
  wing: 'WINGSUIT: DIVE FOR SPEED · PULL UP TO CLIMB · TOO SLOW = STALL',
};
function showCoach(vehId) {
  if (HANDLING !== 2 || !COACH_LINES[vehId]) return;
  try {
    const key = `apexdrop_coach_${vehId}`;
    const n = Number(localStorage.getItem(key) || 0);
    if (n >= 3) return;
    localStorage.setItem(key, String(n + 1));
  } catch {}
  const v = VEHICLES[vehId];
  hud.showToast(COACH_LINES[vehId], v ? v.color : '#ffffff', true);
}

// Bots version toggle: ?bots=2 turns on bot brain v2 and the finish line (remembered), ?bots=1 turns it off.
// Extra test knobs (not remembered): ?race=endless keeps the race endless, ?rivals=pip,bruno,mika,juno
// picks the four named rivals, ?botskill=0.8 scales every bot's skill (0.5 to 1).
function readBotsFlags() {
  const out = { bots: import.meta.env?.VITE_BOTS_DEFAULT === '2' ? 2 : 1, race: undefined, rivals: undefined, botSkill: undefined };
  try {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('bots');
    if (q === '1' || q === '2') localStorage.setItem('apexdrop_bots', q);
    const saved = q || localStorage.getItem('apexdrop_bots');
    // Preview builds can default to v2 (VITE_BOTS_DEFAULT=2); the live build defaults to v1
    out.bots = saved === '2' || (!saved && import.meta.env?.VITE_BOTS_DEFAULT === '2') ? 2 : 1;
    const race = params.get('race');
    if (race === 'endless' || race === 'finish') out.race = race;
    const rivals = params.get('rivals');
    if (rivals) out.rivals = rivals.toLowerCase().split(',').map((x) => x.trim()).filter(Boolean);
    const skill = Number(params.get('botskill'));
    if (params.get('botskill') && Number.isFinite(skill)) out.botSkill = skill;
  } catch {}
  return out;
}
const BOTS_FLAGS = readBotsFlags();

// Boss jumps toggle (plans/boss-jumps): ?boss=1 turns them on (remembered), ?boss=0 turns them off.
// Test builds can default them on (VITE_BOSS_DEFAULT=1).
function readBossFlag() {
  const def = import.meta.env?.VITE_BOSS_DEFAULT === '1';
  try {
    const q = new URLSearchParams(window.location.search).get('boss');
    if (q === '1' || q === '0') localStorage.setItem('apexdrop_boss', q);
    const saved = q || localStorage.getItem('apexdrop_boss');
    return saved ? saved === '1' : def;
  } catch {
    return def;
  }
}

// Air tricks toggle: ?air=2 turns on air tricks v2 (commit at takeoff, hold to count, graded landings), remembered;
// ?air=1 turns it off. Preview builds can default it on with VITE_AIR_DEFAULT=2 (plans/air-tricks/PLAN.md).
function readAirFlag() {
  const def = import.meta.env?.VITE_AIR_DEFAULT === '2' ? 2 : 1;
  try {
    const q = new URLSearchParams(window.location.search).get('air');
    if (q === '1' || q === '2') localStorage.setItem('apexdrop_air', q);
    const saved = q || localStorage.getItem('apexdrop_air');
    return saved === '2' ? 2 : saved === '1' ? 1 : def;
  } catch {
    return def;
  }
}
// Flight biome (plans/flight-paths): ?flight=1 or a test build with VITE_FLIGHT_DEFAULT=1. Not
// remembered. Flight turns boss jumps on and forces a bots race (no live rooms until it has its
// own course version).
function readFlightFlag() {
  const def = import.meta.env?.VITE_FLIGHT_DEFAULT === '1';
  try {
    const q = new URLSearchParams(window.location.search).get('flight');
    return q ? q === '1' : def;
  } catch {
    return def;
  }
}
const FLIGHT_FLAG = readFlightFlag();
const BOSS_FLAG = FLIGHT_FLAG || readBossFlag();
const AIR_VERSION = readAirFlag();

// Balance toggle: ?balance=2 turns on vehicle balance v2 (terrain speed, slower APEX meter, vehicle APEX perks),
// remembered; ?balance=1 turns it off. Preview builds can default it on with VITE_BALANCE_DEFAULT=2
// (plans/vehicle-balance/PLAN.md).
function readBalanceFlag() {
  const def = import.meta.env?.VITE_BALANCE_DEFAULT === '2' ? 2 : 1;
  try {
    const q = new URLSearchParams(window.location.search).get('balance');
    if (q === '1' || q === '2') localStorage.setItem('apexdrop_balance', q);
    const saved = q || localStorage.getItem('apexdrop_balance');
    return saved === '2' ? 2 : saved === '1' ? 1 : def;
  } catch {
    return def;
  }
}
const BALANCE = readBalanceFlag();
const APEX_PERK_TOAST = {
  board: 'APEX FLOW STATE! RAILS, TRICKS & BUTTERS 3×',
  ski: 'APEX RHYTHM! GATES & CARVES 3×',
  bike: 'APEX RAMPAGE! SMASHES & PUMPS 3×',
  wing: 'APEX HEAT! RINGS, SKIMS & FLARES 3×',
};
// ?inputdebug=1 shows the thumb stick, the trick window and why each air did or didn't take (this page load only)
const inputDebug = inputDebugEnabled() ? new InputDebugOverlay() : null;
let lastInput = {};

const STORAGE_KEY = 'apexdrop.best.v1';
const NAME_STORAGE_KEY = 'apexdrop.playerName.v1';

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

function loadPlayerName() {
  try {
    return sanitizePlayerName(localStorage.getItem(NAME_STORAGE_KEY) || '');
  } catch (_) {
    return '';
  }
}

function savePlayerName(name) {
  try {
    localStorage.setItem(NAME_STORAGE_KEY, sanitizePlayerName(name));
  } catch (_) {
    /* ignore */
  }
}

const app = document.getElementById('app');
const isMobile = isMobileDevice();

// ---------- Render backend (?gfx=legacy | next) ----------
// The AAA renderer lives under src/render/next/ and is opt-in with ?gfx=next. Each backend is a
// dynamic import, so players on one backend download none of the other.
const canvas = document.createElement('canvas');
canvas.className = 'apx-canvas';
app.appendChild(canvas);

const gfx = await createRenderBackend(getRenderBackendKind(window.location.search), { canvas, isMobile });
const { renderer, scene, camera } = gfx;

function handleResize() {
  gfx.resize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', handleResize);
handleResize();

// ---------- Game State & Subsystems ----------
let uiState = 'title'; // 'title' | 'lobby' | 'play' | 'pause' | 'results'
const progression = new ProgressionStore();
let bestScore = Math.max(loadBest(), progression.bestScore || 0);
let pbRecordBroken = false;
const urlRoomCode = getUrlRoomCode();
let playerName = loadPlayerName();
let playerOutfit = loadOutfit();
let selectedVehicle = 'board';
let selectedMode = FLIGHT_FLAG ? 'mass32' : 'live'; // 'live' (default: 32-player cloud lobby + bot backfill) | 'mass32' | 'mass64' | 'solo'
let runSeed = 1337;

function getModeOpts(mode = selectedMode) {
  const botOpts = { bots: BOTS_FLAGS.bots, race: BOTS_FLAGS.race, rivals: BOTS_FLAGS.rivals, botSkill: BOTS_FLAGS.botSkill, air: AIR_VERSION, balance: BALANCE, boss: BOSS_FLAG, ...(FLIGHT_FLAG ? { flight: true } : {}) };
  if (mode === 'mass64') return { massDrop: true, packSize: 64, handling: HANDLING, ...botOpts };
  if (mode === 'solo') return { massDrop: false, packSize: 5, handling: HANDLING, ...botOpts };
  return { massDrop: true, packSize: 32, handling: HANDLING, ...botOpts };
}

const game = new ApexGame({ seed: runSeed, vehicle: selectedVehicle, ...getModeOpts(selectedMode) });
gfx.initWorld(game);
const world = gfx.world;
const rider = new RiderRig(scene, { outfit: playerOutfit, vehicle: selectedVehicle });
gfx.initActors();
gfx.adoptRider(rider);
const rivalsView = gfx.rivals;
const tracks = gfx.tracks;
const particles = gfx.particles;
const chaseCam = new ChaseCamera(camera);
const lobbyStage = new LobbyStage(scene, canvas);
const audio = new SynthAudio();
const controls = new InputController(canvas);
controls.airV2 = AIR_VERSION === 2;
controls.handling = HANDLING;
const haptics = new Haptics();
if (HANDLING !== 2) haptics.enabled = false; // v1 (live default) stays exactly as before: no vibration
window.addEventListener('pointerdown', () => haptics.unlock(), { passive: true });
window.addEventListener('keydown', () => haptics.unlock());
const ZONE_LABELS = {
  board_park: 'BOARD PARK',
  bike_downhill: 'DOWNHILL MTB',
  wing_corridor: 'SKY CORRIDOR',
  ski_slalom: 'SKI SLALOM',
};

const mp = new MultiplayerClient({
  playerName,
  outfit: playerOutfit,
  onStatusChange: (info) => {
    if (selectedMode === 'live') {
      hud.setMultiplayerStatus(info);
    }
  },
  onZoneKing: (ev) => {
    if (uiState !== 'play') return;
    const zLabel = ZONE_LABELS[ev.zoneId] || 'ZONE';
    audio.playApexIgnite();
    hud.showToast(`👑 ${ev.name} CLAIMED ${zLabel}!`, '#ffd000', true);
  },
  onEmote: (ev) => {
    if (uiState !== 'play') return;
    if (ev.id !== mp.playerId) {
      if (audio.playShard) audio.playShard();
    }
  },
  onNemesis: (ev) => {
    if (uiState !== 'play') return;
    hud.showToast(`⚔ NEMESIS: ${ev.name}! PASS BACK FOR +2.5K`, '#ff3b5c', true);
  },
  onRevenge: (ev) => {
    if (uiState !== 'play') return;
    audio.playApexIgnite();
    chaseCam.addShake(0.45);
    const rp = rider.root.position;
    particles.burst(rp.x, rp.y + 1.0, rp.z, 28, { color: 0xff3b5c, speed: 15, up: 8, gravity: 4 });
    hud.showToast(`⚔ REVENGE vs ${ev.name}! +2,500`, '#ff3b5c', true);
  },
  onShoved: (ev) => {
    if (uiState !== 'play') return;
    game.applyNetworkShove(ev.fromName || 'RIVAL', ev.dir, ev.kind);
  },
});

function applyPlayerOutfit(nextOutfit, playSfx = false, bounceStage = false) {
  playerOutfit = saveOutfit(normalizeOutfit(nextOutfit));
  rider.setOutfit(playerOutfit);
  mp.setOutfit(playerOutfit);
  if (lobbyUI) lobbyUI.setState(playerOutfit, selectedVehicle);
  if (bounceStage && lobbyStage.active) {
    lobbyStage.triggerSwapBounce();
  }
  if (playSfx) {
    audio.unlock();
    audio.playSwap(true);
  }
}

function applyRiderLivery(livery) {
  if (!livery) return;
  const jacketHex = livery.jacket || livery.jacketHex || '#ef3b24';
  const col = new THREE.Color(jacketHex);
  rider.bodyGroup.traverse((obj) => {
    if (!obj.isMesh || !obj.material || !obj.material.color) return;
    // Update the rider's technical shell jacket meshes (identified by warm crimson-red default or tagged)
    if (obj.userData.isJacketMat || (obj.material.color.r > 0.72 && obj.material.color.g < 0.36 && obj.material.color.b < 0.28)) {
      obj.userData.isJacketMat = true;
      obj.material.color.copy(col);
    }
  });
}
applyRiderLivery(progression.getSelectedLivery());

const hud = new ApexHud(app, {
  onSelectStartVehicle: (vehId) => {
    selectedVehicle = vehId;
    game.vehicle = vehId;
    game.swapFlashT = 0.4;
    if (lobbyUI) lobbyUI.setState(playerOutfit, selectedVehicle);
    audio.unlock();
    audio.playSwap(false);
  },
  onOpenLobby: () => openLobby(),
  onSelectMode: (mode) => {
    selectedMode = mode || 'mass32';
    if (FLIGHT_FLAG && selectedMode === 'live') selectedMode = 'mass32'; // flight: no live rooms yet
    if (selectedMode === 'live') {
      hud.setMultiplayerStatus({ status: 'connecting' });
      mp.connect(urlRoomCode).then((res) => {
        if (res && res.ok && res.seed) {
          runSeed = res.seed;
        }
        game.reset(selectedVehicle, runSeed, getModeOpts(selectedMode));
        rivalsView.update(game, 0.016);
      });
    } else {
      mp.disconnect();
      hud.setMultiplayerStatus({ hidden: true });
      game.reset(selectedVehicle, runSeed, getModeOpts(selectedMode));
      rivalsView.update(game, 0.016);
    }
    audio.unlock();
    audio.playSwap(true);
  },
  onCopyInvite: () => {
    const shareUrl = mp.getShareUrl() || window.location.href;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(shareUrl).catch(() => {});
    }
    hud.setMultiplayerStatus({ status: 'copied' });
    setTimeout(() => {
      if (selectedMode === 'live') {
        hud.setMultiplayerStatus({
          status: mp.status,
          roomId: mp.roomId,
          humans: mp.humanCount,
          maxHumans: mp.maxHumans,
        });
      }
    }, 1800);
  },
  onChangePlayerName: (name) => {
    playerName = mp.setPlayerName(name);
    savePlayerName(playerName);
    if (selectedMode === 'live' && uiState === 'title') {
      mp.connect(mp.roomId || urlRoomCode);
    }
  },
  onSendEmote: (icon) => {
    audio.unlock();
    rider.emote(game);
    if (mp.sendEmote(icon)) {
      if (audio.playPop) audio.playPop(true);
      const rp = rider.root.position;
      particles.burst(rp.x, rp.y + 1.4, rp.z, 14, { color: 0xffd000, speed: 9, up: 6, gravity: 2 });
    }
  },
  onSelectLivery: (livery) => {
    progression.selectLivery(livery.id);
    applyRiderLivery(progression.getSelectedLivery());
    hud.setProgression(progression);
    audio.unlock();
    audio.playSwap(true);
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

const lobbyUI = new CharacterLobbyUI(app, {
  outfit: playerOutfit,
  vehicle: selectedVehicle,
  callbacks: {
    onOutfitChange: (nextOutfit, isWacky) => {
      applyPlayerOutfit(nextOutfit, true, true);
      if (isWacky) audio.playPop(true);
    },
    onVehicleChange: (vehId) => {
      selectedVehicle = vehId;
      game.vehicle = vehId;
      hud.setSelectedStartVehicle(vehId);
      lobbyStage.triggerSwapBounce();
      audio.unlock();
      audio.playSwap(false);
    },
    onDropIn: (vehId) => startRun(vehId || selectedVehicle),
    onClose: () => closeLobby(),
  },
});

controls.isGameplayActive = () => uiState === 'play';

hud.setBestScore(bestScore);
hud.setProgression(progression);
hud.setSelectedMode(selectedMode);
hud.setPlayerName(playerName);
hud.setState('title');
if (selectedMode === 'live') {
  mp.connect(urlRoomCode).then((res) => {
    if (res && res.ok && res.seed) runSeed = res.seed;
  });
}

controls.onPauseToggle = () => {
  if (uiState === 'play') togglePause();
  else if (uiState === 'pause') resumeRun();
  else if (uiState === 'lobby') closeLobby();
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

function openLobby() {
  audio.unlock();
  audio.playSwap(true);
  uiState = 'lobby';
  game.s = 0;
  game.u = 0;
  game.h = 0;
  game.mode = 'ground';
  game.vehicle = selectedVehicle;
  rider.setLobbyMode(true);
  rider.update(game, 0.016);
  lobbyStage.setActive(true, rider.root.position);
  lobbyStage.snapCamera(rider, camera, selectedVehicle);
  lobbyUI.setState(playerOutfit, selectedVehicle);
  lobbyUI.setVisible(true);
  hud.setState('lobby');
}

function closeLobby() {
  lobbyStage.setActive(false);
  lobbyUI.setVisible(false);
  rider.setLobbyMode(false);
  rider.root.scale.setScalar(1.24);
  showTitle();
}

function startRun(vehId = selectedVehicle) {
  audio.unlock();
  if (document.activeElement && document.activeElement.blur) {
    document.activeElement.blur();
  }
  window.focus();
  lobbyStage.setActive(false);
  lobbyUI.setVisible(false);
  rider.setLobbyMode(false);
  rider.root.scale.setScalar(1.24);
  selectedVehicle = vehId;
  hud.setSelectedStartVehicle(selectedVehicle);
  pbRecordBroken = false;
  lastOvertakeSfxT = -1;
  runSeed =
    selectedMode === 'live' && mp.seed
      ? mp.seed
      : ((Date.now() ^ (Math.random() * 65535)) & 0xffff) || 1337;
  game.reset(selectedVehicle, runSeed, getModeOpts(selectedMode));
  tracks.clear();
  gfx.resetForRun(game, progression.bestDist || 0);

  uiState = 'play';
  hud.setProgression(progression);
  hud.setState('play');
  world.update(game, 0.016);
  rider.update(game, 0.016);
  rivalsView.update(game, 0.016);
  chaseCam.snap(game, rider.root.position);
  const raceKm = game.finishS ? `${(game.finishS / 1000).toFixed(1)} KM RACE` : null;
  hud.showBiomeBanner(
    game.massDrop ? `MASS DROP · ${game.totalRiders} RIDERS` : raceKm ? `RACE · ${raceKm}` : 'BLUEBIRD SNOWPARK',
    'board',
    game.massDrop ? (raceKm ? `${raceKm} · BEAT ${rivalNames(game)}` : 'CARVE THE PACK TO 1ST PLACE!') : raceKm ? `BEAT ${rivalNames(game)}` : null
  );
  audio.playPop(true);
  lastEdgeSide = 0;
  if (HANDLING === 2) {
    hud.showToast('HANDLING V2 ON', '#10e88a');
    showCoach(selectedVehicle);
  }
}

function rivalNames(g) {
  const names = g.rivals.filter((r) => r.botTier === 'rival').map((r) => r.name);
  return names.length ? names.join(' · ') : 'THE PACK';
}

function showTitle() {
  lobbyStage.setActive(false);
  lobbyUI.setVisible(false);
  rider.setLobbyMode(false);
  rider.root.scale.setScalar(1.24);
  uiState = 'title';
  tracks.clear();
  game.reset(selectedVehicle, runSeed, getModeOpts(selectedMode));
  gfx.setTerrain(game);
  hud.setSelectedStartVehicle(selectedVehicle);
  hud.setBestScore(bestScore);
  hud.setProgression(progression);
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
let lastOvertakeSfxT = -1;

function handleEvents(events) {
  rider.onSimEvents(events);
  const rp = rider.root.position;
  for (const ev of events) {
    if (AIR_VERSION === 2) handleAirTrickEvent(ev);
    switch (ev.type) {
      case 'airStart':
        // v2: re-centre the thumb at takeoff so a held carve/press doesn't become a spin/flip
        if (HANDLING === 2 && AIR_VERSION !== 2 && game.vehicle !== 'wing') controls.reanchorStick();
        break;
      case 'tuckStart':
        haptics.play('tuck');
        if (audio.playTuck) audio.playTuck(true);
        break;
      case 'tuckEnd':
        if (audio.playTuck) audio.playTuck(false);
        break;
      case 'carveFlowTick':
        haptics.play('carveFlow');
        break;
      case 'butterSpin':
        haptics.play('butter');
        audio.playTrick(game.comboMult);
        hud.showToast(`BUTTER ${ev.deg}! +200`, '#00d4ff');
        break;
      case 'windUp':
        haptics.play('windUp');
        hud.showToast('WOUND-UP SPIN!', '#00d4ff');
        break;
      case 'perfectPump':
        haptics.play('perfectPump');
        chaseCam.addShake(0.3);
        if (audio.playBikePump) audio.playBikePump();
        particles.burst(rp.x, rp.y + 0.35, rp.z, 24, { color: 0xffd000, speed: 14, up: 6, gravity: 14 });
        hud.showToast(`PERFECT PUMP! +${ev.bonus}`, '#ffd000', true);
        break;
      case 'bikeWhip':
        haptics.play('whip');
        audio.playTrick(game.comboMult);
        hud.showToast(`MOTO WHIP! +${ev.points}`, '#ff6d24');
        break;
      case 'wingStall':
        haptics.play('wingStall');
        chaseCam.addShake(0.25);
        hud.showToast('STALL! DIVE TO RECOVER', '#ff7b47');
        break;
      case 'pop':
        haptics.play('pop');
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
      case 'bossWindup':
        hud.showBossCard(ev);
        audio.playBossRiser(Math.max(1.2, Math.min(3.2, ev.toLip / Math.max(20, ev.speed))));
        break;
      case 'bossLaunch':
        rider.triggerSquash(6);
        audio.playBossLaunch();
        chaseCam.addShake(0.7);
        particles.burst(rp.x, rp.y, rp.z, 40, { color: 0xff3b8d, speed: 14, up: 10 });
        break;
      case 'bossLanding': {
        hud.showBossResult(ev);
        audio.playBossLand(ev.fell ? null : ev.tier);
        const col = { ROOKIE: 0x5cc8ff, PRO: 0x40e68c, LEGEND: 0xffd000, APEX: 0xff3b8d }[ev.tier] || 0xff6a3d;
        chaseCam.addShake(ev.tier === 'LEGEND' || ev.tier === 'APEX' ? 1.1 : 0.7);
        if (ev.tier) {
          hitstopT = ev.tier === 'ROOKIE' ? 0.04 : 0.09;
          particles.burst(rp.x, rp.y, rp.z, ev.tier === 'ROOKIE' ? 24 : 60, { color: col, speed: 18, up: 10 });
        }
        break;
      }
      case 'bossPerch':
        // TORII RUN: touchdown on the giant torii's deck
        rider.triggerSquash(-6);
        audio.playLand(true, true);
        chaseCam.addShake(0.9);
        hitstopT = 0.07;
        particles.burst(rp.x, rp.y, rp.z, 50, { color: 0xffd000, speed: 16, up: 8 });
        hud.showToast(`${ev.label || 'TOP!'} +${ev.points.toLocaleString()}`, '#ffd000', true);
        break;
      case 'bossPerchOff':
        rider.triggerSquash(4.5);
        audio.playPop(true);
        particles.burst(rp.x, rp.y, rp.z, 20, { color: 0xffb347, speed: 10, up: 7 });
        break;
      case 'kickerLaunch':
        rider.triggerSquash(4.5);
        audio.playPop(true);
        particles.burst(rp.x, rp.y, rp.z, 16, { color: 0xffb800, speed: 9, up: 7 });
        break;
      case 'landClean':
        haptics.play('landClean');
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
        haptics.play('landSketchy');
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
        // The feed pill above already carries the ÜBER / FRESH badge, so no extra callout.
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
        if (ev.flight) {
          if (ev.kind === 'balloon') {
            // POP (FEEL 5.2): its own crack a note higher each time, 2 frames of hitstop, the bunch
            // bursts (rubber shreds in its colours, confetti, the white ring flashes in the world),
            // ribbons off the wingtips, one haptic tick
            const info = world.flightScenery?.pickups?.bunchInfo(ev.i, game.time);
            const cols = info ? info.cols : [0xff3b4e, 0xffc21f, 0x2f8cff, 0x21c46b];
            const bx = info ? info.x : rp.x, by = info ? info.y : rp.y + 1, bz = info ? info.z : rp.z;
            audio.playBalloonPop(ev.run || 1);
            hitstopT = Math.max(hitstopT, 2 / 60);
            haptics.play('balloonPop');
            hud.showToast(ev.run > 1 ? `POP x${ev.run}` : 'POP!', '#ffd23f', ev.run > 2);
            chaseCam.addShake(0.2);
            for (const c of cols) particles.burst(bx, by, bz, 7, { color: c, speed: 13, up: 3, gravity: 9, size: 1.1 });
            particles.burst(bx, by, bz, 22, { color: 0xffffff, speed: 16, up: 5, gravity: 5, size: 0.6 });
            for (const c of [0xfff36b, 0xff5fb7, 0x5ff4ff]) particles.burst(bx, by + 0.5, bz, 8, { color: c, speed: 8, up: 6, gravity: 4, size: 0.5 });
            particles.popRibbons(cols, 1);
            break;
          }
          // flight: the ring flashes in the world and the combo text counts the chain
          audio.playRing();
          particles.burst(rp.x, rp.y, rp.z, ev.kind === 'ring' ? 14 : 30, { color: ev.kind === 'bull' ? 0xff3fa4 : ev.kind === 'gate' ? 0xff9a2e : 0x38f2ff, speed: 12, up: 3, gravity: 0 });
          if (ev.kind === 'bull') hud.showToast('THREADED!', '#ff3fa4', true);
          if (ev.kind === 'arch') {
            // (a half ring kicks your speed: a jolt, a whoosh, flight feel plan step 3)
            hud.showToast('SPEED RING!', '#38f2ff');
            chaseCam.addShake(0.35);
            if (audio.playFlyby) audio.playFlyby(1);
            haptics.play('pop');
          }
          if (ev.kind === 'spire') hud.showToast(ev.run > 1 ? `KISS x${ev.run}!` : 'KISS!', '#ff6fd8', ev.run > 2);
          if (ev.kind === 'bridge') hud.showToast('FLY UNDER!', '#5ff4ff', true);
          if (ev.kind === 'land') hud.showToast(ev.best ? `BEST LINE: ${ev.veh.toUpperCase()}` : `${ev.veh.toUpperCase()} LANE`, VEHICLES[ev.veh]?.color || '#ffffff', ev.best);
          break;
        }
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
        // (the racing line: every fifth shard in a row, the speed it's worth)
        if (ev.flight && game.lineStack && game.fl && game.fl.lineRun >= 5 && game.fl.lineRun % 5 === 0) {
          hud.showToast(`ON THE LINE +${Math.round(Math.min(FLIGHT_LINE.max, game.fl.lineRun * FLIGHT_LINE.per) * 100)}%`, '#9ff7ff');
        }
        break;
      case 'lineLost':
        if (game.lineStack) hud.showToast('OFF THE LINE', '#8aa4bf');
        break;
      case 'nearMiss':
        audio.playTrick(game.comboMult);
        hud.showToast('CLOSE CALL! +400', '#00e5ff');
        break;
      case 'proximity':
        if (ev.flight) {
          // in the flight: once per heat step, not every half second
          if (ev.heat !== lastFlightHeat || ev.wall !== lastFlightWall) hud.showToast(ev.wall ? `WALL SKIM x${ev.heat}` : `SKIM x${ev.heat}`, ev.wall ? '#5ff4ff' : '#ffd000');
          lastFlightHeat = ev.heat;
          lastFlightWall = ev.wall;
        } else hud.showToast('PROXIMITY SKIM!', '#ffd000');
        break;
      case 'flightFlare':
        audio.playPop();
        break;
      case 'flightTier': {
        // the zone is latched at the bullseye (FEEL 6.2): the call
        const col = { ROOKIE: '#2f8cff', PRO: '#3fd65a', LEGEND: '#ffc81a' }[ev.tier] || '#ffffff';
        hud.showToast(`${ev.tier} LINE!`, col, ev.tier === 'LEGEND');
        if (ev.tier === 'LEGEND') audio.playRing();
        break;
      }
      case 'flightLand':
        // touchdown in the zone (the span's own end, flightTouchdown, is quiet now)
        if (ev.grade === 'perfect') {
          if (!ev.points) hud.showToast('PERFECT LANDING!', '#fff36b', true); // (a paid zone's points show their own line)
          chaseCam.addShake(0.35);
          particles.burst(rp.x, rp.y + 0.4, rp.z, 40, { color: 0xffffff, speed: 14, up: 6, gravity: 9 });
        } else if (ev.grade === 'good' && !ev.points) hud.showToast('CLEAN LANDING', '#5ff4ff');
        else if (ev.grade === 'hard') {
          hud.showToast(ev.aimed === 'LEGEND' ? 'HARD LANDING  (flare for LEGEND)' : 'HARD LANDING  (tap to flare)', '#ff8a5b');
          chaseCam.addShake(0.8);
        }
        break;
      case 'flyby':
        // air tearing past something close: the sound of speed (FEEL 4.2)
        if (audio.playFlyby) audio.playFlyby(ev.k);
        chaseCam.addShake(0.12 + 0.2 * (ev.k || 0));
        break;
      case 'flightKnock':
        // (knocked off a spire's side: rock chips fly off that side)
        particles.burst(rp.x - ev.side * 1.2, rp.y + 0.6, rp.z, 24, { color: 0xa9dcf5, speed: 12, up: 4, gravity: 9 });
        break;
      case 'flightGrind':
        // still on the wall: sparks and ice off that side, a rasp, a buzz
        particles.burst(rp.x + ev.side * 1.0, rp.y + 0.4, rp.z, 6, { color: 0xffe2a8, speed: 9, up: 2, gravity: 6 });
        particles.burst(rp.x + ev.side * 1.0, rp.y + 0.4, rp.z, 4, { color: 0xdfefff, speed: 6, up: 3, gravity: 8 });
        if (audio.playGrind) audio.playGrind();
        haptics.play('grind');
        chaseCam.addShake(0.12);
        flashHit(0.18);
        break;
      case 'flightScrape':
        lastFlightHeat = 0;
        haptics.play('landSketchy');
        flashHit(0.35);
        chaseCam.addShake(0.6);
        audio.playLand(false, false);
        hud.showToast('SCRAPED!', '#ff5a5a');
        particles.burst(rp.x + ev.side * 0.9, rp.y + 0.6, rp.z, 16, { color: 0xbfc6cf, speed: 7, up: 3, gravity: 8 });
        break;
      case 'flightHit':
        lastFlightHeat = 0;
        chaseCam.addShake(1.8);
        if (audio.playFlightHit) audio.playFlightHit(); else audio.playLand(false, false);
        haptics.play('flightHit');
        flashHit(0.75);
        hud.showToast(ev.kind === 'bridge' ? 'HIT THE BRIDGE!' : ev.kind === 'spire' ? 'HIT THE SPIRE!' : ev.kind === 'window' || ev.kind === 'overhang' || ev.kind === 'cave' ? 'HIT THE ROCK!' : 'HIT THE ARCH!', '#ff3b3b', true);
        particles.burst(rp.x, rp.y + 0.8, rp.z, 30, { color: ev.kind === 'bridge' ? 0x8a6446 : ev.kind === 'spire' ? 0xa9dcf5 : ev.kind === 'window' || ev.kind === 'overhang' || ev.kind === 'cave' ? 0x5b6680 : 0x7d8ca3, speed: 10, up: 5, gravity: 9 });
        break;
      // round 3: the close-call chain grows out of the skim toast (skims show as WALL SKIM xN)
      case 'closeCall':
        if (ev.n >= 2 && ev.what !== 'SKIM' && ev.what !== 'WALL SKIM') hud.showToast(`CLOSE CALLS x${ev.n}`, '#00e5ff');
        break;
      case 'closeCallBank':
        audio.playTrick(game.comboMult);
        hud.showToast(`CLOSE CALLS x${ev.n} BANKED +${ev.pts.toLocaleString()}`, '#00e5ff', ev.n >= 5);
        break;
      case 'closeCallLost':
        if (ev.n >= 2) hud.showToast(`CHAIN LOST (x${ev.n})`, '#ff6b6b');
        break;
      case 'perfectSwoop':
        audio.playShard();
        hud.showToast(ev.run > 1 ? `PERFECT SWOOP x${ev.run}` : 'PERFECT SWOOP', '#ffd23f', ev.run > 1);
        break;
      case 'feverStart':
        chaseCam.addShake(0.3);
        audio.playRing();
        particles.burst(rp.x, rp.y, rp.z, 40, { color: 0xffd23f, speed: 14, up: 3, gravity: 0 });
        hud.showToast('FEVER! RINGS COUNT DOUBLE', '#ffd23f', true);
        break;
      case 'overhangPulse':
        chaseCam.addShake(0.12);
        hud.showToast(ev.n === 1 ? 'UNDER THE SHELF: SPEED UP' : `UNDER THE SHELF x${ev.n}`, '#7fe9ff', ev.n === 1);
        break;
      case 'streamEnter':
        // grabbed by the stream: a jolt forward, a whoosh (low under the shelf: the speed tunnel)
        if (ev.shelf) hud.showToast('SPEED TUNNEL!', '#7fe9ff', true);
        chaseCam.addShake(0.45);
        if (audio.playFlyby) audio.playFlyby(1);
        haptics.play('pop');
        particles.burst(rp.x, rp.y, rp.z, 30, { color: 0x7fe9ff, speed: 22, up: 0, gravity: 0 });
        break;
      case 'streamPulse':
        // each half second in the stream: a speed kick you feel
        chaseCam.addShake(0.18);
        audio.playShard();
        particles.burst(rp.x, rp.y, rp.z, 10, { color: 0x7fe9ff, speed: 16, up: 0, gravity: 0 });
        hud.showToast(ev.n === 1 ? 'IN THE STREAM: SPEED UP' : `STREAM x${ev.n}`, '#7fe9ff', ev.n === 1);
        break;
      case 'raceStart':
        hud.showToast(`RACE! ${ev.name || 'RIVAL'} DROPS IN`, '#ffd000', true);
        break;
      case 'draft':
        hud.showToast('DRAFTING', '#ffd000');
        break;
      case 'overtake':
        if (ev.flight) {
          audio.playTrick(game.comboMult);
          hud.showToast('OVERTAKE!', '#ffd000', true);
        }
        break;
      case 'raceFirst':
        hud.showToast('FIRST THROUGH!', '#ffd000', true);
        break;
      case 'vehicleSwap': {
        const v = VEHICLES[ev.to];
        if (HANDLING === 2 && AIR_VERSION !== 2 && game.mode === 'air' && ev.to !== 'wing') controls.reanchorStick();
        showCoach(ev.to);
        if (BALANCE === 2 && game.apexActiveT > 0) hud.showToast(APEX_PERK_TOAST[ev.to], '#ffb800', false);
        audio.playSwap(false);
        particles.burst(rp.x, rp.y + 0.8, rp.z, 14, { color: v.color, speed: 9, up: 4, gravity: 4 });
        break;
      }
      case 'perfectSwap': {
        const v = VEHICLES[ev.to];
        if (HANDLING === 2 && AIR_VERSION !== 2 && game.mode === 'air' && ev.to !== 'wing') controls.reanchorStick();
        showCoach(ev.to);
        if (BALANCE === 2 && game.apexActiveT > 0) hud.showToast(APEX_PERK_TOAST[ev.to], '#ffb800', false);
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
        if (selectedMode === 'live') {
          mp.sendApexWave(game.s, game.u);
        }
        hud.showToast(BALANCE === 2 ? APEX_PERK_TOAST[ev.vehicle] || 'APEX OVERDRIVE! 2× SCORE' : 'APEX OVERDRIVE! 2× SCORE', '#ffb800', true);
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
        // Handled cleanly by zoneChange so exclusive sport & freeride banners never duplicate
        break;
      case 'zoneChange':
        audio.playSwap(true);
        hud.showBiomeBanner(ev.name, ev.exclusive, ev.subtitle);
        break;
      case 'comboBank':
        if (ev.total >= 2000) {
          audio.playBank();
          hud.showToast(`BANKED +${ev.total.toLocaleString()}!`, '#ffe14d');
        }
        break;
      case 'manualStart':
        if (audio.playManualStart) audio.playManualStart();
        rider.triggerSquash(-1.8);
        break;
      case 'butterPop':
        audio.playPop(true);
        rider.triggerSquash(4.2);
        hud.showToast('BUTTER POP! +250', '#00e5ff');
        break;
      case 'carveSlingshot':
        haptics.play('slingshot');
        audio.playApexIgnite();
        chaseCam.addShake(0.35);
        particles.burst(rp.x, rp.y + 0.4, rp.z, 20, { color: 0xffe12b, speed: 12, up: 6 });
        hud.showToast('CARVE SLINGSHOT! +600', '#ffe12b', true);
        break;
      case 'riftFreefall':
        hud.showToast('JUMP TO DEPLOY THE WINGSUIT', '#00e5ff', true);
        break;
      case 'wingDeploy':
        audio.playSwap(true);
        chaseCam.addShake(ev.apex ? 0.3 : 0.15);
        particles.burst(rp.x, rp.y + 0.5, rp.z, ev.apex ? 30 : 14, { color: 0x00f0ff, speed: 14, up: 5, gravity: 1 });
        if (ev.apex) hud.showToast('APEX DEPLOY! +500', '#10e88a', true);
        break;
      case 'wingFlare':
        haptics.play('wingFlare');
        audio.playApexIgnite();
        chaseCam.addShake(0.45);
        particles.burst(rp.x, rp.y + 0.5, rp.z, 34, { color: 0x10ff96, speed: 18, up: 9, gravity: 2 });
        particles.burst(rp.x, rp.y + 0.4, rp.z + 0.6, 18, { color: 0x00f0ff, speed: 15, up: 6, gravity: 1 });
        hud.showToast('SKY FLARE SLINGSHOT! +750', '#10e88a', true);
        break;
      case 'bikePump':
        if (audio.playBikePump) audio.playBikePump();
        chaseCam.addShake(0.24);
        rider.triggerSquash(-2.4);
        particles.burst(rp.x, rp.y + 0.35, rp.z, 18, { color: 0xff6d24, speed: 12, up: 5, gravity: 14 });
        if (!ev.perfect) {
          haptics.play('pump');
          hud.showToast('PUMP BOOST! +300', '#ff6d24');
        }
        break;
      case 'railSpinOut':
        audio.playTrick(game.comboMult);
        hud.showToast('RAIL SPIN-OUT! +350', '#00e5ff');
        break;
      case 'rivalOvertake':
        if (!ev.massDrop || game.time - lastOvertakeSfxT >= 0.28) {
          lastOvertakeSfxT = game.time;
          if (audio.playOvertake) audio.playOvertake();
          particles.burst(rp.x, rp.y + 0.8, rp.z, ev.massDrop ? 6 : 12, { color: 0x00e5ff, speed: 10, up: 4, gravity: 5 });
        }
        if (!ev.massDrop) {
          hud.showToast(`OVERTAKE ${ev.name || ''}! +1,000`.trim(), '#00e5ff');
        }
        break;
      case 'finalStretch':
        audio.playApexIgnite();
        hud.showBiomeBanner('FINAL STRETCH', 'ski', `${(ev.remaining / 1000).toFixed(1)} KM TO THE LINE`);
        break;
      case 'raceFinish':
        if (audio.playRecordBreak) audio.playRecordBreak();
        chaseCam.addShake(0.5);
        particles.burst(rp.x, rp.y + 1.2, rp.z, 40, { color: 0xffd000, speed: 16, up: 10, gravity: 4 });
        hud.showToast(
          ev.place === 1 ? 'WINNER!' : `FINISHED ${ev.place}${['ST', 'ND', 'RD'][ev.place - 1] || 'TH'}`,
          '#ffd000',
          true
        );
        break;
      case 'raceMilestone':
        audio.playApexIgnite();
        chaseCam.addShake(0.32);
        particles.burst(rp.x, rp.y + 1.0, rp.z, 26, { color: 0xffd000, speed: 14, up: 8, gravity: 4 });
        hud.showToast(ev.label || 'PACK LEADER!', '#ffd000', true);
        break;
      case 'rivalTakedown':
        if (audio.playTakedown) audio.playTakedown();
        chaseCam.addShake(0.75);
        hitstopT = 0.045;
        particles.burst(rp.x, rp.y + 0.9, rp.z, 30, { color: 0xff3b5c, speed: 16, up: 9, gravity: 14 });
        if (ev.isHuman && ev.rival && selectedMode === 'live') {
          mp.sendShove(ev.rival.id, ev.dir);
          hud.showToast(`💥 SHOVED ${ev.name}! +20% NITRO`, '#ff3b5c', true);
        } else {
          hud.showToast(`TAKEDOWN! +2,200 · +2×`, '#ff3b5c', true);
        }
        break;
      case 'slipstreamBurst':
        audio.playApexIgnite();
        chaseCam.boostKick = Math.max(chaseCam.boostKick || 0, 0.85);
        particles.burst(rp.x, rp.y + 0.6, rp.z, 24, { color: 0x00f0ff, speed: 15, up: 5, gravity: 3 });
        hud.showToast('SLIPSTREAM SLINGSHOT! +650', '#00e5ff', true);
        break;
      case 'networkShoved':
        audio.playSmash();
        chaseCam.addShake(0.65);
        rider.triggerSquash(-3.2);
        particles.burst(rp.x, rp.y + 0.9, rp.z, 22, { color: ev.kind === 'apexWave' ? 0xffb800 : 0xff3b5c, speed: 14, up: 7, gravity: 12 });
        hud.showToast(
          ev.kind === 'apexWave' ? `★ APEX WAVE BY ${ev.fromName}!` : `💥 SHOVED BY ${ev.fromName}!`,
          ev.kind === 'apexWave' ? '#ffb800' : '#ff3b5c',
          true
        );
        break;
      case 'slalomGate':
        if (audio.playSlalomGate) audio.playSlalomGate(ev.streak || 1);
        particles.burst(rp.x, rp.y + 0.8, rp.z, 14, { color: 0x10ff96, speed: 11, up: 5, gravity: 6 });
        hud.showToast(`SLALOM GATE${ev.streak > 1 ? ` ×${ev.streak}` : ''}! +500`, '#00e5ff');
        break;
      case 'turboPad':
        audio.playApexIgnite();
        chaseCam.addShake(0.32);
        chaseCam.boostKick = Math.max(chaseCam.boostKick || 0, 0.85);
        particles.burst(rp.x, rp.y + 0.35, rp.z, 24, { color: 0xffb800, speed: 15, up: 6, gravity: 8 });
        hud.showToast('TURBO PAD! +550', '#ffb800', true);
        break;
      case 'butterPad':
        if (ev.manual) {
          audio.playTrick(game.comboMult);
          particles.burst(rp.x, rp.y + 0.3, rp.z, 22, { color: 0x00f0ff, speed: 13, up: 6, gravity: 6 });
          hud.showToast('BUTTER PAD ×2!', '#00f0ff', true);
        } else {
          audio.playShard();
        }
        break;
      case 'thermalLift':
        audio.playApexIgnite();
        chaseCam.addShake(0.3);
        particles.burst(rp.x, rp.y + 0.6, rp.z, 26, { color: 0x10ff96, speed: 14, up: 14, gravity: 1 });
        hud.showToast('THERMAL LIFT! +650', '#10e88a', true);
        break;
      case 'needleThread':
        audio.playApexIgnite();
        chaseCam.addShake(0.42);
        chaseCam.flareKick = Math.max(chaseCam.flareKick || 0, 0.9);
        particles.burst(rp.x, rp.y + 0.6, rp.z, 32, { color: 0x00f0ff, speed: 17, up: 8, gravity: 2 });
        hud.showToast('THREAD THE NEEDLE! +1,100', '#00f0ff', true);
        break;
      case 'skyTargetPop':
        audio.playSmash();
        chaseCam.addShake(0.35);
        particles.burst(rp.x, rp.y + 0.6, rp.z, 30, { color: 0xff3b8d, speed: 16, up: 9, gravity: 3 });
        hud.showToast('SKY TARGET POP! +750', '#ff3b8d', true);
        break;
      case 'miniKickerLaunch':
        audio.playPop(false);
        rider.triggerSquash(3.5);
        break;
      case 'liveCallComplete':
        if (audio.playLiveCallComplete) audio.playLiveCallComplete();
        chaseCam.addShake(0.4);
        if (hud.flashLiveCallComplete) hud.flashLiveCallComplete(ev.title, ev.rewardPts || 3500);
        particles.burst(rp.x, rp.y + 1.0, rp.z, 28, { color: 0x10ff96, speed: 15, up: 8, gravity: 5 });
        hud.showToast(`CALL COMPLETE! +${(ev.rewardPts || 3500).toLocaleString()}`, '#10e88a', true);
        break;
      case 'wipeout':
        haptics.play('wipeout');
        audio.playWipeout();
        chaseCam.addShake(1.1);
        hitstopT = 0.06;
        particles.burst(rp.x, rp.y + 0.8, rp.z, 30, { color: 0xff4522, speed: 14, up: 9, gravity: 20 });
        hud.showToast(ev.timePenalty ? `${ev.reason} NO SHIELDS: TIME LOST` : ev.reason, '#ff3b5c', true);
        break;
      case 'gameOver': {
        uiState = 'results';
        const progResult = progression.recordRun(ev);
        const isNewBest = progResult.isNewBestScore || ev.score > bestScore;
        if (ev.score > bestScore) {
          bestScore = ev.score;
          saveBest(bestScore);
        }
        hud.setBestScore(bestScore);
        hud.setProgression(progression);
        if (progResult.rankedUp || (progResult.completedMissions && progResult.completedMissions.length > 0)) {
          if (audio.playMissionComplete) audio.playMissionComplete();
        }
        hud.setState('results', ev, isNewBest, progResult);
        break;
      }
    }
  }
}

// ---------- Deterministic shot staging for the visual harness (tools/visual/) ----------
// shotCtl.hold freezes the main loop; a staged shot renders its own frames.
const shotCtl = { hold: false };
const shotCtx = {
  game,
  gfx,
  rider,
  chaseCam,
  camera,
  enterShotMode() {
    shotCtl.hold = true;
    uiState = 'play';
    lobbyStage.setActive(false);
    lobbyUI.setVisible(false);
    rider.setLobbyMode(false);
    rider.root.scale.setScalar(1.24);
    document.body.classList.add('apx-shot-mode');
  },
  resetRun(g) {
    gfx.resetForRun(g, 0);
  },
};

// A red flash round the edges of the screen when you hit or scrape something in a flight
const _hitFlash = typeof document !== 'undefined' ? document.createElement('div') : null;
if (_hitFlash) {
  Object.assign(_hitFlash.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '25', opacity: '0', transition: 'opacity 0.35s ease-out', boxShadow: 'inset 0 0 90px 30px rgba(255,40,40,0.85)' });
  document.body.appendChild(_hitFlash);
}
function flashHit(k) {
  if (!_hitFlash) return;
  _hitFlash.style.transition = 'none';
  _hitFlash.style.opacity = String(Math.min(1, k));
  void _hitFlash.offsetWidth;
  _hitFlash.style.transition = 'opacity 0.45s ease-out';
  _hitFlash.style.opacity = '0';
}

// SPEED BLUR in a flight (blur-fix PLAN.md section 5): a depth-based smear out of the point the
// camera is travelling toward. Exposure is how far the camera moves during the "shutter": near
// floor smears, anything past 60 m never does. The rider's body stays sharp.
const _sbPrev = new THREE.Vector3();
const _sbV = new THREE.Vector3();
const _sbP = new THREE.Vector3();
let _sbHave = false;
// (on; ?blur=0 turns it off)
const SPEED_BLUR_ON = typeof location !== 'undefined' && new URLSearchParams(location.search).get('blur') !== '0';
function updateSpeedBlur(dt) {
  if (!gfx.setSpeedBlur) return;
  if (!SPEED_BLUR_ON) { gfx.setSpeedBlur(null); return; }
  const fc = chaseCam.flightCam;
  const fl = game.fl;
  // (the camera's own motion, smoothed: its direction of travel is the heading point)
  const cp = camera.position;
  if (dt > 1e-4 && _sbHave && cp.distanceToSquared(_sbPrev) > 1e-8) {
    _sbP.copy(cp).sub(_sbPrev).multiplyScalar(1 / dt);
    if (_sbP.lengthSq() < 300 * 300) _sbV.lerp(_sbP, Math.min(1, dt * 8));
  }
  _sbPrev.copy(cp);
  _sbHave = true;
  if (!fc || !fc.active || !fl || fl.phase !== 'wing' || typeof fl.rush !== 'number' || _sbV.lengthSq() < 1) {
    gfx.setSpeedBlur(null);
    return;
  }
  // (project through the flight camera's pose for this frame, not the ground camera's last lookAt)
  camera.updateMatrixWorld();
  const w = fc.lastW ?? 1;
  const rush = Math.max(0, Math.min(1, fl.rush));
  const burst = fc.burst || 0;
  const expo = (3.0 + 2.5 * rush + 3.0 * burst) * w;
  const maxLen = 0.07 + 0.04 * rush + 0.05 * burst;
  _sbP.copy(_sbV).normalize().multiplyScalar(1000).add(cp).project(camera);
  const fx = Math.max(0.05, Math.min(0.95, (_sbP.x + 1) / 2)), fy = Math.max(0.05, Math.min(0.95, (_sbP.y + 1) / 2));
  // the rider's body centre (the root is at the feet) and 1.5 m round it
  _sbP.copy(rider.root.position);
  _sbP.y += 1.1;
  const rd = Math.max(0.5, cp.distanceTo(_sbP));
  const rr = (1.5 * (0.5 / Math.tan((camera.fov * Math.PI) / 360))) / rd;
  _sbP.project(camera);
  const rx = (_sbP.x + 1) / 2, ry = (_sbP.y + 1) / 2;
  gfx.setSpeedBlur({ expo, maxLen, fx, fy, rx, ry, rr, aspect: camera.aspect || 1, near: camera.near, far: camera.far });
  if (window.__sbLog) window.__sbLog.push({ expo, maxLen, fx, fy, rx, ry, rr });
}

// Expose read-only inspection / testing helper for automated visual & gameplay checks
window.__apexDrop = {
  game,
  flightCorridor, // debug: the flight canyon (tools/flight/ride.mjs --pilot canyon)
  flightDrift, flightLine, flightSec, // (and its floor: ride.mjs --deep)
  particles, // (ride.mjs --fxdiag: which effect is which)
  controls,
  chaseCam,
  camera,
  progression,
  rider,
  rivalsView,
  lobbyStage,
  lobbyUI,
  getState: () => uiState,
  openLobby,
  closeLobby,
  setOutfit: (outfit) => applyPlayerOutfit(outfit, false, true),
  setLobbyTab: (tab) => lobbyUI.setTab(tab),
  setVehicle: (vehId) => {
    selectedVehicle = vehId;
    game.vehicle = vehId;
    hud.setSelectedStartVehicle(vehId);
    lobbyUI.setState(playerOutfit, vehId);
    if (lobbyStage.active) lobbyStage.triggerSwapBounce();
  },
  startRun,
  setFixedDt: (d) => { debugFixedDt = d || null; },
  swapVehicle: (v) => game.swapVehicle(v),
  snapCamera: () => {
    world.update(game, 0.016);
    rider.update(game, 0.016);
    rivalsView.update(game, 0.016);
    chaseCam.snap(game, rider.root.position);
  },
  gfx,
  shot: (id, overrides) => import('./render/shots.js').then((m) => m.runShot(id, shotCtx, overrides)),
  stepShot: (dt) => import('./render/shots.js').then((m) => m.stepShot(shotCtx, dt)),
  releaseShot: () => {
    shotCtl.hold = false;
    document.body.classList.remove('apx-shot-mode');
  },
  jumpToBiome: (biomeIdx) => {
    tracks.clear();
    game.s = game.terrain.layout.biomeStart(0, biomeIdx) + 18;
    game.u = 0;
    game.h = 0;
    game.mode = 'ground';
    game.course.update(game.s);
    world.update(game, 0.016);
    rider.update(game, 0.016);
    rivalsView.update(game, 0.016);
    chaseCam.snap(game, rider.root.position);
  },
};

// ---------- Flight test builds only (VITE_FLIGHT_DEFAULT=1): jump to a lap's flight ----------
// Laps 2 and 3 have their own flights (plans/flight-paths/VARIETY.md); this puts the rider 420 m
// before the chosen lap's lip, so a tester does not have to ride two laps to see the third.
// Wingsuit steering (prototype): ?steer=bank or ?steer=classic, else remembered, else the
// default, banked (VITE_WING_FEEL=0 builds classic)
{
  let f = import.meta.env?.VITE_WING_FEEL === '0' ? 0 : 1; // (banked is the default: the person, flight feel plan)
  try {
    const saved = localStorage.getItem('apexWingFeel');
    if (saved === '0' || saved === '1') f = Number(saved);
    const q = new URLSearchParams(window.location.search).get('steer');
    if (q) f = q === 'bank' ? 1 : 0;
  } catch { /* defaults */ }
  game.wingFeel = f;
  // the shard line's speed stack (flight feel plan step 5): on, unless ?line=0
  game.lineStack = new URLSearchParams(window.location.search).get('line') === '0' ? 0 : 1;
}
if (import.meta.env?.VITE_FLIGHT_DEFAULT === '1' && FLIGHT_FLAG) {
  const bar = document.createElement('div');
  bar.className = 'apx-flight-jump';
  Object.assign(bar.style, {
    position: 'fixed', left: '50%', top: 'max(54px, calc(env(safe-area-inset-top) + 48px))', transform: 'translateX(-50%)',
    display: 'none', gap: '6px', zIndex: '30', font: "700 12px 'Chakra Petch', system-ui, sans-serif", letterSpacing: '0.06em',
  });
  const go = (lap) => {
    if (uiState !== 'play') return;
    const rift = game.terrain.flightAt(game.terrain.layout.biomeStart(lap, 2) + 10);
    if (!rift) return;
    tracks.clear();
    game.fl = null;
    game.s = rift.s0 - 420;
    game.u = 0; game.h = 0; game.vy = 0; game.speed = 46; game.mode = 'ground'; game.vehicle = 'board';
    game.rivals.forEach((r, i) => { r.s = game.s + 15 + (i % 8) * 9; r.u = ((i % 5) - 2) * 7; r.h = 0; r.fl = null; });
    game.course.update(game.s);
    world.update(game, 0.016);
    rider.update(game, 0.016);
    rivalsView.update(game, 0.016);
    chaseCam.snap(game, rider.root.position);
  };
  for (const lap of [0, 1, 2]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = `FLY LAP ${lap + 1}`;
    Object.assign(b.style, { padding: '6px 10px', borderRadius: '999px', border: '1px solid rgba(255,255,255,0.35)', background: 'rgba(10,20,40,0.6)', color: '#fff', font: 'inherit', cursor: 'pointer' });
    b.addEventListener('click', (e) => { e.stopPropagation(); go(lap); b.blur(); });
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    bar.appendChild(b);
  }
  // the wingsuit's steering: the classic slide or banked (prototype), remembered on this device
  const feelBtn = document.createElement('button');
  feelBtn.type = 'button';
  Object.assign(feelBtn.style, { padding: '6px 10px', borderRadius: '999px', border: '1px solid rgba(255,255,255,0.35)', background: 'rgba(10,20,40,0.6)', color: '#fff', font: 'inherit', cursor: 'pointer' });
  const feelLabel = () => { feelBtn.textContent = game.wingFeel === 1 ? 'STEER: BANKED' : 'STEER: CLASSIC'; feelBtn.style.borderColor = game.wingFeel === 1 ? '#10e88a' : 'rgba(255,255,255,0.35)'; };
  feelLabel();
  feelBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    game.wingFeel = game.wingFeel === 1 ? 0 : 1;
    try { localStorage.setItem('apexWingFeel', String(game.wingFeel)); } catch { /* private mode */ }
    feelLabel();
    feelBtn.blur();
  });
  feelBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
  feelBtn.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
  bar.appendChild(feelBtn);
  bar.style.flexWrap = 'wrap';
  bar.style.justifyContent = 'center';
  bar.style.width = 'max-content';
  bar.style.maxWidth = 'calc(100vw - 24px)';
  document.body.appendChild(bar);
  // shown while playing, hidden in the air
  setInterval(() => { bar.style.display = uiState === 'play' && !(game.fl && game.fl.phase) ? 'flex' : 'none'; }, 250);
}

// ---------- Air tricks v2: re-anchor at takeoff, rotation count readout, grade callout ----------
const trickReadout = document.createElement('div');
trickReadout.className = 'apx-trick-count';
trickReadout.setAttribute('aria-live', 'polite');
Object.assign(trickReadout.style, {
  position: 'fixed',
  left: '0',
  top: '0',
  transform: 'translate(-50%, 0)',
  pointerEvents: 'none',
  font: "700 22px 'Archivo Black', 'Chakra Petch', system-ui, sans-serif",
  letterSpacing: '0.04em',
  color: '#ffffff',
  textShadow: '0 2px 0 #0b1530, 0 0 14px rgba(0,229,255,0.55)',
  opacity: '0',
  transition: 'opacity 120ms ease-out',
  zIndex: '40',
  whiteSpace: 'nowrap',
});
document.body.appendChild(trickReadout);
let trickReadoutT = 0;
let airCoachShown = false;
const _readoutV = new THREE.Vector3();

function setTrickReadout(text, color = '#ffffff', hold = 0) {
  trickReadout.textContent = text;
  trickReadout.style.color = color;
  trickReadout.style.opacity = text ? '1' : '0';
  trickReadoutT = hold;
}

function trickCountLabel() {
  const at = game.airTrick;
  if (!at || !at.axis) return '';
  const done = Math.floor((at.angle + 0.001) / at.unit);
  const target = Math.max(done, at.unitsTarget);
  if (at.axis === 'flip') {
    const n = Math.max(1, target);
    if (n >= 2) return n === 2 ? 'DOUBLE FLIP' : n === 3 ? 'TRIPLE FLIP' : n === 4 ? 'QUAD FLIP' : `${n}x FLIP`;
    return at.dir > 0 ? 'BACKFLIP' : 'FRONTFLIP';
  }
  const deg = Math.max(1, target) * at.unit;
  const off = at.offAxis ? `${at.offAxis.toUpperCase()} ` : '';
  return `${off}${deg}`;
}

function handleAirTrickEvent(ev) {
  switch (ev.type) {
    case 'airStart':
      controls.reanchorStick();
      setTrickReadout('');
      if (!airCoachShown && ev.vy > 14) {
        airCoachShown = true;
        hud.showToast('SWIPE & HOLD TO SPIN OR FLIP · LET GO TO LAND', '#00e5ff');
      }
      break;
    case 'vehicleSwap':
    case 'perfectSwap':
      if (game.mode === 'air') controls.reanchorStick(false);
      break;
    case 'trickCommit':
    case 'trickUpgrade':
      setTrickReadout(trickCountLabel());
      break;
    case 'trickUnit':
      audio.playTrickUnit?.(ev.units);
      setTrickReadout(trickCountLabel());
      break;
    case 'trickMax':
      setTrickReadout(`${trickCountLabel()} MAX`, '#ffd000');
      break;
    case 'trickSpotted':
      audio.playTrickSpotted?.();
      trickReadout.style.color = '#10e88a';
      break;
    case 'chasmDeploy':
      hud.showToast('WINGSUIT DEPLOYED!', '#00e5ff');
      break;
    case 'landGrade':
      if (ev.grade === 'perfect') {
        audio.playLandPerfect?.(ev.chain || 1);
        chaseCam.addShake(0.2);
        setTrickReadout(ev.chain > 1 ? `PERFECT x${ev.chain}` : 'PERFECT!', '#ffd000', 0.9);
      } else if (ev.grade === 'sketchy') {
        setTrickReadout('SKETCHY', '#ff7b47', 0.7);
      } else if (ev.grade === 'bail') {
        setTrickReadout('BAIL', '#ff3355', 0.8);
      } else {
        setTrickReadout(game.airTrick && game.airTrick.axis ? 'CLEAN' : '', '#f4faff', 0.6);
      }
      break;
    default:
      break;
  }
}

function updateTrickReadout(dt) {
  if (AIR_VERSION !== 2) return;
  if (trickReadoutT > 0) {
    trickReadoutT -= dt;
    if (trickReadoutT <= 0) setTrickReadout('');
  } else if (game.mode !== 'air' && trickReadout.textContent) {
    setTrickReadout('');
  }
  // Live count while the trick turns (the count climbs as you hold, and locks when you let go)
  if (trickReadoutT <= 0 && game.mode === 'air' && game.airTrick?.axis) {
    const at = game.airTrick;
    const label = trickCountLabel();
    const capped = at.phase === 'rotating' && at.unitsTarget >= at.capNow;
    const text = capped ? `${label} MAX` : label;
    if (trickReadout.textContent !== text) setTrickReadout(text, capped ? '#ffd000' : at.phase === 'spotted' ? '#10e88a' : '#ffffff');
  }
  if (!trickReadout.textContent) return;
  // Sit just under the rider's board: clear of the top HUD and above the thumb
  _readoutV.copy(rider.root.position);
  _readoutV.project(camera);
  const x = (_readoutV.x * 0.5 + 0.5) * window.innerWidth;
  const y = (-_readoutV.y * 0.5 + 0.5) * window.innerHeight;
  trickReadout.style.left = `${Math.round(Math.max(70, Math.min(window.innerWidth - 70, x)))}px`;
  trickReadout.style.top = `${Math.round(Math.max(140, Math.min(window.innerHeight * 0.62, y + 36)))}px`;
}


// v2: a crisp tick (sound + Android haptic) each time a board/ski rolls from one edge to the other
function tickEdgeFeedback() {
  if (game.mode !== 'ground' || (game.vehicle !== 'board' && game.vehicle !== 'ski')) {
    lastEdgeSide = 0;
    return;
  }
  const e = game.edge || 0;
  const side = e > 0.5 ? 1 : e < -0.5 ? -1 : 0;
  if (side !== 0 && side !== lastEdgeSide) {
    if (lastEdgeSide !== 0) {
      haptics.play(game.vehicle === 'ski' ? 'edgeSki' : 'edgeBoard');
      if (audio.playEdgeClick) audio.playEdgeClick(game.vehicle, game.speed);
    }
    lastEdgeSide = side;
  }
}

// ---------- Main Fixed-Step Animation Loop ----------
let acc = 0;
let lastTs = performance.now();
let lastFlightHeat = 0, lastFlightWall = false; // flight skim toasts
let debugFixedDt = null; // __apexDrop.setFixedDt(1 / 60): one fixed step per frame (slow-motion captures in tests)

function frame(now) {
  requestAnimationFrame(frame);
  if (shotCtl.hold) {
    lastTs = now;
    return;
  }
  if (uiState !== 'play' && trickReadout.textContent) setTrickReadout('');
  if (inputDebug) inputDebug.setUiState(uiState, game, controls);
  const rawDt = debugFixedDt ?? Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;

  if (uiState === 'play') {
    if (hitstopT > 0) {
      hitstopT -= rawDt;
    } else {
      acc += rawDt;
      while (acc >= TICK) {
        const input = controls.sample();
        if (input.emote) rider.emote(game);
        lastInput = input;
        game.step(TICK, input);
        handleEvents(game.consumeEvents());
        if (HANDLING === 2) tickEdgeFeedback();
        acc -= TICK;
        if (uiState !== 'play') {
          acc = 0;
          break;
        }
      }
    }

    // Celebrate smashing through your own Personal Best distance arch!
    if (progression.bestDist >= 100 && !pbRecordBroken && game.s >= progression.bestDist) {
      pbRecordBroken = true;
      if (audio.playRecordBreak) audio.playRecordBreak();
      chaseCam.addShake(0.5);
      const rp = rider.root.position;
      particles.burst(rp.x, rp.y + 1.4, rp.z, 38, { color: 0xffd000, speed: 18, up: 11, gravity: 6 });
      hud.showToast('★ NEW DISTANCE RECORD!', '#ffd000', true);
    }

    if (selectedMode === 'live') {
      mp.syncIntoGame(game, rawDt);
    }
    world.update(game, rawDt);
    // rivals ahead bursting a balloon or two off a bunch: a quieter pop and their colours (cosmetic, FEEL 5.2)
    const fpEv = world.flightScenery?.pickups?.events;
    if (fpEv && fpEv.length) {
      for (const e of fpEv) {
        if (e.type !== 'rivalPop') continue;
        audio.playBalloonPop(1, true);
        for (const c of e.cols) particles.burst(e.x, e.y + 1, e.z, 6, { color: c, speed: 9, up: 3, gravity: 9, size: 0.9 });
        if (e.rival != null && typeof e.rival !== 'object') particles.burst(e.x, e.y + 1, e.z, 6, { color: new THREE.Color(e.rival).getHex(), speed: 6, up: 2, gravity: 4, size: 0.6 });
      }
      fpEv.length = 0;
    }
    rider.update(game, rawDt);
    rivalsView.update(game, rawDt);
    tracks.update(game, rider.root.position, rawDt);
    particles.emitContinuous(game, rider.root.position, rawDt);
    particles.update(rawDt, camera, game);
    chaseCam.update(game, rider.root.position, rawDt, 'play');
    updateSpeedBlur(rawDt);
    gfx.updateLighting(camera.position, game.getBiomeInfo(), rider.root.position, game.h);
    gfx.setApexIntensity(game.apexActiveT > 0 ? 1 : 0);
    hud.update(game, rawDt);
    updateTrickReadout(rawDt);
    if (inputDebug) inputDebug.update(game, controls, lastInput, rawDt);
    hud.updateLiveBoard(mp, game, selectedMode === 'live');
    audio.update(game, rawDt, true);
  } else if (uiState === 'lobby') {
    // 3D Interactive Alpine Festival Character Customization Stage
    game.time += rawDt;
    game.s = 0;
    game.u = 0;
    game.h = 0;
    game.mode = 'ground';
    game.vehicle = selectedVehicle;
    game.steerSmooth = 0;
    game.carveIntensity = 0;
    world.update(game, rawDt);
    rider.update(game, rawDt);
    lobbyStage.update(rawDt, rider, camera, selectedVehicle);
    gfx.updateLighting(camera.position, game.getBiomeInfo(), rider.root.position, game.h);
    gfx.setApexIntensity(0);
    if (gfx.setSpeedBlur) gfx.setSpeedBlur(null);
    audio.update(game, rawDt, false);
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
    gfx.updateLighting(camera.position, game.getBiomeInfo(), rider.root.position, game.h);
    gfx.setApexIntensity(0);
    if (gfx.setSpeedBlur) gfx.setSpeedBlur(null);
    audio.update(game, rawDt, false);
  } else {
    // Pause or Results keeps crisp frozen 3D backdrop
    particles.update(rawDt * 0.25, camera, game);
    audio.update(game, rawDt, false);
  }

  gfx.render();
}

// Initial world sync before first paint
world.update(game, 0.016);
rider.update(game, 0.016);
chaseCam.update(game, rider.root.position, 0.016, 'title');
gfx.updateLighting(camera.position, game.getBiomeInfo(), rider.root.position, game.h);

requestAnimationFrame(frame);
