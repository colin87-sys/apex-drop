// APEX DROP boss jumps: draw-call stats per jump, built headless (GLB heroes not loaded).
// Run: node tools/boss/scenery-stats.mjs [--seed 1337] [--nobake]
// Prints BossScenery.stats for every built jump: meshes, static meshes (the budget is 40, PLAN 12),
// shadow casters, materials and triangles. In the game, ?log=1 prints the same once per jump.
import './headless.mjs';
import * as THREE from 'three';
import { MountainTerrain } from '../../src/sim/terrain.js';
import { BossScenery } from '../../src/render/bossScenery.js';

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] ?? true : def;
};

export function jumpStats(seed = 1337, bake = true) {
  const t = new MountainTerrain(seed, { boss: true });
  const sc = new BossScenery(new THREE.Group(), t);
  if (!bake) sc._bake = () => {};
  const out = [];
  for (let lap = 0; lap < 3; lap++) {
    for (const b of t.planner.plan(lap).bossJumps) {
      const g = sc._build(b);
      out.push({ n: b.n, name: b.name, ...BossScenery.count(g) });
    }
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const rows = jumpStats(Number(arg('seed', 1337)), !process.argv.includes('--nobake'));
  console.log('| # | Jump | Meshes | Static | Shadow casters | Materials | Triangles |');
  console.log('|---|---|---|---|---|---|---|');
  for (const r of rows) console.log(`| ${r.n} | ${r.name} | ${r.meshes} | ${r.static} | ${r.shadowCasters} | ${r.materials} | ${r.triangles} |`);
}
