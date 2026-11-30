// APEX DROP next — alpine set pieces (WS5): lodge / chalets, chairlift towers + stations +
// cables, snowcat. Built once per alpine instance into the kit's merged layers (lit + glow) with
// the course's chunky primitives and the shared graffiti atlas (course/atlas.js), so they cost no
// draw of their own. Kit sheet: plans/aaa-visual-overhaul/targets/graffiti-sheets/kit_snowpark.jpg
//
// Frames: each piece is built in a local frame (x right / toward the track for a left-flank
// piece, y up, z along the track pointing uphill, i.e. toward smaller s), made by frameAt().

import * as THREE from 'three';
import { CELL } from '../../course/atlas.js';
import { boxFaceDecal } from '../../course/decals.js';
import { bevelBox, box, cyl, cone, icosa } from '../../course/shapes.js';
import { basisAt, put } from '../../course/features.js';
import { KIT, hash3 } from './geo.js';

const _o = new THREE.Vector3();
const _r = new THREE.Matrix4();
const _m = new THREE.Matrix4();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();

/** Local frame at track (s, u), ground y, rotated by yaw about local y. */
export function frameAt(T, s, u, y, yaw = 0, out = new THREE.Matrix4()) {
  _o.set(T.centerX(s) + u, y, -s);
  basisAt(T, s, _o, out);
  if (yaw) out.multiply(_r.makeRotationY(yaw));
  return out;
}

/** Lowest visual ground over a rectangle in a frame (corners + centre). */
function footprintMin(height, T, s, u, halfS, halfU) {
  let y = height(s, u);
  for (const ds of [-halfS, 0, halfS]) for (const du of [-halfU, 0, halfU]) y = Math.min(y, height(s + ds, u + du));
  return y;
}

