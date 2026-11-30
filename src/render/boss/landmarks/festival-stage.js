// Boss landmark: festival-stage (called with `this` = the BossScenery, like a method)
import * as THREE from 'three';
import { createBannerTexture } from '../../textures.js';
import { BOSS_KICKER, BOSS_PERCH, bossKick, bossPerchTop, bossPerchX, solveBossLaunch } from '../../../sim/boss.js';
import { BIOME_DESIGN } from '../../../sim/grammar.js';
import { JP, makeCherry, makeGatehouse, makePagoda, makeStoneLantern, makeTorii } from '../japan.js';
import { HERO_CLEAR, TIER_COLORS, loadLandmark, plankTexture, shared, smooth01 } from '../../bossScenery.js';

/** THE DROP: you come in behind the main stage, fly over its roof and the crowd, and land through the crowd. */
export default function festival_stage(g, b, L) {
  const t = this.terrain;
  // The stage roof is the hero: you fly off the back of the stage and skim its roof
  const hero = this._hero(b);
  const depth = 26;
  const xm = Math.max(hero.x, depth / 2 + 6);
  const x0 = xm - depth / 2;
  const roofY = L(xm, 0, hero.top).y;
  const c = t.toWorld(b.lipS + xm, 0, 0);
  const gy = t.groundY(b.lipS + xm, 0);
  const H = Math.max(10, roofY - gy);
  const W = 48;
  // Roof, back wall, side towers, speaker stacks, LED wall facing the crowd
  this._put(g, this.box, this.mats.stage, new THREE.Vector3(c.x, roofY - 0.6, c.z), W + 6, 1.4, depth + 4);
  this._put(g, this.box, this.mats.stage, new THREE.Vector3(c.x, gy + H / 2, c.z + depth / 2), W, H, 1);
  this._put(g, this.box, this.mats.screen, new THREE.Vector3(c.x, gy + H * 0.55, c.z + depth / 2 - 0.7), W * 0.7, H * 0.5, 0.2);
  this._put(g, this.box, this.mats.stage, new THREE.Vector3(c.x, gy + 2, c.z), W, 4, depth);
  for (const side of [-1, 1]) {
    for (const dz of [-depth / 2, depth / 2]) {
      this._put(g, this.box, this.mats.scaffold, new THREE.Vector3(c.x + side * (W / 2 + 1), gy + H / 2, c.z + dz), 1.2, H, 1.2);
    }
    for (let k = 0; k < 4; k++) this._put(g, this.box, this.mats.speaker, new THREE.Vector3(c.x + side * (W / 2 + 5), gy + 2 + k * 3.6, c.z - depth / 2 + 3), 4.5, 3.4, 4);
  }
  // Lighting towers either side of the stage, well above the roof: the stage's silhouette
  this._pylons(g, b, L, hero, W / 2 + 8, 26, 2.4, this.mats.scaffold, this.mats.screen);
  // Lasers fanning up from the stage front (they sweep), pyro posts along the front
  const lasers = [];
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(this.box, i % 2 ? this.mats.laserG : this.mats.laserP);
    m.scale.set(0.25, 0.25, 160);
    const pivot = new THREE.Group();
    pivot.position.set(c.x - W / 2 + 4 + i * ((W - 8) / 9), roofY + 0.5, c.z - depth / 2);
    m.position.set(0, 0, -80);
    pivot.add(m);
    g.add(pivot);
    lasers.push(pivot);
  }
  const pyro = [];
  for (let i = 0; i < 6; i++) {
    const px = c.x - W / 2 + 4 + i * ((W - 8) / 5);
    this._put(g, this.box, this.mats.speaker, new THREE.Vector3(px, gy + 4.6, c.z - depth / 2 - 1), 1.2, 1.2, 1.2);
    const f = this._put(g, this.coneR, this.mats.flame, new THREE.Vector3(px, gy + 5.2, c.z - depth / 2 - 1), 2.2, 0.01, 2.2);
    f.castShadow = false;
    pyro.push(f);
  }
  // The crowd: thousands of fans on both sides of the landing deck, each with a phone light
  const z = b.zones;
  const xs0 = x0 + depth + 6;
  const xs1 = (z.LEGEND || z.PRO).x1 + 10;
  const rows = [];
  for (let x = xs0; x < xs1; x += 2.2) for (let u = 14; u < 56; u += 2.2) for (const side of [-1, 1]) rows.push([x + ((u * 7) % 1.3), side * u]);
  const n = rows.length;
  const body = new THREE.InstancedMesh(this.box, this.mats.crowd, n);
  const phone = new THREE.InstancedMesh(this.box, this.mats.helmet, n);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3(0.7, 1.7, 0.5);
  const sp = new THREE.Vector3(0.18, 0.28, 0.05);
  const pos = new THREE.Vector3();
  const col = new THREE.Color();
  const palette = [0xff3b8d, 0x3dd6ff, 0xffd000, 0x8fe04a, 0xffffff, 0xff7a1a];
  rows.forEach(([x, u], i) => {
    const p = t.toWorld(b.lipS + x, u, 0.85);
    pos.set(p.x, p.y, p.z);
    body.setMatrixAt(i, m4.compose(pos, q, sc));
    body.setColorAt(i, col.setHex(palette[i % palette.length]));
    pos.y += 1.6 + (i % 3) * 0.15;
    phone.setMatrixAt(i, m4.compose(pos, q, sp));
  });
  g.add(body, phone);
  g.userData.anim = (u, game) => {
    const k = u.clock;
    lasers.forEach((l, i) => {
      l.rotation.x = 0.55 + 0.35 * Math.sin(k * 1.3 + i);
      l.rotation.y = Math.sin(k * 0.9 + i * 0.7) * 0.8;
    });
    const T = u.showT;
    const on = T !== undefined && T >= 0 && T < 3;
    pyro.forEach((f, i) => {
      const h = on ? 18 * Math.max(0, Math.sin(Math.min(Math.PI, (T - i * 0.06) * 3))) : 0.01;
      f.scale.set(2.2, Math.max(0.01, h), 2.2);
      f.position.y = gy + 5.2 + h / 2;
    });
    if (T !== undefined && T > 3) u.showT = -1;
  };
  this._volcanoHorizon(g, b, 2);
}
