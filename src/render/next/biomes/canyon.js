// APEX DROP next — canyon biome kit (WS6, see PLAN.md section 7 and biomes/canyon/*).
//
// Street-graffiti canyon after kit_canyon.jpg / target_mtb_canyon: chunky faceted boulders in
// rust, ochre and plum, banded cliff modules and hoodoo spires with sprayed tags, round desert
// shrubs, capsule cacti, flower clumps, a ranch fence with stickers along the canyon rim, water
// towers with a graffiti piece, banded mesas across the river and the big rock arch over the
// trail at the canyon fork. All of it is built from flat-faceted convex solids with vertex colour
// and the shared course graffiti atlas (no textures of its own); the toon hook, halftone and post
// ink come from the shared pipeline.
//
// Streaming: the canyon is cut into 40 m chunks along s (biomes/canyon/scatter.js), each built by
// a core/assets.js sliceJob (one prop per step, ~1 ms) and appended to ONE merged ring layer
// (course/layer.js MergedLayer, imported unchanged): the whole kit is 1 main-pass draw. The big
// opaque solids of the chunks near the camera go into a second, shadow-only ring layer
// (core/instancing.js SHADOW_ONLY_LAYER): 1 draw per cascade on high / medium, none on low.
// Chunks leave the rings behind the camera; nothing is rebuilt per frame. Range per tier:
// high 560 m ahead, medium 460, low 320 (low also drops flowers, far mesas and canyon hoodoos).

import * as THREE from 'three';
import { makeMaterial } from '../core/materials.js';
import { sliceJob } from '../core/assets.js';
import { SHADOW_ONLY_LAYER } from '../core/instancing.js';
import { MergedLayer } from '../course/layer.js';
import { courseAtlas } from '../course/atlas.js';
import { HeightModel } from '../terrain/heights.js';
import { CHUNK, chunkJob, canyonLocal, makeEnv } from './canyon/scatter.js';

const RANGE = {
  high: { ahead: 560, behind: 60, shadow: 150 },
  medium: { ahead: 460, behind: 50, shadow: 110 },
  low: { ahead: 320, behind: 40, shadow: 0 },
};

