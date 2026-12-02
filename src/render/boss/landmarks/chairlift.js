// Boss landmark: chairlift, jump 1 LIFT GAP (called with `this` = the BossScenery, like a method)
import * as THREE from 'three';
import { createBannerTexture } from '../../textures.js';
import { bossPerchDeck, bossTierY, GONDOLA } from '../../../sim/boss.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FROST, featherFlag, frostFunnel, frostKicker, snowGun } from '../frost.js';

/** Frost Park dressing: a snow park kicker and orange netting down the run-in. */
export const dress = {
  scaffold(g, b) {
    frostKicker.call(this, g, b, 'snow');
  },
  funnel(g, b) {
    frostFunnel.call(this, g, b);
  },
};

/** A box geometry at an offset with a vertex colour (for merged instanced pieces). */
function part(w, h, d, x, y, z, color, geo = null) {
  const g = (geo || new THREE.BoxGeometry(1, 1, 1)).clone();
  g.scale(w, h, d);
  g.translate(x, y, z);
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(col, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g.index ? g.toNonIndexed() : g;
}

/**
 * LIFT GAP (lap 1, the promise). A chairlift crosses your line just past the lip and you go over
 * it: the haul rope and the chairs are the centre hero, the seats HERO_CLEAR under the ROOKIE arc,
 * so they read over the lip from the run-in and slide right under you in the air. The chairs creep
 * along the rope all the time and swing as you pass over, their riders looking up. LEGEND lands on
 * the lift station's snow-loaded roof in the landing, slides down it and drops off the eave. Far
 * down the valley BIG FROST stands among the peaks.
 */
/** Chairs and riders drawn this much bigger than life, so they read from the run-in on a phone. */
const CHAIR_K = 1.6;

export default function chairlift(g, b, L) {
  const t = this.terrain;
  const hero = this._hero(b);
  const x = hero.x;
  const tu = 34; // towers this far either side of the line (brief: at least 30)
  const low = hero.top + 3.6; // the chairs hang 3.6 m under the rope: their seats are the hero top
  const top = low + 6;
  const rope = (u) => low + (top - low) * (u / tu) ** 2;
  const LINES = [-1.4, 4.2]; // up line, down line (x offsets along the course)
  const n0 = g.children.length;
  // Towers: a steel column, a crossarm carrying both lines, sheave trains, a ladder, the lift
  // company's sign facing the run-in
  const sign = new THREE.MeshBasicMaterial({ map: createBannerTexture('FROST PARK LIFTS', 'BIG FROST EXPRESS · 6 SEATER', '#2fd0ff') });
  for (const side of [-1, 1]) {
    const u = side * tu;
    const head = L(x + 1.4, u, top + 1.2);
    const gy = t.groundY(-head.z, u);
    const h = head.y - gy;
    this._put(g, this.cyl, FROST.liftYellow, new THREE.Vector3(head.x, gy + h / 2, head.z), 2.8, h, 2.8); // bold yellow towers (plans/boss-jumps/overhaul: LIFT GAP)
    this._put(g, this.cyl, FROST.steel, new THREE.Vector3(head.x, gy + 1.2, head.z), 4.2, 2.4, 4.2);
    this._put(g, this.box, FROST.steel, new THREE.Vector3(head.x, head.y + 0.2, head.z), 2.0, 1.4, 10.5);
    for (const dx of LINES) {
      const p = L(x + dx, u, top + 0.4);
      this._put(g, this.box, this.mats.cable, p, 3.6, 0.6, 0.7);
      this._put(g, this.box, FROST.liftYellow, new THREE.Vector3(p.x, p.y + 0.6, p.z), 3.8, 0.25, 0.9);
    }
    for (let y = gy + 3; y < head.y - 2; y += 1.2) this._put(g, this.box, FROST.slate, new THREE.Vector3(head.x - side * 0.95, y, head.z), 0.1, 0.1, 0.9);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.8), sign);
    plate.position.set(head.x, gy + h * 0.62, head.z + 0.85);
    g.add(plate);
  }
  // Haul ropes
  for (const dx of LINES) {
    const n = 18;
    for (let i = 0; i < n; i++) {
      const u0 = -tu + (2 * tu * i) / n;
      const u1 = -tu + (2 * tu * (i + 1)) / n;
      this._beam(g, L(x + dx, u0, rope(u0)), L(x + dx, u1, rope(u1)), 0.45, 0.45, this.mats.cable);
    }
  }
  // Chairs and riders: one InstancedMesh each, moving along the rope (show moment below)
  const chairGeo = mergeGeometries([
    part(0.14, 3.2, 0.14, 0, -1.6, 0, 0x22262c),
    part(1.1, 0.45, 5.4, 0, -3.4, 0, 0xffc21a),
    part(0.22, 1.4, 5.4, -0.5, -2.7, 0, 0x2f3a4a),
    part(0.9, 0.1, 5.6, 0.3, -1.9, 0, 0x22262c),
  ]);
  const riderGeo = mergeGeometries([-1.8, -0.6, 0.6, 1.8].flatMap((dz, i) => [
    part(0.6, 1.0, 0.55, -0.1, -2.6, dz, [0x2a6fff, 0xff3b8d, 0x3fd65a, 0xffb02f][i]),
    part(0.56, 0.56, 0.56, -0.1, -1.85, dz, 0xffffff, new THREE.SphereGeometry(0.5, 10, 8)),
    part(0.6, 0.5, 0.55, 0.45, -3.2, dz, 0x1b1f24),
  ]));
  const vc = (m) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: m });
  const SPACING = 9;
  const per = Math.floor((2 * tu - 6) / SPACING);
  const N = per * LINES.length;
  const chairs = new THREE.InstancedMesh(chairGeo, vc(0.2), N);
  const riders = new THREE.InstancedMesh(riderGeo, vc(0), N);
  chairs.userData.dynamic = riders.userData.dynamic = true;
  chairs.frustumCulled = riders.frustumCulled = false;
  g.add(chairs, riders);
  this._heroFrom(g, n0);
  const o = new THREE.Object3D();
  const swing = { a: 0 };
  const place = (clock) => {
    let k = 0;
    for (let li = 0; li < LINES.length; li++) {
      const dir = li === 0 ? 1 : -1;
      for (let i = 0; i < per; i++, k++) {
        const span = 2 * tu - 6;
        const pu = (((i * SPACING + clock * 2.2) % span) + span) % span;
        const u = dir * (pu - span / 2);
        const p = L(x + LINES[li], u, rope(u));
        o.position.copy(p);
        o.scale.setScalar(CHAIR_K);
        o.rotation.set(Math.sin(clock * 1.7 + k * 1.3) * (0.03 + swing.a), dir > 0 ? 0 : Math.PI, 0, 'YXZ');
        o.updateMatrix();
        chairs.setMatrixAt(k, o.matrix);
        // the riders lean back to look up at you as you go over
        o.rotation.z += (dir > 0 ? 1 : -1) * swing.a * 0.8;
        o.updateMatrix();
        riders.setMatrixAt(k, k % 3 === 2 ? new THREE.Matrix4().makeScale(0, 0, 0) : o.matrix);
      }
    }
    chairs.instanceMatrix.needsUpdate = true;
    riders.instanceMatrix.needsUpdate = true;
  };
  place(0);
  g.userData.fireX = x - 30;
  g.userData.anim = (u, game, dt) => {
    if (u.showT !== undefined && u.showT >= 0) {
      swing.a = 0.45 * Math.min(1, u.showT * 3) * Math.exp(-u.showT * 0.7);
      if (u.showT > 6) u.showT = -1;
    } else swing.a *= 0.98;
    place(u.clock || 0);
  };
  // The gondola line (plans/boss-jumps/overhaul/replan, LIFT GAP): a second cable GONDOLA.x m out
  // between two tall yellow towers, its cabins GONDOLA.over m over the sim's PRO arc, so the
  // line hangs in the sky over the lip the whole way up the ramp. ROOKIE and PRO fly under the
  // cabins, LEGEND over the cable.
  const PRO = bossTierY(b, t, 'PRO');
  if (PRO) {
    const n1 = g.children.length;
    const gx = GONDOLA.x;
    const W = (u, y, dx = 0) => new THREE.Vector3(t.centerX(b.lipS + gx + dx) + u, y, -(b.lipS + gx + dx));
    const cb = PRO(gx) + GONDOLA.over;
    const ct = cb + GONDOLA.cabin;
    const ropeY = ct + GONDOLA.hang;
    g.userData.gondola = { x: gx, cb, ct, rope: ropeY };
    for (const side of [-1, 1]) {
      const u = side * GONDOLA.tower;
      const gy = Math.min(t.groundY(b.lipS + gx - 2, u), t.groundY(b.lipS + gx + 2, u));
      const h = ropeY + 3 - gy;
      this._put(g, this.box, FROST.liftYellow, W(u, gy + h / 2), 3, h, 4);
      this._put(g, this.box, FROST.steel, W(u, ropeY + 3.4, 0), 9, 1.2, 5);
      this._put(g, this.box, FROST.liftYellow, W(u - side * 2.5, ropeY + 0.6), 1.2, 1.2, 1.2);
    }
    // the haul rope, on out past the towers up both slopes
    const ry = (u) => ropeY + Math.max(0, Math.abs(u) - GONDOLA.tower) * 0.35;
    for (let u = -90; u < 90; u += 10) this._beam(g, W(u, ry(u)), W(u + 10, ry(u + 10)), 0.5, 0.5, this.mats.cable);
    // the cabins: red boxes with a window band and a yellow roof, each on its hanger
    const cabin = FROST.hutRed;
    for (let i = 0; i < GONDOLA.count; i++) {
      const u = -GONDOLA.half + (2 * GONDOLA.half * i) / (GONDOLA.count - 1);
      const cy = (cb + ct) / 2;
      this._put(g, this.box, cabin, W(u, cy), 4.4, ct - cb, 3.6);
      this._put(g, this.box, FROST.ice, W(u, cy + 0.3, -0.05), 4.6, 1.1, 3.8);
      this._put(g, this.box, FROST.liftYellow, W(u, ct + 0.15), 4.8, 0.3, 4.0);
      this._put(g, this.box, FROST.steel, W(u, (ct + ropeY) / 2), 0.3, ropeY - ct, 0.3);
      this._put(g, this.box, FROST.steel, W(u, ropeY + 0.2), 1.6, 0.6, 0.6);
    }
    this._heroFrom(g, n1);
  }
  // The lift station in the landing: two side houses and a long snow-loaded roof that follows the
  // slope, its top the perch deck (sim/boss.js bossPerchDeck). ROOKIE and PRO ride under it.
  const deck = bossPerchDeck(b, t);
  if (deck) {
    const W = 34;
    const at = (xx, u, y) => new THREE.Vector3(t.centerX(b.lipS + xx) + u, y, -(b.lipS + xx));
    const yAt = (xx) => deck.y0 + ((deck.y1 - deck.y0) * (xx - deck.x0)) / (deck.x1 - deck.x0);
    const a = at(deck.x0, 0, deck.y0 - 0.7);
    const c = at(deck.x1, 0, deck.y1 - 0.7);
    this._beam(g, a, c, W, 1.4, FROST.slate);
    // Snow loaded along both edges (bright edges), a glowing near edge, icicles on the eave
    for (const side of [-1, 1]) this._beam(g, at(deck.x0, side * (W / 2 - 0.6), deck.y0 + 0.25), at(deck.x1, side * (W / 2 - 0.6), deck.y1 + 0.25), 1.6, 0.7, FROST.snow);
    this._beam(g, at(deck.x0 - 0.1, -W / 2, deck.y0 + 0.05), at(deck.x0 - 0.1, W / 2, deck.y0 + 0.05), 1.0, 0.5, FROST.iceGlow);
    this._beam(g, at(deck.x1, -W / 2, deck.y1 - 0.2), at(deck.x1, W / 2, deck.y1 - 0.2), 1.2, 1.0, FROST.snow);
    for (let u = -W / 2 + 1.5; u < W / 2; u += 2.6) {
      const p = at(deck.x1 + 0.2, u, deck.y1 - 1.6 - (Math.abs(u * 7.3) % 1.2));
      this._put(g, this.cone, FROST.ice, p, 0.5, 1.8, 0.5, Math.PI);
    }
    // Side houses (outside the landing), posts at the roof's edges, a bullwheel on one side
    for (const side of [-1, 1]) {
      const uw = side * (W / 2 + 4);
      const xm = (deck.x0 + deck.x1) / 2;
      const gy = t.groundY(b.lipS + xm, uw);
      const hh = Math.min(yAt(deck.x0), yAt(deck.x1)) - 1.4 - gy;
      const p = at(xm, uw, gy + hh / 2);
      this._put(g, this.box, side > 0 ? FROST.hutRed : FROST.timber, p, 8, Math.max(2, hh), deck.x1 - deck.x0 - 2);
      for (let xx = deck.x0 + 1; xx <= deck.x1 - 1; xx += (deck.x1 - deck.x0 - 2) / 3) {
        const u = side * (W / 2 - 0.8);
        const gyp = t.groundY(b.lipS + xx, u);
        const yt = yAt(xx) - 1.4;
        this._put(g, this.box, FROST.timberDark, at(xx, u, (gyp + yt) / 2), 0.8, Math.max(0.5, yt - gyp), 0.8);
      }
      if (side > 0) {
        const wheel = this._put(g, this.torus, FROST.liftYellow, at(xm, uw, yAt(xm) + 3), 5, 5, 5);
        wheel.rotation.x = Math.PI / 2;
      }
    }
  }
  // Run-in: snow guns and feather flags down both sides (nothing overhead)
  let k = 0;
  for (let s = b.windupS + 24; s < b.rampS - 6; s += 22, k++) {
    for (const side of [-1, 1]) {
      const u = side * (21 + (k % 2) * 3);
      if ((k + (side > 0 ? 1 : 0)) % 2 === 0) snowGun.call(this, g, t.toWorld(s, u, 0), side);
      else featherFlag.call(this, g, t.toWorld(s, u, 0), 7, k % 3 === 0 ? FROST.flagCyan : FROST.flagWhite);
    }
  }
  // Open the valley over the run-in so this jump's own landmark shows from far out (no preview
  // of a later jump's landmark: what you see ahead is what you jump)
  g.userData.valley = [b.windupS - 450, b.windupS + 60, b.lipS + 300, b.lipS + 700];
}
