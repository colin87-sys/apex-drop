// Boss landmark: volcano, ERUPTION, the finale (called with `this` = the BossScenery, like a method).
// plans/boss-jumps/overhaul/PLAN.md, "Volcano (ERUPTION)".
//
// A real cinder cone you ride up, as in Descenders: no built ramp, no walls beside the flight.
// The sim's kicker is the cone's own near flank (bossKicker(12): 70 m long, 34 m wide, 34 degrees
// at the rim), drawn here on exactly the sim's curve. You leave from the near rim, fly over a round
// crater with a crusted lava lake and a lava spire, and land on the far flank. A lava fountain
// bursts from the spire every few seconds (one bursts as you pass over it), an ash plume drifts
// away to the side, and glowing fissures run down the flank you ride up.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bossKicker } from '../../../sim/boss.js';
import { loadLandmark } from '../../bossScenery.js';
import { PUFF, SUMMIT, lavaSpire, summitTier } from '../summit.js';

/**
 * Where the erupting mountain stands: metres past the lip, the smallest distance to the side, how
 * far its crater rim stands over the APEX arc, and how much narrower than Fuji it is drawn. It
 * stands inside a phone's view (a portrait screen sees about 22 degrees either side).
 */
/** The climb burst's top, m over the rim (LEGEND's height). */
export const ERUPTION_BURST = 46;

export const ERUPTION_PEAK = { ahead: 950, side: 30, rimOverApex: 110, squash: 0.35 };

/** The cinder cone (m): half-width of the crater across the course, how far the side rim rises over the line between the near and far rims, and the flank slope at the rim (rise over run). */
export const CONE = { Rw: 92, sideRise: 26, flankSlope: 0.67, corridor: 17.5, blend: 8 };

/** The fountain's loop (s): rise, hold, fall, period; it peaks at rise + hold / 2. */
const FOUNT = { rise: 0.5, hold: 0.7, fall: 0.9, period: 4.2 };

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

const sm = (a, c, x) => {
  const k = Math.max(0, Math.min(1, (x - a) / (c - a)));
  return k * k * (3 - 2 * k);
};
const hash = (i, j = 0) => {
  const a = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453;
  return a - Math.floor(a);
};

/**
 * The cone's material: vertex colours (ash on the flanks, dark basalt inside) plus a per-vertex
 * `glow` added to the emissive light (the crater's warm light on its inner wall and rim), so no
 * part of it reads as flat black.
 */
/** The plume's base, lit by the crater. */
const PLUME_LIT = new THREE.MeshStandardMaterial({ color: 0x6a3a2a, emissive: 0xff5a1a, emissiveIntensity: 0.55, transparent: true, opacity: 0.9, roughness: 1, depthWrite: false });
PLUME_LIT.userData.shared = true;
/** Fissures lie on the cone's faceted flank: pulled toward the camera so the facets never cover them. */
const FISSURE = SUMMIT.crack.clone();
FISSURE.polygonOffset = true;
FISSURE.polygonOffsetFactor = -6;
FISSURE.polygonOffsetUnits = -6;
FISSURE.userData.shared = true;

const CONE_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide });
CONE_MAT.userData.shared = true;
CONE_MAT.onBeforeCompile = (sh) => {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec3 glow;\nvarying vec3 vGlow;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vGlow;')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow;');
};
CONE_MAT.customProgramCacheKey = () => 'apex-cinder-cone';

