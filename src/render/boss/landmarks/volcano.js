// Boss landmark: volcano, ERUPTION, the finale (called with `this` = the BossScenery, like a method).
// plans/boss-jumps/briefs/the-summit.md section 3.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadLandmark } from '../../bossScenery.js';
import { PUFF, SUMMIT, lavaSpire, summitTier } from '../summit.js';

/**
 * Where the erupting mountain stands: metres past the lip, the smallest distance to the side, how
 * far its crater rim stands over the APEX arc, and how much narrower than Fuji it is drawn (a
 * steeper cone, so it can stand close beside the line without its skirt burying the course).
 */
export const ERUPTION_PEAK = { ahead: 700, side: 300, rimOverApex: 70, squash: 0.35 };

/**
 * The eruption model's flank (art/landmarks/fuji-build.py, model units): height above its foot at
 * distance r from its axis. Same profile as the build script, without the gullies.
 */
function fujiFlank(r) {
  const s = Math.max(0, Math.min(1, (r - 175) / 1925));
  return 720 * (1 - s) ** 1.85;
}

/** Merge copies of geometry `geo`, each moved by a matrix, into one geometry (one draw call). */
function mergeAt(geo, mats) {
  const parts = mats.map((m) => geo.clone().applyMatrix4(m));
  const out = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return out;
}

