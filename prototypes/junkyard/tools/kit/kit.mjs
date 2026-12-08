// Vendored copy for the Junkyard Jam prototype.
// Source: tools/models/lib/kit.mjs at commit 17a7216 (apex-drop). Copied, not imported; edits here never flow back.
// APEX DROP — procedural modelling kit used by tools/models/build.mjs.
//
// Everything is plain three.js geometry evaluated in Node. A Model collects
// triangles per standard material slot, each face carrying a baked "signature"
// colour (COLOR_0). The runtime pipeline in src/render/wearables.js merges the
// slots into at most 8 draw calls and either shows the authored colours
// (SIGNATURE colourway) or recolours the slots with a palette.
//
// Conventions (glTF / three.js space): +Y up, characters face -Z, ground at Y=0.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export { THREE };

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const frac = (x) => x - Math.floor(x);
/** Symmetric triangle wave in [0,1] with the given period. */
export const tri = (x, period = 1) => {
  const f = frac(x / period);
  return 1 - Math.abs(f * 2 - 1);
};

/** Deterministic hash noise. */
export function hash(...n) {
  let h = 2166136261;
  for (const v of n) {
    h ^= Math.floor(v * 1000003) | 0;
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967295;
}
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967295;
  };
}

/** sRGB hex -> linear rgb triple (three.js working colour space). */
const _colCache = new Map();
export function col(hex) {
  if (Array.isArray(hex)) return hex;
  if (_colCache.has(hex)) return _colCache.get(hex);
  const c = new THREE.Color(hex);
  const out = [c.r, c.g, c.b];
  _colCache.set(hex, out);
  return out;
}
export function mix(a, b, t) {
  const A = col(a);
  const B = col(b);
  return [lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)];
}
export function shade(c, k) {
  const A = col(c);
  return [A[0] * k, A[1] * k, A[2] * k];
}

// ---------------------------------------------------------------------------
// Transforms
// ---------------------------------------------------------------------------
export function mat4({ p = [0, 0, 0], r = [0, 0, 0], s = 1, order = 'XYZ' } = {}) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2], order));
  const sc = Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s);
  m.compose(new THREE.Vector3(...p), q, sc);
  return m;
}
/** Transform a geometry in place (position/normal) and return it. */
export function xf(geo, opts) {
  geo.applyMatrix4(opts instanceof THREE.Matrix4 ? opts : mat4(opts));
  return geo;
}
/** Orient geometry so its +Y axis points along dir, then move to pos. */
export function alignY(geo, from, to) {
  const a = from instanceof THREE.Vector3 ? from : V3(...from);
  const b = to instanceof THREE.Vector3 ? to : V3(...to);
  const dir = b.clone().sub(a);
  const len = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), dir.normalize());
  const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, V3(1, 1, 1));
  geo.applyMatrix4(m);
  return { geo, len };
}

// ---------------------------------------------------------------------------
// Surfaces
// ---------------------------------------------------------------------------

/**
 * Triangulate a grid of rows (each an array of Vector3 of equal length).
 * Rows run along v, columns along u. With wrap=true the columns close into a ring.
 * Winding is chosen so that (du x dv) is the outward normal.
 */
export function gridSurface(rows, { wrap = true, flip = false, capStart = false, capEnd = false } = {}) {
  const nv = rows.length;
  const nu = rows[0].length;
  const pos = [];
  for (const row of rows) for (const p of row) pos.push(p.x, p.y, p.z);
  const idx = [];
  const fuv = [];
  const cols = wrap ? nu : nu - 1;
  for (let i = 0; i < nv - 1; i++) {
    for (let j = 0; j < cols; j++) {
      const j1 = (j + 1) % nu;
      const a = i * nu + j;
      const b = i * nu + j1;
      const c = (i + 1) * nu + j;
      const d = (i + 1) * nu + j1;
      const u = (j + 0.5) / cols;
      const v = (i + 0.5) / (nv - 1);
      if (flip) {
        idx.push(a, c, b, b, c, d);
      } else {
        idx.push(a, b, c, b, d, c);
      }
      fuv.push(u, v, u, v);
    }
  }
  const addCap = (ring, atEnd) => {
    const centre = new THREE.Vector3();
    for (const p of ring) centre.add(p);
    centre.multiplyScalar(1 / ring.length);
    const ci = pos.length / 3;
    pos.push(centre.x, centre.y, centre.z);
    const base = atEnd ? (nv - 1) * nu : 0;
    for (let j = 0; j < nu; j++) {
      const j1 = (j + 1) % nu;
      let tri = atEnd ? [ci, base + j, base + j1] : [ci, base + j1, base + j];
      if (flip) tri = [tri[0], tri[2], tri[1]];
      idx.push(...tri);
      fuv.push((j + 0.5) / nu, atEnd ? 1.001 : -0.001);
    }
  };
  if (capStart) addCap(rows[0], false);
  if (capEnd) addCap(rows[nv - 1], true);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.userData.faceUV = fuv;
  return finishSmooth(g);
}

