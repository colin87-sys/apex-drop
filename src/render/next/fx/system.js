// APEX DROP next — toy effects system (WS10): emission rules for the local and remote riders.
//
// Owns the shared pools (puffs, bits, ribbons, speed lines). Keeps the legacy ParticleSystem
// interface used by src/main.js:
//   burst(x, y, z, count, opts), emitContinuous(game, riderPos, dt), update(dt, camera, game)
// plus clear() and setLocalRider(rider).
//
// Remote riders: one pass over game.rivals per frame picks (zero allocation) the nearest few
// grounded riders within REMOTE_RANGE of the local rider for spray, and the nearest few
// airborne wingsuits for jet trails. Everyone else emits nothing. Caps per tier in CAPS.
// Everything goes into the same buffers: remote effects cost no extra draw call.

import * as THREE from 'three';
import { getColourway } from '../../../meta/customization.js';
import { PuffPool } from './puffs.js';
import { BitPool, DIAMOND, STAR } from './bits.js';
import { RibbonTrails } from './ribbons.js';
import { SpeedLines } from './streaks.js';
import {
  APEX_BITS, BOOST_BITS, CREAM, RAIL_BITS, SURFACE_FX, TRAIL_DEFAULT, TRAIL_PROXIMITY, saturation, surfaceFx,
} from './palette.js';

const CAPS = {
  high: { spray: 12, trails: 6, rate: 1.0, sparkles: 40 },
  medium: { spray: 8, trails: 6, rate: 0.85, sparkles: 30 },
  low: { spray: 5, trails: 3, rate: 0.7, sparkles: 18 },
};
const REMOTE_RANGE = 75; // m from the local rider; beyond it a remote rider emits nothing
const MAX_SEL = 12;
const TRAIL_SLOTS = 6; // remote wingsuits with trails (2 ribbons each), after the local pair
const rnd = Math.random;
const pick = (arr) => arr[(rnd() * arr.length) | 0];

export class ToyParticles {
  constructor(ctx) {
    this.ctx = ctx;
    const scene = ctx.scene;
    this.puffs = new PuffPool(scene, 400);
    this.bits = new BitPool(scene, 420);
    this.ribbons = new RibbonTrails(scene, 2 + TRAIL_SLOTS * 2, 0.6);
    this.lines = new SpeedLines(scene, 12);
    this.objects = [this.puffs.mesh, this.bits.mesh, this.ribbons.mesh, this.lines.group];

    this.fx = SURFACE_FX.snow;
    this.rider = null;
    this.accent = TRAIL_DEFAULT.clone();
    this._accentKey = null;
    this._frame = 0;
    this._emitted = false;

    this.fwd = new THREE.Vector3(0, 0, -1);
    this.right = new THREE.Vector3(1, 0, 0);
    this.vel = new THREE.Vector3();
    this._c = new THREE.Color();
    this._c2 = new THREE.Color();

    this.acc = { spray: 0, bits: 0, rail: 0, boost: 0 };
    this.remoteAcc = new Float32Array(256);
    this.selIdx = new Int32Array(MAX_SEL);
    this.selD = new Float32Array(MAX_SEL);
    this.wingIdx = new Int32Array(TRAIL_SLOTS);
    this.wingD = new Float32Array(TRAIL_SLOTS);
    this.slotOwner = new Int32Array(TRAIL_SLOTS).fill(-1);
    this.slotSeen = new Uint8Array(TRAIL_SLOTS);
    this.slotColor = Array.from({ length: TRAIL_SLOTS }, () => new THREE.Color());
    this.slotColorKey = new Array(TRAIL_SLOTS).fill(null);
  }

  get caps() {
    const t = this.ctx.tier;
    return CAPS[(t && t.id) || 'high'] || CAPS.high;
  }

  setLocalRider(rider) {
    this.rider = rider;
    this._accentKey = null;
  }

  clear() {
    this.puffs.clear();
    this.bits.clear();
    this.ribbons.clear();
    this.lines.clear();
    this.slotOwner.fill(-1);
    this.remoteAcc.fill(0);
    for (const k in this.acc) this.acc[k] = 0;
  }

  _syncAccent() {
    const o = this.rider && this.rider.outfit;
    const id = o && o.colourway;
    if (id === this._accentKey) return;
    this._accentKey = id;
    const cw = id ? getColourway(id) : null;
    if (cw && cw.accent) this.accent.set(cw.accent).lerp(CREAM, 0.12);
    else this.accent.copy(TRAIL_DEFAULT);
  }

