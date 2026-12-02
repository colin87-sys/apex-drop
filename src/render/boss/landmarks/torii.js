// Boss landmark: torii (called with `this` = the BossScenery, like a method)
import * as THREE from 'three';
import { createBannerTexture } from '../../textures.js';
import { BOSS_KICKER, BOSS_OPTS, PAGODA, bossKick, bossPagoda, bossPerchDeck, solveBossLaunch } from '../../../sim/boss.js';
import { BIOME_DESIGN } from '../../../sim/grammar.js';
import { JP, makeCherry, makeGatePagoda, makeGatehouse, makeStoneLantern, makeTorii } from '../japan.js';
import { TIER_COLORS, plankTexture, shared, smooth01 } from '../../bossScenery.js';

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
  // (reference: the gate-tunnel shot).
  // The dense tunnel ends 180 m short of the ramp, so you burst out of it about 220 m from the lip;
  // from there a row of ever taller, wider gates 24 m apart frames the pagoda (a close-set tunnel
  // hid the sky over the lip until 110 m out: plans/boss-jumps/overhaul/replan, TORII).
  const s0 = b.rampS - 270; // from 70 m before the windup (the valley is opened 450 m before it)
  for (let s = s0, i = 0; s < b.rampS - 180; s += 6, i++) {
    const gy = Math.max(t.groundY(s, -14.5), t.groundY(s, 14.5));
    const gate = makeTorii({ span: 29, H: 16, r: 0.8, lanterns: i % 2 === 0 ? 2 : 0 });
    place(gate, s, 0, gy - t.groundY(s, 0));
  }
  const GROW = [[22, 30], [26, 31], [30, 32], [34, 34]];
  GROW.forEach(([H, span], i) => {
    const s = b.rampS - 166 + i * 24;
    const gy = Math.max(t.groundY(s, -span / 2), t.groundY(s, span / 2));
    place(makeTorii({ span, H, r: 0.8 + i * 0.1, lanterns: 2, plaque: false }), s, 0, gy - t.groundY(s, 0));
  });
  // Stone lanterns lining the tunnel outside the posts
  for (let s = s0; s < b.rampS; s += 18) for (const side of [-1, 1]) place(makeStoneLantern(1.2), s + 3, side * 18.5);
  // A tall vermilion torii straddles the foot of the ramp: the last gate before you climb. (A
  // roof over the lip hid the pagoda from the run-in and caught the camera, so the lip is open.)
  {
    const sg = b.rampS - 4;
    const gy = Math.max(t.groundY(sg, -17), t.groundY(sg, 17));
    place(makeTorii({ span: 34, H: b.lipH + 12, r: 1.2, lanterns: 2, plaque: false }), sg, 0, gy - t.groundY(sg, 0));
  }
  // The hero: the tall gate pagoda on your line (sim/boss.js bossPagoda, coin's idea, sized from
  // the tier arcs in plans/boss-jumps/overhaul/replan): ROOKIE flies through the open storey, PRO
  // comes down on the top roof and rides off its eave, LEGEND passes over the gold spire. Its
  // upper roofs and spire stand in the sky over the lip the whole way up the ramp.
  const pg = bossPagoda(b, t);
  const x = pg.x;
  const loc = (y) => y - pg.ground;
  const built = makeGatePagoda({
    lowUnder: loc(pg.lowUnder), lowTop: loc(pg.lowTop), ceil: loc(pg.ceil), eave: loc(pg.eave), ridge: loc(pg.ridge), tip: loc(pg.tip),
    tipZ: pg.tipX - x, tipU: PAGODA.tipU, aim: BOSS_OPTS.pagodaAim ? PAGODA.aim : null, open: PAGODA.open, post: PAGODA.post, pillar: PAGODA.pillar, lowRoof: PAGODA.lowRoof, topRoof: PAGODA.topRoof,
  });
  const pag = built.g;
  place(pag, b.lipS + x, 0);
  pag.name = 'hero';
  pag.userData.heroMesh = true;
  pag.userData.dynamic = true;
  // the top roof: baked on its own with its own materials, ghosted while you fly under it
  built.top.userData.dynamic = true;
  this._bake(built.top);
  const ghost = [];
  built.top.traverse((o) => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    ghost.push(o);
  });
  this._bake(pag);
  // The level you pass lights up: a gold ring round the storey, the roof or the spire
  const gp = t.toWorld(b.lipS + x, 0, 0);
  const levels = [{ y: (pg.lowTop + pg.ceil) / 2, r: 26 }, { y: pg.ridge, r: 20 }, { y: pg.tip, r: 6 }];
  g.userData.fireX = x - 4;
  g.userData.anim = (u, game, dt) => {
    // ghost the top roof while you are under it in the open storey
    const xr = game.s - b.lipS;
    const ry = game.terrain.toWorld(game.s, game.u, 0).y + game.h;
    const under = game.mode === 'air' && xr > x - PAGODA.topRoof.depth / 2 - 14 && xr < x + PAGODA.topRoof.depth / 2 + 3 && ry < pg.ceil;
    u.ghostK = Math.max(0, Math.min(1, (u.ghostK || 0) + (under ? 1 : -1) * (dt || 0) * 5));
    const op = 1 - 0.75 * smooth01(u.ghostK);
    for (const m of ghost) {
      const on = op < 0.99;
      if (m.material.transparent !== on) {
        m.material.transparent = on;
        m.material.depthWrite = !on;
        m.material.needsUpdate = true;
      }
      m.material.opacity = op;
    }
    if (u.showT === undefined || u.showT < 0) return;
    if (!u.ring) {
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
      if (Math.abs(xx - x) < PAGODA.lowRoof.depth / 2 + 6 && Math.abs(u) < PAGODA.lowRoof.half + 4) continue; // clear of the pagoda
      place(makeCherry(1.4 + ((k * 3) % 5) * 0.18, k), b.lipS + xx + ((k * 5) % 7), u);
    }
  }
  for (let xx = (b.gap ? b.gap.x1 : b.knuckleX); xx < b.landEndX; xx += 16) for (const side of [-1, 1]) place(makeStoneLantern(1.1), b.lipS + xx, side * 15);
  // Open the valley over the run-in so this jump's own landmark shows from far out (no preview
  // of a later jump's landmark: what you see ahead is what you jump)
  g.userData.valley = [b.windupS - 450, b.windupS + 60, b.lipS + 300, b.lipS + 700];
}