/** Weld coincident vertices (keeps triangle order) and compute smooth normals. */
export function finishSmooth(g) {
  const fuv = g.userData.faceUV;
  const pos = g.getAttribute('position');
  const onlyPos = new THREE.BufferGeometry();
  onlyPos.setAttribute('position', pos);
  if (g.index) onlyPos.setIndex(g.index);
  const merged = mergeVertices(onlyPos, 1e-6);
  merged.computeVertexNormals();
  merged.userData.faceUV = fuv;
  return merged;
}

function superCos(t, n) {
  const c = Math.cos(t);
  return Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
}
function superSin(t, n) {
  const s = Math.sin(t);
  return Math.sign(s) * Math.pow(Math.abs(s), 2 / n);
}

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

/**
 * Interpolate keyed sections with Catmull-Rom. Each key: { c:[x,y,z], rx, rz, n?, ox?, oz? }
 * rx = half-width along the side axis, rz = half-depth along the front axis,
 * ox/oz = offset of the section centre along side/front (lets a profile bulge forward).
 */
export function sampleSections(keys, steps = 6) {
  const out = [];
  const get = (i) => keys[clamp(i, 0, keys.length - 1)];
  const fields = ['rx', 'rz', 'n', 'ox', 'oz', 'tw'];
  for (let i = 0; i < keys.length - 1; i++) {
    const k0 = get(i - 1);
    const k1 = get(i);
    const k2 = get(i + 1);
    const k3 = get(i + 2);
    const st = keys[i].steps ?? steps;
    for (let s = 0; s < st; s++) {
      const t = s / st;
      const c = [0, 1, 2].map((a) => catmull(k0.c[a], k1.c[a], k2.c[a], k3.c[a], t));
      const sec = { c, t: i + t };
      for (const f of fields) {
        const d = f === 'n' ? 2 : 0;
        sec[f] = catmull(k0[f] ?? d, k1[f] ?? d, k2[f] ?? d, k3[f] ?? d, t);
      }
      out.push(sec);
    }
  }
  const last = keys[keys.length - 1];
  out.push({ c: [...last.c], t: keys.length - 1, rx: last.rx, rz: last.rz, n: last.n ?? 2, ox: last.ox ?? 0, oz: last.oz ?? 0, tw: last.tw ?? 0 });
  const total = keys.length - 1;
  for (const s of out) s.v = s.t / total;
  return out;
}

/**
 * Loft a closed tube through keyed sections.
 * opts.seg: radial segments, opts.steps: samples per key span,
 * opts.front: hint vector for the section's front axis (default -Z),
 * opts.disp(theta, v, sec) -> radius multiplier, opts.caps: [start, end] booleans or 'dome'.
 * theta = 0 points to the side axis (+X for a vertical tube), PI/2 to the front.
 */
