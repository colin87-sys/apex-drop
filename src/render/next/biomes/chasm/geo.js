// APEX DROP next — ice chasm kit geometry (WS7). Built once per kit, in code, no assets.
//
// Shape language (kit_sky_chasm sheet, target_wingsuit_ice): chunky faceted ice with crisp flat
// facets (every face its own normal, so the cel ramp and the post ink crease lines read each
// facet), a painted value gradient on every face (deep electric blue / violet at the foot ->
// ice blue -> pale cyan at the shoulder), narrow pale bevel strips on the vertical edges (the
// "glowing edges", a little self-lit) and snow caps with icicles. Graffiti comes from the shared
// course atlas (course/atlas.js) through uvs; plain faces point at its SOLID cell.
//
// Every geometry carries an extra attribute aKit (vec2): x = decal selector (0 = always drawn,
// k > 0 = only on instances whose selector is k: see material.js), y = self-glow amount.
// Geometries are non-indexed and flat shaded.

import * as THREE from 'three';
import { CELL, SOLID_UV, cellUv } from '../../course/atlas.js';

/** Linear colours (sRGB hex converted once). */
const hex = (h) => new THREE.Color(h);
export const ICE = {
  pale: hex(0xdaf9ff),
  light: hex(0x9eeaff),
  ice: hex(0x4fc6ff),
  mid: hex(0x2f8df6),
  deep: hex(0x2554e6),
  violet: hex(0x4a30c8),
  abyss: hex(0x2a1a86),
  snow: hex(0xf6f8ff),
  snowShade: hex(0xc6c8f4),
  snowDeep: hex(0x9a9ce8),
  ink: hex(0x07080c),
  lime: hex(0xc6ff2e),
  pink: hex(0xff2e88),
  white: hex(0xffffff),
  cream: hex(0xf3ead8),
  // wall slabs: royal blue at the top, blue-violet, violet, magenta-violet bounce low down
  wallHi: hex(0x6aa6ff),
  wallTop: hex(0x4280ff),
  wall1: hex(0x3558ec),
  wall2: hex(0x5236d8),
  wall3: hex(0x7430cc),
  wall4: hex(0x9c36c8),
  wallBase: hex(0xc04cc0),
  groove: hex(0x1e1070),
  navy: hex(0x1b226e),
  // ice crystal facets (each facet one hard tone)
  facetA: hex(0xbdf4ff),
  facetB: hex(0x6fd6ff),
  facetC: hex(0x34a2ff),
  facetD: hex(0x2c5ff0),
  // clouds in the abyss
  cloudTop: hex(0xffd8e4),
  cloudPink: hex(0xff5cc0),
  cloudMag: hex(0xc832d8),
  cloudLow: hex(0x6a2ed0),
};

/** Painted wall ramp by local height (0 = cliff lip, down to -120). */
const WALL_STOPS = [
  [2, 'wallHi'],
  [-6, 'wallTop'],
  [-16, 'wall1'],
  [-27, 'wall2'],
  [-40, 'wall3'],
  [-58, 'wall4'],
  [-90, 'wallBase'],
];
export function wallCol(y) {
  if (y >= WALL_STOPS[0][0]) return ICE[WALL_STOPS[0][1]].clone();
  for (let i = 1; i < WALL_STOPS.length; i++) {
    const [y1, k1] = WALL_STOPS[i];
    const [y0, k0] = WALL_STOPS[i - 1];
    if (y >= y1) return ICE[k0].clone().lerp(ICE[k1], (y0 - y) / (y0 - y1));
  }
  return ICE.wallBase.clone();
}

/** Decal selectors (instance param x). 0 = plain panel. */
export const SEL = { PLAIN: 0, CROWN: 1, XMARK: 2, CHEV_L: 3, CHEV_R: 4, WILD: 5 };

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _n = new THREE.Vector3();
const _uv = [0, 0];

/** Small deterministic RNG. */
export function rng(seed) {
  let a = (Math.imul((seed | 0) + 0x9e37, 0x85ebca6b) ^ 0x5bd1e995) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Flat-shaded triangle soup with colour, atlas uv and the aKit attribute. */
export class Facets {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.uv = [];
    this.k = [];
    this.M = null; // optional Matrix4 applied to every point
  }

  get tris() {
    return this.p.length / 9;
  }

  /**
   * One triangle. a, b, c: [x, y, z]. cols: one THREE.Color or three. inside: [x, y, z] point
   * behind the face (orients the winding outward) or null (keep as given). o: { sel, glow, uv }.
   */
  tri(a, b, c, cols, inside, o = null) {
    const M = this.M;
    _a.fromArray(a);
    _b.fromArray(b);
    _c.fromArray(c);
    if (M) {
      _a.applyMatrix4(M);
      _b.applyMatrix4(M);
      _c.applyMatrix4(M);
    }
    _n.subVectors(_b, _a).cross(_c.clone().sub(_a));
    if (_n.lengthSq() < 1e-12) return;
    let flip = false;
    if (inside) {
      const q = new THREE.Vector3().fromArray(inside);
      if (M) q.applyMatrix4(M);
      if (_n.dot(_a.clone().sub(q)) < 0) flip = true;
    }
    _n.normalize();
    if (flip) _n.negate();
    const pts = flip ? [_a, _c, _b] : [_a, _b, _c];
    const cs = Array.isArray(cols) ? (flip ? [cols[0], cols[2], cols[1]] : cols) : [cols, cols, cols];
    const uvs = o && o.uv ? (flip ? [o.uv[0], o.uv[2], o.uv[1]] : o.uv) : null;
    const gl = o && o.glow ? (Array.isArray(o.glow) ? (flip ? [o.glow[0], o.glow[2], o.glow[1]] : o.glow) : [o.glow, o.glow, o.glow]) : [0, 0, 0];
    const sel = (o && o.sel) || 0;
    for (let i = 0; i < 3; i++) {
      this.p.push(pts[i].x, pts[i].y, pts[i].z);
      this.n.push(_n.x, _n.y, _n.z);
      this.c.push(cs[i].r, cs[i].g, cs[i].b);
      if (uvs) this.uv.push(uvs[i][0], uvs[i][1]);
      else this.uv.push(SOLID_UV[0], SOLID_UV[1]);
      this.k.push(sel, gl[i]);
    }
  }

  /** Quad a b c d (in order around the edge). cols: one colour or four. */
  quad(a, b, c, d, cols, inside, o = null) {
    const C = Array.isArray(cols) ? cols : [cols, cols, cols, cols];
    const G = o && Array.isArray(o.glow) ? o.glow : null;
    const U = o && o.uv ? o.uv : null;
    const o1 = o ? { ...o, glow: G ? [G[0], G[1], G[2]] : o.glow, uv: U ? [U[0], U[1], U[2]] : null } : null;
    const o2 = o ? { ...o, glow: G ? [G[0], G[2], G[3]] : o.glow, uv: U ? [U[0], U[2], U[3]] : null } : null;
    this.tri(a, b, c, [C[0], C[1], C[2]], inside, o1);
    this.tri(a, c, d, [C[0], C[2], C[3]], inside, o2);
  }

  /** Convex polygon (fan from pts[0]). cols: one colour or one per point. */
  poly(pts, cols, inside, o = null) {
    const C = Array.isArray(cols) ? cols : pts.map(() => cols);
    const G = o && Array.isArray(o.glow) ? o.glow : null;
    for (let i = 1; i < pts.length - 1; i++) {
      const oo = o ? { ...o, glow: G ? [G[0], G[i], G[i + 1]] : o.glow } : null;
      this.tri(pts[0], pts[i], pts[i + 1], [C[0], C[i], C[i + 1]], inside, oo);
    }
  }

  /** Smooth-shaded triangle: explicit unit normals (local frame, no matrix). */
  triSmooth(a, b, c, na, nb, nc, cols, glow = [0, 0, 0]) {
    const P = [a, b, c];
    const N = [na, nb, nc];
    for (let i = 0; i < 3; i++) {
      this.p.push(P[i][0], P[i][1], P[i][2]);
      this.n.push(N[i][0], N[i][1], N[i][2]);
      this.c.push(cols[i].r, cols[i].g, cols[i].b);
      this.uv.push(SOLID_UV[0], SOLID_UV[1]);
      this.k.push(0, glow[i]);
    }
  }

  /**
   * Flat decal: centre (cx, cy, cz), u axis (unit) U, v axis (unit) V, size w x h, atlas cell,
   * tint, facing U x V. flipU mirrors the cell horizontally.
   */
  decal(cx, cy, cz, U, V, w, h, cell, col, sel, glow = 0, flipU = false) {
    const P = (a, b) => [cx + U[0] * (a - 0.5) * w + V[0] * (b - 0.5) * h, cy + U[1] * (a - 0.5) * w + V[1] * (b - 0.5) * h, cz + U[2] * (a - 0.5) * w + V[2] * (b - 0.5) * h];
    const nrm = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]];
    const inside = [cx - nrm[0], cy - nrm[1], cz - nrm[2]];
    const uvOf = (a, b) => {
      cellUv(cell, flipU ? 1 - a : a, b, _uv);
      return [_uv[0], _uv[1]];
    };
    this.quad(P(0, 0), P(1, 0), P(1, 1), P(0, 1), col, inside, { sel, glow, uv: [uvOf(0, 0), uvOf(1, 0), uvOf(1, 1), uvOf(0, 1)] });
  }

  toGeometry(name) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aKit', new THREE.Float32BufferAttribute(this.k, 2));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    g.name = name;
    g.userData.tris = this.tris;
    return g;
  }
}

