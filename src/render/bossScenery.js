// APEX DROP — boss jump scenery (plans/boss-jumps). Placeholder shapes until the art pass:
// the tier zones painted on the landing, a gate over the lip and a simple stand-in for each
// jump's landmark. Every landmark sits at lip height or above it, so you see it on the windup
// (PLAN 4.4). Nothing here collides: the sim never reads it.

import * as THREE from 'three';

const TIER_COLORS = { ROOKIE: 0x5cc8ff, PRO: 0x40e68c, LEGEND: 0xffd000, APEX: 0xff3b8d };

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
    this._zones(g, b);
    // Gate over the lip: two posts and a banner beam
    const hw = 9;
    for (const side of [-1, 1]) this._post(g, L, -2, side * hw, 7, 0.6, this.mats.gate);
    this._put(g, this.box, b.finale ? this.mats.pink : this.mats.gold, L(-2, 0, 7), hw * 2 + 0.6, 1.1, 0.4, slope);
    const fn = this[`_lm_${b.landmark.replace(/-/g, '_')}`];
    if (fn) fn.call(this, g, b, L, slope);
    return g;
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
          const p = t.toWorld(s, u, 0.12);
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
   * LIFT GAP: a chairlift line crossing the landing. Tall towers either side stand out over the
   * kicker on the windup; the haul rope sags between them to 1 m above the lip mid-track.
   */
  _lm_chairlift(g, b, L) {
    const x = 30;
    const tu = 15;
    const top = 9;
    for (const u of [-tu, tu]) {
      this._post(g, L, x, u, top, 1.3, this.mats.steel);
      this._put(g, this.box, this.mats.steel, L(x + 1.1, u, top), 1.2, 0.6, 4.2);
    }
    // Haul rope: a sag from the tower tops to +1 at the middle, both lines
    const rope = (u) => 1 + (top - 1) * (u / tu) ** 2;
    for (const dx of [0, 2.2]) {
      const n = 12;
      for (let i = 0; i < n; i++) {
        const u0 = -tu + (2 * tu * i) / n;
        const u1 = -tu + (2 * tu * (i + 1)) / n;
        const a = L(x + dx, u0, rope(u0));
        const c = L(x + dx, u1, rope(u1));
        const seg = this._put(g, this.box, this.mats.cable, a.clone().add(c).multiplyScalar(0.5), a.distanceTo(c) + 0.05, 0.2, 0.2);
        seg.rotation.z = Math.atan2(c.y - a.y, c.x - a.x);
      }
    }
    for (const u of [-9, -3, 3, 9]) {
      const y = rope(u);
      this._put(g, this.box, this.mats.cable, L(x, u, y - 1.3), 0.12, 2.6, 0.12);
      this._put(g, this.box, this.mats.chair, L(x, u, y - 3), 2, 0.45, 1);
      this._put(g, this.box, this.mats.chair, L(x - 0.45, u, y - 2.3), 2, 1.2, 0.18);
    }
  }

  /** CANYON GAP: rock fins either side of the lip and a red MAKE IT line across the gap's far rim. */
  _lm_canyon_gap(g, b, L) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const x = 6 + i * 14;
        const h = 16 + ((i * 7) % 9);
        this._post(g, L, x, side * (16 + (i % 2) * 4), h - 8, 6 + (i % 3), i % 2 ? this.mats.rockDark : this.mats.rock);
      }
    }
    const rookie = b.zones.ROOKIE;
    this._put(g, this.box, this.mats.chair, this.terrain.toWorld(rookie.s0 - 2, 0, 0.3), 22, 0.5, 1.2);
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
