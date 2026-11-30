// Boss landmark: chairlift (called with `this` = the BossScenery, like a method)
import * as THREE from 'three';
import { createBannerTexture } from '../../textures.js';
import { BOSS_KICKER, BOSS_PERCH, bossKick, bossPerchTop, bossPerchX, solveBossLaunch } from '../../../sim/boss.js';
import { BIOME_DESIGN } from '../../../sim/grammar.js';
import { JP, makeCherry, makeGatehouse, makePagoda, makeStoneLantern, makeTorii } from '../japan.js';
import { HERO_CLEAR, TIER_COLORS, loadLandmark, plankTexture, shared, smooth01 } from '../../bossScenery.js';

// ---------- landmarks ----------
/**
 * LIFT GAP: a full-size chairlift crossing under the jump. Lattice towers stand 16 m tall on
 * both sides of the run and the haul rope sags between them to 1 m above the lip mid-run, with
 * riders on the chairs. You see the towers over the kicker; on the kicker you see the line.
 */
export default function chairlift(g, b, L) {
  // The haul rope sags to the hero height on the centreline: you skim the chairs' rope
  const hero = this._hero(b);
  const x = hero.x;
  const tu = 32;
  const low = hero.top + 3.6; // chairs hang 3.6 m under the rope: their seats are the hero top
  const top = low + 26;
  for (const u of [-tu, tu]) {
    for (const du of [-1.1, 1.1]) this._post(g, L, x, u + du, top, 0.5, this.mats.steel);
    // lattice rungs
    for (let y = top - 2; y > -80; y -= 3) {
      const p = L(x, u, y);
      if (p.y < this.terrain.groundY(-p.z, u)) break;
      this._put(g, this.box, this.mats.steel, p, 2.4, 0.18, 0.18);
    }
    this._put(g, this.box, this.mats.steel, L(x + 1.2, u, top + 0.3), 1.0, 0.7, 5.2);
    this._put(g, this.box, this.mats.gold, L(x + 1.2, u, top + 1.0), 0.8, 0.5, 4.6);
  }
  const rope = (u) => low + (top - low) * (u / tu) ** 2;
  for (const dx of [-1.2, 3.6]) {
    const n = 16;
    for (let i = 0; i < n; i++) {
      const u0 = -tu + (2 * tu * i) / n;
      const u1 = -tu + (2 * tu * (i + 1)) / n;
      const a = L(x + dx, u0, rope(u0));
      const c = L(x + dx, u1, rope(u1));
      const seg = this._put(g, this.box, this.mats.cable, a.clone().add(c).multiplyScalar(0.5), a.distanceTo(c) + 0.05, 0.22, 0.22);
      seg.rotation.z = Math.atan2(c.y - a.y, c.x - a.x);
    }
  }
  const chair = (u, dx, rider) => {
    const y = rope(u);
    this._put(g, this.box, this.mats.cable, L(x + dx, u, y - 1.5), 0.12, 3, 0.12);
    this._put(g, this.box, this.mats.chair, L(x + dx, u, y - 3.3), 2.6, 0.5, 1.1);
    this._put(g, this.box, this.mats.chair, L(x + dx - 0.5, u, y - 2.6), 2.6, 1.3, 0.2);
    if (rider) {
      for (const du of [-0.6, 0.6]) {
        this._put(g, this.box, this.mats.rider, L(x + dx + 0.1, u + du, y - 2.5), 0.55, 1.1, 0.5);
        this._put(g, this.sphere, this.mats.helmet, L(x + dx + 0.1, u + du, y - 1.7), 0.55, 0.55, 0.55);
      }
    }
  };
  [-15, -8, -1, 6, 13].forEach((u, i) => chair(u, -1.2, i % 2 === 0));
  [-12, -4, 4, 12].forEach((u, i) => chair(u, 3.6, i % 2 === 1));
}
