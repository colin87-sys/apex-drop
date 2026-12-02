// Boss landmark: breach, jump 5 BREACH (called with `this` = the BossScenery, like a method)
import * as THREE from 'three';
import { bossPerchDeck } from '../../../sim/boss.js';
import { loadLandmark } from '../../bossScenery.js';
import { FROST, featherFlag, fishingHut, frostFunnel, frostKicker } from '../frost.js';

/** Frost Park dressing: a kicker of cut ice blocks and orange netting down the run-in. */
export const dress = {
  scaffold(g, b) {
    frostKicker.call(this, g, b, 'ice');
  },
  funnel(g, b) {
    frostFunnel.call(this, g, b);
  },
};

/**
 * BREACH (lap 2, the pass). A frozen lake fills the gap, with a broken hole in the ice dead ahead
 * on your line, under the top of the ROOKIE arc (plans/boss-jumps/overhaul: the shark is always on
 * show). Every BREACH_LOOP.period seconds a 55 m shark leaps out of it, jaws first, on a ballistic
 * arc whose top is just under the ROOKIE line, and falls back in a column of spray, so you watch
 * it from the run-in. Your own breach is timed to you: as you leave the lip it waits under the ice,
 * then leaps so the top of its arc comes as you pass over the hole. The shark is the
 * only landmark here (no BIG FROST: he belongs to his own jumps). LEGEND lands on a tabular
 * iceberg frozen into the far shore, rides its tilted top and drops off onto the landing.
 */