export function loft(keys, opts = {}) {
  const seg = opts.seg ?? 24;
  const secs = sampleSections(keys, opts.steps ?? 6);
  const front = opts.front ? V3(...opts.front) : V3(0, 0, -1);
  const rows = [];
  const centres = secs.map((s) => V3(...s.c));
  let prevS = null;
  for (let i = 0; i < secs.length; i++) {
    const s = secs[i];
    const a = centres[Math.max(0, i - 1)];
    const b = centres[Math.min(secs.length - 1, i + 1)];
    const T = b.clone().sub(a).normalize();
    let F = front.clone().sub(T.clone().multiplyScalar(front.dot(T)));
    if (F.lengthSq() < 1e-8) F = prevS ? V3().crossVectors(T, prevS) : V3(1, 0, 0);
    F.normalize();
    const S = V3().crossVectors(F, T).normalize();
    const Fo = V3().crossVectors(T, S).normalize();
    prevS = S;
    const row = [];
    for (let j = 0; j < seg; j++) {
      const th = (j / seg) * TAU + (s.tw || 0);
      const k = opts.disp ? opts.disp(th, s.v, s, i) : 1;
      const x = s.rx * superCos(th, s.n) * k + (s.ox || 0);
      const z = s.rz * superSin(th, s.n) * k + (s.oz || 0);
      row.push(centres[i].clone().addScaledVector(S, x).addScaledVector(Fo, z));
    }
    rows.push(row);
  }
  // Domed caps: append shrinking rings.
  const dome = (atEnd) => {
    const n = opts.domeSteps ?? 4;
    const i = atEnd ? secs.length - 1 : 0;
    const ring = rows[i];
    const c = centres[i];
    const other = centres[atEnd ? i - 1 : 1];
    const T = c.clone().sub(other).normalize();
    const depth = opts.domeDepth ?? Math.min(secs[i].rx, secs[i].rz) * (opts.domeScale ?? 1);
    const extra = [];
    for (let k = 1; k <= n; k++) {
      const phi = (k / (n + 0.35)) * (Math.PI / 2);
      const sc = Math.cos(phi);
      const off = Math.sin(phi) * depth;
      extra.push(ring.map((p) => c.clone().add(p.clone().sub(c).multiplyScalar(sc)).addScaledVector(T, off)));
    }
    return extra;
  };
  const caps = opts.caps ?? [true, true];
  if (caps[0] === 'dome') rows.unshift(...dome(false).reverse());
  if (caps[1] === 'dome') rows.push(...dome(true));
  return gridSurface(rows, { wrap: true, capStart: !!caps[0], capEnd: !!caps[1], flip: !!opts.flip });
}

/**
 * Deformable ellipsoid. opts.disp(dir:Vector3 unit, u, v) -> radius multiplier.
 * opts.n: superellipsoid exponent (2 = sphere, larger = boxier).
 */
export function blob(rx, ry, rz, opts = {}) {
  const nu = opts.seg ?? 28;
  const nv = opts.rings ?? 18;
  const n = opts.n ?? 2;
  const rows = [];
  for (let i = 0; i <= nv; i++) {
    const v = i / nv;
    const phi = -Math.PI / 2 + v * Math.PI;
    const row = [];
    for (let j = 0; j < nu; j++) {
      const th = (j / nu) * TAU;
      const cp = superCos(phi, n);
      const dir = V3(superCos(th, n) * cp, superSin(phi, n), -superSin(th, n) * cp);
      const k = opts.disp ? opts.disp(dir.clone().normalize(), j / nu, v) : 1;
      row.push(V3(dir.x * rx * k, dir.y * ry * k, dir.z * rz * k));
    }
    rows.push(row);
  }
  const g = gridSurface(rows, { wrap: true });
  if (opts.at) xf(g, { p: opts.at });
  return g;
}

export function box(w, h, d, r = 0.01, seg = 2) {
  if (r <= 0) return new THREE.BoxGeometry(w, h, d);
  return new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
}
export function sphere(r, seg = 16, rings = 12) {
  return new THREE.SphereGeometry(r, seg, rings);
}
export function cyl(rt, rb, h, seg = 16, open = false) {
  return new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
}
export function torus(R, r, rs = 10, ts = 24, arc = TAU) {
  return new THREE.TorusGeometry(R, r, rs, ts, arc);
}
export function cone(r, h, seg = 8) {
  return new THREE.ConeGeometry(r, h, seg, 1);
}
/** Cylinder between two points. */
export function rod(a, b, r, seg = 10, rEnd = r) {
  const A = V3(...a);
  const B = V3(...b);
  const g = cyl(rEnd, r, A.distanceTo(B), seg);
  alignY(g, A, B);
  return g;
}
/** Tube through points with optional radius function r(t). */
export function tube(points, r, opts = {}) {
  const pts = points.map((p) => V3(...p));
  const curve = new THREE.CatmullRomCurve3(pts, !!opts.closed, 'catmullrom', opts.tension ?? 0.5);
  const n = opts.samples ?? Math.max(8, points.length * 6);
  const keys = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = curve.getPoint(t);
    const rr = typeof r === 'function' ? r(t) : r;
    keys.push({ c: [p.x, p.y, p.z], rx: rr, rz: typeof opts.rz === 'function' ? opts.rz(t) : opts.rz ?? rr, n: opts.n ?? 2, steps: 1 });
  }
  return loft(keys, { seg: opts.seg ?? 10, steps: 1, front: opts.front, caps: opts.caps ?? [true, true], disp: opts.disp });
}
export function lathe(profile, seg = 24) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, seg);
  return finishSmooth(g);
}
/** Extrude a 2D polygon (XY plane) along +Z, centred on z=0. */
export function extrude(points, depth, opts = {}) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  if (opts.holes) {
    for (const h of opts.holes) shape.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  }
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: opts.bevel !== false,
    bevelThickness: opts.bevelT ?? Math.min(depth * 0.4, 0.006),
    bevelSize: opts.bevelS ?? Math.min(depth * 0.4, 0.006),
    bevelSegments: opts.bevelSeg ?? 1,
    curveSegments: opts.curveSeg ?? 6,
  });
  g.translate(0, 0, -depth / 2);
  g.deleteAttribute('uv');
  return g.toNonIndexed();
}
/** Points of a regular polygon / star. */
export function star(n, rOut, rIn, rot = 0) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? rIn : rOut;
    const a = rot + (i / (n * 2)) * TAU;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}
