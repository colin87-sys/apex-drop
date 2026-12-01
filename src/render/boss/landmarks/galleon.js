// Boss landmark: galleon (called with `this` = the BossScenery, like a method)
// BROADSIDE (jump 10, lap 3, the conquest): you launch into THE MOUTH itself. A pirate galleon is
// wedged across the canyon past it; you fly in through the fangs and between its masts as the
// cannons fire, and LEGEND lands on the broken stern on the far side
// (plans/boss-jumps/briefs/the-rim.md section 5).
import * as THREE from 'three';
import { BOSS_KICKER } from '../../../sim/boss.js';
import { TIER_COLORS, loadLandmark } from '../../bossScenery.js';
import { BOX, RIM, abyss, makeMouth, nameBoard, perchDeck, perchSkin, placeMouth, reskinDeck, reskinKicker, rock, rockTower, runInSlots, slab, yawAt } from '../rim.js';

/** Model numbers (galleon-build.py): masts 42 tall at x = +-22, yards and masthead as fractions. */
const SHIP = { mast: 42, mastU: 22, levels: [0.62, 0.8, 1.0], nest: 0.43, beam: 9.5, depth: 13, len: [-42, 46] };
/** Where the galleon lies (m past the lip) and where THE MOUTH stands over the gap. */
const SHIP_X = 59;
const MOUTH_X = 28;

const SAIL = new THREE.MeshStandardMaterial({ color: 0x1c1a20, roughness: 1, side: THREE.DoubleSide });
SAIL.userData.shared = true;

/** Themed pieces: a gangplank kicker, rope rails and lanterns down the run-in, no tape. */
export const dress = {
  scaffold(g, b) {
    reskinKicker.call(this, g, b, { skirt: RIM.timberDark, coping: RIM.rope, scaffold: RIM.timber, gate: RIM.timberDark, flag: SAIL, helmet: RIM.lantern, steel: RIM.timber });
    // Rope rails along the plank's edges and lanterns on the lip posts
    const t = this.terrain;
    const hw = BOSS_KICKER.width / 2;
    const len = b.lipS - b.rampS;
    const lift = (x) => {
      const k = Math.max(0, Math.min(1, (x + len) / len));
      return k * k * b.lipH;
    };
    for (const side of [-1, 1]) {
      let prev = null;
      for (let x = -len; x <= 0.01; x += len / 6) {
        const base = t.toWorld(b.lipS + x, side * (hw - 0.3), lift(x));
        const post = new THREE.Mesh(BOX, RIM.timberDark);
        post.position.set(base.x, base.y + 0.8, base.z);
        post.scale.set(0.3, 1.6, 0.3);
        post.userData.shadow = true;
        g.add(post);
        const top = t.toWorld(b.lipS + x, side * (hw - 0.3), lift(x) + 1.5);
        if (prev) this._beam(g, prev, top, 0.12, 0.12, RIM.rope);
        prev = top;
      }
      const lp = t.toWorld(b.lipS - 0.5, side * (hw - 0.3), b.lipH + 2.2);
      const lan = new THREE.Mesh(BOX, RIM.lantern);
      lan.position.set(lp.x, lp.y, lp.z);
      lan.scale.set(0.8, 1.1, 0.8);
      g.add(lan);
    }
  },
  funnel(g, b) {
    const t = this.terrain;
    // Timber posts with a rope between them, a lantern on every third, down both sides
    const prev = {};
    for (const p of runInSlots(b, 12, 16)) {
      const base = t.toWorld(p.s, p.u, 0);
      const post = new THREE.Mesh(BOX, RIM.timberDark);
      post.position.set(base.x, base.y + 1.1, base.z);
      post.scale.set(0.35, 2.2, 0.35);
      g.add(post);
      const top = t.toWorld(p.s, p.u, 1.9);
      if (prev[p.side]) this._beam(g, prev[p.side], top, 0.1, 0.1, RIM.rope);
      prev[p.side] = top;
      if (p.i % 3 === 0) {
        const lan = new THREE.Mesh(BOX, RIM.lantern);
        lan.position.set(base.x, base.y + 2.6, base.z);
        lan.scale.set(0.6, 0.8, 0.6);
        g.add(lan);
      }
    }
  },
  arch(g, b) {
    nameBoard.call(this, g, b, '#ff3b30', RIM.timberDark);
  },
  deck(g, b) {
    reskinDeck.call(this, g, b, { deckSide: RIM.timberDark, coping: RIM.rope });
  },
};

