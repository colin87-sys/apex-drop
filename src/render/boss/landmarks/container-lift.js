// Boss landmark: container-lift (called with `this` = the BossScenery, like a method)
import * as THREE from 'three';
import { createBannerTexture } from '../../textures.js';
import { BOSS_KICKER, BOSS_PERCH, bossKick, bossPerchTop, bossPerchX, solveBossLaunch } from '../../../sim/boss.js';
import { BIOME_DESIGN } from '../../../sim/grammar.js';
import { JP, makeCherry, makeGatehouse, makePagoda, makeStoneLantern, makeTorii } from '../japan.js';
import { HERO_CLEAR, TIER_COLORS, loadLandmark, plankTexture, shared, smooth01 } from '../../bossScenery.js';

/** SKYHOOK: a container hung under two helicopters, its top 3 m above the lip, 70 m out. */
export default function container_lift(g, b, L) {
  const x = 70;
  this._put(g, this.box, this.mats.container, L(x, 0, 0.5), 12, 5, 2.6);
  for (const u of [-16, 16]) {
    const h = L(x, u, 24);
    this._put(g, this.sphere, this.mats.heli, h, 4, 3, 8);
    this._put(g, this.box, this.mats.heli, new THREE.Vector3(h.x, h.y + 2, h.z), 14, 0.15, 0.6);
    const c = L(x, u * 0.4, 3);
    const mid = h.clone().add(c).multiplyScalar(0.5);
    const line = this._put(g, this.box, this.mats.cable, mid, 0.1, h.distanceTo(c), 0.1);
    line.rotation.z = Math.atan2(h.x - c.x, h.y - c.y) * -1;
  }
}
