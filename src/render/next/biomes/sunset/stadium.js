// APEX DROP next — sunset stadium kit (WS8): set-piece prototypes for the merged layers.
//
// Every prototype is built ONCE (lazily, a few ms) as a Part in its own local frame and turned
// into indexed geometry (vertex colour + uvs into the shared course graffiti atlas). Placing one
// is then a plain vertex copy into the kit's merged lit / glow layer (Part.geo), so a stadium
// piece costs well under a millisecond and no draw calls of its own.
//
// Local frames: X = outward (away from the track; the track-facing side is -X), Y = up (0 = the
// ground at the front edge), Z = along the track, uphill (the camera rides toward -Z, so it sees
// +Z faces). Right-hand pieces are placed with a mirrored frame (scale x by -1).
//
//   bay(variant)          one grandstand section: stepped concrete tiers, pink / yellow / cyan seat
//                         rows, tagged front wall with a hazard foot, a tall tagged back wall with
//                         warm lamp boxes on its coping (glow), yellow front rail; open (no roof)
//   bayEnd(variant)       the tagged side panel that closes a stand (big crown / bolt, drips)
//   tower                 lattice floodlight tower on a tagged footing; tilted lamp head with six
//                         blazing lamp panels (glow) and a sticker plate
//   screen                big screen on two lattice posts, glowing graffiti graphic (no text)
//   arch                  inflatable arch: striped pink / white tube, checker crown, bulb feet
//   barrier               hazard-striped jersey barrier with chevrons and drips

import * as THREE from 'three';
import { Part } from '../../course/part.js';
import { CELL } from '../../course/atlas.js';
import { boxFaceDecal, planeDecal } from '../../course/decals.js';
import { bevelBox, box, cyl, partGeometry, trs } from '../../course/shapes.js';
import { SP, GLOW } from './palette.js';

const _L = new THREE.Matrix4();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _d = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const Y_UP = new THREE.Vector3(0, 1, 0);
const I4 = new THREE.Matrix4();

export const BAY = { L: 9.0, D: 1.5, R: 0.82, HF: 3.4, BELOW: 7.0 };

function put(p, geo, x, y, z, col, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  p.geo(geo, trs(x, y, z, rx, ry, rz, sx, sy, sz, _L), col);
}

/** Square beam from a to b (local), width w. */
function beam(p, ax, ay, az, bx, by, bz, w, col) {
  _a.set(ax, ay, az);
  _b.set(bx, by, bz);
  _d.subVectors(_b, _a);
  const len = _d.length();
  _q.setFromUnitVectors(Y_UP, _d.multiplyScalar(1 / len));
  _s.set(w, len, w);
  _L.compose(_a.add(_b).multiplyScalar(0.5), _q, _s);
  p.geo(box(1, 1, 1), _L, col);
}

/** A box face decal for a box given by centre + size (local frame). */
function fd(p, cell, col, face, x, y, z, w, h, d, dw, dh, du = 0, dv = 0, lift = 0.03) {
  boxFaceDecal(p, I4, cell, col, face, x, y, z, w / 2, h / 2, d / 2, dw, dh, du, dv, lift);
}

// ---------------------------------------------------------------------------------------------
// Grandstand bay
// ---------------------------------------------------------------------------------------------

const SEAT_ROWS = [SP.seatCyan, SP.seatCyan, SP.seatYellow, SP.seatYellow, SP.seatPink, SP.seatPink, SP.seatPink, SP.seatPink];

/** Tier tread height (top of tier k) in the bay frame. */
export const tierY = (k) => BAY.HF + k * BAY.R;