export function circlePts(r, n = 16, cx = 0, cy = 0) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

/**
 * Bend a thin flat strip (built in XZ) to follow a surface: maps each vertex through fn(x, y, z) -> Vector3.
 */
export function warp(geo, fn) {
  const p = geo.getAttribute('position');
  const v = V3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i), p.getY(i), p.getZ(i));
    const o = fn(v.clone());
    p.setXYZ(i, o.x, o.y, o.z);
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------------------
// Model: per-slot triangle soup with per-face colour
// ---------------------------------------------------------------------------
export const SLOTS = ['mat_primary', 'mat_secondary', 'mat_accent', 'mat_dark', 'mat_emissive', 'mat_metal', 'mat_white', 'mat_detail'];
const SLOT_ALIASES = {
  primary: 'mat_primary',
  secondary: 'mat_secondary',
  accent: 'mat_accent',
  dark: 'mat_dark',
  emissive: 'mat_emissive',
  glow: 'mat_emissive',
  metal: 'mat_metal',
  white: 'mat_white',
  detail: 'mat_detail',
};
export const slotName = (s) => SLOT_ALIASES[s] || s;

export class Model {
  constructor(name) {
    this.name = name;
    this.buckets = new Map();
    this.triCount = 0;
    /** Baked ambient occlusion multiplied into vertex colours at compile(). Set to false/0 to skip. */
    this.ao = { strength: 0.75, radius: 0.1, rays: 28 };
    /**
     * Optional rig (src/render/anim/vehicleRigs.js): bone names, and the bone the next add()s are skinned to.
     * `bone` is a name or fn(p: Vector3) -> [[name, w], [name, w]?]. Written to the glb as _SKIN (j0, j1, w0, w1).
     */
    this.bones = null;
    this.bone = null;
  }

  _skinOf(p, spec) {
    const s = spec ?? this.bone ?? this.bones[0];
    const ws = typeof s === 'function' ? s(p) : [[s, 1]];
    const j0 = this.bones.indexOf(ws[0][0]);
    if (j0 < 0) throw new Error(`${this.name}: unknown bone ${ws[0][0]}`);
    const j1 = ws[1] ? this.bones.indexOf(ws[1][0]) : j0;
    const w0 = Math.round(Math.max(0, Math.min(1, ws[0][1])) * 255);
    return [j0, j1 < 0 ? j0 : j1, w0, 255 - w0];
  }

