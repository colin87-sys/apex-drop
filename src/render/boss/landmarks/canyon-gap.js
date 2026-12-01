// Boss landmark: canyon-gap (called with `this` = the BossScenery, like a method)
// CANYON GAP (jump 2, lap 1, the promise): a dark slot across the course, a natural rock bridge
// down inside it that you clear, TABLE ROCK on the far side for LEGEND, and THE MOUTH glowing on
// the far skyline (plans/boss-jumps/briefs/the-rim.md section 3).
import * as THREE from 'three';
import { RIM, abyss, hexa, kickerLift, nameBoard, perchDeck, perchSkin, puff, reskinDeck, reskinKicker, rock, rockTower, runInSlots, yawAt, BOX } from '../rim.js';

const DIRT_DECK = new THREE.MeshStandardMaterial({ color: 0xa06c44, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
DIRT_DECK.userData.shared = true;

/** Themed pieces: a freeride kicker of raw timber and packed dirt, cairns and flags, no tape. */
export const dress = {
  scaffold(g, b) {
    reskinKicker.call(this, g, b, { skirt: RIM.timberDark, coping: RIM.timber, scaffold: RIM.timber, gate: RIM.timberDark, flag: RIM.flagRed, helmet: RIM.lantern, steel: RIM.timber });
    // Sandbags stacked on the lip's corners, and a packed-dirt face under the lip
    const t = this.terrain;
    const hw = 10;
    for (const side of [-1, 1]) {
      for (let r = 0; r < 3; r++) {
        for (let k = 0; k < 4 - r; k++) {
          const p = t.toWorld(b.lipS - 1.5 - k * 1.3, side * (hw - 0.8), b.lipH + 0.35 + r * 0.55);
          const m = new THREE.Mesh(BOX, RIM.sandbag);
          m.position.copy(p);
          m.scale.set(1.0, 0.5, 1.2);
          m.rotation.y = 0.2 * k;
          g.add(m);
        }
      }
    }
    const lift = kickerLift(b);
    for (let x = -36; x <= -4; x += 4) {
      for (const side of [-1, 1]) {
        const p = t.toWorld(b.lipS + x, side * 11.6, lift(x) * 0.5);
        const m = rock(g, p, 2.2, Math.max(1, lift(x)), 2.6, RIM.dirt, x);
        m.userData.shadow = true;
      }
    }
  },
  funnel(g, b) {
    const t = this.terrain;
    // Cairns on the even slots, flags on the odd, timber signs every fourth: nothing overhead
    for (const p of runInSlots(b, 13, 16)) {
      const base = t.toWorld(p.s, p.u, 0);
      if (p.i % 2 === 0) {
        let y = base.y;
        for (let k = 0; k < 4; k++) {
          const w = 1.5 - k * 0.28;
          rock(g, new THREE.Vector3(base.x, y + w * 0.35, base.z), w, w * 0.7, w * 0.9, k % 2 ? RIM.rockPale : RIM.rock, k + p.i);
          y += w * 0.6;
        }
      } else {
        const pole = new THREE.Mesh(BOX, RIM.timberDark);
        pole.position.set(base.x, base.y + 2.5, base.z);
        pole.scale.set(0.18, 5, 0.18);
        g.add(pole);
        const flag = new THREE.Mesh(BOX, p.i % 4 === 1 ? RIM.flagRed : RIM.flagTeal);
        flag.position.set(base.x - p.side * 0.9, base.y + 4.3, base.z);
        flag.scale.set(1.8, 1.1, 0.05);
        flag.rotation.y = yawAt(t, p.s);
        g.add(flag);
      }
      if (p.i % 4 === 2) {
        const sb = t.toWorld(p.s, p.u + p.side * 3, 0);
        const sign = new THREE.Mesh(BOX, RIM.timber);
        sign.position.set(sb.x, sb.y + 2.2, sb.z);
        sign.scale.set(2.6, 1.3, 0.15);
        sign.rotation.y = yawAt(t, p.s) - p.side * 0.5;
        g.add(sign);
        const post = new THREE.Mesh(BOX, RIM.timberDark);
        post.position.set(sb.x, sb.y + 1, sb.z);
        post.scale.set(0.2, 2, 0.2);
        g.add(post);
      }
    }
  },
  arch(g, b) {
    nameBoard.call(this, g, b, '#ff7a1a', RIM.timberDark);
  },
  deck(g, b) {
    reskinDeck.call(this, g, b, { deck: DIRT_DECK, deckSide: RIM.timberDark, coping: RIM.rope });
  },
};

export default function canyon_gap(g, b, L) {
  const gap = b.gap;
  if (!gap) return;
  const t = this.terrain;
  abyss.call(this, g, b);
  // Fins standing in the gap, tops well below the lip so the drop reads under you
  const fins = [[0.3, -11, 0.55], [0.5, 9, 0.7], [0.72, -4, 0.62], [0.42, 22, 0.8], [0.6, -24, 0.85]];
  for (const [k, u, top] of fins) {
    const x = gap.x0 + (gap.x1 - gap.x0) * k;
    const s = b.lipS + x;
    const floorY = t.groundY(s, u);
    const lipLine = L(x, u, 0).y;
    const topY = floorY + (lipLine - floorY) * top;
    rockTower(g, new THREE.Vector3(t.centerX(s) + u, floorY, -s), topY, 6 + Math.abs(u) * 0.2, k * 10, 18);
  }
  // Rim boulders along both edges of the cut
  for (const x of [gap.x0 - 2, gap.x1 + 2]) {
    for (let u = -26; u <= 26; u += 6.5) {
      const p = t.toWorld(b.lipS + x, u, 0.8);
      rock(g, p, 4.5, 2.6, 3.5, (u / 6.5) % 2 ? RIM.rock : RIM.rockDark, u);
    }
  }
  // The hero: a natural rock bridge across the gap 3.5 m under the ROOKIE arc, carried on two
  // rock towers 30 m either side of the line that rise out of the dark
  const hero = g.userData.hero;
  const hs = b.lipS + hero.x;
  // The crown sits a little lower than the 3.5 m hero rule: the camera trails 9 m behind and
  // above the rider, and a crown 3.5 m under ROOKIE filled its whole view with rock
  const crown = L(hero.x, 0, hero.top - 5).y;
  const yaw = yawAt(t, hs);
  const TU = 30;
  const n0 = g.children.length;
  for (const side of [-1, 1]) {
    const foot = t.toWorld(hs, side * TU, 0);
    rockTower(g, foot, crown + 9 + side * 2, 19, side + 3, 44);
  }
  // The span: a slab of rock along u, its top the crown, its underside arched (thin over the
  // line, thick where it meets the towers), with a few boulders on its shoulders
  const bridge = [];
  const P = (x, u, y) => new THREE.Vector3(t.centerX(b.lipS + x) + u, y, -(b.lipS + x));
  const NS = 8;
  for (let i = 0; i < NS; i++) {
    const ua = -TU + (2 * TU * i) / NS;
    const ub = ua + (2 * TU) / NS;
    const under = (u) => crown - 4 - 12 * (Math.abs(u) / TU) ** 2;
    const topAt = (u) => crown - 0.6 + 0.6 * Math.cos(u * 0.4);
    const half = (u) => 6 + 3 * (Math.abs(u) / TU) ** 2; // a broad span, so it fills the screen as it slides under you
    const xa = hero.x;
    hexa(g, [
      P(xa - half(ua), ua, under(ua)), P(xa - half(ub), ub, under(ub)), P(xa + half(ub), ub, under(ub)), P(xa + half(ua), ua, under(ua)),
      P(xa - half(ua) + 0.8, ua, topAt(ua)), P(xa - half(ub) + 0.8, ub, topAt(ub)), P(xa + half(ub) - 0.8, ub, topAt(ub)), P(xa + half(ua) - 0.8, ua, topAt(ua)),
    ], i % 3 === 1 ? RIM.rock : RIM.rockPale); // pale sunlit rock against the dark slot
    bridge.push({ p: P(xa, (ua + ub) / 2, under((ua + ub) / 2)), top: under((ua + ub) / 2) });
  }
  for (const u of [-22, -15, 14, 21]) rock(g, P(hero.x + (u % 2 ? 2 : -2), u, crown - 0.5), 4.5, 3, 5, RIM.rockDark, u);
  this._heroFrom(g, n0);
  // MAKE IT line just past the far rim
  const far = t.toWorld(b.lipS + gap.x1 + 3, 0, 0.25);
  this._put(g, this.box, this.mats.chair, far, 26, 0.4, 1.4);

  // LEGEND lands on TABLE ROCK: a slab of rock on the far side, its top on the sim's perch deck
  // (bossPerchDeck), tilted down the landing; it stands on rock legs at the sides so PRO and
  // ROOKIE ride under it
  const d = perchDeck(b, t);
  if (d) {
    const W = 28;
    slabRock(t, b, g, d, W);
    perchSkin(g, b, t, d, W, RIM.rockDark);
  }

  // Open the valley over the run-in so this jump's own landmark shows from far out (no preview
  // of a later jump's landmark: what you see ahead is what you jump)
  g.userData.valley = [b.windupS - 450, b.windupS + 60, b.lipS + 300, b.lipS + 700];

  // Show moment: dust blows off the near rim at launch; rocks fall from the bridge as you pass
  const dust = [];
  for (let i = 0; i < 6; i++) dust.push(puff(g, t.toWorld(b.lipS + 4 + (i % 3) * 3, (i - 2.5) * 6, b.lipH - 2), RIM.dust));
  const falls = [];
  for (let i = 0; i < 5; i++) {
    const src = bridge[(i * 3 + 1) % bridge.length];
    const m = rock(g, src.p.clone(), 2.2, 1.8, 2.0, RIM.rockDark, i);
    m.userData.dynamic = true;
    m.visible = false;
    falls.push({ m, y0: src.top - 2, delay: i * 0.18 });
  }
  g.userData.fireX = 0;
  g.userData.anim = (u, game, dt) => {
    const T = u.showT;
    if (T === undefined || T < 0) return;
    for (let i = 0; i < dust.length; i++) {
      const k = Math.max(0, T - i * 0.05);
      const r = Math.min(10, k * 9);
      const p = dust[i];
      p.scale.setScalar(Math.max(0.01, r));
      p.position.y = p.userData.home.y + k * 3;
      p.position.z = p.userData.home.z - k * 2;
    }
    // the rocks start falling once you are over the bridge
    const over = game.s - hs;
    if (u.fallT === undefined && over > -4) u.fallT = 0;
    if (u.fallT !== undefined) {
      u.fallT += dt;
      for (const f of falls) {
        const k = u.fallT - f.delay;
        f.m.visible = k > 0 && k < 4;
        if (k > 0) f.m.position.y = f.y0 - 4.9 * k * k;
        f.m.rotation.x = k * 3;
      }
    }
    if (T > 4.5) {
      for (const p of dust) p.scale.setScalar(0.01);
      for (const f of falls) f.m.visible = false;
      u.fallT = undefined;
      u.showT = -1;
    }
  };
}

/**
 * TABLE ROCK's body: a slab of rock 2.5 m thick under the perch top, on two rock legs at the
 * sides of the landing (|u| > 10), with a few boulders on its rim. Open underneath.
 */
function slabRock(t, b, g, d, W) {
  const P = (x, u, y) => new THREE.Vector3(t.centerX(b.lipS + x) + u, y, -(b.lipS + x));
  const T = 2.5;
  const x0 = d.x0;
  const x1 = d.x1;
  hexa(g, [
    P(x0 + 1, -W / 2, d.top(x0) - T), P(x0 + 1, W / 2, d.top(x0) - T), P(x1, W / 2, d.top(x1) - T), P(x1, -W / 2, d.top(x1) - T),
    P(x0, -W / 2, d.top(x0) - 0.4), P(x0, W / 2, d.top(x0) - 0.4), P(x1, W / 2, d.top(x1) - 0.4), P(x1, -W / 2, d.top(x1) - 0.4),
  ], RIM.rock);
  for (const side of [-1, 1]) {
    for (const xf of [0.2, 0.75]) {
      const x = x0 + (x1 - x0) * xf;
      const u = side * (W / 2 - 1.5);
      const gy = t.groundY(b.lipS + x, u);
      const top = d.top(x) - T;
      rock(g, new THREE.Vector3(t.centerX(b.lipS + x) + u, (gy + top) / 2, -(b.lipS + x)), 5, top - gy + 2, 6, RIM.rockDark, x);
    }
    // boulders sitting on the outer rim of the slab
    for (let x = x0 + 3; x < x1; x += 6) {
      const u = side * (W / 2 + 1.5);
      rock(g, new THREE.Vector3(t.centerX(b.lipS + x) + u, d.top(x) + 0.6, -(b.lipS + x)), 3.4, 2.4, 3.6, RIM.rockPale, x);
    }
  }
}