function bay(n, variant, lite) {
  const p = new Part();
  const g = new Part(); // glow
  const { L, D, R, HF, BELOW } = BAY;
  const topY = tierY(n - 1);
  const backX = n * D;
  // stepped tiers (bevelled columns: the chamfers between them read as chunky steps)
  for (let k = 0; k < n; k++) {
    const y = tierY(k);
    const h = y + BELOW;
    const col = k === 0 ? SP.concreteDeep : k % 2 ? SP.concrete : SP.concreteLight;
    put(p, bevelBox(D + 0.02, h, L, 0.12), k * D + D / 2, y - h / 2, 0, col);
    if (lite && k % 2) continue;
    // seat row: two benches with a centre aisle, chunky seat backs
    const seat = SEAT_ROWS[Math.min(SEAT_ROWS.length - 1, Math.round((k * (SEAT_ROWS.length - 1)) / Math.max(1, n - 1)))];
    for (const zs of [-1, 1]) {
      const zc = zs * (L / 4 + 0.2);
      put(p, bevelBox(0.62, 0.42, L / 2 - 0.9, 0.1), k * D + 0.9, y + 0.21, zc, seat);
      if (!lite) put(p, bevelBox(0.16, 0.62, L / 2 - 0.9, 0.06), k * D + 1.28, y + 0.55, zc, seat);
    }
  }
  // front wall paint (the -X face of tier 0, from the ground to its tread)
  {
    const h0 = tierY(0) + BELOW;
    const cy = tierY(0) - h0 / 2;
    const dv = (y) => y - cy;
    const w = D + 0.02;
    fd(p, CELL.HAZARD, SP.white, '-x', D / 2, cy, 0, w, h0, L, L * 0.98, 0.5, 0, dv(0.28), 0.02);
    fd(p, CELL.DRIPS, variant % 2 ? SP.lime : SP.pink, '-x', D / 2, cy, 0, w, h0, L, L * 0.96, 1.0, 0, dv(HF - 0.5), 0.03);
    fd(p, CELL.CHEVRON2, SP.white, '-x', D / 2, cy, 0, w, h0, L, 3.2, 1.3, -2.2, dv(1.15), 0.04);
    const tag = [CELL.CROWN, CELL.BOLT, CELL.XMARK, CELL.STARSTICKER][variant % 4];
    const tc = [SP.pink, SP.yellow, SP.white, SP.white][variant % 4];
    fd(p, tag, tc, '-x', D / 2, cy, 0, w, h0, L, 1.5, 1.4, 2.4, dv(1.2), 0.05);
  }
  // risers: a painted stripe on every second riser (graffiti band climbing the stand)
  if (!lite) {
    for (let k = 1; k < n; k += 2) {
      const y = tierY(k);
      const h = y + BELOW;
      const cell = [CELL.ZIGZAG, CELL.CHEVRON2, CELL.SPLAT][(k + variant) % 3];
      const cc = [SP.white, SP.pink, SP.cyan, SP.yellow][(k + variant) % 4];
      fd(p, cell, cc, '-x', k * D + D / 2, y - h / 2, 0, D + 0.02, h, L, cell === CELL.SPLAT ? 1.4 : 2.6, R * 0.9, (variant % 2 ? 1 : -1) * 1.6, h / 2 - R / 2, 0.03);
    }
  }
  // back wall: a tall painted billboard band behind the top row (open stands, like the key art:
  // the stepped roofs of neighbouring bays read as broken slats on a slope), tagged on its
  // track face, warm lamp boxes on its coping lighting the crowd
  const bwTop = topY + 3.0;
  const bwH = bwTop + BELOW;
  const bwCol = variant % 2 ? SP.purple : SP.plum;
  put(p, bevelBox(0.7, bwH, L, 0.14), backX + 0.35, bwTop - bwH / 2, 0, bwCol);
  put(p, bevelBox(1.0, 0.36, L + 0.04, 0.08), backX + 0.35, bwTop + 0.08, 0, variant % 2 ? SP.pink : SP.cyan);
  {
    const cy = bwTop - bwH / 2;
    const dv = (y) => y - cy;
    const bx = backX + 0.35;
    fd(p, CELL.DRIPS, variant % 2 ? SP.pink : SP.lime, '-x', bx, cy, 0, 0.7, bwH, L, L * 0.97, 1.2, 0, dv(bwTop - 0.75), 0.03);
    const tag = [CELL.CROWN, CELL.WILD, CELL.BOLT, CELL.BURST][variant % 4];
    const tc = [SP.yellow, SP.white, SP.lime, SP.pink][variant % 4];
    fd(p, tag, tc, '-x', bx, cy, 0, 0.7, bwH, L, tag === CELL.WILD ? 4.6 : 2.6, 2.3, (variant % 2 ? -1 : 1) * 1.8, dv(topY + 1.6), 0.05);
    fd(p, CELL.CHEVRON2, SP.white, '-x', bx, cy, 0, 0.7, bwH, L, 2.4, 1.1, (variant % 2 ? 1 : -1) * 2.4, dv(topY + 1.3), 0.04);
  }
  for (let z = -L / 2 + 1.5; z < L / 2 - 1; z += 3.0) {
    put(p, bevelBox(0.8, 0.7, 1.3, 0.08), backX + 0.2, bwTop + 0.6, z, SP.ink, 0, 0, -0.5);
    g.geo(box(0.06, 0.5, 1.05), trs(backX - 0.12, bwTop + 0.48, z, 0, 0, -0.5, 1, 1, 1, _L), GLOW.lampWarm);
  }
  // front rail (yellow) on posts
  const ry = tierY(0) + 1.0;
  put(p, box(0.12, 0.12, L - 0.1), 0.22, ry, 0, SP.yellow);
  for (let z = -L / 2 + 0.6; z <= L / 2 - 0.5; z += 2.1) put(p, box(0.1, 1.0, 0.1), 0.22, ry - 0.5, z, SP.yellow);
  // shadow proxy: plain boxes (tiers, back wall)
  const sp = new Part();
  for (let k = 0; k < n; k += 2) {
    const y = tierY(Math.min(n - 1, k + 1));
    sp.geo(box(Math.min(2, n - k) * D, y + 1, L), trs(k * D + (Math.min(2, n - k) * D) / 2, (y - 1) / 2, 0, 0, 0, 0, 1, 1, 1, _L), SP.ink);
  }
  sp.geo(box(0.7, bwTop + 1, L), trs(backX + 0.35, (bwTop - 1) / 2, 0, 0, 0, 0, 1, 1, 1, _L), SP.ink);
  return { lit: partGeometry(p), glow: partGeometry(g), shadow: partGeometry(sp) };
}