const lerpC = (a, b, t) => a.clone().lerp(b, t);

// ---------------------------------------------------------------------------------------------
// Crystal: chunky gem-cut prism. n big flat side facets (each its own hard tone: pale / light /
// ice / deep, so neighbouring facets never share a band), narrow bevel strips on the vertical
// edges (two of them white hot-spot highlights), a faceted shoulder (antiprism band: the face
// tops tilt in, diamond corner facets between them) and an off-centre apex.
// ---------------------------------------------------------------------------------------------

const TONES = ['facetA', 'facetB', 'facetC', 'facetD'];
const TONE_SEQ = [1, 3, 0, 2, 1, 3, 2];

/**
 * opts: { x, z, y0, r0, r1, h, tip, sides, bevel, lean (rad, around z), leanX (around x),
 *         rot (around y), R (rng), pal: 'ice' | 'deep', glow (edge glow) }
 */
export function crystal(F, o) {
  const n = o.sides || 6;
  const R = o.R;
  const bev = o.bevel ?? 0.07;
  const M = new THREE.Matrix4()
    .makeTranslation(o.x || 0, o.y0 || 0, o.z || 0)
    .multiply(new THREE.Matrix4().makeRotationZ(o.lean || 0))
    .multiply(new THREE.Matrix4().makeRotationX(o.leanX || 0))
    .multiply(new THREE.Matrix4().makeRotationY(o.rot || 0));
  const outer = F.M;
  F.M = outer ? outer.clone().multiply(M) : M;
  const h = o.h;
  const yb = -0.8; // buried foot
  const ring = [];
  const ths = [];
  for (let k = 0; k < n; k++) {
    const th = (k / n) * Math.PI * 2 + (R() - 0.5) * 0.3;
    const rj = 0.86 + R() * 0.26;
    ths.push(th);
    for (const s of [-1, 1]) {
      const a = th + s * bev;
      ring.push({ c: Math.cos(a), s: Math.sin(a), rj });
    }
  }
  const P = (i, y, r) => [ring[i].c * r * ring[i].rj, y, ring[i].s * r * ring[i].rj];
  const inside = [0, h * 0.4, 0];
  const glow = o.glow ?? 0.35;
  const footC = o.pal === 'deep' ? ICE.abyss : ICE.violet;
  const toneOff = Math.floor(R() * 4);
  const tone = (k) => ICE[TONES[(TONE_SEQ[k % TONE_SEQ.length] + toneOff) % 4]];
  // the two hot edges: either side of the palest facet
  let pale = 0;
  for (let k = 0; k < n; k++) if (tone(k) === ICE.facetA) pale = k;
  const hot = new Set([pale, (pale + 1) % n]);
  const m = ring.length;
  // body
  for (let k = 0; k < n; k++) {
    // bevel strip of corner k: ring[2k] -> ring[2k+1]
    const i0 = 2 * k;
    const i1 = 2 * k + 1;
    const isHot = hot.has(k);
    const bt = isHot ? ICE.white : ICE.light;
    const bb = isHot ? ICE.light : ICE.mid;
    F.quad(P(i0, yb, o.r0), P(i1, yb, o.r0), P(i1, h, o.r1), P(i0, h, o.r1), [bb, bb, bt, bt], inside, { glow: isHot ? [0.2, 0.2, 0.75, 0.75] : [0, 0, glow, glow] });
    // facet k: ring[2k+1] -> ring[2k+2]
    const j0 = i1;
    const j1 = (2 * k + 2) % m;
    const c = tone(k);
    const cf = lerpC(c, footC, 0.6);
    F.quad(P(j0, yb, o.r0), P(j1, yb, o.r0), P(j1, h, o.r1), P(j0, h, o.r1), [cf, cf, c, c], inside, { glow: c === ICE.facetA ? [0, 0, 0.15, 0.15] : 0 });
  }
  // shoulder: ring2 above the facet centres (antiprism band)
  const yS = h + o.tip * 0.4;
  const rS = o.r1 * 0.6;
  const mid = [];
  for (let k = 0; k < n; k++) {
    const a = (ths[k] + (k === n - 1 ? ths[0] + Math.PI * 2 : ths[k + 1])) / 2;
    const rr = rS * (0.85 + R() * 0.3);
    mid.push([Math.cos(a) * rr, yS + (R() - 0.5) * o.tip * 0.15, Math.sin(a) * rr]);
  }
  const apex = [(R() - 0.5) * o.r1 * 0.45, h + o.tip, (R() - 0.5) * o.r1 * 0.45];
  const white = Math.floor(R() * n);
  for (let k = 0; k < n; k++) {
    const kn = (k + 1) % n;
    const c = lerpC(tone(k), ICE.facetA, 0.35);
    // facet top, tilted in
    F.tri(P(2 * k + 1, h, o.r1), P((2 * k + 2) % m, h, o.r1), mid[k], c, inside, { glow: 0.05 });
    // diamond corner facet over corner k+1
    const cc = hot.has(kn) ? ICE.white : ICE.pale;
    F.quad(P((2 * k + 2) % m, h, o.r1), P((2 * k + 3) % m, h, o.r1), mid[kn], mid[k], cc, inside, { glow: hot.has(kn) ? 0.55 : glow * 0.6 });
    // apex facets
    const ca = k === white ? ICE.white : k % 2 ? ICE.facetA : lerpC(ICE.facetB, ICE.facetA, 0.3);
    F.tri(mid[k], mid[kn], apex, ca, inside, { glow: k === white ? 0.6 : 0.1 });
  }
  F.M = outer;
}