/** ERUPTION: fire jets down the run-in, a crater with a lava lake, and the summit erupts beside you as you fly. */
export default function volcano(g, b, L) {
  const t = this.terrain;
  const gap = b.gap;
  const quality = summitTier();
  this._cloudBank(g, b, b.windupS - 45);
  // Fire jets in pairs down the run-in (they fire as you pass), lava rivers either side. Each pair
  // is one mesh, so the run-in costs seven transparent draws, not fourteen.
  const jets = [];
  const m4 = new THREE.Matrix4();
  for (let s = b.windupS + 30; s < b.rampS - 10; s += 26) {
    const ms = [];
    let y = 0;
    for (const side of [-1, 1]) {
      const p = t.toWorld(s, side * 15.5, 0);
      this._put(g, this.cyl, this.mats.steel, new THREE.Vector3(p.x, p.y + 1.5, p.z), 0.6, 3, 0.6);
      y += (p.y + 3) / 2;
      ms.push(p);
    }
    // the flame cone stands on its base: scaling the mesh in y grows both flames up from y
    const base = this.coneR.clone().translate(0, 0.5, 0);
    const geo = mergeAt(base, ms.map((p) => m4.clone().makeTranslation(p.x, p.y + 3 - y, p.z).multiply(new THREE.Matrix4().makeScale(1.6, 1, 1.6))));
    base.dispose();
    const f = new THREE.Mesh(geo, this.mats.flame);
    f.position.y = y;
    f.scale.y = 0.01;
    f.userData.dynamic = true;
    g.add(f);
    jets.push({ f, s });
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

  // ---------- the crater: walls either side of the gap and a lava lake on its floor ----------
  const xm = (gap.floor0 + gap.floor1) / 2;
  const floorY = t.groundY(b.lipS + xm, 0);
  const c = t.toWorld(b.lipS + xm, 0, 0);
  const lenG = gap.x1 - gap.x0;
  const yawAt = (s) => -Math.atan2(t.centerXSlope(s), 1);
  const lake = this._put(g, this.box, this.mats.lava, new THREE.Vector3(c.x, floorY + 0.4, c.z), 170, 0.6, gap.floor1 - gap.floor0 + 10);
  lake.rotation.y = yawAt(b.lipS + xm);
  // crust islands on the lake, so it reads as a surface from 100 m up
  for (let i = 0; i < 9; i++) {
    const a = Math.sin(i * 7.31) * 43758.5;
    const r1 = a - Math.floor(a);
    const p = t.toWorld(b.lipS + gap.floor0 + 8 + r1 * (gap.floor1 - gap.floor0 - 16), (((i * 0.618) % 1) - 0.5) * 120, 0);
    this._put(g, this.box, SUMMIT.basalt, new THREE.Vector3(p.x, floorY + 0.9, p.z), 8 + r1 * 14, 0.8, 6 + ((i * 3) % 5) * 3);
  }
  const lipY = L(xm, 0, 0).y;
  // The volcano itself: the kicker is the last climb up its flank, the gap is its crater, and the
  // landing runs down its far flank. Its rim towers either side of the flight.
  craterCone.call(this, g, b, xm, floorY);
  // Smoke columns either side, 40 m off the line and low (under the flight, never between the
  // camera and the rider). Each column is one mesh that scrolls up (two transparent draws).
  const cols = [];
  const sph = PUFF.clone();
  for (const side of [-1, 1]) {
    const ms = [];
    for (let i = 0; i < 7; i++) {
      const r = 12 + i * 2;
      ms.push(new THREE.Matrix4().compose(new THREE.Vector3(c.x + side * 40, floorY + 10 + i * 14, c.z + side * 6), new THREE.Quaternion(), new THREE.Vector3(r, r * 0.9, r)));
    }
    const m = new THREE.Mesh(mergeAt(sph, ms), side < 0 ? this.mats.smokeDark : this.mats.smoke);
    m.userData.dynamic = true;
    g.add(m);
    cols.push(m);
  }
  sph.dispose();

  // ---------- the hero: a broad lava spire in the crater, its tip 3.5 m under ROOKIE ----------
  const hero = this._hero(b);
  const hp = t.toWorld(b.lipS + hero.x, 0, 0);
  const hFloor = t.groundY(b.lipS + hero.x, 0);
  const plugTop = L(hero.x, 0, hero.top).y;
  const spire = lavaSpire(plugTop - hFloor, 26);
  spire.position.set(hp.x, hFloor, hp.z);
  spire.rotation.y = yawAt(b.lipS + hero.x);
  spire.userData.shadow = true;
  g.add(spire);
  // Twin fire columns either side of the spire, 10 m over its tip, 30 m off the line
  this._pylons(g, b, L, hero, 30, 10, 5, this.mats.flame, this.mats.lava);

  // ---------- the summit erupts beside you: the eruption model, past the far rim, off to the side ----------
  // Scaled so its crater rim stands well over the APEX arc. Pushed out to the side until its flank
  // stays under the course from the run-in to past the landing, so it never swallows the track.
  const apexTop = L(this._apexX(b), 0, b.zones.APEX ? b.zones.APEX.apex : b.zones.LEGEND.apex).y;
  const P = ERUPTION_PEAK;
  const sC = b.lipS + P.ahead;
  const groundC = t.groundY(sC, 0);
  const rimY = apexTop + P.rimOverApex;
  // the foot sits 140 m under the ground ahead (the terrain hides the skirt), the rim on rimY
  const footY = groundC - 140;
  const k = (rimY - footY) / 700;
  let side = P.side;
  const sd = 1; // right of the line: the plume leans out to the right, away from the flight
  for (let tries = 0; tries < 40; tries++) {
    const cc = t.toWorld(sC, sd * side, 0);
    let ok = true;
    for (let x = -260; x <= b.landEndX + 200 && ok; x += 20) {
      const s = b.lipS + x;
      for (const u of [-20, 0, 20, 40]) {
        const q = t.toWorld(s, sd * u, 0);
        const r = Math.hypot(q.x - cc.x, q.z - cc.z) / (k * P.squash);
        if (footY + fujiFlank(r) * k > q.y - 12) {
          ok = false;
          break;
        }
      }
    }
    if (ok) break;
    side += 20;
  }
  const cc = t.toWorld(sC, sd * side, 0);
  g.userData.peak = { k, side, rimY, footY, apexTop };
  // stand-in cone until the model loads (and on low quality, where no GLB loads)
  const peak = new THREE.Group();
  peak.userData.dynamic = true;
  const kx = k * P.squash;
  const cone = this._put(peak, this.coneR, SUMMIT.farCone, new THREE.Vector3(cc.x, footY + (rimY - footY) / 2, cc.z), 1400 * kx, rimY - footY, 1400 * kx);
  cone.castShadow = false;
  this._put(peak, this.sphere, this.mats.lava, new THREE.Vector3(cc.x, rimY, cc.z), 300 * kx, 30, 300 * kx);
  g.add(peak);
  if (quality !== 'low') {
    loadLandmark('fuji-eruption').then((src) => {
      if (!src || !peak.parent) return;
      const m = src.clone();
      m.scale.set(kx, k, kx);
      m.position.set(cc.x, footY, cc.z);
      // the model's plume leans to its +x; turn it so +x points away from the line (right)
      m.rotation.y = yawAt(sC);
      m.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = false;
        o.receiveShadow = false;
        // self-lit like the backdrop (emissive = colour x 0.75), so the sunset doesn't flatten it
        if (!o.material.userData.backdrop) {
          o.material.userData.backdrop = true;
          if (o.material.emissiveIntensity === 0 || o.material.emissive.getHex() === 0) {
            o.material.emissive.copy(o.material.color).multiplyScalar(0.75);
            o.material.emissiveIntensity = 1;
          }
        }
      });
      peak.clear();
      peak.add(m);
    });
  }
  // The finale is on the mountain's flank: sink the horizon ranges over the run-in
  g.userData.valley = [b.windupS - 450, b.windupS + 60, b.lipS + 500, b.lipS + 1100];

  // ---------- the eruption: a lava fountain beside the line and bombs arcing over the flight ----------
  const fx = c.x + 34;
  const fz = c.z - 10;
  const fount = this._put(g, this.coneR, this.mats.lava, new THREE.Vector3(fx, floorY, fz), 12, 0.01, 12);
  fount.rotation.x = Math.PI;
  fount.userData.dynamic = true;
  const bombs = [];
  for (let i = 0; i < 14; i++) {
    const m = this._put(g, this.sphere, this.mats.lava, new THREE.Vector3(fx, floorY - 5, fz), 2.6, 2.6, 2.6);
    m.userData.dynamic = true;
    // thrown out and away from the line (+x), never across it
    bombs.push({ m, vx: 4 + Math.abs(Math.cos(i * 2.4)) * 10, vz: Math.sin(i * 2.4) * 12, vy: 38 + (i % 5) * 7 });
  }
  const fountH = lipY + 50 - floorY;
  // The flight is 5 to 8.5 s on this jump: the fountain climbs for 1 s, holds 4 s, falls 1.5 s
  const RISE = 1;
  const HOLD = 5;
  const END = 6.5;
  g.userData.anim = (u, game, dt) => {
    for (const jt of jets) {
      const d = jt.s - game.s;
      const h = d < 18 && d > -6 ? 9 : 0.01;
      jt.f.scale.y += (h - jt.f.scale.y) * Math.min(1, dt * 14);
    }
    for (const [i, cl] of cols.entries()) cl.position.y = (u.clock * 5 + i * 7) % 14;
    const T = u.showT;
    if (T === undefined || T < 0) return;
    const h = T < RISE ? fountH * (T / RISE) : T < HOLD ? fountH * (0.92 + 0.08 * Math.sin(T * 9)) : Math.max(0.01, fountH * (1 - (T - HOLD) / (END - HOLD)));
    fount.scale.y = Math.max(0.01, h);
    fount.position.y = floorY + h / 2;
    for (const bm of bombs) {
      const kk = Math.max(0, T - 0.3);
      bm.m.position.set(fx + bm.vx * kk, floorY + bm.vy * kk - 6 * kk * kk, fz + bm.vz * kk);
    }
    if (T > END) {
      fount.scale.y = 0.01;
      u.showT = -1;
    }
  };
}

