// APEX DROP — Level Previewer: fly through the course like scrubbing a video timeline.
//
// Renders the real course with the game's own renderers (MountainWorld, SkyDome, RiderRig,
// PostPipeline, ChaseCamera) from the real lap planner, without running the sim. A design rider
// rides the racing line (racingLine.js) at each biome's design speed; the timeline shows the
// pacing analyzer's curve, the planner's phrases and every marker source (markers.js).
//
// URL: ?seed=1337&lap=1&s=650&cam=side   (lap = 1, 2, 3 or race)

import * as THREE from 'three';
import { BIOMES, TRACK, VEHICLES } from '../sim/constants.js';
import { MountainTerrain } from '../sim/terrain.js';
import { FLIGHT_DESIGN, flightFor } from '../sim/flight.js';
import { courseLayout } from '../sim/layout.js';
import { SkyDome } from '../render/sky.js';
import { MountainWorld } from '../render/world.js';
import { RiderRig } from '../render/rider.js';
import { PostPipeline } from '../render/post.js';
import { ChaseCamera } from '../render/camera.js';
import { computeOptimalDpr, getRendererOptions, getShadowConfig, isMobileDevice, snapShadowTargetToTexels } from '../render/perfConfig.js';
import { loadOutfit } from '../meta/customization.js';
import { analyze as analyzePacing, timeline as pacingTimeline } from '../../tools/course/pacing.mjs';
import { MODE_AIR, MODE_GLIDE, buildRacingLine, homeVehicleAt, plansIn, sAtTime, sampleLine } from './racingLine.js';
import { collectMarkers, markerSources } from './markers.js';
import { PreviewCourse, phraseAt } from './previewCourse.js';
import { PreviewOverlays } from './overlays.js';
import { PACE_COLORS, Timeline, paceClass } from './timeline.js';

const RACE_LAPS = 3; // the bots plan's finish line sits at 3 laps (10,080 m)
const RATES = [0.25, 0.5, 1, 2, 4];
const CAMS = ['rider', 'side', 'drone', 'free'];
const ORBIT_PRESETS = {
  side: { az: Math.PI / 2, el: 0.42, dist: 52 },
  drone: { az: 0.0, el: 1.0, dist: 120 },
};

// ---------- boss jumps (plans/boss-jumps, PR #11) ----------
// Bundled when the file is in the repo; until PR #11 merges, read it from that branch.
const BUNDLED_BOSS = import.meta.glob('../../plans/boss-jumps/boss-jumps.json', { eager: true, import: 'default' });
const BOSS_URLS = [
  'https://raw.githubusercontent.com/colin87-sys/apex-drop/main/plans/boss-jumps/boss-jumps.json',
  'https://raw.githubusercontent.com/colin87-sys/apex-drop/claude/project-thread-97ja4y/plans/boss-jumps/boss-jumps.json',
];
async function loadBossJumps() {
  const bundled = Object.values(BUNDLED_BOSS)[0];
  if (bundled) return { doc: bundled, from: 'bundled' };
  for (const url of BOSS_URLS) {
    try {
      const r = await fetch(url, { cache: 'no-cache' });
      if (r.ok) return { doc: await r.json(), from: url.includes('/main/') ? 'main' : 'PR #11 branch' };
    } catch {
      // offline or blocked: try the next source
    }
  }
  return { doc: null, from: null };
}

// ---------- URL state ----------
// ?boss=1 previews the built boss jumps (plans/boss-jumps) on the real course
// (test builds can default it on with VITE_BOSS_DEFAULT=1)
// ?flight=1 previews the flight biome (plans/flight-paths); flight implies boss
const FLIGHT_BUILD = (() => {
  const q = new URLSearchParams(location.search).get('flight');
  return q ? q === '1' : import.meta.env?.VITE_FLIGHT_DEFAULT === '1';
})();
const BOSS_BUILD = (() => {
  const q = new URLSearchParams(location.search).get('boss');
  return FLIGHT_BUILD || (q ? q === '1' : import.meta.env?.VITE_BOSS_DEFAULT === '1');
})();

/**
 * With the built boss jumps on, the markers follow the real course: the design doc's names and
 * landmarks, at the windup, lip, zones and run-out the planner actually built.
 */
function builtBossDoc(t, design) {
  const byN = new Map((design?.jumps || []).map((j) => [j.n, j]));
  const jumps = [];
  for (let lap = 0; lap < RACE_LAPS; lap++) {
    for (const b of t.planner.plan(lap).bossJumps) {
      const d = byN.get(b.n) || {};
      const top = b.zones[b.tierNames[b.tierNames.length - 1]];
      const L = b.zones.LEGEND;
      const zones = {};
      for (const tier of b.tierNames) zones[tier] = { s0: b.zones[tier].s0, s1: b.zones[tier].s1, dropM: Math.round(b.zones[tier].drop * 10) / 10 };
      jumps.push({
        ...d, n: b.n, id: d.id || `boss${b.n}`, name: b.name, finale: b.finale,
        border: d.border || b.biomeId, kind: d.kind || 'kicker', over: d.over || '',
        windupStartS: b.windupS, lipS: b.lipS, runoutEndS: b.exitS,
        apexS: b.lipS + L.x * 0.5, apexHeightM: L.apex, zones,
        // The built jumps draw their real landmark (BossScenery): no design-doc placeholder
        landmark: null,
        landS: top.s1,
      });
    }
  }
  return { ...(design || {}), jumps, built: true };
}
const BOSS_TIERS = ['ROOKIE', 'PRO', 'LEGEND', 'APEX'];
function readParams() {
  const q = new URLSearchParams(location.search);
  const seed = Number(q.get('seed'));
  const lapQ = q.get('lap');
  const lap = lapQ === 'race' ? 'race' : Math.min(RACE_LAPS, Math.max(1, Number(lapQ) || 1));
  const s = Number(q.get('s'));
  const cam = CAMS.includes(q.get('cam')) ? q.get('cam') : 'rider';
  const tier = BOSS_TIERS.includes(q.get('tier')) ? q.get('tier') : 'LEGEND';
  return { seed: Number.isFinite(seed) && seed > 0 ? seed >>> 0 : 1337, lap, s: Number.isFinite(s) && q.has('s') ? s : null, cam, tier };
}

