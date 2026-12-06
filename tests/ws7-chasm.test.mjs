// WS7: ice chasm kit — scenery stays off the corridor, geometry is sane, draws stay per tier.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MountainTerrain } from '../src/sim/terrain.js';
import { TRACK } from '../src/sim/constants.js';
import { HeightModel } from '../src/render/next/terrain/heights.js';
import { TIERS } from '../src/render/next/core/quality.js';
import { placeChunk, CHUNK, CLEAR_U, CLOUD_TOP, CLOUD_TOP_CLEAR } from '../src/render/next/biomes/chasm/place.js';
import { panelGeometry, clusterGeometry, shardGeometry, rockGeometry, archGeometry, cloudGeometry, ARCH } from '../src/render/next/biomes/chasm/geo.js';
import { createKit } from '../src/render/next/biomes/chasm.js';

const CHASM0 = TRACK.biomeLength * 2;

function envFor(t) {
  const hm = new HeightModel(t);
  return {
    hm,
    env: {
      T: t,
      seed: t.seed || 1,
      h: (s, u) => hm.heightAt(s, u),
      deck: (s) => t.baseY(s) + t.crossOffset(s, 0),
      w: (s) => hm.weights(s)[2],
      // as the kit's runtime env (chasm.js makeEnv): the Rift's void is the gap, its arch is the sim's
      riftAt: typeof t.riftAt === 'function' ? (s) => t.riftAt(s) : null,
      gap: (s) => (typeof t.voidDepth === 'function' ? t.voidDepth(s, 0) > 0 : hm.chasmDepth(s) > 0),
    },
  };
}

test('chasm kit placement keeps every prop off the corridor (and abyss crystals far below it)', () => {
  for (const seed of [229, 7]) {
    const t = new MountainTerrain(seed);
    const { env } = envFor(t);
    const counts = {};
    const p = new THREE.Vector3();
    for (let c = Math.floor(CHASM0 / CHUNK); c < Math.ceil((CHASM0 + TRACK.biomeLength) / CHUNK); c++) {
      for (const it of placeChunk(env, c)) {
        counts[it.kind] = (counts[it.kind] || 0) + 1;
        p.set(it.e[12], it.e[13], it.e[14]);
        assert.ok(Number.isFinite(p.x + p.y + p.z), 'finite position');
        assert.ok(Math.abs(-p.z - it.s) < 1e-3, 'instance key s matches its position');
        const u = p.x - t.centerX(it.s);
        if (it.kind === 'arch') {
          const r = env.riftAt && env.riftAt(it.s);
          if (r && r.arch) {
            // the Rift arch is the sim's: drawn over its collision span, crown just over its underside
            const a = r.arch;
            assert.ok(it.s >= a.s0 && it.s <= a.s1, `rift arch at s ${it.s} off the sim arch ${a.s0}..${a.s1}`);
            const under = t.deckY(it.s, r.uc) + a.bottom;
            assert.ok(p.y >= under && p.y < under + 16, `rift arch crown ${(p.y - under).toFixed(1)} m over the sim underside`);
            continue;
          }
          // overhead: the arch underside over the corridor (|u| <= 16.5) stays far above the rings
          const sx = Math.hypot(it.e[0], it.e[1], it.e[2]);
          assert.ok(p.y + ARCH.under(16.5 / sx) > env.deck(it.s) + 28, `arch too low at s ${it.s}`);
          continue;
        }
        if (it.kind === 'cloud' && Math.abs(u) < CLEAR_U + 20) {
          // under the corridor: cloud tops stay well below the deck
          const sy = Math.hypot(it.e[4], it.e[5], it.e[6]);
          assert.ok(p.y + CLOUD_TOP * sy < env.deck(it.s) - CLOUD_TOP_CLEAR + 1e-6, `cloud top too high at s ${it.s}`);
          continue;
        }
        if (it.kind === 'shade') continue; // shadow-only twin of a gap panel
        if (it.kind === 'abyss' && Math.abs(u) < CLEAR_U + 8) {
          // under the corridor: the crystal top (cluster ~8.8 m x scale) stays deep in the trench
          const sc = Math.hypot(it.e[4], it.e[5], it.e[6]);
          assert.ok(p.y + 9 * sc < env.deck(it.s) - 15, `abyss crystal top too high at s ${it.s}`);
          continue;
        }
        assert.ok(Math.abs(u) >= CLEAR_U, `${it.kind} at s ${it.s.toFixed(1)} u ${u.toFixed(1)} is inside the corridor`);
      }
    }
    for (const k of ['panel', 'cluster', 'shard', 'rock', 'abyss', 'arch', 'cloud']) assert.ok((counts[k] || 0) >= (k === 'arch' ? 2 : 4), `seed ${seed}: some ${k} (${counts[k] || 0})`);
  }
});

