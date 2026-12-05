// APEX DROP — Course 2 stunt props (plans/terrain-course/PLAN.md, section 5.6).
//
// Hoops to fly through (a tractor tyre on a crane, a timber mine headframe, an LED ring on a
// gantry), props to jump over (tyre stacks, a container, the bus, a snowcat, mine carts, dynamite,
// an ore truck, a camera truck, a podium) and the funnel walls (fences, rock fins, sponsor boards).
//
// Phone budget: everything is drawn by five InstancedMesh draws shared by all skins (box,
// cylinder, tyre torus, lit torus, rock fin), vertex-coloured per instance, no textures. The
// instance buffers are rewritten only when the set of streamed stunts changes; per frame only a
// swinging hoop moves. Nothing here collides: the sim never reads it.

import * as THREE from 'three';

const CAP = { box: 520, cyl: 140, tyre: 90, led: 24, fin: 160 };
const C = (hex) => new THREE.Color(hex);
const COL = {
  rubber: C('#1d1d22'), lime: C('#b6ff3b'), steel: C('#8a96a3'), craneY: C('#ffc21a'), dark: C('#2a2f36'),
  busY: C('#ffcc1f'), white: C('#f4f6f8'), glass: C('#2d4b66'), red: C('#e0342b'), orange: C('#ff7a1a'),
  container: C('#2e7fd9'), containerB: C('#1d5aa0'), timber: C('#8a5a33'), timberD: C('#5e3a1f'), cart: C('#6b4a2e'),
  rust: C('#a0522d'), ore: C('#c9a227'), tnt: C('#d7261e'), van: C('#e8eef5'), gold: C('#ffd34d'),
  silver: C('#cfd6de'), bronze: C('#c7864a'), led: C('#ff4fd8'), ledB: C('#ffb000'), fence: C('#ff6a00'),
  fenceB: C('#1b6fd6'), rock: C('#9b4426'), sponsor: C('#ff3b6b'), sponsorB: C('#ffd400'),
};

