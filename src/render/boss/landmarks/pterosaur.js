// Boss landmark: pterosaur (called with `this` = the BossScenery, like a method)
// WINGSPAN (jump 10, lap 3; plans/boss-jumps/overhaul/three-jumps): a pterosaur with a 110 m
// wingspan. It comes over you on the run-in (its shadow first), hangs over the take-off while you
// climb the ramp, then drops into the canyon and glides down it at about half your air speed. What
// it does next depends on your tier: under ROOKIE it holds 4 m below your arc, head turned to you,
// and screeches (no contact); PRO is carried in its claws to the far rim (AIR LIFT!); LEGEND lands
// on its back, rides it tail to head and is flapped up off it (DINO RIDER!). Skull Rock stands
// behind the landing, and the ride-out goes in through its jaws.
import * as THREE from 'three';
import { bossTierPerchDeck, bossTierY } from '../../../sim/boss.js';
import { loadLandmark } from '../../bossScenery.js';
import { RIM, abyss, rock, rockTower, yawAt, BOX } from '../rim.js';
import { dress as canyonDress } from './canyon-gap.js';
import { framer, loadPieces, riderOn, sm, zoneMasts } from '../kit3.js';

/** The creature's numbers (art/landmarks/pterosaur-build.py) and its moves, in metres. */
export const PTERO = {
  hover: { x: 42, y: 18 },  // where it hangs while you climb (over the lip top)
  under: 4,                 // ROOKIE: its back this far under your arc
  rookieX: [80, 120],       // ROOKIE: it holds under your arc between these
  clawDrop: 13.8,           // claws under its back's top
  clawBack: 8.6,            // claws behind the back's middle
  hang: 1.9,                // the rider's feet under the claws
  back: 22,                 // LEGEND rides this much of its back, tail to head
};

/** Skull Rock: past the end of the landing, the ride-out through its jaws (skull-rock-build.py). */
export const SKULL = { past: 14, openHalf: 22, openH: 34 };

/** Run-in dressing and the landing deck: the same freeride canyon kit as TWISTER. */
export const dress = canyonDress;