/**
 * ERUPTION's kicker: black basalt walls with glowing cracks and an obsidian lip; the finale's gold
 * flags stay.
 */
export const dress = {
  scaffold(g, b) {
    const self = Object.create(this, { mats: { value: { ...this.mats, skirt: SUMMIT.basalt, coping: SUMMIT.crack, scaffold: SUMMIT.basalt, gate: SUMMIT.obsidian, helmet: SUMMIT.crack } } });
    this._scaffold.call(self, g, b);
    // glowing cracks zig-zagging down the side walls
    const t = this.terrain;
    const len = b.lipS - b.rampS;
    for (const sd of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const top = [];
        const bot = [];
        for (let i = 0; i <= 10; i++) {
          const x = len * (0.25 + 0.75 * (i / 10));
          const h = (x / len) ** 2 * b.lipH;
          const y = h * (0.2 + 0.18 * k) + Math.sin(i * 2.7 + k * 1.3) * 0.8;
          top.push(t.toWorld(b.rampS + x, sd * 10.1, y + 0.12));
          bot.push(t.toWorld(b.rampS + x, sd * 10.1, y - 0.12));
        }
        this._strip(g, top, bot, SUMMIT.crack);
      }
    }
    // the obsidian lip: a glassy black slab across the top of the kicker
    const lip = t.toWorld(b.lipS, 0, 0);
    this._put(g, this.box, SUMMIT.obsidian, new THREE.Vector3(lip.x, lip.y + b.lipH - 0.5, lip.z - 0.4), 21.2, 1.2, 1.4);
  },
};

/** The crater cone's shape (m): along and across radii of the rim, rim height over the lip at the
 * sides, flank slope, and the half-width of the riding corridor it never covers. */
export const CRATER = { Ra: null, Rw: 62, side: 75, slope: 0.62, corridor: 17.5 };

/**
 * ERUPTION's volcano at Descenders scale: an elliptical cone centred on the crater, its near rim at
 * the lip (the kicker climbs its flank) and its far rim at the landing (you land on its far flank).
 * Either side of the flight the rim stands CRATER.side metres over the lip. The riding corridor
 * is cut out down to the ground (the kicker and the course run through notches), so it never
 * covers the track or the flight. One mesh, vertex coloured, plus a lava band under the rim.
 */
