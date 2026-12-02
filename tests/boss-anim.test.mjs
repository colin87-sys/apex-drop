// Boss jumps: every landmark's animation runs a whole ride without throwing (headless, GLBs not
// loaded): the run-in on the ground, the flight over the lip, the landing, a bail on the ice.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../tools/boss/headless.mjs';
import * as THREE from 'three';
import { MountainTerrain } from '../src/sim/terrain.js';
import { BossScenery } from '../src/render/bossScenery.js';

test('boss-anim: every landmark animates through a ride without throwing', () => {
  const t = new MountainTerrain(1337, { boss: true });
  const sc = new BossScenery(new THREE.Group(), t);
  const seen = [];
  for (let lap = 0; lap < 3; lap++) {
    for (const b of t.planner.plan(lap).bossJumps) {
      const g = sc._build(b);
      sc.meshes.clear();
      sc.meshes.set(b.id, g);
      const game = { s: b.windupS - 60, u: 0, h: 0, vy: 0, speed: 32, mode: 'ground', airT: 0, bossAir: null, lastBoss: null, terrain: t };
      const dt = 1 / 30;
      for (let i = 0; game.s < b.lipS + 320; i++) {
        game.s += game.speed * dt;
        const air = game.s > b.lipS && game.s < b.lipS + 180;
        game.mode = air ? 'air' : 'ground';
        game.bossAir = air ? { boss: b, T: 4 } : null;
        game.airT = air ? game.airT + dt : 0;
        game.h = air ? 12 : 0;
        if (!air && game.s > b.lipS && !game.lastBoss) game.lastBoss = { n: b.n, tier: 'PRO', x: 160, fell: b.n === 5 };
        try {
          sc.update(game, dt);
        } catch (e) {
          assert.fail(`#${b.n} at x ${(game.s - b.lipS).toFixed(0)} (${game.mode}): ${e.message}`);
        }
      }
      seen.push(b.n);
    }
  }
  assert.ok(seen.length >= 9, `rode ${seen.join(',')}`);
});