/** A crusted lava lake texture: dark crust plates and bright cracks between them (emissive). */
let LAKE_TEX = null;
function lakeTextures() {
  if (LAKE_TEX || typeof document === 'undefined') return LAKE_TEX;
  const N = 256;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const x = c.getContext('2d');
  x.fillStyle = '#ff6a12';
  x.fillRect(0, 0, N, N);
  // crust plates: a jittered grid of rounded polygons, tiling across the edges
  const cells = 7;
  for (let i = -1; i <= cells; i++) {
    for (let j = -1; j <= cells; j++) {
      const cx = ((i + 0.5 + (hash(i, j) - 0.5) * 0.5) * N) / cells;
      const cy = ((j + 0.5 + (hash(j, i + 3) - 0.5) * 0.5) * N) / cells;
      const r = (N / cells) * (0.42 + hash(i + 7, j) * 0.12);
      for (const [ox, oy] of [[0, 0], [N, 0], [0, N], [N, N], [-N, 0], [0, -N]]) {
        x.beginPath();
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * Math.PI * 2 + hash(i, j + k) * 0.5;
          const rr = r * (0.8 + hash(i + k, j) * 0.35);
          const px = cx + ox + Math.cos(a) * rr;
          const py = cy + oy + Math.sin(a) * rr;
          if (k) x.lineTo(px, py);
          else x.moveTo(px, py);
        }
        x.closePath();
        const shade = 28 + Math.floor(hash(i, j + 11) * 22);
        x.fillStyle = `rgb(${shade + 14},${shade - 6},${shade - 12})`;
        x.fill();
      }
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  LAKE_TEX = map;
  return map;
}

/** ERUPTION: a cinder cone you ride up, a lava crater under you, a fountain and an ash plume. */
export default function volcano(g, b, L) {
  const t = this.terrain;
  const gap = b.gap;
  const quality = summitTier();
  const K = bossKicker(b.n);
  this._cloudBank(g, b, b.windupS - 45);
  // The run-in: black cracked rock down the chute, lava rivers either side of it, up to the
  // foot of the cone (the cone's flank takes over from there)
  {
    const l = [];
    const r = [];
    const end = b.rampS - 30;
    for (let s = b.windupS - 40; s <= end; s += 8) {
      l.push(t.toWorld(s, -14, 0.06));
      r.push(t.toWorld(s, 14, 0.06));
    }
    this._strip(g, l, r, this.mats.ash);
    for (const side of [-1, 1]) {
      const top = [];
      const bot = [];
      for (let s = b.windupS - 40; s <= end; s += 8) {
        top.push(t.toWorld(s, side * 14, 0.1));
        bot.push(t.toWorld(s, side * 17.5, 0.1));
      }
      this._strip(g, top, bot, this.mats.lava);
    }
  }
  if (!gap) return;

  const hero = this._hero(b);
  // ---------- the riding flank: the sim's own kicker curve, across the whole track ----------
  riderFlank.call(this, g, b, K);
  const n0 = g.children.length;
  const cone = cinderCone.call(this, g, b, K);
  // ---------- the lava lake on the crater floor ----------
  const lake = lavaLake.call(this, g, b, cone);
  // ---------- the spire in the crater, 10 m over the rim line (the fountain climbs from it) ----------
  const hp = t.toWorld(b.lipS + hero.x, 0, 0);
  const hFloor = t.groundY(b.lipS + hero.x, 0);
  const spireTop = Math.min(cone.lineY(hero.x) + 10, hero.topY - 6);
  const yawAt = (s) => -Math.atan2(t.centerXSlope(s), 1);
  const spire = lavaSpire(spireTop - hFloor, 24);
  spire.position.set(hp.x, hFloor, hp.z);
  spire.rotation.y = yawAt(b.lipS + hero.x);
  spire.userData.shadow = true;
  g.add(spire);
  // ---------- glowing fissures down the outer flank either side of the ride ----------
  fissures.call(this, g, b, cone);
  this._heroFrom(g, n0);

  // ---------- the lava fountain: a column from the spire's vent to just under the ROOKIE arc ----------
  const fountH = Math.max(8, hero.topY - spireTop);
  const tallH = Math.max(fountH, cone.lineY(0) + ERUPTION_BURST - (spireTop - 1));
  const fount = new THREE.Group();
  fount.position.set(hp.x, spireTop - 1, hp.z);
  fount.userData.dynamic = true;
  fount.userData.heroMesh = true;
  const col = new THREE.Mesh(this.coneR, this.mats.lava);
  col.rotation.x = Math.PI; // wide at the top, like a fountain's crown
  col.scale.set(9, 0.01, 9);
  const core = new THREE.Mesh(this.cyl, SUMMIT.crack);
  core.scale.set(3.2, 0.01, 3.2);
  fount.add(col, core);
  const blobs = [];
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(this.sphere, this.mats.lava);
    m.scale.setScalar(2.4 + (i % 3));
    m.visible = false;
    fount.add(m);
    const a = (i / 12) * Math.PI * 2;
    // thrown out sideways (across the course), never along the flight
    blobs.push({ m, vx: Math.cos(a) * (3 + (i % 4) * 2.5) + Math.sign(Math.cos(a) || 1) * 6, vz: Math.sin(a) * 3, vy: 0.5 + (i % 5) * 0.12 });
  }
  g.add(fount);

  // ---------- the ash plume: from the crater's right side, leaning away from the flight ----------
  // Lit orange from below where it leaves the crater, dark ash above; it marks the volcano from
  // the top of the run-in. Two meshes (the lit base and the ash), scrolled upward.
  const plume = [];
  {
    const lit = [];
    const dark = [];
    for (let i = 0; i < 12; i++) {
      const r = 13 + i * 3.4;
      const u = cone.Rw * 0.45 + i * i * 1.3;
      const p = L(cone.xc - 25 + i * 3, u, 0);
      const m = new THREE.Matrix4().compose(new THREE.Vector3(p.x, cone.lineY(cone.xc) - 6 + i * 15, p.z), new THREE.Quaternion(), new THREE.Vector3(r, r * 0.85, r));
      (i < 3 ? lit : dark).push(m);
    }
    const sph = PUFF.clone();
    for (const [ms, mat] of [[lit, PLUME_LIT], [dark, this.mats.smokeDark]]) {
      const m = new THREE.Mesh(mergeAt(sph, ms), mat);
      m.userData.dynamic = true;
      m.userData.heroMesh = true;
      g.add(m);
      plume.push(m);
    }
    sph.dispose();
  }

  // ---------- the summit erupts far ahead, inside a phone's view ----------
  backgroundPeak.call(this, g, b, L, quality, yawAt);
  // The finale is on the mountain's flank: sink the horizon ranges over the run-in
  g.userData.valley = [b.windupS - 450, b.windupS + 60, b.lipS + 500, b.lipS + 1100];
  g.userData.cone = { xc: cone.xc, Ra: cone.Ra, Rw: cone.Rw, spireTop, fountTop: spireTop + fountH, lake: lake.name };

  // ---------- animation: the fountain's loop (timed to burst as you pass), the plume, the lake ----------
  const ft = { phase: 0 };
  g.userData.fireX = Infinity; // the fountain keeps its own clock
  const lakeMat = lake.material;
  g.userData.anim = (u, game, dt) => {
    // the plume rolls upward; the lake's crust drifts
    for (const pm of plume) pm.position.y = (u.clock * 4) % 15;
    if (lakeMat.map) {
      lakeMat.map.offset.y = (u.clock * 0.004) % 1;
      lakeMat.map.offset.x = Math.sin(u.clock * 0.05) * 0.02;
    }
    // your own flight: shift the loop once so a burst peaks as you pass over the spire
    const ba = game.mode === 'air' ? game.bossAir : null;
    if (ba && ba.boss && ba.boss.id === b.id && !u.timed) {
      u.timed = true;
      const tPass = (b.lipS + hero.x - game.s) / Math.max(10, game.speed);
      const peakAt = FOUNT.rise + FOUNT.hold / 2;
      ft.phase = (((peakAt - tPass - u.clock) % FOUNT.period) + FOUNT.period) % FOUNT.period;
    }
    if (!ba && game.s < b.windupS) u.timed = false;
    const T = (((u.clock + ft.phase) % FOUNT.period) + FOUNT.period) % FOUNT.period;
    let h;
    if (T < FOUNT.rise) h = sm(0, 1, T / FOUNT.rise);
    else if (T < FOUNT.rise + FOUNT.hold) h = 0.96 + 0.04 * Math.sin(T * 17);
    else if (T < FOUNT.rise + FOUNT.hold + FOUNT.fall) h = 1 - sm(0, 1, (T - FOUNT.rise - FOUNT.hold) / FOUNT.fall);
    else h = 0;
    // The climb burst (plans/boss-jumps/overhaul/replan): as you reach the foot of the cone a tall
    // burst climbs to ERUPTION_BURST m over the rim and stands in the sky over the rim while you
    // ride the flank; it falls back as you leave the rim, and the burst you fly over comes later
    if (!u.tallFired && game.mode !== 'air' && game.s >= b.rampS && game.s < b.lipS) {
      u.tallFired = true;
      u.tallT = 0;
      u.tallOff = null;
    }
    if (!ba && game.s < b.windupS) u.tallFired = false;
    let tall = 0;
    if (u.tallT !== undefined && u.tallT >= 0) {
      u.tallT += dt;
      if (u.tallOff === null && game.s >= b.lipS) u.tallOff = u.tallT;
      tall = sm(0, 1, u.tallT / 0.45);
      if (u.tallOff !== null) tall *= 1 - sm(0, 1, (u.tallT - u.tallOff) / 0.7);
      if (u.tallOff !== null && u.tallT - u.tallOff > 0.7) u.tallT = -1;
    }
    if (tall > 0) h = Math.max(h, (tall * tallH) / fountH);
    const hh = Math.max(0.01, h * fountH);
    const wk = 0.6 + 0.4 * Math.min(1, h);
    col.scale.set(9 * wk, hh, 9 * wk);
    col.position.y = hh / 2;
    core.scale.set(3.2, hh * 0.98, 3.2);
    core.position.y = hh / 2;
    // the crown throws blobs out sideways while it is up
    const up = T < FOUNT.rise + FOUNT.hold + FOUNT.fall || tall > 0;
    for (const [i, bl] of blobs.entries()) {
      const k = ((T * 0.9 + i * 0.17) % 1.6) / 1.6;
      bl.m.visible = up && h > 0.3;
      if (!bl.m.visible) continue;
      bl.m.position.set(bl.vx * k * 3, hh * (0.75 + bl.vy * k) - k * k * 30, bl.vz * k * 3);
    }
  };
}