/** Low faceted snow mound (ring of n points at radius r, a raised inner ring, a top point). */
export function snowMound(F, x, z, y, r, hgt, R, n = 8) {
  const outer = [];
  const inner = [];
  for (let k = 0; k < n; k++) {
    const th = (k / n) * Math.PI * 2 + (R() - 0.5) * 0.3;
    const rr = r * (0.8 + R() * 0.4);
    outer.push([x + Math.cos(th) * rr, y - 0.4, z + Math.sin(th) * rr]);
    inner.push([x + Math.cos(th + 0.2) * rr * 0.6, y + hgt * (0.55 + R() * 0.3), z + Math.sin(th + 0.2) * rr * 0.6]);
  }
  const top = [x, y + hgt, z];
  const ins = [x, y - 2, z];
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n;
    F.quad(outer[k], outer[j], inner[j], inner[k], [ICE.snowShade, ICE.snowShade, ICE.snow, ICE.snow], ins);
    F.tri(inner[k], inner[j], top, ICE.snow, ins);
  }
}

// ---------------------------------------------------------------------------------------------
// Crystal cluster (kit sheet, middle row left): a tall chunky hero crystal, three or four smaller
// ones splayed around it, a snow mound at the foot. lod 0 = full, 1 = far (3 crystals, 5 sides).
// ---------------------------------------------------------------------------------------------

export function clusterGeometry(lod = 0, seed = 7) {
  const F = new Facets();
  const R = rng(seed);
  const far = lod > 0;
  const sides = far ? 5 : 6;
  crystal(F, { x: 0, z: 0, r0: 1.7, r1: 1.55, h: 6.0, tip: 2.7, sides, R, lean: 0.06, rot: 0.3 });
  const sat = far
    ? [
        [2.1, 0.3, 1.0, 3.4, 0.42],
        [-1.9, -0.9, 0.95, 2.8, -0.48],
      ]
    : [
        [2.1, 0.3, 1.0, 3.4, 0.42],
        [-1.9, -0.9, 0.95, 2.8, -0.48],
        [0.5, 2.1, 0.8, 2.2, 0.3],
        [-0.4, -2.3, 0.7, 1.7, -0.35],
      ];
  for (const [x, z, r, h, lean] of sat) {
    crystal(F, { x, z, r0: r, r1: r * 0.9, h, tip: r * 1.5, sides, R, lean, leanX: (R() - 0.5) * 0.5, rot: R() * 6 });
  }
  if (!far) snowMound(F, 0, 0, 0, 3.2, 0.9, R, 9);
  return F.toGeometry(`chasm:cluster:lod${lod}`);
}

/**
 * Leaning shard (kit sheet, top row): one long chunky blade crystal (5 sides, flattened) leaning
 * along +x, two stubby crystals and a snow mound at its foot.
 * Local: foot at the origin; the blade leans toward +x (instances rotate +x toward the track).
 */
export function shardGeometry(seed = 11) {
  const F = new Facets();
  const R = rng(seed);
  F.M = new THREE.Matrix4().makeScale(1, 1, 0.85);
  crystal(F, { x: 0, z: 0, r0: 2.9, r1: 2.5, h: 12, tip: 5.5, sides: 5, bevel: 0.06, R, lean: -0.0, rot: 0.2, glow: 0.45 });
  F.M = null;
  crystal(F, { x: -1.7, z: 1.3, r0: 1.0, r1: 0.85, h: 3.2, tip: 1.6, sides: 5, R, lean: 0.35, rot: 1 });
  crystal(F, { x: 1.5, z: -1.4, r0: 0.8, r1: 0.7, h: 2.2, tip: 1.2, sides: 5, R, lean: -0.4, rot: 2 });
  snowMound(F, 0, 0, 0, 3.4, 1.0, R, 8);
  return F.toGeometry('chasm:shard');
}

// ---------------------------------------------------------------------------------------------
// Floating ice rock (kit sheet, middle right): flat snow-capped top, faceted inverted body to an
// off-centre point, icicles under the rim.
// ---------------------------------------------------------------------------------------------

export function rockGeometry(seed = 5) {
  const F = new Facets();
  const R = rng(seed);
  const n = 7;
  const top = [];
  const mid = [];
  for (let k = 0; k < n; k++) {
    const th = (k / n) * Math.PI * 2 + (R() - 0.5) * 0.35;
    const r = 3 * (0.8 + R() * 0.35);
    top.push([Math.cos(th) * r, 0, Math.sin(th) * r]);
    mid.push([Math.cos(th + 0.25) * r * 0.82, -1.5 - R() * 0.5, Math.sin(th + 0.25) * r * 0.82]);
  }
  const apex = [0.6, -5.2, -0.4];
  const ins = [0, -1.5, 0];
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n;
    const lightSide = k % 2 === 0;
    F.quad(top[k], top[j], mid[j], mid[k], [ICE.light, ICE.light, lightSide ? ICE.ice : ICE.mid, lightSide ? ICE.ice : ICE.mid], ins, { glow: [0.25, 0.25, 0, 0] });
    F.tri(mid[k], mid[j], apex, [lightSide ? ICE.mid : ICE.deep, lightSide ? ICE.mid : ICE.deep, ICE.violet], ins);
  }
  // snow cap: a slab slightly wider than the top, domed
  const cap = top.map((p) => [p[0] * 1.08, 0.15, p[2] * 1.08]);
  const capT = top.map((p) => [p[0] * 0.85, 0.85 + R() * 0.25, p[2] * 0.85]);
  const cc = [0, 1.15, 0];
  const cin = [0, -1, 0];
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n;
    F.quad(cap[k], cap[j], capT[j], capT[k], [ICE.snowShade, ICE.snowShade, ICE.snow, ICE.snow], cin);
    F.tri(capT[k], capT[j], cc, ICE.snow, cin);
    F.quad(top[k], top[j], cap[j], cap[k], ICE.snowDeep, [0, 0.5, 0]);
  }
  // icicles under the rim
  for (let k = 0; k < n; k += 2) {
    const p = top[k];
    icicle(F, p[0] * 0.92, -0.1, p[2] * 0.92, 0.28, 1.2 + R() * 1.4, R);
  }
  return F.toGeometry('chasm:rock');
}