  /** Track frame at s into fwd/right (unit vectors, world). */
  _frameAt(terrain, s, fwd, right) {
    const a = terrain.centerXSlope(s);
    const b = terrain.baseYSlope(s);
    fwd.set(a, b, -1).normalize();
    right.set(1, 0, a).normalize();
  }

  // ---------------------------------------------------------------- spawning helpers

  _spray(x, y, z, vfx, vfy, vfz, rx, rz, side, steer, carve, scale, lifeK = 1) {
    // one carve-spray puff thrown off the outside edge
    const fx = this.fx;
    const dirt = fx === SURFACE_FX.dirt;
    const off = side * (0.22 + rnd() * 0.35);
    const back = 0.15 + rnd() * 0.45;
    const inh = 0.8 + rnd() * 0.1;
    const lat = side * (1.6 + carve * 4 + rnd() * 2.2) - steer * 2.5;
    const upv = dirt ? 1.4 + rnd() * 1.8 + carve * 1.2 : 1.8 + rnd() * 2.2 + carve * 2.4;
    const size = (dirt ? 0.2 + rnd() * 0.18 : 0.15 + rnd() * 0.15 + carve * 0.08) * scale;
    const life = (dirt ? 0.75 + rnd() * 0.4 : 0.45 + rnd() * 0.3) * lifeK;
    const f = this.fwd; // frame of the emitting rider (set by the caller)
    this.puffs.spawn(
      x + rx * off - f.x * back, y + 0.1 + rnd() * 0.15, z + rz * off - f.z * back,
      vfx * inh + rx * lat, vfy * inh + upv, vfz * inh + rz * lat,
      size, life, pick(fx.puff), dirt ? 1.7 : 1.0, dirt ? 1.0 : 1.35, dirt ? 0.6 : 5.0
    );
  }

  _chip(x, y, z, vfx, vfy, vfz, rx, rz, side, carve) {
    const fx = this.fx;
    const dirt = fx === SURFACE_FX.dirt;
    const ice = fx === SURFACE_FX.ice;
    const lat = side * (2 + rnd() * 4 + carve * 3);
    const inh = 0.82;
    this.bits.spawn(
      x + rx * side * 0.3, y + 0.15, z + rz * side * 0.3,
      vfx * inh + rx * lat + (rnd() - 0.5) * 2, vfy * inh + 2.8 + rnd() * 3.5, vfz * inh + rz * lat,
      dirt ? 0.07 + rnd() * 0.06 : 0.06 + rnd() * 0.05,
      0.4 + rnd() * 0.25,
      pick(fx.bit), ice ? 1.3 : 1.0, dirt ? DIAMOND : ice ? STAR : DIAMOND, 16, 0.4
    );
  }

  // ---------------------------------------------------------------- public API

  burst(x, y, z, count, { color = 0xffffff, speed = 8, up = 6, size = 0.9, life = 0.55, gravity = 18 } = {}) {
    const col = this._c.set(color);
    const vivid = saturation(col) > 0.32;
    const fx = this.fx;
    const vx = this.vel.x * 0.8, vy = this.vel.y * 0.5, vz = this.vel.z * 0.8;
    const sz = Math.min(1.6, Math.max(0.6, size / 0.9));
    // a ring of puffs, flat on the ground plane, expanding outward
    const nP = vivid ? Math.min(10, Math.max(4, Math.round(count * 0.35))) : Math.min(16, Math.max(6, Math.round(count * 0.7)));
    const a0 = rnd() * 6.283;
    for (let k = 0; k < nP; k++) {
      const a = a0 + (k / nP) * 6.283 + (rnd() - 0.5) * 0.3;
      const ca = Math.cos(a), sa = Math.sin(a);
      const sp = speed * (0.4 + rnd() * 0.22);
      const c = vivid ? this._c2.copy(pick(fx.puff)).lerp(col, 0.45) : pick(fx.puff);
      this.puffs.spawn(
        x + ca * 0.45, y + 0.12 + rnd() * 0.15, z + sa * 0.45,
        vx + ca * sp, vy + up * (0.12 + rnd() * 0.18), vz + sa * sp,
        (0.3 + rnd() * 0.16) * sz, Math.max(0.42, life * (0.9 + rnd() * 0.45)), c, 0.65, 2.4, 1.5
      );
    }
    // confetti: stars in the event colour (vivid) or snow/dirt chips (neutral)
    const nB = Math.min(28, vivid ? Math.round(count * 0.7) : Math.round(count * 0.25));
    for (let k = 0; k < nB; k++) {
      const a = rnd() * 6.283;
      const sp = speed * (0.35 + rnd() * 0.7);
      this.bits.spawn(
        x + (rnd() - 0.5) * 0.5, y + 0.2 + rnd() * 0.4, z + (rnd() - 0.5) * 0.5,
        vx + Math.cos(a) * sp, vy + up * (0.5 + rnd() * 0.7), vz + Math.sin(a) * sp,
        (vivid ? 0.13 + rnd() * 0.08 : 0.07 + rnd() * 0.05) * sz,
        life * (0.85 + rnd() * 0.5),
        vivid ? col : pick(fx.bit), vivid ? 1.2 : 1.0, vivid ? STAR : DIAMOND, gravity * 0.8, 0.7
      );
    }
  }

