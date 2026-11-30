// Boss landmark: galleon (called with `this` = the BossScenery, like a method)
import * as THREE from 'three';
import { createBannerTexture } from '../../textures.js';
import { BOSS_KICKER, BOSS_PERCH, bossKick, bossPerchTop, bossPerchX, solveBossLaunch } from '../../../sim/boss.js';
import { BIOME_DESIGN } from '../../../sim/grammar.js';
import { JP, makeCherry, makeGatehouse, makePagoda, makeStoneLantern, makeTorii } from '../japan.js';
import { HERO_CLEAR, TIER_COLORS, loadLandmark, plankTexture, shared, smooth01 } from '../../bossScenery.js';

/** BROADSIDE: a galleon wedged across the canyon gap; you fly between its masts as it fires a broadside. */
export default function galleon(g, b, L) {
  const gap = b.gap;
  if (!gap) return;
  const t = this.terrain;
  const hero = this._hero(b);
  const xa = hero.x;
  const nest = L(xa, 0, hero.top).y; // the main mast's crow's nest: the hero top
  const deckY = nest - 30;
  const c = t.toWorld(b.lipS + xa, 0, 0);
  const len = 76;
  // Hull across the line (along u), deck, bow, stern castle
  this._put(g, this.box, this.mats.hull, new THREE.Vector3(c.x, deckY - 7, c.z), len, 14, 16);
  this._put(g, this.box, this.mats.wood, new THREE.Vector3(c.x, deckY + 0.2, c.z), len - 2, 0.5, 15);
  const bow = this._put(g, this.cone, this.mats.hull, new THREE.Vector3(c.x + len / 2 + 6, deckY - 6, c.z), 16, 14, 14);
  bow.rotation.z = -Math.PI / 2;
  this._put(g, this.box, this.mats.hull, new THREE.Vector3(c.x - len / 2 + 6, deckY + 4, c.z), 12, 8, 16);
  // Masts: the main mast on the centreline, its crow's nest right under you; fore and mizzen
  // masts either side stand taller, so you thread between them over the nest
  this._put(g, this.cyl, this.mats.wood, new THREE.Vector3(c.x, nest - 1.4, c.z), 4, 1.6, 4);
  for (const u of [0, -22, 22]) {
    const topY = u === 0 ? nest - 2 : nest + 24;
    const p = new THREE.Vector3(c.x + u, (deckY + topY) / 2, c.z);
    this._put(g, this.cyl, this.mats.wood, p, 0.9, topY - deckY, 0.9);
    for (const k of [0.45, 0.75]) {
      const y = deckY + (topY - deckY) * k;
      const sail = this._put(g, this.box, this.mats.sail, new THREE.Vector3(c.x + u, y, c.z + 0.8), 0.15, (topY - deckY) * 0.24, 12);
      sail.rotation.y = 0.12;
    }
    this._put(g, this.box, this.mats.stage, new THREE.Vector3(c.x + u, topY + 1.2, c.z), 0.05, 2, 3);
  }
  // Cannons along both sides and smoke puffs for the broadside
  const puffs = [];
  for (const dz of [-8.5, 8.5]) {
    for (let i = 0; i < 9; i++) {
      const u = -len / 2 + 8 + i * ((len - 16) / 8);
      const m = this._put(g, this.cyl, this.mats.cannon, new THREE.Vector3(c.x + u, deckY - 3, c.z + dz), 1, 3, 1);
      m.rotation.x = Math.PI / 2;
      const puff = this._put(g, this.sphere, this.mats.smoke, new THREE.Vector3(c.x + u, deckY - 3, c.z + dz * 1.4), 0.01, 0.01, 0.01);
      puff.castShadow = false;
      puffs.push({ m: puff, i, dz });
    }
  }
  g.userData.anim = (u) => {
    const T = u.showT;
    if (T === undefined || T < 0) return;
    for (const p of puffs) {
      const k = T - p.i * 0.08;
      const r = k > 0 ? Math.min(9, k * 14) : 0.01;
      p.m.scale.set(r, r, r);
      p.m.position.z = c.z + p.dz * 1.4 + Math.sign(p.dz) * Math.max(0, k) * 6;
      p.m.position.y = deckY - 3 + Math.max(0, k) * 3;
    }
    if (T > 5) {
      for (const p of puffs) p.m.scale.set(0.01, 0.01, 0.01);
      u.showT = -1;
    }
  };
}
