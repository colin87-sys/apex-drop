// APEX DROP next — canyon kit (WS6): prop builders after the kit sheet (kit_canyon.jpg).
//
// Every builder writes world-space flat-faceted geometry into a MeshBuilder (mesh.js) and, when
// given one, the big opaque solids again into a shadow builder (shadow-only casters). Shapes:
//   boulder     chunky faceted rock (rust / ochre / plum) with a sprayed tag and loose chunks
//   block       cliff module: 2-4 stacked chamfered sandstone slabs, banded, tagged
//   spire       hoodoo: tapering bevelled tiers under a wider cap rock, crown tag + arrow
//   mesa        banded mesa (talus skirt, cream band, cap) with drips and a stencil chevron
//   shrub       round desert shrub: a dome of faceted olive leaf clumps, sometimes a paint splat
//   cactus      capsule saguaro (trunk + 0-2 arms) with a stencil bolt
//   flowers     small clump of faceted blossoms (pink / yellow / cream / lilac) on a green tuft
//   fence       wooden ranch fence run: posts, two rails, stickers, a chevron and drips
//   tower       water tower: banded tank, cone roof, braced legs, ladder, crown piece
//   arch        the natural rock arch set piece (stacked legs, voussoir lintel, big graffiti)
// Colour: a painted gradient per prop (light top, deep foot), lighter sun-facing facets and a
// small per-facet value jitter (hand-cut facets); tiers get hard colour bands.

import * as THREE from 'three';
import { CELL } from '../../course/atlas.js';
import {
  convexSolid,
  emitSolid,
  sprayDecal,
  chamferBoxPts,
  prismPts,
  blobPoly,
  boulderPts,
  transformPts,
} from './mesh.js';

const hex = (h) => new THREE.Color(h);

/** Rock palettes [light, body, deep]. */
export const ROCK = {
  rust: [hex(0xf08a4b), hex(0xd25a2c), hex(0x8e2f24)],
  ochre: [hex(0xffc45a), hex(0xf0952f), hex(0xb2581e)],
  plum: [hex(0xc0588e), hex(0x93356f), hex(0x5c1d52)],
  red: [hex(0xe86a44), hex(0xb9432a), hex(0x7a2424)],
  cream: [hex(0xfff0cf), hex(0xf2d7a6), hex(0xc99b74)],
};
export const PAINT = {
  cream: hex(0xfff3dc),
  white: hex(0xffffff),
  cyan: hex(0x22e6ff),
  yellow: hex(0xffd21f),
  pink: hex(0xff2e88),
  lime: hex(0xc6ff2e),
  orange: hex(0xff8a1f),
  plum: hex(0x5b2a70),
};
const GREEN = {
  shrub: [hex(0xd8d65a), hex(0x9aa635), hex(0x5a6a24)],
  sage: [hex(0xc2d07a), hex(0x8da255), hex(0x50663a)],
  cactus: [hex(0x9fe05a), hex(0x52a83c), hex(0x2a6a30)],
};
const WOOD = [hex(0xd08850), hex(0x9a5a32), hex(0x5e331e)];
const TANK = [hex(0xfff0d0), hex(0xead0a0), hex(0xb88f6c)];
const STEEL = [hex(0x9a7ab8), hex(0x6a4f8a), hex(0x3d2c58)];
const FLOWERS = [hex(0xff2e88), hex(0xffd21f), hex(0xfff3dc), hex(0xc58cff), hex(0xff7a2e)];

const _c = new THREE.Color();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const Y = new THREE.Vector3(0, 1, 0);