  emitContinuous(game, riderPos, dt) {
    this._emitted = true;
    if (!game || !game.terrain) return;
    if ((this._frame & 63) === 0) this._syncAccent();
    const terrain = game.terrain;
    this.fx = surfaceFx(game.getBiomeInfo().biome);
    const caps = this.caps;
    const fwd = this.fwd, right = this.right;
    this._frameAt(terrain, game.s, fwd, right);
    const speed = game.speed || 0;
    this.vel.copy(fwd).multiplyScalar(speed);

    // speed lines
    const kmh = speed * 3.6;
    let I = Math.max(0, Math.min(1, (kmh - 125) / 90));
    if (kmh > 110 && game.boosting) I += 0.3;
    if (game.apexActiveT > 0) I += 0.25;
    this.lines.setTarget(Math.min(1, I));

    const x = riderPos.x, y = riderPos.y, z = riderPos.z;
    const vfx = this.vel.x, vfy = this.vel.y, vfz = this.vel.z;
    const rx = right.x, rz = right.z;
    const carve = Math.min(1, game.carveIntensity || 0);
    const steer = game.steerSmooth || 0;
    const side = steer >= 0 ? -1 : 1;
    const R = caps.rate;

    // 1. carve spray / powder / dust roost
    const grounded = game.mode === 'ground' && (game.h || 0) <= 0.3 && speed > 14 && !terrain.getChasmInfo(game.s).inChasm;
    if (grounded) {
      const dirt = this.fx === SURFACE_FX.dirt;
      const base = dirt ? 34 + 30 * carve : 30 + 60 * carve;
      const rate = base * R * Math.min(1.3, speed / 40);
      this.acc.spray += rate * dt;
      const ski = game.vehicle === 'ski';
      while (this.acc.spray >= 1) {
        this.acc.spray -= 1;
        const sd = ski && rnd() < 0.35 ? -side : side;
        this._spray(x, y, z, vfx, vfy, vfz, rx, rz, sd, steer, carve, 1);
      }
      const chipRate = (dirt ? 12 + 14 * carve : this.fx === SURFACE_FX.ice ? 10 : carve > 0.3 ? 10 * carve : 0) * R;
      this.acc.bits += chipRate * dt;
      while (this.acc.bits >= 1) {
        this.acc.bits -= 1;
        this._chip(x, y, z, vfx, vfy, vfz, rx, rz, side, carve);
      }
    } else {
      this.acc.spray = this.acc.bits = 0;
    }

    // 2. rail grind sparks
    if (game.mode === 'rail') {
      this.acc.rail += 45 * dt;
      while (this.acc.rail >= 1) {
        this.acc.rail -= 1;
        const sx = (rnd() - 0.5) * 9;
        this.bits.spawn(
          x + (rnd() - 0.5) * 0.3, y + 0.05, z + (rnd() - 0.5) * 0.3,
          vfx * 0.7 + rx * sx, vfy * 0.7 + 2 + rnd() * 4.5, vfz * 0.7 + rz * sx,
          0.09 + rnd() * 0.06, 0.28 + rnd() * 0.18, pick(RAIL_BITS), 1.25, STAR, 16, 0.5
        );
      }
    }

    // 3. boost / APEX embers trailing behind the rider
    if (game.boosting || game.apexActiveT > 0) {
      const apex = game.apexActiveT > 0;
      this.acc.boost += 26 * R * dt;
      while (this.acc.boost >= 1) {
        this.acc.boost -= 1;
        this.bits.spawn(
          x - fwd.x * 0.7 + (rnd() - 0.5) * 0.5, y + 0.45 + (rnd() - 0.5) * 0.4, z - fwd.z * 0.7 + (rnd() - 0.5) * 0.5,
          vfx * 0.72 + (rnd() - 0.5) * 1.5, vfy * 0.72 + (rnd() - 0.5) * 1.2, vfz * 0.72 + (rnd() - 0.5) * 1.5,
          0.1 + rnd() * 0.07, 0.24 + rnd() * 0.1, pick(apex ? APEX_BITS : BOOST_BITS), 1.3, rnd() < 0.5 ? STAR : DIAMOND, 0, 0.4
        );
      }
    }

    // 4. wingsuit jet trails (ribbons 0 and 1)
    const rib = this.ribbons;
    if (game.vehicle === 'wing' && game.mode === 'air') {
      const col = game.proximityActive ? TRAIL_PROXIMITY : this.accent;
      rib.point(0, x - rx * 1.15, y + 1.35, z - rz * 1.15, 0.26, col, 1);
      rib.point(1, x + rx * 1.15, y + 1.35, z + rz * 1.15, 0.26, col, 1);
    } else {
      rib.breakTrail(0);
      rib.breakTrail(1);
    }

    // 5. remote riders
    this._emitRemote(game, x, y, z, dt, caps);
  }