/** A low-poly drop for the spray column, the same size as the scenery's unit sphere (moving and white, so facets never show). */
const SPRAY_GEO = new THREE.IcosahedronGeometry(0.5, 1);
/** The ramp burst's spray top, m over the lip top. */
export const BREACH_BURST = 40;
/** Seconds a spray column lasts (the burst's tall column falls back in about 7 s). */
const SPRAY_T = 8;
/** Seconds before the foot of the ramp the burst is thrown. */
const BURST_LEAD = 2.8;
const BREACH_LOOP = { air: 2.6, period: 4.2 }; // seconds out of the water per leap, and per loop
// It leans back at the rider as it comes up, so from the run-in and from the air you see its
// length and open jaws, not a cone end-on
const LEAN = 0.32;
const LOOP_LIFT = 34; // m higher between your flights, to clear the ramp from the run-in
export default function breach(g, b, L) {
  const gap = b.gap;
  if (!gap) return;
  const t = this.terrain;
  const xm = (gap.floor0 + gap.floor1) / 2;
  const floorY = t.groundY(b.lipS + xm, 0);
  const len = gap.floor1 - gap.floor0 + 8;
  const c = t.toWorld(b.lipS + xm, 0, 0);
  // The lake: one ice sheet, an open-water channel down the middle
  this._put(g, this.box, this.mats.ice, new THREE.Vector3(c.x, floorY + 0.25, c.z), 150, 0.5, len);
  // Shoreline boulders on the rims
  for (const x of [gap.x0 - 2, gap.x1 + 2]) for (let u = -30; u <= 30; u += 10) this._put(g, this.sphere, this.mats.rockDark, t.toWorld(b.lipS + x, u, 0.8), 4, 2.4, 3.5);

  // ---------- the shark and its hole in the ice, on your line under the ROOKIE apex ----------
  const hero = this._hero(b);
  const xa = Math.min(gap.floor1 - 4, Math.max(gap.floor0 + 4, hero.x));
  const apexY = L(xa, 0, hero.top).y; // jaws peak here: HERO_CLEAR under the ROOKIE arc
  const SL = 55; // its length
  const sp = t.toWorld(b.lipS + xa, 0, 0);
  const n0 = g.children.length;
  // The hole: open black water ringed by heaved, glowing ice slabs standing up round its edge
  const HOLE_R = 13;
  const water = this._put(g, this.cyl, this.mats.water, new THREE.Vector3(sp.x, floorY + 0.56, sp.z), HOLE_R * 2, 0.1, HOLE_R * 2);
  water.userData.shadow = false;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + Math.sin(i * 3.1) * 0.12;
    const rr = HOLE_R + 1.5 + (i % 3);
    const m = this._put(g, this.box, i % 4 === 0 ? FROST.iceGlow : i % 2 ? FROST.ice : FROST.iceDeep,
      new THREE.Vector3(sp.x + Math.cos(a) * rr, floorY + 1.5 + (i % 3), sp.z + Math.sin(a) * rr), 6 + (i % 3) * 2, 3 + (i % 4) * 1.5, 1.4);
    m.rotation.set(0.5 + (i % 3) * 0.15, -a + Math.PI / 2, 0, 'YXZ');
  }
  this._heroFrom(g, n0);
  const sh = new THREE.Group();
  {
    // Stand-in until the GLB loads: the old primitive shark, scaled to 55 m (30 units at S = 1)
    const S = SL / 30;
    const put = (geo, mat, x, y, z, sx, sy, sz, rx = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x * S, (y + 15) * S, z * S);
      m.scale.set(sx * S, sy * S, sz * S);
      m.rotation.x = rx;
      sh.add(m);
    };
    put(this.sphere, this.mats.shark, 0, 0, 0, 9, 30, 10);
    put(this.sphere, this.mats.belly, 0, 1, 2.6, 7, 24, 5.5);
    put(this.box, this.mats.mouth, 0, 9.5, 3.6, 5.5, 3.2, 2.2);
    put(this.cone, this.mats.shark, 0, -1, -5.5, 1.2, 7, 6, 0.5);
    put(this.cone, this.mats.shark, 0, -15, 0, 2, 6, 9, Math.PI);
  }
  const hideY = floorY - SL - 4;
  const peakY = apexY - SL; // the shark's tail at y, its jaws at y + SL
  // the lean tips the jaws back toward you: lift it so they still peak at apexY, and set the
  // tail ahead in the hole so the jaws stay over its middle
  const leanDrop = SL * (1 - Math.cos(LEAN));
  const leanZ = SL * Math.sin(LEAN) * 0.5;
  sh.position.set(sp.x, hideY, sp.z);
  sh.userData.dynamic = true; // animated: the bake leaves it alone
  sh.userData.heroMesh = true;
  g.add(sh);
  loadLandmark('shark').then((src) => {
    if (!src || !sh.parent) return;
    const m = src.clone();
    const bb = new THREE.Box3().setFromObject(m);
    const k = SL / (bb.max.y - bb.min.y);
    m.scale.setScalar(k);
    m.position.set(0, -bb.min.y * k, 0);
    sh.clear();
    sh.add(m);
  });
  // A fin circling the hole between breaches
  const fin = this._put(g, this.cone, this.mats.shark, new THREE.Vector3(sp.x, floorY + 1.8, sp.z), 1.2, 5, 4.5);
  fin.userData.dynamic = true;
  // The spray column: thrown up as it breaks the surface and as it falls back in (about 45 m)
  // (one instanced mesh, so the 18 drops cost one draw)
  const NSPRAY = 18;
  const spray = new THREE.InstancedMesh(SPRAY_GEO, FROST.splash, NSPRAY);
  spray.userData.dynamic = true;
  spray.userData.heroMesh = true;
  spray.frustumCulled = false;
  const sprayM = new THREE.Matrix4();
  const sprayHide = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < NSPRAY; i++) spray.setMatrixAt(i, sprayHide);
  g.add(spray);
  const drops2 = [];
  for (let i = 0; i < NSPRAY; i++) {
    const r0 = 1.6 + (i % 4) * 0.8;
    const a = (i / NSPRAY) * Math.PI * 2;
    drops2.push({ r0, vx: Math.cos(a) * (2 + (i % 3) * 1.5), vz: Math.sin(a) * (2 + (i % 3) * 1.5), vy: 22 + (i % 5) * 2.4 });
  }
  // The ramp burst (plans/boss-jumps/overhaul/replan): as you reach the foot of the ramp the ice
  // bursts and throws the column BREACH_BURST m over the lip top, so it stands in the strip of sky
  // over the lip for the whole climb; the shark then comes up through it under you
  const lipTop = t.groundY(b.lipS, 0) + b.lipH;
  const burstV = Math.sqrt(2 * 9.8 * Math.max(20, lipTop + BREACH_BURST - floorY));
  const splashAt = (u, v = 0) => {
    if (!v && u.sprayV && u.sprayT >= 0) return; // a crossing splash never cuts the burst short
    u.sprayT = 0;
    u.sprayV = v;
  };
  const slabs = [];
  for (let i = 0; i < 10; i++) {
    const m = this._put(g, this.box, this.mats.ice, new THREE.Vector3(sp.x, floorY - 5, sp.z), 4 + (i % 3) * 1.5, 0.8, 3 + (i % 2) * 2.5);
    m.userData.dynamic = true;
    const a = (i / 10) * Math.PI * 2;
    slabs.push({ m, vx: Math.cos(a) * (9 + (i % 4) * 3), vz: Math.sin(a) * (9 + (i % 3) * 3), vy: 18 + (i % 5) * 4 });
  }

  // ---------- falling through: a hole in the ice and a splash where a short rider goes in ----------
  const hole = this._put(g, this.cyl, this.mats.water, new THREE.Vector3(sp.x, floorY + 0.55, sp.z), 9, 0.1, 9);
  hole.userData.dynamic = true;
  hole.visible = false;
  const drops = [];
  for (let i = 0; i < 8; i++) {
    const m = this._put(g, this.sphere, FROST.splash, new THREE.Vector3(sp.x, floorY, sp.z), 2 + (i % 3), 2 + (i % 3), 2 + (i % 3));
    m.userData.dynamic = true;
    m.visible = false;
    const a = (i / 8) * Math.PI * 2;
    drops.push({ m, vx: Math.cos(a) * 5, vz: Math.sin(a) * 5, vy: 14 + (i % 4) * 4 });
  }

  // ---------- the iceberg in the landing (sim/boss.js bossPerchDeck) ----------
  const deck = bossPerchDeck(b, t);
  if (deck) {
    const W = 34;
    const at = (xx, u, y) => new THREE.Vector3(t.centerX(b.lipS + xx) + u, y, -(b.lipS + xx));
    this._beam(g, at(deck.x0, 0, deck.y0 - 1.1), at(deck.x1, 0, deck.y1 - 1.1), W, 2.2, FROST.iceDeep);
    this._beam(g, at(deck.x0, 0, deck.y0 - 0.12), at(deck.x1, 0, deck.y1 - 0.12), W - 3, 0.25, FROST.slate);
    for (const side of [-1, 1]) this._beam(g, at(deck.x0, side * (W / 2 - 0.8), deck.y0 + 0.1), at(deck.x1, side * (W / 2 - 0.8), deck.y1 + 0.1), 1.6, 0.6, FROST.snow);
    this._beam(g, at(deck.x0 - 0.1, -W / 2, deck.y0), at(deck.x0 - 0.1, W / 2, deck.y0), 1.2, 0.6, FROST.iceGlow);
    // The berg's bulk is frozen into the shore on both sides, outside the landing: PRO and ROOKIE
    // ride through the arch underneath
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const xx = deck.x0 + ((deck.x1 - deck.x0) * (i + 0.5)) / 4;
        const u = side * (W / 2 + 3 + (i % 2) * 2);
        const gy = t.groundY(b.lipS + xx, u);
        const yt = deck.y0 + ((deck.y1 - deck.y0) * (xx - deck.x0)) / (deck.x1 - deck.x0) + 2 + (i % 3) * 3;
        const m = this._put(g, this.cone, i % 2 ? FROST.ice : FROST.iceDeep, at(xx, u, (gy + yt) / 2), 13, yt - gy + 4, 9);
        m.rotation.y = i * 0.7;
      }
      // icicles hanging off the slab's sides, outside the lane
      for (let xx = deck.x0 + 2; xx < deck.x1; xx += 3) {
        const y = deck.y0 + ((deck.y1 - deck.y0) * (xx - deck.x0)) / (deck.x1 - deck.x0) - 2.4;
        this._put(g, this.cone, FROST.ice, at(xx, side * (W / 2 - 1.5), y - 0.8), 0.7, 2 + (xx % 2), 0.7, Math.PI);
      }
    }
  }

  // ---------- run-in: ice-fishing huts and flags down both sides ----------
  let k = 0;
  const hutMats = [FROST.hutRed, FROST.hutYellow, FROST.hutBlue];
  for (let s = b.windupS + 26; s < b.rampS - 6; s += 19, k++) {
    for (const side of [-1, 1]) {
      const u = side * (22 + (k % 3) * 3);
      if ((k + (side > 0 ? 1 : 0)) % 2 === 0) fishingHut.call(this, g, t.toWorld(s, u, 0), hutMats[(k + (side > 0 ? 1 : 0)) % 3], k * 0.7);
      else featherFlag.call(this, g, t.toWorld(s, u, 0), 6.5, k % 3 === 0 ? FROST.flagCyan : FROST.flagWhite);
    }
  }

  // ---------- show moments ----------
  // the slabs and the shark go off with the lunge (anim), never on the generic show timer
  g.userData.fireX = Infinity;
  const yaw = -Math.atan2(t.centerXSlope(b.lipS + xa), 1);
  g.userData.anim = (u, game, dt) => {
    const ba = game.bossAir;
    // the fin circles the hole while the shark is down
    const down = sh.position.y + SL < floorY - 1;
    fin.visible = down;
    fin.position.set(sp.x + Math.cos(u.clock * 0.9) * (HOLE_R - 4), floorY + 1.8, sp.z + Math.sin(u.clock * 0.9) * (HOLE_R - 4));
    fin.rotation.y = -u.clock * 0.9;
    // the spray column
    if (u.sprayT !== undefined && u.sprayT >= 0) {
      u.sprayT += dt;
      const tt = u.sprayT;
      drops2.forEach((d, i) => {
        const vy = u.sprayV ? u.sprayV * (0.8 + 0.05 * (i % 5)) : d.vy;
        const y = floorY + vy * tt - 9.8 * tt * tt * 0.5;
        const k = d.r0 * (1 + tt * 0.25) * (u.sprayV ? 1.8 : 1);
        if (y > floorY && tt <= SPRAY_T) spray.setMatrixAt(i, sprayM.makeScale(k, k, k).setPosition(sp.x + d.vx * tt, y, sp.z + d.vz * tt));
        else spray.setMatrixAt(i, sprayHide);
      });
      spray.instanceMatrix.needsUpdate = true;
      if (tt > SPRAY_T) {
        u.sprayT = -1;
        u.sprayV = 0;
      }
    }
    // His face answers the landing: a heart for the iceberg, x_x for a bail or a swim
    const lb = game.lastBoss;
    if (lb && lb !== u.seen && lb.n === b.n) {
      u.seen = lb;
      if (lb.fell) {
        // The rider went through the ice: open a hole where they hit and throw a splash
        const p = game.terrain.toWorld(b.lipS + Math.max(gap.floor0 + 4, Math.min(gap.floor1 - 4, lb.x)), 0, 0);
        hole.position.set(p.x, floorY + 0.55, p.z);
        hole.visible = true;
        u.splashT = 0;
        for (const d of drops) d.m.visible = true;
      }
    }
    if (u.splashT !== undefined && u.splashT >= 0) {
      u.splashT += dt;
      for (const d of drops) {
        const tt = u.splashT;
        d.m.position.set(hole.position.x + d.vx * tt, floorY + d.vy * tt - 9.8 * tt * tt, hole.position.z + d.vz * tt);
        if (d.m.position.y < floorY) d.m.visible = false;
      }
      if (u.splashT > 4) u.splashT = -1;
    }
    if (!ba && game.s < b.windupS) {
      hole.visible = false;
    }
    // The breach is a leap, never a hover: the shark bursts out of the hole, flies a ballistic arc
    // (rising, slowing, falling) and drops back in. Between your flights it leaps every
    // BREACH_LOOP.period seconds so you watch it from the run-in. On your own flight it is timed
    // as you leave the lip: it waits under the ice, then leaps so the top of its arc (jaws just
    // under the ROOKIE line) comes as you pass over the hole, inside the bullet time.
    const mine = ba && ba.boss && ba.boss.id === b.id && game.mode === 'air';
    const HL = peakY - hideY;
    if (mine && u.lungeT === undefined) {
      const tHole = Math.max(0, (b.lipS + xa - game.s) / Math.max(10, game.speed));
      u.lungeT = 0;
      u.TU = Math.max(0.6, Math.min(BREACH_LOOP.air / 2, tHole)); // launch to the top of the arc
      u.wait = Math.max(0, tHole - u.TU);
      u.y0 = sh.position.y - leanDrop;
      u.showT = 0; // the ice slabs burst with it
      sh.position.x = sp.x + Math.max(-10, Math.min(10, game.u || 0)) * Math.cos(yaw);
      sh.position.z = sp.z - Math.max(-10, Math.min(10, game.u || 0)) * Math.sin(yaw) - leanZ;
    }
    if (!ba && game.s < b.windupS) {
      u.lungeT = undefined;
      u.burstFired = false;
    }
    // (thrown 2.8 s before you reach the foot of the ramp: the column takes about 3.5 s to climb,
    // so it is near its top as you ride up the ramp)
    if (!u.burstFired && game.mode !== 'air' && game.s < b.lipS && (b.rampS - game.s) / Math.max(10, game.speed || 0) < BURST_LEAD) {
      u.burstFired = true;
      splashAt(u, burstV);
      u.showT = 0; // the ice slabs burst with it
    }
    // one leap: k runs 0..1 over the arc, nose back toward you on the way up, over and down after
    // (between your flights it leaps LOOP_LIFT higher, so it shows over the ramp from the run-in:
    // the top of your own leap sits under the ROOKIE line, below the lip's sight line)
    const leap = (k, lift = 0) => ({ y: hideY + (HL + lift) * 4 * k * (1 - k), rot: LEAN - (LEAN + 1.1) * k });
    let y;
    let rot = LEAN;
    if (u.lungeT === undefined || u.lungeT < 0) {
      const T = u.clock % BREACH_LOOP.period;
      const A = BREACH_LOOP.air;
      if (T < A) ({ y, rot } = leap(T / A, LOOP_LIFT));
      else y = hideY;
      sh.position.set(sp.x, y + leanDrop, sp.z - leanZ);
    } else {
      u.lungeT += dt;
      const T = u.lungeT;
      if (T < u.wait) y = Math.max(hideY, u.y0 - 30 * T * T); // a leap already up drops back in
      else {
        const k = (T - u.wait) / (2 * u.TU);
        if (k >= 1) {
          y = hideY;
          u.lungeT = -1;
          sh.position.x = sp.x;
          sh.position.z = sp.z - leanZ;
        } else ({ y, rot } = leap(k));
      }
      sh.position.y = y + leanDrop;
    }
    sh.rotation.x = rot;
    const upNow = y + SL > floorY;
    if (u.wasUp !== undefined && upNow !== u.wasUp) splashAt(u);
    u.wasUp = upNow;
    if (u.showT === undefined || u.showT < 0) return;
    const TS = u.showT;
    for (const sl of slabs) {
      if (TS < 0.15) {
        sl.m.position.set(sp.x, floorY + 0.5, sp.z);
        continue;
      }
      const kk = TS - 0.15;
      sl.m.position.set(sp.x + sl.vx * kk, floorY + 0.5 + sl.vy * kk - 15 * kk * kk, sp.z + sl.vz * kk);
      sl.m.rotation.x += dt * 3;
      if (sl.m.position.y < floorY) sl.m.position.y = floorY;
    }
    if (u.showT > 6) u.showT = -1;
  };
}
