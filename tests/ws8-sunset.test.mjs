// WS8: the sunset stadium kit builds its pieces around the sunset forks and along the biome, keeps
// every prop off the course corridor (only the inflatable arch spans it, high overhead), stays
// inside its draw / triangle share, streams pieces out behind the camera and draws nothing away
// from the biome.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MountainTerrain } from '../src/sim/terrain.js';
import { CourseGenerator } from '../src/sim/course.js';
import { settle } from '../src/render/next/core/assets.js';
import { createKit } from '../src/render/next/biomes/sunset.js';

function setup(tierId = 'high') {
  const scene = new THREE.Scene();
  const ctx = { scene, tier: { id: tierId } };
  const kit = createKit(ctx);
  // (seed 7: this lap's sunset act runs the Stadium set piece)
  const terrain = new MountainTerrain(7);
  const course = new CourseGenerator(terrain, 7);
  kit.setTerrain(terrain);
  return { scene, kit, terrain, course };
}

async function ride(env, s) {
  const { kit, terrain, course } = env;
  course.update(s);
  const game = { s, terrain, course, time: 3 };
  kit.update(game, 0);
  await settle(20000);
  kit.update(game, 0);
  await settle(20000);
  kit.frame({ cameraPos: new THREE.Vector3(terrain.centerX(s - 8), 0, -(s - 8)), time: 3 });
}

function drawStats(scene) {
  let draws = 0;
  let tris = 0;
  let casters = 0;
  scene.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    let n;
    if (o.isInstancedMesh) {
      if (!o.count) return;
      const g = o.geometry;
      n = ((g.index ? g.index.count : g.attributes.position.count) / 3) * o.count;
    } else {
      const g = o.geometry;
      n = g.drawRange.count === Infinity ? (g.index ? g.index.count : g.attributes.position.count) / 3 : g.drawRange.count / 3;
    }
    if (!n) return;
    if (o.userData.shadowOnly) {
      casters++;
      return;
    }
    draws++;
    tris += n;
    if (o.castShadow) casters++;
  });
  return { draws, tris, casters };
}

test('stadium builds around the sunset fork and stays off the corridor', async () => {
  const env = setup('high');
  await ride(env, 3600); // (was 2700: the 1120 m biomes, plans/course-pacing)
  const { pieces, layers, pools } = env.kit._debug();
  assert.ok([...pieces.keys()].some((k) => k.startsWith('f')), 'a stadium piece was built');
  assert.ok([...pieces.keys()].some((k) => k.startsWith('c')), 'a scatter chunk was built');
  assert.ok(pools.crowd.count > 300, `crowd instances (${pools.crowd.count})`);
  assert.ok(pools.pine.count > 50, `pines (${pools.pine.count})`);
  assert.ok(pools.flag.count > 10, `flags (${pools.flag.count})`);
  // corridor check on the merged lit layer: anything inside the lip must be high overhead
  const T = env.terrain;
  const g = layers.lit.geometry;
  const P = g.attributes.position.array;
  const I = g.index.array;
  const { start, count } = g.drawRange;
  let checked = 0;
  for (let k = start; k < start + count; k++) {
    const v = I[k];
    const x = P[v * 3];
    const y = P[v * 3 + 1];
    const s = -P[v * 3 + 2];
    const u = x - T.centerX(s);
    if (Math.abs(u) < 18.4) {
      const gy = T.groundY(s, u);
      assert.ok(y > gy + 9.5, `prop vertex inside the corridor at s=${s.toFixed(1)} u=${u.toFixed(1)} y=${(y - gy).toFixed(1)}`);
    }
    checked++;
  }
  assert.ok(checked > 1000);
  for (const pool of [pools.pine, pools.flag, pools.crowd]) {
    for (let i = 0; i < pool.count; i++) {
      const x = pool._m[i * 16 + 12];
      const s = -pool._m[i * 16 + 14];
      assert.ok(Math.abs(x - T.centerX(s)) > 18.4, `${pool.name} instance inside the corridor`);
    }
  }
});

test('draw calls and triangles per tier', async () => {
  const lim = { high: [6, 400000], medium: [6, 160000], low: [5, 38000] };
  for (const tier of ['high', 'medium', 'low']) {
    const env = setup(tier);
    await ride(env, 3600); // (was 2700: the 1120 m biomes, plans/course-pacing)
    const st = drawStats(env.scene);
    assert.ok(st.draws <= lim[tier][0], `${tier}: ${st.draws} main draws`);
    assert.ok(st.tris <= lim[tier][1], `${tier}: ${Math.round(st.tris / 1000)}k main triangles`);
    if (tier === 'low') assert.equal(st.casters, 0, 'low casts no kit shadows');
    assert.ok(st.casters <= (tier === 'high' ? 2 : 1), `${tier}: ${st.casters} shadow casters`);
    console.log(`  ${tier}: ${st.draws} draws, ${Math.round(st.tris / 1000)}k tris, ${st.casters} casters`);
  }
});

test('pieces stream out behind and nothing draws away from the biome', async () => {
  const env = setup('high');
  await ride(env, 3600); // (was 2700: the 1120 m biomes, plans/course-pacing)
  await ride(env, 4667); // alpine of the next cycle (was 3500)
  const { pieces } = env.kit._debug();
  assert.equal(pieces.size, 0);
  assert.equal(drawStats(env.scene).draws, 0);
});
