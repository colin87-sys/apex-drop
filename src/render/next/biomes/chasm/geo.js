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
};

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
// Crystal: n-sided prism with bevelled vertical edges and an off-centre pyramid tip.
// ---------------------------------------------------------------------------------------------

/**
 * opts: { x, z, y0, r0, r1, h, tip, sides, bevel, lean (rad, around z), leanX (around x),
 *         rot (around y), R (rng), pal: 'ice' | 'deep', glow (edge glow) }
 */
export function crystal(F, o) {
  const n = o.sides || 6;
  const R = o.R;
  const bev = o.bevel ?? 0.13;
  const M = new THREE.Matrix4()
    .makeTranslation(o.x || 0, o.y0 || 0, o.z || 0)
    .multiply(new THREE.Matrix4().makeRotationZ(o.lean || 0))
    .multiply(new THREE.Matrix4().makeRotationX(o.leanX || 0))
    .multiply(new THREE.Matrix4().makeRotationY(o.rot || 0));
  const outer = F.M;
  F.M = outer ? outer.clone().multiply(M) : M;
  const h = o.h;
  const yb = -0.8; // buried foot
  // corners: two per side (bevel strip between them)
  const ring = [];
  for (let k = 0; k < n; k++) {
    const th = (k / n) * Math.PI * 2 + (R() - 0.5) * 0.25;
    const rj = 0.88 + R() * 0.24;
    for (const s of [-1, 1]) {
      const a = th + s * bev;
      ring.push({ c: Math.cos(a), s: Math.sin(a), rj });
    }
  }
  const P = (i, y, r) => [ring[i].c * r * ring[i].rj, y, ring[i].s * r * ring[i].rj];
  const inside = [0, h * 0.4, 0];
  const glow = o.glow ?? 0.35;
  const deepFoot = o.pal === 'deep' ? ICE.abyss : ICE.violet;
  const m = ring.length;
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m;
    const isBevel = i % 2 === 0; // ring[2k] -> ring[2k+1] is the bevel strip of corner k
    const lightSide = ((i >> 1) % 2 === 0) !== isBevel;
    let cTop;
    let cMid;
    let cBot;
    if (isBevel) {
      cTop = ICE.pale;
      cMid = ICE.light;
      cBot = ICE.mid;
    } else {
      cTop = lightSide ? ICE.light : ICE.ice;
      cMid = lightSide ? ICE.ice : ICE.mid;
      cBot = deepFoot;
    }
    const ym = h * 0.45;
    const rm = o.r0 + (o.r1 - o.r0) * 0.45;
    // two rows: foot -> middle -> shoulder (painted gradient)
    F.quad(P(i, yb, o.r0), P(j, yb, o.r0), P(j, ym, rm), P(i, ym, rm), [cBot, cBot, cMid, cMid], inside, { glow: isBevel ? [0, 0, glow * 0.5, glow * 0.5] : 0 });
    F.quad(P(i, ym, rm), P(j, ym, rm), P(j, h, o.r1), P(i, h, o.r1), [cMid, cMid, cTop, cTop], inside, { glow: isBevel ? [glow * 0.5, glow * 0.5, glow, glow] : 0 });
  }
  // tip: apex a little off-centre so the facets are unequal (crisp, hand-cut)
  const apex = [(R() - 0.5) * o.r1 * 0.5, h + o.tip, (R() - 0.5) * o.r1 * 0.5];
  const white = Math.floor(R() * n) * 2 + 1;
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m;
    const isBevel = i % 2 === 0;
    const c = i === white ? ICE.white : isBevel ? ICE.pale : (i >> 1) % 2 === 0 ? ICE.light : lerpC(ICE.ice, ICE.light, 0.4);
    F.tri(P(i, h, o.r1), P(j, h, o.r1), apex, [c, c, i === white ? ICE.white : ICE.pale], inside, { glow: i === white ? 0.6 : isBevel ? glow : 0.08 });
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
// Crystal cluster (kit sheet, middle row left): a tall hero crystal, smaller ones splayed around
// it, a snow mound at the foot. lod 0 = full, 1 = far (fewer crystals, 5 sides, no mound).
// ---------------------------------------------------------------------------------------------