/** Three-sided icicle cone hanging from (x, y, z). */
export function icicle(F, x, y, z, r, len, R) {
  const th0 = R() * 6.28;
  const b = [0, 1, 2].map((k) => [x + Math.cos(th0 + (k * Math.PI * 2) / 3) * r, y, z + Math.sin(th0 + (k * Math.PI * 2) / 3) * r]);
  const tip = [x + (R() - 0.5) * 0.15, y - len, z + (R() - 0.5) * 0.15];
  const ins = [x, y - len * 0.3, z];
  for (let k = 0; k < 3; k++) F.tri(b[k], b[(k + 1) % 3], tip, [ICE.pale, ICE.pale, ICE.ice], ins, { glow: [0.3, 0.3, 0.1] });
}

/** Chunky four-sided icicle with a kink part way down (big, hand-drawn drip). */
export function bigIcicle(F, x, y, z, r, len, R) {
  const th0 = R() * 1.5;
  const ring = (yy, rr, ox, oz) => [0, 1, 2, 3].map((k) => [x + ox + Math.cos(th0 + (k * Math.PI) / 2) * rr, yy, z + oz + Math.sin(th0 + (k * Math.PI) / 2) * rr]);
  const a = ring(y + 0.3, r, 0, 0);
  const kx = (R() - 0.5) * r * 0.8;
  const kz = (R() - 0.5) * r * 0.5;
  const b = ring(y - len * 0.42, r * 0.55, kx, kz);
  const tip = [x + kx * 0.6 + (R() - 0.5) * 0.2, y - len, z + kz * 0.6];
  const ins = [x + kx * 0.5, y - len * 0.3, z + kz * 0.5];
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4;
    const lit = k % 2 === 0;
    F.quad(a[k], a[j], b[j], b[k], [ICE.pale, ICE.pale, lit ? ICE.light : ICE.ice, lit ? ICE.light : ICE.ice], ins, { glow: [0.35, 0.35, 0.2, 0.2] });
    F.tri(b[k], b[j], tip, [lit ? ICE.light : ICE.ice, lit ? ICE.light : ICE.ice, ICE.ice], ins, { glow: [0.2, 0.2, 0.1] });
  }
}

// ---------------------------------------------------------------------------------------------
// Ice wall panel (kit sheet, centre; target_wingsuit_ice walls): a cliff-face module of stacked
// masonry-like slabs and pillars. Local frame: x along the wall (width W), y up (cliff lip at 0,
// body down to -BOT), z out of the wall toward the track. Every block is a box with chamfered
// front edges (pale hot edges), its own depth (fronts 0.2 .. 1.7 m) and narrow grooves between
// blocks over a deep indigo backing, so the depth-based ink draws a seam round every block.
// Faces carry the painted wall ramp (royal blue at the lip -> violet -> magenta bounce low down).
// A thick pillowy snow cornice wraps the lip, a few big varied icicles hang from it, ink crack
// lines on some slabs, decal variants by selector on the hero slab.
// ---------------------------------------------------------------------------------------------

export const PANEL = { W: 17, BOT: 120, D: 9 };
const HERO = { x0: -6.3, x1: 4.4, y0: -24.5, y1: -10.7, zf: 1.7 };
const BLOCKS = [
  // x0, x1, y0, y1, zf, crack?
  [-8.5, -3.6, -9.5, -0.2, 0.5],
  [-3.15, 3.3, -10.2, 0.4, 1.15],
  [3.75, 8.5, -8.8, -0.3, 0.2],
  [HERO.x0, HERO.x1, HERO.y0, HERO.y1, HERO.zf],
  [-8.5, -6.75, -22, -10, 0.35],
  [4.85, 8.5, -19.5, -9.3, 0.7],
  [4.85, 8.5, -24.5, -20, 1.0],
  [-8.5, -6.75, -24.5, -22.5, 0.6],
  [-8.5, -1.6, -40, -25, 0.9],
  [-1.15, 8.5, -38.5, -25, 0.25],
  [-8.5, 2.3, -62, -40.5, 0.5],
  [2.75, 8.5, -60, -39, 0.85],
  [2.75, 8.5, -62, -60.5, 0.3],
];

/**
 * Box from the backing (zb) to its front zf with chamfered front edges (bevel b; 0 = sharp).
 * o: { b, zb, sel, glow, front: [top, bottom], side, top, bottom: bool (draw the underside) }
 */
function slab(F, x0, x1, y0, y1, zf, o = {}) {
  const b = o.b ?? 0.4;
  const zb = o.zb ?? -2.2;
  const sel = o.sel || 0;
  const ins = [(x0 + x1) / 2, (y0 + y1) / 2, (zb + zf) / 2];
  const cT = o.front ? o.front[0] : lerpC(wallCol(y1), ICE.wallHi, 0.18);
  const cB = o.front ? o.front[1] : wallCol(y0);
  const cS = o.side || lerpC(wallCol((y0 + y1) / 2), ICE.wall3, 0.5);
  const cTop = o.top || ICE.snowShade;
  const cBot = ICE.groove;
  const cH = o.cham || ICE.light;
  const cHb = lerpC(cB, ICE.light, 0.35);
  const g = o.glow ?? 0.25;
  const O = { sel };
  const F00 = [x0 + b, y0, zf];
  const F10 = [x1 - b, y0, zf];
  const F11 = [x1 - b, y1 - b, zf];
  const F01 = [x0 + b, y1 - b, zf];
  const L0 = [x0, y0, zf - b];
  const L1 = [x0, y1 - b, zf - b];
  const R0 = [x1, y0, zf - b];
  const R1 = [x1, y1 - b, zf - b];
  const T0 = [x0 + b, y1, zf - b];
  const T1 = [x1 - b, y1, zf - b];
  const KL = [x0, y1, zf - b];
  const KR = [x1, y1, zf - b];
  F.quad(F00, F10, F11, F01, [cB, cB, cT, cT], ins, O);
  if (b > 0) {
    F.quad(L0, F00, F01, L1, [cHb, cHb, cH, cH], ins, { sel, glow: [0, 0, g, g] });
    F.quad(F10, R0, R1, F11, [cHb, cHb, cH, cH], ins, { sel, glow: [0, 0, g, g] });
    F.quad(F01, F11, T1, T0, ICE.pale, ins, { sel, glow: g * 1.6 });
    F.tri(L1, F01, T0, ICE.pale, ins, { sel, glow: g * 1.6 });
    F.tri(L1, T0, KL, ICE.pale, ins, { sel, glow: g });
    F.tri(F11, R1, T1, ICE.pale, ins, { sel, glow: g * 1.6 });
    F.tri(R1, KR, T1, ICE.pale, ins, { sel, glow: g });
  }
  const sideCols = [lerpC(cS, ICE.groove, 0.3), lerpC(cS, ICE.groove, 0.15), cS, cS, lerpC(cS, ICE.groove, 0.3)];
  if (o.sides !== false) {
    F.poly([[x0, y0, zb], L0, L1, KL, [x0, y1, zb]], sideCols, ins, O);
    F.poly([[x1, y0, zb], R0, R1, KR, [x1, y1, zb]], sideCols, ins, O);
  }
  if (o.topFace !== false) F.poly([[x0, y1, zb], [x1, y1, zb], KR, T1, T0, KL], cTop, ins, O);
  if (o.bottom !== false) F.poly([[x0, y0, zb], [x1, y0, zb], R0, F10, F00, L0], cBot, ins, O);
}

