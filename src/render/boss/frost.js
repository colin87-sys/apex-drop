// APEX DROP — boss jump kit for Frost Park (LIFT GAP, BREACH, THE GIANT'S BOARD).
// This arena's materials live here, not in the BossScenery constructor
// (plans/boss-jumps/briefs/00-shared-prep.md P4). Builders here are called with `this` = the
// BossScenery, like its methods.

import * as THREE from 'three';

/** Frost Park materials. */
export const FROST = {};

/** BIG FROST: a giant snowman-ish statue beside the landing. */
export function frostPlaceholder(g, base, scale) {
  const parts = [
    [0, 6, 12],
    [0, 15, 9],
    [0, 22.5, 6.5],
  ];
  for (const [, y, d] of parts) this._put(g, this.sphere, this.mats.frost, new THREE.Vector3(base.x, base.y + y * scale, base.z), d * scale, d * scale, d * scale);
  this._put(g, this.box, this.mats.gold, new THREE.Vector3(base.x, base.y + 26.5 * scale, base.z), 6 * scale, 0.8 * scale, 6 * scale);
}
