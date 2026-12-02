// Boss landmark: freight-bridge (called with `this` = the BossScenery, like a method)
// FREIGHT GAP (jump 6, lap 2, the pass): a steel trestle viaduct crosses the canyon just past the
// lip, a graffiti freight train crosses it under you with its horn blowing, LEGEND runs the roofs
// of a yard of ore cars parked on the landing, and THE MOUTH stands across the run-out: you ride
// out through it (plans/boss-jumps/briefs/the-rim.md section 4).
import * as THREE from 'three';
import { BOSS_KICKER, bossTierY, FREIGHT_ARCH } from '../../../sim/boss.js';
import { BOX, Fleet, RIM, abyss, carParts, kickerLift, makeMouth, nameBoard, perchDeck, placeMouth, puff, reskinDeck, reskinKicker, runInSlots, slab, yawAt } from '../rim.js';

const DIRT_DECK = new THREE.MeshStandardMaterial({ color: 0x9a6a48, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
DIRT_DECK.userData.shared = true;

const CARS = 7;          // boxcars behind the loco
const CAR = 17;          // boxcar pitch (16 m car + coupling)
const LOCO = 20;         // loco pitch
const TRAIN_U0 = 34;     // where the train waits, just right of the kicker (m across): in view from the run-in

/** Themed pieces: a rail-yard kicker, crossing signals down the run-in, no tape. */
export const dress = {
  scaffold(g, b) {
    reskinKicker.call(this, g, b, { skirt: RIM.rust, coping: RIM.hazardY, scaffold: RIM.steel, gate: RIM.steel, flag: RIM.flagRed, helmet: RIM.lantern, steel: RIM.steel });
    const t = this.terrain;
    const hw = BOSS_KICKER.width / 2;
    const lift = kickerLift(b);
    const len = b.lipS - b.rampS;
    // Sleepers across the face and two rails up it (cosmetic: the riding surface is the sim's)
    for (let x = -len + 3; x < -0.6; x += 2.4) {
      const p = t.toWorld(b.lipS + x, 0, lift(x) + 0.08);
      const m = new THREE.Mesh(BOX, RIM.sleeper);
      m.position.set(p.x, p.y, p.z);
      m.scale.set(hw * 2 - 1, 0.16, 0.6);
      m.rotation.y = yawAt(t, b.lipS + x);
      m.rotation.x = Math.atan2(lift(x + 0.5) - lift(x - 0.5), 1);
      g.add(m);
    }
    for (const u of [-4, 4]) {
      for (let x = -len + 2; x < -1; x += 4) {
        const a = t.toWorld(b.lipS + x, u, lift(x) + 0.25);
        const c = t.toWorld(b.lipS + x + 4, u, lift(x + 4) + 0.25);
        this._beam(g, a, c, 0.25, 0.25, RIM.rail);
      }
    }
    // The buffer stop painted on the lip: yellow and black chevrons across its front face
    for (let i = 0; i < 10; i++) {
      const p = t.toWorld(b.lipS, -hw + 1 + i * 2, b.lipH - 1.1);
      const m = new THREE.Mesh(BOX, i % 2 ? RIM.hazardK : RIM.hazardY);
      m.position.set(p.x, p.y, p.z - 0.65);
      m.scale.set(2, 1.6, 0.3);
      m.userData.shadow = true;
      g.add(m);
    }
  },
  funnel(g, b) {
    // Railway crossing signs down both sides: a white crossbuck and two red lamps that start
    // flashing when the windup starts (two shared lamp materials swap glow, see anim)
    const t = this.terrain;
    for (const p of runInSlots(b, 30, 16.5)) {
      const base = t.toWorld(p.s, p.u, 0);
      const yaw = yawAt(t, p.s);
      const grp = new THREE.Group();
      grp.position.set(base.x, base.y, base.z);
      grp.rotation.y = yaw;
      const add = (mat, x, y, z, sx, sy, sz, rz = 0) => {
        const m = new THREE.Mesh(BOX, mat);
        m.position.set(x, y, z);
        m.scale.set(sx, sy, sz);
        m.rotation.z = rz;
        grp.add(m);
      };
      add(RIM.steel, 0, 2.6, 0, 0.25, 5.2, 0.25);
      add(RIM.signWhite, 0, 4.6, 0.2, 3.0, 0.45, 0.08, 0.6);
      add(RIM.signWhite, 0, 4.6, 0.2, 3.0, 0.45, 0.08, -0.6);
      add(RIM.hazardK, 0, 3.1, 0.15, 1.9, 0.7, 0.1);
      add(RIM.lampA, -0.62, 3.1, 0.3, 0.5, 0.5, 0.2);
      add(RIM.lampB, 0.62, 3.1, 0.3, 0.5, 0.5, 0.2);
      g.add(grp);
    }
  },
  arch(g, b) {
    nameBoard.call(this, g, b, '#ffc81a', RIM.steel);
  },
  deck(g, b) {
    reskinDeck.call(this, g, b, { deck: DIRT_DECK, deckSide: RIM.steel, coping: RIM.hazardY });
  },
};

export default function freight_bridge(g, b, L) {
  const t = this.terrain;
  const hero = g.userData.hero;
  const x = hero.x;
  const hs = b.lipS + x;
  const yaw = yawAt(t, hs);
  abyss.call(this, g, b);
  // The train's roof is the hero top, 3.5 m under the ROOKIE arc; the rails 4.6 m under it
  const roofY = L(x, 0, hero.top).y;
  const railY = roofY - 4.6;
  const P = (dx, u, y) => new THREE.Vector3(t.centerX(hs + dx) + u, y, -(hs + dx));

  // ---------- the bridge: a steel through-arch over the line, plain trestle approaches ----------
  // (plans/boss-jumps/overhaul/replan, FREIGHT GAP): the arch rises from the deck at |u| 58 to its
  // crown over your line, so its ribs stand in the sky over the lip the whole way up the ramp.
  // ROOKIE flies over the train and through the arch, PRO through it under the crown, LEGEND
  // over the crown. The crown height is the sim's PRO arc plus FREIGHT_ARCH.under.
  const SPAN = 170;
  const n0 = g.children.length;
  const R = bossTierY(b, t, 'PRO');
  const archFoot = railY - 0.3;
  const under = R ? R(x) + FREIGHT_ARCH.under : roofY + 12;
  const crown = under + FREIGHT_ARCH.thick;
  const AU = FREIGHT_ARCH.half;
  const archY = (u) => archFoot + (under + FREIGHT_ARCH.thick / 2 - archFoot) * (1 - (u / AU) ** 2);
  g.userData.freightArch = { under, crown, half: AU };
  // the main deck between the abutments, the plain girder out to the canyon walls
  slab(g, t, b, x - 3.6, x + 3.6, -FREIGHT_ARCH.deck, FREIGHT_ARCH.deck, () => archFoot, 2.2, RIM.archRed);
  for (const s0 of [-1, 1]) slab(g, t, b, x - 3.4, x + 3.4, s0 > 0 ? FREIGHT_ARCH.deck : -SPAN, s0 > 0 ? SPAN : -FREIGHT_ARCH.deck, () => railY - 0.3, 3.2, RIM.steel);
  // rails along the deck, parapet rails along both edges
  for (const dz of [-0.75, 0.75]) this._beam(g, P(dz, -SPAN, railY), P(dz, SPAN, railY), 0.2, 0.25, RIM.rail);
  for (const dz of [-3.3, 3.3]) this._beam(g, P(dz, -SPAN, railY + 1.0), P(dz, SPAN, railY + 1.0), 0.15, 0.15, RIM.hazardY);
  // the abutments: stone piers from the canyon floor up under the arch feet
  for (const s0 of [-1, 1]) {
    const u0 = s0 * AU;
    const u1 = s0 * FREIGHT_ARCH.deck;
    let gy = Infinity;
    for (const uu of [u0, u1]) for (const dx of [-3.5, 3.5]) gy = Math.min(gy, t.groundY(hs + dx, uu));
    const top = archFoot - 2.2;
    if (top > gy + 1) slab(g, t, b, x - 3.5, x + 3.5, Math.min(u0, u1), Math.max(u0, u1), () => top, top - gy + 2, RIM.pier);
  }
  // the two arch ribs, braced across each other, with hangers down to the deck outside your lane
  const ribs = [-4.2, 4.2];
  for (const dz of ribs) {
    for (let u = -AU; u < AU - 0.01; u += 4) this._beam(g, P(dz, u, archY(u)), P(dz, u + 4, archY(u + 4)), 1.4, FREIGHT_ARCH.thick, RIM.archRed);
    for (let u = -AU + 6; u <= AU - 6; u += 6) {
      if (Math.abs(u) < FREIGHT_ARCH.lane) continue;
      const yb = archY(u) - FREIGHT_ARCH.thick / 2;
      if (yb > archFoot + 1) this._beam(g, P(dz, u, archFoot), P(dz, u, yb), 0.45, 0.45, RIM.steel);
    }
  }
  for (let u = -AU + 8; u <= AU - 8; u += 8) this._beam(g, P(ribs[0], u, archY(u)), P(ribs[1], u, archY(u)), 0.8, 0.8, RIM.steel);
  // approach trestle bents every 20 m outside the abutments
  for (let u = -SPAN + 10; u <= SPAN - 10; u += 20) {
    if (Math.abs(u) < FREIGHT_ARCH.deck + 4) continue;
    const gy = Math.min(t.groundY(hs - 3, u), t.groundY(hs + 3, u));
    if (gy > railY - 6) continue; // a canyon wall reaches the girder: no bent needed here
    const plain = Math.max(gy, railY - 44);
    for (const dz of [-3, 3]) {
      if (plain > gy + 1) {
        const m = new THREE.Mesh(BOX, RIM.rust);
        m.position.copy(P(dz, u, (gy + plain) / 2));
        m.scale.set(1.6, plain - gy, 1.6);
        g.add(m);
      }
      this._beam(g, P(dz, u, plain), P(dz, u, railY - 3.4), 1.0, 1.0, RIM.steel);
    }
    for (let y = railY - 3.6; y > plain + 4; y -= 10) {
      this._beam(g, P(-3, u, y), P(3, u, y - 10), 0.35, 0.35, RIM.steel);
      this._beam(g, P(3, u, y), P(-3, u, y - 10), 0.35, 0.35, RIM.steel);
    }
  }
  // Signal lamps on the arch feet
  for (const u of [-AU + 3, AU - 3]) {
    const lamp = new THREE.Mesh(BOX, RIM.lampA);
    lamp.position.copy(P(-4.2, u, archFoot + 4));
    lamp.scale.set(1.2, 1.2, 0.8);
    g.add(lamp);
  }

  // ---------- the train: a loco and CARS boxcars, instanced, driven by the rider's progress ----------
  // It waits TRAIN_U0 m off to the right (in view from the run-in), starts rolling as you come down
  // the windup and is timed so the loco is under the line as your own rider passes over it.
  const train = new THREE.Group();
  train.userData.dynamic = true;
  g.add(train);
  const loco = new Fleet('loco', 1, carParts(19, RIM.train, RIM.trainRoof), { dynamic: true });
  const cars = new Fleet('boxcar', CARS, carParts(16, RIM.train, RIM.trainRoof), { dynamic: true });
  train.add(loco.group, cars.group);
  const rot = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw + Math.PI, 0)); // nose toward -u
  const one = new THREE.Vector3(1, 1, 1);
  const m4 = new THREE.Matrix4();
  const sStart = b.rampS - 90;
  const k = TRAIN_U0 / (hs - sStart);
  const stack = { u: 0 };
  const placeTrain = (uLoco) => {
    loco.set(0, m4.compose(P(0, uLoco, railY), rot, one));
    for (let i = 0; i < CARS; i++) cars.set(i, m4.compose(P(0, uLoco + LOCO / 2 + CAR / 2 + i * CAR, railY), rot, one));
    loco.commit();
    cars.commit();
    stack.u = uLoco + 8.6;
  };
  placeTrain(TRAIN_U0);
  this._heroFrom(g, n0);

  // Horn: steam bursts from the loco's stack as you pass over (audio is not this module's)
  const steam = [];
  for (let i = 0; i < 6; i++) steam.push(puff(g, P(0, TRAIN_U0, roofY + 1), RIM.steam));
  // The engine works hard the whole way in: a column of steam over the loco, ~22 m tall, drifting
  // back along the train, so the line reads from the run-in before the train is under it
  const PLUME = 9;
  const plume = [];
  for (let i = 0; i < PLUME; i++) plume.push(puff(g, P(0, TRAIN_U0, roofY + 1), RIM.steam));

  // ---------- LEGEND's ROOF RUN: a yard of ore cars on a tramway trestle down the landing ----------
  const d = perchDeck(b, t);
  if (d) {
    const TRACKS = [-10, -5, 0, 5, 10];
    const N = 3;
    const carLen = (d.x1 - d.x0 - 1.2) / N;
    const sx = (carLen - 0.6) / 16;
    const yard = new Fleet('boxcar', TRACKS.length * N, carParts(16, RIM.rust, RIM.trainRoof));
    g.add(yard.group);
    const slope = Math.atan2(d.y1 - d.y0, d.x1 - d.x0);
    let i = 0;
    for (const u of TRACKS) {
      for (let c = 0; c < N; c++) {
        const xm = d.x0 + 0.6 + carLen * (c + 0.5);
        const top = d.top(xm);
        const sm = b.lipS + xm;
        // model x along the course (down the landing), roofs on the deck line
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yawAt(t, sm) + Math.PI / 2, slope, 'YXZ'));
        yard.set(i++, new THREE.Matrix4().compose(new THREE.Vector3(t.centerX(sm) + u, top - 4.6, -sm), q, new THREE.Vector3(sx, 1, 1)));
      }
      this._beam(g, P(d.x0 - x, u, d.top(d.x0) - 4.7), P(d.x1 - x, u, d.top(d.x1) - 4.7), 0.6, 0.4, RIM.steel);
    }
    // the tramway trestle: cross girders under the tracks on legs at the landing's edges only,
    // so PRO and ROOKIE ride under the yard with nothing in their way
    for (let xx = d.x0 + 2; xx <= d.x1 - 1; xx += 7) {
      const top = d.top(xx) - 4.8;
      this._beam(g, P(xx - x, -14, top), P(xx - x, 14, top), 0.8, 1.0, RIM.steel);
      for (const u of [-14, 14]) {
        const gy = t.groundY(b.lipS + xx, u);
        if (top - gy > 1) this._beam(g, P(xx - x, u, gy), P(xx - x, u, top), 0.8, 0.8, RIM.rust);
      }
    }
    yard.commit();
    // Read it from the air: a glowing near edge and gold side edges along the outer roofs
    slab(g, t, b, d.x0, d.x0 + 1.2, -12, 12, (xx) => d.top(xx) + 0.12, 0.3, RIM.perchGlow);
    for (const s of [-1, 1]) slab(g, t, b, d.x0, d.x1, s * 11.4 - 0.3, s * 11.4 + 0.3, (xx) => d.top(xx) + 0.3, 0.5, RIM.perchEdge);
  }

  // ---------- THE MOUTH across the run-out: you ride out through its throat ----------
  // Past every LEGEND touchdown (after the roof run) with room to spare, and still in the
  // canyon: never in the Rift that follows
  const info = t.getBiomeInfo(b.lipS);
  const biomeEndX = info.remaining;
  const lastTouch = b.landEndX - 12; // bossPerchExtra leaves 12 m past the farthest touchdown
  const xm = Math.min(biomeEndX - 14, Math.max(lastTouch + 20, b.landEndX + 8));
  const M = makeMouth(38, { bake: (o) => this._bake(o) });
  placeMouth(g, t, b, M, xm, t.groundY(b.lipS + xm, 0) - 0.5);
  g.userData.mouthX = xm;

  // ---------- show: the crossing bells, the train, the horn ----------
  g.userData.fireX = x - 24;
  g.userData.anim = (u, game) => {
    // the train rolls with your progress from the top of the windup
    const s = game.s;
    const near = s > b.windupS - 200 && s < b.exitS + 200;
    if (near) placeTrain(Math.max(-600, Math.min(TRAIN_U0, k * (hs - s))));
    for (let i = 0; i < PLUME; i++) {
      const p = plume[i];
      if (!near) {
        p.scale.setScalar(0.01);
        continue;
      }
      const ph = ((u.clock || 0) * 0.45 + i / PLUME) % 1;
      p.scale.setScalar((1.5 + ph * 9) * Math.min(1, (1 - ph) * 5));
      p.position.copy(P(0, stack.u + ph * 9, roofY + 1 + ph * 22));
    }
    // crossing lamps alternate while you are on the run-in and in the air
    const on = s > b.windupS && s < b.lipS + 60;
    const ph = Math.floor((u.clock || 0) * 2.6) % 2;
    RIM.lampA.emissiveIntensity = on ? (ph ? 2.2 : 0.1) : 0;
    RIM.lampB.emissiveIntensity = on ? (ph ? 0.1 : 2.2) : 0;
    const T = u.showT;
    if (T === undefined || T < 0) return;
    for (let i = 0; i < steam.length; i++) {
      const kk = Math.max(0, T - i * 0.12);
      const p = steam[i];
      p.scale.setScalar(kk > 0 ? Math.min(7, 1 + kk * 8) : 0.01);
      p.position.copy(P(0, stack.u + kk * 3, roofY + 1 + kk * 9));
    }
    if (T > 2.5) {
      for (const p of steam) p.scale.setScalar(0.01);
      u.showT = -1;
    }
  };
}
