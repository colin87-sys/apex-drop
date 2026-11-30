// APEX DROP next — alpine kit geometry (WS5). Chunky, faceted, vertex-coloured prop shapes.
//
// Every prop is built once and cached as a non-indexed, flat-shaded BufferGeometry with a
// 'color' attribute (linear) and uvs on the SOLID cell of the course graffiti atlas, so the same
// geometry serves the merged near layer (Part.geo(geo, matrix, null) keeps its colours) and the
// instanced mid / far tree pools. Faces are flat on purpose: the global toon ramp lights each
// facet as one hard band and the post ink pass outlines the silhouette, which is the chunky
// stylised hero-game read the kit sheet asks for.
//
//   pineGeo(variant, lod)   stacked bough tiers with a saw-tooth hem, jagged snow caps with
//                           drips, trunk and a snow mound (LOD0 ~200 tris, LOD1 ~70, LOD2 ~20)
//   rockGeo(seed)           faceted granite boulder, faces turned up are snow (hard cel edge)
//   driftGeo(seed)          smooth wind-blown drift / berm with a cornice lip
//   chairGeo()              chairlift chair (grip, hanger, red bench, footrest)

import * as THREE from 'three';
import { SOLID_UV } from '../../course/atlas.js';

const cache = new Map();
function cached(key, make) {
  let g = cache.get(key);
  if (!g) {
    g = make();
    cache.set(key, g);
  }
  return g;
}

/** Linear colour from an sRGB hex (THREE.Color converts). */
export const C = (hex) => new THREE.Color(hex);

export const KIT = {
  snow: C(0xf6f7ff),
  snowShade: C(0xd6d4f6),
  snowBlue: C(0xc4cbf4),
  pine: C(0x24489a),
  pineLit: C(0x2f62b4),
  pineDeep: C(0x172a6c),
  pineTeal: C(0x1f5a86),
  bark: C(0x6e3a2a),
  barkDeep: C(0x4a2420),
  rock: C(0x8f8091),
  rockWarm: C(0xa48b7c),
  rockDeep: C(0x5f4f6e),
  timber: C(0x8a4a26),
  timberLight: C(0xb2652e),
  timberDeep: C(0x5c2c1a),
  stone: C(0x9d93a8),
  stoneDeep: C(0x6f6582),
  stoneLight: C(0xc0b6c8),
  steel: C(0x55507a),
  steelLight: C(0x8a86ac),
  concrete: C(0xb3a6bd),
  towerPaint: C(0x6c5c66),
  benchWood: C(0xe7843a),
  benchDeep: C(0x9a4a22),
  chairRed: C(0xe0353c),
  chairDeep: C(0x9c1c2c),
  catRed: C(0xe2322e),
  catDeep: C(0x9a1a22),
  ink: C(0x0b0c14),
  glass: C(0x2a2f6a),
  yellow: C(0xffd21f),
  pink: C(0xff2e88),
  violet: C(0x7b3fd1),
  windowGlow: C(0xffc84a),
  windowCore: C(0xfff0b0),
  white: C(0xffffff),
};

