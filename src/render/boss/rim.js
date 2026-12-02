// APEX DROP — boss jump kit for The Rim (CANYON GAP, FREIGHT GAP, BROADSIDE).
// This arena's materials live here, not in the BossScenery constructor
// (plans/boss-jumps/briefs/00-shared-prep.md P4). Builders here are called with `this` = the
// BossScenery, like its methods.
//
// THE MOUTH (art/landmarks/mouth-build.py): a rock arch painted as a roaring mouth. Every Rim jump
// shows it, bigger and closer each lap: far on the horizon (CANYON GAP), across the run-out to
// ride through (FREIGHT GAP), over the gap to fly through (BROADSIDE).

import * as THREE from 'three';
import { createBannerTexture } from '../textures.js';
import { BOSS_KICKER, bossPerchDeck } from '../../sim/boss.js';
import { loadLandmark } from '../bossScenery.js';

function shared(m) {
  m.userData = m.userData || {};
  m.userData.shared = true;
  return m;
}
const std = (color, extra = {}) => shared(new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra }));
const glow = (color, k = 1) => std(color, { emissive: color, emissiveIntensity: k });

/** The Rim materials. */
export const RIM = {
  rock: std(0xa8553a),
  rockDark: std(0x6a2e22),
  rockPale: std(0xc98a5e),
  /** the lower gap walls and floor: the dark the gap falls into */
  abyss: shared(new THREE.MeshBasicMaterial({ color: 0x120806 })),
  abyssWall: std(0x2a1410, { roughness: 1 }),
  throat: std(0x4a0f10, { emissive: 0xff4a1a, emissiveIntensity: 1.3 }),
  fang: std(0xefe3c8, { roughness: 0.6 }),
  timber: std(0x8a6038),
  timberDark: std(0x4a3220),
  dirt: std(0x9a6a44, { roughness: 1 }),
  sandbag: std(0xb59a6a, { roughness: 1 }),
  flagRed: std(0xe8412f, { side: THREE.DoubleSide }),
  flagTeal: std(0x2fbfb0, { side: THREE.DoubleSide }),
  steel: std(0x4a4f57, { metalness: 0.6, roughness: 0.45 }),
  rust: std(0x8a4a2a, { metalness: 0.3 }),
  archRed: std(0xd8452a, { metalness: 0.35, roughness: 0.55 }),
  pier: std(0xb39a82, { roughness: 1 }),
  sleeper: std(0x3a2a1e),
  rail: std(0x9aa0a8, { metalness: 0.8, roughness: 0.3 }),
  hazardY: std(0xffc81a),
  hazardK: std(0x1a1a1a),
  signWhite: std(0xf2f2ee),
  /** crossing lights: two materials that swap glow as the bells ring (the bake keeps materials) */
  lampA: std(0x401010, { emissive: 0xff2a1a, emissiveIntensity: 0 }),
  lampB: std(0x401010, { emissive: 0xff2a1a, emissiveIntensity: 0 }),
  rope: std(0xc8b080),
  lantern: glow(0xffb347, 1.2),
  /** perch decks: dark top, bright edges, a glowing near edge (the line to land on) */
  perchTop: std(0x2a1e1a, { roughness: 0.9 }),
  perchEdge: std(0xffc81a, { emissive: 0xb88a00, emissiveIntensity: 0.6 }),
  perchGlow: std(0xffe08a, { emissive: 0xffc81a, emissiveIntensity: 1.6 }),
  dust: shared(new THREE.MeshStandardMaterial({ color: 0xc89a6a, transparent: true, opacity: 0.7, roughness: 1, depthWrite: false })),
  steam: shared(new THREE.MeshStandardMaterial({ color: 0xf4f0ea, transparent: true, opacity: 0.8, roughness: 1, depthWrite: false })),
  train: std(0xa8432a),
  trainRoof: std(0x3a3a3e),
  under: std(0x1c1c20),
};

// ---------- small geometry helpers ----------

/** Course heading at s, as a rotation about y (the course runs down -z). */
export function yawAt(t, s) {
  return -Math.atan2(t.centerXSlope(s), 1);
}

/** A low-poly rock: a jittered icosahedron, shared. */
const ROCK = shared(new THREE.IcosahedronGeometry(0.5, 0));
const ROCK2 = shared(new THREE.DodecahedronGeometry(0.5, 0));
const BOX = shared(new THREE.BoxGeometry(1, 1, 1));
const CONE = shared(new THREE.ConeGeometry(0.5, 1, 5, 1));

