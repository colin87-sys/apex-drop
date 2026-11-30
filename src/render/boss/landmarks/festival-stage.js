// Boss landmark: festival-stage, THE DROP (called with `this` = the BossScenery, like a method).
// plans/boss-jumps/briefs/the-summit.md section 2.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bossPerchDeck } from '../../../sim/boss.js';
import { TIER_COLORS, loadLandmark } from '../../bossScenery.js';
import { SUMMIT, summitTier } from '../summit.js';

/** Fans per quality tier (brief: 1,500 / 600 / 200). */
export const DROP_CROWD = { high: 1500, medium: 600, low: 200 };

/** Seeded 0..1 noise, so the layout is the same every build. */
const rnd = (i, k = 1) => {
  const a = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return a - Math.floor(a);
};

/** The default pieces drawn with the festival kit's materials (a view of `this` with other mats). */
function withMats(self, mats) {
  return Object.create(self, { mats: { value: { ...self.mats, ...mats } } });
}

/**
 * THE DROP: you come in from behind a festival main stage, launch off rigging, clear the roof,
 * and the whole crowd opens up below. You land on a runway that splits the crowd; LEGEND lands on
 * the B-stage at its end. The volcano smokes on the horizon.
 */
export default function festival_stage(g, b, L) {
  const t = this.terrain;
  const yawAt = (s) => -Math.atan2(t.centerXSlope(s), 1);
  const quality = summitTier();

  // ---------- the hero: the main stage, its roof crown 3.5 m under the ROOKIE arc ----------
  const hero = this._hero(b);
  const depth = 26;
  const xm = Math.max(hero.x, depth / 2 + 6);
  const x0 = xm - depth / 2;
  // The roof is level along the stage's depth while the ROOKIE arc still climbs over it, so the
  // crown sits 3.5 m under the arc at the stage's back edge (where the arc is lowest), not its middle
  let topRel = hero.top;
  for (let x = xm - depth / 2 - 1; x <= xm + depth / 2 + 3; x += 1) topRel = Math.min(topRel, hero.arc(x) - 3.5);
  const roofY = L(xm, 0, topRel).y;
  const c = t.toWorld(b.lipS + xm, 0, 0);
  const gy = t.groundY(b.lipS + xm, 0);
  const H = Math.max(10, roofY - gy);
  const W = 64; // clear span; the GLB is 74 m across its towers
  const stage = new THREE.Group();
  stage.name = 'hero';
  stage.position.set(c.x, gy, c.z);
  stage.rotation.y = yawAt(b.lipS + xm);
  stage.userData.dynamic = true; // the GLB replaces its children: bake it on its own
  stage.userData.shadow = true;
  {
    // Stand-in until stage.glb loads (and with ?stage=proc): roof, back wall, towers, LED wall.
    // Local frame: +y up from the ground, -z toward the crowd (downhill), +z the back.
    const P = (x, y, z, sx, sy, sz, mat) => this._put(stage, this.box, mat, new THREE.Vector3(x, y, z), sx, sy, sz);
    P(0, H - 0.6, 0, W + 10, 1.4, depth + 4, SUMMIT.truss);
    P(0, H / 2, depth / 2, W, H - 2, 1, SUMMIT.cloth);
    P(0, H * 0.4, depth / 2 - 1, W * 0.62, H * 0.42, 0.4, SUMMIT.ledM);
    P(0, 1.6, 0, W + 10, 3.2, depth, this.mats.stage);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P(sx * (W / 2 + 2.5), H / 2, sz * (depth / 2 - 2.5), 4, H, 4, SUMMIT.truss);
    this._bake(stage);
  }
  g.add(stage);
  // Low quality keeps the stand-in (README budgets: placeholder shape only)
  if (quality !== 'low' && !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('stage') === 'proc')) {
    loadLandmark('stage').then((src) => {
      if (!src || !stage.parent) return;
      const m = src.clone();
      const bb = new THREE.Box3().setFromObject(m);
      // The model's crown is its top on x = 0 (art/landmarks/stage-build.py); it faces -z, the crowd
      const k = H / (bb.max.y - bb.min.y);
      m.scale.setScalar(k);
      m.position.set(0, -bb.min.y * k, 0);
      m.traverse((o) => {
        if (o.isMesh) o.castShadow = true;
      });
      stage.clear();
      stage.add(m);
    });
  }
  const halfW = 37 * (H / 46.6); // the GLB's half width at this scale

  // ---------- lighting towers with the tier rings (a light height gauge) ----------
  // Two lattice towers beside the stage's back corners. On each, an LED ring at the height each
  // tier's arc passes it; the ring you pass flashes your tier's colour.
  const xt = x0;
  const ut = halfW + 8;
  const tiers = ['ROOKIE', 'PRO', 'LEGEND'];
  const arcAt = tiers.map((tn) => this._tierArc(b, tn)(xt));
  // The towers top out a few metres over the LEGEND ring (about 10 to 14 m over the roof)
  const towerTop = Math.max(topRel + 10, arcAt[2] + 4);
  const ringMats = {};
  const rings = [];
  for (const [i, tn] of tiers.entries()) {
    ringMats[tn] = new THREE.MeshStandardMaterial({ color: TIER_COLORS[tn], emissive: TIER_COLORS[tn], emissiveIntensity: 0.9 });
    rings.push({ tier: tn, y: arcAt[i], mat: ringMats[tn] });
  }
  const ringGeo = new THREE.TorusGeometry(1, 0.1, 4, 20);
  for (const side of [-1, 1]) {
    const u = side * ut;
    const sT = b.lipS + xt;
    const gT = t.groundY(sT, u);
    const top = L(xt, u, towerTop);
    const w = 1.6;
    const yaw = yawAt(sT);
    const corner = (dx, dz, y) => new THREE.Vector3(top.x + dx * Math.cos(yaw) + dz * Math.sin(yaw), y, top.z - dx * Math.sin(yaw) + dz * Math.cos(yaw));
    const cs = [[-w, -w], [w, -w], [w, w], [-w, w]];
    for (const [dx, dz] of cs) this._beam(g, corner(dx, dz, gT), corner(dx, dz, top.y), 0.3, 0.3, SUMMIT.truss);
    for (let y = gT + 3, k = 0; y < top.y - 1; y += 3.5, k++) {
      for (let q = 0; q < 4; q++) {
        const [ax, az] = cs[q];
        const [bx, bz] = cs[(q + 1) % 4];
        this._beam(g, corner(ax, az, y), corner(bx, bz, y + (k % 2 ? 3.5 : 0)), 0.12, 0.12, SUMMIT.truss);
      }
    }
    // a head of lamps on top, and the rings
    this._put(g, this.box, SUMMIT.truss, new THREE.Vector3(top.x, top.y + 0.4, top.z), 4.6, 0.8, 4.6);
    this._put(g, this.box, this.mats.lantern, new THREE.Vector3(top.x, top.y + 1.3, top.z), 3.6, 1, 1.2);
    for (const r of rings) {
      const p = L(xt, u, r.y);
      const m = new THREE.Mesh(ringGeo, r.mat);
      m.position.set(top.x, p.y, top.z);
      m.rotation.x = Math.PI / 2;
      m.scale.set(3.2, 3.2, 5);
      g.add(m);
    }
  }
  g.userData.fireX = xt - 4;

  // ---------- lasers and pyro on the roof front (they sweep the sky, not the flight line) ----------
  const fwd = new THREE.Vector3(-Math.sin(stage.rotation.y), 0, -Math.cos(stage.rotation.y));
  const side = new THREE.Vector3(Math.cos(stage.rotation.y), 0, -Math.sin(stage.rotation.y));
  const front = new THREE.Vector3(c.x, c.y, c.z).addScaledVector(fwd, depth / 2 + 1);
  const lasers = [];
  const laserW = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false });
  for (let i = 0; i < 8; i++) {
    const mat = i % 2 ? this.mats.laserG : this.mats.laserP;
    const m = new THREE.Mesh(this.box, mat);
    m.userData.base = mat;
    m.scale.set(0.25, 0.25, 160);
    const pivot = new THREE.Group();
    pivot.position.copy(front).addScaledVector(side, -W / 2 + 4 + i * ((W - 8) / 7));
    pivot.position.y = roofY - 3;
    pivot.rotation.y = stage.rotation.y;
    m.position.set(0, 0, -80);
    pivot.add(m);
    pivot.userData.dynamic = true;
    g.add(pivot);
    lasers.push({ pivot, m });
  }
  const pyro = [];
  for (let i = 0; i < 6; i++) {
    const p = front.clone().addScaledVector(side, -W / 2 + 4 + i * ((W - 8) / 5)).addScaledVector(fwd, 1);
    const py = gy + 3.4;
    this._put(g, this.box, this.mats.speaker, new THREE.Vector3(p.x, py - 0.6, p.z), 1.2, 1.2, 1.2);
    const f = this._put(g, this.coneR, this.mats.flame, new THREE.Vector3(p.x, py, p.z), 2.2, 0.01, 2.2);
    f.userData.dynamic = true;
    pyro.push({ f, y: py });
  }

  // ---------- the run-in: backstage ----------
  // Flight cases, generators, parked trucks and LED totems down both sides of the run-in (nothing
  // overhead). The totems pulse faster as you near the ramp.
  for (let s = b.windupS + 24, i = 0; s < b.rampS - 8; s += 19, i++) {
    for (const sd of [-1, 1]) {
      const p = t.toWorld(s, sd * 16.5, 0);
      this._put(g, this.box, SUMMIT.case, new THREE.Vector3(p.x, p.y + 0.4, p.z), 1.6, 0.8, 1.6);
      this._put(g, this.box, SUMMIT.totem, new THREE.Vector3(p.x, p.y + 3.4, p.z), 0.9, 5.2, 0.9);
      this._put(g, this.box, SUMMIT.case, new THREE.Vector3(p.x, p.y + 6.2, p.z), 1.3, 0.4, 1.3);
    }
  }
  const yawR = yawAt(b.windupS + 100);
  for (let k = 0; k < 14; k++) {
    const sd = k % 2 ? 1 : -1;
    const s = b.windupS + 30 + rnd(k, 3) * (b.rampS - b.windupS - 60);
    const u = sd * (21 + rnd(k, 5) * 12);
    const p = t.toWorld(s, u, 0);
    const kind = k % 7;
    if (kind === 0 || kind === 4) {
      // a parked artic: trailer and cab, along the run-in
      const yaw = yawAt(s);
      const tr = this._put(g, this.box, SUMMIT.trailer, new THREE.Vector3(p.x, p.y + 2.4, p.z), 2.6, 3.4, 13);
      tr.rotation.y = yaw;
      const cp = t.toWorld(s + 8.5, u, 0);
      const cab = this._put(g, this.box, SUMMIT.cab, new THREE.Vector3(cp.x, cp.y + 1.8, cp.z), 2.6, 3, 3.2);
      cab.rotation.y = yaw;
    } else if (kind === 1 || kind === 5) {
      const gs = this._put(g, this.box, SUMMIT.genset, new THREE.Vector3(p.x, p.y + 1.2, p.z), 2.4, 2.4, 5);
      gs.rotation.y = yawR + 0.2;
    } else {
      // a stack of flight cases with bright corners
      for (let q = 0; q < 3; q++) {
        const cs = this._put(g, this.box, q === 1 ? SUMMIT.caseEdge : SUMMIT.case, new THREE.Vector3(p.x + q * 0.2, p.y + 0.6 + q * 1.2, p.z + q * 1.7), 1.8, 1.2, 1.6);
        cs.rotation.y = yawR + q * 0.3;
      }
    }
  }

  // ---------- the crowd: in front of the stage and round the B-stage, densest at the barrier ----------
  const d = bossPerchDeck(b, t);
  const nFans = DROP_CROWD[quality] || DROP_CROWD.high;
  const xs0 = x0 + depth + 4;
  const xs1 = xs0 + 120;
  const near = [];
  const far = [];
  for (let i = 0; i < nFans; i++) {
    // 80 % in the first 120 m, the rest round the B-stage
    const atB = d && i % 5 === 4;
    const x = atB ? d.x0 - 6 + rnd(i, 1) * (d.x1 - d.x0 + 12) : xs0 + rnd(i, 1) * (xs1 - xs0);
    // squared spread across: most fans press up against the barrier at 14 m
    const k = rnd(i, 2);
    const u = (i % 2 ? 1 : -1) * (14.2 + 20 * k * k);
    (Math.abs(u) < 20 ? near : far).push([x, u, i]);
  }
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const col = new THREE.Color();
  const palette = [0xff3b8d, 0x3dd6ff, 0xffd000, 0x8fe04a, 0xffffff, 0xff7a1a, 0x2a2a35];
  const lay = (geo, list, sc) => {
    const im = new THREE.InstancedMesh(geo, SUMMIT.fan, Math.max(1, list.length));
    im.count = list.length;
    list.forEach(([x, u, i], j) => {
      const p = t.toWorld(b.lipS + x, u, sc.y / 2);
      pos.set(p.x, p.y, p.z);
      im.setMatrixAt(j, m4.compose(pos, q, sc));
      im.setColorAt(j, col.setHex(palette[i % palette.length]));
    });
    g.add(im);
    return im;
  };
  // far rows: a three-sided spike (3 triangles), not a 12-triangle box
  const spike = new THREE.ConeGeometry(0.5, 1, 3, 1, true);
  lay(this.box, near, new THREE.Vector3(0.7, 1.7, 0.5));
  lay(spike, far, new THREE.Vector3(0.9, 1.7, 0.9));
  // half the fans hold up a phone: one flat quad each, tilted up toward the riders
  const fans = [...near, ...far].filter(([, , i]) => i % 2 === 0);
  const phoneGeo = new THREE.PlaneGeometry(0.22, 0.34);
  const phoneMat = new THREE.MeshBasicMaterial({ color: 0xfff6d8, side: THREE.DoubleSide });
  const phones = new THREE.InstancedMesh(phoneGeo, phoneMat, Math.max(1, fans.length));
  phones.count = fans.length;
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.9, yawAt(b.lipS + xs0), 0));
  const one = new THREE.Vector3(1, 1, 1);
  fans.forEach(([x, u, i], j) => {
    const p = t.toWorld(b.lipS + x, u, 2.1 + (i % 3) * 0.15);
    pos.set(p.x, p.y, p.z);
    phones.setMatrixAt(j, m4.compose(pos, tilt, one));
  });
  g.add(phones);

  // ---------- LEGEND lands on the B-stage at the end of the runway ----------
  let perchPyro = null;
  if (d) {
    const sm = b.lipS + (d.x0 + d.x1) / 2;
    const cm = t.toWorld(sm, 0, 0);
    const len = d.x1 - d.x0;
    const pitch = Math.atan2(d.y0 - d.y1, len);
    const deck = new THREE.Group();
    deck.position.set(cm.x, (d.y0 + d.y1) / 2, cm.z);
    deck.rotation.order = 'YXZ';
    deck.rotation.y = yawAt(sm);
    deck.rotation.x = -pitch;
    const Ls = Math.hypot(len, d.y0 - d.y1);
    const slab = (mat, x, y, z, sx, sy, sz) => this._put(deck, this.box, mat, new THREE.Vector3(x, y, z), sx, sy, sz);
    // dark top, bright side edges, the near edge glowing (the line to land on)
    slab(SUMMIT.runwaySide, 0, -0.45, 0, 30, 0.8, Ls + 1);
    slab(SUMMIT.stageTop, 0, -0.03, 0, 28.5, 0.1, Ls - 0.6);
    slab(SUMMIT.ledC, 0, 0.02, Ls / 2 - 0.3, 30, 0.35, 1.2);
    slab(SUMMIT.ledM, 0, 0.02, -Ls / 2 + 0.3, 30, 0.3, 0.8);
    for (const sx of [-1, 1]) slab(SUMMIT.ledC, sx * 14.7, 0.1, 0, 0.7, 0.4, Ls + 1);
    deck.userData.shadow = true;
    g.add(deck);
    // truss legs outside the riding lane (PRO and ROOKIE ride under the deck)
    for (const xx of [d.x0 + 1, (d.x0 + d.x1) / 2, d.x1 - 1]) {
      const k = (xx - d.x0) / len;
      const yTop = d.y0 + (d.y1 - d.y0) * k - 1.4;
      for (const sd of [-1, 1]) {
        const u = sd * 14.4;
        const fw = t.toWorld(b.lipS + xx, u, 0);
        const foot = new THREE.Vector3(fw.x, fw.y, fw.z);
        const head = new THREE.Vector3(fw.x, yTop, fw.z);
        this._beam(g, foot, head, 0.6, 0.6, SUMMIT.truss);
      }
    }
    // pyro along the near and far edges: one merged mesh per edge, scaled up when LEGEND lands
    perchPyro = [];
    for (const [xx, y] of [[d.x0 + 0.5, d.y0], [d.x1 - 0.5, d.y1]]) {
      const cones = [];
      for (let i = 0; i < 6; i++) {
        const p = t.toWorld(b.lipS + xx, -13 + i * 5.2, 0);
        const cg = this.coneR.clone();
        cg.translate(0, 0.5, 0);
        cg.scale(1.6, 1, 1.6);
        cg.translate(p.x, 0, p.z);
        cones.push(cg);
      }
      const geo = mergeGeometries(cones, false);
      for (const cg of cones) cg.dispose();
      const f = new THREE.Mesh(geo, this.mats.flame);
      f.position.y = y + 0.2;
      f.scale.y = 0.01;
      f.userData.dynamic = true;
      g.add(f);
      perchPyro.push(f);
    }
  }

  // ---------- show ----------
  g.userData.anim = (u, game, dt) => {
    const k = u.clock;
    const ba = game.mode === 'air' && game.bossAir && game.bossAir.boss && game.bossAir.boss.id === b.id ? game.bossAir : null;
    // run-in totems: a slow pulse that quickens to a strobe as you near the ramp
    const toRamp = Math.max(0, Math.min(1, (b.rampS - game.s) / (b.rampS - b.windupS)));
    const near01 = game.s > b.windupS - 40 && game.s < b.lipS ? 1 - toRamp : 0;
    u.totemPh = (u.totemPh || 0) + dt * (1.2 + near01 * near01 * 9);
    SUMMIT.totem.emissiveIntensity = 0.6 + 1.8 * (0.5 + 0.5 * Math.sin(u.totemPh * Math.PI * 2));
    // the tier ring you pass flashes (fired at the towers: showT)
    if (u.showT !== undefined && u.showT >= 0) {
      if (!u.ring) {
        const ry = game.terrain.toWorld(game.s, game.u, 0).y + game.h;
        const rel = ry - L(game.s - b.lipS, 0, 0).y;
        u.ring = rings.reduce((a, r) => (Math.abs(r.y - rel) < Math.abs(a.y - rel) ? r : a), rings[0]);
      }
      const f = Math.min(1, u.showT / 1.6);
      u.ring.mat.emissiveIntensity = 0.9 + 7 * (1 - f) * (0.6 + 0.4 * Math.sin(u.showT * 30));
      if (f >= 1) {
        u.ring.mat.emissiveIntensity = 0.9;
        u.ring = null;
        u.showT = -1;
      }
    }
    // the drop: at your apex the pyro fires, the lasers snap to white and the phones flash
    if (ba && !u.apexFired && game.vy <= 0 && game.s > b.lipS + 10) {
      u.apexFired = true;
      u.apexT = 0;
    }
    if (!ba && game.s < b.windupS) {
      u.apexFired = false;
      u.perchT = undefined;
    }
    const A = u.apexT;
    const on = A !== undefined && A >= 0 && A < 3.6;
    if (A !== undefined && A >= 0) u.apexT += dt;
    lasers.forEach(({ pivot, m }, i) => {
      pivot.rotation.x = 0.55 + 0.35 * Math.sin(k * 1.3 + i);
      pivot.rotation.y = stage.rotation.y + Math.sin(k * 0.9 + i * 0.7) * 0.8;
      m.material = on && A < 1.6 ? laserW : m.userData.base;
    });
    pyro.forEach(({ f, y }, i) => {
      // three bursts down the line over the fall
      const ph = on ? (A - i * 0.07) * 2.6 : -1;
      const h = ph > 0 && ph < 3 * Math.PI ? 20 * Math.max(0, Math.sin(ph)) : 0.01;
      f.scale.set(2.2, Math.max(0.01, h), 2.2);
      f.position.y = y + h / 2;
    });
    phoneMat.color.setScalar(on ? 1 + 2.5 * Math.max(0, Math.sin(A * 14)) : 1);
    if (A !== undefined && A >= 3.6) u.apexT = undefined;
    // B-stage pyro on a LEGEND touchdown
    if (perchPyro) {
      if (game.bossAir && game.bossAir.boss && game.bossAir.boss.id === b.id && game.bossAir.perched && u.perchT === undefined) u.perchT = 0;
      if (u.perchT !== undefined && u.perchT >= 0) {
        u.perchT += dt;
        const h = u.perchT < 1.4 ? 12 * Math.sin(Math.min(Math.PI, u.perchT * 2.6)) : 0;
        for (const f of perchPyro) f.scale.y = Math.max(0.01, h);
        if (u.perchT >= 1.4) u.perchT = -1;
      }
    }
  };
  this._volcanoHorizon(g, b, 2);
}