const $ = (sel) => document.querySelector(sel);
const fmtTime = (t) => {
  const sign = t < 0 ? '-' : '';
  t = Math.abs(t);
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${sign}${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
};
const fmtM = (s) => `${Math.round(s).toLocaleString('en-US')} m`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- renderer and scene (same setup as the game) ----------
const isMobile = isMobileDevice();
const shadowCfg = getShadowConfig(isMobile);
const canvas = $('#pv-view');
const renderer = new THREE.WebGLRenderer(getRendererOptions(canvas, true));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const fog = new THREE.FogExp2('#8ec6f5', 0.00072);
scene.fog = fog;
const camera = new THREE.PerspectiveCamera(64, 1, 0.3, 2200);
scene.add(camera);
const hemiLight = new THREE.HemisphereLight('#98c3f5', '#c9def5', 1.1);
scene.add(hemiLight);
const sunLight = new THREE.DirectionalLight('#fff6d8', 2.25);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(shadowCfg.mapSize, shadowCfg.mapSize);
Object.assign(sunLight.shadow.camera, {
  near: shadowCfg.near, far: shadowCfg.far,
  left: -shadowCfg.frustumHalf, right: shadowCfg.frustumHalf, top: shadowCfg.frustumHalf, bottom: -shadowCfg.frustumHalf,
});
sunLight.shadow.bias = shadowCfg.bias;
sunLight.shadow.normalBias = shadowCfg.normalBias;
scene.add(sunLight);
scene.add(sunLight.target);
const sky = new SkyDome(scene);
const post = new PostPipeline(renderer, scene, camera);

const _snap = new THREE.Vector3();
function updateSunShadow(target) {
  const d = sky.uniforms.uSunDir.value;
  snapShadowTargetToTexels(_snap, target, d, shadowCfg.frustumHalf, shadowCfg.mapSize);
  sunLight.target.position.copy(_snap);
  sunLight.position.set(_snap.x + d.x * 110, _snap.y + d.y * 110 + 28, _snap.z + d.z * 110);
  sunLight.target.updateMatrixWorld();
}

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setPixelRatio(computeOptimalDpr(w, h, window.devicePixelRatio || 1, isMobile));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  applyViewOffset();
  post.setSize(w, h);
  if (timeline) timeline.resize();
}

// Centre the picture in the space above the dock (the dock covers the bottom of the canvas):
// render a window of a taller virtual image so the principal point sits mid-way above the dock.
// The rider camera keeps the game's own projection instead (the taller image is a 1.3x zoom on a
// phone: the rider filled the frame), with the dock over the bottom like the game's HUD.
let dockCover = 0;
let gameFraming = readParams().cam === 'rider';
function applyViewOffset() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dock = document.querySelector('.pv-dock');
  const r = dock ? dock.getBoundingClientRect() : null;
  // only when the dock spans the bottom edge (phone layout); the floating desktop dock is shorter
  dockCover = r ? Math.max(0, Math.min(h * 0.45, h - r.top)) : 0;
  if (dockCover > 1 && !gameFraming) camera.setViewOffset(w, h + dockCover, 0, dockCover, w, h);
  else {
    camera.clearViewOffset();
    camera.aspect = w / h;
  }
  camera.updateProjectionMatrix();
}

// ---------- course state ----------
const params = readParams();
const state = {
  seed: params.seed,
  tier: params.tier,
  lap: params.lap,
  s: 0,
  playing: false,
  rate: 1,
  dir: 1,
  cam: params.cam,
  show: { line: true, jumps: true, markers: true, rider: true, pacingLine: false, scenery: true },
  hidden: new Set(),
};

let terrain = null;
let line = null;
let markers = [];
let navMarkers = [];
let bossDoc = null;
let bossFrom = null;
let pacing = null; // Float32Array per metre
let world = null;
let overlays = null;
let course = null;
let rider = null;
const chase = new ChaseCamera(camera);

const view = {
  // the fake "game" the renderers read: the design rider at the playhead
  terrain: null, course: null, s: 0, u: 0, h: 0, vy: 0, mode: 'ground', vehicle: 'board', speed: 49, time: 0,
  steerSmooth: 0, carveIntensity: 0, wingPitch: 0, grabbing: false, grabObj: null, boosting: false, apexActiveT: 0,
  swapFlashT: 0, wingFlareBurstT: 0, uberInAir: false, spinDeg: 0, flipDeg: 0, fakieYaw: 0, crouchCharge: 0,
  railSwitchCount: 0, manualing: false, proximityActive: false,
  getVehicleSpec() { return VEHICLES[this.vehicle] || VEHICLES.board; },
  consumeEvents() { return []; },
  getBiomeInfo() { return this.terrain.getBiomeInfo(this.s); },
};
const worldView = { s: 0, time: 0, course: null };

function raceLen() {
  return terrain.layout.lapStart(RACE_LAPS);
}

function range() {
  if (state.lap === 'race') return [0, raceLen()];
  return [terrain.layout.lapStart(state.lap - 1), terrain.layout.lapStart(state.lap)];
}

function pacingPerMetre(seed) {
  const r = analyzePacing(seed, RACE_LAPS, { boss: BOSS_BUILD, flight: FLIGHT_BUILD });
  const total = Math.ceil(courseLayout(BOSS_BUILD).lapStart(RACE_LAPS));
  const T = pacingTimeline(new MountainTerrain(seed, { boss: BOSS_BUILD, flight: FLIGHT_BUILD }), total);
  const I = new Float32Array(total + 1);
  for (let s = 0; s <= total; s++) I[s] = r.curve[Math.min(r.curve.length - 1, Math.round(T[s] * r.hz))] || 0;
  return { I, stats: r };
}