/** Put a rock (or any geometry) at a world point with scale and yaw. */
export function rock(g, p, sx, sy, sz, mat = RIM.rock, yaw = 0, geo = null) {
  const m = new THREE.Mesh(geo || (((sx * 7 + sz * 3) | 0) % 2 ? ROCK : ROCK2), mat);
  m.position.copy(p);
  m.scale.set(sx, sy, sz);
  m.rotation.y = yaw;
  g.add(m);
  return m;
}

/**
 * A hexahedron from 8 world corners: bottom four then top four, each in the order
 * (near left, near right, far right, far left). Used for sloped decks and wedges.
 */
export function hexa(g, c, mat) {
  const idx = [
    0, 2, 1, 0, 3, 2, // bottom
    4, 5, 6, 4, 6, 7, // top
    0, 1, 5, 0, 5, 4, // near
    1, 2, 6, 1, 6, 5, // right
    2, 3, 7, 2, 7, 6, // far
    3, 0, 4, 3, 4, 7, // left
  ];
  const pos = [];
  for (const i of idx) pos.push(c[i].x, c[i].y, c[i].z);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  g.add(m);
  return m;
}

/**
 * A slab in the lip frame between lip-relative x0 and x1 and across u0..u1, whose top follows
 * topY(x) (world y) and which is `thick` metres deep. `inset` pulls the top in on all sides.
 */
export function slab(g, t, b, x0, x1, u0, u1, topY, thick, mat) {
  const P = (x, u, y) => new THREE.Vector3(t.centerX(b.lipS + x) + u, y, -(b.lipS + x));
  const c = [];
  for (const dy of [-thick, 0]) {
    c.push(P(x0, u0, topY(x0) + dy), P(x0, u1, topY(x0) + dy), P(x1, u1, topY(x1) + dy), P(x1, u0, topY(x1) + dy));
  }
  return hexa(g, c, mat);
}

/**
 * The perch deck's outline for boss b, as functions in the lip frame: { x0, x1, top(x) } (world
 * y), from the sim's own record (bossPerchDeck), or null.
 */
export function perchDeck(b, t) {
  const d = bossPerchDeck(b, t);
  if (!d) return null;
  return { ...d, top: (x) => d.y0 + ((d.y1 - d.y0) * Math.max(0, Math.min(1, (x - d.x0) / (d.x1 - d.x0)))) };
}

/**
 * The readable top of a perch: a dark top, bright gold side edges and a glowing near edge. The
 * deck spans the landing's width (the catch only looks at x), `W` metres across.
 */
export function perchSkin(g, b, t, d, W = 26, topMat = RIM.perchTop) {
  slab(g, t, b, d.x0, d.x1, -W / 2, W / 2, (x) => d.top(x) - 0.02, 0.6, topMat);
  for (const s of [-1, 1]) slab(g, t, b, d.x0, d.x1, s * W / 2 - 0.6 * s, s * W / 2 + 0.4 * s, (x) => d.top(x) + 0.35, 1.2, RIM.perchEdge);
  slab(g, t, b, d.x0 - 0.2, d.x0 + 1.4, -W / 2, W / 2, (x) => d.top(x) + 0.25, 1.0, RIM.perchGlow);
  slab(g, t, b, d.x1 - 1.0, d.x1, -W / 2, W / 2, (x) => d.top(x) + 0.2, 0.8, RIM.perchEdge);
}

// ---------- THE MOUTH ----------

/** Model numbers (mouth-build.py): the clear opening is 56 wide and 50 tall, the box 112 x 96. */
export const MOUTH = { openW: 56, openH: 50, boxW: 112, boxH: 96, floor: 10 };

/**
 * THE MOUTH as a group whose origin is the centre of the opening's floor, facing the rider (+z),
 * scaled so the clear opening is `openW` metres wide. A placeholder rock arch stands in until the
 * GLB loads (and stays if it fails). `selfLit` makes it carry its own light (the horizon version).
 * Returns { group, k, openW, openH } in metres.
 */