/**
 * THE DROP's own versions of the default pieces: a truss-and-scaffold kicker with LED strips, the
 * landing as a runway with LED edges through the crowd, crowd barriers down the run-in.
 */
export const dress = {
  scaffold(g, b) {
    const self = withMats(this, { skirt: SUMMIT.cloth, coping: SUMMIT.ledC, scaffold: SUMMIT.truss, gate: SUMMIT.truss, flag: SUMMIT.ledM, helmet: this.mats.lantern });
    this._scaffold.call(self, g, b);
    // a magenta LED strip along each side wall, halfway up
    const t = this.terrain;
    const len = b.lipS - b.rampS;
    for (const sd of [-1, 1]) {
      const top = [];
      const bot = [];
      for (let i = 0; i <= 12; i++) {
        const x = (len * i) / 12;
        const h = (x / len) ** 2 * b.lipH;
        top.push(t.toWorld(b.rampS + x, sd * 10.08, h * 0.5 + 0.25));
        bot.push(t.toWorld(b.rampS + x, sd * 10.08, h * 0.5 - 0.25));
      }
      this._strip(g, top, bot, SUMMIT.ledM);
    }
  },
  deck(g, b) {
    this._deck.call(withMats(this, { deck: SUMMIT.runway, deckSide: SUMMIT.runwaySide, coping: SUMMIT.ledC }), g, b);
    // LED strips flush along both runway edges
    const t = this.terrain;
    const x0 = b.gap ? b.gap.x1 + 2 : b.knuckleX - 4;
    const x1 = b.landEndX + 6;
    for (const sd of [-1, 1]) {
      const a = [];
      const c = [];
      for (let x = x0; x <= x1; x += 4) {
        a.push(t.toWorld(b.lipS + x, sd * 12.1, 0.14));
        c.push(t.toWorld(b.lipS + x, sd * 12.6, 0.14));
      }
      this._strip(g, a, c, SUMMIT.ledC);
    }
  },
  funnel(g, b) {
    // steel crowd barriers in place of the tape, on the same line
    this._funnel.call(withMats(this, { tape: SUMMIT.barrier, tapeWhite: SUMMIT.barrier }), g, b);
  },
};
