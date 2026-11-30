// Boss landmark: apex-tower (called with `this` = the BossScenery, like a method)
import * as THREE from 'three';
import { createBannerTexture } from '../../textures.js';
import { BOSS_KICKER, BOSS_PERCH, bossKick, bossPerchTop, bossPerchX, solveBossLaunch } from '../../../sim/boss.js';
import { BIOME_DESIGN } from '../../../sim/grammar.js';
import { JP, makeCherry, makeGatehouse, makePagoda, makeStoneLantern, makeTorii } from '../japan.js';
import { HERO_CLEAR, TIER_COLORS, loadLandmark, plankTexture, shared, smooth01 } from '../../bossScenery.js';

/** THE APEX DROP: a ring of light above the APEX zone and a tower on the take-off. */
export default function apex_tower(g, b, L) {
  const A = b.zones.APEX;
  const p = this.terrain.toWorld((A.s0 + A.s1) / 2, 0, 14);
  this._put(g, this.torus, this.mats.pink, p, 10, 10, 10);
  for (const u of [-14, 14]) this._post(g, L, -4, u, 22, 1.4, this.mats.pink);
}
