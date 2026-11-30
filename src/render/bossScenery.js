// APEX DROP — boss jump scenery (plans/boss-jumps). Placeholder shapes until the art pass:
// the tier zones painted on the landing, a gate over the lip and a simple stand-in for each
// jump's landmark. Nothing here collides: the sim never reads it.
//
// The hero rule (PLAN 4.6, from the Descenders boss jumps): every jump has one hero landmark on
// the centreline, about a third of the way to the first landing zone, with its top HERO_CLEAR
// metres under the lowest (ROOKIE) flight path. Even a ROOKIE skims it, it stands above the lip
// for the whole run-in, and in the air it slides right under the rider (see _hero).

import { vista } from './vista.js';
import * as THREE from 'three';
import { createBannerTexture } from './textures.js';
import { BOSS_KICKER, BOSS_PERCH, bossKick, bossPerchTop, bossPerchX, solveBossLaunch } from '../sim/boss.js';
import { BIOME_DESIGN } from '../sim/grammar.js';
import { JP, makeCherry, makeGatehouse, makePagoda, makeStoneLantern, makeTorii } from './boss/japan.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** Landmark GLBs (public/assets/landmarks), loaded once and shared; resolves null on failure. */
const landmarkCache = new Map();
function loadLandmark(name) {
  if (!landmarkCache.has(name)) {
    const url = `${import.meta.env.BASE_URL}assets/landmarks/${name}.glb`;
    landmarkCache.set(name, new GLTFLoader().loadAsync(url).then((gl) => {
      // Exported without normals (flat-shaded low poly): faceted shading like the rest of the world
      gl.scene.traverse((o) => {
        if (!o.isMesh) return;
        if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
        o.material.flatShading = true;
        o.material.userData.shared = true;
        o.geometry.userData.shared = true;
      });
      return gl.scene;
    }).catch(() => null));
  }
  return landmarkCache.get(name);
}

/** Metres between the ROOKIE flight path and the top of the hero landmark. */
const HERO_CLEAR = 3.5;

const TIER_COLORS = { ROOKIE: 0x2f8cff, PRO: 0x3fd65a, LEGEND: 0xffc81a, APEX: 0xff3b8d };