function markerTarget(m) {
  if (m.kind === 'boss') return m.boss.windupStartS;
  if (m.kind === 'jump') return m.jump.rampS - line.speed[Math.max(0, Math.round(m.s - line.s0))] * 1.6;
  if (m.kind === 'biome') return m.s;
  if (m.kind === 'rift') return m.s - 60;
  return m.s - 40;
}

function rebuildMarkers() {
  const total = raceLen();
  const doc = BOSS_BUILD ? builtBossDoc(terrain, bossDoc) : bossDoc;
  markers = collectMarkers({ terrain, s0: 0, s1: total, plans: plansIn(terrain, 0, total), data: { bossJumps: doc } });
  for (const m of markers) m.target = clamp(markerTarget(m), 0, total);
  navMarkers = markers.filter((m) => !state.hidden.has(m.source));
  overlays.build(line, markers);
  applyOverlayVisibility();
  timeline.setData({ markers });
  fillJumpMenu();
}

async function buildCourse(seed) {
  $('#pv-loading').hidden = false;
  await new Promise((r) => setTimeout(r, 30));
  state.seed = seed;
  terrain = new MountainTerrain(seed, { boss: BOSS_BUILD, flight: FLIGHT_BUILD });
  view.terrain = terrain;
  course = new PreviewCourse(terrain);
  view.course = course;
  worldView.course = course;
  line = buildRacingLine(terrain, 0, raceLen(), { bossTier: state.tier });
  pacing = pacingPerMetre(seed);
  if (!world) world = new MountainWorld(scene, terrain);
  else {
    world.terrain = terrain;
    for (const map of [world.featureMeshes, world.chasmMeshes, world.obstacleMeshes, world.pickupMeshes, world.sceneryBuckets,
      world.slalomMeshes, world.miniKickerMeshes, world.zoneGateMeshes, world.padMeshes, world.skyEventMeshes]) {
      if (!map) continue;
      for (const m of map.values()) world.root.remove(m);
      map.clear();
    }
  }
  if (!overlays) overlays = new PreviewOverlays(scene, terrain);
  overlays.terrain = terrain;
  const phrases = [];
  for (const p of plansIn(terrain, 0, raceLen())) for (const g of p.segments) if (/^[A-Z]/.test(g.kind)) phrases.push(g);
  phrases.sort((a, b) => a.s0 - b.s0);
  timeline.setData({ phrases, intensity: pacing.I });
  rebuildMarkers();
  applyLineColors();
  $('#pv-seed').value = String(seed);
  $('#pv-loading').hidden = true;
}

// ---------- the design rider at the playhead ----------
let _flCache = null;
/** The sim's flight record (the fields the flight camera reads) while s is between lip and touchdown. */
function flightStateAt(s) {
  if (!FLIGHT_BUILD || !terrain.flightAt) return null;
  const r = terrain.flightAt(s);
  if (!r || s < r.s0 || s > r.s1) return null;
  if (!_flCache || _flCache.r !== r) {
    const F = flightFor(r.flight.lap);
    const b0 = r.biomeS0;
    _flCache = {
      r, F, b0, lap: r.flight.lap, lipS: r.s0, touchS: r.s1,
      apexS: r.s0 + FLIGHT_DESIGN.floatPace * FLIGHT_DESIGN.floatRise,
      slipS: b0 + F.sSlip, pullS: b0 + F.sPull, joinS: b0 + F.sJoin, outS: b0 + F.sOut,
      phase: 'float',
    };
  }
  _flCache.phase = view.vehicle === 'wing' ? 'wing' : 'float';
  return _flCache;
}

/** Cut the rider camera to the playhead; mid-flight, settle the flight camera as if flown in. */
function snapRiderCam(pos) {
  chase.snap(view, pos);
  const fc = chase.flightCam;
  if (!view.fl || !fc.active) return;
  fc.t = Math.max(0, (view.s - view.fl.lipS) / FLIGHT_DESIGN.floatPace);
  for (let i = 0; i < 120; i++) chase.update(view, pos, 1 / 60, 'play');
}
const _p = {};
const _p2 = {};
function poseRider(dt) {
  const s = state.s;
  sampleLine(line, s, _p);
  sampleLine(line, Math.min(line.s0 + (line.n - 1) * line.step, s + 6), _p2);
  view.s = s;
  view.u = _p.u;
  const chasm = terrain.getChasmInfo(s);
  view.h = chasm.inChasm ? _p.y - terrain.deckY(s, _p.u) : _p.y - terrain.groundY(s, _p.u);
  const air = _p.mode === MODE_AIR || _p.mode === MODE_GLIDE;
  view.mode = air ? 'air' : 'ground';
  view.vehicle = _p.mode === MODE_GLIDE ? 'wing' : homeVehicleAt(terrain, s);
  if (view.vehicle === 'wing' && !air) view.vehicle = 'board';
  view.speed = _p.speed;
  const du = (_p2.u - _p.u) / 6;
  const steer = clamp(du * 4, -1, 1);
  view.steerSmooth += (steer - view.steerSmooth) * Math.min(1, dt * 6);
  view.carveIntensity = Math.min(1, Math.abs(view.steerSmooth));
  const slope = (_p2.y - _p.y) / 6 - terrain.baseYSlope(s);
  view.wingPitch = _p.mode === MODE_GLIDE ? clamp(slope * 3, -1, 1) : 0;
  view.vy = air ? clamp(((_p2.y - _p.y) / 6) * _p.speed - terrain.baseYSlope(s) * _p.speed, -30, 30) : 0;
  // Flight: the game's flight state, so the rider camera is the game's flight camera (look-down
  // off the lip, the dive, the canyon yaw) and the suit lies along the path, as in a real run
  view.fl = flightStateAt(s);
  view.wingBank = view.fl ? view.steerSmooth : 0;
  // Boss jumps: the windup gauge (camera reveal) and the boss flight (chase camera, show moments)
  view.bossAir = null;
  view.bossGauge = null;
  view.airT = 0;
  for (const f of line.bossFlights || []) {
    const b = f.boss;
    if (s >= b.windupS && s < b.lipS) view.bossGauge = { toLip: b.lipS - s, cruise: f.speed };
    if (s >= f.s0 && s <= f.s1) {
      view.bossAir = { boss: b, tier: f.tier, g: f.g, T: f.T, apex: f.apex };
      view.airT = (s - f.s0) / Math.max(1, f.speed);
      view.mode = 'air';
      view.vehicle = homeVehicleAt(terrain, s) === 'wing' ? 'board' : homeVehicleAt(terrain, s);
    }
  }
}

