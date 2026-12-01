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
import { BOSS_KICKER, bossKick, bossPerchDeck, bossPerchTop, solveBossLaunch } from '../sim/boss.js';
import { BIOME_DESIGN } from '../sim/grammar.js';
import { frostPlaceholder } from './boss/frost.js';
import { cloudBank, volcanoHorizon } from './boss/summit.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as chairlift from './boss/landmarks/chairlift.js';
import * as canyon_gap from './boss/landmarks/canyon-gap.js';
import * as big_frost_beside from './boss/landmarks/big-frost-beside.js';
import * as big_frost_board from './boss/landmarks/big-frost-board.js';
import * as freight_bridge from './boss/landmarks/freight-bridge.js';
import * as mouth_arch from './boss/landmarks/mouth-arch.js';
import * as torii from './boss/landmarks/torii.js';
import * as breach from './boss/landmarks/breach.js';
import * as festival_stage from './boss/landmarks/festival-stage.js';
import * as galleon from './boss/landmarks/galleon.js';
import * as volcano from './boss/landmarks/volcano.js';

/** `?log=1`: print each jump's draw-call stats once, when it is built. */
const LOG = typeof location !== 'undefined' && new URLSearchParams(location.search).get('log') === '1';

/**
 * One module per landmark (src/render/boss/landmarks/): `build` is its default export, called with
 * `this` = the BossScenery; `dress` its optional named export (see _build).
 */
const LANDMARKS = Object.fromEntries(
  Object.entries({ chairlift, canyon_gap, big_frost_beside, big_frost_board, freight_bridge, mouth_arch, torii, breach, festival_stage, galleon, volcano }).map(([k, m]) => [k, { build: m.default, dress: m.dress || null }]),
);

