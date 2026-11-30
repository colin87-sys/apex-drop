// APEX DROP — boss jump scenery (plans/boss-jumps). Placeholder shapes until the art pass:
// the tier zones painted on the landing, a gate over the lip and a simple stand-in for each
// jump's landmark. Every landmark sits at lip height or above it, so you see it on the windup
// (PLAN 4.4). Nothing here collides: the sim never reads it.

import * as THREE from 'three';
import { createBannerTexture } from './textures.js';
import { BOSS_KICKER } from '../sim/boss.js';

const TIER_COLORS = { ROOKIE: 0x5cc8ff, PRO: 0x40e68c, LEGEND: 0xffd000, APEX: 0xff3b8d };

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
    };
    this.zoneMats = {};
    for (const [t, c] of Object.entries(TIER_COLORS)) {
      this.zoneMats[t] = shared(
        new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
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
    // Tall masts with big flags on the lip corners: the tower's silhouette from the run-in
    for (const side of [-1, 1]) {
      const p = t.toWorld(b.lipS, side * (hw + 0.6), b.lipH);
      this._put(g, this.cyl, this.mats.steel, new THREE.Vector3(p.x, p.y + 6, p.z), 0.3, 12, 0.3);
      this._put(g, this.box, b.finale ? this.mats.gold : this.mats.flag, new THREE.Vector3(p.x + side * 1.8, p.y + 10.4, p.z), 3.6, 2.4, 0.06);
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
    const L = [];
    const R = [];
    const Lb = [];
    const Rb = [];
    for (let i = 0; i <= N; i++) {
      const s = b.lipS + x0 + ((x1 - x0) * i) / N;
      L.push(t.toWorld(s, -half, 0.1));
      R.push(t.toWorld(s, half, 0.1));
      Lb.push(t.toWorld(s, -half, -0.6));
      Rb.push(t.toWorld(s, half, -0.6));
    }
    this._strip(g, L, R, this.mats.deck, (x1 - x0) / 8);
    this._strip(g, L, Lb, this.mats.deckSide);
    this._strip(g, R, Rb, this.mats.deckSide);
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
      for (let i = 0; i <= steps; i++) {
        const s = z.s0 + ((z.s1 - z.s0) * i) / steps;
        for (const u of [-half, half]) {
          const p = t.toWorld(s, u, 0.2);
          pos.push(p.x, p.y, p.z);
        }
        if (i < steps) {
          const a = i * 2;
          idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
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
    const x = 34;
    const tu = 22;
    const top = 14;
    for (const u of [-tu, tu]) {
      for (const du of [-1.1, 1.1]) this._post(g, L, x, u + du, top, 0.5, this.mats.steel);
      // lattice rungs
      for (let y = top - 2; y > -30; y -= 3) {
        const p = L(x, u, y);
        if (p.y < this.terrain.groundY(-p.z, u)) break;
        this._put(g, this.box, this.mats.steel, p, 2.4, 0.18, 0.18);
      }
      this._put(g, this.box, this.mats.steel, L(x + 1.2, u, top + 0.3), 1.0, 0.7, 5.2);
      this._put(g, this.box, this.mats.gold, L(x + 1.2, u, top + 1.0), 0.8, 0.5, 4.6);
    }
    const rope = (u) => 1 + (top - 1) * (u / tu) ** 2;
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
    const p = this.terrain.toWorld(Lz.s0 - 20, -26, 0);
    this._frost(g, p, 3.2);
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
    const x = 40;
    this._put(g, this.box, this.mats.steel, L(x, 0, -1.5), 80, 1, 5);
    for (const u of [-30, -12, 12, 30]) this._post(g, L, x, u, -2, 1.6, this.mats.steel);
    // Signal gantries either side, tall enough to read over the kicker on the windup
    for (const u of [-14, 14]) {
      this._post(g, L, x - 4, u, 11, 0.7, this.mats.steel);
      this._put(g, this.sphere, this.mats.chair, L(x - 4, u, 11.5), 1.4, 1.4, 1.4);
    }
    for (let i = 0; i < 4; i++) {
      const u = -27 + i * 18;
      this._put(g, this.box, this.mats.train, L(x, u, 0.5), 16, 3.5, 3.4);
      this._put(g, this.box, this.mats.trainRoof, L(x, u, 2.4), 16, 0.3, 3.4);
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
}