export function createKit(ctx) {
  const root = new THREE.Group();
  root.name = 'kit:canyon';
  root.userData.budget = 'scenery';
  ctx.scene.add(root);

  const mat = makeMaterial('standard', {
    vertexColors: true,
    roughness: 0.88,
    metalness: 0,
    map: courseAtlas(),
    alphaTest: 0.5,
  });
  mat.name = 'canyon:kit';
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  shadowMat.name = 'canyon:shadow';

  // ring capacity by the tier at creation (a later tier rise that overflows only skips chunks)
  const CAP = { high: 220000, medium: 170000, low: 110000 }[(ctx.tier && ctx.tier.id) || 'high'] || 220000;
  const main = new MergedLayer({ name: 'canyon', maxVerts: CAP, maxIdx: Math.round(CAP * 1.4), material: mat });
  main.mesh.name = 'canyon:kit';
  main.mesh.castShadow = false;
  main.mesh.receiveShadow = true;
  const shadow = new MergedLayer({ name: 'canyonShadow', maxVerts: 40000, maxIdx: 60000, material: shadowMat, uv: true, castShadow: true, receiveShadow: false });
  shadow.mesh.name = 'canyon:shadow';
  shadow.mesh.layers.set(SHADOW_ONLY_LAYER);
  shadow.mesh.userData.shadowOnly = true;
  root.add(main.mesh, shadow.mesh);

  const state = {
    terrain: null,
    hm: null,
    env: null,
    tierId: null,
    gen: 0, // bumps on reset: stale jobs drop their results
    chunks: new Map(), // ci -> { data, sh, eMain, eShadow } (data null = empty chunk)
    queue: [], // ci waiting to be built (ascending)
    queued: new Set(),
    running: false,
    lastS: null,
  };

  const tierId = () => (ctx.tier && ctx.tier.id) || 'high';

  function reset() {
    state.gen++;
    main.clear();
    shadow.clear();
    state.chunks.clear();
    state.queue.length = 0;
    state.queued.clear();
    state.running = false;
    state.lastS = null;
    state.tierId = tierId();
    state.env = state.terrain ? makeEnv(state.terrain, state.hm, state.tierId, state.terrain.seed || 1) : null;
  }

  const isCanyonChunk = (ci) => canyonLocal(ci * CHUNK) >= 0 || canyonLocal(ci * CHUNK + CHUNK - 0.01) >= 0;

  function runQueue() {
    if (state.running || !state.queue.length || !state.env) return;
    state.running = true;
    const gen = state.gen;
    sliceJob('canyon:chunks', (function* () {
      while (state.queue.length && gen === state.gen) {
        const ci = state.queue.shift();
        state.queued.delete(ci);
        const g = chunkJob(state.env, ci);
        let r = g.next();
        while (!r.done) {
          yield;
          if (gen !== state.gen) return;
          r = g.next();
        }
        const c = r.value;
        const ch = { data: null, sh: null, eMain: null, eShadow: null };
        if (c && !c.main.empty) {
          ch.data = c.main.build();
          ch.sh = c.shadow.empty ? null : c.shadow.build();
        }
        state.chunks.set(ci, ch);
        if (ch.data) ch.eMain = main.add(ch.data);
        syncShadow();
        yield;
      }
      if (gen === state.gen) state.running = false;
    })()).then(() => {
      if (gen === state.gen) {
        state.running = false;
        runQueue();
      }
    });
  }

  function syncShadow() {
    const s = state.lastS;
    if (s == null) return;
    const R = RANGE[state.tierId] || RANGE.high;
    for (const [ci, ch] of state.chunks) {
      if (!ch.sh) continue;
      const s0 = ci * CHUNK;
      const want = R.shadow > 0 && s0 + CHUNK > s - 30 && s0 < s + R.shadow;
      if (want && !ch.eShadow) ch.eShadow = shadow.add(ch.sh);
      else if (!want && ch.eShadow) {
        shadow.remove(ch.eShadow);
        ch.eShadow = null;
      }
    }
  }

  function stream(s) {
    if (!state.env) return;
    if (tierId() !== state.tierId) reset();
    // a jump (new run, teleport, shot staging): start over around the new position
    if (state.lastS != null && Math.abs(s - state.lastS) > 200) reset();
    state.lastS = s;
    const R = RANGE[state.tierId] || RANGE.high;
    const a = Math.floor((s - R.behind) / CHUNK);
    const b = Math.floor((s + R.ahead) / CHUNK);
    // drop chunks out of range (behind first: FIFO for the ring)
    for (const [ci, ch] of state.chunks) {
      if (ci >= a && ci <= b) continue;
      if (ch.eMain) main.remove(ch.eMain);
      if (ch.eShadow) shadow.remove(ch.eShadow);
      state.chunks.delete(ci);
    }
    for (let ci = a; ci <= b; ci++) {
      if (state.chunks.has(ci) || state.queued.has(ci)) continue;
      if (!isCanyonChunk(ci)) continue;
      state.queue.push(ci);
      state.queued.add(ci);
    }
    // keep the queue in s order, dropping what fell out of range
    state.queue = state.queue.filter((ci) => {
      const ok = ci >= a && ci <= b;
      if (!ok) state.queued.delete(ci);
      return ok;
    });
    state.queue.sort((x, y) => x - y);
    syncShadow();
    runQueue();
    main.step(6000);
    shadow.step(4000);
  }

  return {
    id: 'canyon',
    root,
    setTerrain(terrain) {
      if (state.terrain === terrain && state.hm && state.hm.seedKey === terrain.seed) return;
      state.terrain = terrain;
      state.hm = new HeightModel(terrain);
      state.hm.seedKey = terrain.seed;
      reset();
      // shot staging / boot: the camera is already placed; start building around it now so
      // settle() (which runs sliced jobs to completion) includes the kit
      if (ctx.camera) stream(-ctx.camera.position.z);
    },
    update(game) {
      if (!game) return;
      if (game.terrain && game.terrain !== state.terrain) this.setTerrain(game.terrain);
      stream(game.s);
    },
    frame() {},
    stats() {
      return { chunks: state.chunks.size, queued: state.queue.length, verts: main.liveVerts, shadowVerts: shadow.liveVerts };
    },
    dispose() {
      state.gen++;
      ctx.scene.remove(root);
      main.geometry.dispose();
      shadow.geometry.dispose();
      mat.dispose();
      shadowMat.dispose();
    },
  };
}