test('chasm kit placement is deterministic per seed and chunk', () => {
  const a = envFor(new MountainTerrain(229)).env;
  const b = envFor(new MountainTerrain(229)).env;
  const c = Math.floor((CHASM0 + 300) / CHUNK);
  assert.deepEqual(placeChunk(a, c), placeChunk(b, c));
});

test('chasm kit geometries: finite, unit normals, modest triangle counts', () => {
  const caps = { panel0: 900, panel1: 260, cluster0: 400, cluster1: 200, shard: 300, rock: 200, arch: 1300, cloud0: 1000, cloud1: 320 };
  const geos = { panel0: panelGeometry(0), panel1: panelGeometry(1), cluster0: clusterGeometry(0), cluster1: clusterGeometry(1), shard: shardGeometry(), rock: rockGeometry(), arch: archGeometry(), cloud0: cloudGeometry(0), cloud1: cloudGeometry(1) };
  for (const [k, g] of Object.entries(geos)) {
    const tris = g.attributes.position.count / 3;
    assert.ok(tris > 10 && tris <= caps[k], `${k}: ${tris} tris`);
    const n = g.attributes.normal;
    for (let i = 0; i < n.count; i++) {
      const l = Math.hypot(n.getX(i), n.getY(i), n.getZ(i));
      assert.ok(Math.abs(l - 1) < 1e-3, `${k} normal ${i}`);
    }
    assert.ok(g.attributes.aKit && g.attributes.uv && g.attributes.color);
  }
});

test('chasm kit streams in and stays within its per-tier draw allowance', () => {
  const t = new MountainTerrain(229);
  const { hm } = envFor(t);
  for (const [tier, maxMain, maxShadowMeshes] of [
    ['high', 12, 2],
    ['medium', 8, 1],
    ['low', 5, 0],
  ]) {
    const scene = new THREE.Scene();
    const ctx = { scene, tier: TIERS[tier], ground: { hm, heightAt: (s, u) => hm.heightAt(s, u) } };
    const kit = createKit(ctx);
    kit.setTerrain(t);
    const s = CHASM0 + 170;
    kit.update({ s, terrain: t }, 0);
    kit.frame({ cameraPos: new THREE.Vector3(0, 0, -(s - 6)) });
    let main = 0;
    let casters = 0;
    let tris = 0;
    kit.root.traverse((o) => {
      if (!o.isInstancedMesh || !o.visible || o.count === 0) return;
      if (!o.userData.shadowOnly) main++;
      if (o.castShadow) casters++;
      tris += (o.geometry.attributes.position.count / 3) * o.count;
    });
    assert.ok(main > 2 && main <= maxMain, `${tier}: ${main} draws`);
    assert.ok(casters <= maxShadowMeshes, `${tier}: ${casters} shadow casters`);
    if (tier === 'low') assert.ok(tris < 40000, `low: ${tris} tris`);
    // (plans/course-pacing Phase B: the 1150 m window now also holds the chasm biome's 330 m
    // post-Out deck, about +10 % of props; was < 140000)
    if (tier === 'medium') assert.ok(tris < 150000, `medium: ${tris} tris`);
    kit.dispose();
  }
});