  /**
   * Add geometry.
   * slot: material slot ('primary' ... 'detail'), color: hex or linear rgb.
   * opts.paint(ctx) -> [slot, color] | null to override per face. ctx = { p, n, u, v, x,y,z }
   * opts.mirror: also add a copy mirrored across X=0.
   * opts.flat: flat shading.
   * opts.at: transform (mat4 opts) applied before painting.
   */
  add(geo, slot, color, opts = {}) {
    if (!geo) return this;
    let g = geo;
    if (opts.at) g = xf(g, opts.at);
    const fuv = g.userData?.faceUV;
    if (opts.flat) {
      g = g.index ? g.toNonIndexed() : g;
      g.deleteAttribute('normal');
      g.computeVertexNormals();
    } else if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    const pos = g.getAttribute('position');
    const nrm = g.getAttribute('normal');
    const index = g.index ? g.index.array : null;
    const nTri = index ? index.length / 3 : pos.count / 3;
    const passes = opts.mirror ? [1, -1] : [1];
    const P = [V3(), V3(), V3()];
    const N = [V3(), V3(), V3()];
    const ctx = { p: V3(), n: V3(), u: 0, v: 0, face: 0, mirrored: false };
    for (const sx of passes) {
      for (let f = 0; f < nTri; f++) {
        for (let k = 0; k < 3; k++) {
          const vi = index ? index[f * 3 + k] : f * 3 + k;
          P[k].set(pos.getX(vi) * sx, pos.getY(vi), pos.getZ(vi));
          N[k].set(nrm.getX(vi) * sx, nrm.getY(vi), nrm.getZ(vi));
        }
        let s = slotName(slot);
        let c = color;
        if (opts.paint) {
          ctx.p.copy(P[0]).add(P[1]).add(P[2]).multiplyScalar(1 / 3);
          ctx.n.copy(N[0]).add(N[1]).add(N[2]).normalize();
          ctx.u = fuv ? fuv[f * 2] : 0;
          ctx.v = fuv ? fuv[f * 2 + 1] : 0;
          ctx.face = f;
          ctx.mirrored = sx < 0;
          const r = opts.paint(ctx);
          if (r) {
            if (r[0]) s = slotName(r[0]);
            if (r[1]) c = r[1];
          }
        }
        const rgb = col(c);
        const order = sx < 0 ? [0, 2, 1] : [0, 1, 2];
        const b = this._bucket(s);
        for (const k of order) {
          b.pos.push(P[k].x, P[k].y, P[k].z);
          b.nrm.push(N[k].x, N[k].y, N[k].z);
          b.col.push(rgb[0], rgb[1], rgb[2]);
          if (this.bones) b.skin.push(...this._skinOf(P[k], opts.bone));
        }
        this.triCount++;
      }
    }
    return this;
  }

  _bucket(slot) {
    if (!SLOTS.includes(slot)) throw new Error(`Unknown slot ${slot}`);
    if (!this.buckets.has(slot)) this.buckets.set(slot, { pos: [], nrm: [], col: [], skin: [] });
    return this.buckets.get(slot);
  }

  /** Merge another model's buckets in (optionally transformed). */
  merge(other, at) {
    const m = at ? mat4(at) : null;
    const nm = m ? new THREE.Matrix3().getNormalMatrix(m) : null;
    const v = V3();
    for (const [slot, b] of other.buckets) {
      const dst = this._bucket(slot);
      for (let i = 0; i < b.pos.length; i += 3) {
        v.set(b.pos[i], b.pos[i + 1], b.pos[i + 2]);
        if (m) v.applyMatrix4(m);
        dst.pos.push(v.x, v.y, v.z);
        v.set(b.nrm[i], b.nrm[i + 1], b.nrm[i + 2]);
        if (nm) v.applyMatrix3(nm).normalize();
        dst.nrm.push(v.x, v.y, v.z);
        dst.col.push(b.col[i], b.col[i + 1], b.col[i + 2]);
        if (this.bones) {
          v.set(dst.pos[dst.pos.length - 3], dst.pos[dst.pos.length - 2], dst.pos[dst.pos.length - 1]);
          dst.skin.push(...this._skinOf(v));
        }
      }
    }
    this.triCount += other.triCount;
    return this;
  }

  /** Weld identical vertices and return indexed per-slot buffers. */
  compile() {
    const out = [];
    for (const slot of SLOTS) {
      const b = this.buckets.get(slot);
      if (!b || b.pos.length === 0) continue;
      const map = new Map();
      const pos = [];
      const nrm = [];
      const colr = [];
      const skin = [];
      const idx = [];
      const n = b.pos.length / 3;
      const rigged = b.skin && b.skin.length === n * 4;
      for (let i = 0; i < n; i++) {
        const px = b.pos[i * 3], py = b.pos[i * 3 + 1], pz = b.pos[i * 3 + 2];
        const nx = b.nrm[i * 3], ny = b.nrm[i * 3 + 1], nz = b.nrm[i * 3 + 2];
        const cr = b.col[i * 3], cg = b.col[i * 3 + 1], cb = b.col[i * 3 + 2];
        let key = `${Math.round(px * 1e5)},${Math.round(py * 1e5)},${Math.round(pz * 1e5)},${Math.round(nx * 127)},${Math.round(ny * 127)},${Math.round(nz * 127)},${Math.round(cr * 4000)},${Math.round(cg * 4000)},${Math.round(cb * 4000)}`;
        if (rigged) key += `,${b.skin[i * 4]},${b.skin[i * 4 + 1]},${b.skin[i * 4 + 2]}`;
        let id = map.get(key);
        if (id === undefined) {
          id = pos.length / 3;
          map.set(key, id);
          pos.push(px, py, pz);
          const l = Math.hypot(nx, ny, nz) || 1;
          nrm.push(nx / l, ny / l, nz / l);
          colr.push(cr, cg, cb);
          if (rigged) skin.push(b.skin[i * 4], b.skin[i * 4 + 1], b.skin[i * 4 + 2], b.skin[i * 4 + 3]);
        }
        idx.push(id);
      }
      out.push({ slot, positions: pos, normals: nrm, colors: colr, indices: idx, ...(rigged ? { skin, bones: this.bones } : {}) });
    }
    if (this.ao && this.ao.strength > 0) bakeAO(out, this.ao);
    return out;
  }
}