export function clusterGeometry(lod = 0, seed = 7) {
  const F = new Facets();
  const R = rng(seed);
  const far = lod > 0;
  const sides = far ? 5 : 6;
  // hero crystal
  crystal(F, { x: 0, z: 0, r0: 1.35, r1: 1.2, h: 6.4, tip: 2.4, sides, R, lean: 0.06, rot: 0.3 });
  const sat = far
    ? [
        [1.9, 0.3, 0.8, 3.6, 0.42],
        [-1.7, -0.9, 0.75, 3.0, -0.48],
      ]
    : [
        [1.9, 0.3, 0.8, 3.6, 0.42],
        [-1.7, -0.9, 0.75, 3.0, -0.48],
        [0.4, 1.9, 0.6, 2.4, 0.3],
        [-0.6, -2.0, 0.55, 2.0, -0.35],
        [2.4, -1.4, 0.45, 1.6, 0.6],
      ];
  for (const [x, z, r, h, lean] of sat) {
    crystal(F, { x, z, r0: r, r1: r * 0.85, h, tip: r * 1.6, sides, R, lean, leanX: (R() - 0.5) * 0.5, rot: R() * 6 });
  }
  if (!far) snowMound(F, 0, 0, 0, 2.9, 0.9, R, 9);
  return F.toGeometry(`chasm:cluster:lod${lod}`);
}

/**
 * Leaning shard (kit sheet, top row): one long blade-like crystal (5 sides, flattened) leaning
 * along +x, two stubby crystals and a snow mound at its foot, and a snow ridge on its upper back.
 * Local: foot at the origin; the blade leans toward +x (instances rotate +x toward the track).
 */