/** Ink crack: tapered polyline on a front plane z, with a thin pale lip beside it. */
function crack(F, pts, z, w0, lip) {
  const n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const wa = w0 * (1 - (i / (n - 1)) * 0.75);
    const wb = w0 * (1 - ((i + 1) / (n - 1)) * 0.75);
    const dx = bx - ax;
    const dy = by - ay;
    const l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l;
    const ny = dx / l;
    const ins = [ax, ay, z - 1];
    F.quad([ax - nx * wa, ay - ny * wa, z], [bx - nx * wb, by - ny * wb, z], [bx + nx * wb, by + ny * wb, z], [ax + nx * wa, ay + ny * wa, z], ICE.ink, ins);
    if (lip) {
      const o = wa + 0.12;
      const ob = wb + 0.1;
      F.quad([ax + nx * o, ay + ny * o, z], [bx + nx * ob, by + ny * ob, z], [bx + nx * (ob + 0.08), by + ny * (ob + 0.08), z], [ax + nx * (o + 0.1), ay + ny * (o + 0.1), z], ICE.pale, ins, { glow: 0.35 });
    }
  }
}

/**
 * Pillowy snow cornice along x in [xa, xb] wrapping a lip at y = 0 / front z ~ 2.4: an extruded
 * rounded profile, wavy along its length, sagging in a few places, closed at both ends.
 */
const CAP_PROF = [
  [-0.8, -7.0],
  [1.3, -5.2],
  [2.3, -2.4],
  [2.25, 0.3],
  [1.55, 1.75],
  [0.35, 2.5],
  [-0.9, 2.25],
  [-1.75, 1.35],
];
const CAP_COL = ['snowShade', 'snow', 'snow', 'snow', 'snowShade', 'snowShade', 'snowDeep', 'snowDeep'];
export function snowCap(F, xa, xb, nc, R, o = {}) {
  const sc = o.scale ?? 1;
  const shrink = o.shrink ?? 1;
  const prof = (o.far ? [0, 2, 3, 4, 6, 7].map((i) => CAP_PROF[i]) : CAP_PROF).map(([y, z]) => [0.4 + (y - 0.4) * shrink, -1.6 + (z + 1.6) * shrink]);
  const cols = (o.far ? [0, 2, 3, 4, 6, 7].map((i) => CAP_COL[i]) : CAP_COL).map((k) => ICE[k]);
  const rows = [];
  for (let k = 0; k <= nc; k++) {
    const x = xa + ((xb - xa) * k) / nc;
    const end = k === 0 || k === nc;
    const up = o.far ? 0 : R() * 0.6;
    const dz = o.far ? 0 : (R() - 0.5) * 0.9;
    const sag = !o.far && !end && R() < 0.35 ? 0.5 + R() * 1.0 : 0;
    const pull = end ? 0.55 : 1;
    rows.push(
      prof.map(([y, z], i) => {
        let yy = y * sc + (i >= 1 && i <= 4 ? up : 0) - (i >= 5 ? sag : 0);
        let zz = z * sc + (i >= 3 ? dz : 0);
        // rounded ends: pull the profile toward its core
        yy = 0.4 + (yy - 0.4) * pull;
        zz = -1.6 + (zz + 1.6) * pull;
        return [x, yy, zz];
      })
    );
  }
  const m = prof.length;
  for (let k = 0; k < nc; k++) {
    const A = rows[k];
    const B = rows[k + 1];
    const ins = [(A[0][0] + B[0][0]) / 2, 0.4, -1.6];
    for (let i = 0; i < m - 1; i++) {
      F.quad(A[i], B[i], B[i + 1], A[i + 1], [cols[i], cols[i], cols[i + 1], cols[i + 1]], ins);
    }
  }
  // end caps (fan around the core)
  for (const [row, dx] of [
    [rows[0], -1],
    [rows[nc], 1],
  ]) {
    const c = [row[0][0], 0.4 * sc, -1.6 * sc];
    const ins = [row[0][0] - dx, 0.4, -1.6];
    for (let i = 0; i < m - 1; i++) F.tri(c, row[i], row[i + 1], [ICE.snowShade, cols[i], cols[i + 1]], ins);
    F.tri(c, row[m - 1], row[0], ICE.snowDeep, ins);
  }
  return rows;
}

