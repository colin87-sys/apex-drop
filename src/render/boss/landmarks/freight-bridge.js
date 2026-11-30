// Boss landmark: freight-bridge (called with `this` = the BossScenery, like a method)
import * as THREE from 'three';
import { createBannerTexture } from '../../textures.js';
import { BOSS_KICKER, BOSS_PERCH, bossKick, bossPerchTop, bossPerchX, solveBossLaunch } from '../../../sim/boss.js';
import { BIOME_DESIGN } from '../../../sim/grammar.js';
import { JP, makeCherry, makeGatehouse, makePagoda, makeStoneLantern, makeTorii } from '../japan.js';
import { HERO_CLEAR, TIER_COLORS, loadLandmark, plankTexture, shared, smooth01 } from '../../bossScenery.js';

/** FREIGHT GAP: a freight train on a trestle crossing 40 m out, roof 2.5 m above the lip. */
export default function freight_bridge(g, b, L) {
  // A truss viaduct across the canyon; the train's roof is the hero top, right under you
  const hero = this._hero(b);
  const x = hero.x;
  const roof = hero.top;
  const deck = roof - 4.6;
  this._put(g, this.box, this.mats.steel, L(x, 0, deck - 0.6), 120, 1.4, 6);
  for (let u = -54; u <= 54; u += 12) this._post(g, L, x, u, deck - 1.2, 2.2, this.mats.steel);
  for (const dz of [-3, 3]) for (let u = -54; u < 54; u += 12) {
    const a = L(x + dz * 0.01, u, deck - 1.3);
    const c = L(x + dz * 0.01, u + 12, deck - 9);
    a.z += dz;
    c.z += dz;
    this._beam(g, a, c, 0.4, 0.4, this.mats.steel);
  }
  // Signal gantries either side, tall enough to read over the kicker on the windup
  for (const u of [-14, 14]) {
    this._post(g, L, x - 4, u, roof + 26, 1.2, this.mats.steel);
    this._put(g, this.sphere, this.mats.chair, L(x - 4, u, roof + 26.5), 2.4, 2.4, 2.4);
  }
  for (let i = 0; i < 4; i++) {
    const u = -27 + i * 18;
    this._put(g, this.box, this.mats.train, L(x, u, roof - 2.1), 16, 3.8, 3.4);
    this._put(g, this.box, this.mats.trainRoof, L(x, u, roof - 0.1), 16, 0.3, 3.4);
  }
}