/**
 * Bake ambient occlusion into vertex colours. Voxelises every triangle of the piece
 * (all slots) into a 7 mm occupancy grid, then marches a cosine-weighted hemisphere of
 * rays from each vertex. Gives cheap contact shadows in creases, under collars, between
 * straps and the garment, etc. Emissive slots are left untouched.
 */
export function bakeAO(prims, { strength = 0.75, radius = 0.1, rays = 28, cell = 0.007, skip = 0.014 } = {}) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const p of prims) for (let i = 0; i < p.positions.length; i += 3) for (let k = 0; k < 3; k++) {
    min[k] = Math.min(min[k], p.positions[i + k]); max[k] = Math.max(max[k], p.positions[i + k]);
  }
  for (let k = 0; k < 3; k++) { min[k] -= radius + cell; max[k] += radius + cell; }
  const dim = [0, 1, 2].map((k) => Math.ceil((max[k] - min[k]) / cell) + 1);
  if (dim[0] * dim[1] * dim[2] > 60e6) return; // too big (shouldn't happen for a single piece)
  const grid = new Uint8Array(dim[0] * dim[1] * dim[2]);
  const mark = (x, y, z) => {
    const i = Math.floor((x - min[0]) / cell), j = Math.floor((y - min[1]) / cell), k = Math.floor((z - min[2]) / cell);
    grid[(k * dim[1] + j) * dim[0] + i] = 1;
  };
  for (const p of prims) {
    const P = p.positions, I = p.indices;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const e1 = Math.hypot(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]);
      const e2 = Math.hypot(P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]);
      const n = Math.max(1, Math.ceil(Math.max(e1, e2) / (cell * 0.7)));
      for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
        const fu = u / n, fv = v / n, fw = 1 - fu - fv;
        mark(P[a] * fw + P[b] * fu + P[c] * fv, P[a + 1] * fw + P[b + 1] * fu + P[c + 1] * fv, P[a + 2] * fw + P[b + 2] * fu + P[c + 2] * fv);
      }
    }
  }
  const occ = (x, y, z) => {
    const i = Math.floor((x - min[0]) / cell), j = Math.floor((y - min[1]) / cell), k = Math.floor((z - min[2]) / cell);
    if (i < 0 || j < 0 || k < 0 || i >= dim[0] || j >= dim[1] || k >= dim[2]) return 0;
    return grid[(k * dim[1] + j) * dim[0] + i];
  };
  // Fixed cosine-weighted hemisphere directions (Fibonacci), rotated onto each normal.
  const dirs = [];
  for (let r = 0; r < rays; r++) {
    const u = (r + 0.5) / rays, phi = r * 2.399963;
    const s = Math.sqrt(u);
    dirs.push([Math.cos(phi) * s, Math.sin(phi) * s, Math.sqrt(1 - u)]);
  }
  const step = cell * 0.9;
  for (const p of prims) {
    if (p.slot === 'mat_emissive') continue;
    const P = p.positions, N = p.normals, C = p.colors;
    for (let i = 0; i < P.length; i += 3) {
      const nx = N[i], ny = N[i + 1], nz = N[i + 2];
      // tangent frame
      const ax = Math.abs(nx) < 0.9 ? [1, 0, 0] : [0, 1, 0];
      let tx = ny * ax[2] - nz * ax[1], ty = nz * ax[0] - nx * ax[2], tz = nx * ax[1] - ny * ax[0];
      const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
      let blocked = 0;
      for (const d of dirs) {
        const dx = tx * d[0] + bx * d[1] + nx * d[2], dy = ty * d[0] + by * d[1] + ny * d[2], dz = tz * d[0] + bz * d[1] + nz * d[2];
        for (let t = skip; t < radius; t += step) {
          if (occ(P[i] + dx * t, P[i + 1] + dy * t, P[i + 2] + dz * t)) { blocked += 1 - (t / radius) * 0.6; break; }
        }
      }
      const ao = 1 - strength * Math.min(1, blocked / rays * 1.25);
      C[i] *= ao; C[i + 1] *= ao; C[i + 2] *= ao;
    }
  }
}