export function panelGeometry(lod = 0, seed = 3) {
  const F = new Facets();
  const R = rng(seed);
  const far = lod > 0;
  const { W, BOT } = PANEL;
  const hw = W / 2;
  // deep indigo backing (seen in the grooves between blocks)
  F.quad([-hw, -BOT, -1.0], [hw, -BOT, -1.0], [hw, -1.0, -1.0], [-hw, -1.0, -1.0], [ICE.groove, ICE.groove, lerpC(ICE.groove, ICE.wall2, 0.4), lerpC(ICE.groove, ICE.wall2, 0.4)], [0, -20, -5]);
  // back face (seen behind stepped upper ledges)
  F.quad([-hw, -BOT, -PANEL.D], [hw, -BOT, -PANEL.D], [hw, -2.5, -PANEL.D], [-hw, -2.5, -PANEL.D], [ICE.wall4, ICE.wall4, ICE.wall1, ICE.wall1], [0, -20, 0]);
  for (const [x0, x1, y0, y1, zf] of BLOCKS) {
    slab(F, x0, x1, y0, y1, zf, { b: far ? 0 : 0.4, bottom: !far, topFace: !far || y1 > -1, sides: !far });
  }
  // the tall base under the masonry (down into the cloud sea)
  slab(F, -hw, hw, -BOT, -62.5, 0.3, { b: 0, bottom: false });
  // side walls of the module (seen where neighbours step)
  for (const s of [-1, 1]) {
    const x = s * hw;
    F.quad([x, -BOT, -1.0], [x, -BOT, -PANEL.D], [x, 0, -PANEL.D], [x, 0, -1.0], [ICE.wall4, ICE.wall4, ICE.wall1, ICE.wall1], [0, -20, -PANEL.D / 2]);
  }
  // snow cornice
  snowCap(F, -hw - 0.4, hw + 0.4, far ? 3 : 8, R, { far });
  if (!far) {
    // a few big, varied icicles (not a comb)
    for (const [x, len, r] of [
      [-6.6, 2.2, 0.5],
      [-3.4, 5.8, 0.75],
      [-1.6, 1.6, 0.4],
      [2.2, 4.0, 0.6],
      [6.1, 2.8, 0.55],
    ]) {
      bigIcicle(F, x + (R() - 0.5) * 0.6, -1.55, 1.55 + R() * 0.3, r, len * (0.85 + R() * 0.3), R);
    }
    // designed crack lines on a few slabs (ink, with a pale lip on the lit side)
    crack(F, [[0.8, -0.9], [1.5, -3.2], [0.6, -5.4], [1.3, -8.6]], 1.19, 0.2, true);
    crack(F, [[-6.6, -26], [-5.3, -29.5], [-6.1, -33], [-4.7, -37.5]], 0.94, 0.22, true);
    crack(F, [[-5.3, -29.5], [-3.7, -31.2], [-3.1, -33.6]], 0.94, 0.14, false);
    crack(F, [[-2.2, -42], [-3.3, -47], [-2.2, -52], [-3.6, -58.5]], 0.54, 0.24, true);
    crack(F, [[6.9, -26], [5.8, -29], [6.9, -33.5]], 0.29, 0.18, false);
  }
  // ---- graffiti on the hero slab (front z = HERO.zf): selector variants
  const zf = HERO.zf + (far ? 0.12 : 0.06);
  const cx = (HERO.x0 + HERO.x1) / 2;
  const U = [1, 0, 0];
  const V = [0, 1, 0];
  // 1: big lime spray crown with drips, pink splat behind, lime spatter, cream chevrons below
  F.decal(cx + 0.2, -16.2, zf + 0.01, U, V, 10.2, 8.2, CELL.CROWN, ICE.lime, SEL.CROWN, 0.95);
  if (!far) {
    F.decal(cx - 2.4, -19.2, zf - 0.03, U, V, 7.5, 7, CELL.SPLAT, ICE.pink, SEL.CROWN, 0.3);
    F.decal(cx + 4.2, -12.3, zf - 0.02, U, V, 3.4, 3.2, CELL.SPLAT, ICE.lime, SEL.CROWN, 0.3);
  }
  F.decal(3.7, -31.5, 0.25 + 0.06, U, V, 8, 4, CELL.CHEVRON2, ICE.cream, SEL.CROWN, 0.15);
  // 2: giant hot pink sprayed X with drips, lime splat
  sprayX(F, cx, -17.0, zf, 10.5, far);
  if (!far) {
    F.decal(cx + 4.0, -12.4, zf - 0.03, U, V, 4.6, 4.2, CELL.SPLAT, ICE.lime, SEL.XMARK, 0.3);
    F.decal(cx - 4.0, -22.0, zf - 0.03, U, V, 3.6, 3.2, CELL.SPLAT, ICE.pink, SEL.XMARK, 0.3);
  }
  // 3 / 4: painted chevron sign (raised navy plate, cream chevrons pointing downhill), pink crown
  for (const [sel, flip] of [
    [SEL.CHEV_L, false],
    [SEL.CHEV_R, true],
  ]) {
    slab(F, cx - 4.6, cx + 4.6, -22.4, -16.6, HERO.zf + 0.45, { b: far ? 0 : 0.18, zb: HERO.zf - 0.2, sel, front: [ICE.navy, ICE.navy], side: ICE.navy, top: ICE.navy, cham: ICE.light, glow: 0.15, bottom: false });
    F.decal(cx, -19.5, HERO.zf + 0.5, U, V, 8.2, 4.6, CELL.CHEVRON2, ICE.cream, sel, 0.2, flip);
    F.decal(cx + (flip ? -0.6 : 0.6), -13.4, zf, U, V, 6.6, 4.6, CELL.CROWN, ICE.pink, sel, 0.9);
    if (!far) F.decal(cx + (flip ? 3.4 : -3.4), -14.2, zf - 0.03, U, V, 3.6, 3.4, CELL.SPLAT, ICE.lime, sel, 0.3);
  }
  // 5: wildstyle scribble + star sticker (pre-coloured cells: white tint), pink splat
  F.decal(cx - 0.3, -17.0, zf, U, V, 10, 7.8, CELL.WILD, ICE.white, SEL.WILD, 0.2);
  if (!far) {
    F.decal(cx + 3.2, -12.6, zf - 0.03, U, V, 5, 4.6, CELL.SPLAT, ICE.pink, SEL.WILD, 0.3);
    F.decal(cx + 3.6, -22.2, zf + 0.02, U, V, 3, 3, CELL.STARSTICKER, ICE.white, SEL.WILD, 0.1);
  }
  return F.toGeometry(`chasm:panel:lod${lod}`);
}

/**
 * Shadow-only stand-in for a panel (SBandPool shadowProxy): the blocks as plain boxes, a slightly
 * shrunk coarse cornice, so the cornice and the protruding slabs cast hard shadows down the wall
 * for a fraction of the triangles.
 */
export function panelShadowGeometry() {
  const F = new Facets();
  const R = rng(3);
  for (const [x0, x1, y0, y1, zf] of BLOCKS) slab(F, x0 + 0.05, x1 - 0.05, y0 + 0.05, y1 - 0.05, zf - 0.05, { b: 0, zb: -1.5, topFace: y1 > -1 });
  slab(F, -PANEL.W / 2, PANEL.W / 2, -PANEL.BOT, -62.5, 0.25, { b: 0, zb: -1.5, bottom: false, topFace: false });
  snowCap(F, -PANEL.W / 2 - 0.2, PANEL.W / 2 + 0.2, 1, R, { far: true, shrink: 0.9 });
  return F.toGeometry('chasm:panel:shadow');
}

/** Sprayed X: two tapered strokes in hot pink over a wider ink outline, plus paint drips. */
function sprayX(F, cx, cy, z, size, far) {
  const sel = SEL.XMARK;
  const ins = [cx, cy, z - 1];
  const k = size / 7.2;
  const stroke = (ang, w0, w1, col, dz, glow) => {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const L = size * 0.5;
    const p = (t, w) => [cx + c * t - s * w * k, cy + s * t + c * w * k, z + dz];
    F.quad(p(-L, -w0), p(L, -w1), p(L, w1), p(-L, w0), col, ins, { sel, glow });
  };
  stroke(0.82, 0.95, 0.65, ICE.ink, 0, 0);
  stroke(-0.78, 0.9, 0.7, ICE.ink, 0, 0);
  stroke(0.82, 0.68, 0.42, ICE.pink, 0.05, 0.9);
  stroke(-0.78, 0.64, 0.46, ICE.pink, 0.06, 0.9);
  if (far) return;
  const drips = [
    [-2.2, -2.4, 2.6],
    [-1.4, -2.0, 1.4],
    [2.5, -2.5, 3.2],
    [1.6, -2.2, 1.6],
    [0.2, -0.5, 2.2],
  ];
  for (const [dx0, dy0, len0] of drips) {
    const x = cx + dx0 * k;
    const y = cy + dy0 * k;
    const len = len0 * k;
    const w = 0.13 * k;
    F.quad([x - w, y, z + 0.07], [x + w, y, z + 0.07], [x + w * 0.7, y - len, z + 0.07], [x - w * 0.7, y - len, z + 0.07], ICE.pink, ins, { sel, glow: 0.8 });
    F.quad([x - w * 1.3, y - len - 0.25 * k, z + 0.07], [x + w * 1.3, y - len - 0.25 * k, z + 0.07], [x + w * 0.8, y - len + 0.05, z + 0.07], [x - w * 0.8, y - len + 0.05, z + 0.07], ICE.pink, ins, { sel, glow: 0.8 });
  }
}

