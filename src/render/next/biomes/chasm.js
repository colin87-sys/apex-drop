// APEX DROP next — ice chasm biome kit (WS7). See PLAN.md WS7 and the kit_sky_chasm sheet.
//
// Scenery only (no collision): ice wall panels with snow cornices, icicle fringes and graffiti
// on the cliff faces that frame the flight line; chunky faceted crystal clusters on the shelf and
// the cliff tops; big leaning shards over the corridor and ice spires out in the cloud sea;
// floating ice rocks; violet glowing crystals deep in the trench and the cloud sea; a chunky ice
// arch high over each sky-chasm gap (overhead, >= 28 m above the deck over the corridor).
//
// Layered pink / magenta cloud banks fill the trench under the flight line and the cloud sea.
//
// Everything is one material (biomes/chasm/material.js: atlas + vertex colour on the shared toon
// hooks) and one SBandPool per prop type, so draws are fixed per tier (gated by budgets.json):
//            main draws                                         shadow draws (x cascades)
//   high     panel L0+L1, cluster L0+L1, shard, rock, abyss,    gap panel stand-ins + cluster L0
//            arch, cloud L0+L1 = 10                             (2 x 3)
//   medium   panel L0+L1, cluster L0+L1, shard, abyss, arch,    gap panel stand-ins (2)
//            cloud L1 = 8
//   low      panel L1, cluster L1, shard, arch, cloud L1 = 5    none
// Instances stream per 60 m chunk ahead of the rider (biomes/chasm/place.js, deterministic per
// seed) through core/assets.js sliceJob (one chunk per step, ~2 ms); shot staging (dt = 0) builds
// what is in range at once. Chunks behind the camera are pruned.

import * as THREE from 'three';
import { SBandPool } from '../core/instancing.js';
import { sliceJob } from '../core/assets.js';
import { chasmKitMaterial } from './chasm/material.js';
import { panelGeometry, panelShadowGeometry, clusterGeometry, shardGeometry, rockGeometry, archGeometry, cloudGeometry } from './chasm/geo.js';
import { placeChunk, CHUNK } from './chasm/place.js';

const AHEAD = 1150;
const BEHIND = 120;

/** Per tier LOD distances (m along s ahead of the camera); 0 = that LOD is off. */
const TIER = {
  high: { panel: [230, 1100], cluster: [170, 950], shard: 1150, rock: 800, abyss: 1000, arch: 1150, cloud: [260, 1150], shadow: [160, 1] },
  medium: { panel: [150, 900], cluster: [110, 750], shard: 950, rock: 0, abyss: 800, arch: 950, cloud: [0, 850], shadow: [110, 0] },
  low: { panel: [0, 440], cluster: [0, 320], shard: 560, rock: 0, abyss: 0, arch: 750, cloud: [0, 270], shadow: [0, 0] },
};