export function makeMouth(openW, { selfLit = false, legs = 0, bake = null } = {}) {
  const k = openW / MOUTH.openW;
  const group = new THREE.Group();
  group.name = 'mouth';
  group.userData.dynamic = true; // the GLB swaps in later: keep it out of the jump's bake
  const ph = new THREE.Group();
  ph.scale.setScalar(k);
  const mat = selfLit ? selfLitMat(RIM.rock) : RIM.rock;
  const dark = selfLit ? selfLitMat(RIM.rockDark) : RIM.rockDark;
  const put = (geo, m, x, y, z, sx, sy, sz, rz = 0) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    o.rotation.z = rz;
    ph.add(o);
    return o;
  };
  // cheeks and brow (in model metres)
  for (const s of [-1, 1]) {
    put(BOX, mat, s * 41, 24, 0, 26, 68, 26);
    put(ROCK, dark, s * 44, 50, -2, 30, 34, 30);
    put(BOX, RIM.throat, s * 28.3, 17, 0, 0.6, 34, 22);
  }
  put(BOX, mat, 0, 70, 0, 108, 32, 26);
  put(ROCK2, dark, 0, 80, -2, 80, 26, 30);
  put(BOX, RIM.throat, 0, 50.4, 0, 56, 0.6, 22);
  // fangs along the top and the floor's edges
  for (let i = 0; i < 9; i++) {
    const x = -24 + i * 6;
    const L = 5 + Math.abs(x) * 0.25;
    put(CONE, RIM.fang, x, 50 - L / 2, 12, 3.4, L, 3.4, Math.PI);
  }
  for (const x of [-26, -21, 21, 26]) put(CONE, RIM.fang, x, 3, 12, 3.4, 7, 3.4);
  group.add(ph);
  // the legs carry on down into a gap, plain and dark (kept when the GLB swaps in)
  if (legs > 0) {
    for (const s of [-1, 1]) {
      const o = new THREE.Mesh(BOX, dark);
      o.position.set(s * 40 * k, -10 * k - legs / 2, 0);
      o.scale.set(30 * k, legs, 24 * k);
      group.add(o);
    }
  }
  // one draw call per material for the stand-in (it is cleared when the GLB arrives)
  if (bake) bake(ph);
  if (!(typeof location !== 'undefined' && new URLSearchParams(location.search).get('mouth') === 'proc')) {
    loadLandmark('mouth').then((src) => {
      if (!src || !group.parent) return;
      const m = src.clone();
      m.scale.setScalar(k);
      m.traverse((o) => {
        if (!o.isMesh) return;
        if (selfLit) o.material = selfLitMat(o.material);
      });
      ph.clear();
      group.add(m);
    });
  }
  return { group, k, openW, openH: MOUTH.openH * k, boxW: MOUTH.boxW * k, boxH: MOUTH.boxH * k };
}

const litCache = new Map();
/** A copy of a material that carries its own light (emissive = colour x 0.75), like the Fuji backdrop. */
function selfLitMat(m) {
  if (!litCache.has(m.uuid)) {
    const c = m.clone();
    if (!c.emissive || c.emissive.getHex() === 0 || c.emissiveIntensity === 0) {
      c.emissive = (c.color || new THREE.Color(1, 1, 1)).clone().multiplyScalar(0.75);
      c.emissiveIntensity = 1;
    }
    c.fog = false;
    c.userData.shared = true;
    litCache.set(m.uuid, c);
  }
  return litCache.get(m.uuid);
}

/** Stand a mouth group on the course: opening floor centre at lip-relative x, world y, facing the rider. */
export function placeMouth(g, t, b, M, x, y) {
  const s = b.lipS + x;
  M.group.position.set(t.centerX(s), y, -s);
  M.group.rotation.y = yawAt(t, s);
  g.add(M.group);
  return M;
}

/**
 * Lap 1's promise: THE MOUTH on the far skyline past CANYON GAP, about 900 m past the lip, scaled
 * up to stand over the far mesas (200 m tall), throat glowing, self-lit. The horizon ranges sink
 * over the run-in (valley) so it shows whole.
 */
export function mouthHorizon(g, b, dist = 900, height = 200) {
  const t = this.terrain;
  g.userData.valley = [b.windupS - 450, b.windupS + 60, b.lipS + 300, b.lipS + 700];
  const openW = (height / MOUTH.boxH) * MOUTH.openW;
  const M = makeMouth(openW, { selfLit: true, bake: (o) => this._bake(o) });
  // The course runs downhill toward it: stand its floor near the lip's own level so the whole
  // arch clears the mesas between
  const y = t.groundY(b.lipS, 0) - 20;
  placeMouth(this._horizonGroup(g, height + 80), t, b, M, dist, y + (MOUTH.floor * M.k));
  M.group.traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
  return M;
}

// ---------- themed kickers, run-ins, landings ----------

/**
 * The default kicker (BossScenery._scaffold) re-skinned: its walls, coping, braces, corner
 * towers and flags take the given materials. The riding surface, width and lip stay as the sim
 * has them.
 */
