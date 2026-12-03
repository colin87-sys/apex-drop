// Boss landmark: twister (called with `this` = the BossScenery, like a method)
// TWISTER (jump 2, lap 1; plans/boss-jumps/overhaul/three-jumps): a twister stands on the line over
// the canyon, from the canyon floor to above the screen, with a farm's worth of wreckage circling
// in it. Three pieces float at the tiers' heights and drift slowly across the line and back
// (sim/boss.js TWISTER_DRIFT): the barn roof at ROOKIE's, the school bus at PRO's, the cow at
// LEGEND's. Nothing swings in to meet you: if yours is under you when you come down, you ride it;
// steer into its side and you BONK off it; otherwise you fly past. The rest of the wreckage stays
// out at 18 m or more from the funnel's axis, well above or below every tier's flight where it
// crosses the line.
import * as THREE from 'three';
import { TWISTER_DRIFT, bossDriftAt, bossTierPerchDeck } from '../../../sim/boss.js';
import { RIM, abyss, rock, rockTower, yawAt, BOX } from '../rim.js';
import { dress as canyonDress } from './canyon-gap.js';
import { framer, loadPieces, riderOn, sm, streakTexture, thinAheadMaterial, zoneMasts } from '../kit3.js';

/** The funnel: its axis `x` m past the lip on the line, radius `rFlight` at flight height. */
export const TWISTER = { x: 60, rFlight: 26, rFloor: 10, rTop: 66, top: 135, rings: 16 };

/** The piece each tier lands on (art/landmarks/twister-build.py root nodes). */
export const TWISTER_PIECES = { ROOKIE: 'barnroof', PRO: 'bus', LEGEND: 'cow' };

/**
 * The wreckage's orbits round the funnel's axis: radius R (always 18 m or more; 30 for the cow and
 * the bus, which pass beside the line inside the flight band), height h over
 * the lip top plus dh * cos(2 theta), so a piece is h + dh where it crosses the line (in front of
 * and behind the axis) and h - dh beside it. Every crossing of the line is above 55 m or below
 * -10 m: clear of every tier's flight (11 to 31 m here) and its camera.
 */
export const TWISTER_ORBITS = [
  { name: 'windmill', R: 30, h: -52, dh: -8, w: 0.33, ph: 1.2, k: 1.3, tum: [0.2, 0.1, 0.25] },
  { name: 'tractor', R: 19, h: -30, dh: -6, w: 0.6, ph: 3.3, k: 2, tum: [0.5, 0.4, 0.3] },
  { name: 'outhouse', R: 21, h: 62, dh: 6, w: 0.48, ph: 5.2, k: 2, tum: [0.4, 0.6, 0.2] },
  { name: 'sofa', R: 26, h: 70, dh: 6, w: 0.4, ph: 0.9, k: 2, tum: [0.6, 0.3, 0.5] },
  { name: 'haybale', R: 18, h: -16, dh: -3, w: 0.7, ph: 2.0, k: 2.4, tum: [0.8, 0.2, 0.4] },
  { name: 'haybale', R: 28, h: 56, dh: 4, w: 0.38, ph: 3.9, k: 2.4, tum: [0.3, 0.7, 0.2] },
  { name: 'fence', R: 32, h: -64, dh: -6, w: 0.3, ph: 5.8, k: 2, tum: [0.2, 0.5, 0.6] },
  { name: 'sign', R: 23, h: 52, dh: 5, w: 0.55, ph: 1.7, k: 2.5, tum: [0.7, 0.9, 0.3] },
  { name: 'chicken', R: 20, h: 58, dh: 4, w: 0.65, ph: 4.8, k: 3.5, tum: [1.2, 0.8, 1.0] },
  { name: 'chicken', R: 27, h: 76, dh: 4, w: 0.5, ph: 0.2, k: 3.5, tum: [0.9, 1.4, 0.6] },
  { name: 'chicken', R: 22, h: -20, dh: -3, w: 0.7, ph: 2.9, k: 3.5, tum: [1.1, 0.7, 1.3] },
];

/** Funnel radius at height h (m over the lip top): narrow on the canyon floor, wide in the sky. */
export function twisterRadius(h) {
  const T = TWISTER;
  if (h <= 20) return T.rFloor + (T.rFlight - T.rFloor) * Math.max(0, (h + 140) / 160) ** 1.3;
  return T.rFlight + ((T.rTop - T.rFlight) * (h - 20)) / (T.top - 20);
}