// ---------- cameras ----------
const orbit = { az: ORBIT_PRESETS.side.az, el: ORBIT_PRESETS.side.el, dist: ORBIT_PRESETS.side.dist };
const free = { pos: new THREE.Vector3(), yaw: 0, pitch: -0.15, vel: new THREE.Vector3() };
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
let camInit = false;
let cutCamera = true;
const keys = new Set();
const stick = { x: 0, y: 0, up: 0 };

function focusPoint(out) {
  if (rider && state.show.rider) {
    out.copy(rider.root.position);
    out.y += 1.1;
    return out;
  }
  sampleLine(line, state.s, _p);
  return out.set(terrain.centerX(state.s) + _p.u, _p.y + 1.1, -state.s);
}

function setCam(mode) {
  if (!CAMS.includes(mode)) return;
  if (mode === 'free' && state.cam !== 'free') {
    free.pos.copy(camera.position);
    const d = new THREE.Vector3();
    camera.getWorldDirection(d);
    free.yaw = Math.atan2(-d.x, -d.z);
    free.pitch = Math.asin(clamp(d.y, -0.99, 0.99));
  }
  if (ORBIT_PRESETS[mode]) Object.assign(orbit, ORBIT_PRESETS[mode]);
  if (gameFraming !== (mode === 'rider')) {
    gameFraming = mode === 'rider';
    applyViewOffset();
  }
  if (mode === 'rider') snapRiderCam(rider ? rider.root.position : focusPoint(new THREE.Vector3()));
  state.cam = mode;
  camInit = false;
  document.body.dataset.cam = mode;
  for (const b of document.querySelectorAll('[data-cam]')) if (b.tagName === 'BUTTON') b.setAttribute('aria-pressed', String(b.dataset.cam === mode));
  $('#pv-stick-wrap').hidden = mode !== 'free';
  $('#pv-hint').textContent = {
    rider: 'Game camera. Drag the timeline to scrub.',
    side: 'Drag to orbit, pinch or scroll to zoom.',
    drone: 'Drag to orbit, pinch or scroll to zoom.',
    free: isMobile ? 'Drag to look, stick to fly, pinch to dolly.' : 'WASD to fly, Q/E down/up, drag to look, Shift for fast.',
  }[mode];
  scheduleUrl();
}

const _f = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _off = new THREE.Vector3();
function updateCamera(dt) {
  const s = state.s;
  if (state.cam === 'rider') {
    const rp = rider ? rider.root.position : focusPoint(_f);
    chase.update(view, rp, dt, 'play');
    return;
  }
  if (state.cam === 'free') {
    const fast = keys.has('shift') ? 3.2 : 1;
    const sp = 28 * fast;
    _fwd.set(-Math.sin(free.yaw) * Math.cos(free.pitch), Math.sin(free.pitch), -Math.cos(free.yaw) * Math.cos(free.pitch));
    _right.set(Math.cos(free.yaw), 0, -Math.sin(free.yaw));
    let f = stick.y;
    let r = stick.x;
    let up = stick.up;
    if (keys.has('w')) f += 1;
    if (keys.has('s')) f -= 1;
    if (keys.has('d')) r += 1;
    if (keys.has('a')) r -= 1;
    if (keys.has('e')) up += 1;
    if (keys.has('q')) up -= 1;
    free.pos.addScaledVector(_fwd, f * sp * dt).addScaledVector(_right, r * sp * dt);
    free.pos.y += up * sp * dt;
    keepAboveGround(free.pos, 1.2);
    camera.position.copy(free.pos);
    _f.copy(free.pos).add(_fwd);
    camera.up.set(0, 1, 0);
    camera.lookAt(_f);
    camera.fov += (64 - camera.fov) * Math.min(1, dt * 5);
    camera.updateProjectionMatrix();
    return;
  }
  // orbit cameras (side, drone) in the run's own frame
  focusPoint(_f);
  const slope = terrain.centerXSlope(s);
  _fwd.set(slope, 0, -1).normalize();
  _right.set(-_fwd.z, 0, _fwd.x);
  const ce = Math.cos(orbit.el);
  _off.copy(_fwd).multiplyScalar(-Math.cos(orbit.az) * ce * orbit.dist)
    .addScaledVector(_right, Math.sin(orbit.az) * ce * orbit.dist);
  _off.y = Math.sin(orbit.el) * orbit.dist;
  const target = _f.clone().add(_off);
  keepAboveGround(target, 2);
  const k = camInit ? 1 - Math.exp(-dt * 7) : 1;
  camPos.lerp(target, k);
  camLook.lerp(_f, camInit ? 1 - Math.exp(-dt * 10) : 1);
  camInit = true;
  camera.position.copy(camPos);
  camera.up.set(0, 1, 0);
  camera.lookAt(camLook);
  camera.fov += (state.cam === 'drone' ? 55 - camera.fov : 50 - camera.fov) * Math.min(1, dt * 5);
  camera.updateProjectionMatrix();
}

function keepAboveGround(p, pad) {
  const s = Math.max(0, -p.z);
  const u = p.x - terrain.centerX(s);
  const g = terrain.groundY(s, u);
  // over the Rift the camera may fly into the canyon; elsewhere stay above the snow
  const flank = Math.abs(u) > TRACK.halfWidth ? 4 : 0;
  if (p.y < g + pad + flank) p.y = g + pad + flank;
}

// ---------- playback ----------
function lineEnd() {
  return line.s0 + (line.n - 1) * line.step;
}