  _emitRemote(game, lx, ly, lz, dt, caps) {
    const rivals = game.rivals;
    const rib = this.ribbons;
    if (!rivals || !rivals.length) {
      for (let k = 0; k < TRAIL_SLOTS; k++) {
        if (this.slotOwner[k] >= 0) {
          rib.breakTrail(2 + k * 2);
          rib.breakTrail(3 + k * 2);
          this.slotOwner[k] = -1;
        }
      }
      return;
    }
    const terrain = game.terrain;
    const nS = Math.min(MAX_SEL, caps.spray);
    const nW = Math.min(TRAIL_SLOTS, caps.trails);
    let cS = 0, cW = 0;
    const R2 = REMOTE_RANGE * REMOTE_RANGE;
    const W2 = 130 * 130;
    for (let i = 0; i < rivals.length; i++) {
      const r = rivals[i];
      const rel = r.s - game.s;
      if (rel < -8 || rel > 130) continue; // behind the camera or far ahead
      if ((r.downedT || 0) > 0) continue;
      const h = r.h || 0;
      const wx = terrain.centerX(r.s) + r.u;
      const wy = terrain.baseY(r.s) + terrain.crossOffset(r.s, r.u) + h;
      const wz = -r.s;
      const dx = wx - lx, dy = wy - ly, dz = wz - lz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (r.vehicle === 'wing' && h > 0.5) {
        if (d2 > W2 || nW === 0) continue;
        cW = insert(this.wingIdx, this.wingD, cW, nW, i, d2);
      } else if (h <= 0.3) {
        if (d2 > R2 || nS === 0) continue;
        cS = insert(this.selIdx, this.selD, cS, nS, i, d2);
      }
    }

    // spray for the nearest grounded riders
    const fwd = this.fwd, right = this.right;
    const R = caps.rate;
    for (let k = 0; k < cS; k++) {
      const i = this.selIdx[k];
      const r = rivals[i];
      const sp = r.speed || 30;
      if (sp < 12) continue;
      if (terrain.getChasmInfo(r.s).inChasm) continue;
      this._frameAt(terrain, r.s, fwd, right);
      const wx = terrain.centerX(r.s) + r.u;
      const wy = terrain.baseY(r.s) + terrain.crossOffset(r.s, r.u);
      const wz = -r.s;
      const steer = Math.max(-1, Math.min(1, (r.vu || 0) * 0.35));
      const side = steer >= 0 ? -1 : 1;
      const rate = (12 + (r.boosting ? 6 : 0)) * R;
      const slot = i & 255;
      this.remoteAcc[slot] += rate * dt;
      while (this.remoteAcc[slot] >= 1) {
        this.remoteAcc[slot] -= 1;
        this._spray(wx, wy, wz, fwd.x * sp, fwd.y * sp, fwd.z * sp, right.x, right.z, side, steer, 0.2, 0.75, 0.6);
      }
    }

    // trails for the nearest airborne wingsuits: stable slot per rider
    this.slotSeen.fill(0);
    for (let k = 0; k < cW; k++) {
      const i = this.wingIdx[k];
      let slot = -1;
      for (let q = 0; q < TRAIL_SLOTS; q++) if (this.slotOwner[q] === i) slot = q;
      if (slot >= 0) this.slotSeen[slot] = 1;
    }
    for (let q = 0; q < TRAIL_SLOTS; q++) {
      if (this.slotOwner[q] >= 0 && !this.slotSeen[q]) {
        rib.breakTrail(2 + q * 2);
        rib.breakTrail(3 + q * 2);
        this.slotOwner[q] = -1;
      }
    }
    for (let k = 0; k < cW; k++) {
      const i = this.wingIdx[k];
      const r = rivals[i];
      let slot = -1;
      for (let q = 0; q < TRAIL_SLOTS; q++) if (this.slotOwner[q] === i) slot = q;
      if (slot < 0) {
        // a free slot whose old ribbon has faded (or any free one)
        for (let q = 0; q < TRAIL_SLOTS && slot < 0; q++) if (this.slotOwner[q] < 0 && !rib.busy(2 + q * 2)) slot = q;
        for (let q = 0; q < TRAIL_SLOTS && slot < 0; q++) if (this.slotOwner[q] < 0) slot = q;
        if (slot < 0) continue;
        this.slotOwner[slot] = i;
        rib.breakTrail(2 + slot * 2);
        rib.breakTrail(3 + slot * 2);
      }
      const key = r.color || null;
      if (this.slotColorKey[slot] !== key) {
        this.slotColorKey[slot] = key;
        if (key) this.slotColor[slot].set(key).lerp(CREAM, 0.15);
        else this.slotColor[slot].copy(TRAIL_DEFAULT);
      }
      this._frameAt(terrain, r.s, fwd, right);
      const wx = terrain.centerX(r.s) + r.u;
      const wy = terrain.baseY(r.s) + terrain.crossOffset(r.s, r.u) + (r.h || 0);
      const wz = -r.s;
      const col = this.slotColor[slot];
      // shorter, thinner trails for remote riders: readable, but the local pair stays the hero
      rib.point(2 + slot * 2, wx - right.x * 1.2, wy + 0.6, wz - right.z * 1.2, 0.16, col, 0.55);
      rib.point(3 + slot * 2, wx + right.x * 1.2, wy + 0.6, wz + right.z * 1.2, 0.16, col, 0.55);
    }
  }