/** The canyon kicker, run-in and landing deck of the old CANYON GAP (only the windows went). */
export const dress = canyonDress;

export default function twister(g, b, L) {
  const gap = b.gap;
  if (!gap) return;
  const t = this.terrain;
  const P = framer(t, b);
  const lipTop = t.groundY(b.lipS, 0) + b.lipH;
  abyss.call(this, g, b);
  // fins standing in the gap, tops well below the lip so the drop reads under you
  for (const [k, u, top] of [[0.3, -34, 0.55], [0.5, 36, 0.7], [0.82, -30, 0.62], [0.2, 40, 0.8], [0.68, -44, 0.85]]) {
    const x = gap.x0 + (gap.x1 - gap.x0) * k;
    const s = b.lipS + x;
    const floorY = t.groundY(s, u);
    const lipLine = L(x, u, 0).y;
    rockTower(g, new THREE.Vector3(t.centerX(s) + u, floorY, -s), floorY + (lipLine - floorY) * top, 6 + Math.abs(u) * 0.15, k * 10, 18);
  }
  for (const x of [gap.x0 - 2, gap.x1 + 2]) {
    for (let u = -26; u <= 26; u += 6.5) rock(g, t.toWorld(b.lipS + x, u, 0.8), 4.5, 2.6, 3.5, (u / 6.5) % 2 ? RIM.rock : RIM.rockDark, u);
  }
  this._put(g, this.box, this.mats.chair, t.toWorld(b.lipS + gap.x1 + 3, 0, 0.25), 26, 0.4, 1.4);
  // tall lit masts at each zone, so the landing reads through the dust
  zoneMasts(this, g, b, 36);
  g.userData.valley = [b.windupS - 450, b.windupS + 60, b.lipS + 300, b.lipS + 700];

  // ---------- the funnel: stacked turning rings of dust ----------
  const T = TWISTER;
  const funnel = new THREE.Group();
  funnel.name = 'hero';
  funnel.userData.dynamic = true;
  funnel.userData.heroMesh = true;
  const floorH = t.groundY(b.lipS + T.x, 0) - lipTop - 4;
  const outer = thinAheadMaterial({ color: 0xb89a7a, map: streakTexture(3), opacity: 0.62 });
  const inner = thinAheadMaterial({ color: 0x7a6656, map: streakTexture(9, [150, 120, 96]), opacity: 0.42 });
  outer.map.repeat.set(3, 1);
  inner.map.repeat.set(2, 1);
  const rings = [];
  const N = T.rings;
  for (let i = 0; i < N; i++) {
    const h0 = floorH + ((T.top - floorH) * i) / N;
    const h1 = floorH + ((T.top - floorH) * (i + 1)) / N + 3; // overlap a little
    for (const [mat, kr] of [[outer, 1], [inner, 0.72]]) {
      const geo = new THREE.CylinderGeometry(twisterRadius(h1) * kr, twisterRadius(h0) * kr, h1 - h0, 30, 1, true);
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(P(T.x, 0, lipTop + (h0 + h1) / 2));
      m.renderOrder = 3;
      funnel.add(m);
      rings.push({ m, i, home: m.position.clone(), spin: (kr === 1 ? 1.1 : -0.8) * (1 + i * 0.03) });
    }
  }
  // a dark cloud cap over its top, so it reads on the skyline from the top of the run-in
  const capMat = new THREE.MeshStandardMaterial({ color: 0x4a4048, transparent: true, opacity: 0.85, roughness: 1, depthWrite: false });
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), capMat);
  cap.scale.set(110, 18, 110);
  cap.position.copy(P(T.x + 20, 0, lipTop + T.top + 8));
  funnel.add(cap);
  g.add(funnel);

  // ---------- the wreckage ----------
  const decks = {};
  for (const tier of ['ROOKIE', 'PRO', 'LEGEND']) decks[tier] = bossTierPerchDeck(b, t, tier);
  g.userData.twister = { x: T.x, decks, orbits: TWISTER_ORBITS };
  const makeHolder = (name, k = 1) => {
    const holder = new THREE.Group();
    holder.userData.dynamic = true;
    holder.userData.heroMesh = true;
    // stand-in until the GLB loads: a block the piece's size and colour
    const size = { cow: [10, 9, 16], bus: [4.6, 5, 20], barnroof: [18, 3, 16] }[name] || [2, 2, 2];
    const col = { cow: 0xf4f1ea, bus: 0xffb81c, barnroof: 0xb8302a }[name] || 0x8a6a44;
    const sb = new THREE.Mesh(BOX, new THREE.MeshStandardMaterial({ color: col, roughness: 0.8 }));
    sb.scale.set(size[0], size[1], size[2]);
    sb.position.y = -size[1] / 2;
    holder.add(sb);
    holder.scale.setScalar(k);
    g.add(holder);
    return { holder, stand: sb, nodes: {} };
  };
  const pieces = TWISTER_ORBITS.map((o) => ({ o, ...makeHolder(o.name, o.k), main: false }));
  // the three you can ride, one at each tier's height
  const heroes = Object.entries(TWISTER_DRIFT).map(([tier, dr]) => ({ tier, dr, o: { name: dr.piece }, ...makeHolder(dr.piece), main: true, uo: 0 }));
  // a glowing ring in the tier's colour under each, so you can pick yours out in the dust
  for (const pc of heroes) {
    const mat = new THREE.MeshBasicMaterial({ color: this.zoneMats[pc.tier].color, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(pc.dr.half + 0.8, pc.dr.half + 2.2, 40), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -pc.dr.body - 0.6;
    pc.holder.add(ring);
    pc.glow = ring;
  }
  const names = [...new Set([...TWISTER_ORBITS.map((o) => o.name), ...heroes.map((h) => h.o.name)])];
  loadPieces('twister', names).then((src) => {
    if (!src || !g.parent) return;
    const used = new Set();
    for (const pc of [...heroes, ...pieces]) {
      const base = src[pc.o.name];
      if (!base) continue;
      const m = used.has(pc.o.name) ? base.clone(true) : base;
      used.add(pc.o.name);
      pc.holder.remove(pc.stand);
      pc.holder.add(m);
      m.traverse((q) => {
        if (q.name) pc.nodes[q.name] = q;
        if (q.isMesh) q.castShadow = pc.main;
      });
      for (const nd of Object.values(pc.nodes)) nd.userData.rest = nd.quaternion.clone();
    }
  });

  // ---------- per frame: spin the funnel, fly the wreckage, swing your piece onto the line ----------
  const e = new THREE.Euler();
  const eh = new THREE.Euler(0, 0, 0, 'YXZ');
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const rp = new THREE.Vector3();
  g.userData.anim = (u, game, dt) => {
    const clock = u.clock || 0;
    const r = riderOn(game, b, u, dt);
    // the funnel turns; it thins ahead of the rider once they are on the ramp
    for (const rg of rings) {
      rg.m.rotation.y = clock * rg.spin * 0.9 + rg.i;
      const sway = Math.sin(clock * 0.6 + rg.i * 0.35) * (1.5 + rg.i * 0.12);
      rg.m.position.set(rg.home.x + sway, rg.home.y, rg.home.z + Math.cos(clock * 0.5 + rg.i * 0.3) * 1.2);
    }
    cap.rotation.y = clock * 0.15;
    const thin = r.x > -60 && r.x < 200 ? sm(-60, -10, r.x) : 0;
    rp.copy(t.toWorld(game.s, game.u || 0, game.h || 0));
    for (const m of [outer, inner]) {
      m.userData.thin.uRider.value.copy(rp);
      m.userData.thin.uThin.value = 0.85 * thin;
    }
    for (const pc of pieces) {
      const o = pc.o;
      const th = o.ph + o.w * clock;
      const R = o.R;
      pos.copy(P(T.x - R * Math.cos(th), R * Math.sin(th), lipTop + o.h + o.dh * Math.cos(2 * th)));
      e.set(clock * o.tum[0] + o.ph, clock * o.tum[1] + th, clock * o.tum[2]);
      q.setFromEuler(e);
      pc.holder.position.copy(pos);
      pc.holder.quaternion.copy(q);
      animatePiece(pc, clock, 0, r, null);
    }
    // the riders' pieces: afloat at their tier's height, drifting across the line and toward you
    // on the game clock (the sim's own bossDriftAt, from this run's seed); the one you land on
    // stays where you landed on it while you ride, then eases back into its drift
    const time = game.time || 0;
    for (const pc of heroes) {
      const d = decks[pc.tier];
      if (!d) continue;
      const mine = r.tier === pc.tier && r.ba;
      const riding = !!(mine && r.ba.perched && !r.ba.perchDone && r.ba.perchDeck);
      const at = bossDriftAt(pc.dr, time, game.seed);
      let x = (d.x0 + d.x1) / 2 + at.dx;
      let uo = at.u;
      if (riding) {
        pc.hold = { x: (r.ba.perchDeck.x0 + r.ba.perchDeck.x1) / 2, u: (game.u || 0) - (r.ba.perchOff || 0) };
        pc.blend = 1;
      } else if (pc.blend > 0) pc.blend = Math.max(0, pc.blend - dt);
      if (pc.blend > 0 && pc.hold) {
        const k = pc.blend * pc.blend * (3 - 2 * pc.blend);
        x += (pc.hold.x - x) * k;
        uo += (pc.hold.u - uo) * k;
      }
      pc.k = (pc.k || 0) + ((riding ? 1 : 0) - (pc.k || 0)) * Math.min(1, dt * 8);
      const ym = (d.y0 + d.y1) / 2;
      // a slow bob and wobble while it floats, still while you ride it
      const free = 1 - pc.k;
      const bob = Math.sin(time * 0.9 + pc.dr.ph) * 0.5 * free;
      pc.holder.position.copy(P(x, uo, ym + bob));
      const pitch = Math.atan2(d.y1 - d.y0, d.x1 - d.x0);
      eh.set(pitch + 0.04 * Math.sin(time * 0.7 + pc.dr.ph) * free, yawAt(t, b.lipS + x) + 0.04 * Math.sin(time * 0.31 + pc.dr.ph) * free, 0.06 * Math.sin(time * 0.53 + pc.dr.ph) * free, 'YXZ');
      pc.holder.quaternion.setFromEuler(eh);
      if (pc.glow) pc.glow.material.opacity = (0.35 + 0.2 * Math.sin(time * 3 + pc.dr.ph)) * free;
      animatePiece(pc, clock, pc.k, r, mine ? r.ba.perchDeck || d : null);
    }
  };
}

/** The moving parts: the cow paddles, looks back at you and bucks; the bus door flaps; the windmill turns. */
function animatePiece(pc, clock, k, r, d) {
  const N = pc.nodes;
  const rest = (n) => (N[n] && N[n].userData.rest ? N[n].quaternion.copy(N[n].userData.rest) && N[n] : null);
  if (pc.o.name === 'cow') {
    // the buck: as you reach her head she drops her front, kicks her hind legs and flings her head up
    let buck = 0;
    if (d && r.tier === 'LEGEND') buck = sm(d.x1 - 5, d.x1 - 1, r.x) * (1 - sm(d.x1 + 4, d.x1 + 14, r.x));
    for (const [n, ph, back] of [['legFL', 0, 0], ['legFR', 1.6, 0], ['legBL', 3.1, 1], ['legBR', 4.7, 1]]) {
      const L = rest(n);
      if (!L) continue;
      const paddle = Math.sin(clock * 4 + ph) * 0.5 * (1 - k * 0.7);
      L.rotateX(paddle + (back ? -1.2 : 0.3) * buck);
    }
    const H = rest('head');
    if (H) {
      H.rotateX(Math.sin(clock * 1.7) * 0.15 - 0.7 * buck + 0.15 * k);
      H.rotateZ(Math.sin(clock * 1.1) * 0.25 * (1 - k));
    }
    const Tl = rest('tail');
    if (Tl) Tl.rotateZ(Math.sin(clock * 5) * 0.5 + buck * 0.8);
    const U = rest('udder');
    if (U) U.rotateZ(Math.sin(clock * 3.3) * 0.12);
    if (pc.holder && buck > 0) pc.holder.rotateX(-0.25 * Math.sin(Math.PI * buck));
  } else if (pc.o.name === 'bus') {
    const D = rest('door');
    if (D) D.rotateY(0.7 + Math.sin(clock * 7) * 0.6);
  } else if (pc.o.name === 'windmill') {
    const B = rest('blades');
    if (B) B.rotateZ(clock * 3);
  }
}