/** Side panel that closes a stand (at local z = 0, thickness along z), tagged on both faces. */
function bayEnd(n, variant) {
  const p = new Part();
  const { D, HF, BELOW } = BAY;
  const topY = tierY(n - 1);
  const x0 = -0.35;
  const x1 = n * D + 0.75;
  const sh = new THREE.Shape();
  sh.moveTo(x0, -BELOW);
  sh.lineTo(x1, -BELOW);
  sh.lineTo(x1, topY + 2.4);
  sh.lineTo(x1 - 1.2, topY + 2.9);
  sh.lineTo(x0, HF + 0.6);
  sh.closePath();
  const th = 0.5;
  const eg = new THREE.ExtrudeGeometry(sh, { depth: th - 0.2, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.12, bevelSegments: 1, curveSegments: 1 });
  eg.translate(0, 0, -(th - 0.2) / 2);
  eg.deleteAttribute('uv');
  const body = variant % 2 ? SP.purple : SP.plum;
  p.geo(eg, I4, body);
  // a light painted edge along the sloped top (bevel highlight)
  const zf = th / 2 + 0.02;
  for (const side of [1, -1]) {
    const z = side * zf;
    const ux = side; // decal u axis so the cell reads unmirrored from that side
    const pd = (cell, col, cx, cy, w, h, lift = 0) => planeDecal(p, I4, cell, col, cx, cy, z + side * lift, ux, 0, 0, 0, 1, 0, w, h);
    const midX = (x0 + x1) / 2;
    pd(CELL.HAZARD, SP.white, midX, 0.3, x1 - x0 - 0.3, 0.55);
    pd(CELL.DRIPS, variant % 2 ? SP.lime : SP.pink, midX + 0.6, HF + 2.2, x1 - x0 - 2.0, 1.4, 0.01);
    pd(variant % 2 ? CELL.BOLT : CELL.CROWN, variant % 2 ? SP.yellow : SP.pink, midX + 0.2, HF + 1.0, 4.4, 3.8, 0.02);
    pd(CELL.SPLAT, variant % 2 ? SP.cyan : SP.lime, midX - 2.6, HF - 0.6, 2.2, 2.0, 0.015);
    pd(CELL.XMARK, SP.white, midX + 3.0, HF - 0.2, 1.1, 1.1, 0.025);
  }
  return partGeometry(p);
}

