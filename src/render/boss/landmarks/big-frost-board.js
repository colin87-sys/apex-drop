// Boss landmark: big-frost-board (called with `this` = the BossScenery, like a method)
import * as THREE from 'three';
import { createBannerTexture } from '../../textures.js';
import { BOSS_KICKER, BOSS_PERCH, bossKick, bossPerchTop, bossPerchX, solveBossLaunch } from '../../../sim/boss.js';
import { BIOME_DESIGN } from '../../../sim/grammar.js';
import { JP, makeCherry, makeGatehouse, makePagoda, makeStoneLantern, makeTorii } from '../japan.js';
import { HERO_CLEAR, TIER_COLORS, loadLandmark, plankTexture, shared, smooth01 } from '../../bossScenery.js';

/** THE GIANT'S BOARD: Big Frost holds his snowboard out over the LEGEND zone, lined with boost pads. */
export default function big_frost_board(g, b, L, slope) {
  const Lz = b.zones.LEGEND;
  // Big Frost stands on the centreline, his gold cap the hero top: you clear his head
  const hero = this._hero(b);
  const p = this.terrain.toWorld(b.lipS + hero.x, 0, 0);
  const capY = L(hero.x, 0, hero.top).y;
  this._frost(g, p, Math.max(1, (capY - p.y) / 26.9));
  this._pylons(g, b, L, hero, 30, 26, 6, this.mats.frost, this.mats.snow);
  const mid = (Lz.s0 + Lz.s1) / 2;
  const top = this.terrain.toWorld(mid, 0, 1.2);
  this._put(g, this.box, this.mats.gold, top, 9, 0.6, Lz.s1 - Lz.s0 + 8, slope * 0.6);
  for (let i = 0; i < 3; i++) {
    const s = Lz.s0 + 4 + i * ((Lz.s1 - Lz.s0 - 8) / 2);
    this._put(g, this.box, this.mats.pink, this.terrain.toWorld(s, 0, 1.6), 5, 0.2, 3, slope * 0.6);
  }
}
