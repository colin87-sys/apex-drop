// APEX DROP — Deterministic shot staging for the visual harness (tools/visual/).
//
// Loaded only on demand (window.__apexDrop.shot(id)), never in normal play. A shot freezes game
// time, seeds Math.random, places the rider / camera / remote riders exactly as described in
// plans/aaa-visual-overhaul/shots.json, waits for every asset the backend reports as pending,
// and renders two frames. Both render backends support it.

import * as THREE from 'three';
import SHOTS from '../../plans/aaa-visual-overhaul/shots.json';

const CHASE_DEFAULT = 'chase-default';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Find a shot spec by id across hero / gameplay / transition / temporal lists. */
export function findShot(id) {
  for (const list of ['hero', 'gameplay', 'transitions', 'temporal', 'smoke']) {
    const hit = (SHOTS[list] || []).find((s) => s.id === id);
    if (hit) return { ...hit, kind: list };
  }
  return null;
}

export function listShots() {
  return {
    hero: SHOTS.hero.map((s) => s.id),
    gameplay: SHOTS.gameplay.map((s) => s.id),
    transitions: SHOTS.transitions.map((s) => s.id),
    temporal: SHOTS.temporal.map((s) => s.id),
    smoke: (SHOTS.smoke || []).map((s) => s.id),
  };
}

/** Track frame at distance s: forward (horizontal), right, as THREE vectors. */
function trackFrame(terrain, s) {
  const a = terrain.centerXSlope(s);
  const fwd = new THREE.Vector3(a, 0, -1).normalize();
  const right = new THREE.Vector3(1, 0, a).normalize();
  return { fwd, right };
}

function placeRiders(game, layout, playerS, vehicleDefault) {
  const rivals = game.rivals || [];
  if (layout === 'none' || !layout) {
    // Park every remote rider far behind the camera so none is drawn.
    rivals.forEach((r) => {
      r.s = playerS - 4000;
      r.u = 0;
      r.h = 0;
      r.isHuman = false;
    });
    return;
  }
  const rand = mulberry32(4229);
  const vehs = ['board', 'ski', 'bike', 'board', 'ski', 'wing'];
  rivals.forEach((r, k) => {
    r.isHuman = true;
    r.name = r.name || `RIDER-${String(k + 1).padStart(2, '0')}`;
    r.downedT = 0;
    r.boosting = k % 7 === 0;
    if (layout === 'pack63' || layout === 'pack63-air') {
      r.s = playerS + 6 + rand() * 84;
      r.u = (rand() * 2 - 1) * 13;
      if (layout === 'pack63-air') {
        r.vehicle = 'wing';
        r.h = 6 + rand() * 8;
      } else {
        r.vehicle = vehs[k % 5];
        r.h = 0;
      }
    } else if (layout === 'spread63') {
      r.s = playerS + (k / Math.max(1, rivals.length - 1)) * 550 + rand() * 6;
      r.u = (rand() * 2 - 1) * 12;
      r.vehicle = vehs[k % 5];
      r.h = 0;
    }
    if (r.vehicle === 'wing' && r.h < 4) r.h = 6;
    r.baseVehicle = r.vehicle;
  });
  void vehicleDefault;
}

/**
 * Stage one shot. ctx = { game, gfx, rider, chaseCam, camera, enterShotMode, resetRun }.
 * Resolves after all pending backend assets have loaded and two frames have been rendered.
 */