/** Flip triangles so a closed surface has a positive signed volume (outward normals). */
export function orientOutward(geo) {
  const p = geo.getAttribute('position');
  const idx = geo.index.array;
  let vol = 0;
  const a = V3(), b = V3(), c = V3();
  for (let i = 0; i < idx.length; i += 3) {
    a.fromBufferAttribute(p, idx[i]);
    b.fromBufferAttribute(p, idx[i + 1]);
    c.fromBufferAttribute(p, idx[i + 2]);
    vol += a.dot(V3().crossVectors(b, c));
  }
  if (vol < 0) {
    for (let i = 0; i < idx.length; i += 3) {
      const t = idx[i + 1];
      idx[i + 1] = idx[i + 2];
      idx[i + 2] = t;
    }
    geo.index.needsUpdate = true;
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Flat board/ski style slab running along Z.
 * hw(z): half width, yc(z): centre height, th(z): thickness. Rounded side edges, rounded tips.
 */
export function slab({ z0, z1, hw, yc, th, nz = 80, nx = 8, nxBottom = 4, edge = 3, tipR = 0.08 }) {
  const rows = [];
  for (let i = 0; i <= nz; i++) {
    const z = lerp(z0, z1, i / nz);
    const dEnd = Math.min(z - z0, z1 - z);
    const tipK = dEnd < tipR ? Math.sqrt(Math.max(0, 1 - Math.pow((tipR - dEnd) / tipR, 2))) : 1;
    const w = Math.max(0.002, hw(z) * Math.max(tipK, 0.02));
    const y = yc(z);
    const t = th(z) * 0.5;
    const r = Math.min(t, w * 0.5);
    const row = [];
    const inner = w - r;
    for (let k = 0; k <= nx; k++) row.push(V3(lerp(inner, -inner, k / nx), y + t, z));
    for (let k = 1; k < edge; k++) {
      const a = Math.PI / 2 + (k / edge) * Math.PI;
      row.push(V3(-inner + Math.cos(a) * r, y + Math.sin(a) * t, z));
    }
    for (let k = 0; k <= nxBottom; k++) row.push(V3(lerp(-inner, inner, k / nxBottom), y - t, z));
    for (let k = 1; k < edge; k++) {
      const a = -Math.PI / 2 + (k / edge) * Math.PI;
      row.push(V3(inner + Math.cos(a) * r, y + Math.sin(a) * t, z));
    }
    rows.push(row);
  }
  const g = gridSurface(rows, { wrap: true, capStart: true, capEnd: true });
  return orientOutward(g);
}

/**
 * Continuous evaluator of a loft's surface (ignores disp). at(y, ang, out) -> { p, n }
 * where ang is the world angle around the loft axis (0 = -Z front, +PI/2 = +X).
 * Works for lofts that run mostly vertically (torso, legs, sleeves). For sleeves pass byT=true
 * and use at(t, ang, out) with t in [0,1] along the path.
 */
export function surfaceOf(keys, { front = [0, 0, -1], steps = 24, byT = false } = {}) {
  const secs = sampleSections(keys, steps);
  const F0 = V3(...front);
  const frames = secs.map((s, i) => {
    const a = V3(...secs[Math.max(0, i - 1)].c);
    const b = V3(...secs[Math.min(secs.length - 1, i + 1)].c);
    const T = b.sub(a).normalize();
    const F = F0.clone().sub(T.clone().multiplyScalar(F0.dot(T))).normalize();
    const S = V3().crossVectors(F, T).normalize();
    const Fo = V3().crossVectors(T, S).normalize();
    return { c: V3(...s.c), T, S, Fo, s };
  });
  const find = (q) => {
    // returns index i and fraction f between sections i and i+1
    if (byT) {
      const x = clamp(q, 0, 1) * (frames.length - 1);
      const i = Math.min(frames.length - 2, Math.floor(x));
      return [i, x - i];
    }
    for (let i = 0; i < frames.length - 1; i++) {
      const y0 = frames[i].c.y;
      const y1 = frames[i + 1].c.y;
      if ((q - y0) * (q - y1) <= 0 && y0 !== y1) return [i, (q - y0) / (y1 - y0)];
    }
    const first = Math.abs(q - frames[0].c.y) < Math.abs(q - frames[frames.length - 1].c.y);
    return first ? [0, 0] : [frames.length - 2, 1];
  };
  const pointAt = (fr, ang, out) => {
    const dir = V3(Math.sin(ang), 0, -Math.cos(ang));
    // project the world direction into the section plane
    const xs = dir.dot(fr.S);
    const zf = dir.dot(fr.Fo);
    const th = Math.atan2(zf, xs);
    const n = fr.s.n ?? 2;
    const sc = Math.sign(Math.cos(th)) * Math.pow(Math.abs(Math.cos(th)), 2 / n);
    const ss = Math.sign(Math.sin(th)) * Math.pow(Math.abs(Math.sin(th)), 2 / n);
    const p = fr.c.clone().addScaledVector(fr.S, fr.s.rx * sc + (fr.s.ox || 0)).addScaledVector(fr.Fo, fr.s.rz * ss + (fr.s.oz || 0));
    // ellipse normal approximation
    const nrm = V3().addScaledVector(fr.S, Math.cos(th) / Math.max(fr.s.rx, 1e-4)).addScaledVector(fr.Fo, Math.sin(th) / Math.max(fr.s.rz, 1e-4)).normalize();
    return { p: p.addScaledVector(nrm, out), n: nrm };
  };
  return {
    at(q, ang, out = 0) {
      const [i, f] = find(q);
      const a = pointAt(frames[i], ang, out);
      const b = pointAt(frames[i + 1], ang, out);
      return { p: a.p.lerp(b.p, f), n: a.n.lerp(b.n, f).normalize() };
    },
  };
}

/**
 * Thin graphic ribbon lying on a surface: between q = lo(ang) and q = hi(ang) for ang in [a0, a1].
 * Produces a crisp-edged band (e.g. zig-zag stripes) slightly above the surface.
 */
export function ribbon(surf, { a0 = -Math.PI, a1 = Math.PI, lo, hi, nu = 180, nv = 2, out = 0.004 }) {
  const rows = [];
  for (let i = 0; i <= nv; i++) {
    const row = [];
    for (let j = 0; j <= nu; j++) {
      const a = lerp(a0, a1, j / nu);
      const q = lerp(lo(a), hi(a), i / nv);
      row.push(surf.at(q, a, out).p);
    }
    rows.push(row);
  }
  const g = gridSurface(rows, { wrap: false });
  // make sure the ribbon faces outward
  const mid = surf.at(lerp(lo((a0 + a1) / 2), hi((a0 + a1) / 2), 0.5), (a0 + a1) / 2, 0);
  const nrm = g.getAttribute('normal');
  const pos = g.getAttribute('position');
  let best = 0;
  let bd = Infinity;
  for (let i = 0; i < pos.count; i++) {
    const d = V3(pos.getX(i), pos.getY(i), pos.getZ(i)).distanceToSquared(mid.p);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  const nv3 = V3(nrm.getX(best), nrm.getY(best), nrm.getZ(best));
  if (nv3.dot(mid.n) < 0) {
    const idx = g.index.array;
    for (let i = 0; i < idx.length; i += 3) {
      const t = idx[i + 1];
      idx[i + 1] = idx[i + 2];
      idx[i + 2] = t;
    }
    g.computeVertexNormals();
  }
  return g;
}

/** General surface patch: map(u, v) -> [q, ang] on a surfaceOf() evaluator. */
export function patch(surf, map, { nu = 24, nv = 24, out = 0.004 } = {}) {
  const rows = [];
  for (let i = 0; i <= nv; i++) {
    const row = [];
    for (let j = 0; j <= nu; j++) {
      const [q, a] = map(j / nu, i / nv);
      row.push(surf.at(q, a, out).p);
    }
    rows.push(row);
  }
  const g = gridSurface(rows, { wrap: false });
  const [qm, am] = map(0.5, 0.5);
  const mid = surf.at(qm, am, out);
  const pos = g.getAttribute('position');
  const nrm = g.getAttribute('normal');
  let best = 0;
  let bd = Infinity;
  for (let i = 0; i < pos.count; i++) {
    const d = V3(pos.getX(i), pos.getY(i), pos.getZ(i)).distanceToSquared(mid.p);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  if (V3(nrm.getX(best), nrm.getY(best), nrm.getZ(best)).dot(mid.n) < 0) {
    const idx = g.index.array;
    for (let i = 0; i < idx.length; i += 3) {
      const t = idx[i + 1];
      idx[i + 1] = idx[i + 2];
      idx[i + 2] = t;
    }
    g.computeVertexNormals();
  }
  return g;
}