function setS(s, { fromCamera = false } = {}) {
  const [r0, r1] = range();
  const next = clamp(s, r0, Math.min(r1, lineEnd()));
  const ds = next - state.s;
  if (state.cam === 'free' && !fromCamera && Math.abs(ds) > 1e-6) {
    // carry the free camera along the course with the playhead
    sampleLine(line, state.s, _p);
    sampleLine(line, next, _p2);
    free.pos.x += terrain.centerX(next) + _p2.u - (terrain.centerX(state.s) + _p.u);
    free.pos.y += _p2.y - _p.y;
    free.pos.z -= ds;
  }
  // big jumps (markers, taps on the timeline, lap changes) cut the camera instead of easing
  if (Math.abs(ds) > 40) cutCamera = true;
  state.s = next;
  scheduleUrl();
}

function step(dt) {
  if (state.playing) {
    sampleLine(line, state.s, _p);
    const t = _p.t + dt * state.rate * state.dir;
    const [r0, r1] = range();
    const s = sAtTime(line, t);
    if (s >= r1 - 0.01 || s <= r0 + 0.01) {
      setS(s);
      setPlaying(false);
    } else setS(s);
  }
  if (state.cam === 'free') {
    // the playhead is wherever the free camera hovers over the course
    const s = -free.pos.z;
    const [r0, r1] = range();
    if (!state.playing && Math.abs(s - state.s) > 0.5) setS(clamp(s, r0, r1), { fromCamera: true });
  }
}

function setPlaying(on) {
  if (on) {
    const [r0, r1] = range();
    if (state.dir > 0 && state.s >= r1 - 1) setS(r0);
    if (state.dir < 0 && state.s <= r0 + 1) setS(r1);
  }
  state.playing = on;
  $('#pv-play').setAttribute('aria-pressed', String(on));
  $('#pv-play').setAttribute('aria-label', on ? 'Pause' : 'Play');
  document.body.classList.toggle('pv-playing', on);
}

function setRate(r, dir = state.dir) {
  state.rate = r;
  state.dir = dir;
  $('#pv-rate').textContent = `${dir < 0 ? '◀ ' : ''}${r}×`;
}

function jumpToMarker(m) {
  setS(m.target ?? m.s);
  if (state.cam === 'free') camInit = false;
  flashInfo(m);
}

function nextMarker(dir) {
  const s = state.s;
  const list = navMarkers.filter((m) => m.target >= range()[0] - 1 && m.target <= range()[1] + 1);
  const m = dir > 0 ? list.find((x) => x.target > s + 3) : [...list].reverse().find((x) => x.target < s - 3);
  if (m) jumpToMarker(m);
}

// ---------- UI ----------
let timeline = null;
let urlTimer = 0;
function scheduleUrl() {
  if (urlTimer) return;
  urlTimer = setTimeout(() => {
    urlTimer = 0;
    const q = new URLSearchParams(location.search);
    q.set('seed', String(state.seed));
    q.set('lap', String(state.lap));
    q.set('s', String(Math.round(state.s)));
    q.set('cam', state.cam);
    q.set('tier', state.tier);
    history.replaceState(null, '', `${location.pathname}?${q}`);
  }, 400);
}

function fillJumpMenu() {
  const sel = $('#pv-goto');
  const [r0, r1] = range();
  sel.innerHTML = '<option value="">Jump to…</option>';
  const groups = new Map();
  for (const m of markers) {
    if (m.target < r0 - 1 || m.target > r1 + 1 || state.hidden.has(m.source)) continue;
    const src = markerSources().find((x) => x.id === m.source);
    if (!groups.has(m.source)) {
      const og = document.createElement('optgroup');
      og.label = src ? src.label : m.source;
      groups.set(m.source, og);
      sel.appendChild(og);
    }
    const o = document.createElement('option');
    o.value = m.id;
    const lap = terrain.layout.lapOf(m.s) + 1;
    o.textContent = `${state.lap === 'race' ? `L${lap} · ` : ''}${m.label} · ${fmtM(m.s - (state.lap === 'race' ? 0 : r0))}`;
    groups.get(m.source).appendChild(o);
  }
}

let infoFlash = null;
let infoFlashT = 0;
function flashInfo(m) {
  infoFlash = m;
  infoFlashT = 3.5;
}

let lastInfo = '';
function updateInfo(dt) {
  const s = state.s;
  const [r0] = range();
  const b = terrain.getBiomeInfo(s);
  const { phrase, beat } = phraseAt(terrain, s);
  sampleLine(line, s, _p);
  sampleLine(line, r0, _p2);
  const lapNo = terrain.layout.lapOf(s) + 1;
  const v = Math.round(view.speed * 3.6);
  const pace = pacing ? paceClass(pacing.I[Math.round(s)] || 0) : 'calm';
  let jumpLine = '';
  const j = course.jumpAt(s);
  if (j) {
    const vv = Math.round(view.speed);
    jumpLine = `${j.size} JUMP · band ${j.band[0]}–${j.band[1]} m/s (design rider ${vv}) · sweet spot ${fmtM(j.sweet0 - r0)}–${fmtM(j.sweet1 - r0)}`;
  } else if (terrain.getChasmInfo(s).inChasm) {
    jumpLine = `THE RIFT · floor ${Math.round(terrain.riftFloor(s))} m below the rim · glide line 12 m above the floor`;
  }
  if (infoFlashT > 0) {
    infoFlashT -= dt;
    if (infoFlash && infoFlashT > 0) jumpLine = `${infoFlash.label}${infoFlash.detail ? ` · ${infoFlash.detail}` : ''}`;
  }
  const html = `<div class="pv-info-biome" style="--c:${['#7fc8ff', '#e07a3f', '#58d6e8', '#ff8a5c'][b.biomeIndex]}">${b.biome.name}<span>LAP ${lapNo}</span></div>`
    + `<div class="pv-info-row"><span class="pv-pace pv-pace-${pace}">${pace === 'feature' ? 'FEATURE' : pace === 'build' ? 'BUILD' : 'CALM'}</span>`
    + `${phrase ? `<b>${phrase.kind}</b>` : ''}${beat && beat.kind !== phrase?.kind ? ` · ${beat.kind}` : ''}</div>`
    + `<div class="pv-info-row pv-mono">${fmtM(s - r0)} · ${v} km/h · ${VEHICLES[view.vehicle]?.short || view.vehicle}${view.mode === 'air' ? ' · AIR' : ''}</div>`
    + (jumpLine ? `<div class="pv-info-row pv-info-jump">${jumpLine}</div>` : '');
  if (html !== lastInfo) {
    $('#pv-info').innerHTML = html;
    lastInfo = html;
  }
  const t0 = _p2.t;
  const [, r1] = range();
  const tEnd = sampleLine(line, Math.min(r1, lineEnd()), {}).t;
  $('#pv-time').textContent = `${fmtTime(_p.t - t0)} / ${fmtTime(tEnd - t0)}`;
}