export function reskinKicker(g, b, skin) {
  const m = this.mats;
  const keys = ['skirt', 'coping', 'scaffold', 'gate', 'flag', 'helmet', 'steel'];
  const save = Object.fromEntries(keys.map((k) => [k, m[k]]));
  Object.assign(m, skin);
  try {
    this._scaffold(g, b);
  } finally {
    Object.assign(m, save);
  }
}

/** The landing re-skinned (BossScenery._deck with the given deck, fascia and rope materials). */
export function reskinDeck(g, b, skin) {
  const m = this.mats;
  const keys = ['deck', 'deckSide', 'coping'];
  const save = Object.fromEntries(keys.map((k) => [k, m[k]]));
  Object.assign(m, skin);
  try {
    this._deck(g, b);
  } finally {
    Object.assign(m, save);
  }
}

/** Lip-relative x of the ramp foot and a kicker profile height at x (0 at the foot, lipH at the lip). */
export function kickerLift(b) {
  const len = b.lipS - b.rampS;
  return (x) => {
    const k = Math.max(0, Math.min(1, (x + len) / len));
    return k * k * b.lipH;
  };
}

/**
 * The jump's name on a board standing beside the top of the run-in (not over it: nothing
 * overhead on the run-in), angled toward the rider.
 */
export function nameBoard(g, b, accent, postMat, side = -1) {
  const t = this.terrain;
  const s = b.windupS + 26;
  const u = side * 19;
  const p = t.toWorld(s, u, 0);
  const W = 22;
  const H = (W * 160) / 512;
  const yaw = yawAt(t, s) + side * -0.45;
  const grp = new THREE.Group();
  grp.position.set(p.x, p.y, p.z);
  grp.rotation.y = yaw;
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(BOX, postMat);
    post.position.set(sx * (W / 2 - 1), 6, -0.4);
    post.scale.set(0.8, 12, 0.8);
    grp.add(post);
  }
  const tex = createBannerTexture(b.name, `BOSS JUMP ${b.n}`, accent);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex }));
  plate.position.set(0, 12 - H / 2 + 4, 0);
  grp.add(plate);
  const back = new THREE.Mesh(BOX, postMat);
  back.position.set(0, 12 - H / 2 + 4, -0.3);
  back.scale.set(W + 0.6, H + 0.6, 0.4);
  grp.add(back);
  g.add(grp);
}

/** Positions down both sides of the run-in, from the top to the ramp foot: [{ s, u, side, k }]. */
export function runInSlots(b, step = 14, u0 = 15.5) {
  const hw = BOSS_KICKER.width / 2;
  const s0 = b.windupS + 10;
  const s1 = b.rampS - 2;
  const n = Math.max(4, Math.round((s1 - s0) / step));
  const out = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const f = Math.max(0, (k - 0.4) / 0.6);
    const u = u0 + (hw + 1.5 - u0) * (f * f * (3 - 2 * f));
    for (const side of [-1, 1]) out.push({ s: s0 + (s1 - s0) * k, u: side * u, side, k, i });
  }
  return out;
}

/**
 * The gap goes dark: its floor and lower walls are painted in the abyss colour (a grid laid on
 * the cut a little above the terrain), so from the lip it reads as bottomless.
 */