  _ambient(game, camera) {
    if (!game || !game.terrain) return;
    const target = this.caps.sparkles;
    let have = this.bits.countTwinkles();
    const fx = this.fx;
    const terrain = game.terrain;
    const cp = camera.position;
    const camS = -cp.z;
    for (let n = 0; n < 3 && have < target; n++, have++) {
      const s = camS + 4 + rnd() * 38;
      const u = (rnd() * 2 - 1) * 14;
      const x = terrain.centerX(s) + u;
      const z = -s;
      if (fx.sparkleMode === 'glint') {
        const y = terrain.groundY(s, u) + 0.1;
        this.bits.spawn(x, y, z, 0, 0, 0, 0.09 + rnd() * 0.08, 0.6 + rnd() * 0.7, fx.sparkle, fx.sparkleGain, STAR, 0, 0, 1);
      } else if (fx.sparkleMode === 'mote') {
        const y = terrain.groundY(s, u) + 0.4 + rnd() * 3.5;
        this.bits.spawn(x, y, z, (rnd() - 0.5) * 0.6, 0.25 + rnd() * 0.3, (rnd() - 0.5) * 0.6, 0.05 + rnd() * 0.04, 1.4 + rnd() * 1.2, fx.sparkle, fx.sparkleGain, DIAMOND, 0, 0, 1);
      } else {
        const y = cp.y - 3 + rnd() * 8;
        this.bits.spawn(x, y, z, (rnd() - 0.5) * 0.4, -0.2 - rnd() * 0.3, (rnd() - 0.5) * 0.4, 0.07 + rnd() * 0.06, 0.8 + rnd() * 0.7, fx.sparkle, fx.sparkleGain, STAR, 0, 0, 1);
      }
    }
  }

  update(dt, camera, game) {
    this._frame++;
    const emitted = this._emitted;
    this._emitted = false;
    if (!emitted) {
      // title / lobby / pause: no rider emission, but keep the ambient look on the right biome
      this.lines.setTarget(0);
      if (game && game.terrain && game.getBiomeInfo) this.fx = surfaceFx(game.getBiomeInfo().biome);
    }
    this.ribbons.tick(dt);
    if (!camera) return;
    this._ambient(game, camera);
    this.puffs.update(dt, camera);
    this.bits.update(dt, camera);
    this.lines.update(dt, camera);
    this.ribbons.flush();
  }
}

/** Keep the n smallest d into (idx, d) sorted ascending; returns the new count. */
function insert(idx, dd, count, n, i, d) {
  if (count === n && d >= dd[n - 1]) return count;
  let k = count < n ? count : n - 1;
  while (k > 0 && dd[k - 1] > d) {
    idx[k] = idx[k - 1];
    dd[k] = dd[k - 1];
    k--;
  }
  idx[k] = i;
  dd[k] = d;
  return count < n ? count + 1 : count;
}