/** Deterministic per-facet jitter in [-1, 1]. */
function fj(fi, seed) {
  const x = Math.sin(fi * 12.9898 + seed * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

/**
 * Painted gradient colour function for a solid. pal [light, body, deep]; y0..y1 the prop's
 * height range. Sun-facing (up) facets get lighter, a per-facet value jitter breaks the facets.
 */
export function gradCol(pal, y0, y1, seed = 0, jit = 0.07, out = new THREE.Color()) {
  const [L, B, D] = pal;
  const span = Math.max(0.01, y1 - y0);
  return (q, n, fi) => {
    const t = Math.min(1, Math.max(0, (q.y - y0) / span));
    if (t < 0.5) out.copy(D).lerp(B, Math.pow(t / 0.5, 0.7));
    else out.copy(B).lerp(L, (t - 0.5) / 0.5);
    const up = Math.max(0, n.y);
    out.lerp(L, up * up * 0.45);
    const k = 1 + fj(fi, seed) * jit;
    out.r *= k;
    out.g *= k;
    out.b *= k;
    return out;
  };
}

const flat = (col) => () => col;

/** World matrix: position, yaw, uniform scale. */
function place(x, y, z, yaw, s = 1, out = _m) {
  _q.setFromAxisAngle(Y, yaw);
  _s.set(s, s, s);
  _p.set(x, y, z);
  return out.compose(_p, _q, _s);
}

function solidAt(pts, m) {
  return convexSolid(transformPts(pts, m));
}

/** Facing direction for decals: toward the trail centre and up the trail (toward riders). */
export function faceDir(side, out = new THREE.Vector3()) {
  // the cel key comes from behind-left (lighting/params KEY: az 105, elev 26): left-flank faces
  // turned to the trail sit in shade, so their tags lean toward the riders (+z) instead
  return side < 0 ? out.set(0.5, 0.2, 0.84).normalize() : out.set(-0.75, 0.18, 0.62).normalize();
}

// ---------------------------------------------------------------------------------------------

/**
 * Faceted boulder. p: ground point (Vector3), size: radius-ish metres, pal: ROCK entry,
 * tag: null or { cell, col, face (Vector3) }. Returns the main solid.
 */
export function boulder(mb, sh, R, p, size, pal, tag = null, chunks = 2, sink = 0.22) {
  const rx = size * (0.9 + R() * 0.35);
  const ry = size * (0.62 + R() * 0.3);
  const rz = size * (0.8 + R() * 0.3);
  const pts = boulderPts(rx, ry, rz, R, 12 + Math.floor(R() * 4), 0.3);
  const m = place(p.x, p.y + ry * (0.3 - sink), p.z, R() * 6.28);
  const main = solidAt(pts, m);
  if (!main) return null;
  const seed = R() * 100;
  emitSolid(mb, main, gradCol(pal, main.y0, main.y1, seed));
  if (sh) emitSolid(sh, main, flat(pal[1]));
  // loose chunks leaning on it
  const solids = [main];
  for (let k = 0; k < chunks; k++) {
    const a = R() * 6.28;
    const cs = size * (0.32 + R() * 0.25);
    const d = rx * (0.85 + R() * 0.25);
    const cp = boulderPts(cs * 1.1, cs * 0.8, cs, R, 9, 0.35);
    const cm = place(p.x + Math.cos(a) * d, p.y + cs * 0.12, p.z + Math.sin(a) * d, R() * 6.28);
    const ch = solidAt(cp, cm);
    if (!ch) continue;
    emitSolid(mb, ch, gradCol(pal, main.y0, main.y1, seed + k + 1));
    solids.push(ch);
  }
  if (tag) {
    const c = main.center.clone();
    c.y += ry * 0.12;
    const w = Math.min(rx, rz) * 1.25 * (tag.scale || 1);
    sprayDecal(mb, main, c, tag.face, Y, w, w, tag.cell, tag.col, 6);
  }
  return main;
}

/** Irregular sandstone slab: a chamfered box with heavy jitter and 2-3 corners knocked off. */
function slabPts(hx, hh, hz, R, size) {
  const pts = chamferBoxPts(hx, hh, hz, Math.min(hx, hh, hz) * (0.3 + R() * 0.2), R, size * 0.09);
  const cuts = 2 + Math.floor(R() * 2);
  for (let c = 0; c < cuts; c++) {
    const corner = Math.floor(R() * 8) * 3;
    const k = 0.55 + R() * 0.25;
    for (let j = 0; j < 3; j++) {
      const q = pts[corner + j];
      q.x *= k + (1 - k) * (j === 0 ? 1 : 0.3);
      q.y *= k + (1 - k) * (j === 1 ? 1 : 0.3);
      q.z *= k + (1 - k) * (j === 2 ? 1 : 0.3);
    }
  }
  return pts;
}

/**
 * Cliff module: 2-4 stacked chamfered sandstone slabs on a ground point, banded, embedded.
 * size ~ footprint half width. Returns { top } (world y of the top).
 */
export function block(mb, sh, R, p, size, side, opts = {}) {
  const tiers = 2 + Math.floor(R() * 3);
  const yaw = R() * 6.28;
  let y = p.y - size * 0.45; // embed into the slope
  const pals = [ROCK.red, ROCK.rust, ROCK.ochre, ROCK.plum];
  const seed = R() * 100;
  let hx = size * (0.9 + R() * 0.3);
  let hz = size * (0.7 + R() * 0.3);
  const solids = [];
  let ox = 0;
  let oz = 0;
  for (let t = 0; t < tiers; t++) {
    const hh = size * (0.32 + R() * 0.22);
    const pts = slabPts(hx, hh, hz, R, size);
    const m = place(p.x + ox, y + hh, p.z + oz, yaw + (R() - 0.5) * 0.35);
    const s = solidAt(pts, m);
    if (s) {
      const band = t === tiers - 2 && R() < 0.55;
      const pal = band ? ROCK.cream : pals[Math.floor(R() * (opts.plum ? 4 : 3))];
      emitSolid(mb, s, gradCol(pal, s.y0 - hh * 0.4, s.y1, seed + t, 0.08));
      if (sh) emitSolid(sh, s, flat(pal[1]));
      solids.push(s);
    }
    y += hh * 2 * 0.94;
    ox += (R() - 0.5) * size * 0.35;
    oz += (R() - 0.5) * size * 0.35;
    hx *= 0.72 + R() * 0.18;
    hz *= 0.72 + R() * 0.18;
  }
  if (opts.tag && solids.length) {
    const s = solids[Math.min(solids.length - 1, opts.tagTier ?? 1)];
    const w = Math.min(size * 1.25, 7);
    sprayDecal(mb, s, s.center, opts.tag.face, Y, w, w, opts.tag.cell, opts.tag.col, 7);
  }
  if (opts.tag2 && solids.length > 2) {
    const s = solids[solids.length - 1];
    const w = Math.min(size * 0.9, 5);
    sprayDecal(mb, s, s.center, opts.tag2.face, Y, w, w, opts.tag2.cell, opts.tag2.col, 6);
  }
  if (opts.drips && solids.length) {
    const s = solids[solids.length - 1];
    const c = s.center.clone();
    c.y = s.y1 - size * 0.32;
    sprayDecal(mb, s, c, faceDir(side), Y, size * 1.3, size * 0.65, CELL.DRIPS, opts.drips, 5);
  }
  return { top: y };
}

/** Hoodoo / rock spire: tapering tiers and a wider cap. height in metres. */
export function spire(mb, sh, R, p, height, width, side, tag = true) {
  const tiers = 4 + Math.floor(R() * 2);
  const seed = R() * 100;
  let y = p.y - width * 0.6;
  const tierH = (height + width * 0.6) / (tiers + 0.4);
  let r = width;
  const solids = [];
  const pals = [ROCK.red, ROCK.rust, ROCK.rust, ROCK.ochre];
  for (let t = 0; t < tiers; t++) {
    const last = t === tiers - 1;
    const poly = blobPoly(6 + Math.floor(R() * 3), r, r * (0.75 + R() * 0.25), R, 0.16, R() * 6.28);
    const r1 = last ? r * 1.35 : r * (0.8 + R() * 0.1);
    const h = last ? tierH * 0.55 : tierH;
    const pts = prismPts(poly, y, y + h, Math.min(r, h) * 0.22, last ? 0 : r - r1, last ? 0 : r * 0.05);
    for (const q of pts) {
      // cap rock overhangs: widen the last tier around the spire axis
      const k = last ? 1.35 : 1;
      q.x = p.x + q.x * k;
      q.z = p.z + q.z * k;
    }
    const s = convexSolid(pts);
    if (s) {
      const band = t === tiers - 2 && R() < 0.5;
      const pal = last ? ROCK.ochre : band ? ROCK.cream : pals[t % pals.length];
      emitSolid(mb, s, gradCol(pal, s.y0 - h * 0.5, s.y1, seed + t, 0.08));
      if (sh) emitSolid(sh, s, flat(pal[1]));
      solids.push(s);
    }
    y += h * 0.98;
    r = r1;
  }
  if (tag && solids.length > 2) {
    const f = faceDir(side);
    const s1 = solids[1];
    sprayDecal(mb, s1, s1.center, f, Y, width * 1.3, width * 1.3, CELL.CROWN, R() < 0.5 ? PAINT.cyan : PAINT.cream, 6);
    const s0 = solids[0];
    const c0 = s0.center.clone();
    c0.y = Math.max(c0.y, p.y + width * 0.35);
    sprayDecal(mb, s0, c0, f, Y, width * 1.5, width * 0.9, CELL.ARROW, R() < 0.5 ? PAINT.cream : PAINT.yellow, 6);
  }
}

/** Banded mesa. p: ground point (base), w: half width, h: height above p. */
export function mesa(mb, sh, R, p, w, h, side, decals = true) {
  const yaw = R() * 6.28;
  const seed = R() * 100;
  const k = 9;
  const poly = blobPoly(k, w, w * (0.45 + R() * 0.2), R, 0.12, yaw);
  const bands = [
    { f: 0.0, t: 0.34, pal: ROCK.red, scale: 1.25, flare: 0.25 },
    { f: 0.34, t: 0.5, pal: ROCK.rust, scale: 1.0, flare: 0.05 },
    { f: 0.5, t: 0.62, pal: ROCK.cream, scale: 0.97, flare: 0 },
    { f: 0.62, t: 1.0, pal: ROCK.rust, scale: 0.94, flare: 0 },
  ];
  const y0 = p.y - h * 0.15;
  const H = h * 1.15;
  const solids = [];
  bands.forEach((b, i) => {
    const pl = poly.map(([x, z]) => [p.x + x * b.scale, p.z + z * b.scale]);
    const last = i === bands.length - 1;
    const pts = prismPts(pl, y0 + H * b.f, y0 + H * b.t, last ? h * 0.05 : 0, last ? w * 0.02 : 0, w * b.flare);
    const s = convexSolid(pts);
    if (!s) return;
    emitSolid(mb, s, gradCol(b.pal, y0, y0 + H, seed + i, 0.06));
    if (sh) emitSolid(sh, s, flat(b.pal[1]));
    solids.push(s);
  });
  if (decals && solids.length === 4) {
    const f = faceDir(side);
    const top = solids[3];
    const c = top.center.clone();
    c.y = top.y1 - h * 0.08;
    sprayDecal(mb, top, c, f, Y, w * 0.9, h * 0.3, CELL.DRIPS, PAINT.yellow, 6, 0.3);
    const lo = solids[1];
    sprayDecal(mb, lo, lo.center, f, Y, h * 0.32, h * 0.2, CELL.CHEVRON2, PAINT.cream, 5, 0.3);
  }
}

/** Round desert shrub: a dome of leaf clumps. r: radius (m). */
export function shrub(mb, R, p, r, splat = null, pal = GREEN.shrub) {
  const n = 5 + Math.floor(R() * 3);
  const seed = R() * 100;
  const solids = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * 6.28 + R() * 0.6;
    const d = k === 0 ? 0 : r * (0.45 + R() * 0.25);
    const cr = r * (k === 0 ? 0.62 : 0.42 + R() * 0.12);
    // spiky leaf clump: a few points pulled out into tips
    const pts = boulderPts(cr, cr * 0.85, cr, R, 8, 0.2);
    for (let t = 0; t < 3; t++) {
      const q = pts[Math.floor(R() * 8)];
      q.multiplyScalar(1.35 + R() * 0.25);
    }
    const m = place(p.x + Math.cos(a) * d, p.y + cr * (k === 0 ? 0.75 : 0.45), p.z + Math.sin(a) * d, R() * 6.28);
    const s = solidAt(pts, m);
    if (!s) continue;
    emitSolid(mb, s, gradCol(pal, p.y - r * 0.1, p.y + r * 1.25, seed + k, 0.1));
    solids.push(s);
  }
  if (splat && solids.length) sprayDecal(mb, solids, new THREE.Vector3(p.x, p.y + r * 0.7, p.z), splat.face, Y, r * 1.1, r * 1.1, CELL.SPLAT, splat.col, 4, 0.03);
}

function capsulePts(r, h, k = 7) {
  const out = [];
  for (let i = 0; i < k; i++) {
    const t = (i / k) * Math.PI * 2;
    const x = Math.cos(t) * r;
    const z = Math.sin(t) * r;
    out.push(new THREE.Vector3(x, 0, z));
    out.push(new THREE.Vector3(x, h - r * 0.55, z));
    out.push(new THREE.Vector3(x * 0.62, h - r * 0.12, z * 0.62));
  }
  out.push(new THREE.Vector3(0, h, 0));
  return out;
}

/** Saguaro: trunk + up to two arms, stencil bolt. h: height (m). */
export function cactus(mb, R, p, h, face, decal = true) {
  const r = h * (0.13 + R() * 0.03);
  const seed = R() * 100;
  const yaw = R() * 6.28;
  const trunk = solidAt(capsulePts(r, h + r), place(p.x, p.y - r, p.z, yaw));
  const pal = GREEN.cactus;
  if (trunk) emitSolid(mb, trunk, gradCol(pal, p.y, p.y + h, seed, 0.06));
  const arms = Math.floor(R() * 3);
  for (let k = 0; k < arms; k++) {
    const sgn = k === 0 ? 1 : -1;
    const ar = r * 0.72;
    const ay = h * (0.35 + R() * 0.2);
    const ax = r + ar * 1.6;
    const c = Math.cos(yaw);
    const sn = Math.sin(yaw);
    // elbow (horizontal stub) and the upright arm
    const stub = solidAt(chamferBoxPts(ax * 0.55, ar * 0.85, ar * 0.85, ar * 0.3), place(p.x + c * sgn * ax * 0.5, p.y + ay, p.z - sn * sgn * ax * 0.5, yaw));
    if (stub) emitSolid(mb, stub, gradCol(pal, p.y, p.y + h, seed + 3, 0.06));
    const up = solidAt(capsulePts(ar, h * (0.28 + R() * 0.15)), place(p.x + c * sgn * ax, p.y + ay - ar * 0.6, p.z - sn * sgn * ax, yaw));
    if (up) emitSolid(mb, up, gradCol(pal, p.y, p.y + h, seed + 4 + k, 0.06));
  }
  // rock pad at the foot
  const pad = solidAt(boulderPts(r * 2.2, r * 0.8, r * 2.0, R, 9, 0.4), place(p.x, p.y, p.z, R() * 6.28));
  if (pad) emitSolid(mb, pad, gradCol(ROCK.ochre, p.y - r, p.y + r, seed + 9));
  if (decal && trunk) {
    const c = trunk.center.clone();
    c.y = p.y + h * 0.5;
    sprayDecal(mb, trunk, c, face, Y, r * 2.2, r * 3.0, CELL.BOLT, PAINT.cream, 5, 0.03);
  }
}

/** Flower clump: green tuft with faceted blossoms. */
export function flowers(mb, R, p, r) {
  const seed = R() * 100;
  const tuft = solidAt(boulderPts(r, r * 0.45, r, R, 8, 0.3), place(p.x, p.y + r * 0.1, p.z, R() * 6.28));
  if (tuft) emitSolid(mb, tuft, gradCol(GREEN.sage, p.y, p.y + r * 0.6, seed, 0.08));
  const n = 3 + Math.floor(R() * 4);
  const col = FLOWERS[Math.floor(R() * FLOWERS.length)];
  const col2 = FLOWERS[Math.floor(R() * FLOWERS.length)];
  for (let k = 0; k < n; k++) {
    const a = R() * 6.28;
    const d = r * R() * 0.8;
    const br = r * (0.2 + R() * 0.12);
    const pts = [];
    for (let i = 0; i < 5; i++) {
      const t = (i / 5) * 6.28 + a;
      pts.push(new THREE.Vector3(Math.cos(t) * br, 0, Math.sin(t) * br));
    }
    pts.push(new THREE.Vector3(0, br * 0.7, 0), new THREE.Vector3(0, -br * 0.5, 0));
    const s = solidAt(pts, place(p.x + Math.cos(a) * d, p.y + r * (0.55 + R() * 0.35), p.z + Math.sin(a) * d, R() * 6.28));
    if (s) emitSolid(mb, s, flat(k % 3 === 2 ? col2 : col), false);
  }
}

/**
 * Wooden ranch fence from a to b (world ground points, y from groundFn). posts every ~3.2 m.
 * groundFn(x, z) -> y. face: decal direction. Stickers on some posts.
 */
export function fence(mb, sh, R, a, b, groundFn, face, stickers = true) {
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  const n = Math.max(1, Math.round(len / 3.2));
  const yaw = Math.atan2(-(b.z - a.z), b.x - a.x); // local +x along the run
  const seed = R() * 100;
  const postH = 1.35;
  const posts = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const x = a.x + (b.x - a.x) * t;
    const z = a.z + (b.z - a.z) * t;
    const y = groundFn(x, z);
    posts.push(new THREE.Vector3(x, y, z));
    const tilt = (R() - 0.5) * 0.08;
    const s = solidAt(chamferBoxPts(0.16, (postH + 0.4) / 2, 0.16, 0.05, R, 0.015), place(x, y + (postH + 0.4) / 2 - 0.4, z, yaw + tilt));
    if (s) {
      emitSolid(mb, s, gradCol(WOOD, y - 0.2, y + postH, seed + k, 0.08));
      if (sh) emitSolid(sh, s, flat(WOOD[1]));
      if (stickers && R() < 0.45) {
        const cells = [CELL.XMARK, CELL.STARSTICKER, CELL.SMILEY, CELL.BURST, CELL.BOLT];
        const cell = cells[Math.floor(R() * cells.length)];
        const tint = cell === CELL.BURST ? PAINT.cream : cell === CELL.BOLT ? PAINT.pink : PAINT.white;
        const c = s.center.clone();
        c.y = y + postH * (0.55 + R() * 0.25);
        sprayDecal(mb, s, c, face, Y, 0.34, 0.34, cell, tint, 3, 0.02);
      }
    }
  }
  for (let k = 0; k < n; k++) {
    const p0 = posts[k];
    const p1 = posts[k + 1];
    const mx = (p0.x + p1.x) / 2;
    const mz = (p0.z + p1.z) / 2;
    const seg = Math.hypot(p1.x - p0.x, p1.z - p0.z);
    const dy = p1.y - p0.y;
    const pitch = Math.atan2(dy, seg);
    for (const [hy, th] of [
      [0.55, 0.11],
      [1.08, 0.12],
    ]) {
      const y = (p0.y + p1.y) / 2 + hy + (R() - 0.5) * 0.06;
      _q.setFromAxisAngle(Y, yaw);
      const qz = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), pitch + (R() - 0.5) * 0.04);
      _q.multiply(qz);
      const m = new THREE.Matrix4().compose(new THREE.Vector3(mx, y, mz), _q, new THREE.Vector3(1, 1, 1));
      const s = convexSolid(transformPts(chamferBoxPts(seg / 2 + 0.12, th, 0.06, 0.035), m));
      if (!s) continue;
      emitSolid(mb, s, gradCol(WOOD, y - 0.3, y + 0.3, seed + k * 2 + hy, 0.1));
      if (stickers && hy > 1 && R() < 0.3) sprayDecal(mb, s, s.center, face, Y, 1.0, 0.36, CELL.CHEVRON2, PAINT.yellow, 4, 0.02);
      else if (stickers && hy < 1 && R() < 0.25) sprayDecal(mb, s, s.center, face, Y, 0.9, 0.4, CELL.DRIPS, R() < 0.5 ? PAINT.cyan : PAINT.pink, 4, 0.02);
    }
  }
}

