// APEX DROP next — remote riders at scale (owned by WS9).
//
// WS0 adapter: the legacy RivalPackView, tagged 'legacyRiders'. WS9 replaces it with the
// T1/T2/T3 tiered renderer from PLAN.md section 6; keep the interface:
//   new NextRiders(ctx); update(game, dt)

import { RivalPackView } from '../../rivals.js';
import { adoptTree } from '../core/materials.js';

export class NextRiders {
  constructor(ctx) {
    this.view = new RivalPackView(ctx.scene);
    this.view.root.name = 'next:legacyRiders';
    this.view.root.userData.budget = 'legacyRiders';
    this._frame = 0;
  }

  update(game, dt) {
    this.view.update(game, dt);
    if ((this._frame++ & 31) === 0) adoptTree(this.view.root);
  }
}
