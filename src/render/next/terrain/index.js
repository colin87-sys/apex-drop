// APEX DROP next — track surface, mid-ground shell, far vista and water (owned by WS3).
//
// Interface (kept from WS0):
//   new NextTerrain(ctx)      ctx = { scene, renderer, camera, tier }
//   setTerrain(terrain)       new run / new seed: drop every chunk
//   update(game, dt)          stream chunks around game.s (time-sliced, ~1.5 ms per frame)
//   frame(frame)              per-frame, after the camera moved
//   heightAt(s, u)            visual ground height incl. flanks (for kits placing props)
//   buildAllNow(game)         build everything in range now (shot staging)
//   readyAround(s)            true when the track + near shell around s are built (first playable)
//
// Layout (draw calls):
//   track       1  ring of 32 m chunks, ds 1 m, |u| <= 20 (+skirts), exact groundY inside the lip
//                  (over a PR #7 Rift each row's columns follow the canyon walls: see build.js)
//   shellNear   1  ring of 32 m chunks, ds 2 m (low tier: 4 m, quality.js shellNearDs),
//                  20 <= |u| <= 2400, hole over the track
//   shellFar    1  ring of 96 m chunks, ds 8 m, full width; rows under the near rings are sunk
//   vista       1-2 camera-relative eroded mountain panorama per biome (vista.js)
//   water       0-2 canyon river and resort stream ribbons (water.js)
//   abyss       0-1 stacked violet cloud sheets in the two chasm gaps (abyss.js)
// Everything is built once per chunk by an allocation-free, time-sliced builder (build.js) and
// copied into a slot of a ring buffer geometry (ring.js) with update ranges.

import * as THREE from 'three';
import { HeightModel } from './heights.js';
import { ChunkBuilder, TRACK_COLS, NEAR_SHELL_COLS, FAR_COLS, MARCH_TRACK } from './build.js';
import { ChunkRing } from './ring.js';
import { createTerrainMaterial } from './material.js';
import { NextVista } from './vista.js';
import { NextWater } from './water.js';
import { AbyssClouds } from './abyss.js';

const NEAR_CHUNK = 32;
const FAR_CHUNK = 96;
const NEAR_BACK = 64;
const NEAR_AHEAD = 360;
const FAR_BACK = 96;
const FAR_AHEAD = 1150;
const SLICE_MS = 1.5;
// WS11: while the near ring has a hole right around the camera (boot, title, a new run or a
// teleport) the builder may spend more per frame so the first playable view fills in quickly;
// still under the 8 ms hitch limit. Steady riding stays on SLICE_MS.
const CATCHUP_MS = 5;
const READY_BACK = 32;
const READY_AHEAD = 160;

export class NextTerrain {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = new THREE.Group();
    this.root.name = 'next:terrain';
    this.root.userData.budget = 'terrainShell';
    ctx.scene.add(this.root);
    this.terrain = null;
    this.hm = null;

    this.matNear = createTerrainMaterial({ name: 'terrain-near' });
    this.matFar = createTerrainMaterial({ name: 'terrain-far' });

    // warp: column ranges that may follow the Rift walls (PR #7 terrain only; end columns fixed)
    this.trackB = new ChunkBuilder({ cols: TRACK_COLS, chunkLen: NEAR_CHUNK, ds: 1, margin: 1, macroAO: false, march: MARCH_TRACK, warp: [[-20, 20]] });
    this.nearB = this._nearBuilder(this._shellDs());
    this.farB = new ChunkBuilder({ cols: FAR_COLS, chunkLen: FAR_CHUNK, ds: 8, margin: 1, warp: [[-60, 60]] });

