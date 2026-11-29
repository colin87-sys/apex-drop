// APEX DROP next — gameplay course features (owned by WS4).
//
// WS0 adapter: reuses the legacy MountainWorld feature builders (rails, kickers, star walls,
// rings, smash lane, pads, gates, arches, pickups, ...) with its terrain ribbon and scenery
// turned off, so the next backend is fully playable from day one. Its meshes are tagged
// 'legacyCourse' so the budget report shows what WS4 still has to replace. WS4 replaces
// feature types one by one with instanced next versions; keep the interface:
//   new NextCourse(ctx); setTerrain(terrain); update(game, dt); reset(game, bestDist)

import { MountainWorld } from '../../world.js';
import { adoptTree } from '../core/materials.js';

class LegacyCourse extends MountainWorld {
  _initTerrainRibbon() {}
  _updateTerrainRibbon() {}
  _syncScenery() {}
}

export class NextCourse {
  constructor(ctx) {
    this.ctx = ctx;
    this.legacy = null;
    this._frame = 0;
  }

  _ensure(terrain) {
    if (this.legacy) return;
    this.legacy = new LegacyCourse(this.ctx.scene, terrain);
    this.legacy.root.name = 'next:legacyCourse';
    this.legacy.root.userData.budget = 'legacyCourse';
  }

  setTerrain(terrain) {
    this._ensure(terrain);
    this.legacy.terrain = terrain;
  }

  reset(game, bestDist) {
    this._ensure(game.terrain);
    const w = this.legacy;
    w.terrain = game.terrain;
    for (const map of [w.featureMeshes, w.chasmMeshes, w.obstacleMeshes, w.pickupMeshes, w.slalomMeshes, w.miniKickerMeshes]) {
      for (const m of map.values()) w.root.remove(m);
      map.clear();
    }
    w.syncRecordArch(bestDist || 0);
  }

  update(game, dt) {
    this._ensure(game.terrain);
    this.legacy.update(game, dt);
    if ((this._frame++ & 15) === 0) adoptTree(this.legacy.root);
  }
}