export class StuntProps {
  constructor(root, terrain) {
    this.root = root;
    this.terrain = terrain;
    const std = (opts = {}) => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, metalness: 0.05, flatShading: true, ...opts });
    const finGeo = new THREE.ConeGeometry(1, 1, 4, 1);
    finGeo.translate(0, 0.5, 0);
    this.meshes = {
      box: new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std(), CAP.box),
      cyl: new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 10), std(), CAP.cyl),
      tyre: new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.32, 8, 16), std({ roughness: 0.95 }), CAP.tyre),
      led: new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.12, 6, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), CAP.led),
      fin: new THREE.InstancedMesh(finGeo, std({ roughness: 0.95 }), CAP.fin),
    };
    for (const [k, m] of Object.entries(this.meshes)) {
      m.count = 0;
      m.frustumCulled = false; // instances span the whole streamed window
      m.castShadow = k !== 'led';
      m.receiveShadow = k !== 'led';
      m.name = `stunts:${k}`;
      m.setColorAt(0, COL.white); // allocate the instance colour buffer
      this.root.add(m);
    }
    this._key = '';
    this._parts = new Map(); // stunt or funnel id -> parts
    this._swing = []; // { mesh, idx, base: Matrix4, st, t }
    this._dummy = new THREE.Object3D();
    this._m = new THREE.Matrix4();
  }

  /** Per frame: rebuild instances when the streamed set changes, then swing touched hoops. */
  update(game, dt) {
    const stunts = game.course.stunts || [];
    const funnels = game.terrain.course === 2 ? this._funnelsNear(game) : [];
    let key = '';
    for (const s of stunts) key += s.id + ',';
    key += '|';
    for (const f of funnels) key += f.id + ',';
    if (key !== this._key) {
      this._key = key;
      this._rebuild(stunts, funnels);
    }
    this._animate(dt);
  }

  _funnelsNear(game) {
    const p = game.terrain.planAt(game.s);
    const out = [];
    for (const f of p.funnels || []) if (f.sEnd > game.s - 60 && f.s < game.s + 520) out.push(f);
    // the next lap's first funnels as the lap boundary approaches
    const nextLap = game.terrain.layout.lapOf(game.s + 520);
    if (nextLap !== p.lap) for (const f of game.terrain.planner.plan(nextLap).funnels || []) if (f.s < game.s + 520) out.push(f);
    return out;
  }

  _rebuild(stunts, funnels) {
    const live = new Set();
    for (const st of stunts) {
      live.add(st.id);
      if (!this._parts.has(st.id)) this._parts.set(st.id, this._build(st));
    }
    for (const f of funnels) {
      live.add(f.id);
      if (!this._parts.has(f.id)) this._parts.set(f.id, this._buildFunnel(f));
    }
    for (const id of this._parts.keys()) if (!live.has(id)) this._parts.delete(id);
    const n = { box: 0, cyl: 0, tyre: 0, led: 0, fin: 0 };
    this._swing.length = 0;
    for (const [id, parts] of this._parts) {
      for (const p of parts) {
        const mesh = this.meshes[p.mesh];
        const i = n[p.mesh];
        if (i >= CAP[p.mesh]) continue;
        mesh.setMatrixAt(i, p.matrix);
        mesh.setColorAt(i, p.color);
        if (p.swing) this._swing.push({ mesh, idx: i, base: p.matrix, st: p.swing, t: 0 });
        n[p.mesh] = i + 1;
      }
      void id;
    }
    for (const [k, m] of Object.entries(this.meshes)) {
      m.count = n[k];
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  _animate(dt) {
    for (const w of this._swing) {
      if (!w.st.clipped && !w.st.done) continue;
      if (w.t > 2.2) continue;
      w.t += dt;
      // a rim touch swings the hoop; a threaded hoop spins a quarter turn of joy
      const a = w.st.clipped ? Math.sin(w.t * 9) * 0.35 * Math.exp(-w.t * 1.6) : Math.sin(w.t * 6) * 0.12 * Math.exp(-w.t * 2.2);
      this._m.makeRotationZ(a);
      const m = w.base.clone().multiply(this._m);
      w.mesh.setMatrixAt(w.idx, m);
      w.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  // ---------------------------------------------------------------- part helpers
  /**
   * One part in track coordinates: centre at (s, u, h over the ground), size (across, up, along),
   * rotated with the slope and the run's heading, plus an optional local rotation.
   */
  _part(mesh, s, u, h, sx, sy, sz, color, rot = null) {
    const T = this.terrain;
    const w = T.toWorld(s, u, h);
    const d = this._dummy;
    d.position.set(w.x, w.y, w.z);
    const pitch = Math.atan2(T.baseYSlope(s), 1);
    const yaw = -Math.atan2(T.centerXSlope(s), 1);
    d.rotation.set(pitch, yaw, 0, 'YXZ');
    d.scale.set(sx, sy, sz);
    d.updateMatrix();
    const m = d.matrix.clone();
    if (rot) {
      const r = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2]));
      // rotate in the part's own frame before scaling: M = T R_track R_local S
      const t = new THREE.Matrix4().compose(d.position, d.quaternion, new THREE.Vector3(1, 1, 1));
      m.copy(t.multiply(r).multiply(new THREE.Matrix4().makeScale(sx, sy, sz)));
    }
    return { mesh, matrix: m, color };
  }

  _build(st) {
    const P = [];
    const box = (s, u, h, sx, sy, sz, c, rot) => P.push(this._part('box', s, u, h, sx, sy, sz, c, rot));
    const cyl = (s, u, h, d, len, c, rot = [0, 0, Math.PI / 2]) => P.push(this._part('cyl', s, u, h, d, len, d, c, rot));
    const sc = st.sc;
    const u0 = st.u;
    if (st.kind === 'hoop') {
      if (st.skin === 'hoop') {
        // tractor tyre on a crane hook, a lime ring inside so it reads as a target
        const tyre = this._part('tyre', sc, u0, st.h, st.r + st.tube, st.r + st.tube, (st.r + st.tube) * 1.1, COL.rubber);
        tyre.swing = st;
        P.push(tyre);
        P.push(this._part('led', sc, u0, st.h, st.r - 0.05, st.r - 0.05, st.r - 0.05, COL.lime));
        const top = st.h + st.r + st.tube;
        const side = u0 >= 0 ? -1 : 1;
        const mastU = u0 + side * (st.r + 5);
        const mastH = top + 3.2;
        box(sc, mastU, mastH / 2, 0.7, mastH, 0.7, COL.craneY);
        box(sc, (mastU + u0) / 2, mastH, Math.abs(mastU - u0) + 2, 0.55, 0.6, COL.craneY);
        box(sc, u0, (mastH + top) / 2, 0.08, mastH - top, 0.08, COL.dark);
        box(sc, mastU, 0.4, 2.4, 0.8, 2.4, COL.dark);
      } else if (st.skin === 'headframe') {
        const W = st.box.w;
        for (const sd of [-1, 1]) box(sc, u0 + sd * (W / 2 + 0.3), (st.box.h1 + 0.8) / 2, 0.6, st.box.h1 + 0.8, 0.6, COL.timber);
        box(sc, u0, st.box.h1 + 0.4, W + 1.6, 0.6, 0.7, COL.timberD);
        box(sc, u0, st.box.h0 - 0.25, W + 1.2, 0.35, 0.5, COL.timberD);
        // the sheave wheel on top, and an X brace on each leg
        P.push(this._part('tyre', sc, u0, st.box.h1 + 2.0, 1.4, 1.4, 1.0, COL.steel));
        for (const sd of [-1, 1]) box(sc, u0 + sd * (W / 2 + 0.3), st.box.h1 * 0.45, 0.22, st.box.h1 * 0.8, 0.22, COL.timberD, [0, 0, sd * 0.35]);
      } else {
        // LED ring on a gantry (sunset): two lit rings and a truss
        const ring = this._part('tyre', sc, u0, st.h, st.r + st.tube, st.r + st.tube, st.r + st.tube, COL.dark);
        ring.swing = st;
        P.push(ring);
        P.push(this._part('led', sc, u0, st.h, st.r + 0.05, st.r + 0.05, st.r + 0.05, COL.led));
        P.push(this._part('led', sc, u0, st.h, st.r + st.tube * 1.6, st.r + st.tube * 1.6, st.r + st.tube * 1.6, COL.ledB));
        const top = st.h + st.r + st.tube + 1.2;
        for (const sd of [-1, 1]) box(sc, u0 + sd * (st.r + 4), top / 2, 0.5, top, 0.5, COL.steel);
        box(sc, u0, top, 2 * (st.r + 4) + 0.5, 0.6, 0.6, COL.steel);
        box(sc, u0, (top + st.h + st.r + st.tube) / 2, 0.1, top - st.h - st.r - st.tube, 0.1, COL.dark);
      }
      return P;
    }
    // ---- props to jump over (all footprints inside st.w x st.len, top at st.top)
    const W = st.w;
    const L = st.len;
    const T = st.top;
    switch (st.skin) {
      case 'tyres': {
        const layers = Math.max(1, Math.round(T / 0.5));
        const n = Math.max(2, Math.floor(W / 1.6));
        for (let k = 0; k < layers; k++) {
          for (let i = 0; i < n - (k % 2); i++) {
            const u = u0 - W / 2 + 0.8 + (k % 2 ? 0.8 : 0) + i * 1.6;
            P.push(this._part('tyre', sc, u, 0.25 + k * 0.5, 0.62, 0.62, 0.62, COL.rubber, [Math.PI / 2, 0, 0]));
          }
        }
        break;
      }
      case 'container':
        box(sc, u0, T / 2, W, T, L, COL.container);
        for (let i = 0; i < 6; i++) box(sc, u0 - W / 2 + 0.5 + i * ((W - 1) / 5), T / 2, 0.12, T * 0.96, L + 0.06, COL.containerB);
        break;
      case 'bus':
        box(sc, u0, 0.55 + (T - 0.75) / 2, W, T - 0.75, L, COL.busY);
        box(sc, u0, T - 0.12, W - 0.3, 0.24, L - 0.2, COL.white);
        box(sc, u0, T - 0.75, W - 0.6, 0.7, L + 0.04, COL.glass);
        box(sc, u0, 0.75, W + 0.04, 0.18, L + 0.04, COL.dark);
        for (const du of [-W / 2 + 1.4, W / 2 - 1.4]) cyl(sc, u0 + du, 0.5, 1.0, L + 0.1, COL.rubber, [Math.PI / 2, 0, 0]);
        break;
      case 'snowcat':
        box(sc, u0, 0.5, W, 1.0, L, COL.dark);
        box(sc, u0, 1.0 + (T - 1.0) * 0.35, W - 1.6, (T - 1.0) * 0.7, L - 0.2, COL.red);
        box(sc, u0 + W * 0.15, T - 0.45, W * 0.4, 0.9, L * 0.7, COL.glass);
        box(sc, u0 - W / 2 - 0.5, 0.9, 1.0, 1.6, L * 0.8, COL.steel);
        break;
      case 'carts':
        for (const du of [-W / 4, W / 4]) {
          box(sc, u0 + du, 0.55 + (T - 0.55) / 2, W / 2 - 0.5, T - 0.55, L, COL.cart);
          box(sc, u0 + du, T - 0.08, W / 2 - 0.3, 0.16, L + 0.1, COL.rust);
          cyl(sc, u0 + du, 0.35, 0.6, W / 2 - 0.3, COL.dark, [0, 0, Math.PI / 2]);
        }
        box(sc, u0, 0.06, W + 3, 0.12, 0.25, COL.steel);
        break;
      case 'crates':
        for (let i = 0; i < 3; i++) {
          const u = u0 - W / 3 + (i * W) / 3;
          box(sc, u, T / 2, W / 3 - 0.25, T, L, COL.tnt);
          box(sc, u, T * 0.55, W / 3 - 0.2, 0.25, L + 0.05, COL.white);
        }
        break;
      case 'truck':
        box(sc, u0 - W * 0.12, 0.9 + (T - 0.9) / 2, W * 0.7, T - 0.9, L, COL.ore);
        box(sc, u0 + W * 0.36, 0.9 + (T - 1.4) / 2, W * 0.24, T - 1.4, L * 0.85, COL.rust);
        box(sc, u0 - W * 0.12, T - 0.1, W * 0.66, 0.3, L * 0.8, COL.timberD);
        for (const du of [-W / 2 + 1.2, -0.4, W / 2 - 1.1]) cyl(sc, u0 + du, 0.6, 1.2, L + 0.2, COL.rubber, [Math.PI / 2, 0, 0]);
        break;
      case 'cameraTruck':
        box(sc, u0, 0.5 + (T - 1.4) / 2, W, T - 1.4, L, COL.van);
        box(sc, u0 + W * 0.3, (T - 0.9) / 2 + 0.4, W * 0.28, T - 0.9, L * 0.9, COL.van);
        box(sc, u0 - W * 0.2, T - 0.5, 0.3, 1.0, 0.3, COL.dark);
        cyl(sc, u0 - W * 0.2, T - 0.1, 1.6, 0.18, COL.white, [Math.PI / 3, 0, 0]);
        box(sc, u0, (T - 1.4) * 0.55 + 0.5, W + 0.05, 0.5, L + 0.05, COL.led);
        break;
      case 'podium':
        box(sc, u0, T / 2, W / 3, T, L, COL.gold);
        box(sc, u0 - W / 3, (T * 0.66) / 2, W / 3, T * 0.66, L, COL.silver);
        box(sc, u0 + W / 3, (T * 0.45) / 2, W / 3, T * 0.45, L, COL.bronze);
        break;
      default:
        box(sc, u0, T / 2, W, T, L, COL.orange);
    }
    return P;
  }

  _buildFunnel(f) {
    const P = [];
    const T = this.terrain;
    const hwAt = (s) => {
      if (s >= f.taperEnd) return f.hw1;
      const t = Math.max(0, (s - f.s) / (f.taperEnd - f.s));
      const k = t * t * (3 - 2 * t);
      return f.hw0 + (f.hw1 - f.hw0) * k;
    };
    const step = f.skin === 'rockFin' ? 4.5 : 3.2;
    let i = 0;
    for (let s = f.s; s <= f.sEnd; s += step, i++) {
      const hw = hwAt(s) + 0.6;
      for (const sd of [-1, 1]) {
        const u = sd * hw;
        if (f.skin === 'rockFin') {
          const hgt = 2.4 + ((i * 7 + (sd > 0 ? 3 : 0)) % 5) * 0.55;
          P.push(this._part('fin', s, u + sd * 0.8, -0.2, 1.8, hgt, 2.6, COL.rock, [0, 0.4 * sd, 0]));
        } else if (f.skin === 'sponsor') {
          P.push(this._part('box', s, u, 0.75, 0.18, 1.5, step - 0.25, i % 2 ? COL.sponsorB : COL.sponsor));
        } else {
          P.push(this._part('box', s, u, 0.6, 0.12, 1.2, step - 0.3, i % 2 ? COL.fenceB : COL.fence));
          P.push(this._part('box', s - step / 2 + 0.1, u, 0.7, 0.12, 1.4, 0.12, COL.dark));
        }
      }
    }
    void T;
    return P;
  }

  dispose() {
    for (const m of Object.values(this.meshes)) {
      this.root.remove(m);
      m.geometry.dispose();
      m.material.dispose();
      m.dispose?.();
    }
  }
}