/**
 * The cinder cone: a round crater whose near rim is the lip and whose far rim is the start of the
 * landing (the gap's far edge). The rim rises CONE.sideRise (plus a little jag) over the straight
 * line between the near and far rims on both sides, so from the run-in it reads as a crater with
 * a notch you ride up into, and in the air you fly out between its walls. Its edge glows. The outer flanks fall at about 34 degrees at the rim and flatten into
 * the ground, the same concave profile as the riding flank, which they meet at the track's edge.
 * One mesh, its own draw (the glow attribute).
 */
function cinderCone(g, b, K) {
  const t = this.terrain;
  const gap = b.gap;
  const lipTop = t.groundY(b.lipS, 0) + b.lipH;
  const xFar = gap.x1;
  const farTop = t.groundY(b.lipS + xFar, 0) + 0.6;
  const xc = xFar / 2;
  const Ra = xFar / 2;
  const Rw = CONE.Rw;
  const lineY = (x) => lipTop + ((farTop - lipTop) * Math.max(0, Math.min(xFar, x))) / xFar;
  const kickLen = K.rampLen;
  const kickY = (s, w) => {
    const x = s - b.rampS;
    return t.groundY(s, w) + (x <= 0 ? 0 : x >= kickLen ? b.lipH : (x / kickLen) ** 2 * b.lipH);
  };
  const rimAt = (th) => {
    const lat = Math.sin(th) ** 2;
    const xr = xc + Ra * Math.cos(th);
    const jag = (Math.sin(th * 7.3) * 0.6 + Math.sin(th * 17.1 + 1.3) * 0.4) * 1.4 * lat;
    return lineY(xr) + CONE.sideRise * lat + jag;
  };
  const NA = 144;
  const IN = [0.5, 0.58, 0.66, 0.74, 0.81, 0.87, 0.92, 0.96, 0.985, 1.0];
  const OUT = [1.015, 1.04, 1.08, 1.13, 1.2, 1.28, 1.38, 1.5, 1.64, 1.8, 2.0, 2.25, 2.6];
  const RHO = [...IN, ...OUT];
  const pos = [];
  const colr = [];
  const glow = [];
  const idx = [];
  const ash = new THREE.Color(0x7a6a62);
  const ashDark = new THREE.Color(0x4a3d3b);
  const basalt = new THREE.Color(0x3a2e2e);
  const hot = new THREE.Color(0x5a2a1c);
  const c = new THREE.Color();
  for (let i = 0; i <= NA; i++) {
    const th = -Math.PI + (2 * Math.PI * i) / NA;
    const ry = rimAt(th);
    const R = Math.hypot(Ra * Math.cos(th), Rw * Math.sin(th));
    const xr = xc + Ra * Math.cos(th);
    const wr = Rw * Math.sin(th);
    const Hr = Math.max(4, ry - t.groundY(b.lipS + xr, wr));
    const Lf = Hr * (2 / CONE.flankSlope);
    for (const rho of RHO) {
      const x = xc + rho * Ra * Math.cos(th);
      const w = rho * Rw * Math.sin(th);
      const s = b.lipS + x;
      const gy = t.groundY(s, w);
      let y;
      let gl = 0;
      if (rho <= 1) {
        // inner wall: from the lava (on the crater floor) up to the rim, steepening toward the top
        const k = (rho - IN[0]) / (1 - IN[0]);
        const bottom = gy + 0.3;
        y = bottom + (ry - bottom) * k ** 1.5;
        c.copy(hot).lerp(basalt, sm(0, 0.7, k));
        gl = 0.55 * (1 - sm(0, 0.55, k)) + 0.4 * sm(0.9, 1, k); // lava below, a hot glowing rim
      } else {
        // outer flank: concave, like the riding flank, flattening into the ground
        const d = (rho - 1) * R;
        const q = Math.min(1, d / Lf);
        y = d >= Lf ? gy - 1.5 : gy + (ry - gy) * (1 - q) ** 2;
        c.copy(ashDark).lerp(ash, sm(0, 0.5, q));
        gl = 0.3 * (1 - sm(0, 0.06, q)) + 0.06 * (1 - sm(0, 0.4, q));
      }
      // the track: under the riding flank on the near side, under the landing on the far side
      const aw = Math.abs(w);
      if (aw < CONE.corridor + CONE.blend) {
        if (x < 0 || (rho > 1 && x < xc)) {
          const k = sm(CONE.corridor, CONE.corridor + CONE.blend, aw);
          const flank = kickY(s, Math.sign(w) * Math.min(aw, CONE.corridor)) - (aw < CONE.corridor ? 0.35 : 0.05);
          y = aw < CONE.corridor ? Math.min(y, flank) : y * k + flank * (1 - k);
        } else if (x > xc) {
          // the far rim and the landing: hug the course's own ground, a little under it
          const k = sm(CONE.corridor, CONE.corridor + CONE.blend, aw);
          const cap = gy - (rho > 1 ? 0.6 : 0.3);
          if (y > cap) y = aw < CONE.corridor ? cap : y * k + cap * (1 - k);
        }
      }
      const p = t.toWorld(s, w, 0);
      pos.push(p.x, y, p.z);
      colr.push(c.r, c.g, c.b);
      glow.push(gl, gl * 0.36, gl * 0.08);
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
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  geo.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, CONE_MAT);
  mesh.name = 'volcano-cone';
  mesh.userData.dynamic = true; // its own draw (the bake drops the glow attribute)
  mesh.receiveShadow = true;
  g.add(mesh);
  // a glowing band just under the rim, inside, all the way round except over the track
  for (const sd of [-1, 1]) {
    const top = [];
    const bot = [];
    for (let i = 0; i <= 60; i++) {
      const th = sd * (0.22 + (Math.PI - 0.5) * (i / 60));
      const ry = rimAt(th);
      const at = (rho, dy) => {
        const p = t.toWorld(b.lipS + xc + rho * Ra * Math.cos(th), rho * Rw * Math.sin(th), 0);
        return new THREE.Vector3(p.x, ry + dy, p.z);
      };
      top.push(at(0.99, -1.6));
      bot.push(at(0.975, -4.5));
    }
    this._strip(g, top, bot, SUMMIT.crack);
  }
  return { xc, Ra, Rw, lineY, rimAt, lipTop, farTop, kickY };
}

/**
 * The flank you ride up: the sim's kicker curve (height t^2 x lipH over the ground, t from the
 * foot to the lip) across the whole track, 48 rows along it, in ash with darker bands. The rider's
 * feet sit on it exactly.
 */
function riderFlank(g, b, K) {
  const t = this.terrain;
  const len = K.rampLen;
  const hw = K.width / 2;
  const ROWS = 48;
  const COLS = 10;
  const pos = [];
  const colr = [];
  const glow = [];
  const idx = [];
  const a = new THREE.Color(0x6e5e57);
  const d = new THREE.Color(0x4f4240);
  const c = new THREE.Color();
  for (let i = 0; i <= ROWS; i++) {
    const x = (len * i) / ROWS;
    const lift = (x / len) ** 2 * b.lipH;
    for (let j = 0; j <= COLS; j++) {
      const u = -hw + (2 * hw * j) / COLS;
      const p = t.toWorld(b.rampS + x, u, lift);
      pos.push(p.x, p.y, p.z);
      // streaks of darker cinder down the slope, a warm glow at the rim
      c.copy(a).lerp(d, 0.5 + 0.5 * Math.sin(u * 0.55 + Math.sin(x * 0.08) * 1.5));
      colr.push(c.r, c.g, c.b);
      const gl = 0.16 * sm(0.9, 1, x / len);
      glow.push(gl, gl * 0.36, gl * 0.08);
    }
  }
  for (let i = 0; i < ROWS; i++) {
    for (let j = 0; j < COLS; j++) {
      const k = i * (COLS + 1) + j;
      idx.push(k, k + 1, k + COLS + 2, k, k + COLS + 2, k + COLS + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  geo.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const m = new THREE.Mesh(geo, CONE_MAT);
  m.name = 'volcano-flank';
  m.userData.dynamic = true;
  m.receiveShadow = true;
  g.add(m);
}

/** The lava lake: a crusted surface on the crater floor, inside the inner wall's foot. */
function lavaLake(g, b, cone) {
  const t = this.terrain;
  const NA = 48;
  const RH = [0, 0.15, 0.3, 0.42, 0.52, 0.56];
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= NA; i++) {
    const th = (2 * Math.PI * i) / NA;
    for (const rho of RH) {
      const x = cone.xc + rho * cone.Ra * Math.cos(th);
      const w = rho * cone.Rw * Math.sin(th);
      const p = t.toWorld(b.lipS + x, w, 0.6);
      pos.push(p.x, p.y, p.z);
      uv.push(p.x / 46, p.z / 46);
    }
  }
  const NR = RH.length;
  for (let i = 0; i < NA; i++) {
    for (let j = 0; j < NR - 1; j++) {
      const k = i * NR + j;
      idx.push(k, k + 1, k + NR, k + 1, k + NR + 1, k + NR);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const tex = lakeTextures();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.85, roughness: 0.8,
    side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  if (!tex) {
    mat.color.setHex(0x3a1a10);
    mat.emissive.setHex(0xff4a00);
    mat.emissiveIntensity = 0.6;
  }
  const m = new THREE.Mesh(geo, mat);
  m.name = 'volcano-lake';
  m.userData.dynamic = true; // its texture scrolls
  g.add(m);
  return m;
}

/** Glowing fissures down the outer flank, either side of the track, from the rim to the foot. */
function fissures(g, b, cone) {
  const t = this.terrain;
  for (const side of [-1, 1]) {
    for (const [k, u0] of [[0, 21], [1, 30], [2, 42], [3, 56]].map(([k, u]) => [k, u])) {
      const top = [];
      const bot = [];
      const xs = -8 - k * 6;
      for (let i = 0; i <= 14; i++) {
        const x = 2 - (i / 14) * (55 + k * 8);
        const u = side * (u0 + Math.sin(i * 1.7 + k) * 2.2 + i * 0.4 * k);
        const s = b.lipS + x;
        const y = coneSurface(cone, b, t, x, u) + 0.7;
        top.push(new THREE.Vector3(t.centerX(s) + u + 0.7, y, -s));
        bot.push(new THREE.Vector3(t.centerX(s) + u - 0.7, y, -s));
      }
      void xs;
      this._strip(g, top, bot, FISSURE);
    }
  }
}

/** Height of the cone's outer flank at lip-relative x, across u (for dressing laid on it). */
function coneSurface(cone, b, t, x, u) {
  const th = Math.atan2(u / cone.Rw, (x - cone.xc) / cone.Ra);
  const rho = Math.hypot((x - cone.xc) / cone.Ra, u / cone.Rw);
  const ry = cone.rimAt(th);
  const s = b.lipS + x;
  const gy = t.groundY(s, u);
  if (rho <= 1) return ry;
  const R = Math.hypot(cone.Ra * Math.cos(th), cone.Rw * Math.sin(th));
  const xr = cone.xc + cone.Ra * Math.cos(th);
  const Hr = Math.max(4, ry - t.groundY(b.lipS + xr, cone.Rw * Math.sin(th)));
  const Lf = Hr * (2 / CONE.flankSlope);
  const q = Math.min(1, ((rho - 1) * R) / Lf);
  let y = gy + (ry - gy) * (1 - q) ** 2;
  const aw = Math.abs(u);
  if (aw < CONE.corridor + CONE.blend && x < 0) {
    const k = sm(CONE.corridor, CONE.corridor + CONE.blend, aw);
    y = y * k + cone.kickY(s, Math.sign(u) * Math.min(aw, CONE.corridor)) * (1 - k);
  }
  return y;
}

/** The erupting mountain far ahead (the eruption model), right of the line inside a phone's view. */
function backgroundPeak(g, b, L, quality, yawAt) {
  const t = this.terrain;
  const apexTop = L(this._apexX(b), 0, b.zones.APEX ? b.zones.APEX.apex : b.zones.LEGEND.apex).y;
  const P = ERUPTION_PEAK;
  const sC = b.lipS + P.ahead;
  const groundC = t.groundY(sC, 0);
  const rimY = apexTop + P.rimOverApex;
  const footY = groundC - 140;
  const k = (rimY - footY) / 700;
  let side = P.side;
  const sd = 1;
  for (let tries = 0; tries < 40; tries++) {
    const cc = t.toWorld(sC, sd * side, 0);
    let ok = true;
    for (let x = -260; x <= b.landEndX + 200 && ok; x += 20) {
      const s = b.lipS + x;
      for (const u of [-20, 0, 20]) {
        const q = t.toWorld(s, sd * u, 0);
        const r = Math.hypot(q.x - cc.x, q.z - cc.z) / (k * P.squash);
        if (footY + fujiFlank(r) * k > q.y - 12) {
          ok = false;
          break;
        }
      }
    }
    if (ok) break;
    side += 10;
  }
  const cc = t.toWorld(sC, sd * side, 0);
  g.userData.peak = { k, side, rimY, footY, apexTop };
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
      m.rotation.y = yawAt(sC);
      m.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = false;
        o.receiveShadow = false;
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
}

/** ERUPTION has no built ramp, no taped funnel: the cone is the ramp. */
export const dress = {
  scaffold: false,
  funnel: false,
};