export function shardGeometry(seed = 11) {
  const F = new Facets();
  const R = rng(seed);
  const outer = new THREE.Matrix4().makeScale(1, 1, 0.62); // blade: flattened across
  F.M = outer;
  crystal(F, { x: 0, z: 0, r0: 2.1, r1: 1.7, h: 12, tip: 6, sides: 5, bevel: 0.1, R, lean: -0.0, rot: 0.2, glow: 0.45 });
  F.M = null;
  crystal(F, { x: -1.6, z: 1.2, r0: 0.9, r1: 0.75, h: 3.2, tip: 1.6, sides: 5, R, lean: 0.35, rot: 1 });
  crystal(F, { x: 1.4, z: -1.3, r0: 0.7, r1: 0.6, h: 2.2, tip: 1.2, sides: 5, R, lean: -0.4, rot: 2 });
  snowMound(F, 0, 0, 0, 3.2, 1.0, R, 8);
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

// ---------------------------------------------------------------------------------------------
// Ice wall panel (kit sheet, centre): a cliff-face module. Local frame: x along the wall
// (width W), y up (top edge at 0, body down to -BOT), z out of the wall (front at z ~ 0.3,
// facing +z toward the track). A wide flat front facet carries the graffiti; angled wing facets
// make a V groove where neighbouring panels meet. Snow cornice with a wavy overhang on top,
// icicle fringe under it, pale fracture lines, decal variants by selector.
// ---------------------------------------------------------------------------------------------

export const PANEL = { W: 17, BOT: 120, D: 9 };

export function panelGeometry(lod = 0, seed = 3) {
  const F = new Facets();
  const R = rng(seed);
  const far = lod > 0;
  const { W, BOT, D } = PANEL;
  const hw = W / 2;
  const xs = [-hw, -5.2, 5.2, hw];
  const zs = [-1.1, 0.3, 0.3, -1.1];
  const rows = far ? [0, -10, -42, -BOT] : [0, -3.5, -10, -22, -42, -BOT];
  // painted value ramp down the face: ice blue only at the very top, then deep electric blue,
  // violet, indigo (the key art's walls read deep blue even on their lit side)
  const rowCol = (y) => {
    if (y > -1) return ICE.ice;
    if (y > -5) return ICE.mid;
    if (y > -11) return ICE.deep;
    if (y > -23) return lerpC(ICE.deep, ICE.violet, 0.45);
    if (y > -45) return ICE.violet;
    return ICE.abyss;
  };
  const ins = [0, -20, -D];
  for (let c = 0; c < 3; c++) {
    const wing = c !== 1;
    for (let r = 0; r < rows.length - 1; r++) {
      const y0 = rows[r];
      const y1 = rows[r + 1];
      let ct = rowCol(y0);
      let cb = rowCol(y1);
      if (wing) {
        // wings: a step deeper (turned away from the track) so the centre facet reads as a slab
        ct = lerpC(ct, ICE.deep, 0.25);
        cb = lerpC(cb, ICE.abyss, 0.2);
      }
      F.quad([xs[c], y1, zs[c]], [xs[c + 1], y1, zs[c + 1]], [xs[c + 1], y0, zs[c + 1]], [xs[c], y0, zs[c]], [cb, cb, ct, ct], ins);
    }
  }
  // end caps (seen where neighbours step)
  for (const s of [-1, 1]) {
    const x = s * hw;
    F.quad([x, -BOT, -1.1], [x, -BOT, -D], [x, 0, -D], [x, 0, -1.1], [ICE.abyss, ICE.abyss, ICE.mid, ICE.mid], [0, -20, -D / 2]);
  }
  // back face (seen behind stepped upper ledges)
  F.quad([-hw, -BOT, -D - 0.5], [hw, -BOT, -D - 0.5], [hw, -2.5, -D - 0.5], [-hw, -2.5, -D - 0.5], [ICE.abyss, ICE.abyss, ICE.deep, ICE.deep], [0, -20, 0]);
  // snow cornice: front edge wavy and overhanging, drooping lip, domed top, back slope
  const nc = far ? 4 : 9;
  const front = [];
  for (let k = 0; k <= nc; k++) {
    const x = -hw - 0.3 + ((W + 0.6) * k) / nc;
    const zf = (k === 0 || k === nc ? -0.6 : 0.9) + (far ? 0.2 : R() * 0.9);
    front.push({ x, zf, droop: far ? -0.5 : -0.4 - R() * 0.9, top: 1.3 + (far ? 0 : R() * 0.5) });
  }
  const cin = [0, -0.5, -D * 0.5];
  for (let k = 0; k < nc; k++) {
    const a = front[k];
    const b = front[k + 1];
    // drooping front lip (under side, shaded snow)
    F.quad([a.x, a.droop, a.zf - 0.5], [b.x, b.droop, b.zf - 0.5], [b.x, a.top * 0.55, b.zf + 0.15], [a.x, a.top * 0.55, a.zf + 0.15], [ICE.snowDeep, ICE.snowDeep, ICE.snowShade, ICE.snowShade], cin);
    // rounded front shoulder
    F.quad([a.x, a.top * 0.55, a.zf + 0.15], [b.x, b.top * 0.55, b.zf + 0.15], [b.x, b.top, b.zf - 0.9], [a.x, a.top, a.zf - 0.9], [ICE.snowShade, ICE.snowShade, ICE.snow, ICE.snow], cin);
    // top
    F.quad([a.x, a.top, a.zf - 0.9], [b.x, b.top, b.zf - 0.9], [b.x, 1.0, -D + 1.5], [a.x, 1.0, -D + 1.5], ICE.snow, cin);
    // back slope into the plateau
    F.quad([a.x, 1.0, -D + 1.5], [b.x, 1.0, -D + 1.5], [b.x, -2.5, -D - 0.5], [a.x, -2.5, -D - 0.5], ICE.snowShade, cin);
    // under-lip seal down to the wall (so no gap shows from below)
    F.quad([a.x, a.droop, a.zf - 0.5], [b.x, b.droop, b.zf - 0.5], [b.x, -1.2, -1.2], [a.x, -1.2, -1.2], ICE.snowDeep, [0, 1, -D]);
  }
  if (!far) {
    // icicle fringe under the cornice lip
    for (let k = 0; k < 12; k++) {
      const t = (k + 0.3 + R() * 0.4) / 12;
      const x = -hw + 0.6 + (W - 1.2) * t;
      const kk = Math.min(nc - 1, Math.floor(t * nc));
      const a = front[kk];
      const b = front[kk + 1];
      const f = (x - a.x) / (b.x - a.x);
      const zf = a.zf + (b.zf - a.zf) * f - 0.6;
      const yd = a.droop + (b.droop - a.droop) * f + 0.05;
      icicle(F, x, yd, zf, 0.22 + R() * 0.2, 1.0 + R() * (k % 3 === 0 ? 3.4 : 1.6), R);
    }
    // pale fracture lines on the front facet (raised strips, slightly self-lit)
    for (const [x0, len] of [
      [-3.1, 15],
      [3.6, 21],
      [0.7, 9],
    ]) {
      let x = x0;
      let y = -0.8;
      const seg = 3;
      for (let k = 0; k < seg; k++) {
        const nx = x + (R() - 0.5) * 1.4;
        const ny = y - len / seg;
        const w = 0.16;
        F.quad([x - w, y, 0.36], [x + w, y, 0.36], [nx + w, ny, 0.36], [nx - w, ny, 0.36], [ICE.pale, ICE.pale, ICE.light, ICE.light], [x, y, -1], { glow: [0.45, 0.45, 0.15, 0.15] });
        x = nx;
        y = ny;
      }
    }
  }
  // graffiti on the centre facet (z = 0.3): selector variants
  const zf = 0.3 + (far ? 0.12 : 0.06);
  const U = [1, 0, 0];
  const V = [0, 1, 0];
  // 1: big lime crown tag with a pink spray splat behind it, white stencil chevrons below
  F.decal(0.3, -9.5, zf, U, V, 9.5, 7.5, CELL.CROWN, ICE.lime, SEL.CROWN, 0.35);
  if (!far) F.decal(-2.0, -12.5, zf - 0.03, U, V, 6.5, 6, CELL.SPLAT, ICE.pink, SEL.CROWN, 0.25);
  F.decal(-0.8, -17.5, zf, U, V, 7.5, 3.8, CELL.CHEVRON2, ICE.cream, SEL.CROWN, 0.12);
  // 2: hot pink sprayed X (two tapered strokes with drips over an ink outline), lime splat
  sprayX(F, 0.6, -11.5, zf, 7.2, far);
  if (!far) F.decal(3.4, -7.5, zf - 0.03, U, V, 4.5, 4.2, CELL.SPLAT, ICE.lime, SEL.XMARK, 0.25);
  // 3 / 4: white stencil chevrons pointing downhill (left / right wall), drip band above
  F.decal(-0.5, -17, zf, U, V, 9, 4.6, CELL.CHEVRON2, ICE.cream, SEL.CHEV_L, 0.15, false);
  F.decal(-0.5, -17, zf, U, V, 9, 4.6, CELL.CHEVRON2, ICE.cream, SEL.CHEV_R, 0.15, true);
  if (!far) {
    F.decal(1.0, -9.5, zf, U, V, 6, 3.6, CELL.CROWN, ICE.pink, SEL.CHEV_L, 0.3);
    F.decal(-1.0, -9.5, zf, U, V, 6, 3.6, CELL.CROWN, ICE.pink, SEL.CHEV_R, 0.3);
  }
  // 5: wildstyle scribble + star sticker (pre-coloured cells: white tint)
  F.decal(-0.8, -11, zf, U, V, 9, 7, CELL.WILD, ICE.white, SEL.WILD, 0.15);
  if (!far) F.decal(2.5, -6.5, zf - 0.03, U, V, 5, 4.6, CELL.SPLAT, ICE.pink, SEL.WILD, 0.25);
  if (!far) F.decal(3.1, -17.5, zf + 0.02, U, V, 3, 3, CELL.STARSTICKER, ICE.white, SEL.WILD, 0.1);
  return F.toGeometry(`chasm:panel:lod${lod}`);
}

/** Sprayed X: two tapered strokes in hot pink over a wider ink outline, plus paint drips. */
function sprayX(F, cx, cy, z, size, far) {
  const sel = SEL.XMARK;
  const ins = [cx, cy, z - 1];
  const stroke = (ang, w0, w1, col, dz, glow) => {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const L = size * 0.5;
    // tapered: w0 at one end, w1 at the other
    const p = (t, w) => [cx + c * t - s * w, cy + s * t + c * w, z + dz];
    F.quad(p(-L, -w0), p(L, -w1), p(L, w1), p(-L, w0), col, ins, { sel, glow });
  };
  stroke(0.82, 0.95, 0.65, ICE.ink, 0, 0);
  stroke(-0.78, 0.9, 0.7, ICE.ink, 0, 0);
  stroke(0.82, 0.68, 0.42, ICE.pink, 0.05, 0.4);
  stroke(-0.78, 0.64, 0.46, ICE.pink, 0.06, 0.4);
  if (far) return;
  // drips from the lower ends of both strokes
  const drips = [
    [-2.2, -2.4, 2.6],
    [-1.4, -2.0, 1.4],
    [2.5, -2.5, 3.2],
    [1.6, -2.2, 1.6],
    [0.2, -0.5, 2.2],
  ];
  for (const [dx, dy, len] of drips) {
    const x = cx + dx;
    const y = cy + dy;
    const w = 0.13;
    F.quad([x - w, y, z + 0.07], [x + w, y, z + 0.07], [x + w * 0.7, y - len, z + 0.07], [x - w * 0.7, y - len, z + 0.07], ICE.pink, ins, { sel, glow: 0.35 });
    F.quad([x - w * 1.3, y - len - 0.25, z + 0.07], [x + w * 1.3, y - len - 0.25, z + 0.07], [x + w * 0.8, y - len + 0.05, z + 0.07], [x - w * 0.8, y - len + 0.05, z + 0.07], ICE.pink, ins, { sel, glow: 0.35 });
  }
}

// ---------------------------------------------------------------------------------------------
// Ice arch (target_wingsuit_ice, far valley): a chunky natural ice bridge of faceted blocks
// spanning the sky-chasm gap high over the flight line, snow on top, icicles under it. Local: x
// across the gap (span -36..36 at scale 1, legs reach into the walls), y up (underside of the
// crown at 0), z along the track (depth ~7 m).
// ---------------------------------------------------------------------------------------------

export const ARCH = { HALF: 36 };

export function archGeometry(seed = 21) {
  const F = new Facets();
  const R = rng(seed);
  const N = 9;
  const half = ARCH.HALF;
  const yAt = (x) => -9 * (x / half) * (x / half) + 0.0; // underside curve (crown at 0)
  for (let i = 0; i < N; i++) {
    const x0 = -half - 4 + ((2 * half + 8) * i) / N;
    const x1 = -half - 4 + ((2 * half + 8) * (i + 1)) / N;
    const th = 4.2 + R() * 1.6; // block thickness
    const dz = 3.2 + R() * 0.8; // half depth
    const yb0 = yAt(x0) - (i === 0 ? 14 : 0) + (R() - 0.5) * 0.6;
    const yb1 = yAt(x1) - (i === N - 1 ? 14 : 0) + (R() - 0.5) * 0.6;
    const yt0 = yAt(x0) + th;
    const yt1 = yAt(x1) + th;
    const ins = [(x0 + x1) / 2, (yb0 + yt0) / 2 + 0.5, 0];
    const zf = dz;
    const zb = -dz;
    // front / back faces (seen from the track): ice gradient, top light
    for (const z of [zf, zb]) {
      F.quad([x0, yb0, z], [x1, yb1, z], [x1, yt1, z], [x0, yt0, z], [ICE.mid, ICE.mid, ICE.light, ICE.light], ins, { glow: [0.1, 0.1, 0.2, 0.2] });
    }
    // underside: deep violet (halftone shade from the toon hook)
    F.quad([x0, yb0, zf], [x1, yb1, zf], [x1, yb1, zb], [x0, yb0, zb], ICE.violet, ins);
    // block joints (end faces) slightly visible between blocks
    if (i === 0 || i === N - 1) {
      const x = i === 0 ? x0 : x1;
      const yb = i === 0 ? yb0 : yb1;
      const yt = i === 0 ? yt0 : yt1;
      F.quad([x, yb, zf], [x, yb, zb], [x, yt, zb], [x, yt, zf], ICE.mid, ins);
    }
    // pale chamfer strips along the front top edge
    F.quad([x0, yt0 - 0.7, zf + 0.02], [x1, yt1 - 0.7, zf + 0.02], [x1, yt1, zf - 0.5], [x0, yt0, zf - 0.5], ICE.pale, ins, { glow: 0.35 });
    F.quad([x0, yt0 - 0.7, zb - 0.02], [x1, yt1 - 0.7, zb - 0.02], [x1, yt1, zb + 0.5], [x0, yt0, zb + 0.5], ICE.light, ins, { glow: 0.2 });
    // snow cap: domed, overhanging a little front and back
    const sh = 0.9 + R() * 0.5;
    const capIns = [(x0 + x1) / 2, yt0 - 1, 0];
    F.quad([x0, yt0 - 0.2, zf + 0.6], [x1, yt1 - 0.2, zf + 0.6], [x1, yt1 + sh, zf - 1.2], [x0, yt0 + sh, zf - 1.2], [ICE.snowShade, ICE.snowShade, ICE.snow, ICE.snow], capIns);
    F.quad([x0, yt0 + sh, zf - 1.2], [x1, yt1 + sh, zf - 1.2], [x1, yt1 + sh, zb + 1.2], [x0, yt0 + sh, zb + 1.2], ICE.snow, capIns);
    F.quad([x0, yt0 + sh, zb + 1.2], [x1, yt1 + sh, zb + 1.2], [x1, yt1 - 0.2, zb - 0.6], [x0, yt0 - 0.2, zb - 0.6], ICE.snowShade, capIns);
    // icicles under the arch
    if (i > 0 && i < N - 1) {
      for (let k = 0; k < 3; k++) {
        const x = x0 + (x1 - x0) * (0.2 + 0.3 * k + R() * 0.1);
        icicle(F, x, yAt(x) + 0.05, (R() - 0.5) * dz * 1.6, 0.35, 1.5 + R() * 3, R);
      }
    }
  }
  return F.toGeometry('chasm:arch');
}