export default function galleon(g, b, L) {
  const gap = b.gap;
  if (!gap) return;
  const t = this.terrain;
  abyss.call(this, g, b);
  const P = (x, u, y) => new THREE.Vector3(t.centerX(b.lipS + x) + u, y, -(b.lipS + x));
  const gx = Math.min(gap.x1 - 22, SHIP_X);
  const gs = b.lipS + gx;
  const yaw = yawAt(t, gs);

  // ---------- the masts as a height gauge (like the pagoda in torii.js) ----------
  // Fit the deck level Yd and the mast height M (lip-line metres) so the lower yard, the upper
  // yard and the masthead sit on the ROOKIE, PRO and LEGEND arcs where the ship lies
  const arcs = ['ROOKIE', 'PRO', 'LEGEND'].map((tn) => this._tierArc(b, tn)(gx));
  const f = SHIP.levels;
  const n = 3;
  const sf = f.reduce((a, c) => a + c, 0);
  const sff = f.reduce((a, c) => a + c * c, 0);
  const sa = arcs.reduce((a, c) => a + c, 0);
  const sfa = f.reduce((a, c, i) => a + c * arcs[i], 0);
  const M = (n * sfa - sf * sa) / (n * sff - sf * sf);
  const Yd = (sa - M * sf) / n;
  const k = M / SHIP.mast;
  const deckY = L(gx, 0, Yd).y;
  const levelY = f.map((fi) => deckY + fi * M);
  g.userData.gauge = { x: gx, M, Yd, k, arcs };

  // The ship group: model frame (keel along x = across the course, deck at y = 0), scaled by k
  const ship = new THREE.Group();
  ship.name = 'hero';
  ship.userData.heroMesh = true;
  ship.position.copy(P(gx, 0, deckY));
  ship.rotation.y = yaw;
  ship.scale.setScalar(k);
  ship.userData.dynamic = true; // the GLB replaces the stand-in: bake the stand-in on its own
  g.add(ship);
  const stand = new THREE.Group();
  ship.add(stand);
  const put = (geo, mat, x, y, z, sx, sy, sz) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    stand.add(m);
    return m;
  };
  put(BOX, this.mats.hull, 2, -6.5, 0, 88, 13, 18);
  put(BOX, this.mats.wood, 2, -0.3, 0, 86, 0.6, 17);
  for (const mx of [-SHIP.mastU, SHIP.mastU]) {
    put(this.cyl, this.mats.wood, mx, SHIP.mast / 2, 0, 1.4, SHIP.mast, 1.4);
    for (const lv of [f[0], f[1]]) {
      put(BOX, this.mats.wood, mx, SHIP.mast * lv, 0, 0.7, 0.7, lv === f[0] ? 30 : 22);
      put(BOX, SAIL, mx + 0.6, SHIP.mast * lv - 5, 0, 0.15, 9, lv === f[0] ? 28 : 20);
    }
  }
  put(this.cyl, this.mats.wood, 0, SHIP.mast * 0.2, 0, 2, SHIP.mast * 0.4, 2);
  put(this.cyl, this.mats.hull, 0, SHIP.mast * 0.39, 0, 5.4, 3.2, 5.4);
  this._bake(stand);
  loadLandmark('galleon').then((src) => {
    if (!src || !ship.parent) return;
    const m = src.clone();
    ship.remove(stand);
    ship.add(m);
  });

  // Propped high in the throat on rock fins rising out of the dark (the floor is ~150 m down)
  for (const [u, w] of [[-30, 14], [-8, 11], [12, 12], [34, 15]]) {
    const foot = t.toWorld(gs + (u % 3) * 2, u * k, 0);
    rockTower(g, foot, deckY - SHIP.depth * k + 2, w, u, 36);
  }

  // The yard you pass lights up in your tier's colour (fired as your own rider reaches the ship)
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const flash = new THREE.Group();
  flash.userData.dynamic = true;
  flash.visible = false;
  for (const s of [-1, 1]) {
    const bar = new THREE.Mesh(BOX, flashMat);
    bar.position.copy(P(gx, s * SHIP.mastU * k, 0));
    bar.scale.set(2.2, 2.2, 30 * k);
    bar.rotation.y = yaw;
    flash.add(bar);
  }
  g.add(flash);

  // The broadside: puffs of smoke from the gun ports along both sides of the hull
  const puffs = [];
  for (const dz of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const u = (-34 + i * 9.5) * k;
      const home = P(gx + dz * (SHIP.beam + 1) * k, u, deckY - 3.6 * k);
      const m = new THREE.Mesh(this.sphere, this.mats.smoke);
      m.position.copy(home);
      m.scale.setScalar(0.01);
      m.userData.dynamic = true;
      g.add(m);
      puffs.push({ m, i, dz, home });
    }
  }

  // ---------- THE MOUTH over the gap: every arc passes through its opening ----------
  // Sized from the arcs, not by eye: its clear top 15 m or more over the LEGEND arc (the camera
  // flies 9 m behind and above), its sides 30 m or more from the line, its floor (the lower fangs)
  // 10 m under the lip's level. The legs go down into the dark.
  const lipLevel = t.groundY(b.lipS, 0) + b.lipH;
  const floorY = lipLevel - 10;
  const legendY = L(MOUTH_X, 0, this._tierArc(b, 'LEGEND')(MOUTH_X)).y;
  const openH = Math.max(legendY + 18 - floorY, (60 / 56) * 50);
  const openW = Math.max(62, (openH / 50) * 56);
  const gapFloor = t.groundY(b.lipS + MOUTH_X, 0);
  const Mo = makeMouth(openW, { legs: Math.max(0, floorY - (openW / 56) * 10 - gapFloor + 4), bake: (o) => this._bake(o) });
  placeMouth(g, t, b, Mo, MOUTH_X, floorY);
  g.userData.mouth = { x: MOUTH_X, floorY, topY: floorY + Mo.openH, halfW: Mo.openW / 2 };

  // ---------- LEGEND's QUARTERDECK: the broken stern castle on the far side ----------
  const d = perchDeck(b, t);
  if (d) {
    const W = 26;
    const len = d.x1 - d.x0;
    const xm = (d.x0 + d.x1) / 2;
    const sm = b.lipS + xm;
    const stern = new THREE.Group();
    stern.position.set(t.centerX(sm), (d.top(d.x0) + d.top(d.x1)) / 2, -sm);
    stern.rotation.set(Math.atan2(d.top(d.x1) - d.top(d.x0), len), yawAt(t, sm), 0, 'YXZ');
    stern.userData.dynamic = true;
    g.add(stern);
    // stand-in: the readable deck (dark top, gold edges, glowing near edge) until the GLB loads
    const standIn = new THREE.Group();
    perchSkin(standIn, b, t, d, W);
    // perchSkin builds in world space; move it into the stern's frame
    stern.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(stern.matrixWorld).invert();
    for (const c of standIn.children) c.geometry.applyMatrix4(inv);
    stern.add(standIn);
    this._bake(standIn);
    loadLandmark('galleon-stern').then((src) => {
      if (!src || !stern.parent) return;
      const m = src.clone();
      // model: top at y = 0, 26 wide (x), 24 long (z, broken edge toward the rider at +z);
      // a shallow hull so PRO and ROOKIE still ride under it
      m.scale.set(W / 26, 0.3, len / 24);
      stern.remove(standIn);
      stern.add(m);
    });
    // the glowing near edge stays either way: the line to land on
    slab(g, t, b, d.x0 - 0.2, d.x0 + 1.2, -W / 2, W / 2, (xx) => d.top(xx) + 0.22, 0.5, RIM.perchGlow);
    // propped on wreckage and rocks at the sides, open in the middle
    for (const side of [-1, 1]) {
      for (const xf of [0.15, 0.85]) {
        const x = d.x0 + len * xf;
        const u = side * (W / 2 - 1.2);
        const gy = t.groundY(b.lipS + x, u);
        const top = d.top(x) - 3.2;
        rock(g, P(x, u, (gy + top) / 2), 4, Math.max(1, top - gy + 1.5), 5, RIM.rockDark, x);
      }
    }
  }

  // ---------- show: the yard you pass flashes, then the broadside ----------
  g.userData.fireX = gx - 6;
  g.userData.anim = (u, game) => {
    const T = u.showT;
    if (T === undefined || T < 0) return;
    if (u.level === undefined) {
      const ry = game.terrain.toWorld(game.s, game.u, 0).y + game.h;
      let best = 0;
      for (let i = 1; i < 3; i++) if (Math.abs(levelY[i] - ry) < Math.abs(levelY[best] - ry)) best = i;
      u.level = best;
      flashMat.color.setHex(TIER_COLORS[['ROOKIE', 'PRO', 'LEGEND'][best]]);
      for (const bar of flash.children) bar.position.y = levelY[best];
      flash.visible = true;
    }
    const kf = Math.min(1, T / 1.4);
    flashMat.opacity = 1 - kf;
    for (const bar of flash.children) bar.scale.x = bar.scale.y = 2.2 * (1 + kf);
    if (kf >= 1) flash.visible = false;
    // the broadside rolls down both sides, timed for the longer flight (about 5 s on the bike)
    for (const p of puffs) {
      const kk = T - 0.3 - p.i * 0.12;
      const r = kk > 0 ? Math.min(10, kk * 12) : 0.01;
      p.m.scale.setScalar(r);
      p.m.position.set(p.home.x, p.home.y + Math.max(0, kk) * 2.5, p.home.z - p.dz * Math.max(0, kk) * 5);
    }
    if (T > 5.5) {
      for (const p of puffs) p.m.scale.setScalar(0.01);
      flash.visible = false;
      u.level = undefined;
      u.showT = -1;
    }
  };
}
