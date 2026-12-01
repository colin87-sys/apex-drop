// Boss landmark: torii (called with `this` = the BossScenery, like a method)
import * as THREE from 'three';
import { createBannerTexture } from '../../textures.js';
import { BOSS_KICKER, bossKick, bossPerchDeck, solveBossLaunch } from '../../../sim/boss.js';
import { BIOME_DESIGN } from '../../../sim/grammar.js';
import { JP, makeCherry, makeGatehouse, makePagoda, makeStoneLantern, makeTorii } from '../japan.js';
import { HERO_CLEAR, TIER_COLORS, loadLandmark, plankTexture, shared, smooth01 } from '../../bossScenery.js';

/** TORII RUN: a tunnel of vermilion gates down the run-in, a pagoda-roof lip, a pagoda in the dip, the volcano behind. */
export default function torii(g, b, L) {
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
  pag.userData.heroMesh = true;
  // The GLB replaces its children when it loads: keep it out of the jump's bake, bake it on its own
  pag.userData.dynamic = true;
  this._bake(pag);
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
  // The perch (sim/boss.js bossPerchDeck): a giant torii in the landing whose kasagi carries a
  // deck running down to a low gate near the end of the landing. The near edge is on the LEGEND
  // arc: a LEGEND flight lands on it, rides down and leaves it low onto the landing. PRO and
  // ROOKIE are on the ground by then and ride under it.
  const d = bossPerchDeck(b, t);
  if (d) {
    const ends = [[d.x0, d.y0, 54, 1.8], [d.x1, d.y1, 46, 1.2]];
    for (const [xg, top, span, r] of ends) {
      const sg = b.lipS + xg;
      const gy2 = Math.max(t.groundY(sg, -span / 2), t.groundY(sg, span / 2));
      const gate = makeTorii({ span, H: top - 0.6 - gy2, r, lanterns: 2 });
      gate.userData.shadow = true;
      place(gate, sg, 0, gy2 - t.groundY(sg, 0));
    }
    const D = d.x1 - d.x0;
    const drop = d.y0 - d.y1;
    const len = Math.hypot(D, drop);
    const sm = b.lipS + (d.x0 + d.x1) / 2;
    const c = t.toWorld(sm, 0, 0);
    const deck = new THREE.Group();
    deck.position.set(c.x, (d.y0 + d.y1) / 2, c.z);
    deck.rotation.order = 'YXZ';
    deck.rotation.y = yawAt(sm);
    deck.rotation.x = -Math.atan2(drop, D);
    deck.userData.shadow = true;
    const slab = (mat, x, y, z, sx, sy, sz) => {
      const m = new THREE.Mesh(this.box, mat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.castShadow = true;
      deck.add(m);
    };
    // vermilion deck, dark tiled top, gold edges (the near edge glows: the line to land on)
    slab(JP.vermilion, 0, -0.9, 0, 40, 1.6, len + 1);
    slab(JP.tile, 0, -0.05, 0, 37, 0.1, len - 1);
    slab(this.mats.lantern, 0, 0, len / 2 - 0.2, 40, 0.3, 1.2);
    for (const sx of [-1, 1]) slab(JP.gold, sx * 19.5, 0.15, 0, 1, 0.5, len + 1);
    slab(JP.gold, 0, 0, -len / 2 + 0.4, 40, 0.3, 0.8);
    g.add(deck);
    g.userData.perch = d;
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
  // Open the valley over the run-in so this jump's own landmark shows from far out (no preview
  // of a later jump's landmark: what you see ahead is what you jump)
  g.userData.valley = [b.windupS - 450, b.windupS + 60, b.lipS + 300, b.lipS + 700];
}