// ---------------------------------------------------------------------------------------------
// Lattice helpers
// ---------------------------------------------------------------------------------------------

/** Four-leg lattice from y0 to y1, half footprint r0 (bottom) -> r1 (top), cross-braced. */
function lattice(p, y0, y1, r0, r1, sec, col, braceCol, legW = 0.3, braceW = 0.13) {
  const at = (y) => r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) beam(p, sx * r0, y0, sz * r0, sx * r1, y1, sz * r1, legW, col);
  const n = Math.max(1, Math.round((y1 - y0) / sec));
  for (let i = 0; i < n; i++) {
    const ya = y0 + ((y1 - y0) * i) / n;
    const yb = y0 + ((y1 - y0) * (i + 1)) / n;
    const ra = at(ya);
    const rb = at(yb);
    for (const s of [-1, 1]) {
      // faces normal to x
      beam(p, s * ra, ya, -ra, s * rb, yb, rb, braceW, braceCol);
      beam(p, s * ra, ya, ra, s * rb, yb, -rb, braceW, braceCol);
      // faces normal to z
      beam(p, -ra, ya, s * ra, rb, yb, s * rb, braceW, braceCol);
      beam(p, ra, ya, s * ra, -rb, yb, s * rb, braceW, braceCol);
    }
    // ring
    for (const s of [-1, 1]) {
      beam(p, s * rb, yb, -rb, s * rb, yb, rb, braceW * 1.2, col);
      beam(p, -rb, yb, s * rb, rb, yb, s * rb, braceW * 1.2, col);
    }
  }
}

function footing(p, w, h, variant) {
  put(p, bevelBox(w, h, w, 0.16), 0, h / 2 - 0.5, 0, SP.concrete);
  const cy = h / 2 - 0.5;
  for (const f of ['-x', '+z']) {
    fd(p, CELL.HAZARD, SP.white, f, 0, cy, 0, w, h, w, w * 0.94, 0.42, 0, -h / 2 + 0.75, 0.02);
    fd(p, CELL.DRIPS, variant % 2 ? SP.pink : SP.lime, f, 0, cy, 0, w, h, w, w * 0.92, 0.8, 0, h / 2 - 0.45, 0.03);
  }
  fd(p, variant % 2 ? CELL.XMARK : CELL.BOLT, variant % 2 ? SP.white : SP.lime, '-x', 0, cy, 0, w, h, w, 1.1, 1.1, 0.4, 0.15, 0.04);
  fd(p, CELL.STARSTICKER, SP.white, '+z', 0, cy, 0, w, h, w, 0.9, 0.9, -0.6, 0.1, 0.04);
}

// ---------------------------------------------------------------------------------------------
// Floodlight tower
// ---------------------------------------------------------------------------------------------

export const TOWER_H = 22;