/** Boardwalk planks running across the deck (repeats along it). */
function plankTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const x = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    const shade = 118 + ((i * 37) % 5) * 9;
    x.fillStyle = `rgb(${shade + 28},${shade - 6},${shade - 52})`;
    x.fillRect(0, i * 32, 64, 30);
    x.fillStyle = 'rgb(48,34,22)';
    x.fillRect(0, i * 32 + 30, 64, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function shared(m) {
  m.userData = m.userData || {};
  m.userData.shared = true;
  return m;
}

const smooth01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export class BossScenery {
  constructor(root, terrain) {
    this.root = root;
    this.terrain = terrain;
    this.meshes = new Map();
    this.box = shared(new THREE.BoxGeometry(1, 1, 1));
    this.cyl = shared(new THREE.CylinderGeometry(0.5, 0.5, 1, 12));
    this.sphere = shared(new THREE.SphereGeometry(0.5, 16, 12));
    this.torus = shared(new THREE.TorusGeometry(1, 0.08, 8, 40));
    const std = (color, extra = {}) => shared(new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra }));
    this.mats = {
      steel: std(0x5c6670, { metalness: 0.6 }),
      cable: std(0x1b1f24),
      chair: std(0xe8412f),
      rock: std(0x8a5a3c),
      rockDark: std(0x5e3b27),
      stand: std(0x2b3440),
      crowd: std(0xff3b8d),
      snow: std(0xf4faff),
      frost: std(0xbfe6ff, { emissive: 0x2a6fa8, emissiveIntensity: 0.25 }),
      train: std(0xc23b22),
      trainRoof: std(0x3a3a3a),
      container: std(0xff7a1a),
      heli: std(0x24303c),
      gold: std(0xffd000, { emissive: 0x7a5a00, emissiveIntensity: 0.4 }),
      pink: std(0xff3b8d, { emissive: 0x7a1040, emissiveIntensity: 0.5 }),
      gate: std(0x141820),
      wood: std(0x8a6a44),
      scaffold: std(0xb8c2cc, { metalness: 0.7, roughness: 0.35 }),
      flag: std(0xff3b8d, { side: THREE.DoubleSide }),
      rider: std(0x2a6fff),
      helmet: std(0xffffff),
      skirt: std(0x2a2622, { side: THREE.DoubleSide, roughness: 0.85 }),
      coping: std(0xff3b8d, { emissive: 0xa0154f, emissiveIntensity: 0.7, side: THREE.DoubleSide }),
      tape: shared(new THREE.MeshBasicMaterial({ color: 0xff2a2a })),
      tapeWhite: shared(new THREE.MeshBasicMaterial({ color: 0xffffff })),
      deck: shared(new THREE.MeshStandardMaterial({ map: plankTexture(), roughness: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })),
      deckSide: std(0x4a3524),
      vermilion: std(0xe2401c, { roughness: 0.6 }),
      roofDark: std(0x2b2d36, { roughness: 0.8 }),
      lantern: std(0xffb347, { emissive: 0xff7a1a, emissiveIntensity: 1.2 }),
      blossom: std(0xffb7d5),
      trunk: std(0x5a3b2a),
      ice: std(0xcfeeff, { roughness: 0.25, metalness: 0.1 }),
      water: std(0x0d3550, { roughness: 0.15 }),
      shark: std(0x6f8496),
      belly: std(0xf2f5f7),
      mouth: std(0x5a1020),
      tooth: std(0xffffff),
      stage: std(0x15161c),
      screen: std(0xff3b8d, { emissive: 0xff3b8d, emissiveIntensity: 0.9 }),
      speaker: std(0x0b0b0e),
      hull: std(0x5a3a22),
      sail: std(0x1a1a1f, { side: THREE.DoubleSide }),
      cannon: std(0x1b1b1b, { metalness: 0.6 }),
      lava: std(0xff5a12, { emissive: 0xff4a00, emissiveIntensity: 1.4, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      ash: std(0x2c2a2a, { roughness: 0.95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
      snowCap: std(0xffffff),
      farCone: shared(new THREE.MeshBasicMaterial({ color: 0x4a3a48, fog: false })),
      farCap: shared(new THREE.MeshBasicMaterial({ color: 0xffe6d8, fog: false })),
      farSmoke: shared(new THREE.MeshBasicMaterial({ color: 0x5a5058, transparent: true, opacity: 0.8, fog: false, depthWrite: false })),
      flame: shared(new THREE.MeshBasicMaterial({ color: 0xffa21a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })),
      laserG: shared(new THREE.MeshBasicMaterial({ color: 0x3dff7a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })),
      laserP: shared(new THREE.MeshBasicMaterial({ color: 0xff3bd0, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })),
      cloud: shared(new THREE.MeshStandardMaterial({ color: 0xfff1ea, transparent: true, opacity: 0.72, roughness: 1, depthWrite: false })),
      smoke: shared(new THREE.MeshStandardMaterial({ color: 0x6b6b70, transparent: true, opacity: 0.75, roughness: 1, depthWrite: false })),
      smokeDark: shared(new THREE.MeshStandardMaterial({ color: 0x302e30, transparent: true, opacity: 0.85, roughness: 1, depthWrite: false })),
    };
    this.cone = shared(new THREE.ConeGeometry(0.5, 1, 4, 1));
    this.coneR = shared(new THREE.ConeGeometry(0.5, 1, 16, 1));
    this.zoneMats = {};
    for (const [t, c] of Object.entries(TIER_COLORS)) {
      this.zoneMats[t] = shared(
        new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.82, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
      );
    }
  }

  setTerrain(terrain) {
    this.terrain = terrain;
  }

  sync(bossJumps, dispose) {
    const active = new Set();
    for (const b of bossJumps) {
      active.add(b.id);
      if (!this.meshes.has(b.id)) {
        const g = this._build(b);
        this.meshes.set(b.id, g);
        this.root.add(g);
      }
    }
    for (const [id, g] of this.meshes) {
      if (!active.has(id)) {
        this.root.remove(g);
        dispose(g);
        this.meshes.delete(id);
      }
    }
  }

  clear(dispose) {
    for (const g of this.meshes.values()) {
      this.root.remove(g);
      dispose(g);
    }
    this.meshes.clear();
  }

  // ---------- helpers in the lip frame: x metres past the lip, u across, y above the lip line ----------
  _frame(b) {
    const t = this.terrain;
    const y0 = t.groundY(b.lipS, 0) + b.lipH;
    const g0 = b.approachGrade;
    return (x, u, y) => {
      const s = b.lipS + x;
      return new THREE.Vector3(t.centerX(s) + u, y0 + g0 * x + y, -s);
    };
  }

  /**
   * The hero landmark's spot: x past the lip (35 % of the way to the ROOKIE zone, 22-70 m) and
   * `top`, its height above the lip line there (HERO_CLEAR under the ROOKIE arc, which is the
   * sim's own float solve at the biome's design speed). `arc(x)` is that ROOKIE path.
   */
  _hero(b, frac = 0.35, maxX = 70) {
    const R = b.zones.ROOKIE;
    let v = 40;
    try {
      v = BIOME_DESIGN[this.terrain.getBiomeInfo(b.lipS).biome.id].designSpeed * 0.97;
    } catch {}
    v *= bossKick(b.n).fwd;
    const t0 = this.terrain;
    const y0 = t0.groundY(b.lipS, 0) + b.lipH;
    const H = y0 + t0.baseYSlope(b.lipS) * R.x - t0.groundY(b.lipS + R.x, 0);
    const sol = solveBossLaunch(v, R.x, R.apex, H);
    const arc = (x) => {
      const t = x / v;
      return sol.vy * t - 0.5 * sol.g * t * t;
    };
    // frac 'apex': under the ROOKIE apex, where the landmark can stand tallest
    let x = frac === 'apex' ? Math.min(R.x0 - 25, (v * sol.vy) / sol.g) : Math.min(maxX, Math.max(22, R.x0 * frac));
    if (b.gap) x = Math.min(b.gap.x1 - 12, Math.max(b.gap.x0 + 12, x));
    return { x, top: arc(x) - HERO_CLEAR, arc };
  }

  /**
   * Lip-frame height (above the lip line) of tier `tier`'s flight at x, from the sim's own float
   * solve at that tier's typical lip speed for the biome.
   */
  _tierArc(b, tier) {
    const z = b.zones[tier];
    let v = 40;
    try {
      v = BIOME_DESIGN[this.terrain.getBiomeInfo(b.lipS).biome.id].designSpeed;
    } catch {}
    v *= { ROOKIE: 0.97, PRO: 1.05, LEGEND: 1.13, APEX: 1.2 }[tier] * bossKick(b.n).fwd;
    const t0 = this.terrain;
    const y0 = t0.groundY(b.lipS, 0) + b.lipH;
    const H = y0 + t0.baseYSlope(b.lipS) * z.x - t0.groundY(b.lipS + z.x, 0);
    const sol = solveBossLaunch(v, z.x, z.apex, H);
    return (x) => {
      const t = x / v;
      return sol.vy * t - 0.5 * sol.g * t * t;
    };
  }

  /**
   * The hero's frame: a pair of tall pieces either side of the flight at the hero, rising
   * `above` metres over the hero top, so the landmark reads over and around the kicker from the
   * start of the run-in (our run-ins are ~3x longer than Descenders', so things must be bigger).
   */
  _pylons(g, b, L, hero, u, above, w, mat, cap = null) {
    const t = this.terrain;
    for (const side of [-1, 1]) {
      const top = L(hero.x, side * u, hero.top + above);
      const gy = t.groundY(b.lipS + hero.x, side * u);
      const h = top.y - gy;
      this._put(g, this.cyl, mat, new THREE.Vector3(top.x, gy + h / 2, top.z), w, h, w);
      if (cap) this._put(g, this.sphere, cap, new THREE.Vector3(top.x, top.y + w * 0.4, top.z), w * 1.6, w * 1.2, w * 1.6);
    }
  }

  _put(g, geo, mat, p, sx, sy, sz, rotX = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(p);
    m.scale.set(sx, sy, sz);
    if (rotX) m.rotation.x = rotX;
    m.castShadow = true;
    g.add(m);
    return m;
  }

  /** A post from the ground up to a point in the lip frame. */
  _post(g, L, x, u, yTop, w, mat) {
    const top = L(x, u, yTop);
    const gy = this.terrain.groundY(-top.z, u);
    const h = Math.max(0.5, top.y - gy);
    this._put(g, this.cyl, mat, new THREE.Vector3(top.x, gy + h / 2, top.z), w, h, w);
  }

  _build(b) {
    const g = new THREE.Group();
    const L = this._frame(b);
    const slope = Math.atan2(b.approachGrade, 1);
    this._deck(g, b);
    this._zones(g, b);
    this._arch(g, b);
    this._funnel(g, b);
    this._scaffold(g, b);
    g.userData.boss = b;
    g.userData.hero = this._hero(b);
    const fn = this[`_lm_${b.landmark.replace(/-/g, '_')}`];
    if (fn) fn.call(this, g, b, L, slope);
    return g;
  }

  /**
   * A big banner arch at the top of the run-in with the jump's name. It's tall and sits where the
   * windup starts, so the kicker tower shows under it and then stands alone at the end of the chute.
   */
  _arch(g, b) {
    const t = this.terrain;
    const s = b.windupS + 4;
    const half = 17;
    const H = 24;
    const accent = b.finale ? '#ffd000' : '#ff3b8d';
    for (const side of [-1, 1]) {
      const p = t.toWorld(s, side * half, 0);
      this._put(g, this.box, this.mats.gate, new THREE.Vector3(p.x, p.y + H / 2, p.z), 1.2, H, 1.2);
      this._put(g, this.box, b.finale ? this.mats.gold : this.mats.pink, new THREE.Vector3(p.x, p.y + H - 0.6, p.z), 1.5, 1.2, 1.5);
    }
    const c = t.toWorld(s, 0, 0);
    const y = Math.max(t.groundY(s, -half), t.groundY(s, half)) + H - 2.6;
    const tex = createBannerTexture(b.name, b.finale ? 'FINALE · THE LAST BOSS' : `BOSS JUMP ${b.n}`, accent);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, (half * 2 * 160) / 512), new THREE.MeshBasicMaterial({ map: tex }));
    plate.position.set(c.x, y, c.z);
    g.add(plate);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, (half * 2 * 160) / 512), this.mats.gate);
    back.position.set(c.x, y, c.z - 0.05);
    back.rotation.y = Math.PI;
    g.add(back);
  }

  /** A thin box from world point a to world point c. */
  _beam(g, a, c, w, h, mat) {
    const m = new THREE.Mesh(this.box, mat);
    m.position.set((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2);
    m.scale.set(w, h, Math.hypot(c.x - a.x, c.y - a.y, c.z - a.z) + 0.05);
    m.lookAt(c.x, c.y, c.z);
    g.add(m);
    return m;
  }

  /** A strip mesh between two rows of world points (top and bottom), for skirts and decks. */
  _strip(g, top, bottom, mat, uvLen = 0) {
    const pos = [];
    const uv = [];
    const idx = [];
    for (let i = 0; i < top.length; i++) {
      pos.push(top[i].x, top[i].y, top[i].z, bottom[i].x, bottom[i].y, bottom[i].z);
      const v = uvLen ? (i / (top.length - 1)) * uvLen : 0;
      uv.push(0, v, 1, v);
      if (i < top.length - 1) {
        const k = i * 2;
        idx.push(k, k + 1, k + 3, k, k + 3, k + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    g.add(m);
    return m;
  }

  /**
   * The boss kicker as a tower: solid dark timber walls on both sides from the snow up to the
   * riding surface (so it reads as one mass on the skyline from the top of the run-in), a glowing
   * coping stripe along each edge, steel outriggers bracing it, and tall masts with flags at the lip.
   */
  _scaffold(g, b) {
    const t = this.terrain;
    const len = b.lipS - b.rampS;
    const hw = BOSS_KICKER.width / 2;
    const lift = (x) => {
      const k = Math.max(0, Math.min(1, x / len));
      return k * k * b.lipH;
    };
    const N = 18;
    for (const side of [-1, 1]) {
      const u = side * hw;
      const top = [];
      const bot = [];
      const cop = [];
      for (let i = 0; i <= N; i++) {
        const x = (len * i) / N;
        top.push(t.toWorld(b.rampS + x, u, lift(x)));
        bot.push(t.toWorld(b.rampS + x, u, -0.4));
        cop.push(t.toWorld(b.rampS + x, u, Math.max(0, lift(x) - 0.7)));
      }
      this._strip(g, top, bot, this.mats.skirt);
      this._strip(g, top, cop, this.mats.coping);
      // Steel outriggers: a post 3.5 m outside the wall, braced into it, every few metres
      for (let i = 3; i <= 8; i++) {
        const x = (len * i) / 8;
        const h = lift(x);
        if (h < 3) continue;
        const ou = side * (hw + 3.5);
        const foot = t.toWorld(b.rampS + x, ou, 0);
        const head = t.toWorld(b.rampS + x, ou, h * 0.8);
        this._beam(g, foot, head, 0.3, 0.3, this.mats.scaffold);
        this._beam(g, head, t.toWorld(b.rampS + x, u, h - 0.8), 0.22, 0.22, this.mats.scaffold);
        this._beam(g, foot, t.toWorld(b.rampS + x, u, h * 0.4), 0.18, 0.18, this.mats.scaffold);
        for (let y = 3; y < h * 0.8; y += 3.5) {
          this._beam(g, t.toWorld(b.rampS + x, ou, y), t.toWorld(b.rampS + x, u, y), 0.14, 0.14, this.mats.scaffold);
        }
      }
    }
    // Front face of the lip (the wall you see from the landing) and a pink coping across the lip
    const lip = t.toWorld(b.lipS, 0, 0);
    this._put(g, this.box, this.mats.skirt, new THREE.Vector3(lip.x, lip.y + b.lipH / 2 - 0.2, lip.z - 0.3), hw * 2, b.lipH + 0.4, 0.5);
    this._put(g, this.box, this.mats.coping, new THREE.Vector3(lip.x, lip.y + b.lipH - 0.3, lip.z - 0.6), hw * 2 + 0.4, 0.6, 0.3);
    // Lattice towers on the lip corners, from the snow to above the lip, with floodlights and big
    // flags on top: the tower's silhouette from the run-in (as in the reference art)
    for (const side of [-1, 1]) {
      const p = t.toWorld(b.lipS, side * (hw + 1.4), b.lipH);
      const gy = t.groundY(b.lipS, side * (hw + 1.4));
      const top = p.y + 7;
      const w = 1.1;
      for (const [dx, dz] of [[-w, -w], [w, -w], [-w, w], [w, w]]) {
        this._put(g, this.box, this.mats.gate, new THREE.Vector3(p.x + dx, (gy + top) / 2, p.z + dz), 0.22, top - gy, 0.22);
      }
      for (let y = gy + 2.5; y < top; y += 3) {
        this._beam(g, new THREE.Vector3(p.x - w, y, p.z - w), new THREE.Vector3(p.x + w, y + 3, p.z - w), 0.1, 0.1, this.mats.gate);
        this._beam(g, new THREE.Vector3(p.x - w, y + 3, p.z + w), new THREE.Vector3(p.x + w, y, p.z + w), 0.1, 0.1, this.mats.gate);
      }
      this._put(g, this.box, this.mats.gate, new THREE.Vector3(p.x, top, p.z), 2.8, 0.4, 2.8);
      this._put(g, this.box, this.mats.helmet, new THREE.Vector3(p.x - 0.6, top + 0.7, p.z + 0.9), 0.9, 0.7, 0.3);
      this._put(g, this.box, this.mats.helmet, new THREE.Vector3(p.x + 0.6, top + 0.7, p.z + 0.9), 0.9, 0.7, 0.3);
      this._put(g, this.cyl, this.mats.steel, new THREE.Vector3(p.x, top + 3.5, p.z), 0.2, 7, 0.2);
      this._put(g, this.box, b.finale ? this.mats.gold : this.mats.flag, new THREE.Vector3(p.x + side * 1.8, top + 5.8, p.z), 3.6, 2.4, 0.06);
    }
  }

  /**
   * Taped run-in: red and white tape on posts down both sides of the windup, from the full lane
   * width at the top to the kicker's width at its foot, so the pack funnels onto the ramp.
   */
  _funnel(g, b) {
    const t = this.terrain;
    const hw = BOSS_KICKER.width / 2;
    const s0 = b.windupS + 10;
    const s1 = b.rampS - 2;
    const n = Math.max(4, Math.round((s1 - s0) / 12));
    const uAt = (k) => {
      // Full width for the first 40 %, then narrowing to the kicker's walls
      const f = Math.max(0, (k - 0.4) / 0.6);
      return 15.5 + (hw + 0.6 - 15.5) * (f * f * (3 - 2 * f));
    };
    for (const side of [-1, 1]) {
      let prev = null;
      for (let i = 0; i <= n; i++) {
        const k = i / n;
        const s = s0 + (s1 - s0) * k;
        const u = side * uAt(k);
        const base = t.toWorld(s, u, 0);
        this._put(g, this.cyl, i % 2 ? this.mats.tapeWhite : this.mats.tape, new THREE.Vector3(base.x, base.y + 0.7, base.z), 0.12, 1.4, 0.12);
        const top = t.toWorld(s, u, 1.2);
        if (prev) this._beam(g, prev, top, 0.06, 0.16, i % 2 ? this.mats.tape : this.mats.tapeWhite);
        prev = top;
      }
    }
  }

  /**
   * Built landing: a long timber boardwalk laid over the snow from the knuckle (or the far rim of a
   * gap) to the end of the landing, with dark fascia boards along its edges, so from the lip you
   * see exactly where you are going to land, far below.
   */
  _deck(g, b) {
    const t = this.terrain;
    const half = 12.5;
    const x0 = b.gap ? b.gap.x1 + 2 : b.knuckleX - 4;
    const x1 = b.landEndX + 6;
    const N = Math.max(8, Math.round((x1 - x0) / 4));
    // The deck follows the snow across the run as well as down it (a few columns, not one chord:
    // a chord across a dished landing floats above its middle and the rider sinks into it)
    const COLS = 8;
    const rows = [];
    for (let c = 0; c <= COLS; c++) rows.push([]);
    const Lb = [];
    const Rb = [];
    for (let i = 0; i <= N; i++) {
      const s = b.lipS + x0 + ((x1 - x0) * i) / N;
      for (let c = 0; c <= COLS; c++) rows[c].push(t.toWorld(s, -half + (2 * half * c) / COLS, 0.06));
      Lb.push(t.toWorld(s, -half, -0.6));
      Rb.push(t.toWorld(s, half, -0.6));
    }
    const L = rows[0];
    const R = rows[COLS];
    for (let c = 0; c < COLS; c++) this._strip(g, rows[c], rows[c + 1], this.mats.deck, (x1 - x0) / 8);
    this._strip(g, L, Lb, this.mats.deckSide);
    this._strip(g, R, Rb, this.mats.deckSide);
    // Over a gap the deck stands on a timber trestle: a fascia under its front edge and braced legs
    // down into the gap, so from the lip it reads as a built platform on the far side
    if (b.gap) {
      const s0 = b.lipS + x0;
      const F = [];
      const Fb = [];
      for (let i = 0; i <= 10; i++) {
        const u = -half + (2 * half * i) / 10;
        F.push(t.toWorld(s0, u, 0.1));
        Fb.push(t.toWorld(s0, u, -2.2));
      }
      this._strip(g, F, Fb, this.mats.deckSide);
      // Legs stand just out in the gap, in front of the rim wall
      const sl = b.lipS + b.gap.x1 - 1.2;
      const at = (u, y) => {
        const p = t.toWorld(sl, u, 0);
        p.y = t.toWorld(s0, u, 0).y + y;
        return p;
      };
      const legH = Math.min(30, b.gap.depth * 0.6);
      for (let i = 0; i <= 5; i++) {
        const u = -half + (2 * half * i) / 5;
        this._beam(g, at(u, -legH), at(u, 0), 0.5, 0.5, this.mats.deckSide);
        if (i < 5) {
          const u2 = -half + (2 * half * (i + 1)) / 5;
          for (let y = 4; y < legH; y += 8) {
            this._beam(g, at(u, -y), at(u2, -y - 6), 0.25, 0.25, this.mats.deckSide);
            this._beam(g, at(u2, -y), at(u, -y - 6), 0.25, 0.25, this.mats.deckSide);
          }
        }
      }
    }
    // Rail posts with pink rope along both edges
    for (const side of [-1, 1]) {
      let prev = null;
      for (let x = x0; x <= x1; x += 10) {
        const base = t.toWorld(b.lipS + x, side * (half + 0.3), 0);
        this._put(g, this.cyl, this.mats.deckSide, new THREE.Vector3(base.x, base.y + 0.6, base.z), 0.18, 1.2, 0.18);
        const top = t.toWorld(b.lipS + x, side * (half + 0.3), 1.1);
        if (prev) this._beam(g, prev, top, 0.08, 0.08, this.mats.coping);
        prev = top;
      }
    }
  }

  /** Tier zones painted across the landing, following the snow. */
  _zones(g, b) {
    const t = this.terrain;
    const half = 11;
    for (const tier of b.tierNames) {
      const z = b.zones[tier];
      const steps = Math.max(2, Math.round((z.s1 - z.s0) / 3));
      const pos = [];
      const idx = [];
      const C = 8; // columns across, so the paint follows a dished landing like the deck
      for (let i = 0; i <= steps; i++) {
        const s = z.s0 + ((z.s1 - z.s0) * i) / steps;
        for (let c = 0; c <= C; c++) {
          const p = t.toWorld(s, -half + (2 * half * c) / C, 0.12);
          pos.push(p.x, p.y, p.z);
        }
        if (i < steps) {
          for (let c = 0; c < C; c++) {
            const a = i * (C + 1) + c;
            const d = a + C + 1;
            idx.push(a, a + 1, d + 1, a, d + 1, d);
          }
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(idx);
      const mesh = new THREE.Mesh(geo, this.zoneMats[tier]);
      mesh.renderOrder = 2;
      g.add(mesh);
      // A marker pole each side at the zone start, topped in the tier colour
      for (const u of [-half - 1.5, half + 1.5]) {
        const p = t.toWorld(z.s0, u, 0);
        this._put(g, this.cyl, this.mats.steel, new THREE.Vector3(p.x, p.y + 2, p.z), 0.25, 4, 0.25);
        this._put(g, this.sphere, this.zoneMats[tier], new THREE.Vector3(p.x, p.y + 4.3, p.z), 1.1, 1.1, 1.1);
      }
    }
  }

  // ---------- landmarks ----------
  /**
   * LIFT GAP: a full-size chairlift crossing under the jump. Lattice towers stand 16 m tall on
   * both sides of the run and the haul rope sags between them to 1 m above the lip mid-run, with
   * riders on the chairs. You see the towers over the kicker; on the kicker you see the line.
   */
  _lm_chairlift(g, b, L) {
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

  /**
   * CANYON GAP: the terrain itself is cut away (planner), so this adds rock fins rising out of
   * the gap, rocky rims either side and a red MAKE IT line on the far rim.
   */
  _lm_canyon_gap(g, b, L) {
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

  /** STADIUM BOOTER: grandstands either side of the landing, facing it. */
  _lm_grandstand(g, b, L) {
    const P = b.zones.PRO;
    for (const side of [-1, 1]) {
      for (let r = 0; r < 4; r++) {
        const u = side * (18 + r * 2.4);
        const p = this.terrain.toWorld(P.s0 + 10, u, 0);
        const h = 2 + r * 2.2;
        this._put(g, this.box, this.mats.stand, new THREE.Vector3(p.x, p.y + h / 2, p.z), 2.4, h, 60);
        this._put(g, this.box, this.mats.crowd, new THREE.Vector3(p.x, p.y + h + 0.5, p.z), 1.6, 1, 58);
      }
    }
  }

  /** BIG FROST: a giant snowman-ish statue beside the landing. */
  _frost(g, base, scale) {
    const parts = [
      [0, 6, 12],
      [0, 15, 9],
      [0, 22.5, 6.5],
    ];
    for (const [, y, d] of parts) this._put(g, this.sphere, this.mats.frost, new THREE.Vector3(base.x, base.y + y * scale, base.z), d * scale, d * scale, d * scale);
    this._put(g, this.box, this.mats.gold, new THREE.Vector3(base.x, base.y + 26.5 * scale, base.z), 6 * scale, 0.8 * scale, 6 * scale);
  }

  _lm_big_frost_beside(g, b, L) {
    const p = this.terrain.toWorld(b.zones.PRO.s0, -24, 0);
    this._frost(g, p, 2.8);
  }

  /** THE GIANT'S BOARD: Big Frost holds his snowboard out over the LEGEND zone, lined with boost pads. */
  _lm_big_frost_board(g, b, L, slope) {
    const Lz = b.zones.LEGEND;
    // Big Frost stands on the centreline, his gold cap the hero top: you clear his head
    const hero = this._hero(b);
    const p = this.terrain.toWorld(b.lipS + hero.x, 0, 0);
    const capY = L(hero.x, 0, hero.top).y;
    this._frost(g, p, Math.max(1, (capY - p.y) / 26.9));
    this._pylons(g, b, L, hero, 30, 26, 6, this.mats.frost, this.mats.snow);
    const mid = (Lz.s0 + Lz.s1) / 2;
    const top = this.terrain.toWorld(mid, 0, 1.2);
    this._put(g, this.box, this.mats.gold, top, 9, 0.6, Lz.s1 - Lz.s0 + 8, slope * 0.6);
    for (let i = 0; i < 3; i++) {
      const s = Lz.s0 + 4 + i * ((Lz.s1 - Lz.s0 - 8) / 2);
      this._put(g, this.box, this.mats.pink, this.terrain.toWorld(s, 0, 1.6), 5, 0.2, 3, slope * 0.6);
    }
  }

  /** FREIGHT GAP: a freight train on a trestle crossing 40 m out, roof 2.5 m above the lip. */
  _lm_freight_bridge(g, b, L) {
    // A truss viaduct across the canyon; the train's roof is the hero top, right under you
    const hero = this._hero(b);
    const x = hero.x;
    const roof = hero.top;
    const deck = roof - 4.6;
    this._put(g, this.box, this.mats.steel, L(x, 0, deck - 0.6), 120, 1.4, 6);
    for (let u = -54; u <= 54; u += 12) this._post(g, L, x, u, deck - 1.2, 2.2, this.mats.steel);
    for (const dz of [-3, 3]) for (let u = -54; u < 54; u += 12) {
      const a = L(x + dz * 0.01, u, deck - 1.3);
      const c = L(x + dz * 0.01, u + 12, deck - 9);
      a.z += dz;
      c.z += dz;
      this._beam(g, a, c, 0.4, 0.4, this.mats.steel);
    }
    // Signal gantries either side, tall enough to read over the kicker on the windup
    for (const u of [-14, 14]) {
      this._post(g, L, x - 4, u, roof + 26, 1.2, this.mats.steel);
      this._put(g, this.sphere, this.mats.chair, L(x - 4, u, roof + 26.5), 2.4, 2.4, 2.4);
    }
    for (let i = 0; i < 4; i++) {
      const u = -27 + i * 18;
      this._put(g, this.box, this.mats.train, L(x, u, roof - 2.1), 16, 3.8, 3.4);
      this._put(g, this.box, this.mats.trainRoof, L(x, u, roof - 0.1), 16, 0.3, 3.4);
    }
  }

  /** SKYHOOK: a container hung under two helicopters, its top 3 m above the lip, 70 m out. */
  _lm_container_lift(g, b, L) {
    const x = 70;
    this._put(g, this.box, this.mats.container, L(x, 0, 0.5), 12, 5, 2.6);
    for (const u of [-16, 16]) {
      const h = L(x, u, 24);
      this._put(g, this.sphere, this.mats.heli, h, 4, 3, 8);
      this._put(g, this.box, this.mats.heli, new THREE.Vector3(h.x, h.y + 2, h.z), 14, 0.15, 0.6);
      const c = L(x, u * 0.4, 3);
      const mid = h.clone().add(c).multiplyScalar(0.5);
      const line = this._put(g, this.box, this.mats.cable, mid, 0.1, h.distanceTo(c), 0.1);
      line.rotation.z = Math.atan2(h.x - c.x, h.y - c.y) * -1;
    }
  }

  /** THE MOUTH: a huge rock arch over the landing. */
  _lm_mouth_arch(g, b, L) {
    const P = b.zones.PRO;
    const p = this.terrain.toWorld(P.s0, 0, 0);
    const r = 26;
    const m = this._put(g, this.torus, this.mats.rockDark, new THREE.Vector3(p.x, p.y + 6, p.z), r, r, r * 1.5);
    m.scale.set(r, r, 40);
  }

  /** THE APEX DROP: a ring of light above the APEX zone and a tower on the take-off. */
  _lm_apex_tower(g, b, L) {
    const A = b.zones.APEX;
    const p = this.terrain.toWorld((A.s0 + A.s1) / 2, 0, 14);
    this._put(g, this.torus, this.mats.pink, p, 10, 10, 10);
    for (const u of [-14, 14]) this._post(g, L, -4, u, 22, 1.4, this.mats.pink);
  }

  // ---------- show moments (cosmetic; each fires when this player's own rider reaches it) ----------
  /** Lip-frame x and height above the lip line of the LEGEND arc's apex (where show moments aim). */
  _apexX(b) {
    const L = b.zones.LEGEND;
    const A = Math.max(1, L.apex);
    return L.x * (Math.sqrt(A) / (Math.sqrt(A) + Math.sqrt(A + L.drop)));
  }

  /** Per-frame: animate ambient set pieces and fire show moments for the player's rider. */
  update(game, dt) {
    // Open the valley over the run-in to a jump with the mountain on the horizon, and close it
    // again after the landing; smooth in s, so it reads as the walls falling away as you ride.
    let open = 0;
    for (const g of this.meshes.values()) {
      const v = g.userData.valley;
      if (!v) continue;
      const s = game.s;
      const k = Math.min(smooth01((s - v[0]) / (v[1] - v[0])), 1 - smooth01((s - v[2]) / (v[3] - v[2])));
      if (k > open) open = k;
    }
    vista.open = open;
    for (const g of this.meshes.values()) {
      const u = g.userData;
      if (!u.anim) continue;
      const b = u.boss;
      const ba = game.mode === 'air' ? game.bossAir : null;
      const due = u.fireX !== undefined ? game.s >= b.lipS + u.fireX : game.airT > (ba?.T || 2) * 0.22;
      if (ba && ba.boss && ba.boss.id === b.id && !u.fired && due) {
        u.fired = true;
        u.showT = 0;
      }
      if (!ba && game.s < b.windupS) u.fired = false; // a new lap or a reset re-arms it
      if (u.showT !== undefined && u.showT >= 0) u.showT += dt;
      u.clock = (u.clock || 0) + dt;
      u.anim(u, game, dt);
    }
  }

  /** The volcano on the Summit's horizon (TORII RUN, THE DROP): a snow-capped cone far down the line. */
  /**
   * The mountain on the horizon: one peak that the race keeps heading toward. Lap 1 (TORII RUN)
   * shows it far off and asleep under full snow; lap 2 (THE DROP) shows it closer, its snow
   * thinner, with a thin column of smoke; lap 3 (ERUPTION) is the finale on its crater. It is
   * drawn per jump in front of the rider (the course runs downhill, so it can't be one rock).
   */
  _volcanoHorizon(g, b, act) {
    g.userData.valley = [b.windupS - 450, b.windupS + 60, b.lipS + 450, b.lipS + 1000];
    const t = this.terrain;
    const dist = act === 1 ? 1000 : 1050;
    const k = act === 1 ? 0.8 : 1.0;
    const s = b.lipS + dist;
    const base = t.toWorld(s, 0, 0);
    const H = 760 * k;
    const R = 520 * k;
    // The course runs downhill toward it: lift lap 1's peak so it clears the run-in's horizon
    const y0 = base.y + (act === 1 ? 40 : -80);
    const cone = this._put(g, this.coneR, this.mats.farCone, new THREE.Vector3(base.x, y0 + H / 2, base.z), R * 2, H, R * 2);
    cone.castShadow = false;
    // Snow cap: full and low on lap 1, melted back to the summit on lap 2
    const capF = act === 1 ? 0.42 : 0.26;
    const cap = this._put(g, this.coneR, this.mats.farCap, new THREE.Vector3(base.x, y0 + H * (1 - capF / 2), base.z), R * 2 * capF, H * capF + 1, R * 2 * capF);
    cap.castShadow = false;
    // The Fuji model (art/landmarks/fuji-build.py) replaces the placeholder cone once loaded, at
    // its true proportions (a wide, low spread, like the real mountain), lower than the cone so
    // its skirt stays inside the far plane.
    loadLandmark('fuji-backdrop').then((src) => {
      if (!src || !cone.parent) return;
      const m = src.clone();
      const bb = new THREE.Box3().setFromObject(m);
      // A little further back than the cone, so it sits on the horizon instead of filling the
      // sky; its foot stays at the cone's height (the terrain in front hides it, like the town in
      // the photo)
      const fb = t.toWorld(b.lipS + dist * 1.3, 0, 0);
      const ky = (H * 0.8) / (bb.max.y - bb.min.y);
      m.scale.setScalar(ky);
      m.position.set(fb.x, y0 - 60 - bb.min.y * ky, fb.z);
      // Notch side (+x in the model) faces away; nothing casts or receives shadow out here
      // It is backlit by the sunset; like a painted backdrop it carries its own light (the build
      // script bakes lit and shaded sides into its colours), so it reads like the photo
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
      g.add(m);
      g.remove(cone);
      g.remove(cap);
    });
    if (act === 2) {
      // A thin column of smoke leaning off the summit: something is waking up
      for (let i = 0; i < 7; i++) {
        const r = 14 + i * 7;
        this._put(g, this.sphere, this.mats.farSmoke, new THREE.Vector3(base.x + i * i * 2.5, y0 + H + 20 + i * 42, base.z - i * 3), r * 1.6, r * 1.3, r * 1.6).castShadow = false;
      }
    }
  }

  /**
   * A cloud bank across the course before the finale run-in: you ride into white and come out on
   * the volcano's flank, so the distant peak of laps 1 and 2 turns into the ground under you.
   */
  _cloudBank(g, b, s) {
    const t = this.terrain;
    for (let i = 0; i < 46; i++) {
      const a = Math.sin(i * 12.9898) * 43758.5453;
      const r1 = a - Math.floor(a);
      const r2 = (i * 0.618034) % 1;
      const ss = s + (r1 - 0.5) * 70;
      const u = (r2 - 0.5) * 140;
      const p = t.toWorld(ss, u, 0);
      const R = 16 + r1 * 22;
      // Low puffs at the sides, high ones over the lane so the pack rides under and through them
      const y = Math.abs(u) < 20 ? 9 + r2 * 10 : 2 + r1 * 14;
      this._put(g, this.sphere, this.mats.cloud, new THREE.Vector3(p.x, p.y + y, p.z), R * 1.8, R * 0.9, R * 1.4).castShadow = false;
    }
  }

  /** TORII RUN: a tunnel of vermilion gates down the run-in, a pagoda-roof lip, a pagoda in the dip, the volcano behind. */
  _lm_torii(g, b, L) {
    const t = this.terrain;
    const yawAt = (s) => -Math.atan2(t.centerXSlope(s), 1);
    const place = (obj, s, u, dy = 0, yaw = null) => {
      const p = t.toWorld(s, u, 0);
      obj.position.set(p.x, p.y + dy, p.z);
      obj.rotation.y = yaw ?? yawAt(s);
      obj.traverse((m) => { if (m.isMesh) m.castShadow = true; });
      g.add(obj);
      return obj;
    };
    // The tunnel: Myojin torii every 6 m down the run-in, lanterns under each other gate
    // (reference: the gate-tunnel shot). It ends 70 m short of the ramp, so you burst out of
    // it into the open and see the pagoda standing over the lip.
    const s0 = b.rampS - 190;
    for (let s = s0, i = 0; s < b.rampS - 70; s += 6, i++) {
      const gy = Math.max(t.groundY(s, -14.5), t.groundY(s, 14.5));
      const gate = makeTorii({ span: 29, H: 16, r: 0.8, lanterns: i % 2 === 0 ? 2 : 0 });
      place(gate, s, 0, gy - t.groundY(s, 0));
    }
    // Stone lanterns lining the tunnel outside the posts
    for (let s = s0; s < b.rampS; s += 18) for (const side of [-1, 1]) place(makeStoneLantern(1.2), s + 3, side * 18.5);
    // A tall vermilion torii straddles the foot of the ramp: the last gate before you climb. (A
    // roof over the lip hid the pagoda from the run-in and caught the camera, so the lip is open.)
    {
      const sg = b.rampS - 4;
      const gy = Math.max(t.groundY(sg, -17), t.groundY(sg, 17));
      place(makeTorii({ span: 34, H: b.lipH + 12, r: 1.2, lanterns: 2 }), sg, 0, gy - t.groundY(sg, 0));
    }
    // The hero: a five-tier pagoda on the centreline past the lip, the tip of its gold spire
    // just under the ROOKIE path, so it slides right under you in the air
    // The pagoda is a height gauge: it stands beside the flight line, sized and placed so each
    // tier flies past its own storey (Rookie level with the third roof, Pro with the top roof,
    // Legend with the spire), so in the air you can see how high you went.
    const arcs = ['ROOKIE', 'PRO', 'LEGEND'].map((tn) => this._tierArc(b, tn));
    const LEVELS = [0.49, 0.7, 0.88]; // the model's third roof, top roof, spire (fractions of H)
    let best = null;
    for (let xx = 24; xx <= b.zones.ROOKIE.x0 - 15; xx += 2) {
      const gyx = t.groundY(b.lipS + xx, 20);
      const d = arcs.map((a) => L(xx, 0, a(xx)).y - gyx);
      const Hf = (LEVELS[0] * d[0] + LEVELS[1] * d[1] + LEVELS[2] * d[2]) / (LEVELS[0] ** 2 + LEVELS[1] ** 2 + LEVELS[2] ** 2);
      const err = d.reduce((e, di, i) => e + (di - LEVELS[i] * Hf) ** 2, 0);
      if (Hf > 20 && (!best || err < best.err)) best = { x: xx, H: Hf, err };
    }
    const hero = this._hero(b, 'apex');
    const x = best ? best.x : hero.x;
    const Hp = best ? best.H : Math.max(16, L(x, 0, hero.top + HERO_CLEAR).y + 16 - t.groundY(b.lipS + x, 20));
    // Right of the line, as in the photo from Chureito, with the eaves clear of the flight
    const PU = Hp * 0.25 + 7;
    const gy = t.groundY(b.lipS + x, PU);
    const pag = makePagoda({ H: Hp, tiers: 5 });
    place(pag, b.lipS + x, PU, gy - t.groundY(b.lipS + x, PU));
    // Storey levels for the flash as you pass: each roof and the spire, in world y
    const ROOFS = [0.25, 0.379, 0.492, 0.594, 0.703, 0.88];
    const gp = t.toWorld(b.lipS + x, PU, 0);
    const levels = ROOFS.map((f) => ({ y: gy + f * Hp, r: Hp * (0.24 - 0.02 * ROOFS.indexOf(f)) }));
    g.userData.fireX = x - 4;
    g.userData.anim = (u, game) => {
      if (u.showT === undefined || u.showT < 0) return;
      if (!u.ring) {
        // The storey you are level with lights up: a gold ring round it, swelling and fading
        const ry = game.terrain.toWorld(game.s, game.u, 0).y + game.h;
        let lv = levels[0];
        for (const l of levels) if (Math.abs(l.y - ry) < Math.abs(lv.y - ry)) lv = l;
        u.ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 6, 40), new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
        u.ring.rotation.x = Math.PI / 2;
        u.ring.position.set(gp.x, lv.y + 0.5, gp.z);
        u.ringR = lv.r;
        g.add(u.ring);
      }
      const k = Math.min(1, u.showT / 1.4);
      u.ring.scale.setScalar(u.ringR * (1 + k * 0.5));
      u.ring.material.opacity = 1 - k;
      if (k >= 1) {
        g.remove(u.ring);
        u.ring.geometry.dispose();
        u.ring.material.dispose();
        u.ring = null;
        u.showT = -1;
      }
    };
    pag.name = 'hero';
    // The hero model: the pagoda GLB (art/landmarks/pagoda-edit.py builds it from the source
    // model), scaled to the same height. The procedural pagoda stands in until it loads, and
    // stays with ?pagoda=proc.
    if (!(typeof location !== 'undefined' && new URLSearchParams(location.search).get('pagoda') === 'proc')) {
      loadLandmark('pagoda').then((src) => {
        if (!src) return;
        const m = src.clone();
        const bb = new THREE.Box3().setFromObject(m);
        const k = Hp / (bb.max.y - bb.min.y);
        const c = bb.getCenter(new THREE.Vector3());
        m.scale.setScalar(k);
        m.position.set(-c.x * k, -bb.min.y * k, -c.z * k);
        m.traverse((o) => { if (o.isMesh) o.castShadow = true; });
        pag.clear();
        pag.add(m);
      });
    }
    // The perch (sim/boss.js BOSS_PERCH): two giant torii in the landing carry a flat deck on
    // their kasagi, its near edge on the LEGEND arc. A LEGEND flight lands on it, rides across and
    // pops off the far edge; PRO and ROOKIE are on the ground by then and ride under it.
    const px = bossPerchX(b);
    if (px !== null) {
      const top = bossPerchTop(b, t);
      const D = BOSS_PERCH.deck;
      for (const xg of [px + 1.5, px + D - 1.5]) {
        const sg = b.lipS + xg;
        const gy2 = Math.max(t.groundY(sg, -27), t.groundY(sg, 27));
        place(makeTorii({ span: 54, H: top - 0.6 - gy2, r: 1.8, lanterns: 2 }), sg, 0, gy2 - t.groundY(sg, 0));
      }
      const sm = b.lipS + px + D / 2;
      const c = t.toWorld(sm, 0, 0);
      const deck = new THREE.Group();
      deck.position.set(c.x, top, c.z);
      deck.rotation.y = yawAt(sm);
      const slab = (mat, x, y, z, sx, sy, sz) => {
        const m = new THREE.Mesh(this.box, mat);
        m.position.set(x, y, z);
        m.scale.set(sx, sy, sz);
        m.castShadow = true;
        deck.add(m);
      };
      // vermilion deck, dark tiled top, gold edges (the near edge glows: the line to land on)
      slab(JP.vermilion, 0, -0.9, 0, 40, 1.6, D + 1);
      slab(JP.tile, 0, -0.05, 0, 37, 0.1, D - 1);
      slab(this.mats.lantern, 0, 0, D / 2 - 0.2, 40, 0.3, 1.2);
      for (const sx of [-1, 1]) slab(JP.gold, sx * 19.5, 0.15, 0, 1, 0.5, D + 1);
      slab(JP.gold, 0, 0, -D / 2 + 0.4, 40, 0.3, 0.8);
      g.add(deck);
      g.userData.perch = { x: px, top };
    } else {
      // others: a giant torii past the end of the landing, beyond every arc
      const sg = b.lipS + b.zones.LEGEND.x1 + 18;
      const gy2 = Math.max(t.groundY(sg, -27), t.groundY(sg, 27));
      place(makeTorii({ span: 54, H: 34, r: 1.8, lanterns: 2 }), sg, 0, gy2 - t.groundY(sg, 0));
    }
    // Cherry trees in bloom round the pagoda and down both sides of the landing, stone lanterns
    // along the deck
    let k = 0;
    for (let xx = x - 30; xx < b.landEndX; xx += 13) {
      for (const side of [-1, 1]) {
        k++;
        const u = side * (22 + ((k * 7) % 11));
        if (side * PU > 0 && Math.abs(xx - x) < Hp * 0.5) continue;
        place(makeCherry(1.4 + ((k * 3) % 5) * 0.18, k), b.lipS + xx + ((k * 5) % 7), u);
      }
    }
    for (let xx = (b.gap ? b.gap.x1 : b.knuckleX); xx < b.landEndX; xx += 16) for (const side of [-1, 1]) place(makeStoneLantern(1.1), b.lipS + xx, side * 15);
    this._volcanoHorizon(g, b, 1);
  }

  /** BREACH: a frozen lake in the gap past the lip; a giant shark bursts up through the ice at your apex. */
  _lm_breach(g, b, L) {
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

  /** THE DROP: you come in behind the main stage, fly over its roof and the crowd, and land through the crowd. */
  _lm_festival_stage(g, b, L) {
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

  /** BROADSIDE: a galleon wedged across the canyon gap; you fly between its masts as it fires a broadside. */
  _lm_galleon(g, b, L) {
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

  /** ERUPTION: fire jets down the run-in, lava in the crater, smoke columns, and the volcano erupts as you fly. */
  _lm_volcano(g, b, L) {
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
}
