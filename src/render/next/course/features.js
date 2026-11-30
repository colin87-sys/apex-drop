// APEX DROP next — street-graffiti course feature builders (WS4).
//
// Each builder writes one sim entity (at the sim's exact positions and dimensions) into Parts for
// the merged layers: lit (toon-lit vertex colour + atlas decals, casts shadows), decal (paint on
// the track: splats, stencils, pads), glow (unlit bright bands) and label (zone / record cards).
// Builders run once per entity at spawn time; nothing here runs per frame.
//
// Shape language: chunky bevelled hero forms in the lane colour with a painted gradient (light
// at the top or lip, deep toward the ground), built things on violet-grey concrete with hazard
// stripes, and graffiti from the one decal atlas (atlas.js): stencil chevrons and arrows with
// drips, crown tags, bolts, stars, splats, stickers. Lane colours (palette.js LANE) are the same
// in every biome. Decoration may extend slightly past the sim's collision sizes; the riding
// surfaces (kicker deck, rail top, wall face) follow the sim exactly.

import * as THREE from 'three';
import { PAL, LANE, laneForHex } from './palette.js';
import { CELL } from './atlas.js';
import { decal, boxFaceDecal, groundDecal } from './decals.js';
import { bevelBox, box, cyl, cone, torus, octa, icosa, trs } from './shapes.js';

export const DECAL_LIFT = 0.09;
export const CHEVRON_LIFT = 0.15;

const _v = new THREE.Vector3();
const _o = new THREE.Vector3();
const _L = new THREE.Matrix4();
const _X = new THREE.Vector3();
const _Y = new THREE.Vector3(0, 1, 0);
const _Z = new THREE.Vector3();
const _col = new THREE.Color();

/** World position on the sim ground (toWorld without allocation where possible). */
export function ground(T, s, u, h, out) {
  out.set(T.centerX(s) + u, T.groundY(s, u) + h, -s);
  return out;
}

export function deck(T, s, u, h, out) {
  out.set(T.centerX(s) + u, T.baseY(s) + T.crossOffset(s, u) + h, -s);
  return out;
}

/** Track basis at s: x = right, y = up, z = back (uphill), placed at origin. */
export function basisAt(T, s, origin, out = new THREE.Matrix4()) {
  const a = T.centerXSlope(s);
  const n = Math.hypot(1, a);
  _X.set(1 / n, 0, a / n);
  _Z.set(-a / n, 0, 1 / n);
  out.makeBasis(_X, _Y, _Z);
  out.setPosition(origin);
  return out;
}

function put(part, geo, basis, x, y, z, col, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  trs(x, y, z, rx, ry, rz, sx, sy, sz, _L);
  _L.premultiply(basis);
  part.geo(geo, _L, col);
}

const r1 = (x) => Math.round(x * 10) / 10;

