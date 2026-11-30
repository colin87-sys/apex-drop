// Boss landmark: grandstand (called with `this` = the BossScenery, like a method)
import * as THREE from 'three';
import { createBannerTexture } from '../../textures.js';
import { BOSS_KICKER, BOSS_PERCH, bossKick, bossPerchTop, bossPerchX, solveBossLaunch } from '../../../sim/boss.js';
import { BIOME_DESIGN } from '../../../sim/grammar.js';
import { JP, makeCherry, makeGatehouse, makePagoda, makeStoneLantern, makeTorii } from '../japan.js';
import { HERO_CLEAR, TIER_COLORS, loadLandmark, plankTexture, shared, smooth01 } from '../../bossScenery.js';

/** STADIUM BOOTER: grandstands either side of the landing, facing it. */
export default function grandstand(g, b, L) {
  const P = b.zones.PRO;
  for (const side of [-1, 1]) {
    for (let r = 0; r < 4; r++) {
      const u = side * (18 + r * 2.4);
      const p = this.terrain.toWorld(P.s0 + 10, u, 0);
      const h = 2 + r * 2.2;
      this._put(g, this.box, this.mats.stand, new THREE.Vector3(p.x, p.y + h / 2, p.z), 2.4, h, 60);
      this._put(g, this.box, this.mats.crowd, new THREE.Vector3(p.x, p.y + h + 0.5, p.z), 1.6, 1, 58);
    }
  }
}