function tower(variant, lite) {
  const p = new Part();
  const g = new Part();
  const H = TOWER_H;
  footing(p, 3.4, 2.4, variant);
  const legCol = variant % 2 ? SP.steelLight : SP.purple;
  lattice(p, 1.9, H, 1.25, 0.7, lite ? 5.2 : 2.9, legCol, SP.steel, 0.34, 0.14);
  // sticker plate between the front legs (X or bolt), like the key art
  put(p, bevelBox(0.14, 2.0, 1.6, 0.05), -0.95, H * 0.42, 0, SP.cream);
  fd(p, variant % 2 ? CELL.BOLT : CELL.XMARK, variant % 2 ? SP.yellow : SP.white, '-x', -0.95, H * 0.42, 0, 0.14, 2.0, 1.6, 1.5, 1.5, 0, 0, 0.03);
  // platform + rail
  put(p, bevelBox(3.0, 0.34, 3.0, 0.08), 0, H, 0, SP.steel);
  // lamp head, tilted down toward the track
  const tilt = 0.26;
  const hx = -0.4;
  const hy = H + 2.4;
  const head = new THREE.Matrix4().compose(new THREE.Vector3(hx, hy, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, tilt)), new THREE.Vector3(1, 1, 1));
  const ph = (geo, x, y, z, col, part = p) => {
    trs(x, y, z, 0, 0, 0, 1, 1, 1, _L);
    _L.premultiply(head);
    part.geo(geo, _L, col);
  };
  ph(bevelBox(1.1, 4.0, 6.0, 0.18), 0.1, 0, 0, SP.steel);
  ph(bevelBox(0.5, 0.5, 6.2, 0.1), 0.0, 2.05, 0, legCol);
  ph(bevelBox(0.5, 0.5, 6.2, 0.1), 0.0, -2.05, 0, legCol);
  // 2 x 3 lamp panels: ink bezel + blazing face
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      const y = (r - 0.5) * 1.85;
      const z = (c - 1) * 1.9;
      ph(bevelBox(0.3, 1.65, 1.7, 0.1), -0.6, y, z, SP.ink);
      ph(bevelBox(0.12, 1.32, 1.4, 0.06), -0.74, y, z, GLOW.lamp, g);
    }
  }
  // arm from the platform to the head
  beam(p, 0, H + 0.2, 0, hx + 0.3, hy - 1.2, 0, 0.4, SP.steel);
  const sp = new Part();
  sp.geo(box(3.4, 2.4, 3.4), trs(0, 0.7, 0, 0, 0, 0, 1, 1, 1, _L), SP.ink);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) beam(sp, sx * 1.25, 1.9, sz * 1.25, sx * 0.7, H, sz * 0.7, 0.34, SP.ink);
  for (let y = 4; y < H; y += 5) for (const s2 of [-1, 1]) beam(sp, s2 * 1.1, y, -1.1, -s2 * 0.95, y + 4.2, 0.95, 0.16, SP.ink);
  trs(0.1, 0, 0, 0, 0, 0, 1, 1, 1, _L);
  _L.premultiply(head);
  sp.geo(box(1.1, 4.0, 6.0), _L, SP.ink);
  return { lit: partGeometry(p), glow: partGeometry(g), shadow: partGeometry(sp) };
}

// ---------------------------------------------------------------------------------------------
// Big screen
// ---------------------------------------------------------------------------------------------

function screen() {
  const p = new Part();
  const g = new Part();
  const W = 15.0;
  const Hs = 7.6;
  const y0 = 5.2;
  const cy = y0 + Hs / 2;
  for (const zs of [-1, 1]) {
    const z = zs * (W / 2 - 0.6);
    trs(0, 0, z, 0, 0, 0, 1, 1, 1, _L);
    const sub = new Part();
    footing(sub, 2.4, 1.8, zs > 0 ? 0 : 1);
    lattice(sub, 1.3, y0 + Hs + 0.6, 0.9, 0.6, 2.9, SP.steelLight, SP.steel, 0.28, 0.12);
    p.geo(partGeometry(sub), _L, null);
  }
  // frame + top truss + lamp heads
  put(p, bevelBox(0.8, Hs + 0.7, W + 0.6, 0.2), 0.2, cy, 0, SP.steel);
  put(p, bevelBox(0.6, 0.6, W + 1.2, 0.12), 0.0, y0 + Hs + 0.75, 0, SP.purple);
  for (let k = -1; k <= 1; k++) {
    put(p, bevelBox(0.9, 0.55, 1.6, 0.1), -0.5, y0 + Hs + 1.2, k * 4.8, SP.ink);
    g.geo(box(0.08, 0.36, 1.3), trs(-0.97, y0 + Hs + 1.2, k * 4.8, 0, 0, 0, 1, 1, 1, _L), GLOW.lamp);
  }
  // the glowing graphic (no text): magenta field, halftone-deep splats, lime crown, cyan bolts
  const fx = -0.22;
  const pd = (cell, col, cz, cyy, w, h, lift) => planeDecal(g, I4, cell, col, fx - lift, cyy, cz, 0, 0, 1, 0, 1, 0, w, h);
  pd(CELL.SOLID, GLOW.screenBg, 0, cy, W - 0.3, Hs - 0.3, 0);
  pd(CELL.SPLAT, GLOW.screenDeep, -3.6, cy - 1.0, 5.0, 4.6, 0.06);
  pd(CELL.SPLAT, GLOW.screenDeep, 4.2, cy + 1.2, 4.2, 4.0, 0.06);
  pd(CELL.BURST, GLOW.screenYellow, 0, cy + 0.2, 6.6, 6.2, 0.12);
  pd(CELL.CROWN, GLOW.screenLime, 0, cy + 0.1, 6.0, 5.2, 0.18);
  pd(CELL.BOLT, GLOW.screenCyan, -5.3, cy - 0.4, 2.6, 3.4, 0.12);
  pd(CELL.BOLT, GLOW.screenCyan, 5.3, cy - 0.6, 2.6, 3.4, 0.12);
  pd(CELL.DRIPS, GLOW.screenLime, 0, cy - Hs / 2 + 1.2, W - 2.4, 1.6, 0.1);
  const sp = new Part();
  sp.geo(box(0.8, Hs + 0.7, W + 0.6), trs(0.2, cy, 0, 0, 0, 0, 1, 1, 1, _L), SP.ink);
  for (const zs of [-1, 1]) sp.geo(box(1.6, y0 + Hs, 1.6), trs(0, (y0 + Hs) / 2, zs * (W / 2 - 0.6), 0, 0, 0, 1, 1, 1, _L), SP.ink);
  return { lit: partGeometry(p), glow: partGeometry(g), shadow: partGeometry(sp) };
}