export default function pterosaur(g, b, L) {
  const gap = b.gap;
  if (!gap) return;
  const t = this.terrain;
  const P = framer(t, b);
  const lipTop = t.groundY(b.lipS, 0) + b.lipH;
  abyss.call(this, g, b);
  for (const [k, u, top] of [[0.25, -40, 0.6], [0.45, 44, 0.72], [0.7, -46, 0.66], [0.88, 38, 0.8], [0.15, 50, 0.85]]) {
    const x = gap.x0 + (gap.x1 - gap.x0) * k;
    const s = b.lipS + x;
    const floorY = t.groundY(s, u);
    rockTower(g, new THREE.Vector3(t.centerX(s) + u, floorY, -s), floorY + (L(x, u, 0).y - floorY) * top, 7 + Math.abs(u) * 0.12, k * 10, 18);
  }
  for (const x of [gap.x0 - 2, gap.x1 + 2]) {
    for (let u = -26; u <= 26; u += 6.5) rock(g, t.toWorld(b.lipS + x, u, 0.8), 4.5, 2.6, 3.5, (u / 6.5) % 2 ? RIM.rock : RIM.rockDark, u);
  }
  this._put(g, this.box, this.mats.chair, t.toWorld(b.lipS + gap.x1 + 3, 0, 0.25), 26, 0.4, 1.4);
  zoneMasts(this, g, b, 34);
  g.userData.valley = [b.windupS - 450, b.windupS + 60, b.lipS + 300, b.lipS + 700];

  // ---------- Skull Rock over the ride-out ----------
  const xs = b.landEndX + SKULL.past;
  const skull = new THREE.Group();
  skull.name = 'skull-rock';
  skull.userData.dynamic = true;
  skull.position.copy(P(xs, 0, t.groundY(b.lipS + xs, 0) - 0.5));
  skull.rotation.y = yawAt(t, b.lipS + xs);
  g.add(skull);
  g.userData.skull = { x: xs, openHalf: SKULL.openHalf, openH: SKULL.openH, floorY: skull.position.y };
  {
    // stand-in: two cheek pillars and the brow, open in the middle
    const mat = RIM.rockPale;
    for (const sx of [-1, 1]) {
      const m = new THREE.Mesh(BOX, mat);
      m.position.set(sx * 37, 23, -2);
      m.scale.set(30, 46, 34);
      skull.add(m);
    }
    const brow = new THREE.Mesh(BOX, mat);
    brow.position.set(0, 62, 0);
    brow.scale.set(100, 40, 50);
    skull.add(brow);
    this._bake(skull);
    loadLandmark('skull-rock').then((src) => {
      if (!src || !skull.parent) return;
      skull.clear();
      skull.add(src.clone());
    });
  }

  // ---------- the creature ----------
  const decks = { PRO: bossTierPerchDeck(b, t, 'PRO'), LEGEND: bossTierPerchDeck(b, t, 'LEGEND') };
  const RK = bossTierY(b, t, 'ROOKIE');
  g.userData.ptero = { decks, hover: PTERO.hover };
  const body = new THREE.Group();
  body.name = 'hero';
  body.userData.dynamic = true;
  body.userData.heroMesh = true;
  g.add(body);
  const stand = new THREE.Group();
  {
    const m1 = new THREE.MeshStandardMaterial({ color: 0xc8642e, roughness: 0.9 });
    const m2 = new THREE.MeshStandardMaterial({ color: 0x8a3420, roughness: 0.95, side: THREE.DoubleSide });
    const torso = new THREE.Mesh(this.sphere, m1);
    torso.scale.set(9, 9, 30);
    torso.position.y = -4.5;
    stand.add(torso);
    const wing = new THREE.Mesh(BOX, m2);
    wing.scale.set(110, 0.4, 14);
    wing.position.set(0, -2.4, 2);
    stand.add(wing);
  }
  body.add(stand);
  const N = {};
  loadPieces('pterosaur', ['pterosaur']).then((src) => {
    if (!src || !src.pterosaur || !body.parent) return;
    body.remove(stand);
    body.add(src.pterosaur);
    src.pterosaur.traverse((o) => {
      if (o.name) N[o.name] = o;
      if (o.isMesh) o.castShadow = true;
    });
    for (const o of Object.values(N)) o.userData.rest = o.quaternion.clone();
  });
  // the shadow on the run-in (it comes over you shadow first): a dark wing shape on the ground
  const shShape = new THREE.Shape();
  shShape.moveTo(0, -16); shShape.lineTo(55, 4); shShape.lineTo(30, 8); shShape.lineTo(6, 14); shShape.lineTo(0, 22);
  shShape.lineTo(-6, 14); shShape.lineTo(-30, 8); shShape.lineTo(-55, 4); shShape.closePath();
  const shadow = new THREE.Mesh(new THREE.ShapeGeometry(shShape), new THREE.MeshBasicMaterial({ color: 0x1a0c08, transparent: true, opacity: 0.45, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = 1;
  shadow.userData.dynamic = true;
  g.add(shadow);
  // small ones circling high over the canyon walls (the same model, scaled down)
  const flock = [];
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Group();
    f.userData.dynamic = true;
    g.add(f);
    flock.push({ f, i, nodes: {} });
  }
  loadPieces('pterosaur', ['pterosaur']).then((src) => {
    if (!src || !src.pterosaur || !g.parent) return;
    for (const q of flock) {
      const m = src.pterosaur.clone(true);
      m.scale.setScalar(0.12);
      q.f.add(m);
      m.traverse((o) => {
        if (o.name) q.nodes[o.name] = o;
      });
    }
  });

  // ---------- per frame: where the creature is, for this rider's tier ----------
  const Y = (h) => lipTop + h;
  const deckY = (d, x) => d.y0 + ((d.y1 - d.y0) * Math.max(0, Math.min(1, (x - d.x0) / (d.x1 - d.x0))));
  const e = new THREE.Euler();
  g.userData.anim = (u, game, dt) => {
    const clock = u.clock || 0;
    const r = riderOn(game, b, u, dt);
    const xr = r.x;
    // the run-in: from behind and above, over you (shadow first), to the hover over the take-off
    const H = PTERO.hover;
    let xc;
    let yc;
    let flap = 0.25; // 0 glide .. 1 hard flapping
    let side = 0; // across the course (m), ROOKIE only
    let bank = 0; // roll toward the rider (rad), ROOKIE only
    if (!r.tier && !r.air) {
      const k = sm(-280, -70, xr);
      xc = (1 - k) * (xr - 95) + k * H.x;
      yc = Y(48 + (H.y - 48) * k + Math.sin(clock * 1.3) * 1.2 * k);
      flap = 0.35 + 0.65 * k;
      if (xr > 40) {
        // a short flight or a bail: it glides off down the canyon
        xc = H.x + 0.5 * xr;
        yc = Y(H.y - 30 * sm(0, 90, xr));
        flap = 0.2;
      }
    } else {
      // after take-off: drop into the canyon and glide at about half your speed
      xc = H.x + 0.5 * Math.max(0, xr);
      yc = Y(H.y - 26 * sm(0, 90, xr) - 0.05 * Math.max(0, xr));
      flap = 0.3 * (1 - sm(0, 25, xr)) + 0.12;
      if (r.tier === 'ROOKIE') {
        // it holds 4 m under your arc between x 80 and 120, then peels away down into the dark.
        // It keeps pace about 28 m ahead of you, off to one side and banked with its near wing
        // down, so it stays in view and never reads as a back to land on (that is LEGEND's)
        const k = sm(0, 30, xr);
        const xk = Math.max(H.x + 0.65 * Math.max(0, xr), xr + 28 * k);
        xc = xk;
        side = 14 * k;
        bank = 0.35 * k;
        yc = (1 - k) * Y(H.y) + k * (RK(xk) - PTERO.under) - 60 * sm(PTERO.rookieX[1] + 5, PTERO.rookieX[1] + 60, xr);
        flap = 0.15;
      } else if (r.tier === 'PRO' && decks.PRO) {
        // it climbs away ahead of you and high over your arc (never under you, so it can come
        // down from above), then swoops back down and takes the board in its claws; it lets go
        // over the far rim
        const d = decks.PRO;
        xc = H.x + 0.6 * Math.max(0, xr);
        yc = Y(H.y + 40 * sm(0, 55, xr) + Math.sin(clock * 1.1) * 1.5);
        flap = 0.6;
        const k = sm(d.x0 - 50, d.x0 - 3, xr) * (1 - sm(d.x1 + 2, d.x1 + 40, xr));
        const rx = Math.max(d.x0, Math.min(d.x1, xr));
        const cx = rx + PTERO.clawBack;
        const cy = deckY(d, rx) + PTERO.hang + PTERO.clawDrop;
        // after it lets go it climbs away hard, up and ahead, clear of the camera rising behind you
        const off = sm(d.x1, d.x1 + 12, xr);
        const k2 = sm(d.x0 - 50, d.x0 - 3, xr);
        xc = xc * (1 - k2) + cx * k2 + off * 1.4 * Math.max(0, xr - d.x1);
        yc = yc * (1 - k2) + cy * k2 + off * (3 + 1.6 * Math.max(0, xr - d.x1));
        if (r.perched) {
          xc = xr + PTERO.clawBack;
          yc = t.groundY(game.s, game.u || 0) + (game.h || 0) + PTERO.hang + PTERO.clawDrop;
        }
        flap = 0.25 + 0.5 * k;
      } else if (r.tier === 'LEGEND' && decks.LEGEND) {
        // it comes up under your arc; you land on its back and ride it tail to head as it
        // glides at half your speed, and it flaps up hard under you at the end (the pop)
        const d = decks.LEGEND;
        const len = d.x1 - d.x0;
        const backX = (x) => d.x0 + PTERO.back / 2 + (x - d.x0) * (PTERO.back / len);
        const k = sm(d.x0 - 60, d.x0 - 6, xr);
        const rx = Math.max(d.x0 - 30, Math.min(d.x1, xr));
        const bx = backX(rx);
        const slope = (d.y1 - d.y0) / len;
        const by = deckY(d, rx) + slope * (bx - rx);
        const pop = sm(d.x1 - 4, d.x1 + 6, xr);
        // the pop: a hard flap up under you, then it drops away below and ahead (clear of the
        // camera coming over its back after you)
        const away = Math.max(0, xr - d.x1 - 3);
        xc = xc * (1 - k) + bx * k + pop * 0.8 * Math.max(0, xr - d.x1);
        yc = yc * (1 - k) + by * k + pop * (2 - 1.8 * away);
        if (r.perched) {
          // exactly under the rider's feet
          xc = backX(xr);
          yc = t.groundY(game.s, game.u || 0) + (game.h || 0) + slope * (xc - xr);
        }
        flap = 0.15 + 0.85 * pop;
      }
    }
    u.side = (u.side || 0) + (side - (u.side || 0)) * Math.min(1, dt * 2);
    u.bank = (u.bank || 0) + (bank - (u.bank || 0)) * Math.min(1, dt * 2);
    body.position.copy(P(xc, u.side, yc));
    // heading down the course, pitched with its glide
    const pitch = u.prevY !== undefined && u.prevX !== undefined && Math.abs(xc - u.prevX) > 1e-3 ? Math.atan2(yc - u.prevY, xc - u.prevX) : 0;
    u.pitch = (u.pitch || 0) + (Math.max(-0.5, Math.min(0.5, pitch)) - (u.pitch || 0)) * Math.min(1, dt * 3);
    u.prevX = xc;
    u.prevY = yc;
    const lean = r.tier === 'ROOKIE' ? u.bank + 0.08 * Math.sin(clock * 0.8) : u.bank;
    e.set(r.perched ? 0 : u.pitch * 0.6, yawAt(t, b.lipS + xc), lean, 'YXZ');
    body.quaternion.setFromEuler(e);
    // wings and head
    u.flap = (u.flap || 0) + (flap - (u.flap || 0)) * Math.min(1, dt * 2);
    const amp = 0.08 + 0.55 * u.flap;
    const ph = clock * (1.2 + 1.4 * u.flap) * Math.PI * 2 * 0.5;
    const w1 = Math.sin(ph) * amp;
    const w2 = Math.sin(ph - 0.6) * amp * 0.8;
    const rest = (n) => (N[n] && N[n].userData.rest ? (N[n].quaternion.copy(N[n].userData.rest), N[n]) : null);
    const wl1 = rest('wingL1');
    const wr1 = rest('wingR1');
    const wl2 = rest('wingL2');
    const wr2 = rest('wingR2');
    if (wl1) wl1.rotateZ(-w1);
    if (wr1) wr1.rotateZ(w1);
    if (wl2) wl2.rotateZ(-w2);
    if (wr2) wr2.rotateZ(w2);
    const neck = rest('neck');
    const head = rest('head');
    const jaw = rest('jaw');
    // ROOKIE: head turned up and back to you, beak open (the screech)
    const look = r.tier === 'ROOKIE' ? sm(40, 80, xr) * (1 - sm(125, 150, xr)) : 0;
    if (neck) neck.rotateX(0.35 * look + 0.06 * Math.sin(clock * 1.6));
    if (head) head.rotateY(Math.sin(clock * 0.9) * 0.15 * (1 - look));
    if (jaw) jaw.rotateX(-0.12 - 0.55 * look * (0.6 + 0.4 * Math.sin(clock * 22)));
    if (look > 0.5 && !u.screeched) u.screeched = true;
    if (!r.tier) u.screeched = false;
    const tail = rest('tail');
    if (tail) tail.rotateY(Math.sin(clock * 1.3) * 0.15);
    for (const n of ['clawL', 'clawR']) {
      const c = rest(n);
      // PRO: claws forward and clenched round the board
      if (c) c.rotateX(r.tier === 'PRO' && r.perched ? -0.35 : 0.1 * Math.sin(clock * 2));
    }
    // the shadow under it while it is over the ground on the run-in
    const sx = Math.min(-2, xc);
    const sy = t.groundY(b.lipS + sx, 0) + 0.3;
    shadow.position.copy(P(sx, 0, sy));
    shadow.rotation.z = yawAt(t, b.lipS + sx);
    shadow.visible = xc < -2 && yc - sy < 120;
    shadow.material.opacity = 0.45 * (1 - sm(60, 120, yc - sy));
    // the flock circles over the canyon walls
    for (const q of flock) {
      const a = clock * 0.25 + q.i * 1.6;
      const fx = 60 + q.i * 45 + Math.cos(a) * 40;
      const fu = (q.i % 2 ? 1 : -1) * (70 + Math.sin(a) * 25);
      q.f.position.copy(P(fx, fu, Y(60 + q.i * 12 + Math.sin(a * 2) * 6)));
      q.f.rotation.set(0, yawAt(t, b.lipS + fx) + a + Math.PI / 2, (q.i % 2 ? -1 : 1) * 0.35);
      const w = Math.sin(clock * 3 + q.i) * 0.4;
      if (q.nodes.wingL1) q.nodes.wingL1.rotation.z = -w;
      if (q.nodes.wingR1) q.nodes.wingR1.rotation.z = w;
    }
  };
}