/** Flat-shaded triangle soup with per-face colour, outward winding from an inside reference. */
export class Soup {
  constructor() {
    this.p = [];
    this.c = [];
  }
  /** a, b, c: [x, y, z]. inside: [x, y, z] behind the face (winding is flipped to face away). */
  tri(a, b, c, col, inside = null) {
    if (inside) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const mx = (a[0] + b[0] + c[0]) / 3 - inside[0];
      const my = (a[1] + b[1] + c[1]) / 3 - inside[1];
      const mz = (a[2] + b[2] + c[2]) / 3 - inside[2];
      if (nx * mx + ny * my + nz * mz < 0) {
        const t = b;
        b = c;
        c = t;
      }
    }
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let k = 0; k < 3; k++) this.c.push(col.r, col.g, col.b);
  }
  quad(a, b, c, d, col, inside = null) {
    this.tri(a, b, c, col, inside);
    this.tri(a, c, d, col, inside);
  }
  /** Append another geometry (non-indexed or indexed) with a matrix and optional colour. */
  geo(g, m, col = null) {
    const src = g.index ? g.toNonIndexed() : g;
    const pos = src.attributes.position;
    const gc = src.attributes.color;
    const v = new THREE.Vector3();
    for (let k = 0; k < pos.count; k++) {
      v.fromBufferAttribute(pos, k).applyMatrix4(m);
      this.p.push(v.x, v.y, v.z);
      if (col) this.c.push(col.r, col.g, col.b);
      else if (gc) this.c.push(gc.getX(k), gc.getY(k), gc.getZ(k));
      else this.c.push(1, 1, 1);
    }
    if (m.determinant() < 0) {
      // keep the winding outward after a mirror
      const P = this.p;
      const n0 = P.length / 3 - pos.count;
      for (let t = n0; t < P.length / 3; t += 3) {
        for (let q = 0; q < 3; q++) {
          const a = (t + 1) * 3 + q;
          const b = (t + 2) * 3 + q;
          const x = P[a];
          P[a] = P[b];
          P[b] = x;
        }
      }
    }
  }
  get tris() {
    return this.p.length / 9;
  }
  finish() {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(this.p);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3));
    const uv = new Float32Array((pos.length / 3) * 2);
    for (let i = 0; i < uv.length; i += 2) {
      uv[i] = SOLID_UV[0];
      uv[i + 1] = SOLID_UV[1];
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.computeVertexNormals(); // non-indexed: flat face normals
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

// small deterministic hash
export function hash3(x, y, z) {
  let h = Math.imul(Math.round(x * 1000) | 0, 0x27d4eb2d) ^ Math.imul(Math.round(y * 1000) | 0, 0x165667b1) ^ Math.imul(Math.round(z * 1000) | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const lerpC = (a, b, t) => a.clone().lerp(b, t);

// ---------------------------------------------------------------------------------------------
// Pines

/**
 * Tree variants (kit sheet, row 1): A tall spruce (4 tiers), B fat fir (3 wide tiers, heavier
 * snow), C slim young spruce (5 narrow tiers). Units: metres, base at y = 0. Total heights are
 * ~11 / ~8.5 / ~10 m before the per-instance scale.
 */
const VARIANTS = [
  { tiers: 4, H: 11.0, R: 3.3, trunk: 1.5, trunkR: 0.42, notch: 0.74, snow: 0.5, body: 'pine' },
  { tiers: 3, H: 8.6, R: 3.9, trunk: 1.2, trunkR: 0.5, notch: 0.7, snow: 0.6, body: 'pineTeal' },
  { tiers: 5, H: 10.2, R: 2.5, trunk: 1.3, trunkR: 0.34, notch: 0.78, snow: 0.44, body: 'pine' },
];
export const PINE_VARIANTS = VARIANTS.length;
export const pineHeight = (variant) => VARIANTS[variant].H;

const LODS = [
  { seg: 7, under: true, caps: true, drips: true, trunkSeg: 6, mound: true },
  { seg: 5, under: false, caps: true, drips: false, trunkSeg: 4, mound: false },
  { seg: 4, under: false, caps: true, drips: false, trunkSeg: 0, mound: false, tiersMax: 2 },
];

export function pineGeo(variant = 0, lod = 0) {
  return cached(`pine:${variant}:${lod}`, () => {
    const V = VARIANTS[variant];
    const L = LODS[lod];
    const S = new Soup();
    const body = KIT[V.body];
    const tiers = Math.min(V.tiers, L.tiersMax || 99);
    const seg = L.seg;
    const crownH = V.H - V.trunk;
    // tier layout: overlapping skirts, each a bit shorter and narrower than the one below
    const tierH = (crownH / (tiers * 0.72 + 0.28)) * 1.0;
    const step = tierH * 0.72;
    if (L.trunkSeg) {
      const tr = V.trunkR;
      const tH = V.trunk + tierH * 0.6;
      for (let k = 0; k < L.trunkSeg; k++) {
        const a0 = (k / L.trunkSeg) * Math.PI * 2;
        const a1 = ((k + 1) / L.trunkSeg) * Math.PI * 2;
        const col = k % 2 ? KIT.bark : KIT.barkDeep;
        S.quad(
          [Math.cos(a0) * tr * 1.25, -0.4, Math.sin(a0) * tr * 1.25],
          [Math.cos(a1) * tr * 1.25, -0.4, Math.sin(a1) * tr * 1.25],
          [Math.cos(a1) * tr * 0.8, tH, Math.sin(a1) * tr * 0.8],
          [Math.cos(a0) * tr * 0.8, tH, Math.sin(a0) * tr * 0.8],
          col,
          [0, tH * 0.5, 0]
        );
      }
    }
    for (let i = 0; i < tiers; i++) {
      const top = i === tiers - 1;
      const t = tiers === 1 ? 0 : i / (tiers - 1);
      const r = V.R * (1 - t * 0.68) * (lod === 2 ? 1.05 : 1);
      const y0 = V.trunk + i * step;
      const h = top ? tierH * 1.35 : tierH;
      const apex = [0, y0 + h, 0];
      const rot = i * 0.9 + variant * 0.37;
      // hem: alternating tips (out, low) and notches (in, high) -> saw-tooth boughs
      const hem = [];
      const n = lod === 2 ? seg : seg * 2;
      for (let k = 0; k < n; k++) {
        const a = rot + (k / n) * Math.PI * 2;
        const tip = lod === 2 || k % 2 === 0;
        const rr = tip ? r : r * V.notch;
        const yy = tip ? y0 - 0.18 * r * 0.35 : y0 + 0.32 * r * 0.35;
        hem.push([Math.cos(a) * rr, yy, Math.sin(a) * rr]);
      }
      const bodyCol = lerpC(KIT.pineDeep, body, 0.55 + 0.45 * t);
      const inside = [0, y0 + h * 0.3, 0];
      for (let k = 0; k < n; k++) {
        const a = hem[k];
        const b = hem[(k + 1) % n];
        S.tri(a, b, apex, k % 2 ? bodyCol : lerpC(bodyCol, KIT.pineLit, 0.18), inside);
        if (L.under) S.tri(a, b, [0, y0 + h * 0.18, 0], KIT.pineDeep, [0, y0 + h, 0]);
      }
      if (!L.caps) continue;
      // snow cap: jagged white cone over the upper part of the tier, drips hanging down the
      // boughs (every other tip), sitting ~6% proud of the skirt surface
      const f = V.snow; // share of the tier height the cap covers
      const capTop = [0, y0 + h + 0.12, 0];
      const cn = lod === 0 ? seg * 2 : seg;
      const cap = [];
      for (let k = 0; k < cn; k++) {
        const a = rot + (k / cn) * Math.PI * 2;
        let ff = f;
        if (L.drips && k % 2 === 0) ff = f + 0.18 + 0.12 * hash3(i, k, variant); // drip down a bough
        else if (L.drips) ff = f - 0.05;
        ff = Math.min(ff, 0.92);
        const yy = y0 + h * (1 - ff);
        const rr = (lod === 2 ? r : (k % 2 === 0 || !L.drips ? r : r * V.notch)) * ff * 1.08 + 0.05;
        cap.push([Math.cos(a) * rr, yy, Math.sin(a) * rr]);
      }
      const snowCol = lerpC(KIT.snowShade, KIT.snow, 0.6 + 0.4 * t);
      for (let k = 0; k < cn; k++) {
        S.tri(cap[k], cap[(k + 1) % cn], capTop, k % 2 ? snowCol : KIT.snow, [0, capTop[1] - h, 0]);
      }
      if (lod === 0 && !top) {
        // snow-load clumps sitting on a few bough tips (flattened octahedra)
        for (let k = i % 2 ? 2 : 0; k < n; k += 4) {
          if (hash3(i, k, variant + 3) < 0.4) continue;
          const tip = hem[k];
          const cx = tip[0] * 0.8;
          const cz = tip[2] * 0.8;
          const cy = tip[1] + 0.18 * r;
          const rr = 0.26 * r + 0.15;
          const P = [[cx + rr, cy, cz], [cx - rr, cy, cz], [cx, cy + rr * 0.55, cz], [cx, cy - rr * 0.3, cz], [cx, cy, cz + rr], [cx, cy, cz - rr]];
          const c0 = [cx, cy, cz];
          for (const [a, b] of [[0, 4], [4, 1], [1, 5], [5, 0]]) {
            S.tri(P[a], P[b], P[2], KIT.snow, c0);
            S.tri(P[a], P[b], P[3], KIT.snowShade, c0);
          }
        }
      }
    }
    if (L.mound) {
      // snow mound around the trunk foot (hides the cut on a slope)
      const mr = V.R * 0.62;
      const mn = 8;
      const ring = [];
      for (let k = 0; k < mn; k++) {
        const a = (k / mn) * Math.PI * 2 + 0.2;
        const rr = mr * (0.85 + 0.3 * hash3(variant, k, 7));
        ring.push([Math.cos(a) * rr, -0.35, Math.sin(a) * rr]);
      }
      const mid = ring.map((q) => [q[0] * 0.55, 0.45, q[2] * 0.55]);
      const top = [0, 0.62, 0];
      for (let k = 0; k < mn; k++) {
        const k1 = (k + 1) % mn;
        S.quad(ring[k], ring[k1], mid[k1], mid[k], k % 2 ? KIT.snowShade : KIT.snow, [0, -1, 0]);
        S.tri(mid[k], mid[k1], top, KIT.snow, [0, -1, 0]);
      }
    }
    return S.finish();
  });
}

/** Shadow-only stand-in footprint is not needed: the merged near layer casts the real tree. */

// ---------------------------------------------------------------------------------------------
// Rocks

/** Faceted granite boulder, ~2 m across before scaling; faces turned up carry snow. */
export function rockGeo(seed = 0) {
  return cached(`rock:${seed}`, () => {
    const base = new THREE.IcosahedronGeometry(1, 1);
    const pos = base.attributes.position;
    const v = new THREE.Vector3();
    const P = [];
    for (let k = 0; k < pos.count; k++) {
      v.fromBufferAttribute(pos, k);
      const n = hash3(v.x + seed * 3.1, v.y, v.z);
      const n2 = hash3(v.z, v.x + seed, v.y * 1.7);
      v.multiplyScalar(0.82 + 0.34 * n);
      v.x *= 1.15 + 0.2 * (seed % 2);
      v.z *= 0.95 + 0.15 * ((seed >> 1) % 2);
      v.y = v.y * (0.72 + 0.1 * n2);
      if (v.y < -0.25) v.y = -0.25 - (v.y + 0.25) * 0.2; // flattened sole
      // big bevel facets: snap toward a few planes for a chunky cut-stone read
      P.push([v.x, v.y + 0.25, v.z]);
    }
    const S = new Soup();
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    for (let k = 0; k < P.length; k += 3) {
      a.fromArray(P[k]);
      b.fromArray(P[k + 1]);
      c.fromArray(P[k + 2]);
      const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      const cy = (a.y + b.y + c.y) / 3;
      const h = hash3(k, seed, 3);
      const snowy = n.y > 0.42 - 0.12 * h && cy > 0.35;
      let col;
      if (snowy) col = n.y > 0.75 ? KIT.snow : KIT.snowShade;
      else col = h < 0.4 ? KIT.rock : h < 0.75 ? KIT.rockWarm : KIT.rockDeep;
      S.tri(P[k], P[k + 1], P[k + 2], col, [0, 0.25, 0]);
    }
    base.dispose();
    return S.finish();
  });
}

// ---------------------------------------------------------------------------------------------
// Drifts and berms

/** Wind-blown drift: long smooth mound with a sharper cornice on one side, ~6 x 1.4 x 3 m. */
export function driftGeo(seed = 0) {
  return cached(`drift:${seed}`, () => {
    const rows = 9;
    const cols = 8;
    const L = 6;
    const W = 3;
    const H = 1.3;
    const geo = new THREE.BufferGeometry();
    const P = [];
    const Cc = [];
    for (let i = 0; i < rows; i++) {
      const a = (i / (rows - 1)) * 2 - 1; // along
      for (let j = 0; j < cols; j++) {
        const b = (j / (cols - 1)) * 2 - 1; // across
        const prof = Math.max(0, 1 - a * a) ** 0.7;
        // asymmetric cross section: gentle windward slope, steep lee face under a crest
        const bb = b < 0.25 ? (b + 1) / 1.25 : 1 - (b - 0.25) / 0.75;
        const cross = b < 0.25 ? Math.sin((bb * Math.PI) / 2) ** 1.4 : bb ** 0.55;
        const wob = 0.12 * Math.sin(a * 3.1 + seed * 1.7);
        const y = H * prof * Math.max(0, cross) * (0.9 + 0.2 * hash3(seed, i, 1)) - 0.25;
        P.push(a * L * 0.5 * (1 - 0.15 * Math.abs(b)), y, (b + wob) * W * 0.5);
        const t = Math.min(1, Math.max(0, (y + 0.25) / H));
        const col = lerpC(KIT.snowBlue, KIT.snow, 0.35 + 0.65 * t);
        Cc.push(col.r, col.g, col.b);
      }
    }
    const idx = [];
    for (let i = 0; i < rows - 1; i++) {
      for (let j = 0; j < cols - 1; j++) {
        const a = i * cols + j;
        const b = a + cols;
        idx.push(a, a + 1, b + 1, a, b + 1, b);
      }
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
    geo.setIndex(idx);
    // make sure faces look up
    const g2 = geo.toNonIndexed();
    const p2 = g2.attributes.position.array;
    for (let t = 0; t < p2.length; t += 9) {
      const ux = p2[t + 3] - p2[t], uz = p2[t + 5] - p2[t + 2];
      const vx = p2[t + 6] - p2[t], vz = p2[t + 8] - p2[t + 2];
      const ny = uz * vx - ux * vz;
      if (ny < 0) {
        for (let q = 0; q < 3; q++) {
          const x = p2[t + 3 + q];
          p2[t + 3 + q] = p2[t + 6 + q];
          p2[t + 6 + q] = x;
        }
        const ca = g2.attributes.color.array;
        for (let q = 0; q < 3; q++) {
          const x = ca[t + 3 + q];
          ca[t + 3 + q] = ca[t + 6 + q];
          ca[t + 6 + q] = x;
        }
      }
    }
    // smooth shading (soft snow) on a non-indexed soup: average normals by position
    g2.computeVertexNormals();
    smoothByPosition(g2);
    const uv = new Float32Array(g2.attributes.position.count * 2);
    for (let i = 0; i < uv.length; i += 2) {
      uv[i] = SOLID_UV[0];
      uv[i + 1] = SOLID_UV[1];
    }
    g2.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g2.computeBoundingSphere();
    return g2;
  });
}

function smoothByPosition(g) {
  const p = g.attributes.position.array;
  const n = g.attributes.normal.array;
  const acc = new Map();
  const key = (i) => `${p[i].toFixed(3)},${p[i + 1].toFixed(3)},${p[i + 2].toFixed(3)}`;
  for (let i = 0; i < p.length; i += 3) {
    const k = key(i);
    const a = acc.get(k) || [0, 0, 0];
    a[0] += n[i];
    a[1] += n[i + 1];
    a[2] += n[i + 2];
    acc.set(k, a);
  }
  for (let i = 0; i < p.length; i += 3) {
    const a = acc.get(key(i));
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    n[i] = a[0] / l;
    n[i + 1] = a[1] / l;
    n[i + 2] = a[2] / l;
  }
}

// ---------------------------------------------------------------------------------------------
// Chairlift chair (instanced, animated on the CPU along the cable)

/** Origin at the cable grip; the chair hangs below along -y, faces +z (direction of travel x). */
export function chairGeo() {
  return cached('chair', () => {
    const S = new Soup();
    const m = new THREE.Matrix4();
    const K = 1.6; // heroic scale so the chairs read from the chase camera
    const bx = (w, h, d, x, y, z, col) => {
      m.makeTranslation(x * K, y * K, z * K);
      m.scale(new THREE.Vector3(K, K, K));
      S.geo(boxFlat(w, h, d), m, col);
    };
    // grip + hanger: a thick bar down, then a bend back over the seat
    bx(0.5, 0.22, 0.3, 0, -0.05, 0, KIT.steel);
    bx(0.14, 2.3, 0.14, 0, -1.25, 0, KIT.steelLight);
    bx(0.14, 0.14, 0.9, 0, -2.35, 0.38, KIT.steelLight);
    bx(1.9, 0.12, 0.12, 0, -2.38, 0.8, KIT.steel); // seat frame bar
    // bench (target: orange wood slats on a dark frame): seat + back, armrests
    bx(1.95, 0.14, 0.12, 0, -2.84, 0.8, KIT.steel);
    bx(1.85, 0.2, 0.7, 0, -2.95, 1.05, KIT.benchWood);
    bx(1.87, 0.06, 0.72, 0, -2.83, 1.05, KIT.benchDeep);
    bx(1.85, 0.32, 0.14, 0, -2.35, 1.38, KIT.benchWood);
    bx(1.85, 0.32, 0.14, 0, -2.72, 1.36, KIT.benchWood);
    bx(1.87, 0.06, 0.16, 0, -2.535, 1.37, KIT.benchDeep);
    bx(0.12, 0.9, 0.12, -0.96, -2.6, 1.3, KIT.steel);
    bx(0.12, 0.9, 0.12, 0.96, -2.6, 1.3, KIT.steel);
    bx(0.12, 0.12, 0.75, -0.96, -2.55, 0.95, KIT.steel);
    bx(0.12, 0.12, 0.75, 0.96, -2.55, 0.95, KIT.steel);
    // safety bar + footrest
    bx(1.6, 0.1, 0.1, 0, -2.5, 0.25, KIT.steelLight);
    bx(1.2, 0.1, 0.35, 0, -3.45, 0.45, KIT.steel);
    return S.finish();
  });
}

/** Plain flat box as a Soup-friendly non-indexed geometry. */
export function boxFlat(w, h, d) {
  return cached(`bf:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d).toNonIndexed());
}