export function abyss(g, b, below = 26, halfU = 90) {
  const t = this.terrain;
  const gap = b.gap;
  if (!gap) return;
  const lipY = t.groundY(b.lipS, 0) + b.lipH;
  const NX = Math.max(8, Math.round((gap.x1 - gap.x0) / 3));
  const NU = 12;
  const pos = [];
  const idx = [];
  const ok = [];
  for (let i = 0; i <= NX; i++) {
    const x = gap.x0 + 1 + ((gap.x1 - gap.x0 - 2) * i) / NX;
    for (let j = 0; j <= NU; j++) {
      const u = -halfU + (2 * halfU * j) / NU;
      const p = t.toWorld(b.lipS + x, u, 0.4);
      pos.push(p.x, p.y, p.z);
      ok.push(p.y < lipY - below);
    }
  }
  for (let i = 0; i < NX; i++) {
    for (let j = 0; j < NU; j++) {
      const a = i * (NU + 1) + j;
      const c = a + NU + 1;
      if (!(ok[a] || ok[a + 1] || ok[c] || ok[c + 1])) continue;
      idx.push(a, c, a + 1, a + 1, c, c + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, RIM.abyss);
  g.add(m);
  return m;
}

/** Rock pillars (a stack of jittered rocks) from the ground up to world y `top`, `w` wide. */
export function rockTower(g, p, top, w, seed = 1, detail = 40) {
  const t0 = p.y;
  const H = top - t0;
  // the plain dark column below the detailed top
  const plainTop = top - Math.min(detail, H);
  if (plainTop > t0 + 1) {
    const col = new THREE.Mesh(BOX, RIM.rockDark);
    col.position.set(p.x, (t0 + plainTop) / 2, p.z);
    col.scale.set(w * 0.8, plainTop - t0 + 2, w * 0.7);
    col.rotation.y = seed;
    g.add(col);
  }
  // the detailed top: stacked boulders, banded red and pale
  let y = plainTop;
  let i = 0;
  while (y < top - 1) {
    const h = Math.min(top - y, w * (0.5 + 0.25 * Math.sin(seed * 7 + i)));
    const ww = w * (0.85 + 0.2 * Math.sin(seed * 3 + i * 1.7));
    rock(g, new THREE.Vector3(p.x + Math.sin(i * 2.1 + seed) * 1.2, y + h / 2, p.z + Math.cos(i * 1.3 + seed)), ww, h * 1.25, ww * 0.85, i % 3 === 1 ? RIM.rockPale : i % 3 === 2 ? RIM.rockDark : RIM.rock, seed + i);
    y += h * 0.8;
    i++;
  }
}

/** A puff of dust or steam that grows and fades: a dynamic sphere driven by anim. */
export function puff(g, p, mat) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), mat);
  m.position.set(p.x, p.y, p.z);
  m.scale.setScalar(0.01);
  m.userData.dynamic = true;
  m.userData.home = m.position.clone();
  g.add(m);
  return m;
}

export { BOX, CONE, ROCK };

/**
 * A fleet of one model drawn as instances: one InstancedMesh per material, so a whole train or
 * yard of cars is a few draw calls. `parts` is the procedural stand-in, a list of
 * { geo, mat, m: Matrix4 } in model space, used until the GLB `name` loads (and kept if it fails).
 * set(i, matrix) places instance i; the matrices are re-applied when the GLB swaps in.
 */
export class Fleet {
  constructor(name, count, parts, { dynamic = false, castShadow = false } = {}) {
    this.group = new THREE.Group();
    this.group.name = `fleet-${name}`;
    this.group.userData.dynamic = true; // instanced and swapped later: never baked
    this.count = count;
    this.mats = Array.from({ length: count }, () => new THREE.Matrix4());
    this.dynamic = dynamic;
    this.castShadow = castShadow;
    this._use(parts);
    loadLandmark(name).then((src) => {
      if (!src || !this.group.parent) return;
      src.updateMatrixWorld(true);
      const out = [];
      src.traverse((o) => {
        if (o.isMesh) out.push({ geo: o.geometry, mat: o.material, m: o.matrixWorld.clone() });
      });
      if (out.length) this._use(out);
    });
  }

  _use(parts) {
    for (const c of [...this.group.children]) this.group.remove(c);
    this.meshes = [];
    // merge parts that share a material into one geometry, then instance it
    const byMat = new Map();
    for (const p of parts) {
      if (!byMat.has(p.mat)) byMat.set(p.mat, []);
      const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
      for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
      g.applyMatrix4(p.m);
      byMat.get(p.mat).push(g);
    }
    for (const [mat, geos] of byMat) {
      const pos = [];
      for (const g of geos) pos.push(...g.attributes.position.array);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.computeVertexNormals();
      const im = new THREE.InstancedMesh(geo, mat, this.count);
      im.castShadow = this.castShadow;
      if (this.dynamic) im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.frustumCulled = false;
      for (let i = 0; i < this.count; i++) im.setMatrixAt(i, this.mats[i]);
      this.group.add(im);
      this.meshes.push(im);
    }
  }

  set(i, m) {
    this.mats[i].copy(m);
    for (const im of this.meshes) im.setMatrixAt(i, m);
  }

  commit() {
    for (const im of this.meshes) im.instanceMatrix.needsUpdate = true;
  }
}

/** Box parts for a stand-in car (model frame: along x, rail top y = 0, roof top y = 4.6). */
export function carParts(len, body, roof) {
  const M = (x, y, z, sx, sy, sz) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz));
  return [
    { geo: BOX, mat: RIM.under, m: M(0, 0.8, 0, len - 0.6, 1.6, 2.8) },
    { geo: BOX, mat: body, m: M(0, 3.0, 0, len, 3.0, 3.2) },
    { geo: BOX, mat: roof, m: M(0, 4.55, 0, len + 0.2, 0.1, 3.3) },
  ];
}