export async function runShot(id, ctx, overrides = {}) {
  const spec0 = findShot(id);
  if (!spec0) throw new Error(`unknown shot ${id}`);
  const spec = { ...spec0, ...overrides };
  const seed = spec.seed || SHOTS.seed || 229;
  const { game, gfx, rider, chaseCam, camera } = ctx;

  Math.random = mulberry32(seed * 7919 + 17);
  if (spec.state) return runSmokeShot(spec, ctx);
  ctx.enterShotMode();

  const vehicle = spec.vehicle || 'board';
  const riderSpec = spec.rider || {};
  const s = riderSpec.s ?? spec.s ?? spec.from ?? 0;
  const u = riderSpec.u ?? spec.u ?? 0;
  const h = riderSpec.h ?? spec.h ?? 0;

  game.reset(vehicle, seed, { massDrop: true, packSize: 64 });
  ctx.resetRun(game);
  game.vehicle = vehicle;
  game.s = s;
  game.u = u;
  game.h = h;
  game.mode = riderSpec.mode || (h > 0.5 ? 'air' : 'ground');
  if (vehicle === 'wing' && game.mode === 'ground' && h > 0.5) game.mode = 'air';
  game.time = 12.5;
  game.speed = riderSpec.speed ?? 42;
  game.steerSmooth = riderSpec.steer ?? 0;
  game.carveIntensity = riderSpec.carve ?? 0;
  game.boosting = Boolean(riderSpec.boosting);
  game.wingPitch = riderSpec.pitch ?? 0;
  game.spinDeg = riderSpec.spinDeg ?? 0;
  game.flipDeg = 0;
  game.vy = 0;
  game.swapFlashT = 0;
  game.apexActiveT = 0;
  if (riderSpec.trick === 'grab') {
    game.grabbing = true;
    game.grabObj = { name: 'MUTE GRAB', pose: 'grabIndy' };
  } else {
    game.grabbing = false;
    game.grabObj = null;
  }
  game.course.update(s);

  placeRiders(game, spec.riders || 'none', s, vehicle);

  // Push the sim state through every renderer system with zero elapsed time.
  if (gfx.tracks) gfx.tracks.clear();
  gfx.world.update(game, 0);
  rider.update(game, 1 / 60);
  if (gfx.rivals) gfx.rivals.update(game, 1 / 60);

  // Camera
  const cam = spec.camera || CHASE_DEFAULT;
  const rp = rider.root.position.clone();
  const { fwd, right } = trackFrame(game.terrain, s);
  const up = new THREE.Vector3(0, 1, 0);
  if (cam === CHASE_DEFAULT || !cam.mode) {
    chaseCam.snap(game, rider.root.position);
  } else if (cam.mode === 'chase') {
    const [ox, oy, oz] = cam.offset;
    camera.position.copy(rp).addScaledVector(right, ox).addScaledVector(up, oy).addScaledVector(fwd, -oz);
    const ahead = game.terrain.toDeckWorld(s + (cam.lookAhead || 12), u * 0.5, h);
    camera.up.set(0, 1, 0);
    camera.lookAt(ahead.x, ahead.y + (cam.lookUp ?? 1.0), ahead.z);
    camera.fov = cam.fov || 62;
  } else if (cam.mode === 'free') {
    const [px, py, pz] = cam.positionRel;
    const [lx, ly, lz] = cam.lookAtRel;
    camera.position.copy(rp).addScaledVector(right, px).addScaledVector(up, py).addScaledVector(fwd, -pz);
    const look = rp.clone().addScaledVector(right, lx).addScaledVector(up, ly).addScaledVector(fwd, -lz);
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    camera.fov = cam.fov || 60;
  }
  // Never stage the camera under the visible ground (terrain is single-sided).
  {
    const camS = -camera.position.z;
    const camU = camera.position.x - game.terrain.centerX(camS);
    const ground = gfx.terrainView && gfx.terrainView.heightAt ? gfx.terrainView.heightAt(camS, camU) : game.terrain.groundY(camS, camU);
    const chasm = game.terrain.getChasmInfo(camS);
    if (!chasm.inChasm && camera.position.y < ground + 0.9) camera.position.y = ground + 0.9;
  }
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);

  gfx.updateLighting(camera.position, game.getBiomeInfo(), rider.root.position);
  if (gfx.shotWarmup) await gfx.shotWarmup(game, rider, spec);

  // Wait for every asset the backend and the rider report as pending.
  if (gfx.whenReady) await gfx.whenReady();
  await waitForNetworkQuiet();
  // Re-sync once more in case async assets swapped in, then render two frames.
  gfx.world.update(game, 0);
  rider.update(game, 1 / 60);
  if (gfx.rivals) gfx.rivals.update(game, 1 / 60);
  gfx.updateLighting(camera.position, game.getBiomeInfo(), rider.root.position);
  for (let i = 0; i < 2; i++) {
    gfx.render();
    await new Promise((r) => requestAnimationFrame(() => r()));
  }
  gfx.render();
  return {
    id,
    s,
    biome: game.getBiomeInfo().biome.id,
    camera: camera.position.toArray(),
    riders: (game.rivals || []).length,
  };
}

/**
 * Smoke shots (shots.json "smoke": S-title, S-lobby): the real title screen or rider locker with
 * its UI, driven by the game's own main loop (not frozen), so the layout is exactly what a player
 * sees. Uses the inspection API in src/main.js (window.__apexDrop): closeLobby() returns to the
 * title from any state, openLobby() opens the locker. Waits for the backend's assets and the
 * network, then lets the loop run a few frames before resolving.
 */
async function runSmokeShot(spec, ctx) {
  const api = typeof window !== 'undefined' ? window.__apexDrop : null;
  if (!api || !api.closeLobby) throw new Error('smoke shots need window.__apexDrop');
  const { game, gfx, rider, camera } = ctx;
  api.releaseShot();
  api.closeLobby(); // -> title (resets the run, keeps the outfit)
  if (spec.state === 'lobby') api.openLobby();
  const frames = (n) =>
    new Promise((resolve) => {
      let k = 0;
      const tick = () => (++k >= n ? resolve() : requestAnimationFrame(tick));
      requestAnimationFrame(tick);
    });
  await frames(2);
  if (gfx.whenReady) await gfx.whenReady();
  await waitForNetworkQuiet();
  await frames(4);
  return {
    id: spec.id,
    state: api.getState ? api.getState() : spec.state,
    s: game.s,
    biome: game.getBiomeInfo().biome.id,
    camera: camera.position.toArray(),
    riderVisible: Boolean(rider.root.visible),
    riders: (game.rivals || []).length,
  };
}

/** Resolve once no new resource has started loading for 600 ms (GLB outfits, textures). */
async function waitForNetworkQuiet(quietMs = 600, maxMs = 20000) {
  const t0 = performance.now();
  let last = performance.getEntriesByType('resource').length;
  let lastChange = performance.now();
  // Kick a frame so lazily-requested assets get requested.
  await new Promise((r) => requestAnimationFrame(() => r()));
  while (performance.now() - t0 < maxMs) {
    await new Promise((r) => setTimeout(r, 100));
    const n = performance.getEntriesByType('resource').length;
    if (n !== last) {
      last = n;
      lastChange = performance.now();
    } else if (performance.now() - lastChange >= quietMs) {
      break;
    }
  }
  await new Promise((r) => setTimeout(r, 80));
}

/** Advance a staged shot by dt seconds of sim-free render time (for temporal contact sheets). */
export function stepShot(ctx, dt) {
  const { game, gfx, rider } = ctx;
  game.time += dt;
  gfx.world.update(game, dt);
  rider.update(game, dt);
  if (gfx.rivals) gfx.rivals.update(game, dt);
  gfx.render();
}