/** Landmark GLBs (public/assets/landmarks), loaded once and shared; resolves null on failure. */
const landmarkCache = new Map();
export function loadLandmark(name) {
  if (!landmarkCache.has(name)) {
    const url = `${import.meta.env?.BASE_URL ?? '/'}assets/landmarks/${name}.glb`;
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
export const HERO_CLEAR = 3.5;

export const TIER_COLORS = { ROOKIE: 0x2f8cff, PRO: 0x3fd65a, LEGEND: 0xffc81a, APEX: 0xff3b8d };

/** Boardwalk planks running across the deck (repeats along it). */
export function plankTexture() {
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

export function shared(m) {
  m.userData = m.userData || {};
  m.userData.shared = true;
  return m;
}

export const smooth01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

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
      flame: shared(new THREE.MeshBasicMaterial({ color: 0xffa21a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })),
      laserG: shared(new THREE.MeshBasicMaterial({ color: 0x3dff7a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })),
      laserP: shared(new THREE.MeshBasicMaterial({ color: 0xff3bd0, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })),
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

  /**
   * A group for a horizon promise (the far Big Frost, the Mouth, the volcano): it rises over the
   * ridge as the run-in opens the valley and sinks back as the valley closes after the landing
   * (update), so it never pops in or vanishes. `sink` is how far below its spot it hides.
   */
  _horizonGroup(g, sink) {
    const hz = new THREE.Group();
    hz.name = 'horizon';
    hz.userData.dynamic = true;
    hz.userData.horizon = sink;
    hz.visible = false;
    hz.position.y = -sink;
    g.add(hz);
    return hz;
  }

  sync(bossJumps, dispose, s = null) {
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
      // A jump with a horizon promise stays until its valley has closed (the promise has sunk)
      const v = g.userData.valley;
      if (!active.has(id) && v && s !== null && s < v[3] && s > v[0] - 600) continue;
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
   * Mark the static meshes that roof the riding line under a low perch deck (a rooftop, a torii's
   * beams): seen from under them they fill the top of the screen, so update() ghosts them while
   * the rider is beneath. High decks (Big Frost's board) are far enough up to stay solid.
   */
  _markCanopy(g, b) {
    const t = this.terrain;
    const d = bossPerchDeck(b, t);
    if (!d) return;
    // a high deck (Big Frost's board) never walls you in
    if (Math.min(d.y0 - t.groundY(b.lipS + d.x0, 0), d.y1 - t.groundY(b.lipS + d.x1, 0)) > 30) return;
    g.updateMatrixWorld(true);
    const s0 = b.lipS + d.x0 - 2;
    const s1 = b.lipS + d.x1 + 2;
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    let any = false;
    const walk = (o) => {
      if (o.userData.dynamic) return;
      if (o.isMesh && !o.isInstancedMesh) {
        box.setFromObject(o);
        const sa = -box.max.z;
        const sb = -box.min.z;
        if (sb > s0 && sa < s1 && box.max.x > t.centerX(sa) - 17 && box.min.x < t.centerX(sa) + 17) {
          // every vertex clear of the ground under it, and the lowest one low enough to wall you in
          const pos = o.geometry.attributes.position;
          let lo = Infinity;
          for (let i = 0; i < pos.count; i += Math.max(1, Math.floor(pos.count / 400))) {
            v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
            lo = Math.min(lo, v.y - t.groundY(-v.z, 0));
          }
          if (lo > 1.2 && lo < 25) {
            o.userData.canopy = true;
            any = true;
          }
        }
      }
      for (const c of o.children) walk(c);
    };
    for (const c of g.children) walk(c);
    if (any) g.userData.deck = d;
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
      const t = x / sol.v;
      return sol.vy * t - 0.5 * sol.g * t * t;
    };
    // frac 'apex': under the ROOKIE apex, where the landmark can stand tallest
    let x = frac === 'apex' ? Math.min(R.x0 - 25, (sol.v * sol.vy) / sol.g) : Math.min(maxX, Math.max(22, R.x0 * frac));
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
      const t = x / sol.v;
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

  /**
   * One static piece. It casts no shadow by default: after the bake only the kicker and pieces a
   * module marks `userData.shadow = true` cast (see _bake).
   */
  _put(g, geo, mat, p, sx, sy, sz, rotX = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(p);
    m.scale.set(sx, sy, sz);
    if (rotX) m.rotation.x = rotX;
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
    const mod = LANDMARKS[b.landmark.replace(/-/g, '_')];
    // A landmark module may dress the jump (`export const dress`): a key replaces that default
    // piece, `false` drops it. The tier paint (_zones) is the same on every jump.
    const dress = (mod && mod.dress) || {};
    const piece = (key, fn) => {
      const d = dress[key];
      if (d === false) return;
      const n0 = g.children.length;
      if (typeof d === 'function') d.call(this, g, b);
      else fn.call(this, g, b);
      // the kicker is one of the few pieces that casts a shadow after the bake
      if (key === 'scaffold') for (let i = n0; i < g.children.length; i++) g.children[i].userData.shadow = true;
    };
    piece('deck', this._deck);
    this._zones(g, b);
    piece('arch', this._arch);
    piece('funnel', this._funnel);
    piece('scaffold', this._scaffold);
    g.userData.boss = b;
    g.userData.hero = this._hero(b);
    if (mod) mod.build.call(this, g, b, L, slope);
    this._markCanopy(g, b);
    this._bake(g);
    g.userData.stats = BossScenery.count(g);
    if (LOG) console.log(`[boss] #${b.n} ${b.name}`, g.userData.stats);
    return g;
  }

  /**
   * Scenery bake (AUDIT 5): merge every static mesh in the jump's group by material into one mesh
   * per material (world matrices applied), so a jump is a few dozen draw calls, not hundreds.
   * Left alone: anything with `userData.dynamic` on it or an ancestor (animated pieces, and
   * stand-ins a GLB replaces later), InstancedMesh, skinned or multi-material meshes, and
   * transparent meshes with a renderOrder (draw order matters). After the bake only the kicker
   * and pieces marked `userData.shadow` (on them or an ancestor) cast shadows. A module may also
   * bake a dynamic group on its own (`this._bake(group)`), e.g. a stand-in a GLB replaces later.
   */
  _bake(g) {
    g.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
    const groups = new Map();
    const take = [];
    const canopy = [];
    const walk = (o, shadow) => {
      if (o.userData.dynamic) return;
      shadow = shadow || !!o.userData.shadow;
      if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && o.geometry && o.geometry.attributes.position && !o.morphTargetInfluences && !(o.material.transparent && o.renderOrder !== 0) && o.visible) {
        const geo = o.geometry;
        const attrs = Object.keys(geo.attributes).filter((k) => k === 'position' || k === 'normal' || k === 'uv').sort();
        if (o.userData.canopy && !o.material.map && o.material.color && !o.material.transparent) {
          canopy.push(o);
          take.push(o);
          for (const c of o.children) walk(c, shadow);
          return;
        }
        const key = `${o.material.uuid}|${attrs.join(',')}|${shadow ? 1 : 0}|${o.receiveShadow ? 1 : 0}|${o.renderOrder}`;
        let e = groups.get(key);
        if (!e) groups.set(key, (e = { mat: o.material, attrs, shadow, receive: o.receiveShadow, order: o.renderOrder, list: [] }));
        e.list.push(o);
        take.push(o);
      }
      for (const c of o.children) walk(c, shadow);
    };
    for (const c of g.children) walk(c, !!g.userData.shadow);
    const m4 = new THREE.Matrix4();
    for (const e of groups.values()) {
      const geos = e.list.map((o) => {
        let src = o.geometry;
        const gg = new THREE.BufferGeometry();
        if (src.index) src = src.toNonIndexed();
        for (const k of e.attrs) gg.setAttribute(k, src.attributes[k].clone());
        if (src !== o.geometry) src.dispose();
        gg.applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld));
        return gg;
      });
      const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      if (geos.length > 1) for (const x of geos) x.dispose();
      if (!merged) continue;
      const m = new THREE.Mesh(merged, e.mat);
      m.castShadow = e.shadow;
      m.receiveShadow = e.receive;
      m.renderOrder = e.order;
      m.userData.baked = e.list.length;
      merged.computeBoundingSphere();
      g.add(m);
      for (const o of e.list) {
        o.parent.remove(o);
        if (!o.geometry.userData?.shared) o.geometry.dispose();
      }
    }
    // A canopy (the roof of a low deck you ride under) becomes one vertex-coloured mesh with its
    // own material, so update() can ghost it while you are beneath it
    if (canopy.length) {
      const col = new THREE.Color();
      const geos = canopy.map((o) => {
        let src = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        const gg = new THREE.BufferGeometry();
        gg.setAttribute('position', src.attributes.position.clone());
        if (src.attributes.normal) gg.setAttribute('normal', src.attributes.normal.clone());
        else gg.computeVertexNormals();
        src.dispose();
        const mt = o.material;
        col.copy(mt.color);
        if (mt.emissive) col.add(mt.emissive.clone().multiplyScalar(mt.emissiveIntensity ?? 1));
        const n = gg.attributes.position.count;
        const c = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          c[i * 3] = Math.min(1, col.r);
          c[i * 3 + 1] = Math.min(1, col.g);
          c[i * 3 + 2] = Math.min(1, col.b);
        }
        gg.setAttribute('color', new THREE.BufferAttribute(c, 3));
        gg.applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld));
        return gg;
      });
      const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      if (geos.length > 1) for (const x of geos) x.dispose();
      if (merged) {
        merged.computeBoundingSphere();
        const m = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 }));
        m.receiveShadow = true;
        m.userData.baked = canopy.length;
        m.userData.canopy = true;
        g.add(m);
        g.userData.canopy = [m];
      }
      for (const o of canopy) {
        o.parent.remove(o);
        if (!o.geometry.userData?.shared) o.geometry.dispose();
      }
    }
    // Drop the groups the bake emptied
    const prune = (o) => {
      for (const c of [...o.children]) {
        prune(c);
        if (!c.isMesh && !c.isLight && !c.isCamera && !c.isPoints && !c.isLine && !c.isSprite && c.children.length === 0 && c.type === 'Group' && !c.userData.dynamic && c.name !== 'hero') o.remove(c);
      }
    };
    prune(g);
  }

  /**
   * Draw-call count for a jump's group: { meshes, shadowCasters, materials, triangles, static }.
   * `static` leaves out InstancedMesh and pieces under `userData.dynamic` (the budget is on it).
   */
  static count(g) {
    let meshes = 0;
    let statics = 0;
    let shadowCasters = 0;
    let triangles = 0;
    const mats = new Set();
    const walk = (o, dyn) => {
      dyn = dyn || !!o.userData.dynamic;
      if (o.isMesh && !dyn && !o.isInstancedMesh) statics++;
      for (const c of o.children) walk(c, dyn);
    };
    walk(g, false);
    g.traverse((o) => {
      if (!o.isMesh) return;
      meshes++;
      if (o.castShadow) shadowCasters++;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) mats.add(m);
      const geo = o.geometry;
      const tri = (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
      triangles += tri * (o.isInstancedMesh ? o.count : 1);
    });
    return { meshes, shadowCasters, materials: mats.size, triangles: Math.round(triangles), static: statics };
  }

  /** Stats for a built jump (by planner id), or null: { meshes, shadowCasters, materials, triangles }. */
  stats(id) {
    const g = this.meshes.get(id);
    return g ? BossScenery.count(g) : null;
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

  /** BIG FROST placeholder (src/render/boss/frost.js). */
  _frost(g, base, scale) {
    return frostPlaceholder.call(this, g, base, scale);
  }

  /** The mountain on the Summit's horizon (src/render/boss/summit.js). */
  _volcanoHorizon(g, b, act) {
    return volcanoHorizon.call(this, g, b, act);
  }

  /** The finale's cloud bank (src/render/boss/summit.js). */
  _cloudBank(g, b, s) {
    return cloudBank.call(this, g, b, s);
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
      // the jump's horizon promise rises and sinks with its own valley
      for (const hz of g.children) {
        if (hz.userData.horizon === undefined) continue;
        hz.position.y = -(1 - k) * hz.userData.horizon;
        hz.visible = k > 0.002;
      }
    }
    vista.open = open;
    // Ghost a low deck's roof while the rider rides beneath it, so it never walls off the view
    for (const g of this.meshes.values()) {
      const u = g.userData;
      if (!u.canopy || !u.deck) continue;
      const d = u.deck;
      const b = u.boss;
      const xr = game.s - b.lipS;
      const ba = game.bossAir;
      const onDeck = ba && ba.perched;
      let under = false;
      if (!onDeck && xr > d.x0 - 14 && xr < d.x1 + 4) {
        const y = this.terrain.groundY(game.s, game.u || 0) + (game.h || 0);
        under = y < bossPerchTop(b, this.terrain, Math.max(d.x0, Math.min(d.x1, xr))) - 1;
      }
      u.canopyK = Math.max(0, Math.min(1, (u.canopyK || 0) + (under ? 1 : -1) * dt * 4));
      const op = 1 - 0.78 * smooth01(u.canopyK);
      for (const m of u.canopy) {
        const ghost = op < 0.99;
        if (m.material.transparent !== ghost) {
          m.material.transparent = ghost;
          m.material.depthWrite = !ghost;
          m.material.needsUpdate = true;
        }
        m.material.opacity = op;
      }
    }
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


}