// ---------------------------------------------------------------------------------------------
// Inflatable arch (frame: X across the track, Y up, Z along; spans x = -half .. +half)
// ---------------------------------------------------------------------------------------------

function arch(half, Ht) {
  const p = new Part();
  const rT = 1.35;
  const seg = 30;
  const rad = 9;
  // superellipse: near-vertical legs and a broad flat crown (keeps the tube clear of the course)
  const se = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.4);
  const pt = (t, out) => out.set(-se(Math.cos(t * Math.PI)) * half, 2.0 + se(Math.sin(t * Math.PI)) * (Ht - 2.0), 0);
  const c = new THREE.Vector3();
  const c2 = new THREE.Vector3();
  const T = new THREE.Vector3();
  const Nn = new THREE.Vector3();
  const Bn = new THREE.Vector3(0, 0, 1);
  const centre = [];
  for (let i = 0; i <= seg; i++) centre.push(pt(i / seg, new THREE.Vector3()));
  p.grid(
    seg + 1,
    rad + 1,
    (i, j, out) => {
      c.copy(centre[i]);
      c2.copy(centre[Math.min(seg, i + 1)]).sub(centre[Math.max(0, i - 1)]);
      T.copy(c2).normalize();
      Nn.crossVectors(Bn, T).normalize();
      const a = (j / rad) * Math.PI * 2;
      return out.copy(c).addScaledVector(Nn, Math.cos(a) * rT).addScaledVector(Bn, Math.sin(a) * rT);
    },
    (i, j) => {
      const mid = Math.abs(i - seg / 2) <= 2;
      if (mid) return (i + j) % 2 ? SP.ink : SP.white;
      return Math.floor(i / 2) % 2 ? SP.white : SP.pink;
    },
    (i, out) => out.copy(centre[i])
  );
  // bulb feet with stickers
  for (const sx of [-1, 1]) {
    put(p, cyl(1.75, 2.0, 2.2, 10), sx * half, 1.1, 0, SP.orange);
    put(p, cyl(1.5, 1.75, 0.5, 10), sx * half, 2.35, 0, SP.pinkDeep);
    planeDecal(p, I4, CELL.STAR, SP.lime, sx * half, 1.2, 2.06, 1, 0, 0, 0, 1, 0, 1.5, 1.5);
    const k = Math.round(seg * 0.22);
    const q = sx < 0 ? centre[k] : centre[seg - k];
    planeDecal(p, I4, CELL.BOLT, SP.lime, q.x, q.y, rT + 0.08, 1, 0, 0, 0, 1, 0, 1.0, 1.3);
    const k2 = Math.round(seg * 0.36);
    const q2 = sx < 0 ? centre[k2] : centre[seg - k2];
    planeDecal(p, I4, CELL.CHEVRON2, SP.white, q2.x, q2.y, rT + 0.08, 1, 0, 0, 0, 1, 0, 1.2 * -sx, 0.9);
  }
  const sp = new Part();
  for (let i = 0; i < seg; i += 3) {
    const a = centre[i];
    const b = centre[Math.min(seg, i + 3)];
    beam(sp, a.x, a.y, 0, b.x, b.y, 0, rT * 1.8, SP.ink);
  }
  return { lit: partGeometry(p), shadow: partGeometry(sp) };
}