/** Thin box between two world points (cables, rails). */
function beam(part, a, b, t, col) {
  _z.subVectors(b, a);
  const len = _z.length();
  _z.normalize();
  _y.set(0, 1, 0);
  if (Math.abs(_z.y) > 0.95) _y.set(1, 0, 0);
  _x.crossVectors(_y, _z).normalize();
  _y.crossVectors(_z, _x);
  _m.makeBasis(_x, _y, _z);
  _m.setPosition((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  part.geo(box(t, t, len), _m, col);
}

// ---------------------------------------------------------------------------------------------
// Lodge / chalet

/**
 * Timber lodge on a stone plinth, gable roof with a thick snow load and icicles, glowing
 * windows, a deck with X-braced railing, umbrellas and a banner, tagged walls.
 * opts: { s, u, len (along s), dep (across), floors (1|2), yaw, side, seed }
 */
export function* buildLodge(parts, T, height, opts) {
  const { s, u, len, dep, floors = 2, side = -1, seed = 1 } = opts;
  const lit = parts.lit;
  const glow = parts.glow;
  const big = floors > 1;
  const halfL = len / 2;
  const halfD = dep / 2;
  const deckW = big ? 4.2 : 2.6;
  const yaw = side < 0 ? 0 : Math.PI;
  const base = footprintMin(height, T, s, u + side * -0.5, halfL + 1, halfD + deckW) - 0.3;
  const top = Math.max(height(s, u), height(s - halfL, u), height(s + halfL, u));
  const plinthH = Math.max(2.4, top - base + 1.6) + (big ? 0.6 : 0);
  const B = frameAt(T, s, u, base, yaw);
  const R = (k) => hash3(seed, k, 11);

  // stone plinth with chunky blocks on the visible faces
  put(lit, bevelBox(dep, plinthH, len, 0.25), B, 0, plinthH / 2, 0, KIT.stone);
  const rows = Math.max(2, Math.round(plinthH / 1.1));
  for (let r = 0; r < rows; r++) {
    yield;
    const y = plinthH - 0.55 - r * 1.1;
    if (y < 0.2) break;
    for (let k = 0; k < Math.ceil(len / 2.4); k++) {
      const z = -halfL + 1.1 + k * 2.4 + (r % 2) * 1.1;
      if (z > halfL - 0.6) continue;
      const w = 1.9 + 0.5 * R(r * 31 + k);
      put(lit, bevelBox(0.34, 0.86, Math.min(w, halfL - z + 0.9), 0.14), B, halfD + 0.05, y, z, R(r * 7 + k) > 0.5 ? KIT.stoneLight : KIT.stone);
    }
    for (let k = 0; k < Math.ceil(dep / 2.4); k++) {
      const x = -halfD + 1.1 + k * 2.4 + (r % 2) * 1.1;
      if (x > halfD - 0.6) continue;
      put(lit, bevelBox(Math.min(2.0, halfD - x + 0.9), 0.86, 0.34, 0.14), B, x, y, halfL + 0.05, R(r * 5 + k + 40) > 0.5 ? KIT.stoneLight : KIT.stoneDeep);
    }
  }
  // tags on the plinth: white stencil chevrons on the uphill end, pink drips on the front
  boxFaceDecal(lit, B, CELL.CHEVRON2, KIT.white, '+z', 0, plinthH / 2, 0, halfD, plinthH / 2, halfL + 0.25, Math.min(dep * 0.6, 5), Math.min(plinthH * 0.8, 2.6), 0, 0, 0.05);
  boxFaceDecal(lit, B, CELL.DRIPS, KIT.pink, '+x', 0, plinthH / 2, 0, halfD + 0.22, plinthH / 2, halfL, len * 0.55, 1.4, -len * 0.12, plinthH / 2 - 0.9, 0.06);

  // timber floors: stacked logs (two tones), set back a little from the plinth edge
  const floorH = 3.3;
  const wD = dep - 0.6;
  const wL = len - 0.6;
  let y0 = plinthH;
  for (let f = 0; f < floors; f++) {
    yield;
    const logs = 4;
    for (let k = 0; k < logs; k++) {
      const lh = floorH / logs;
      const inset = k % 2 ? 0.08 : 0;
      put(lit, bevelBox(wD - inset, lh + 0.02, wL - inset, 0.16), B, 0, y0 + lh * (k + 0.5), 0, k % 2 ? KIT.timberLight : KIT.timber);
    }
    // corner posts
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(lit, bevelBox(0.55, floorH, 0.55, 0.12), B, sx * (wD / 2), y0 + floorH / 2, sz * (wL / 2), KIT.timberDeep);
    // windows: front (+x) and uphill end (+z); glowing panes with dark frames and mullions
    const nf = big ? (f === 0 ? 4 : 3) : 2;
    for (let k = 0; k < nf; k++) {
      const z = -wL / 2 + (wL / nf) * (k + 0.5);
      if (f === 0 && big && k === 1) {
        // door
        put(lit, bevelBox(0.3, 2.4, 1.5, 0.08), B, wD / 2 + 0.1, y0 + 1.2, z, KIT.timberDeep);
        put(glow, box(0.06, 0.5, 0.9), B, wD / 2 + 0.27, y0 + 1.9, z, KIT.windowGlow);
        continue;
      }
      window_(lit, glow, B, '+x', wD / 2, y0 + floorH * 0.55, z, 1.5, 1.6);
    }
    // end-wall windows on the top floor only (the ground floor end wall carries the tags)
    const ne = f === floors - 1 ? (big ? 2 : 1) : 0;
    for (let k = 0; k < ne; k++) {
      const x = -wD / 2 + (wD / ne) * (k + 0.5);
      window_(lit, glow, B, '+z', x, y0 + floorH * 0.55, wL / 2, 1.4, 1.5);
    }
    y0 += floorH;
  }
  // graffiti on the timber walls: big yellow crown + pink wildstyle on the uphill end, a zig-zag
  // and a sticker on the front
  const wallMid = plinthH + (big ? floorH / 2 : floorH * 0.3);
  boxFaceDecal(lit, B, CELL.CROWN, KIT.yellow, '+z', 0, wallMid, 0, wD / 2, floorH, wL / 2 + 0.1, big ? 5.8 : 2.8, big ? 4.6 : 2.2, wD * 0.16, 0.1, 0.12);
  boxFaceDecal(lit, B, CELL.WILD, KIT.white, '+z', 0, wallMid, 0, wD / 2, floorH, wL / 2 + 0.1, big ? 4.2 : 2.4, big ? 3.0 : 1.8, -wD * 0.26, -0.5, 0.14);
  // layered pink tags + drips over the lower logs (target: pink scribbles around the crown)
  boxFaceDecal(lit, B, CELL.DRIPS, KIT.pink, '+z', 0, plinthH + 0.9, 0, wD / 2, 0.9, wL / 2 + 0.1, wD * 0.9, 1.6, 0, 0, 0.1);
  boxFaceDecal(lit, B, CELL.ZIGZAG, KIT.pink, '+z', 0, wallMid, 0, wD / 2, floorH, wL / 2 + 0.1, big ? 3.4 : 2.0, big ? 1.6 : 1.0, wD * 0.3, -1.25, 0.16);
  if (big) {
    boxFaceDecal(lit, B, CELL.CROWN, KIT.yellow, '+x', 0, plinthH + floorH * 0.5, 0, wD / 2 + 0.1, 0.5, wL / 2, 4.2, 3.2, wL * 0.3, 0.2, 0.14);
    boxFaceDecal(lit, B, CELL.WILD, KIT.white, '+x', 0, plinthH + floorH * 1.45, 0, wD / 2 + 0.1, 0.5, wL / 2, 3.4, 2.3, -wL * 0.08, 0, 0.14);
  }
  boxFaceDecal(lit, B, CELL.ZIGZAG, KIT.pink, '+x', 0, plinthH + 0.6, 0, wD / 2 + 0.1, 0.5, wL / 2, wL * 0.5, 1.0, wL * 0.2, 0, 0.1);
  boxFaceDecal(lit, B, seed % 2 ? CELL.STARSTICKER : CELL.XMARK, KIT.white, '+x', 0, plinthH + floorH * 0.3, 0, wD / 2 + 0.1, 0.5, wL / 2, 1.1, 1.1, -wL * 0.38, 0, 0.12);

  // gable roof (ridge along z): timber slabs, thick snow load, eave lip with icicles
  const eaveY = y0;
  const over = 1.3;
  const halfSpan = wD / 2 + over;
  const rise = big ? 4.2 : 3.2;
  const pitch = Math.atan2(rise, halfSpan);
  const slab = Math.hypot(halfSpan, rise);
  const roofL = wL + 2.2;
  for (const sx of [-1, 1]) {
    yield;
    const cx = (sx * halfSpan) / 2;
    const cy = eaveY + rise / 2;
    put(lit, bevelBox(slab + 0.3, 0.45, roofL, 0.12), B, cx, cy, 0, KIT.timberDeep, 0, 0, -sx * pitch);
    // snow load: thick, slightly overhanging, with a rounded front lip
    const nx = sx * Math.sin(pitch) * 0.55;
    const ny = Math.cos(pitch) * 0.55;
    put(lit, bevelBox(slab + 0.55, 0.7, roofL + 0.5, 0.3), B, cx + nx, cy + ny, 0, KIT.snow, 0, 0, -sx * pitch);
    // eave lip: a fat overhanging roll of snow with lumps along it
    const ex = sx * (halfSpan + 0.25);
    put(lit, cyl(0.62, 0.62, roofL + 0.6, 8), B, ex, eaveY + 0.1, 0, KIT.snow, Math.PI / 2, 0, 0);
    const nl = Math.floor(roofL / 2.2);
    for (let k = 0; k < nl; k++) {
      const z = -roofL / 2 + 1.1 + k * 2.2 + (hash3(seed, k, 4 + sx) - 0.5) * 0.8;
      const r = 0.7 + 0.5 * hash3(seed, k, 6 + sx);
      // lumps sit on the slope a little above the eave, chunky icosa pillows
      const t = 0.18 + 0.5 * hash3(seed, k, 8 + sx);
      const lx = sx * (halfSpan * (1 - t)) + sx * Math.sin(pitch) * 0.9;
      const ly = eaveY + rise * t + Math.cos(pitch) * 0.9;
      put(lit, icosa(1.0), B, lx, ly, z, KIT.snow, 0, hash3(seed, k, 9) * 3, -sx * pitch, r * 1.5, r * 0.55, r * 1.1);
    }
    // icicles under the eave: dense, long, uneven
    const ni = Math.floor(roofL / 0.6);
    for (let k = 0; k < ni; k++) {
      const z = -roofL / 2 + 0.3 + k * 0.6;
      const hh = hash3(seed, k, sx);
      const h = 0.5 + 1.7 * hh * hh;
      put(lit, cone(0.16 + 0.06 * hh, h, 4), B, ex, eaveY - 0.35 - h / 2, z, hh > 0.6 ? KIT.snowBlue : KIT.snow, Math.PI, 0, 0);
    }
  }
  yield;
  // gable end walls (triangles under the roof), both ends
  for (const sz of [-1, 1]) {
    const z = sz * (wL / 2);
    gable(lit, B, wD / 2 + 0.1, eaveY, eaveY + rise - 0.4, z, sz, KIT.timberLight);
  }
  // ridge cap snow
  put(lit, cyl(0.5, 0.5, roofL + 0.6, 7), B, 0, eaveY + rise + 0.25, 0, KIT.snow, Math.PI / 2, 0, 0);
  // chimney
  const chX = -wD * 0.22;
  const chZ = wL * 0.22;
  const chB = eaveY + rise * (1 - Math.abs(chX) / halfSpan) - 0.5;
  put(lit, bevelBox(1.3, 2.6, 1.3, 0.14), B, chX, chB + 1.3, chZ, KIT.stone);
  put(lit, bevelBox(1.6, 0.4, 1.6, 0.14), B, chX, chB + 2.7, chZ, KIT.snow);

  yield;
  // deck on the track side, on posts, X-braced railing
  const deckY = plinthH;
  const dx = wD / 2 + deckW / 2 + 0.2;
  put(lit, bevelBox(deckW + 0.3, 0.35, len, 0.1), B, dx, deckY - 0.18, 0, KIT.timberLight);
  // stone skirt under the deck (the deck sits on the plinth, no open stilts)
  put(lit, bevelBox(deckW - 0.2, deckY - 0.3, len - 0.4, 0.2), B, dx - 0.2, (deckY - 0.3) / 2, 0, KIT.stoneDeep);
  for (let k = 0; k <= Math.floor(len / 3.2); k++) {
    const z = -halfL + 0.3 + k * ((len - 0.6) / Math.floor(len / 3.2));
    put(lit, bevelBox(0.4, deckY + 0.2, 0.4, 0.08), B, dx + deckW / 2 - 0.15, (deckY + 0.2) / 2 - 0.2, z, KIT.timberDeep);
  }
  boxFaceDecal(lit, B, CELL.ARROW, KIT.white, '+x', dx - 0.2, (deckY - 0.3) / 2, 0, (deckW - 0.2) / 2 + 0.25, (deckY - 0.3) / 2, (len - 0.4) / 2, Math.min(4, len * 0.3), Math.min(2.4, deckY * 0.6), len * 0.2, 0, 0.06);
  boxFaceDecal(lit, B, CELL.CHEVRON2, KIT.pink, '+x', dx - 0.2, (deckY - 0.3) / 2, 0, (deckW - 0.2) / 2 + 0.25, (deckY - 0.3) / 2, (len - 0.4) / 2, Math.min(3.4, len * 0.25), Math.min(2.2, deckY * 0.55), -len * 0.22, 0, 0.06);
  railing(lit, B, dx + deckW / 2 - 0.2, deckY, -halfL + 0.2, halfL - 0.2);
  // deck snow drift along the outer edge
  put(lit, cyl(0.35, 0.35, len - 0.4, 6), B, dx + deckW / 2 - 0.2, deckY + 1.18, 0, KIT.snow, Math.PI / 2, 0, 0);
  yield;
  if (big) {
    // upper balcony
    const by = plinthH + floorH;
    put(lit, bevelBox(1.6, 0.3, wL - 1, 0.08), B, wD / 2 + 0.8, by, 0, KIT.timberLight);
    railing(lit, B, wD / 2 + 1.5, by + 0.15, -wL / 2 + 0.7, wL / 2 - 0.7);
    // umbrellas on the deck (yellow canopies, white stripe edge)
    for (const z of [-len * 0.25, len * 0.15]) {
      put(lit, cyl(0.07, 0.07, 2.6, 5), B, dx, deckY + 1.3, z, KIT.steel);
      put(lit, cone(1.7, 0.85, 8), B, dx, deckY + 2.85, z, KIT.yellow);
      put(lit, cyl(1.72, 1.72, 0.12, 8), B, dx, deckY + 2.42, z, KIT.white);
      put(lit, bevelBox(1.0, 0.75, 1.0, 0.1), B, dx, deckY + 0.38, z, KIT.timberDeep);
    }
    // hanging pink banner off the balcony with a star sticker
    const bz = len * 0.32;
    put(lit, bevelBox(0.12, 2.0, 2.6, 0.04), B, wD / 2 + 1.62, by - 1.0, bz, KIT.pink);
    boxFaceDecal(lit, B, CELL.STAR, KIT.yellow, '+x', wD / 2 + 1.62, by - 1.0, bz, 0.06, 1.0, 1.3, 1.6, 1.6, 0, 0, 0.03);
  }
}

function window_(lit, glow, B, face, x, y, z, w, h) {
  if (face === '+x') {
    put(lit, bevelBox(0.3, h + 0.35, w + 0.35, 0.08), B, x + 0.02, y, z, KIT.timberDeep);
    put(glow, box(0.06, h, w), B, x + 0.2, y, z, KIT.windowGlow);
    put(lit, box(0.08, h, 0.12), B, x + 0.25, y, z, KIT.timberDeep);
    put(lit, box(0.08, 0.12, w), B, x + 0.25, y + h * 0.1, z, KIT.timberDeep);
    put(lit, bevelBox(0.5, 0.18, w + 0.6, 0.06), B, x + 0.25, y - h / 2 - 0.2, z, KIT.snow);
  } else {
    put(lit, bevelBox(w + 0.35, h + 0.35, 0.3, 0.08), B, x, y, z + 0.02, KIT.timberDeep);
    put(glow, box(w, h, 0.06), B, x, y, z + 0.2, KIT.windowGlow);
    put(lit, box(0.12, h, 0.08), B, x, y, z + 0.25, KIT.timberDeep);
    put(lit, box(w, 0.12, 0.08), B, x, y + h * 0.1, z + 0.25, KIT.timberDeep);
    put(lit, bevelBox(w + 0.6, 0.18, 0.5, 0.06), B, x, y - h / 2 - 0.2, z + 0.25, KIT.snow);
  }
}

/** Triangular gable fill at end z (faces sz), half width hw, from y0 to the apex y1. */
function gable(lit, B, hw, y0, y1, z, sz, col) {
  const P = [new THREE.Vector3(-hw, y0, z), new THREE.Vector3(hw, y0, z), new THREE.Vector3(0, y1, z)].map((p) => p.applyMatrix4(B));
  const inside = new THREE.Vector3(0, (y0 + y1) / 2, z - sz).applyMatrix4(B);
  lit.fan(P, col, inside);
  // vertical boards on the gable (dark lines)
  for (let k = -2; k <= 2; k++) {
    const x = (k / 3) * hw;
    const h = (y1 - y0) * (1 - Math.abs(x) / hw) - 0.2;
    if (h < 0.3) continue;
    put(lit, box(0.12, h, 0.06), B, x, y0 + h / 2, z + sz * 0.05, KIT.timberDeep);
  }
}

/** Deck railing along z at x, posts every ~1.8 m with X braces. */
function railing(lit, B, x, y, z0, z1) {
  const n = Math.max(1, Math.round((z1 - z0) / 1.8));
  const dz = (z1 - z0) / n;
  for (let k = 0; k <= n; k++) put(lit, bevelBox(0.2, 1.1, 0.2, 0.05), B, x, y + 0.55, z0 + k * dz, KIT.timberDeep);
  put(lit, bevelBox(0.22, 0.18, z1 - z0 + 0.2, 0.05), B, x, y + 1.1, (z0 + z1) / 2, KIT.timber);
  const diag = Math.hypot(dz, 0.9);
  const ang = Math.atan2(0.9, dz);
  for (let k = 0; k < n; k++) {
    const zc = z0 + (k + 0.5) * dz;
    put(lit, box(0.1, 0.12, diag), B, x, y + 0.55, zc, KIT.timber, ang, 0, 0);
    put(lit, box(0.1, 0.12, diag), B, x, y + 0.55, zc, KIT.timber, -ang, 0, 0);
  }
}

// ---------------------------------------------------------------------------------------------
// Chairlift

/**
 * Lift line: towers (stations at both ends), sheave arms, cables (two, sagging) and the path the
 * chairs ride. Returns { path } where path is an array of world points along the up cable and
 * then back along the down cable (closed loop) for the chair animation.
 */
export function* buildLift(parts, T, height, lift, S0) {
  const lit = parts.lit;
  const glow = parts.glow;
  const P = lift.pts;
  const tops = []; // [{ a: up cable world point, b: down cable world point }]
  const H = lift.height;
  const B = new THREE.Matrix4();
  for (let i = 0; i < P.length; i++) {
    yield;
    const [ls, u] = P[i];
    const s = S0 + ls;
    const prev = P[Math.max(0, i - 1)];
    const next = P[Math.min(P.length - 1, i + 1)];
    // line direction in the track frame: x = du, z = -ds
    const yaw = Math.atan2(next[1] - prev[1], -(next[0] - prev[0]));
    const g = Math.min(height(s, u), height(s + 1.5, u), height(s - 1.5, u), height(s, u + 1.5), height(s, u - 1.5)) - 0.2;
    frameAt(T, s, u, g, yaw, B);
    const station = i === 0 || i === P.length - 1;
    const h = station ? 5.2 : H + (i % 2) * 0.8 + (i === lift.hero ? 2.5 : 0);
    if (station) {
      // station: concrete house with a roof, the bull wheel on top
      put(lit, bevelBox(6.2, 3.4, 5.2, 0.25), B, 0, 1.7, i === 0 ? 1.2 : -1.2, KIT.concrete);
      put(lit, bevelBox(7.0, 0.5, 6.0, 0.15), B, 0, 3.6, i === 0 ? 1.2 : -1.2, KIT.steel);
      put(lit, bevelBox(7.2, 0.6, 6.2, 0.28), B, 0, 4.05, i === 0 ? 1.2 : -1.2, KIT.snow);
      put(lit, bevelBox(1.1, 1.6, 1.1, 0.12), B, 0, 5.0, 0, KIT.steel);
      put(lit, cyl(2.35, 2.35, 0.45, 14), B, 0, h, 0, KIT.steelLight);
      put(lit, cyl(1.4, 1.4, 0.5, 10), B, 0, h + 0.05, 0, KIT.yellow);
      boxFaceDecal(lit, B, CELL.HAZARD, KIT.white, '+x', 0, 1.7, i === 0 ? 1.2 : -1.2, 3.1, 1.7, 2.6, 4.6, 0.5, 0, -1.2, 0.04);
      boxFaceDecal(lit, B, CELL.CROWN, KIT.pink, '-x', 0, 1.7, i === 0 ? 1.2 : -1.2, 3.1, 1.7, 2.6, 2.6, 2.0, 0, 0.3, 0.04);
      boxFaceDecal(lit, B, CELL.ARROW, KIT.yellow, '+x', 0, 1.7, i === 0 ? 1.2 : -1.2, 3.1, 1.7, 2.6, 2.6, 1.6, 0, 0.4, 0.04);
      put(glow, box(0.08, 0.5, 2.2), B, 3.12, 2.6, i === 0 ? 1.2 : -1.2, KIT.windowGlow);
    } else {
      // tower (kit sheet): concrete footing in a snow mound, chunky tapered two-stage column
      // (painted concrete, sprayed), ladder, dark steel head frame with a crossarm and sheave
      // trains, a lamp on top
      put(lit, bevelBox(3.0, 1.6, 3.0, 0.25), B, 0, 0.6, 0, KIT.concrete);
      put(lit, icosa(1.0), B, 0, 0.5, 0, KIT.snow, 0, 0.3, 0, 2.6, 0.7, 2.6);
      put(lit, icosa(1.0), B, 1.2, 0.3, -0.9, KIT.snowShade, 0, 1.1, 0, 1.4, 0.55, 1.2);
      const h1 = h * 0.52;
      put(lit, bevelBox(1.9, h1, 1.9, 0.26), B, 0, 1.3 + h1 / 2, 0, KIT.towerPaint);
      put(lit, bevelBox(1.35, h - h1 - 1.6, 1.35, 0.2), B, 0, 1.3 + h1 + (h - h1 - 1.6) / 2, 0, KIT.towerPaint);
      put(lit, bevelBox(2.2, 0.4, 2.2, 0.1), B, 0, 1.3 + h1, 0, KIT.steel);
      // ladder on the downhill face
      for (const lx of [-0.34, 0.34]) put(lit, box(0.1, h - 1.8, 0.1), B, lx, 1.5 + (h - 1.8) / 2, -1.12, KIT.steel);
      for (let k = 0; k < Math.floor((h - 2.2) / 0.75); k++) put(lit, box(0.68, 0.08, 0.08), B, 0, 1.9 + k * 0.75, -1.12, KIT.steel);
      // head: A-frame posts up to a heavy crossarm, sheave trains hanging off both ends
      for (const sx of [-1, 1]) put(lit, bevelBox(0.32, 2.0, 0.42, 0.06), B, sx * 1.0, h - 0.6, 0, KIT.steel, 0, 0, sx * 0.42);
      put(lit, bevelBox(6.4, 0.7, 0.9, 0.16), B, 0, h + 0.35, 0, KIT.steel);
      put(lit, bevelBox(6.6, 0.22, 1.0, 0.08), B, 0, h + 0.78, 0, KIT.snow);
      for (const sx of [-1, 1]) {
        put(lit, bevelBox(0.4, 0.55, 3.0, 0.08), B, sx * 2.5, h - 0.25, 0, KIT.steel);
        for (const z of [-1.05, -0.35, 0.35, 1.05]) put(lit, cyl(0.36, 0.36, 0.34, 8), B, sx * 2.5, h - 0.5, z, KIT.steelLight, 0, 0, Math.PI / 2);
        put(lit, bevelBox(0.5, 0.3, 0.5, 0.06), B, sx * 2.5, h + 0.35, 0, KIT.yellow);
      }
      put(glow, box(0.36, 0.26, 0.36), B, 0, h + 1.05, 0, KIT.windowGlow);
      // stickers and spray on the column (track-facing side and the uphill side)
      const cy = 1.3 + h1 * 0.55;
      const face = u < 0 ? '+x' : '-x';
      boxFaceDecal(lit, B, CELL.DRIPS, KIT.pink, face, 0, cy, 0, 0.95, h1 / 2, 0.95, 1.9, 2.2, 0, h1 * 0.2, 0.03);
      boxFaceDecal(lit, B, CELL.CHEVRON2, KIT.yellow, face, 0, cy, 0, 0.95, h1 / 2, 0.95, 1.8, 1.5, 0, -h1 * 0.12, 0.05);
      boxFaceDecal(lit, B, CELL.CROWN, KIT.yellow, '+z', 0, cy, 0, 0.95, h1 / 2, 0.95, 1.6, 1.3, 0, h1 * 0.22, 0.04);
      boxFaceDecal(lit, B, [CELL.STARSTICKER, CELL.XMARK, CELL.SMILEY][i % 3], KIT.white, '+z', 0, cy, 0, 0.95, h1 / 2, 0.95, 1.1, 1.1, 0, -h1 * 0.1, 0.05);
      boxFaceDecal(lit, B, CELL.WILD, KIT.white, face, 0, 1.3 + h1 + (h - h1 - 1.6) / 2, 0, 0.68, (h - h1 - 1.6) / 2, 0.68, 1.3, 1.6, 0, 0, 0.04);
    }
    // cable attachment points (left / right of the line at sheave height)
    const yC = station ? h + 0.2 : h - 0.15;
    const half = station ? 2.35 : 2.5;
    tops.push({
      a: new THREE.Vector3(half, yC, 0).applyMatrix4(B),
      b: new THREE.Vector3(-half, yC, 0).applyMatrix4(B),
    });
  }
  // cables: two per span, sagging (parabola), 5 segments each
  const up = [];
  const down = [];
  const SEG = 5;
  for (let i = 0; i < tops.length - 1; i++) {
    yield;
    for (const side of ['a', 'b']) {
      const A = tops[i][side];
      const Bp = tops[i + 1][side];
      const len = A.distanceTo(Bp);
      const sag = Math.min(1.4, len * 0.025);
      let prev = A.clone();
      for (let k = 1; k <= SEG; k++) {
        const t = k / SEG;
        const p = A.clone().lerp(Bp, t);
        p.y -= sag * 4 * t * (1 - t);
        beam(lit, prev, p, 0.13, KIT.ink);
        (side === 'a' ? up : down).push(prev.clone());
        prev = p;
      }
      if (i === tops.length - 2) (side === 'a' ? up : down).push(prev.clone());
    }
  }
  // closed loop path: up cable forward, down cable backward
  const path = up.concat(down.reverse());
  return { path };
}

// ---------------------------------------------------------------------------------------------
// Snowcat

export function* buildSnowcat(parts, T, height, cat, S0) {
  const lit = parts.lit;
  const glow = parts.glow;
  const s = S0 + cat.ls;
  const g = Math.min(height(s, cat.u), height(s + 2.5, cat.u), height(s - 2.5, cat.u), height(s, cat.u + 1.6), height(s, cat.u - 1.6)) - 0.1;
  const B = frameAt(T, s, cat.u, g, cat.yaw);
  // tracks with road wheels
  for (const sx of [-1, 1]) {
    put(lit, bevelBox(0.95, 1.15, 5.2, 0.3), B, sx * 1.35, 0.58, 0, KIT.steel);
    for (let k = 0; k < 5; k++) put(lit, cyl(0.42, 0.42, 0.12, 8), B, sx * 1.86, 0.55, -1.9 + k * 0.95, KIT.steelLight, 0, 0, Math.PI / 2);
  }
  yield;
  // body + cab
  put(lit, bevelBox(2.7, 1.2, 4.3, 0.22), B, 0, 1.75, 0.2, KIT.catRed);
  put(lit, bevelBox(2.4, 1.6, 2.2, 0.2), B, 0, 3.1, -0.5, KIT.catRed);
  put(lit, bevelBox(2.5, 0.25, 2.3, 0.1), B, 0, 3.95, -0.5, KIT.snow);
  // glass
  put(lit, box(2.1, 0.9, 0.06), B, 0, 3.25, -1.62, KIT.glass);
  for (const sx of [-1, 1]) put(lit, box(0.06, 0.9, 1.6), B, sx * 1.22, 3.25, -0.5, KIT.glass);
  // light bar
  put(lit, box(1.9, 0.18, 0.3), B, 0, 4.15, -1.2, KIT.ink);
  for (let k = 0; k < 4; k++) put(glow, box(0.34, 0.22, 0.12), B, -0.72 + k * 0.48, 4.15, -1.36, KIT.windowCore);
  // rear tiller
  put(lit, bevelBox(2.8, 0.7, 1.0, 0.15), B, 0, 0.75, 3.0, KIT.steel);
  // front blade: three angled yellow panels with hazard stripes
  for (const k of [-1, 0, 1]) {
    const x = k * 1.15;
    put(lit, bevelBox(1.25, 1.3, 0.3, 0.08), B, x, 0.8, -3.15 + Math.abs(k) * 0.25, KIT.yellow, 0.15, -k * 0.35, 0);
  }
  boxFaceDecal(lit, B, CELL.HAZARD, KIT.white, '-z', 0, 0.8, -3.15, 1.6, 0.65, 0.15, 1.2, 0.9, 0, 0, 0.05);
  put(lit, box(0.2, 0.2, 1.6), B, 0.8, 1.1, -2.2, KIT.steel);
  put(lit, box(0.2, 0.2, 1.6), B, -0.8, 1.1, -2.2, KIT.steel);
  // tags: crown on both flanks, a chevron pair on the hood
  boxFaceDecal(lit, B, CELL.CROWN, KIT.yellow, '+x', 0, 1.75, 0.2, 1.35, 0.6, 2.15, 1.6, 1.2, 0.4, 0, 0.04);
  boxFaceDecal(lit, B, CELL.CROWN, KIT.yellow, '-x', 0, 1.75, 0.2, 1.35, 0.6, 2.15, 1.6, 1.2, -0.4, 0, 0.04);
  boxFaceDecal(lit, B, CELL.CHEVRON2, KIT.pink, '+y', 0, 1.75, 1.4, 1.35, 0.6, 1.0, 1.4, 1.0, 0, 0, 0.03);
  // snow piled on the blade and the hood
  put(lit, icosa(1.0), B, 0, 1.5, -3.3, KIT.snow, 0, 0.4, 0, 1.6, 0.4, 0.6);
}