// ---------------------------------------------------------------------------------------------
// Ice arch (target_wingsuit_ice centrepiece): a heavy segmented gateway of bevelled ice-stone
// voussoirs (9, with ink seams between them) on stacked piers that stand on the chasm walls,
// a thick snow cap on every block, big icicles under it. Local: x across the gap (intrados half
// width 34, the piers at 33..47 sit at the wall fronts at scale 1 = HALF 36), y up (underside of
// the crown at 0, springing line at -20), z along the track (depth 10 m).
// ---------------------------------------------------------------------------------------------

const ARCH_A = 34;
const ARCH_B = 20;
const ARCH_T = 12;
export const ARCH = {
  HALF: 36,
  /** Underside (intrados) height at local x (scale 1). */
  under: (x) => -ARCH_B + ARCH_B * Math.sqrt(Math.max(0, 1 - (x / ARCH_A) ** 2)),
};

/**
 * Prism of a convex 2D cross-section pts (xy) from z = -D to +D with chamfered front / back
 * edges (bevel b). cols: { pt: per-point front colours, edge: per-edge side colours }.
 */
function prism(F, pts, D, b, cols, glow = 0.2) {
  const n = pts.length;
  const cx = pts.reduce((a, p) => a + p[0], 0) / n;
  const cy = pts.reduce((a, p) => a + p[1], 0) / n;
  const ins = [cx, cy, 0];
  const Q = pts.map(([x, y]) => {
    const d = Math.hypot(x - cx, y - cy) || 1;
    const t = Math.min(0.4, (b * 1.4) / d);
    return [x + (cx - x) * t, y + (cy - y) * t];
  });
  const zi = D - b;
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n;
    const [ax, ay] = pts[k];
    const [bx, by] = pts[j];
    F.quad([ax, ay, -zi], [bx, by, -zi], [bx, by, zi], [ax, ay, zi], cols.edge[k], ins);
    if (b > 0) {
      for (const s of [-1, 1]) {
        F.quad([ax, ay, s * zi], [bx, by, s * zi], [Q[j][0], Q[j][1], s * D], [Q[k][0], Q[k][1], s * D], s > 0 ? ICE.pale : ICE.light, ins, { glow: s > 0 ? glow : glow * 0.5 });
      }
    }
  }
  for (const s of [-1, 1]) {
    F.poly(
      Q.map(([x, y]) => [x, y, s * D]),
      cols.pt,
      ins
    );
  }
}

export function archGeometry(seed = 21) {
  const F = new Facets();
  const R = rng(seed);
  const N = 9;
  const gap = 0.007;
  const D = 5;
  const P = (th, ext) => [(ARCH_A + ext) * Math.cos(th), -ARCH_B + (ARCH_B + ext) * Math.sin(th)];
  const Ts = [];
  for (let i = 0; i <= N; i++) Ts.push(i === 0 || i === N ? ARCH_T : ARCH_T + (R() - 0.5) * 1.6);
  for (let i = 0; i < N; i++) {
    const t0 = (Math.PI * i) / N + gap;
    const t1 = (Math.PI * (i + 1)) / N - gap;
    const T0 = Ts[i];
    const T1 = Ts[i + 1];
    const T = (T0 + T1) / 2;
    const i0 = P(t0, 0);
    const i1 = P(t1, 0);
    const e1 = P(t1, T1);
    const e0 = P(t0, T0);
    // painted front: violet-blue at the underside -> mid electric blue -> light ice at the top,
    // alternate blocks a step lighter / darker (the key art's block-by-block tone change)
    const alt = i % 2 ? 0.0 : 0.18;
    const cIn = lerpC(ICE.wall2, ICE.wall1, 0.35 + alt);
    const cEx = lerpC(ICE.wallTop, ICE.ice, 0.3 + alt);
    const Dv = D + (R() - 0.5) * 0.4;
    prism(F, [i0, i1, e1, e0], Dv, 0.6, {
      pt: [cIn, cIn, cEx, cEx],
      edge: [ICE.wall2, ICE.groove, ICE.wallTop, ICE.groove],
    });
    // an ink crack across the front of most blocks (from the extrados down into the block)
    if (i % 3 !== 1) {
      const f = 0.3 + R() * 0.4;
      const a = P(t0 + (t1 - t0) * f, T - 3.2);
      const b = P(t0 + (t1 - t0) * (f + (R() - 0.5) * 0.3), T * 0.5);
      const c = P(t0 + (t1 - t0) * (f + (R() - 0.5) * 0.4), T * 0.22);
      crack(F, [a, b, c], Dv + 0.03, 0.24, true);
    }
    // big icicles under the block (hanging straight down from the intrados)
    if (i > 1 && i < N - 2) {
      for (let q = 0; q < 2; q++) {
        const th = t0 + (t1 - t0) * (0.3 + 0.4 * q + (R() - 0.5) * 0.15);
        const [x, y] = P(th, 0);
        bigIcicle(F, x, y + 0.1, (R() - 0.5) * D * 1.4, 0.6 + R() * 0.3, 2.5 + R() * 4, R);
      }
    }
  }
  // one continuous pillowy snow cap along the extrados (wavy thickness, drooping lips over the
  // front and back faces, icicle drips off the front lip) so the arch reads as one snowy span
  {
    const thA = 0.1 * Math.PI;
    const thB = 0.9 * Math.PI;
    const NS = 24;
    const prof = [
      [-1.6, -D - 0.9],
      [-0.2, -D - 1.1],
      [0.75, -D - 0.6],
      [1.0, -D + 1.2],
      [1.1, 0],
      [1.0, D - 1.2],
      [0.75, D + 0.6],
      [-0.2, D + 1.1],
      [-1.6, D + 0.9],
    ];
    const pc = ['snowDeep', 'snowShade', 'snow', 'snow', 'snow', 'snow', 'snow', 'snowShade', 'snowDeep'].map((k) => ICE[k]);
    const rows = [];
    for (let j = 0; j <= NS; j++) {
      const th = thA + ((thB - thA) * j) / NS;
      const f = (th / Math.PI) * N;
      const ii = Math.min(N - 1, Math.floor(f));
      const Tt = Ts[ii] + (Ts[ii + 1] - Ts[ii]) * (f - ii);
      const [ex, ey] = P(th, Tt);
      const nx = Math.cos(th);
      const ny = Math.sin(th);
      const sh = 2.2 + 0.7 * Math.sin(j * 1.7 + 0.5) + 0.4 * Math.sin(j * 0.6);
      const sag = 0.5 + 0.5 * Math.sin(j * 2.3);
      rows.push(
        prof.map(([off, z], k) => {
          const o = off > 0 ? off * sh : off * (1 + sag * 1.4);
          return [ex + nx * o, ey + ny * o, z];
        })
      );
    }
    const C = P(Math.PI / 2, ARCH_T * 0.4);
    for (let j = 0; j < NS; j++) {
      for (let k = 0; k < prof.length - 1; k++) {
        const ins = [(rows[j][k][0] + rows[j + 1][k][0]) / 2 - Math.cos(thA + ((thB - thA) * (j + 0.5)) / NS) * 3, (rows[j][k][1] + rows[j + 1][k][1]) / 2 - Math.sin(thA + ((thB - thA) * (j + 0.5)) / NS) * 3, 0];
        F.quad(rows[j][k], rows[j + 1][k], rows[j + 1][k + 1], rows[j][k + 1], [pc[k], pc[k], pc[k + 1], pc[k + 1]], ins);
      }
      // icicle drips off the front / back lips
      if (j % 2 === 0 && j > 1 && j < NS - 2) {
        for (const kk of j % 4 === 0 ? [0, prof.length - 1] : [prof.length - 1]) {
          const [x, y, z] = rows[j][kk];
          const len = 1.4 + R() * 3.2;
          bigIcicle(F, x, y + 0.2, z * 0.98, 0.35 + R() * 0.2, len, R);
        }
      }
    }
    for (const row of [rows[0], rows[NS]]) for (let k = 1; k < prof.length - 1; k++) F.tri(row[0], row[k], row[k + 1], ICE.snowShade, [C[0], C[1], 0]);
  }
  // piers: stacked blocks from the springing line down into the walls
  for (const s of [-1, 1]) {
    let y = -ARCH_B - 0.5;
    for (const [hgt, w0, w1] of [
      [15, -1.2, 1.4],
      [15, -0.4, 2.2],
      [24, -1.6, 2.6],
    ]) {
      const xa = s * (ARCH_A + w0 - 1 * (R() * 0.6));
      const xb = s * (ARCH_A + ARCH_T + w1);
      const x0 = Math.min(xa, xb);
      const x1 = Math.max(xa, xb);
      const y0 = y - hgt;
      const ct = wallCol(-12);
      prism(F, [[x0, y0], [x1, y0], [x1, y], [x0, y]], D + 0.5 + R() * 0.6, 0.55, {
        pt: [lerpC(ICE.wall3, ICE.wall4, 0.3), lerpC(ICE.wall3, ICE.wall4, 0.3), lerpC(ct, ICE.wallHi, 0.2), lerpC(ct, ICE.wallHi, 0.2)],
        edge: [ICE.groove, ICE.wall2, ICE.snowShade, ICE.wall2],
      });
      y = y0 - 0.6;
    }
  }
  return F.toGeometry('chasm:arch');
}