export function craterCone(g, b, xm, floorY) {
  const t = this.terrain;
  const lipTop = t.groundY(b.lipS, 0) + b.lipH;
  const Ra = CRATER.Ra || xm + 2; // the near rim sits on the lip
  const Rw = CRATER.Rw;
  const cs = b.lipS + xm;
  const kickLen = b.lipS - b.rampS;
  const kickY = (s) => {
    const x = s - b.rampS;
    return t.groundY(s, 0) + (x <= 0 ? 0 : x >= kickLen ? b.lipH : (x / kickLen) ** 2 * b.lipH);
  };
  const farY = t.groundY(cs + Ra, 0);
  const sm = (a, c, x) => {
    const k = Math.max(0, Math.min(1, (x - a) / (c - a)));
    return k * k * (3 - 2 * k);
  };
  // rim height at angle th (0 = the far rim, pi = the lip), jagged
  const rimY = (th) => {
    const a = Math.abs(th); // 0..pi
    const lat = Math.sin(a);
    const near = lipTop - 1 + (CRATER.side + 1) * sm(0.12, 0.75, lat);
    const far = farY + 6 + (lipTop + CRATER.side - farY - 6) * sm(0.15, 0.8, lat);
    const blend = sm(Math.PI / 2 - 0.25, Math.PI / 2 + 0.25, a);
    const y = (1 - blend) * far + blend * near;
    const jag = (Math.sin(th * 7.3) * 0.6 + Math.sin(th * 17.1 + 1.3) * 0.4) * 9 * sm(0.2, 0.6, lat);
    return y + jag;
  };
  const NA = 160;
  const RHO = [0.62, 0.72, 0.8, 0.87, 0.92, 0.96, 0.99, 1.0, 1.02, 1.06, 1.12, 1.2, 1.32, 1.48, 1.7, 2.0, 2.4, 2.9, 3.5, 4.3, 5.3, 6.6];
  const pos = [];
  const col = [];
  const idx = [];
  const c = new THREE.Color();
  for (let i = 0; i <= NA; i++) {
    const th = -Math.PI + (2 * Math.PI * i) / NA;
    const ry = rimY(th);
    const R = Math.hypot(Ra * Math.cos(th), Rw * Math.sin(th));
    for (const rho of RHO) {
      const a = rho * Ra * Math.cos(th);
      const w = rho * Rw * Math.sin(th);
      const s = cs + a;
      let y;
      if (rho <= 1) {
        // the inner wall: steep from the rim down to the lava lake
        const k = Math.max(0, (rho - 0.62) / 0.38);
        y = floorY - 3 + (ry - floorY + 3) * k ** 1.7;
      } else {
        // the outer flank falls away, flattening as it goes
        const d = (rho - 1) * R;
        y = ry - CRATER.slope * d * (1 - Math.min(0.45, d / 2200));
      }
      // never over the riding corridor: the kicker and the course run through it
      if (Math.abs(w) < CRATER.corridor) {
        const onKicker = s > b.rampS - 2 && s < b.lipS + 1 && Math.abs(w) < 11.5;
        const cap = onKicker ? t.groundY(s, w) - 1 : s > b.rampS - 2 && s < b.lipS + 1 ? kickY(s) - 0.6 : t.groundY(s, w) - 1.2;
        y = Math.min(y, cap);
      }
      const p = t.toWorld(s, w, 0);
      pos.push(p.x, y, p.z);
      // black basalt, warmer and lit from below near the rim inside
      const glow = rho <= 1 ? sm(0.8, 0.98, rho) * 0.5 : 0;
      const n = 0.5 + 0.5 * Math.sin(th * 23.1 + rho * 9.7);
      c.setRGB(0.07 + 0.03 * n + glow * 0.55, 0.06 + 0.02 * n + glow * 0.16, 0.065 + 0.02 * n);
      col.push(c.r, c.g, c.b);
    }
  }
  const NR = RHO.length;
  for (let i = 0; i < NA; i++) {
    for (let j = 0; j < NR - 1; j++) {
      const k = i * NR + j;
      idx.push(k, k + NR, k + 1, k + 1, k + NR, k + NR + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const cone = new THREE.Mesh(geo, CONE_MAT);
  cone.name = 'volcano-cone';
  cone.receiveShadow = true;
  g.add(cone);
  // a glowing lava band just under the rim, inside, either side of the flight
  for (const sd of [-1, 1]) {
    const top = [];
    const bot = [];
    for (let i = 0; i <= 60; i++) {
      const th = sd * (0.35 + (Math.PI - 0.7) * (i / 60));
      const ry = rimY(th);
      const at = (rho, dy) => {
        const p = t.toWorld(cs + rho * Ra * Math.cos(th), rho * Rw * Math.sin(th), 0);
        return new THREE.Vector3(p.x, ry + dy, p.z);
      };
      top.push(at(0.975, -4));
      bot.push(at(0.95, -11));
    }
    this._strip(g, top, bot, SUMMIT.crack);
  }
  g.userData.crater = { cs, Ra, Rw, lipTop, sideTop: lipTop + CRATER.side };
}

const CONE_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide });
CONE_MAT.userData.shared = true;