/** Water tower. p: ground point; groundFn for the legs. */
export function tower(mb, sh, R, p, groundFn, face) {
  const seed = R() * 100;
  const legR = 2.6;
  const tankY = p.y + 7.2;
  const tankR = 3.3;
  const tankH = 4.2;
  const yaw = R() * 6.28;
  // legs (slightly splayed) + cross braces
  for (let k = 0; k < 4; k++) {
    const a = yaw + Math.PI / 4 + (k * Math.PI) / 2;
    const fx = p.x + Math.cos(a) * legR * 1.15;
    const fz = p.z + Math.sin(a) * legR * 1.15;
    const tx = p.x + Math.cos(a) * legR * 0.85;
    const tz = p.z + Math.sin(a) * legR * 0.85;
    const fy = groundFn(fx, fz) - 0.6;
    const pts = [];
    for (const [x, y, z] of [
      [fx, fy, fz],
      [tx, tankY, tz],
    ])
      for (const [dx, dz] of [
        [-0.22, -0.22],
        [0.22, -0.22],
        [0.22, 0.22],
        [-0.22, 0.22],
      ])
        pts.push(new THREE.Vector3(x + dx, y, z + dz));
    const s = convexSolid(pts);
    if (s) {
      emitSolid(mb, s, gradCol(WOOD, fy, tankY, seed + k, 0.06));
      if (sh) emitSolid(sh, s, flat(WOOD[1]));
    }
  }
  for (let k = 0; k < 4; k++) {
    // braces: an X on each side
    const a0 = yaw + Math.PI / 4 + (k * Math.PI) / 2;
    const a1 = a0 + Math.PI / 2;
    for (const flip of [0, 1]) {
      const yA = p.y + (flip ? 1.2 : 6.2);
      const yB = p.y + (flip ? 6.2 : 1.2);
      const A = new THREE.Vector3(p.x + Math.cos(a0) * legR, yA, p.z + Math.sin(a0) * legR);
      const B = new THREE.Vector3(p.x + Math.cos(a1) * legR, yB, p.z + Math.sin(a1) * legR);
      const pts = [];
      for (const q of [A, B]) for (const [dx, dy, dz] of [[-0.1, -0.12, -0.1], [0.1, 0.12, 0.1], [0.1, -0.12, -0.1], [-0.1, 0.12, 0.1]]) pts.push(new THREE.Vector3(q.x + dx, q.y + dy, q.z + dz));
      const s = convexSolid(pts);
      if (s) emitSolid(mb, s, gradCol(WOOD, p.y, tankY, seed + 9, 0.06));
    }
  }
  // deck
  const deck = convexSolid(prismPts(blobPoly(10, tankR + 0.7, tankR + 0.7, R, 0.0, yaw).map(([x, z]) => [p.x + x, p.z + z]), tankY - 0.35, tankY, 0.08));
  if (deck) emitSolid(mb, deck, gradCol(WOOD, tankY - 1, tankY + 1, seed + 11, 0.05));
  // tank in three bands (cream / cream / steel hoop)
  const tankPoly = blobPoly(12, tankR, tankR, R, 0.0, yaw);
  const bands = [
    [0, 0.08, STEEL],
    [0.08, 0.5, TANK],
    [0.5, 0.58, STEEL],
    [0.58, 1, TANK],
  ];
  let tank = null;
  for (const [f, t, pal] of bands) {
    const ins = pal === STEEL ? -0.06 : 0;
    const poly = tankPoly.map(([x, z]) => [p.x + x * (1 - ins), p.z + z * (1 - ins)]);
    const s = convexSolid(prismPts(poly, tankY + tankH * f, tankY + tankH * t, 0));
    if (!s) continue;
    emitSolid(mb, s, gradCol(pal, tankY, tankY + tankH, seed + f * 10, 0.03));
    if (sh) emitSolid(sh, s, flat(pal[1]));
    if (t === 1) tank = s;
  }
  // cone roof
  const roofPts = [];
  for (const [x, z] of tankPoly) roofPts.push(new THREE.Vector3(p.x + x * 1.12, tankY + tankH, p.z + z * 1.12));
  roofPts.push(new THREE.Vector3(p.x, tankY + tankH + 2.0, p.z));
  const roof = convexSolid(roofPts);
  if (roof) {
    emitSolid(mb, roof, gradCol(ROCK.rust, tankY + tankH, tankY + tankH + 2, seed + 12, 0.04), false);
    if (sh) emitSolid(sh, roof, flat(ROCK.rust[1]), false);
  }
  // ladder on the trail side
  const la = Math.atan2(face.z, face.x);
  const lx = p.x + Math.cos(la) * (tankR + 0.2);
  const lz = p.z + Math.sin(la) * (tankR + 0.2);
  const px = -Math.sin(la) * 0.32;
  const pz = Math.cos(la) * 0.32;
  for (const sgn of [-1, 1]) {
    const pts = [];
    for (const [y, out] of [
      [p.y, 1.3],
      [tankY + tankH * 0.9, 0.2],
    ])
      for (const [dx, dz] of [[-0.05, -0.05], [0.05, -0.05], [0.05, 0.05], [-0.05, 0.05]])
        pts.push(new THREE.Vector3(lx + Math.cos(la) * out + sgn * px + dx, y, lz + Math.sin(la) * out + sgn * pz + dz));
    const s = convexSolid(pts);
    if (s) emitSolid(mb, s, flat(WOOD[2]));
  }
  for (let k = 1; k < 11; k++) {
    const t = k / 11;
    const y = p.y + (tankY + tankH * 0.9 - p.y) * t;
    const out = 1.3 + (0.2 - 1.3) * t;
    const cx = lx + Math.cos(la) * out;
    const cz = lz + Math.sin(la) * out;
    const pts = [];
    for (const sgn of [-1, 1]) for (const [dy, dd] of [[-0.035, -0.035], [0.035, 0.035], [-0.035, 0.035], [0.035, -0.035]]) pts.push(new THREE.Vector3(cx + sgn * px + Math.cos(la) * dd, y + dy, cz + sgn * pz + Math.sin(la) * dd));
    const s = convexSolid(pts);
    if (s) emitSolid(mb, s, flat(WOOD[1]));
  }
  if (tank) {
    const f = face.clone();
    f.y = 0;
    f.normalize();
    const side = new THREE.Vector3(-f.z, 0, f.x);
    const c = new THREE.Vector3(p.x, tankY + tankH * 0.72, p.z);
    sprayDecal(mb, tank, c.clone().addScaledVector(side, -0.9), f.clone().addScaledVector(side, -0.35), Y, 3.6, 2.6, CELL.CROWN, PAINT.pink, 7, 0.04);
    sprayDecal(mb, tank, c.clone().addScaledVector(side, 2.2), f.clone().addScaledVector(side, 0.9), Y, 2.0, 1.6, CELL.SPLAT, PAINT.cyan, 5, 0.04);
  }
}