// ---------------------------------------------------------------------------------------------
// Cloud bank (kit sheet, bottom row): lumpy puffs (smooth-shaded flattened domes, so the cel band
// follows the round form and the depth ink draws a line round every lump), cream-pink tops, hot
// pink / magenta flanks, violet undersides. lod 0 = 7 puffs, 1 = 4 bigger, coarser puffs. Local:
// centred on the origin, ~34 m long (x), ~16 m deep (z), base at y ~ -3.
// ---------------------------------------------------------------------------------------------

export function cloudGeometry(lod = 0) {
  const F = new Facets();
  const far = lod > 0;
  const puffs = far
    ? [
        [0, 0.6, 0, 8.4, 0.62],
        [-9.5, -0.4, 1.2, 6.6, 0.58],
        [9.5, -0.5, -1.0, 6.8, 0.58],
        [0.5, -0.3, -5.5, 6.0, 0.56],
      ]
    : [
        [0, 0.6, 0, 7.6, 0.64],
        [-8.2, -0.2, 1.6, 6.1, 0.6],
        [8.6, -0.4, -1.0, 6.3, 0.6],
        [-14.6, -1.2, -0.4, 4.3, 0.56],
        [14.9, -1.3, 1.2, 4.5, 0.56],
        [-3.6, 0.0, -5.2, 5.3, 0.6],
        [4.2, 0.3, 5.0, 5.1, 0.6],
      ];
  const nSeg = far ? 10 : 15;
  const nRing = far ? 3 : 4;
  const lat0 = -0.45;
  const colAt = (y, ny) => {
    const t = Math.min(1, Math.max(0, ((y + 3) / 8.5) * 0.55 + (ny * 0.5 + 0.5) * 0.45));
    if (t < 0.35) return lerpC(ICE.cloudLow, ICE.cloudMag, t / 0.35);
    if (t < 0.62) return lerpC(ICE.cloudMag, ICE.cloudPink, (t - 0.35) / 0.27);
    return lerpC(ICE.cloudPink, ICE.cloudTop, Math.min(1, (t - 0.62) / 0.3));
  };
  for (const [px, py, pz, r, sy] of puffs) {
    const V = [];
    for (let j = 0; j <= nRing; j++) {
      const ph = lat0 + ((Math.PI / 2 - lat0) * j) / nRing;
      const row = [];
      const cnt = j === nRing ? 1 : nSeg;
      for (let k = 0; k < cnt; k++) {
        const th = (k / nSeg) * Math.PI * 2 + j * 0.21;
        const cp = Math.cos(ph);
        const wob = j > 0 && j < nRing ? 1 + 0.06 * Math.sin(k * 2.3 + px) : 1;
        const p = [px + r * cp * Math.cos(th) * wob, py + r * sy * Math.sin(ph), pz + r * cp * Math.sin(th) * wob];
        const nn = new THREE.Vector3(cp * Math.cos(th), Math.sin(ph) / sy, cp * Math.sin(th)).normalize();
        const n = [nn.x, nn.y, nn.z];
        const c = colAt(p[1], nn.y);
        const g = Math.max(0, nn.y) * 0.22;
        row.push({ p, n, c, g });
      }
      V.push(row);
    }
    for (let j = 0; j < nRing; j++) {
      const A = V[j];
      const B = V[j + 1];
      for (let k = 0; k < nSeg; k++) {
        const kn = (k + 1) % nSeg;
        if (B.length === 1) {
          const t = B[0];
          F.triSmooth(A[k].p, t.p, A[kn].p, A[k].n, t.n, A[kn].n, [A[k].c, t.c, A[kn].c], [A[k].g, t.g, A[kn].g]);
        } else {
          F.triSmooth(A[k].p, B[k].p, B[kn].p, A[k].n, B[k].n, B[kn].n, [A[k].c, B[k].c, B[kn].c], [A[k].g, B[k].g, B[kn].g]);
          F.triSmooth(A[k].p, B[kn].p, A[kn].p, A[k].n, B[kn].n, A[kn].n, [A[k].c, B[kn].c, A[kn].c], [A[k].g, B[kn].g, A[kn].g]);
        }
      }
    }
    // underside: a shallow fan
    const A = V[0];
    const c = [px, py + r * sy * Math.sin(lat0) - 0.4, pz];
    const dn = [0, -1, 0];
    for (let k = 0; k < nSeg; k++) {
      const kn = (k + 1) % nSeg;
      F.triSmooth(c, A[k].p, A[kn].p, dn, dn, dn, [ICE.cloudLow, ICE.cloudLow, ICE.cloudLow]);
    }
  }
  return F.toGeometry(`chasm:cloud:lod${lod}`);
}