export function createKit(ctx) {
  const root = new THREE.Group();
  root.name = 'kit:chasm';
  root.userData.budget = 'scenery';
  ctx.scene.add(root);

  const mat = chasmKitMaterial();
  const G = {
    panel0: panelGeometry(0),
    panel1: panelGeometry(1),
    panelShadow: panelShadowGeometry(),
    cluster0: clusterGeometry(0),
    cluster1: clusterGeometry(1),
    shard: shardGeometry(),
    rock: rockGeometry(),
    arch: archGeometry(),
    cloud0: cloudGeometry(0),
    cloud1: cloudGeometry(1),
  };
  const pools = {
    panel: new SBandPool({
      name: 'chasm:panel',
      capacity: 360,
      behind: 40,
      lods: [
        { geometry: G.panel0, material: mat, until: 230 },
        { geometry: G.panel1, material: mat, until: 1100 },
      ],
    }),
    // shadow-only stand-ins (~140 triangles) for the gap wall panels: cornice and slab shadows
    // down the walls over the abyss. Not on the snow sections, where the low sun would put the
    // whole track in the walls' shadow.
    shade: new SBandPool({ name: 'chasm:shade', capacity: 200, behind: 40, lods: [], shadowProxy: { geometry: G.panelShadow, material: mat, until: 160 } }),
    cluster: new SBandPool({
      name: 'chasm:cluster',
      capacity: 900,
      behind: 40,
      lods: [
        { geometry: G.cluster0, material: mat, until: 170, castShadow: true },
        { geometry: G.cluster1, material: mat, until: 950 },
      ],
    }),
    shard: new SBandPool({ name: 'chasm:shard', capacity: 260, behind: 60, lods: [{ geometry: G.shard, material: mat, until: 1150 }] }),
    rock: new SBandPool({ name: 'chasm:rock', capacity: 360, behind: 40, lods: [{ geometry: G.rock, material: mat, until: 800 }] }),
    arch: new SBandPool({ name: 'chasm:arch', capacity: 16, behind: 40, lods: [{ geometry: G.arch, material: mat, until: 1150 }] }),
    abyss: new SBandPool({ name: 'chasm:abyss', capacity: 200, behind: 60, lods: [{ geometry: G.cluster1, material: mat, until: 1000 }] }),
    cloud: new SBandPool({
      name: 'chasm:cloud',
      capacity: 700,
      behind: 80,
      lods: [
        // clouds take no cast shadows: deep in the slot between the walls they would sit wholly
        // in the walls' shadow and read as flat indigo with lit pink puddles
        { geometry: G.cloud0, material: mat, until: 260, receiveShadow: false },
        { geometry: G.cloud1, material: mat, until: 1150, receiveShadow: false },
      ],
    }),
  };
  for (const p of Object.values(pools)) {
    // the kit's per-instance parameters ride in instanceColor (see chasm/material.js): create it
    // up front so every pool mesh compiles the same program variant from the first frame
    for (const l of [...p.lods, p.proxy].filter(Boolean)) {
      l.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(p.capacity * 3), 3);
      l.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    root.add(p.object);
  }

  let terrain = null;
  let env = null;
  const built = new Set();
  const queue = [];
  let jobRunning = false;
  let tierId = '';
  let camS = 0;
  const color = new THREE.Color();
  const mtx = new THREE.Matrix4();

  function makeEnv(T) {
    const ground = ctx.ground;
    const hm = ground && ground.hm && ground.hm.t === T ? ground.hm : null;
    return {
      T,
      hasHm: Boolean(hm),
      seed: (T.seed | 0) || 1,
      h: (s, u) => (ground && ground.heightAt ? ground.heightAt(s, u) : T.groundY(s, u)),
      deck: (s) => (typeof T.deckY === 'function' ? T.deckY(s, 0) : T.baseY(s) + T.crossOffset(s, 0)),
      w: (s) => (hm ? hm.weights(s)[2] : T.getBiomeInfo(s).biome.id === 'chasm' ? 1 : 0),
      riftAt: typeof T.riftAt === 'function' ? (s) => T.riftAt(s) : null,
      gap: (s) => {
        if (typeof T.voidDepth === 'function') return T.voidDepth(s, 0) > 0;
        if (hm) return hm.chasmDepth(s) > 0;
        const ci = T.getChasmInfo ? T.getChasmInfo(s) : null;
        return Boolean(ci && ci.inChasm);
      },
    };
  }

  function buildChunk(c) {
    const items = placeChunk(env, c);
    for (const it of items) {
      if (it.extra && tierId === 'low') continue; // r4 skyline crystals: not on low (tris)
      mtx.fromArray(it.e);
      color.setRGB(it.p[0], it.p[1], it.p[2]);
      pools[it.kind].add(it.s, mtx, color);
    }
    for (const p of Object.values(pools)) p.commit();
  }

  /** Chunks the kit wants around s (only where the chasm biome is). */
  function wanted(s, fn) {
    if (!env) return;
    const c0 = Math.floor((s - BEHIND) / CHUNK);
    const c1 = Math.floor((s + AHEAD) / CHUNK);
    for (let c = Math.max(0, c0); c <= c1; c++) {
      if (built.has(c)) continue;
      const sm = c * CHUNK + CHUNK * 0.5;
      if (env.w(c * CHUNK) < 0.3 && env.w(sm) < 0.3 && env.w(c * CHUNK + CHUNK) < 0.3) continue;
      fn(c);
    }
  }

  function runQueue() {
    if (jobRunning || !queue.length) return;
    jobRunning = true;
    const T0 = terrain;
    sliceJob(
      'chasm-kit',
      (function* () {
        while (queue.length) {
          const c = queue.shift();
          if (terrain !== T0) break;
          if (built.has(c)) continue;
          built.add(c);
          buildChunk(c);
          yield;
        }
      })()
    ).finally(() => {
      jobRunning = false;
    });
  }

  function prune(s) {
    const minS = s - BEHIND - CHUNK;
    for (const p of Object.values(pools)) p.pruneBefore(minS);
    for (const c of built) if ((c + 1) * CHUNK < minS) built.delete(c);
  }

  function applyTier() {
    const t = ctx.tier || { id: 'high' };
    const id = TIER[t.id] ? t.id : 'high';
    if (id === tierId) return;
    // the low tier drops the 'extra' items at build time: crossing it rebuilds what is built
    if (tierId && (tierId === 'low') !== (id === 'low')) {
      built.clear();
      queue.length = 0;
      for (const p of Object.values(pools)) p.clear();
    }
    tierId = id;
    const k = TIER[id];
    // LOD0 off: its band must be empty, including the 'behind' part (LOD1 then starts there)
    pools.panel.lods[0].until = k.panel[0] || -pools.panel.behind;
    pools.panel.lods[1].until = k.panel[1];
    pools.cluster.lods[0].until = k.cluster[0] || -pools.cluster.behind;
    pools.cluster.lods[1].until = k.cluster[1];
    // shadow[0]: panel shadow stand-in distance (0 = off), shadow[1]: cluster LOD0 casts
    pools.shade.proxy.until = k.shadow[0] || -pools.shade.behind;
    pools.cluster.lods[0].mesh.castShadow = k.shadow[1] > 0;
    pools.cloud.lods[0].until = k.cloud[0] || -pools.cloud.behind;
    pools.cloud.lods[1].until = k.cloud[1];
    pools.shard.lods[0].until = k.shard;
    pools.rock.lods[0].until = k.rock || -pools.rock.behind;
    pools.abyss.lods[0].until = k.abyss || -pools.abyss.behind;
    pools.arch.lods[0].until = k.arch || -pools.arch.behind;
    for (const p of Object.values(pools)) p._invalidate();
  }

  function updatePools() {
    for (const p of Object.values(pools)) p.update(camS);
  }

  return {
    id: 'chasm',
    root,
    setTerrain(T) {
      if (T === terrain) return;
      terrain = T;
      env = T ? makeEnv(T) : null;
      built.clear();
      queue.length = 0;
      for (const p of Object.values(pools)) p.clear();
    },
    update(game, dt) {
      if (game.terrain && game.terrain !== terrain) this.setTerrain(game.terrain);
      if (!env) return;
      // the terrain view may have been created after this kit (hm swaps with the seed)
      if (ctx.ground && ctx.ground.hm && ctx.ground.hm.t === terrain && !env.hasHm) {
        env = makeEnv(terrain);
      }
      const s = game.s;
      applyTier();
      prune(s);
      if (!dt) {
        // shot staging / teleports: build what is in range now
        wanted(s, (c) => {
          built.add(c);
          buildChunk(c);
        });
      } else {
        wanted(s, (c) => {
          if (!queue.includes(c)) queue.push(c);
        });
        runQueue();
      }
      if (!camS) camS = s;
      applyTier();
      updatePools();
    },
    frame(frame) {
      applyTier();
      if (frame && frame.cameraPos) camS = -frame.cameraPos.z;
      updatePools();
    },
    dispose() {
      ctx.scene.remove(root);
      for (const p of Object.values(pools)) p.dispose();
      for (const g of Object.values(G)) g.dispose();
    },
  };
}