/**
 * The natural rock arch set piece spanning the trail. L, Rt: ground points of the left and right
 * leg centres (world), top: world y of the lintel underside at the crown. f: decal facing.
 */
export function* rockArch(mb, sh, R, L, Rt, top, f) {
  const seed = 7.7;
  const legs = [];
  const legW = [6.6, 4.9];
  const legTop = [top - 5.5, top - 7.5];
  for (let li = 0; li < 2; li++) {
    const p = li ? Rt : L;
    let y = p.y - 26;
    let r = legW[li];
    const tiers = [];
    let k = 0;
    const tierH = (legTop[li] - y) / 5;
    while (y < legTop[li] - 0.1) {
      const h = Math.min(tierH * (0.85 + R() * 0.3), legTop[li] - y);
      const poly = blobPoly(7, r * 0.95, r * 0.8, R, 0.12, R() * 6.28).map(([x, z]) => [p.x + x, p.z + z]);
      const s = convexSolid(prismPts(poly, y, y + h, Math.min(1.2, h * 0.15), 0, 0));
      if (s) {
        const band = li === 0 && k === 3;
        const pal = band ? ROCK.cream : k % 2 ? ROCK.rust : ROCK.red;
        emitSolid(mb, s, gradCol(pal, p.y - 4, top + 6, seed + li * 10 + k, 0.07));
        if (sh) emitSolid(sh, s, flat(pal[1]));
        tiers.push(s);
      }
      y += h * 0.97;
      r *= 0.97 + R() * 0.08;
      k++;
      yield;
    }
    legs.push(tiers);
  }
  // lintel: voussoir blocks along a flat arc from leg top to leg top
  const n = 5;
  const blocks = [];
  const A = new THREE.Vector3(L.x, legTop[0] - 1, L.z);
  const B = new THREE.Vector3(Rt.x, legTop[1] - 1, Rt.z);
  const span = A.distanceTo(B);
  const dir = new THREE.Vector3().subVectors(B, A).setY(0).normalize();
  const yaw = Math.atan2(-dir.z, dir.x);
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n;
    const c = new THREE.Vector3().lerpVectors(A, B, t);
    const amp = top + 3.0 - ((legTop[0] + legTop[1]) / 2 - 1 + 2.4);
    c.y += 2.4 + Math.sin(t * Math.PI) * amp;
    const slope = (B.y - A.y) / span + ((amp * Math.PI) / span) * Math.cos(t * Math.PI);
    const hx = (span / n) * 0.62;
    const hy = 2.8 + R() * 0.5;
    const hz = 3.0 + R() * 0.4;
    const pts = chamferBoxPts(hx, hy, hz, 0.9, R, 0.3);
    _q.setFromAxisAngle(Y, yaw);
    const qz = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.atan(slope) + (R() - 0.5) * 0.12);
    _q.multiply(qz);
    const m = new THREE.Matrix4().compose(c, _q, new THREE.Vector3(1, 1, 1));
    const s = convexSolid(transformPts(pts, m));
    if (!s) continue;
    const pal = k === 2 ? ROCK.red : k % 2 ? ROCK.rust : ROCK.red;
    emitSolid(mb, s, gradCol(pal, top - 6, top + 14, seed + 40 + k, 0.08));
    blocks.push(s);
    yield;
  }
  // graffiti: hot pink bolt across the left voussoirs, cream stencil chevrons on the right ones,
  // crown + X on the left leg, crown on the right leg, a stencil arrow low on the right leg
  if (blocks.length === n) {
    const c1 = blocks[1].center.clone().lerp(blocks[2].center, 0.3);
    sprayDecal(mb, blocks.slice(0, 4), c1, f, Y, 10, 6.2, CELL.BOLT, PAINT.pink, 9, 0.08);
    yield;
    sprayDecal(mb, blocks.slice(2), blocks[3].center.clone().lerp(blocks[4].center, 0.25), f, Y, 8, 5.4, CELL.CHEVRON2, PAINT.cream, 8, 0.08);
    sprayDecal(mb, blocks, blocks[0].center, f, Y, 6, 4.4, CELL.DRIPS, PAINT.yellow, 6, 0.08);
  }
  yield;
  const lt = legs[0];
  if (lt.length > 4) {
    sprayDecal(mb, lt[4], lt[4].center, f, Y, 7, 6, CELL.CROWN, PAINT.cream, 7, 0.08);
    const c = lt[2].center.clone();
    sprayDecal(mb, lt.slice(1, 4), c, f, Y, 6, 6, CELL.STAR, PAINT.yellow, 6, 0.08);
  }
  yield;
  const rt = legs[1];
  if (rt.length > 4) {
    sprayDecal(mb, rt[3], rt[3].center, f, Y, 5.5, 4.6, CELL.CROWN, PAINT.yellow, 7, 0.08);
    sprayDecal(mb, rt[1], rt[1].center, f, Y, 6.5, 4.4, CELL.ARROW, PAINT.cream, 6, 0.08);
  }
  return { legs, blocks };
}