function applyOverlayVisibility() {
  if (!overlays) return;
  overlays.setVisible('line', state.show.line);
  overlays.setVisible('jumps', state.show.jumps);
  overlays.setVisible('markers', state.show.markers);
  if (rider) rider.root.visible = state.show.rider;
}

function applyLineColors() {
  // racing line coloured by air / glide (default) or by the pacing analyzer's calm/build/feature
  if (!overlays) return;
  const cols = { calm: new THREE.Color(PACE_COLORS.calm), build: new THREE.Color(PACE_COLORS.build), feature: new THREE.Color(PACE_COLORS.feature) };
  for (const mesh of overlays.groups.line.children) {
    const attr = mesh.geometry.getAttribute('color');
    if (!mesh.userData.modeColors) mesh.userData.modeColors = attr.array.slice();
    if (!state.show.pacingLine) attr.array.set(mesh.userData.modeColors);
    else {
      const n = attr.count / 4;
      const s0 = mesh.userData.s0;
      const s1 = mesh.userData.s1;
      for (let i = 0; i < n; i++) {
        const s = s0 + ((s1 - s0) * i) / Math.max(1, n - 1);
        const c = cols[paceClass(pacing.I[Math.round(s)] || 0)];
        for (let k = 0; k < 4; k++) attr.setXYZ(i * 4 + k, c.r, c.g, c.b);
      }
    }
    attr.needsUpdate = true;
  }
}

function setLap(lap) {
  const [o0] = range();
  const local = state.s - o0;
  state.lap = lap;
  const [r0, r1] = range();
  timeline.setRange(r0, r1);
  setS(lap === 'race' ? state.s : r0 + clamp(local, 0, r1 - r0));
  for (const b of document.querySelectorAll('[data-lap]')) b.setAttribute('aria-pressed', String(String(b.dataset.lap) === String(lap)));
  fillJumpMenu();
  if (state.cam === 'free') {
    camInit = false;
    sampleLine(line, state.s, _p);
    free.pos.set(terrain.centerX(state.s) + _p.u + 18, _p.y + 14, -state.s + 30);
  }
}

function bindUI() {
  timeline = new Timeline($('#pv-timeline'), {
    onScrub: (s) => setS(s),
    onScrubEnd: () => {},
    onMarker: (m) => (m.lane === 'biome' ? setS(m.s + 1) : jumpToMarker(m)),
  });
  $('#pv-play').addEventListener('click', () => setPlaying(!state.playing));
  $('#pv-prev').addEventListener('click', () => nextMarker(-1));
  $('#pv-next').addEventListener('click', () => nextMarker(1));
  $('#pv-rate').addEventListener('click', () => {
    const i = RATES.indexOf(state.rate);
    setRate(RATES[(i + 1) % RATES.length], 1);
  });
  $('#pv-zoom-in').addEventListener('click', () => timeline.zoomBy(2));
  $('#pv-zoom-out').addEventListener('click', () => timeline.zoomBy(0.5));
  const tierSel = $('#pv-tier');
  if (tierSel) {
    tierSel.hidden = !BOSS_BUILD;
    tierSel.value = state.tier;
    tierSel.addEventListener('change', (e) => {
      state.tier = e.target.value;
      line = buildRacingLine(terrain, 0, raceLen(), { bossTier: state.tier });
      rebuildMarkers();
      applyLineColors();
      setS(state.s);
      scheduleUrl();
      e.target.blur();
    });
  }
  $('#pv-goto').addEventListener('change', (e) => {
    const m = markers.find((x) => x.id === e.target.value);
    if (m) jumpToMarker(m);
    e.target.value = '';
    e.target.blur();
  });
  for (const b of document.querySelectorAll('button[data-cam]')) b.addEventListener('click', () => setCam(b.dataset.cam));
  for (const b of document.querySelectorAll('button[data-lap]')) b.addEventListener('click', () => setLap(b.dataset.lap === 'race' ? 'race' : Number(b.dataset.lap)));
  $('#pv-menu').addEventListener('click', () => {
    const sh = $('#pv-sheet');
    sh.hidden = !sh.hidden;
    $('#pv-menu').setAttribute('aria-expanded', String(!sh.hidden));
  });
  $('#pv-sheet-close').addEventListener('click', () => {
    $('#pv-sheet').hidden = true;
    $('#pv-menu').setAttribute('aria-expanded', 'false');
  });
  for (const [id, key] of [['#pv-t-line', 'line'], ['#pv-t-jumps', 'jumps'], ['#pv-t-markers', 'markers'], ['#pv-t-rider', 'rider'], ['#pv-t-scenery', 'scenery']]) {
    const el = $(id);
    el.checked = state.show[key];
    el.addEventListener('change', () => {
      state.show[key] = el.checked;
      applyOverlayVisibility();
    });
  }
  $('#pv-t-pacing').checked = state.show.pacingLine;
  $('#pv-t-pacing').addEventListener('change', (e) => {
    state.show.pacingLine = e.target.checked;
    applyLineColors();
  });
  // marker source toggles (one per registered source)
  const box = $('#pv-sources');
  for (const src of markerSources()) {
    if (src.id === 'biomes') continue;
    const lab = document.createElement('label');
    lab.className = 'pv-check';
    lab.innerHTML = `<input type="checkbox" checked /> <i style="background:${src.color}"></i>${src.label}`;
    const input = lab.querySelector('input');
    input.addEventListener('change', () => {
      if (input.checked) state.hidden.delete(src.id);
      else state.hidden.add(src.id);
      timeline.setHidden(src.id, !input.checked);
      navMarkers = markers.filter((m) => !state.hidden.has(m.source));
      fillJumpMenu();
    });
    box.appendChild(lab);
  }
  $('#pv-seed-go').addEventListener('click', async () => {
    const v = Number($('#pv-seed').value) >>> 0;
    if (v > 0) await reseed(v);
  });
  $('#pv-seed-rand').addEventListener('click', async () => reseed(((Date.now() ^ (Math.random() * 65535)) & 0xffff) || 1337));
  $('#pv-copy').addEventListener('click', async () => {
    scheduleUrl();
    await new Promise((r) => setTimeout(r, 450));
    try {
      await navigator.clipboard.writeText(location.href);
      $('#pv-copy').textContent = 'Link copied';
    } catch {
      $('#pv-copy').textContent = 'Copy failed';
    }
    setTimeout(() => ($('#pv-copy').textContent = 'Copy link to this spot'), 1600);
  });

  // keyboard: space play, J/K/L shuttle, arrows step, [ ] markers, 1-4 cameras, WASD/QE fly
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    const k = e.key.toLowerCase();
    keys.add(k === 'shift' ? 'shift' : k);
    if (e.shiftKey) keys.add('shift');
    if (k === ' ') {
      e.preventDefault();
      setPlaying(!state.playing);
    } else if (k === 'k') setPlaying(false);
    else if (k === 'l') {
      setRate(state.dir > 0 && state.playing ? Math.min(4, state.rate * 2) : 1, 1);
      setPlaying(true);
    } else if (k === 'j') {
      setRate(state.dir < 0 && state.playing ? Math.min(4, state.rate * 2) : 1, -1);
      setPlaying(true);
    } else if (k === 'arrowright' || k === 'arrowleft') {
      e.preventDefault();
      sampleLine(line, state.s, _p);
      const dtSec = (e.shiftKey ? 5 : 1) * (k === 'arrowright' ? 1 : -1);
      setS(sAtTime(line, _p.t + dtSec));
    } else if (k === ']') nextMarker(1);
    else if (k === '[') nextMarker(-1);
    else if (k === 'home') setS(range()[0]);
    else if (k === 'end') setS(range()[1]);
    else if (k === '=' || k === '+') timeline.zoomBy(2);
    else if (k === '-') timeline.zoomBy(0.5);
    else if (['1', '2', '3', '4'].includes(k)) setCam(CAMS[Number(k) - 1]);
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.key.toLowerCase());
    if (!e.shiftKey) keys.delete('shift');
  });
  window.addEventListener('blur', () => keys.clear());

  bindViewGestures();
  bindStick();
}

