// Boss landmark: canyon-gap (called with `this` = the BossScenery, like a method)
import * as THREE from 'three';
import { createBannerTexture } from '../../textures.js';
import { BOSS_KICKER, BOSS_PERCH, bossKick, bossPerchTop, bossPerchX, solveBossLaunch } from '../../../sim/boss.js';
import { BIOME_DESIGN } from '../../../sim/grammar.js';
import { JP, makeCherry, makeGatehouse, makePagoda, makeStoneLantern, makeTorii } from '../japan.js';
import { HERO_CLEAR, TIER_COLORS, loadLandmark, plankTexture, shared, smooth01 } from '../../bossScenery.js';

/**
 * CANYON GAP: the terrain itself is cut away (planner), so this adds rock fins rising out of
 * the gap, rocky rims either side and a red MAKE IT line on the far rim.
 */
export default function canyon_gap(g, b, L) {
  const gap = b.gap;
  if (!gap) return;
  const t = this.terrain;
  // Fins standing in the gap, tops well below the lip so the drop reads under you
  const fins = [[0.3, -11, 0.55], [0.5, 9, 0.7], [0.72, -4, 0.62], [0.42, 22, 0.8], [0.6, -24, 0.85]];
  for (const [k, u, top] of fins) {
    const x = gap.x0 + (gap.x1 - gap.x0) * k;
    const s = b.lipS + x;
    const floorY = t.groundY(s, u);
    const lipLine = L(x, u, 0).y;
    const topY = floorY + (lipLine - floorY) * top;
    const h = Math.max(4, topY - floorY);
    const w = 5 + Math.abs(u) * 0.2;
    const p = new THREE.Vector3(t.centerX(s) + u, floorY + h / 2, -s);
    const m = this._put(g, this.cyl, (Math.abs(u) | 0) % 2 ? this.mats.rock : this.mats.rockDark, p, w, h, w * 1.4);
    m.rotation.y = u * 0.07;
  }
  // Rim boulders along both edges of the cut
  for (const x of [gap.x0 - 2, gap.x1 + 2]) {
    for (let u = -26; u <= 26; u += 6.5) {
      const p = t.toWorld(b.lipS + x, u, 0.8);
      this._put(g, this.sphere, (u / 6.5) % 2 ? this.mats.rock : this.mats.rockDark, p, 4.5, 2.6, 3.5);
    }
  }
  // The hero: a natural rock arch spanning the canyon, its crown just under your wheels
  const hero = this._hero(b);
  const hs = b.lipS + hero.x;
  const crown = L(hero.x, 0, hero.top).y;
  const floor = t.groundY(hs, 0);
  const span = 34;
  const H = crown - floor;
  const hc = t.toWorld(hs, 0, 0);
  const arch = this._put(g, this.torus, this.mats.rock, new THREE.Vector3(hc.x, floor, hc.z), span, H, 110);
  arch.castShadow = false;
  // Thicken the crown and the legs so it reads as rock, not a ring
  this._put(g, this.box, this.mats.rockDark, new THREE.Vector3(hc.x, crown - 2.5, hc.z), 18, 5, 9);
  for (const side of [-1, 1]) this._put(g, this.box, this.mats.rockDark, new THREE.Vector3(hc.x + side * span, floor + H * 0.35, hc.z), 9, H * 0.7, 10);
  this._pylons(g, b, L, hero, 36, 30, 9, this.mats.rockDark, this.mats.rock);
  // MAKE IT line just past the far rim
  const far = t.toWorld(b.lipS + gap.x1 + 3, 0, 0.25);
  this._put(g, this.box, this.mats.chair, far, 26, 0.4, 1.4);
}