    const nearSlots = Math.ceil((NEAR_BACK + NEAR_AHEAD) / NEAR_CHUNK) + 2;
    const farSlots = Math.ceil((FAR_BACK + FAR_AHEAD) / FAR_CHUNK) + 2;
    this.track = new ChunkRing({ name: 'terrain:track', builder: this.trackB, slots: nearSlots, material: this.matNear, budget: 'track' });
    this.nearSlots = nearSlots;
    this.near = this._nearRing();
    this.far = new ChunkRing({ name: 'terrain:shellFar', builder: this.farB, slots: farSlots, material: this.matFar, budget: 'terrainShell' });
    this.track.mesh.renderOrder = -2; // near to far: cheaper overdraw
    this.near.mesh.renderOrder = -1;
    this.root.add(this.track.mesh, this.near.mesh, this.far.mesh);

    this.vista = new NextVista(ctx, this.root);
    this.water = new NextWater(ctx, this.root);
    this.abyss = new AbyssClouds(this.root);

    // job state
    this.nearJob = { c: 0, stage: -1 }; // stage 0 = track rows, 1 = shell rows, -1 idle
    this.farJob = { c: 0, active: false };
    this.s = 0;
  }

  /** Near shell row spacing for the current tier (low: 4 m, else 2 m). */
  _shellDs() {
    const t = this.ctx.tier;
    return (t && t.shellNearDs) || 2;
  }

  _nearBuilder(ds) {
    return new ChunkBuilder({ cols: NEAR_SHELL_COLS, chunkLen: NEAR_CHUNK, ds, margin: 2, trackMaskOn: false, warp: [[-60, -20], [20, 60]] });
  }

  _nearRing() {
    return new ChunkRing({
      name: 'terrain:shellNear',
      builder: this.nearB,
      slots: this.nearSlots,
      holeAfter: NEAR_SHELL_COLS.hole - 1,
      material: this.matNear,
      budget: 'terrainShell',
    });
  }

  /** The auto-scaler changed tier: rebuild the near shell ring at that tier's row spacing. */
  _syncTier() {
    const ds = this._shellDs();
    if (ds === this.nearB.ds) return;
    const old = this.near.mesh;
    this.nearB = this._nearBuilder(ds);
    this.near = this._nearRing();
    this.near.mesh.renderOrder = old.renderOrder;
    this.root.remove(old);
    old.geometry.dispose();
    this.root.add(this.near.mesh);
    if (this.nearJob.stage === 1) this.nearJob.stage = -1; // its shell builder is gone; redo the chunk
  }

  setTerrain(terrain) {
    if (this.terrain === terrain && this.hm && this.hm.seedKey === terrain.seed) return;
    this.terrain = terrain;
    this.hm = new HeightModel(terrain);
    this.hm.seedKey = terrain.seed;
    this.track.clear();
    this.near.clear();
    this.far.clear();
    this.nearJob.stage = -1;
    this.farJob.active = false;
    this.water.setTerrain(terrain, this.hm);
    this.abyss.reset();
  }

  heightAt(s, u) {
    if (!this.hm) return this.terrain ? this.terrain.groundY(s, u) : 0;
    return this.hm.heightAt(s, u);
  }


  /** Pick the most urgent missing chunk. Returns true if a job was started. */
  _pickJob(s) {
    let best = Infinity;
    let kind = 0;
    let bc = 0;
    const n0 = Math.floor((s - NEAR_BACK) / NEAR_CHUNK);
    const n1 = Math.floor((s + NEAR_AHEAD) / NEAR_CHUNK);
    for (let c = Math.max(0, n0); c <= n1; c++) {
      if (this.track.has(c) && this.near.has(c)) continue;
      const d = Math.abs(c * NEAR_CHUNK + NEAR_CHUNK * 0.5 - s);
      if (d < best) {
        best = d;
        kind = 1;
        bc = c;
      }
    }
    const f0 = Math.floor((s - FAR_BACK) / FAR_CHUNK);
    const f1 = Math.floor((s + FAR_AHEAD) / FAR_CHUNK);
    for (let c = Math.max(0, f0); c <= f1; c++) {
      if (this.far.has(c)) continue;
      // far chunks matter once the near ring is mostly there; they also cover holes
      const d = Math.max(0, c * FAR_CHUNK - s) + 120;
      if (d < best) {
        best = d;
        kind = 2;
        bc = c;
      }
    }
    if (kind === 1) {
      this.nearJob.c = bc;
      this.nearJob.stage = 0;
      this.trackB.start(this.hm, bc);
      return true;
    }
    if (kind === 2) {
      this.farJob.c = bc;
      this.farJob.active = true;
      this.farB.start(this.hm, bc);
      return true;
    }
    return false;
  }

  _work(s, budgetMs) {
    const t0 = performance.now();
    for (;;) {
      if (this.nearJob.stage < 0 && !this.farJob.active) {
        if (!this._pickJob(s)) break;
      }
      if (this.nearJob.stage === 0) {
        if (this.trackB.step()) {
          this.nearJob.stage = 1;
          this.nearB.start(this.hm, this.nearJob.c);
        }
      } else if (this.nearJob.stage === 1) {
        if (this.nearB.step()) {
          const c = this.nearJob.c;
          const n0 = Math.floor((s - NEAR_BACK) / NEAR_CHUNK);
          const n1 = Math.floor((s + NEAR_AHEAD) / NEAR_CHUNK);
          if (c >= n0 - 1 && c <= n1 + 1) {
            this.track.commit(c);
            this.near.commit(c);
          }
          this.nearJob.stage = -1;
        }
      } else if (this.farJob.active) {
        if (this.farB.step()) {
          const c = this.farJob.c;
          const f0 = Math.floor((s - FAR_BACK) / FAR_CHUNK);
          const f1 = Math.floor((s + FAR_AHEAD) / FAR_CHUNK);
          if (c >= f0 - 1 && c <= f1 + 1) this.far.commit(c);
          this.farJob.active = false;
        }
      }
      if (performance.now() - t0 > budgetMs) break;
    }
  }

  _updateSink(s) {
    const cc = Math.floor(s / NEAR_CHUNK);
    const u = this.matFar.userData.terrainUniforms.uTSink.value;
    if (!(this.track.has(cc) && this.near.has(cc))) {
      u.set(1e9, -1e9);
      return;
    }
    let lo = cc;
    let hi = cc;
    while (this.track.has(lo - 1) && this.near.has(lo - 1)) lo--;
    while (this.track.has(hi + 1) && this.near.has(hi + 1)) hi++;
    u.set(lo * NEAR_CHUNK, (hi + 1) * NEAR_CHUNK);
  }

  update(game) {
    if (!this.terrain || this.terrain !== game.terrain) this.setTerrain(game.terrain);
    this._syncTier();
    this.s = game.s;
    this._work(game.s, this.readyAround(game.s) ? SLICE_MS : CATCHUP_MS);
    this._updateSink(game.s);
    this.water.update(game.s);
    this.abyss.update(this.terrain, game.s);
  }

  /** Track and near shell built from READY_BACK behind s to READY_AHEAD ahead of it. */
  readyAround(s) {
    const c0 = Math.max(0, Math.floor((s - READY_BACK) / NEAR_CHUNK));
    const c1 = Math.floor((s + READY_AHEAD) / NEAR_CHUNK);
    for (let c = c0; c <= c1; c++) if (!(this.track.has(c) && this.near.has(c))) return false;
    return true;
  }

  /** Build every chunk in range now (shot staging). */
  buildAllNow(game) {
    if (!this.terrain || this.terrain !== game.terrain) this.setTerrain(game.terrain);
    this._syncTier();
    this.s = game.s;
    this._work(game.s, 1e9);
    this._updateSink(game.s);
    this.water.update(game.s);
    this.abyss.update(this.terrain, game.s);
  }

  frame(frame) {
    this.vista.frame(frame);
  }
}
