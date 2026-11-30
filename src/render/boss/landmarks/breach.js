// Boss landmark: breach (called with `this` = the BossScenery, like a method)
import * as THREE from 'three';
import { createBannerTexture } from '../../textures.js';
import { BOSS_KICKER, BOSS_PERCH, bossKick, bossPerchTop, bossPerchX, solveBossLaunch } from '../../../sim/boss.js';
import { BIOME_DESIGN } from '../../../sim/grammar.js';
import { JP, makeCherry, makeGatehouse, makePagoda, makeStoneLantern, makeTorii } from '../japan.js';
import { HERO_CLEAR, TIER_COLORS, loadLandmark, plankTexture, shared, smooth01 } from '../../bossScenery.js';

/** BREACH: a frozen lake in the gap past the lip; a giant shark bursts up through the ice at your apex. */
export default function breach(g, b, L) {
  const gap = b.gap;
  if (!gap) return;
  const t = this.terrain;
  const xm = (gap.floor0 + gap.floor1) / 2;
  const floorY = t.groundY(b.lipS + xm, 0);
  const len = gap.floor1 - gap.floor0 + 8;
  const c = t.toWorld(b.lipS + xm, 0, 0);
  this._put(g, this.box, this.mats.ice, new THREE.Vector3(c.x, floorY + 0.25, c.z), 90, 0.5, len);
  this._put(g, this.box, this.mats.water, new THREE.Vector3(c.x, floorY + 0.32, c.z), 9, 0.5, len * 0.8);
  // Shoreline boulders and pines on the rims
  for (const x of [gap.x0 - 2, gap.x1 + 2]) for (let u = -30; u <= 30; u += 10) this._put(g, this.sphere, this.mats.rockDark, t.toWorld(b.lipS + x, u, 0.8), 4, 2.4, 3.5);
  // The shark: built nose-up, hidden under the ice until the moment
  const hero = this._hero(b);
  const xa = Math.min(gap.floor1 - 4, Math.max(gap.floor0 + 4, hero.x));
  const apexY = L(xa, 0, hero.top).y;
  // Two ice towers either side of the breach point frame it from the run-in
  for (const side of [-1, 1]) {
    const p = t.toWorld(b.lipS + xa, side * 26, 0);
    const fy = t.groundY(b.lipS + xa, side * 26);
    const h = apexY + 30 - fy;
    const m = this._put(g, this.cone, this.mats.ice, new THREE.Vector3(p.x, fy + h / 2, p.z), 14, h, 12);
    m.rotation.y = side * 0.4;
  }
  const sh = new THREE.Group();
  const S = 1.25;
  const put = (geo, mat, x, y, z, sx, sy, sz, rx = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x * S, y * S, z * S);
    m.scale.set(sx * S, sy * S, sz * S);
    m.rotation.x = rx;
    sh.add(m);
    return m;
  };
  put(this.sphere, this.mats.shark, 0, 0, 0, 9, 30, 10);
  put(this.sphere, this.mats.belly, 0, 1, -2.6, 7, 24, 5.5);
  put(this.cone, this.mats.shark, 0, -1, 5.5, 1.2, 7, 6, -0.5);
  put(this.cone, this.mats.shark, 0, -15, 0, 2, 6, 9, Math.PI);
  put(this.box, this.mats.mouth, 0, 11, -3.4, 5.5, 3.2, 2.2);
  for (let i = 0; i < 6; i++) put(this.cone, this.mats.tooth, -2.2 + i * 0.9, 12.4, -4.2, 0.5, 1.1, 0.5, Math.PI);
  for (const side of [-1, 1]) put(this.sphere, this.mats.stage, side * 3.8, 9, -1.5, 1.1, 1.1, 1.1);
  for (const side of [-1, 1]) {
    const fin = put(this.cone, this.mats.shark, side * 5, 2, -1, 1, 7, 4);
    fin.rotation.z = side * 1.1;
  }
  const sp = t.toWorld(b.lipS + xa, 0, 0);
  sh.position.set(sp.x, floorY - 30, sp.z);
  g.add(sh);
  // An ambient fin patrolling the open-water channel
  const fin = this._put(g, this.cone, this.mats.shark, new THREE.Vector3(c.x, floorY + 1.8, c.z), 0.8, 3.4, 3.2);
  const slabs = [];
  for (let i = 0; i < 10; i++) {
    const m = this._put(g, this.box, this.mats.ice, new THREE.Vector3(sp.x, floorY - 5, sp.z), 3 + (i % 3), 0.6, 2 + (i % 2) * 2);
    const a = (i / 10) * Math.PI * 2;
    slabs.push({ m, vx: Math.cos(a) * (8 + (i % 4) * 3), vz: Math.sin(a) * (8 + (i % 3) * 3), vy: 14 + (i % 5) * 3 });
  }
  const peakY = apexY - 17 * S; // jaws at the hero top, right under the rider
  const hideY = floorY - 30;
  g.userData.fireX = xa - 34; // rises as you close in, jaws open as you pass over
  g.userData.anim = (u, game, dt) => {
    fin.position.z = c.z + Math.sin(u.clock * 0.6) * len * 0.3;
    const T = u.showT;
    if (T === undefined || T < 0) return;
    const up = 0.6;
    let y;
    if (T < up) y = hideY + (peakY - hideY) * (1 - (1 - T / up) ** 3);
    else if (T < up + 0.5) y = peakY + Math.sin(((T - up) / 0.5) * Math.PI) * 1.5;
    else y = peakY - 9.8 * (T - up - 0.5) ** 2 * 6;
    sh.position.y = Math.max(hideY, y);
    sh.rotation.z = T > up + 0.5 ? Math.min(1.4, (T - up - 0.5) * 1.2) : 0;
    for (const sl of slabs) {
      if (T < 0.15) { sl.m.position.set(sp.x, floorY + 0.5, sp.z); continue; }
      const k = T - 0.15;
      sl.m.position.set(sp.x + sl.vx * k, floorY + 0.5 + sl.vy * k - 15 * k * k, sp.z + sl.vz * k);
      sl.m.rotation.x += dt * 3;
      if (sl.m.position.y < floorY) sl.m.position.y = floorY;
    }
    if (T > 6) u.showT = -1;
  };
}
