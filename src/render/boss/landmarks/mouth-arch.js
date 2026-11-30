// Boss landmark: mouth-arch (called with `this` = the BossScenery, like a method)
import * as THREE from 'three';
import { createBannerTexture } from '../../textures.js';
import { BOSS_KICKER, BOSS_PERCH, bossKick, bossPerchTop, bossPerchX, solveBossLaunch } from '../../../sim/boss.js';
import { BIOME_DESIGN } from '../../../sim/grammar.js';
import { JP, makeCherry, makeGatehouse, makePagoda, makeStoneLantern, makeTorii } from '../japan.js';
import { HERO_CLEAR, TIER_COLORS, loadLandmark, plankTexture, shared, smooth01 } from '../../bossScenery.js';

/** THE MOUTH: a huge rock arch over the landing. */
export default function mouth_arch(g, b, L) {
  const P = b.zones.PRO;
  const p = this.terrain.toWorld(P.s0, 0, 0);
  const r = 26;
  const m = this._put(g, this.torus, this.mats.rockDark, new THREE.Vector3(p.x, p.y + 6, p.z), r, r, r * 1.5);
  m.scale.set(r, r, 40);
}