function bindViewGestures() {
  const pts = new Map();
  let pinch = null;
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (pts.size === 1) {
      if (state.cam === 'free') {
        free.yaw -= dx * 0.005;
        free.pitch = clamp(free.pitch - dy * 0.005, -1.45, 1.45);
      } else if (state.cam === 'side' || state.cam === 'drone') {
        orbit.az -= dx * 0.008;
        orbit.el = clamp(orbit.el + dy * 0.006, -0.05, 1.5);
      } else if (state.cam === 'rider') {
        // dragging the game camera hands over to the orbit camera from the same angle
        orbit.az = Math.PI * 0.25;
        orbit.el = 0.18;
        orbit.dist = 14;
        setCam('side');
        Object.assign(orbit, { az: Math.PI * 0.25 - dx * 0.008, el: 0.18, dist: 14 });
      }
    } else if (pts.size === 2 && pinch) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const zoom = d / Math.max(1, pinch.d);
      if (state.cam === 'free') {
        _fwd.set(-Math.sin(free.yaw) * Math.cos(free.pitch), Math.sin(free.pitch), -Math.cos(free.yaw) * Math.cos(free.pitch));
        free.pos.addScaledVector(_fwd, (zoom - 1) * 60);
        _right.set(Math.cos(free.yaw), 0, -Math.sin(free.yaw));
        free.pos.addScaledVector(_right, -(mx - pinch.mx) * 0.12);
        free.pos.y += (my - pinch.my) * 0.12;
      } else if (state.cam !== 'rider') {
        orbit.dist = clamp(orbit.dist / zoom, 6, 420);
      }
      pinch = { d, mx, my };
    }
  });
  const up = (e) => {
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (state.cam === 'free') {
      _fwd.set(-Math.sin(free.yaw) * Math.cos(free.pitch), Math.sin(free.pitch), -Math.cos(free.yaw) * Math.cos(free.pitch));
      free.pos.addScaledVector(_fwd, -e.deltaY * 0.08);
    } else if (state.cam !== 'rider') orbit.dist = clamp(orbit.dist * Math.exp(e.deltaY * 0.0012), 6, 420);
  }, { passive: false });
}

function bindStick() {
  const pad = $('#pv-stick');
  const knob = $('#pv-knob');
  let id = null;
  const set = (e) => {
    const r = pad.getBoundingClientRect();
    let x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    let y = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    stick.x = x;
    stick.y = -y;
    knob.style.transform = `translate(${x * 28}px, ${y * 28}px)`;
  };
  pad.addEventListener('pointerdown', (e) => {
    id = e.pointerId;
    pad.setPointerCapture(id);
    set(e);
  });
  pad.addEventListener('pointermove', (e) => e.pointerId === id && set(e));
  const end = () => {
    id = null;
    stick.x = 0;
    stick.y = 0;
    knob.style.transform = '';
  };
  pad.addEventListener('pointerup', end);
  pad.addEventListener('pointercancel', end);
  for (const [sel, v] of [['#pv-up', 1], ['#pv-down', -1]]) {
    const b = $(sel);
    b.addEventListener('pointerdown', (e) => {
      b.setPointerCapture(e.pointerId);
      stick.up = v;
    });
    const stop = () => (stick.up = 0);
    b.addEventListener('pointerup', stop);
    b.addEventListener('pointercancel', stop);
  }
}

