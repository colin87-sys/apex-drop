// APEX DROP next — remote riders at scale (owned by WS9).
//
// WS0 adapter: the legacy RivalPackView, tagged 'legacyRiders'. WS9 replaces it with the
// T1/T2/T3 tiered renderer from PLAN.md section 6; keep the interface:
//   new NextRiders(ctx); update(game, dt)
//
// Phone budget for ?anim=2 (remembered from the /anim/ preview, so it is on for anyone who has
// opened that page): the view swaps up to 6 of its 8 hero bots for full toy riders, each ~30k
// triangles with shadow casting, added straight to the scene. That was ~200k triangles and ~70
// draws on the low tier. Per tier this caps how many stay toy riders (the rest show the view's
// own procedural body, which it poses every frame anyway) and turns their shadow casting off
// below high. Their roots are tagged 'remoteToy' for the budget overlay.

import { RivalPackView } from '../../rivals.js';
import { adoptTree } from '../core/materials.js';

const TOY_HEROES = { high: 6, medium: 3, low: 2 };

export class NextRiders {
  constructor(ctx) {
    this.ctx = ctx;
    this.view = new RivalPackView(ctx.scene);
    this.view.root.name = 'next:legacyRiders';
    this.view.root.userData.budget = 'legacyRiders';
    this._frame = 0;
  }

  update(game, dt) {
    this.view.update(game, dt);
    if ((this._frame & 31) === 0) adoptTree(this.view.root);
    this._capToyHeroes();
    this._frame++;
  }

  _capToyHeroes() {
    const heroes = this.view.animHeroes;
    if (!heroes || !heroes.length) return;
    const tier = this.ctx.scaler ? this.ctx.scaler.tier : this.ctx.tier || {};
    const id = tier.id || 'high';
    const max = TOY_HEROES[id] ?? 6;
    const cast = id === 'high';
    for (let i = 0; i < heroes.length; i++) {
      const hero = heroes[i];
      if (!hero) continue;
      const root = hero.rig.root;
      root.userData.budget = 'remoteToy';
      if ((this._frame & 31) === 0) adoptTree(root); // same toon materials as the local rider
      if (!root.visible) continue;
      if (i >= max) {
        // past the cap: the procedural body the view keeps posed stands in
        root.visible = false;
        const unit = this.view.pool[i];
        if (unit && unit.rotPivot) unit.rotPivot.visible = true;
        continue;
      }
      // parts load asynchronously and outfit swaps replace meshes: re-apply every 16 frames
      if ((this._frame & 15) === i % 16) {
        root.traverse((o) => {
          if (o.isMesh || o.isSkinnedMesh) o.castShadow = cast;
        });
      }
    }
  }
}
