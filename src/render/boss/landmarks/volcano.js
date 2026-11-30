// Boss landmark: volcano (called with `this` = the BossScenery, like a method)
import * as THREE from 'three';
import { createBannerTexture } from '../../textures.js';
import { BOSS_KICKER, BOSS_PERCH, bossKick, bossPerchTop, bossPerchX, solveBossLaunch } from '../../../sim/boss.js';
import { BIOME_DESIGN } from '../../../sim/grammar.js';
import { JP, makeCherry, makeGatehouse, makePagoda, makeStoneLantern, makeTorii } from '../japan.js';
import { HERO_CLEAR, TIER_COLORS, loadLandmark, plankTexture, shared, smooth01 } from '../../bossScenery.js';

/** ERUPTION: fire jets down the run-in, lava in the crater, smoke columns, and the volcano erupts as you fly. */
export default function volcano(g, b, L) {
  const t = this.terrain;
  const gap = b.gap;
  this._cloudBank(g, b, b.windupS - 45);
  // Fire jets in pairs down the run-in (they fire as you pass), lava rivers either side
  const jets = [];
  for (let s = b.windupS + 30; s < b.rampS - 10; s += 26) {
    for (const side of [-1, 1]) {
      const p = t.toWorld(s, side * 15.5, 0);
      this._put(g, this.cyl, this.mats.steel, new THREE.Vector3(p.x, p.y + 1.5, p.z), 0.6, 3, 0.6);
      const f = this._put(g, this.coneR, this.mats.flame, new THREE.Vector3(p.x, p.y + 3, p.z), 1.6, 0.01, 1.6);
      f.castShadow = false;
      jets.push({ f, s, y: p.y + 3 });
    }
  }
  {
    // Black cracked rock down the chute, lava rivers either side of it
    const l = [];
    const r = [];
    for (let s = b.windupS - 40; s <= b.rampS; s += 8) {
      l.push(t.toWorld(s, -14, 0.06));
      r.push(t.toWorld(s, 14, 0.06));
    }
    this._strip(g, l, r, this.mats.ash);
    for (const side of [-1, 1]) {
      const top = [];
      const bot = [];
      for (let s = b.windupS - 40; s <= b.rampS; s += 8) {
        top.push(t.toWorld(s, side * 14, 0.1));
        bot.push(t.toWorld(s, side * 17.5, 0.1));
      }
      this._strip(g, top, bot, this.mats.lava);
    }
  }
  if (!gap) return;
  // Crater walls rising either side of the gap, and the lava lake on its floor
  const xm = (gap.floor0 + gap.floor1) / 2;
  const floorY = t.groundY(b.lipS + xm, 0);
  const c = t.toWorld(b.lipS + xm, 0, 0);
  const lenG = gap.x1 - gap.x0;
  this._put(g, this.box, this.mats.lava, new THREE.Vector3(c.x, floorY + 0.4, c.z), 120, 0.6, gap.floor1 - gap.floor0 + 6);
  const lipY = L(xm, 0, 0).y;
  for (const side of [-1, 1]) {
    const m = this._put(g, this.coneR, this.mats.ash, new THREE.Vector3(c.x + side * 75, (floorY + lipY + 30) / 2, c.z), 70, lipY + 30 - floorY, lenG * 0.9);
    m.castShadow = false;
  }
  // Smoke columns either side of the flight line
  const cols = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const r = 10 + i * 3;
      const m = this._put(g, this.sphere, i % 2 ? this.mats.smoke : this.mats.smokeDark, new THREE.Vector3(c.x + side * 34, floorY + 20 + i * 22, c.z + side * 6), r, r * 0.9, r);
      m.castShadow = false;
      cols.push({ m, y0: floorY + 20 + i * 22, i });
    }
  }
  // The eruption: a lava fountain beside the line that climbs past you
  const hero = this._hero(b);
  const hp = t.toWorld(b.lipS + hero.x, 0, 0);
  const hFloor = t.groundY(b.lipS + hero.x, 0);
  // A lava plug on the centreline: a black spire of rock whose glowing tip is the hero top
  const plugTop = L(hero.x, 0, hero.top).y;
  this._put(g, this.coneR, this.mats.ash, new THREE.Vector3(hp.x, (hFloor + plugTop) / 2, hp.z), 22, plugTop - hFloor, 22);
  this._put(g, this.sphere, this.mats.lava, new THREE.Vector3(hp.x, plugTop - 1, hp.z), 4, 3, 4);
  // Twin fire columns either side of the plug, roaring above the flight from the run-in on
  this._pylons(g, b, L, hero, 30, 32, 5, this.mats.flame, this.mats.lava);
  const fount = this._put(g, this.coneR, this.mats.lava, new THREE.Vector3(c.x + 26, floorY, c.z - 10), 10, 0.01, 10);
  fount.rotation.x = Math.PI;
  fount.castShadow = false;
  const bombs = [];
  for (let i = 0; i < 14; i++) {
    const m = this._put(g, this.sphere, this.mats.lava, new THREE.Vector3(c.x + 26, floorY - 5, c.z - 10), 2.4, 2.4, 2.4);
    m.castShadow = false;
    bombs.push({ m, vx: Math.cos(i * 2.4) * 10, vz: Math.sin(i * 2.4) * 10, vy: 50 + (i % 5) * 9 });
  }
  const fountH = lipY + 40 - floorY;
  g.userData.anim = (u, game, dt) => {
    for (const jt of jets) {
      const d = jt.s - game.s;
      const h = d < 18 && d > -6 ? 9 : 0.01;
      jt.f.scale.y += (h - jt.f.scale.y) * Math.min(1, dt * 14);
      jt.f.position.y = jt.y + jt.f.scale.y / 2;
    }
    for (const cl of cols) {
      cl.m.position.y = cl.y0 + ((u.clock * 6 + cl.i * 22) % 22);
    }
    const T = u.showT;
    if (T === undefined || T < 0) return;
    const h = T < 0.8 ? fountH * (T / 0.8) : T < 3 ? fountH : Math.max(0.01, fountH * (1 - (T - 3) / 1.5));
    fount.scale.y = Math.max(0.01, h);
    fount.position.y = floorY + h / 2;
    for (const bm of bombs) {
      const k = Math.max(0, T - 0.3);
      bm.m.position.set(c.x + 26 + bm.vx * k, floorY + bm.vy * k - 15 * k * k, c.z - 10 + bm.vz * k);
    }
    if (T > 4.6) {
      fount.scale.y = 0.01;
      u.showT = -1;
    }
  };
}