// ---------------------------------------------------------------------------------------------
// Barrier (jersey profile across X, length 3.2 along Z, track side = -X)
// ---------------------------------------------------------------------------------------------

export const BARRIER_LEN = 3.2;

function barrier(variant) {
  const p = new Part();
  const sh = new THREE.Shape();
  const pts = [
    [-0.42, -0.4],
    [0.42, -0.4],
    [0.42, 0.18],
    [0.24, 0.42],
    [0.18, 1.15],
    [-0.18, 1.15],
    [-0.24, 0.42],
    [-0.42, 0.18],
  ];
  sh.moveTo(pts[0][0], pts[0][1]);
  for (let k = 1; k < pts.length; k++) sh.lineTo(pts[k][0], pts[k][1]);
  sh.closePath();
  const L = BARRIER_LEN - 0.16;
  const eg = new THREE.ExtrudeGeometry(sh, { depth: L - 0.16, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 1, curveSegments: 1 });
  eg.translate(0, 0, -(L - 0.16) / 2);
  eg.deleteAttribute('uv');
  p.geo(eg, I4, variant % 2 ? SP.cream : SP.orange);
  // track face (upper part, near vertical): hazard top band, chevrons, drips
  const fx = -0.27;
  const pd = (cell, col, cy, cz, w, h, lift) => planeDecal(p, I4, cell, col, fx - lift, cy, cz, 0, 0, 1, 0.08, 1, 0, w, h);
  pd(CELL.HAZARD, SP.white, 0.92, 0, L * 0.98, 0.42, 0.02);
  pd(CELL.CHEVRON2, SP.white, 0.52, -0.5, 1.4, 0.45, 0.04);
  pd(CELL.DRIPS, variant % 2 ? SP.pink : SP.lime, 0.72, 0.6, 1.4, 0.5, 0.03);
  if (variant % 3 === 1) pd(CELL.XMARK, SP.white, 0.5, 0.9, 0.5, 0.5, 0.05);
  return partGeometry(p);
}

// ---------------------------------------------------------------------------------------------

let _P = null;
/** All prototypes (built once, lazily). lite = the low tier's lighter stands and towers. */
export function stadiumProtos() {
  if (_P) return _P;
  _P = { bay: {}, bayEnd: {}, tower: {}, barrier: [barrier(0), barrier(1), barrier(2)] };
  return _P;
}
export function bayProto(n, variant, lite) {
  const P = stadiumProtos();
  const k = `${n}:${variant % 4}:${lite ? 1 : 0}`;
  return P.bay[k] || (P.bay[k] = bay(n, variant % 4, lite));
}
export function bayEndProto(n, variant) {
  const P = stadiumProtos();
  const k = `${n}:${variant % 2}`;
  return P.bayEnd[k] || (P.bayEnd[k] = bayEnd(n, variant % 2));
}
export function towerProto(variant, lite) {
  const P = stadiumProtos();
  const k = `${variant % 2}:${lite ? 1 : 0}`;
  return P.tower[k] || (P.tower[k] = tower(variant % 2, lite));
}
export function screenProto() {
  const P = stadiumProtos();
  return P.screen || (P.screen = screen());
}
export const ARCH_HALF = 21.6;
export const ARCH_H = 13.5;
export function archProto() {
  const P = stadiumProtos();
  return P.arch || (P.arch = arch(ARCH_HALF, ARCH_H));
}
export function barrierProto(variant) {
  return stadiumProtos().barrier[variant % 3];
}