async function reseed(seed) {
  const [o0] = range();
  const local = state.s - o0;
  setPlaying(false);
  await buildCourse(seed);
  setS(range()[0] + local);
  scheduleUrl();
}

// Scenery (trees, cliffs, stands) can be hidden to read the course shape on its own. Orbit and
// free cameras also cut away the flank pieces standing between the camera and the playhead, so a
// side view of a canyon jump is not a view of a cliff wall.
function sceneryCutaway() {
  const on = state.show.scenery;
  const camS = clamp(-camera.position.z, 0, lineEnd());
  const camU = camera.position.x - terrain.centerX(camS);
  const cut = on && state.cam !== 'rider' && Math.abs(camU) > TRACK.halfWidth;
  for (const g of world.sceneryBuckets.values()) {
    g.visible = on;
    if (!on) continue;
    for (const c of g.children) {
      let vis = true;
      if (cut) {
        const cs = -c.position.z;
        const u = c.position.x - terrain.centerX(cs);
        if (Math.abs(cs - state.s) < 110 && Math.sign(u) === Math.sign(camU) && Math.abs(u) < Math.abs(camU) + 8) vis = false;
      }
      c.visible = vis;
    }
  }
}

// ---------- main loop ----------
let last = performance.now();
let fpsAcc = 0;
let fpsN = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const rawDt = Math.max(0.001, (now - last) / 1000);
  const dt = Math.min(0.05, rawDt);
  last = now;
  if (!line) return;
  view.time += dt;
  worldView.time = view.time;
  step(Math.min(0.25, rawDt)); // playback keeps real time on slow devices
  poseRider(dt);
  if (rider) rider.update(view, dt);
  if (cutCamera) {
    cutCamera = false;
    camInit = false;
    if (state.cam === 'rider') snapRiderCam(rider ? rider.root.position : focusPoint(_f));
  }
  updateCamera(dt);

  // stream the world around the stretch the camera is looking at
  const camS = clamp(-camera.position.z, 0, lineEnd());
  const lookS = state.cam === 'rider' ? state.s : state.cam === 'free' ? camS : state.s;
  const back = state.cam === 'side' ? 150 : state.cam === 'drone' ? 110 : state.cam === 'free' ? 60 : 0;
  worldView.s = Math.max(0, lookS - back);
  course.update(worldView.s);
  world.update(worldView, dt);
  sceneryCutaway();
  overlays.cull(worldView.s - 60, worldView.s + 520);
  // labels are sized against the screen height: keep them narrow on portrait phones
  overlays.fadeLabels(camera.position, Math.min(1, camera.aspect * 1.1));

  const biomeS = state.cam === 'free' ? camS : state.s;
  sky.update(camera.position, terrain.getBiomeInfo(biomeS), sunLight, hemiLight, fog);
  updateSunShadow(rider && state.show.rider ? rider.root.position : focusPoint(_f));
  post.setApexIntensity(0);
  post.render();

  timeline.setPlayhead(state.s);
  timeline.draw();
  updateInfo(dt);

  fpsAcc += dt;
  fpsN++;
  if (fpsAcc > 1) {
    $('#pv-fps').textContent = `${Math.round(fpsN / fpsAcc)} fps`;
    fpsAcc = 0;
    fpsN = 0;
  }
}

async function main() {
  bindUI();
  resize();
  window.addEventListener('resize', resize);
  await buildCourse(state.seed);
  rider = new RiderRig(scene, { outfit: loadOutfit(), vehicle: 'board' });
  rider.root.scale.setScalar(1.24);
  applyOverlayVisibility();
  const [r0, r1] = range();
  timeline.setRange(r0, r1);
  for (const b of document.querySelectorAll('[data-lap]')) b.setAttribute('aria-pressed', String(String(b.dataset.lap) === String(state.lap)));
  state.s = r0;
  // a flight build with no ?s= opens on the flight, playing (a watch-only theatre of the Edge)
  let startS = params.s != null ? params.s : r0 + 1;
  let autoPlay = false;
  if (params.s == null && FLIGHT_BUILD && state.lap === 1) {
    const fr = terrain.flightAt(terrain.layout.biomeStart(0, 2) + 10);
    if (fr) { startS = fr.s0 - 220; autoPlay = true; }
  }
  setS(startS);
  poseRider(0.016);
  rider.update(view, 0.016);
  setRate(1, 1);
  setCam(state.cam);
  if (autoPlay) setPlaying(true);
  if (state.cam === 'free') {
    sampleLine(line, state.s, _p);
    free.pos.set(terrain.centerX(state.s) + _p.u + 18, _p.y + 14, -state.s + 30);
    free.yaw = 0.5;
    free.pitch = -0.3;
  }
  fillJumpMenu();
  requestAnimationFrame(frame);
  window.__preview = { state, setS, setCam, setLap, camera, line: () => line, markers: () => markers, terrain: () => terrain, overlays: () => overlays, world: () => world, chase, view, rider: () => rider };
  // boss jump markers arrive from PR #11 (bundled once it merges)
  const boss = await loadBossJumps();
  bossDoc = boss.doc;
  bossFrom = boss.from;
  $('#pv-boss-src').textContent = BOSS_BUILD
    ? `9 built boss jumps (the game's ?boss=1 course)`
    : bossDoc ? `${bossDoc.jumps.length} boss jumps (${bossFrom})` : 'Boss jump data not found';
  if (bossDoc || BOSS_BUILD) rebuildMarkers();
  const st = pacing.stats;
  $('#pv-stats').textContent = `Lap ≈ ${st.lapSeconds} s · calm ${Math.round(st.calmShare * 100)}% · ${st.peaksPerMin} peaks/min · longest calm ${st.longestCalm_s} s`;
}

main().catch((err) => {
  console.error(err);
  const el = $('#pv-loading');
  el.hidden = false;
  el.textContent = `Preview failed to start: ${err.message}`;
});