/** Small deterministic generator per entity (same tags on every run and every client). */
function rngFor(id) {
  let a = (Math.imul((id | 0) + 0x9e37, 0x85ebca6b) ^ 0x5bd1e995) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (R, arr) => arr[Math.floor(R() * arr.length) % arr.length];

/** Spray colours that read on every lane colour. */
const TAG_ON = {
  rail: [PAL.pink, PAL.yellow, PAL.white],
  kicker: [PAL.pink, PAL.cyan, PAL.ink],
  rings: [PAL.pink, PAL.ink, PAL.white],
  smash: [PAL.white, PAL.cyan, PAL.yellow],
  pipe: [PAL.cyan, PAL.yellow, PAL.white],
};

// ---------------------------------------------------------------------------------------------
// Ground paint
// ---------------------------------------------------------------------------------------------

/** A paint stripe on the ground from s0 to s1 centred on uc (a function of s, or a number). */
export function stripe(part, T, s0, s1, uc, width, col, lift = DECAL_LIFT) {
  const rows = Math.max(2, Math.ceil((s1 - s0) / 2.2) + 1);
  const cols = Math.max(2, Math.ceil(width / 1.6) + 1);
  const ucf = typeof uc === 'function' ? uc : () => uc;
  part.grid(
    rows,
    cols,
    (i, j, out) => {
      const s = s0 + ((s1 - s0) * i) / (rows - 1);
      const u = ucf(s) - width / 2 + (width * j) / (cols - 1);
      return ground(T, s, u, lift, out);
    },
    () => col,
    null
  );
}

/** Stencil chevron (atlas) painted on the ground, pointing downhill (+s). */
export function chevron(part, T, sTip, uc, w, d, col, lift = DECAL_LIFT + 0.01) {
  groundDecal(part, T, ground, CELL.CHEVRON, col, sTip - d / 2, uc, d, w, lift, 0, 2);
}

/** Lane split paint before a lane feature: two spray splats in the lane colour and a stencil. */
function leadIn(decalPart, T, s, u, lane, R) {
  const lf = DECAL_LIFT - 0.012 + R() * 0.01; // per feature, so neighbouring lanes' splats never z-fight
  groundDecal(decalPart, T, ground, CELL.SPLAT, lane.body, s - 7.5, u + (R() - 0.5) * 1.2, 6.4, 6.0, lf, R() * 6.28);
  groundDecal(decalPart, T, ground, CELL.SPLAT, lane.body, s - 13.5, u + (R() - 0.5) * 2.4, 3.6, 3.4, lf, R() * 6.28);
  chevron(decalPart, T, s - 2.2, u, 2.6, 2.2, PAL.white);
  chevron(decalPart, T, s - 4.8, u, 2.6, 2.2, PAL.white);
}

// ---------------------------------------------------------------------------------------------
// Gantries (zone, chasm, record)
// ---------------------------------------------------------------------------------------------

/**
 * Concrete gantry: two bevelled concrete pillars on hazard-striped footings, a painted beam in
 * the zone colour with a starburst and a tag, and the label card.
 * opts: { s, u, width, height, lane, label (atlas slot index), deckBased, id }
 */
export function arch(parts, T, opts) {
  const { s, u, width: W, height: H, lane, label = null, deckBased = false, id = 0 } = opts;
  const R = rngFor(id + 17);
  const th = 1.3;
  const base = (deckBased ? deck : ground)(T, s, u, 0, _o.clone());
  const B = basisAt(T, s, base);
  const lit = parts.lit;
  for (const side of [-1, 1]) {
    const px = (side * W) / 2;
    const gy = (deckBased ? deck : ground)(T, s, u + px, 0, _v).y - base.y;
    const len = r1(H - gy + 0.4);
    const py = H - len / 2;
    put(lit, bevelBox(th, len, th, 0.24), B, px, py, 0, PAL.concrete);
    const fh = 1.5;
    const fy = gy + fh / 2 - 0.3;
    put(lit, bevelBox(th + 0.7, fh, th + 0.7, 0.2), B, px, fy, 0, PAL.concreteDeep);
    for (const f of ['+z', '-z']) boxFaceDecal(lit, B, CELL.HAZARD, PAL.white, f, px, fy, 0, 0, fh / 2, (th + 0.7) / 2, th + 0.4, 0.62, 0, 0.1);
    const tag = side < 0 ? CELL.CROWN : pick(R, [CELL.XMARK, CELL.BOLT, CELL.CROWN]);
    const tcol = tag === CELL.XMARK ? PAL.white : side < 0 ? PAL.white : PAL.yellow;
    boxFaceDecal(lit, B, tag, tcol, '+z', px, gy + (H - gy) * 0.45, 0, th / 2, 0, th / 2, 1.15, 1.15);
    boxFaceDecal(lit, B, CELL.CHEVRON2, PAL.yellow, '+z', px, gy + (H - gy) * 0.2, 0, th / 2, 0, th / 2, 1.1, 0.8);
  }
  const beamH = 1.6;
  const beamW = r1(W + th + 0.9);
  const beamY = H + beamH / 2;
  put(lit, bevelBox(beamW, beamH, th + 0.3, 0.26), B, 0, beamY, 0, lane.body);
  const hz = (th + 0.3) / 2;
  for (const f of ['+z', '-z']) {
    const sg = f === '+z' ? 1 : -1;
    boxFaceDecal(lit, B, CELL.BURST, PAL.yellow, f, 0, beamY, 0, 0, 0, hz, 2.6, 2.1, sg * beamW * 0.36, 0.1);
    boxFaceDecal(lit, B, CELL.WILD, PAL.white, f, 0, beamY, 0, 0, 0, hz, 2.8, 1.5, -sg * beamW * 0.36, 0);
  }
  boxFaceDecal(lit, B, CELL.DRIPS, PAL.plumDeep, '+z', 0, beamY, 0, 0, 0, hz, beamW * 0.5, 1.0, 0, -0.3);
  if (label !== null) {
    const bw = r1(Math.min(W * 0.62, 14));
    const bh = 2.0;
    const by = H - bh / 2 - 0.1;
    put(lit, bevelBox(bw + 0.4, bh + 0.3, 0.5, 0.14), B, 0, by, 0, PAL.plumDeep);
    labelQuad(parts.label, B, 0, by, 0.27, bw, bh * 0.92, label);
  }
  return B;
}

/** Atlas label quad on the board front (+z). */
function labelQuad(part, B, x, y, z, w, h, slot) {
  if (!part) return;
  const v0 = LABEL_ROWS; // rows in the atlas
  const vTop = 1 - slot / v0;
  const vBot = 1 - (slot + 1) / v0;
  part.grid(
    2,
    2,
    (i, j, out) => out.set(x - w / 2 + w * j, y - h / 2 + h * i, z).applyMatrix4(B),
    () => PAL.cream,
    (i, out) => out.set(x, y, z - 1).applyMatrix4(B),
    (i, j) => [j, i ? vTop : vBot]
  );
}

export const LABEL_ROWS = 10;

// ---------------------------------------------------------------------------------------------
// Ramps (mega kicker, mini kicker, ring launch ramp, chasm launch deck)
// ---------------------------------------------------------------------------------------------

/**
 * Rounded wedge following the sim lift exactly: deck height = t^2 * lip above the ground at every
 * (s, u). Closed solid (top with rounded edges, side panels, lip face), outward wound. The deck
 * and the sides carry a painted gradient; the toe is dusted with snow (or dirt).
 * cols: { light, top, deep, side, sideDeep, lip, chev, toe }
 * deco: { R, tags: [colours], sides: true } adds side tags, lip drips and toe drifts.
 */
export function ramp(part, T, { s, u, length, width, lip, cols: cols0, chevrons = 2, deckBased = false, deco = null }) {
  let cols = cols0;
  const pos = deckBased ? deck : ground;
  const hw = width / 2;
  const nMain = Math.max(8, Math.min(14, Math.round(length / 1.25)));
  const lipT = 0.87;
  const ts = [];
  for (let k = 0; k <= nMain; k++) ts.push((lipT * k) / nMain);
  ts.push(lipT, 0.935, 1);
  const rows = ts.length;
  const lift = (t) => t * t * lip;
  const rad = (L) => Math.min(0.42, L * 0.45, hw * 0.3);
  // cross-section: 3 arc pts + 3 flat + 3 arc pts across the top
  const ARC = [Math.PI, Math.PI * 0.75, Math.PI * 0.5];
  const prof = (t, j, out) => {
    const L = lift(t);
    const r = rad(L);
    if (j < 3) {
      const a = ARC[j];
      return out.set(-hw + r + Math.cos(a) * r, L - r + Math.sin(a) * r);
    }
    if (j < 6) {
      const f = (j - 2) / 4;
      return out.set(-hw + r + (2 * hw - 2 * r) * f, L);
    }
    const a = Math.PI - ARC[8 - j];
    return out.set(hw - r + Math.cos(a) * r, L - r + Math.sin(a) * r);
  };
  const p2 = new THREE.Vector2();
  const S = (t) => s + t * length;
  const inside = (i, out) => pos(T, S(ts[i]), u, Math.max(lift(ts[i]) * 0.45, 0.06) - 0.14, out);
  const toe = cols.toe || null;
  cols = { light: cols.top, deep: cols.top, sideDeep: cols.side, ...cols };
  // deck: deep at the toe -> body -> light at the lip; the first metre or so is dusted with snow
  const deckCol = (t) => {
    if (t < 0.5) _col.copy(cols.deep).lerp(cols.top, t / 0.5);
    else _col.copy(cols.top).lerp(cols.light, Math.min(1, (t - 0.5) / 0.45));
    if (toe && t < 0.12) _col.lerp(toe, 1 - t / 0.12);
    return _col;
  };
  part.grid(
    rows,
    9,
    (i, j, out) => {
      prof(ts[i], j, p2);
      return pos(T, S(ts[i]), u + p2.x, p2.y, out);
    },
    (i, j) => (j === 0 || j === 8 ? _col.copy(deckCol(ts[i])).lerp(cols.side, 0.35) : deckCol(ts[i])),
    inside
  );
  for (const side of [-1, 1]) {
    const topJ = side < 0 ? 1 : 0;
    part.grid(
      rows,
      2,
      (i, j, out) => {
        if (j === topJ) {
          prof(ts[i], side < 0 ? 0 : 8, p2);
          return pos(T, S(ts[i]), u + p2.x, p2.y, out);
        }
        return pos(T, S(ts[i]), u + side * (hw + 0.12), -0.25, out);
      },
      (i, j) => (j === topJ ? cols.side : cols.sideDeep || cols.side),
      inside
    );
  }
  // lip face
  const pts = [pos(T, S(1), u - hw - 0.12, -0.25, new THREE.Vector3())];
  for (let j = 0; j < 9; j++) {
    prof(1, j, p2);
    pts.push(pos(T, S(1), u + p2.x, p2.y, new THREE.Vector3()));
  }
  pts.push(pos(T, S(1), u + hw + 0.12, -0.25, new THREE.Vector3()));
  part.fan(pts, cols.lip, pos(T, S(0.9), u, lift(0.9) * 0.4, new THREE.Vector3()));

  // side walls: chunky bevelled cheeks straddling both deck edges from the toe to the lip,
  // standing proud of the deck (the ramp silhouette reads as a built jump, not a wedge), and a
  // snow cap slab over the lip with drifts piled on its corners
  if (deco && deco.cheeks !== false) {
    const cIn = hw - 0.3;
    const cOut = hw + 0.2;
    const up = 0.42;
    const PRO = [
      [cOut, -0.25],
      [cOut, 0.0],
      [cOut - 0.08, up - 0.02],
      [cOut - 0.14, up + 0.06],
      [cIn + 0.1, up + 0.06],
      [cIn, up - 0.04],
      [cIn, -0.3],
    ];
    const tsC = ts.filter((t) => t >= 0.1);
    const capCol = (j) => (j >= 3 && j <= 4 ? cols.cheekTop || cols.lip : j < 3 ? cols.sideDeep || cols.side : cols.lip);
    for (const side of [-1, 1]) {
      const PR = side > 0 ? PRO : PRO.slice().reverse();
      part.grid(
        tsC.length,
        PR.length,
        (i, j, out) => {
          const t = tsC[i];
          const L = Math.max(lift(t), 0.0);
          const [x, y] = PR[j];
          // the cheek rises with the deck; near the toe it fades into the snow
          const yy = y < 0 ? -0.25 : L + y * Math.min(1, t * 3);
          return pos(T, S(t), u + side * x, yy, out);
        },
        (i, j) => capCol(side > 0 ? j : PR.length - 1 - j),
        (i, out) => pos(T, S(tsC[i]), u + side * (hw - 0.05), lift(tsC[i]) * 0.5 - 0.2, out)
      );
      // end cap at the lip
      const pts = [];
      for (const [x, y] of PRO) pts.push(pos(T, S(1) + 0.01, u + side * x, Math.max(-0.25, y < 0 ? -0.25 : lip + y), new THREE.Vector3()));
      part.fan(pts, cols.lip, pos(T, S(0.95), u + side * (hw - 0.05), lip * 0.7, new THREE.Vector3()));
    }
    if (cols.cap) {
      // snow cap: a thick bevelled slab over the lip edge (overhangs the lip face a little)
      const mid = pos(T, S(0.975), u, 0, new THREE.Vector3());
      const B = basisAt(T, S(0.975), mid);
      const top = pos(T, S(0.975), u, lift(0.975), new THREE.Vector3()).y - mid.y;
      const pitch = Math.atan2(lift(1) - lift(0.95), 0.05 * length);
      put(part, bevelBox(r1(2 * hw - 0.5), 0.34, r1(Math.max(0.9, 0.06 * length)), 0.12), B, 0, top + 0.04, 0.0, cols.cap, pitch);
      for (const sx of [-1, 1]) {
        put(part, icosa(1), B, sx * (hw - 0.55), top + 0.32, -0.05, cols.cap, 0, sx, 0, 0.75, 0.32, 0.6);
      }
      put(part, icosa(1), B, 0.3, top + 0.24, 0.05, cols.cap, 0, 0.7, 0, 1.1, 0.22, 0.5);
    }
  }

  // stencil chevrons on the deck, pointing at the lip, drips running back down the ramp
  const cw = Math.min(hw - rad(lift(0.5)) - 0.15, hw * 0.78);
  const inDeck = (out) => pos(T, S(0.6), u, lift(0.6) * 0.3, out);
  for (let k = 0; k < chevrons; k++) {
    const tTip = chevrons === 1 ? 0.8 : 0.42 + (k * 0.46) / Math.max(1, chevrons - 1);
    // each chevron fills its share of the deck (the key art's chevrons span the whole ramp)
    const dl = length * (chevrons >= 3 ? 0.235 : chevrons === 2 ? 0.3 : 0.4);
    const t1 = Math.min(0.96, tTip);
    const t0 = Math.max(0.05, t1 - dl / length);
    decal(
      part,
      CELL.CHEVRON,
      cols.chev,
      (a, b, out) => {
        const t = t0 + (t1 - t0) * b;
        return pos(T, S(t), u + (a - 0.5) * 2 * cw, lift(t) + 0.035, out);
      },
      inDeck,
      5,
      2
    );
  }
  if (!deco) return;
  const R = deco.R;
  // snow dusting sprayed over the upper deck (under the chevrons): breaks the big paint field
  if (cols.cap) {
    for (let k = 0; k < 5; k++) {
      const tc = [0.55, 0.66, 0.76, 0.86, 0.94][k] + (R() - 0.5) * 0.03;
      const uc = (k % 2 ? 1 : -1) * (0.25 + R() * 0.3) * (hw - 1.1);
      const sz = 1.3 + R() * 0.8;
      const rot = R() * 6.28;
      const cr = Math.cos(rot);
      const sr = Math.sin(rot);
      decal(
        part,
        CELL.SPLAT,
        cols.cap,
        (a, b, out) => {
          const x = (a - 0.5) * sz;
          const y = (b - 0.5) * sz;
          const t = Math.min(0.995, Math.max(0.02, tc + (x * sr + y * cr) / length));
          return pos(T, S(t), u + Math.max(-hw + 0.3, Math.min(hw - 0.3, uc + x * cr - y * sr)), lift(t) + 0.022, out);
        },
        null,
        4,
        4
      );
    }
  }
  // side panels: point at height y above ground at t, lifted off the panel
  const cheeks = deco.cheeks !== false;
  const sideAt = (side, t, y, out, lf = 0.035) => {
    if (cheeks) return pos(T, S(t), u + side * (hw + 0.2 + lf), y, out);
    const L = lift(t);
    const top = L - rad(L);
    const f = Math.min(1, Math.max(0, (y + 0.25) / Math.max(0.05, top + 0.25)));
    const x = hw + 0.12 * (1 - f) + lf;
    return pos(T, S(t), u + side * x, y, out);
  };
  const inBody = (out) => pos(T, S(0.75), u, lift(0.75) * 0.4, out);
  const edge = cheeks ? (t) => (t < 0.1 ? 0 : lift(t) * 0.98) : (t) => lift(t) - rad(lift(t));
  // the biggest tag of aspect asp (w / h) whose far end sits at tb and that fits under the edge
  const sideTag = (side, cell, col, tb, asp, hMax, y0, lf) => {
    for (let h = hMax; h >= 0.6; h -= 0.1) {
      const ta = tb - (h * asp) / length;
      if (ta < 0.05) continue;
      if (y0 + h > edge(ta) - 0.1) continue;
      decal(
        part,
        cell,
        col,
        (a, b, out) => sideAt(side, side > 0 ? ta + (tb - ta) * a : tb - (tb - ta) * a, y0 + h * b, out, lf),
        inBody,
        2,
        3
      );
      return ta;
    }
    return tb;
  };
  const ASP = { [CELL.WILD]: 1.8, [CELL.ZIGZAG]: 1.9, [CELL.BURST]: 1.15, [CELL.BOLT]: 0.85, [CELL.SPLAT]: 1.1, [CELL.XMARK]: 1, [CELL.CROWN]: 1.1, [CELL.STAR]: 1 };
  const tags = deco.tags;
  for (const side of [-1, 1]) {
    // big tag toward the lip, a splat or sticker further down
    const big = pick(R, [CELL.WILD, CELL.ZIGZAG, CELL.BURST, CELL.BOLT]);
    const bigCol = big === CELL.WILD ? PAL.white : pick(R, tags);
    const ta = sideTag(side, big, bigCol, 0.97, ASP[big], lip * 0.62, 0.12, 0.035);
    const small = pick(R, [CELL.SPLAT, CELL.XMARK, CELL.CROWN, CELL.STAR]);
    const smallCol = small === CELL.XMARK ? PAL.white : pick(R, tags);
    sideTag(side, small, smallCol, ta - 0.04, ASP[small], lip * 0.4, 0.08, 0.035);
    // paint drips from the top edge near the lip (over the tags)
    const da = 0.62;
    const db = 0.99;
    decal(
      part,
      CELL.DRIPS,
      deco.drip || PAL.pink,
      (a, b, out) => {
        const t = side > 0 ? da + (db - da) * a : db - (db - da) * a;
        const top = edge(t) - 0.01;
        return sideAt(side, t, top - (1 - b) * Math.min(1.1, top * 0.6), out, 0.055);
      },
      inBody,
      2,
      5
    );
  }
  // drifts of snow (or dirt) piled against the toe and the sides
  if (toe) {
    for (const side of [-1, 1]) {
      for (const [t, sc] of [
        [0.08, 1.0],
        [0.45, 0.8],
        [0.85, 1.15],
      ]) {
        const w = pos(T, S(t), u + side * (hw + 0.25), -0.1, new THREE.Vector3());
        const B = basisAt(T, S(t), w);
        put(part, icosa(1), B, 0, 0, 0, toe, 0, R() * 3, 0, 0.9 * sc, 0.42 * sc, 1.5 * sc);
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Feature builders
// ---------------------------------------------------------------------------------------------

/** Rail: chunky cyan tube with stickers and drips on sticker-bombed posts and hazard footings. */
export function buildRail(parts, T, feat) {
  const lane = LANE.rail;
  const R0 = rngFor(feat.id);
  const R = 0.4;
  const n = 26;
  const CAP = 3;
  const cs = [];
  const ts = [];
  const rs = [];
  const at = (t, out) => ground(T, feat.s + t * feat.length, feat.u + Math.sin(t * Math.PI) * feat.kinkU, feat.height - R + 0.05, out);
  const c0 = new THREE.Vector3();
  const c1 = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const c = at(t, new THREE.Vector3());
    at(Math.max(0, t - 0.01), c0);
    at(Math.min(1, t + 0.01), c1);
    cs.push(c);
    ts.push(c1.clone().sub(c0).normalize());
    rs.push(R);
  }
  const rowsC = [];
  const rowsT = [];
  const rowsR = [];
  for (let k = CAP; k >= 1; k--) {
    const ph = (k / CAP) * (Math.PI / 2);
    rowsC.push(cs[0].clone().addScaledVector(ts[0], -R * Math.sin(ph)));
    rowsT.push(ts[0]);
    rowsR.push(R * Math.cos(ph) + 1e-4);
  }
  for (let i = 0; i <= n; i++) {
    rowsC.push(cs[i]);
    rowsT.push(ts[i]);
    rowsR.push(rs[i]);
  }
  for (let k = 1; k <= CAP; k++) {
    const ph = (k / CAP) * (Math.PI / 2);
    rowsC.push(cs[n].clone().addScaledVector(ts[n], R * Math.sin(ph)));
    rowsT.push(ts[n]);
    rowsR.push(R * Math.cos(ph) + 1e-4);
  }
  const RAD = 10;
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const W = new THREE.Vector3(0, 1, 0);
  // painted tube: light on top, deep underneath; deep joint bands every few metres
  const band = (i) => {
    const k = i - CAP;
    return k > 0 && k < n && k % 6 === 0;
  };
  parts.lit.grid(
    rowsC.length,
    RAD,
    (i, j, out) => {
      right.crossVectors(rowsT[i], W).normalize();
      up.crossVectors(right, rowsT[i]);
      const a = (j / RAD) * Math.PI * 2;
      return out.copy(rowsC[i]).addScaledVector(right, Math.cos(a) * rowsR[i]).addScaledVector(up, Math.sin(a) * rowsR[i]);
    },
    (i, j) => {
      if (i < CAP + 1 || i > rowsC.length - CAP - 2 || band(i)) return lane.deep;
      const sn = Math.sin((j / RAD) * Math.PI * 2);
      return sn < -0.5 ? lane.deep : lane.body;
    },
    (i, out) => out.copy(rowsC[Math.min(Math.max(i, CAP), rowsC.length - CAP - 1)]),
    null,
    true
  );
  // frame at t (tube centre, right, up)
  const fr = (t, c, r, u2) => {
    at(t, c);
    at(Math.max(0, t - 0.01), c0);
    at(Math.min(1, t + 0.01), c1);
    const tg = c1.sub(c0).normalize();
    r.crossVectors(tg, W).normalize();
    u2.crossVectors(r, tg);
  };
  const fc = new THREE.Vector3();
  const fR = new THREE.Vector3();
  const fU = new THREE.Vector3();
  // hard white specular stripe along the top of the tube (glow layer: never shaded)
  {
    const rows = n + 1;
    parts.glow.grid(
      rows,
      2,
      (i, j, out) => {
        const t = 0.04 + (0.92 * i) / (rows - 1);
        fr(t, fc, fR, fU);
        const ang = Math.PI * 0.5 + (j ? 0.28 : 0.02);
        return out.copy(fc).addScaledVector(fR, Math.cos(ang) * (R + 0.012)).addScaledVector(fU, Math.sin(ang) * (R + 0.012));
      },
      () => PAL.glowCream,
      (i, out) => {
        fr(0.04 + (0.92 * i) / (rows - 1), fc, fR, fU);
        return out.copy(fc);
      }
    );
  }
  // stickers wrapped on the tube sides
  const stickers = [CELL.STARSTICKER, CELL.SMILEY, CELL.XMARK];
  const tubeSticker = (tc, side, cell, size) => {
    const dt = size / feat.length;
    const span = (size * 0.9) / R;
    const phi = side > 0 ? 0 : Math.PI;
    decal(
      parts.lit,
      cell,
      PAL.white,
      (a, b, out) => {
        const t = tc + (side > 0 ? a - 0.5 : 0.5 - a) * dt;
        fr(t, fc, fR, fU);
        const ang = phi + (side > 0 ? b - 0.5 : 0.5 - b) * span;
        return out.copy(fc).addScaledVector(fR, Math.cos(ang) * (R + 0.014)).addScaledVector(fU, Math.sin(ang) * (R + 0.014));
      },
      (out) => at(tc, out),
      4,
      2
    );
  };
  for (const side of [-1, 1]) {
    tubeSticker(0.1 + R0() * 0.08, side, pick(R0, stickers), 0.58);
    tubeSticker(0.42 + R0() * 0.1, side, pick(R0, stickers), 0.52);
    tubeSticker(0.78 + R0() * 0.1, side, pick(R0, stickers), 0.58);
  }
  // cyan paint drips hanging under the tube (two-sided sheet)
  for (const [ta, tb] of [
    [0.2, 0.34],
    [0.56, 0.68],
  ]) {
    for (const side of [-1, 1]) {
      decal(
        parts.lit,
        CELL.DRIPS,
        lane.body,
        (a, b, out) => {
          const t = side > 0 ? ta + (tb - ta) * a : tb - (tb - ta) * a;
          fr(t, fc, fR, fU);
          return out.copy(fc).addScaledVector(fR, side * 0.02).addScaledVector(fU, -R * 0.55 - (1 - b) * 1.05);
        },
        (out) => {
          fr((ta + tb) / 2, fc, fR, fU);
          return out.copy(fc).addScaledVector(fR, -side * 1).addScaledVector(fU, -R);
        },
        2,
        4
      );
    }
  }
  // posts and footings
  for (const t of [0.1, 0.5, 0.9]) {
    const top = at(t, new THREE.Vector3());
    const g = ground(T, feat.s + t * feat.length, feat.u + Math.sin(t * Math.PI) * feat.kinkU, 0, new THREE.Vector3());
    const B = basisAt(T, feat.s + t * feat.length, g);
    const len = r1(top.y - g.y);
    put(parts.lit, bevelBox(0.5, len, 0.5, 0.08), B, 0, len / 2 - 0.02, 0, PAL.plumDeep);
    const fh = 0.5;
    put(parts.lit, bevelBox(0.95, fh, 0.95, 0.1), B, 0, fh / 2 - 0.08, 0, PAL.concrete);
    for (const f of ['+z', '-z', '+x', '-x']) boxFaceDecal(parts.lit, B, CELL.HAZARD, PAL.white, f, 0, fh / 2 - 0.08, 0, 0.475, fh / 2, 0.475, 0.78, 0.26, 0, 0.02);
    // sticker-bombed posts: a tag on every face (yellow bolt / X / sticker), both ends visible
    for (const f of ['+z', '-z', '+x', '-x']) {
      const cell = pick(R0, [CELL.BOLT, CELL.XMARK, CELL.STARSTICKER, CELL.BOLT, CELL.CROWN]);
      const col = cell === CELL.BOLT || cell === CELL.CROWN ? PAL.yellow : PAL.white;
      boxFaceDecal(parts.lit, B, cell, col, f, 0, len * 0.58, 0, 0.25, 0, 0.25, 0.46, 0.46);
    }
  }
  leadIn(parts.decal, T, feat.s, feat.u, lane, R0);
}

/** Mega kicker: signal-yellow wedge, black stencil chevrons, side tags, drips, snow drifts. */
export function buildKicker(parts, T, feat) {
  const lane = LANE.kicker;
  const R = rngFor(feat.id);
  const biome = T.getBiomeInfo(feat.s).biome.id;
  ramp(parts.lit, T, {
    s: feat.s,
    u: feat.u,
    length: feat.length,
    width: feat.width,
    lip: feat.lipHeight,
    cols: kickerCols(biome),
    chevrons: 3,
    deco: { R, tags: TAG_ON.kicker, drip: PAL.pink },
  });
  leadIn(parts.decal, T, feat.s, feat.u, lane, R);
}

function kickerCols(biome) {
  const lane = LANE.kicker;
  return {
    light: lane.light,
    top: lane.body,
    deep: lane.deep,
    side: lane.body,
    sideDeep: lane.deep,
    lip: lane.deep,
    cheekTop: PAL.ink,
    chev: PAL.ink,
    toe: biome === 'canyon' ? PAL.dirt : PAL.snow,
    cap: biome === 'canyon' ? PAL.cream : PAL.snow,
  };
}

/** Sky rings feature: lime launch ramp + glow updraft bands; rings are dynamic. */
export function buildRingsFeature(parts, T, feat) {
  const lane = LANE.rings;
  const R = rngFor(feat.id);
  const biome = T.getBiomeInfo(feat.s).biome.id;
  ramp(parts.lit, T, {
    s: feat.s,
    u: feat.u,
    length: feat.length,
    width: feat.width,
    lip: feat.lipHeight,
    cols: { light: lane.light, top: lane.body, deep: lane.deep, side: lane.body, sideDeep: lane.deep, lip: lane.deep, chev: PAL.ink, toe: biome === 'canyon' ? PAL.dirt : PAL.snow },
    deco: { R, tags: TAG_ON.rings, drip: PAL.pink },
  });
  const lipW = ground(T, feat.s + feat.length, feat.u, feat.lipHeight, new THREE.Vector3());
  const B = basisAt(T, feat.s + feat.length, lipW);
  for (const [y, r] of [
    [1.6, 2.0],
    [3.4, 2.4],
  ]) {
    put(parts.glow, torus(r, 0.14, 4, 20), B, 0, y, 0, lane.glow, Math.PI / 2);
  }
  leadIn(parts.decal, T, feat.s, feat.u, lane, R);
}

/** Smash lane: orange stencil chevrons and splats on the track; crates are dynamic. */
export function buildSmash(parts, T, feat) {
  const lane = LANE.smash;
  const R = rngFor(feat.id);
  for (let k = 0; k < 6; k++) {
    chevron(parts.decal, T, feat.s + 4 + k * 6.2, feat.u, feat.width * 0.62, 2.6, k % 2 ? lane.body : PAL.white);
  }
  for (let k = 0; k < 3; k++) {
    groundDecal(parts.decal, T, ground, CELL.SPLAT, lane.body, feat.s + 6 + k * 12 + R() * 4, feat.u + (R() - 0.5) * feat.width, 3.2, 3.0, DECAL_LIFT - 0.004, R() * 6.28);
  }
  leadIn(parts.decal, T, feat.s, feat.u, lane, R);
}

/**
 * Star wall: hot pink curved quarter wall (transition radius 3.4 m to vertical) on the
 * feature's wallSide, concrete coping and end blocks, three yellow stars, a white zig-zag tag,
 * drips under the coping. The riding surface passes the sim's wall-ride path (u offset 0 -> 1.4,
 * h 0.6 -> 3.7).
 */
export function buildWall(parts, T, feat) {
  const lane = LANE.pipe;
  const Rr = rngFor(feat.id);
  const side = feat.wallSide;
  const X0 = -2.0;
  const R = 3.4;
  const BACK = X0 + R + 0.55;
  const n = 18;
  const NF = 9;
  const ts = [];
  for (let i = 0; i <= n; i++) ts.push(i / n);
  // a long wall with sloped ends: a plateau over most of its length (reads as a wall, not a hump)
  const top = (t) => 2.4 + 2.7 * Math.pow(Math.min(1, Math.sin(t * Math.PI) * 2.6), 0.6);
  const S = (t) => feat.s + t * feat.length;
  const U = (x) => feat.u + side * x;
  const faceLen = (Ht) => {
    const yc = Math.min(Ht, R);
    return R * Math.acos(1 - yc / R) + Math.max(0, Ht - R);
  };
  // point at arc length d along the face (from the toe), with its normal (into the open side)
  const faceD = (Ht, d, out, nrm) => {
    const yc = Math.min(Ht, R);
    const arcL = R * Math.acos(1 - yc / R);
    if (d <= arcL) {
      const ph = d / R;
      if (nrm) nrm.set(-Math.sin(ph), Math.cos(ph));
      return out.set(X0 + R * Math.sin(ph), R - R * Math.cos(ph));
    }
    if (nrm) nrm.set(-1, 0);
    return out.set(X0 + R, R + (d - arcL));
  };
  // riding face sample k of NF at top height Ht: toe dip, circle, then vertical
  const facePt = (Ht, k, out) => {
    if (k === 0) return out.set(X0 - 0.3, -0.2);
    const L = faceLen(Ht);
    return faceD(Ht, (L * (k - 1)) / (NF - 2), out, null);
  };
  const q = new THREE.Vector2();
  const qn = new THREE.Vector2();
  const inside = (i, out) => ground(T, S(ts[i]), U(BACK - 0.6), Math.min(1.2, top(ts[i]) * 0.3), out);
  const lit = parts.lit;
  // face: painted gradient, deep at the toe -> body -> light at the top
  lit.grid(
    n + 1,
    NF,
    (i, j, out) => {
      facePt(top(ts[i]), j, q);
      return ground(T, S(ts[i]), U(q.x), q.y, out);
    },
    (i, j) => {
      const f = j / (NF - 1);
      return f < 0.45 ? _col.copy(lane.deep).lerp(lane.body, f / 0.45) : _col.copy(lane.body).lerp(lane.light, (f - 0.45) / 0.55);
    },
    inside
  );
  // flat top from the face's top edge to the back
  lit.grid(
    n + 1,
    2,
    (i, j, out) => {
      const Ht = top(ts[i]);
      facePt(Ht, NF - 1, q);
      return ground(T, S(ts[i]), U(j ? BACK : q.x), Ht, out);
    },
    () => lane.deep,
    inside
  );
  // back face
  lit.grid(
    n + 1,
    2,
    (i, j, out) => ground(T, S(ts[i]), U(BACK), j ? top(ts[i]) : -0.25, out),
    (i, j) => (j ? lane.body : lane.deep),
    inside
  );
  // concrete coping tube along the top edge (on the lane side)
  const RC = 0.26;
  const RADC = 7;
  const cc = [];
  for (let i = 0; i <= n; i++) {
    const Ht = top(ts[i]);
    facePt(Ht, NF - 1, q);
    cc.push(ground(T, S(ts[i]), U(q.x + 0.05), Ht + 0.02, new THREE.Vector3()));
  }
  const tan = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const W = new THREE.Vector3(0, 1, 0);
  lit.grid(
    n + 1,
    RADC,
    (i, j, out) => {
      tan.subVectors(cc[Math.min(n, i + 1)], cc[Math.max(0, i - 1)]).normalize();
      right.crossVectors(tan, W).normalize();
      up.crossVectors(right, tan);
      const a = (j / RADC) * Math.PI * 2;
      return out.copy(cc[i]).addScaledVector(right, Math.cos(a) * RC).addScaledVector(up, Math.sin(a) * RC);
    },
    () => PAL.concrete,
    (i, out) => out.copy(cc[i]),
    null,
    true
  );
  // end caps: concrete
  for (const [i, t] of [
    [0, 0],
    [n, 1],
  ]) {
    const Ht = top(t);
    const pts = [ground(T, S(t), U(BACK), -0.25, new THREE.Vector3())];
    for (let k = 0; k < NF; k++) {
      facePt(Ht, k, q);
      pts.push(ground(T, S(t), U(q.x), q.y, new THREE.Vector3()));
    }
    pts.push(ground(T, S(t), U(BACK), Ht, new THREE.Vector3()));
    const inner = ground(T, S(i === 0 ? 0.08 : 0.92), U(BACK - 0.8), 0.6, new THREE.Vector3());
    lit.fan(pts, lane.deep, inner);
  }
  // ---- graffiti on the riding face. Cell u runs along s, mirrored per side so it reads.
  const sg = -side;
  const inWall = (tc) => (out) => ground(T, S(tc), U(BACK - 0.3), 1.0, out);
  const faceDecal = (cell, col, tc, wlen, dc, h, lift = 0.045, rows = 4) => {
    const dt = wlen / feat.length;
    decal(
      lit,
      cell,
      col,
      (a, b, out) => {
        const t = tc + sg * (a - 0.5) * dt;
        const Ht = top(t);
        const d = Math.min(faceLen(Ht) - 0.12, Math.max(0.05, dc + (b - 0.5) * h));
        faceD(Ht, d, q, qn);
        return ground(T, S(t), U(q.x + qn.x * lift), q.y + qn.y * lift, out);
      },
      inWall(tc),
      rows,
      3
    );
  };
  for (const tc of [0.3, 0.5, 0.7]) faceDecal(CELL.STAR, PAL.yellow, tc, 3.0, 3.9, 3.0, 0.05);
  for (const tc of [0.27, 0.45, 0.63]) faceDecal(CELL.ZIGZAG, PAL.white, tc, 5.8, 1.05, 1.5, 0.04);
  faceDecal(CELL.CROWN, pick(Rr, [PAL.cyan, PAL.yellow]), 0.84, 2.0, 2.0, 1.9, 0.045);
  faceDecal(CELL.SPLAT, PAL.cyan, 0.14, 2.2, 1.2, 2.0, 0.04);
  // drips under the coping, along the tall middle of the wall
  for (const tc of [0.33, 0.5, 0.67]) {
    const dt = 5.6 / feat.length;
    decal(
      lit,
      CELL.DRIPS,
      PAL.white,
      (a, b, out) => {
        const t = tc + sg * (a - 0.5) * dt;
        const Ht = top(t);
        const L = faceLen(Ht);
        faceD(Ht, L - 0.2 - (1 - b) * 1.2, q, qn);
        return ground(T, S(t), U(q.x + qn.x * 0.055), q.y + qn.y * 0.055, out);
      },
      inWall(tc),
      3,
      3
    );
  }
  // back face: a big tag and a splat for the neighbouring lanes
  const backDecal = (cell, col, tc, wlen, y0, y1) => {
    const dt = wlen / feat.length;
    decal(
      lit,
      cell,
      col,
      (a, b, out) => {
        const t = tc + side * (a - 0.5) * dt;
        return ground(T, S(t), U(BACK + 0.04), Math.min(top(t) - 0.15, y0 + (y1 - y0) * b), out);
      },
      (out) => ground(T, S(tc), U(BACK - 1), 1, out),
      2,
      3
    );
  };
  backDecal(CELL.WILD, PAL.white, 0.42, 6.0, 0.4, 3.6);
  backDecal(CELL.CROWN, PAL.yellow, 0.66, 2.4, 1.0, 3.3);
  // end blocks: hazard band and a sticker on the approach end (faces uphill)
  const sgx = side;
  const endDecal = (cell, col, xc, yc, w, h) => {
    decal(
      lit,
      cell,
      col,
      (a, b, out) => ground(T, S(0) - 0.04, U(xc + sgx * 0 + (a - 0.5) * w * sgx), yc + (b - 0.5) * h, out),
      (out) => ground(T, S(0.05), U(xc), yc, out),
      2,
      2
    );
  };
  endDecal(CELL.HAZARD, PAL.white, 1.2, 0.25, 1.4, 0.42);
  endDecal(CELL.STARSTICKER, PAL.white, 1.25, 0.95, 0.85, 0.85);
  leadIn(parts.decal, T, feat.s, feat.u, lane, Rr);
}

export function buildFeature(parts, T, feat) {
  if (feat.type === 'rail') buildRail(parts, T, feat);
  else if (feat.type === 'kicker') buildKicker(parts, T, feat);
  else if (feat.type === 'rings') buildRingsFeature(parts, T, feat);
  else if (feat.type === 'smash') buildSmash(parts, T, feat);
  else if (feat.type === 'pipe') buildWall(parts, T, feat);
}

/** Bonus roller: smaller signal-yellow wedge with one stencil chevron and a side tag. */
export function buildMiniKicker(parts, T, k) {
  const biome = T.getBiomeInfo(k.s).biome.id;
  ramp(parts.lit, T, {
    s: k.s,
    u: k.u,
    length: k.length,
    width: k.width,
    lip: k.lipHeight,
    cols: kickerCols(biome),
    chevrons: 1,
    deco: { R: rngFor(k.id), tags: TAG_ON.kicker, drip: PAL.pink },
  });
}

/** Chasm launcher: wide lime launch deck (sim lip 3.4 m), full-width labelled gantry, crystals. */
export function buildChasm(parts, T, cl, labelSlot) {
  const lane = LANE.rings;
  const R = rngFor(cl.id);
  ramp(parts.lit, T, {
    s: cl.s,
    u: 0,
    length: cl.sLip - cl.s,
    width: 19,
    lip: 3.4,
    cols: { light: lane.light, top: lane.body, deep: lane.deep, side: lane.body, sideDeep: lane.deep, lip: lane.deep, chev: PAL.ink, toe: PAL.snow },
    chevrons: 3,
    deco: { R, tags: TAG_ON.rings, drip: PAL.pink },
  });
  arch(parts, T, { s: cl.s, u: 0, width: 20, height: 9.5, lane: { body: PAL.violet }, label: labelSlot, deckBased: true, id: cl.id });
  // chunky faceted ice crystals down in the gap
  for (let i = 0; i < 6; i++) {
    const spS = cl.gapStart + 14 + i * 16;
    const spU = (i % 2 === 0 ? -1 : 1) * (10 + (i % 3) * 4);
    const w = deck(T, spS, spU, -16, new THREE.Vector3());
    const B = basisAt(T, spS, w);
    const lean = (i % 2 ? 1 : -1) * 0.12;
    put(parts.lit, cyl(3.2, 4.0, 22, 6), B, 0, 0, 0, i % 2 ? PAL.ice : PAL.iceDeep, 0, 0, lean);
    put(parts.lit, cone(3.2, 8, 6), B, -Math.sin(lean) * 15, 15 * Math.cos(lean), 0, PAL.iceLight, 0, 0, lean);
  }
}

/** Zone gate: full-width concrete gantry with the zone colour on its beam and its label card. */
export function buildZoneGate(parts, T, zg, labelSlot) {
  const lane = zoneLane(zg.color);
  arch(parts, T, { s: zg.s, u: 0, width: 21.5, height: 9.4, lane, label: labelSlot, deckBased: true, id: zg.id });
}

function zoneLane(hex) {
  const l = laneForHex(hex);
  return { body: l.body, deep: l.deep, glow: l.glow };
}

/** Personal-best finish gantry: yellow beam, gem finials, checker finish line. */
export function buildRecordArch(parts, T, bestDist, labelSlot) {
  const lane = LANE.kicker;
  const B = arch(parts, T, { s: bestDist, u: 0, width: 20, height: 9.6, lane, label: labelSlot, deckBased: true, id: 7 });
  for (const side of [-1, 1]) put(parts.lit, octa(0.8), B, side * 10, 9.6 + 2.4, 0, PAL.yellow, 0, 0, 0, 1, 1.4, 1);
  const n = 10;
  for (let k = 0; k < n; k++) {
    const u0 = -10 + (20 * k) / n;
    stripe(parts.decal, T, bestDist - 0.5, bestDist + 0.5, u0 + 1, 2, k % 2 ? PAL.ink : PAL.white);
  }
}

/**
 * Butter (cyan) / turbo (yellow) pad: pad paint with three stencil chevrons between concrete
 * kerbs with hazard stripes. flashed = true builds the lime 'triggered' colouring (same
 * topology, for recolor).
 */
export function buildPad(parts, T, pad, flashed = false) {
  const lane = flashed ? LANE.rings : pad.kind === 'butter' ? LANE.rail : LANE.kicker;
  const s0 = pad.s;
  const s1 = pad.s + pad.length;
  stripe(parts.decal, T, s0, s1, pad.u, pad.width, lane.body);
  const chev = pad.kind === 'butter' && !flashed ? PAL.white : PAL.ink;
  for (let k = 0; k < 3; k++) {
    chevron(parts.decal, T, s0 + pad.length * (0.32 + k * 0.25), pad.u, pad.width * 0.7, Math.min(3.2, pad.length * 0.2), chev);
  }
  const rows = Math.max(2, Math.ceil(pad.length / 2.5) + 1);
  const PRO = [
    [-0.24, -0.1],
    [-0.24, 0.22],
    [-0.14, 0.34],
    [0.14, 0.34],
    [0.24, 0.22],
    [0.24, -0.1],
  ];
  for (const side of [-1, 1]) {
    const uc = pad.u + side * (pad.width / 2 + 0.2);
    parts.lit.grid(
      rows,
      PRO.length,
      (i, j, out) => ground(T, s0 + (pad.length * i) / (rows - 1), uc + PRO[j][0], PRO[j][1], out),
      () => PAL.concrete,
      (i, out) => ground(T, s0 + (pad.length * i) / (rows - 1), uc, -0.3, out)
    );
    // hazard stripes on the outer face of the kerb, one cell per 1.4 m
    const nSeg = Math.max(1, Math.floor(pad.length / 1.4));
    for (let k = 0; k < nSeg; k++) {
      const sa = s0 + (pad.length * k) / nSeg + 0.05;
      const sb = s0 + (pad.length * (k + 1)) / nSeg - 0.05;
      decal(
        parts.lit,
        CELL.HAZARD,
        PAL.white,
        (a, b, out) => ground(T, side > 0 ? sa + (sb - sa) * a : sb - (sb - sa) * a, uc + side * 0.265, -0.02 + b * 0.24, out),
        (out) => ground(T, (sa + sb) / 2, uc, 0.1, out)
      );
    }
  }
}

/** Slalom gate: two neon poles on hazard footings carrying a painted banner. */
export function buildSlalom(parts, T, gate, passed = false) {
  const lane = passed ? LANE.rings : gate.id % 2 ? LANE.pipe : LANE.rail;
  const width = gate.width || 7.0;
  const hw = width / 2;
  const g0 = ground(T, gate.s, gate.u, 0, new THREE.Vector3());
  const B0 = basisAt(T, gate.s, g0);
  let yTop = 0;
  for (const side of [-1, 1]) {
    const g = ground(T, gate.s, gate.u + side * hw, 0, new THREE.Vector3());
    yTop = Math.max(yTop, g.y - g0.y);
  }
  for (const side of [-1, 1]) {
    const g = ground(T, gate.s, gate.u + side * hw, 0, new THREE.Vector3());
    const B = basisAt(T, gate.s, g);
    const dy = g.y - g0.y;
    put(parts.lit, bevelBox(0.95, 0.8, 0.95, 0.12), B, 0, 0.3, 0, PAL.concrete);
    for (const f of ['+z', '-z']) boxFaceDecal(parts.lit, B, CELL.HAZARD, PAL.white, f, 0, 0.3, 0, 0, 0.4, 0.475, 0.8, 0.4, 0, 0.05);
    const poleH = yTop - dy + 4.6;
    put(parts.lit, cyl(0.17, 0.2, poleH, 8), B, 0, 0.6 + poleH / 2, 0, lane.body);
    put(parts.lit, cyl(0.24, 0.24, 0.3, 8), B, 0, yTop - dy + 3.05, 0, PAL.steel);
    put(parts.lit, cyl(0.24, 0.24, 0.3, 8), B, 0, yTop - dy + 4.5, 0, PAL.steel);
    put(parts.glow, octa(0.3), B, 0, 0.6 + poleH + 0.25, 0, lane.glow, 0, 0, 0, 1, 1.3, 1);
  }
  // banner: two-sided painted cloth between the pole tops, chevrons and a starburst
  const bw = width - 0.5;
  const by0 = yTop + 3.1;
  const bh = 1.35;
  for (const f of [1, -1]) {
    const z = f * 0.03;
    parts.lit.grid(
      2,
      5,
      (i, j, out) => {
        const x = -bw / 2 + (bw * j) / 4;
        const sag = Math.sin((j / 4) * Math.PI) * 0.18;
        return out.set(x, by0 + i * bh - sag, z).applyMatrix4(B0);
      },
      (i) => (i ? lane.body : lane.deep),
      (i, out) => out.set(0, by0 + bh / 2, -f).applyMatrix4(B0)
    );
    const face = f > 0 ? '+z' : '-z';
    boxFaceDecal(parts.lit, B0, CELL.CHEVRON2, PAL.white, face, 0, by0 + bh / 2 - 0.12, 0, 0, 0, 0.03, 2.2, 1.05, -0.6, 0, 0.02);
    boxFaceDecal(parts.lit, B0, CELL.BURST, PAL.yellow, face, 0, by0 + bh / 2 - 0.12, 0, 0, 0, 0.03, 1.3, 1.15, 1.6, 0, 0.025);
  }
  stripe(parts.decal, T, gate.s - 0.5, gate.s + 0.5, gate.u, width, lane.body);
}

/** Twin-spire sky needle: violet crystal spires with white tips, glow beacon rings, glow bridge. */
export function buildNeedle(parts, T, se, flashed = false) {
  const wp = deck(T, se.s, se.u, se.h, new THREE.Vector3());
  const B = basisAt(T, se.s, wp);
  const halfGap = (se.gapWidth || 10.0) * 0.5 + 1.3;
  const glow = flashed ? PAL.glowLime : PAL.glowCyan;
  for (const side of [-1, 1]) {
    put(parts.lit, cyl(0.95, 2.1, 26, 6), B, side * halfGap, -2, 0, PAL.violet, 0, 0, side * -0.06);
    put(parts.lit, cone(0.95, 2.4, 6), B, side * (halfGap + 14.2 * Math.sin(0.06)), -2 + 14.2 * Math.cos(0.06), 0, PAL.iceLight, 0, 0, side * -0.06);
    put(parts.glow, torus(1.6, 0.2, 4, 16), B, side * halfGap + side * 0.2, 1.5, 0, glow, Math.PI / 2);
  }
  put(parts.glow, bevelBox(r1(halfGap * 2), 0.65, 1.4, 0.12), B, 0, 6.8, 0, glow);
}



// ---------------------------------------------------------------------------------------------
// Fork flanks: tagged trackside walls / crate barriers framing every three-lane fork
// ---------------------------------------------------------------------------------------------

const FLANK_U = 17.4; // on the sim's banking lip, just outside the playable half width (16.5)

/**
 * Trackside set dressing around a fork (scenery, never in the playable width): a run of chunky
 * bevelled wall panels on both track edges from ~60 m before the fork to its end, sprayed with
 * the atlas (stencil chevrons pointing downhill, crown / X / bolt tags, wildstyle, drips, a
 * hazard band at the foot). The panels level with the outer lanes carry that lane's paint (a
 * pink wall with yellow stars beside the star wall lane, a cyan one beside the rail), so the
 * fork's colour code reads from the flanks too. Per biome: alpine lilac concrete, sunset orange
 * and cream striped barriers, canyon a row of burnt orange chevron crates on the cliff edge.
 */
export const FLANK_PIECES = 4;
/** piece 0..3: (side, half) = (left, near) (left, far) (right, near) (right, far); built one
 *  piece per frame by the caller (each piece is ~2-5k vertices). */
export function buildFlank(parts, T, fork, piece = -1) {
  const biome = fork.biomeId || T.getBiomeInfo(fork.s).biome.id;
  if (biome === 'chasm') return;
  const R = rngFor(fork.id + 101 + Math.max(0, piece) * 7);
  const lit = parts.lit;
  const crates0 = biome === 'canyon';
  const seg0 = crates0 ? 4.0 : 6.4;
  const sA = fork.s - 62;
  const sB = Math.min(fork.sEnd + 6, fork.s + 52);
  // split on a panel boundary so the two halves tile exactly
  const sMid = sA + seg0 * Math.round((fork.s - 2 - sA) / seg0);
  const half = piece < 0 ? -1 : piece % 2;
  const s0 = half === 1 ? sMid : sA;
  const s1 = half === 0 ? sMid + seg0 * 0.2 : sB;
  const crates = biome === 'canyon';
  const seg = crates ? 4.0 : 6.4;
  const lanes = fork.lanes || [];
  const laneKey = (f) => (f ? (f.type === 'pipe' ? 'pipe' : f.type) : null);
  for (const side of piece < 0 ? [-1, 1] : [piece < 2 ? -1 : 1]) {
    const lf = lanes[side < 0 ? 0 : 2];
    const key = laneKey(lf);
    const lane = key ? LANE[key] : null;
    const face = side < 0 ? '+x' : '-x';
    const fl = side < 0 ? 1 : -1; // mirror so arrows point downhill on both walls
    let k = Math.round((s0 - sA) / seg);
    for (let sa = s0; sa + seg * 0.8 < s1; sa += seg, k++) {
      const sc = sa + seg / 2;
      const uc = side * FLANK_U;
      const gA = ground(T, sa, uc, 0, new THREE.Vector3());
      const gB = ground(T, sa + seg, uc, 0, new THREE.Vector3());
      const gC = ground(T, sc, uc, 0, new THREE.Vector3());
      const gIn = ground(T, sc, uc - side * 0.6, 0, new THREE.Vector3()).y;
      const base = Math.min(gA.y, gB.y, gC.y, gIn) - 0.6;
      const near = lane && sc > fork.s - 34 && sc < fork.s + 30 && k % 2 === 0;
      const nearTag = lane && sc > fork.s - 34 && sc < fork.s + 30 && !near;
      const B = basisAt(T, sc, new THREE.Vector3(gC.x, base, gC.z));
      if (crates) {
        // one chunky crate per slot (every 4th slot a stack of two), chevrons point downhill
        const cs = 2.5;
        const y0 = gC.y - base;
        const stack = k % 4 === 1 ? 2 : 1;
        for (let q = 0; q < stack; q++) {
          const y = y0 + cs / 2 - 0.15 + q * cs * 0.98;
          const w = q ? cs * 0.86 : cs;
          const ry = (R() - 0.5) * 0.16;
          trs(0, y, 0, 0, ry, 0, 1, 1, 1, _L);
          _L.premultiply(B);
          const BB = _L.clone();
          lit.geo(bevelBox(w, w, w, 0.2), BB, PAL.orangeLight);
          // plank frame
          for (const yy of [-1, 1]) lit.geo(box(w + 0.04, 0.3, w + 0.04), trs(0, yy * (w / 2 - 0.15), 0, 0, 0, 0, 1, 1, 1, new THREE.Matrix4()).premultiply(BB), PAL.orange);
          const h = w / 2 + 0.02;
          boxFaceDecal(lit, BB, CELL.CHEVRON2, PAL.cream, face, 0, 0, 0, h, h, h, w * 0.8 * fl, w * 0.62, 0, 0.05, 0.03);
          boxFaceDecal(lit, BB, CELL.HAZARD, PAL.white, face, 0, 0, 0, h, h, h, w * 0.86, 0.3, 0, -w * 0.5 + 0.17, 0.025);
          for (const f2 of ['+z', '-z']) boxFaceDecal(lit, BB, CELL.CHEVRON2, PAL.cream, f2, 0, 0, 0, h, h, h, w * 0.72, w * 0.56, 0, 0.05, 0.03);
          if (R() < 0.45) boxFaceDecal(lit, BB, pick(R, [CELL.BOLT, CELL.SPLAT, CELL.CROWN]), pick(R, [PAL.yellow, PAL.violet, PAL.yellow]), face, 0, 0, 0, h, h, h, w * 0.32, w * 0.36, w * 0.3 * fl, w * 0.18, 0.045);
        }
        continue;
      }
      // wall panel: bevelled slab with a coping, painted per biome / lane
      const H = (near ? 4.4 : 3.0) + (gC.y - base) + (R() - 0.5) * 0.3;
      const L = seg - 0.35;
      const th = 0.9;
      const sunsetStripe = biome === 'sunset' && !near;
      const body = near ? lane.body : sunsetStripe ? (k % 2 ? PAL.cream : PAL.orange) : k % 3 === 2 ? PAL.lavender : PAL.concrete;
      put(lit, bevelBox(th, r1(H), L, 0.2), B, 0, H / 2, 0, body);
      put(lit, bevelBox(th + 0.3, 0.36, L + 0.1, 0.1), B, 0, H + 0.1, 0, near ? lane.deep : PAL.concreteDeep);
      const hx = th / 2;
      const hy = H / 2;
      const hz = L / 2;
      const yc = H / 2;
      const gy = gC.y - base; // ground level on the panel
      const vis = H - gy; // visible height above the ground
      const dvAt = (y) => y - yc; // offset from panel centre to height y
      // hazard band at the foot
      boxFaceDecal(lit, B, CELL.HAZARD, PAL.white, face, 0, yc, 0, hx, hy, hz, L * 0.96, 0.45, 0, dvAt(gy + 0.3), 0.02);
      // drips under the coping
      boxFaceDecal(lit, B, CELL.DRIPS, near ? lane.deep : PAL.plumDeep, face, 0, yc, 0, hx, hy, hz, L * 0.9, 1.0, 0, dvAt(H - 0.55), 0.03);
      const mid = gy + vis * 0.52;
      if (near) {
        // lane mural: the lane's own motif, big
        const motif = key === 'pipe' ? CELL.STAR : key === 'rail' ? CELL.BOLT : key === 'kicker' ? CELL.CHEVRON2 : key === 'rings' ? CELL.CROWN : CELL.CHEVRON2;
        const mc = key === 'pipe' ? PAL.yellow : key === 'rail' ? PAL.yellow : key === 'kicker' ? PAL.ink : key === 'rings' ? PAL.pink : PAL.white;
        if (key === 'pipe') {
          for (const du of [-1.9, 0, 1.9]) boxFaceDecal(lit, B, CELL.STAR, mc, face, 0, yc, 0, hx, hy, hz, 1.9, 1.9, du, dvAt(mid + 0.45), 0.04);
          boxFaceDecal(lit, B, CELL.ZIGZAG, PAL.white, face, 0, yc, 0, hx, hy, hz, L * 0.85, 1.1, 0, dvAt(gy + 1.05), 0.045);
        } else {
          boxFaceDecal(lit, B, motif, mc, face, 0, yc, 0, hx, hy, hz, (motif === CELL.CHEVRON2 ? 3.6 : 2.2) * fl, 2.4, -0.9 * fl, dvAt(mid + 0.2), 0.04);
          boxFaceDecal(lit, B, pick(R, [CELL.WILD, CELL.SPLAT, CELL.XMARK]), PAL.white, face, 0, yc, 0, hx, hy, hz, 1.8, 1.4, 1.9 * fl, dvAt(mid - 0.3), 0.05);
        }
      } else {
        const r = R();
        if (k % 2 === 0) {
          // big stencil chevrons pointing downhill
          boxFaceDecal(lit, B, CELL.CHEVRON2, PAL.white, face, 0, yc, 0, hx, hy, hz, 3.4 * fl, 1.9, -0.8 * fl, dvAt(mid + 0.1), 0.04);
          boxFaceDecal(lit, B, pick(R, [CELL.CROWN, CELL.XMARK, CELL.BOLT, CELL.STARSTICKER]), pick(R, [PAL.yellow, PAL.pink, PAL.cyan]), face, 0, yc, 0, hx, hy, hz, 1.2, 1.2, 2.0 * fl, dvAt(mid + 0.3), 0.05);
        } else if (nearTag) {
          // concrete between lane murals: a big lane-coloured tag and white chevrons
          boxFaceDecal(lit, B, pick(R, [CELL.CROWN, CELL.BURST, CELL.SPLAT]), lane.body, face, 0, yc, 0, hx, hy, hz, 2.6, 2.3, 1.2 * fl, dvAt(mid + 0.2), 0.04);
          boxFaceDecal(lit, B, CELL.CHEVRON2, PAL.white, face, 0, yc, 0, hx, hy, hz, 2.4 * fl, 1.3, -1.7 * fl, dvAt(mid - 0.2), 0.05);
        } else if (r < 0.5) {
          boxFaceDecal(lit, B, CELL.WILD, PAL.white, face, 0, yc, 0, hx, hy, hz, 4.4, 2.2, 0, dvAt(mid), 0.04);
        } else {
          boxFaceDecal(lit, B, pick(R, [CELL.CROWN, CELL.ZIGZAG, CELL.BURST]), pick(R, [PAL.pink, PAL.yellow, PAL.cyan]), face, 0, yc, 0, hx, hy, hz, 3.0, 2.0, -0.6, dvAt(mid), 0.04);
          boxFaceDecal(lit, B, CELL.SPLAT, pick(R, [PAL.cyan, PAL.pink, PAL.violet]), face, 0, yc, 0, hx, hy, hz, 1.6, 1.5, 2.0, dvAt(mid - 0.4), 0.05);
        }
      }
    }
  }
}
