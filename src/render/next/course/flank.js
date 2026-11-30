// APEX DROP next — fork set dressing (WS4): flank walls, the flank rail, the flank star quarter
// pipe and the fork lane gantry. All of it is scenery outside the playable half width (16.5 m)
// or overhead (gantry banners >= 5.9 m above the track), so nothing here collides or changes a
// gameplay dimension; it frames the sim's lane features so the fork's colour code reads at range.
//
// Pieces per fork (built one per frame by index.js, each ~1-4k vertices, <~2.5 ms):
//   0..5  side * 3 + range: left / right flank runs in three ranges split on panel joints
//         (approach, quarter pipe zone, fork)
//   6     the lane gantry over the fork entry
// The flank level with a RAIL lane gets a chunky neon cyan rail on tagged posts in front of the
// wall (the wall steps back); the flank level with a STAR WALL lane gets a curved hot pink
// quarter pipe with big yellow dripping stars and a cream zig-zag; the other panels alternate a
// lane mural with tagged concrete. Canyon flanks are big burnt orange crates on the cliff edge.

import * as THREE from 'three';
import { PAL, LANE, GLOW_GAIN } from './palette.js';
import { CELL } from './atlas.js';
import { decal, boxFaceDecal, planeDecal, groundDecal } from './decals.js';
import { bevelBox, box, cyl, icosa, trs } from './shapes.js';
import { ground, basisAt, put, rngFor, pick, r1, DECAL_LIFT } from './features.js';

const _L = new THREE.Matrix4();
const _col = new THREE.Color();
const W_UP = new THREE.Vector3(0, 1, 0);

export const FLANK_U = 17.4; // on the sim's banking lip, just outside the playable half width (16.5)
const RAIL_U = 17.15; // flank rail centre (tube inner edge stays outside 16.5)
const RAIL_STEP = 2.0; // wall steps back this far behind the flank rail
export const FLANK_PIECES = 7;
export const GANTRY_PIECE = 6;
const RANGES = 3;

const laneKey = (f) => (f ? f.type : null);
/** Colour for the glow layer (its material multiplies by GLOW_GAIN): the exact paint colour. */
const _gc = new Map();
const gcol = (c) => {
  let o = _gc.get(c);
  if (!o) _gc.set(c, (o = c.clone().multiplyScalar(1 / GLOW_GAIN)));
  return o;
};

/** Flank run extents for a fork (shared by every piece so the ranges tile exactly): range
 *  boundaries sit on panel joints. */
function extents(fork, seg) {
  const sA = fork.s - 62;
  const sB = Math.min(fork.sEnd + 6, fork.s + 52);
  const sQ = sA + seg * 4;
  const sMid = sA + seg * Math.round((fork.s - 2 - sA) / seg);
  return { sA, sB, sQ, sMid, cuts: [sA, sQ, sMid, sB] };
}

/**
 * Trackside set dressing around a fork. piece: see the header (-1 = everything at once).
 */
export function buildFlank(parts, T, fork, piece = -1) {
  const biome = fork.biomeId || T.getBiomeInfo(fork.s).biome.id;
  if (biome === 'chasm') return;
  if (piece === GANTRY_PIECE) return buildGantry(parts, T, fork, biome);
  if (piece < 0) {
    for (let p = 0; p < FLANK_PIECES; p++) buildFlank(parts, T, fork, p);
    return;
  }
  const R = rngFor(fork.id + 101 + piece * 7);
  const lit = parts.lit;
  const crates = biome === 'canyon';
  const seg = crates ? 5.6 : 6.4;
  const { sA, sB, sQ, cuts } = extents(fork, seg);
  const range = piece % RANGES;
  const last = range === RANGES - 1;
  const s0 = cuts[range];
  const sEnd = cuts[range + 1]; // exact boundary (rail segments meet here)
  const s1 = last ? sB : sEnd + seg * 0.2; // panel loop bound: the panel ending at sEnd is ours
  const lanes = fork.lanes || [];
  const side = piece < RANGES ? -1 : 1;
  const lf = lanes[side < 0 ? 0 : 2];
  const key = laneKey(lf);
  const lane = key ? LANE[key] : null;
  const face = side < 0 ? '+x' : '-x';
  const fl = side < 0 ? 1 : -1; // mirror so arrows point downhill on both walls

  // flank rail beside a rail lane (whole approach), flank quarter pipe beside a star wall lane
  const railA = sA + 0.5;
  const railB = fork.s + 22;
  const hasRail = key === 'rail';
  // framed by the hero camera ~45 m before the fork; ends before the gantry pillar (fork.s - 9)
  const qA = sQ;
  const qB = Math.min(qA + seg * 4, fork.s - GANTRY_BACK - 4.4);
  const hasQP = key === 'pipe' && !crates;
  if (hasRail) {
    const a = Math.max(s0, railA);
    const b = Math.min(last ? s1 : sEnd, railB); // ranges meet exactly at their cut (no overlap)
    if (b > a + 1) flankRail(parts, T, side, a, b, a <= railA + 0.01, b >= railB - 0.01, seg, sA, R);
    // spray splats on the snow under the rail
    for (let sc = a + 6; sc < b - 4; sc += 14 + R() * 6) {
      groundDecal(parts.decal, T, ground, CELL.SPLAT, lane.body, sc, side * (14.2 + R() * 1.2), 5.2 + R() * 1.5, 4.6 + R(), DECAL_LIFT - 0.02 + R() * 0.004, R() * 6.28);
    }
  }
  if (hasQP && qA >= s0 && qA < sEnd) {
    quarterPipe(parts, T, { sA: qA, sB: qB, side, lane, R });
    groundDecal(parts.decal, T, ground, CELL.SPLAT, lane.body, qA + 6, side * 14.6, 6.0, 5.4, DECAL_LIFT - 0.018, R() * 6.28);
    groundDecal(parts.decal, T, ground, CELL.SPLAT, PAL.yellow, qA + 16, side * 15.0, 3.6, 3.2, DECAL_LIFT - 0.016, R() * 6.28);
  }

  let k = Math.round((s0 - sA) / seg);
  for (let sa = s0; sa + seg * 0.8 < s1; sa += seg, k++) {
    const sc = sa + seg / 2;
    if (hasQP && sc > qA && sc < qB) continue;
    const step = hasRail && sc > railA && sc < railB ? RAIL_STEP : 0;
    const uc = side * (FLANK_U + step);
    const gA = ground(T, sa, uc, 0, new THREE.Vector3());
    const gB = ground(T, sa + seg, uc, 0, new THREE.Vector3());
    const gC = ground(T, sc, uc, 0, new THREE.Vector3());
    const gIn = ground(T, sc, uc - side * 0.6, 0, new THREE.Vector3()).y;
    const base = Math.min(gA.y, gB.y, gC.y, gIn) - 0.6;
    const inZone = lane && sc > fork.s - 34 && sc < fork.s + 30;
    const near = inZone && k % 2 === 0 && !hasRail;
    const nearTag = inZone && !near;
    const B = basisAt(T, sc, new THREE.Vector3(gC.x, base, gC.z));
    if (crates) {
      flankCrates(lit, B, gC.y - base, k, R, face, fl);
      continue;
    }
    // wall panel: bevelled slab with a coping, painted per biome / lane
    const H = (near ? 4.4 : 3.0) + (gC.y - base) + (R() - 0.5) * 0.3;
    const L = seg - 0.35;
    const th = 0.9;
    const sunsetStripe = biome === 'sunset' && !near;
    const body = near ? lane.body : sunsetStripe ? (k % 2 ? PAL.cream : PAL.orange) : k % 3 === 2 ? PAL.lavender : PAL.concrete;
    put(lit, bevelBox(th, r1(H), L, 0.2), B, 0, H / 2, 0, body);
    // coping with a light top bevel (painted highlight edge)
    put(lit, bevelBox(th + 0.3, 0.36, L + 0.1, 0.1), B, 0, H + 0.1, 0, near ? lane.deep : PAL.concreteDeep);
    put(lit, box(th + 0.06, 0.07, L + 0.02), B, side * -0.02, H + 0.3, 0, near ? lane.light : PAL.creamShade);
    const hx = th / 2;
    const hy = H / 2;
    const hz = L / 2;
    const yc = H / 2;
    const gy = gC.y - base;
    const vis = H - gy;
    const dvAt = (y) => y - yc;
    boxFaceDecal(lit, B, CELL.HAZARD, PAL.white, face, 0, yc, 0, hx, hy, hz, L * 0.96, 0.45, 0, dvAt(gy + 0.3), 0.02);
    boxFaceDecal(lit, B, CELL.DRIPS, near ? lane.deep : PAL.plumDeep, face, 0, yc, 0, hx, hy, hz, L * 0.9, 1.0, 0, dvAt(H - 0.55), 0.03);
    const mid = gy + vis * 0.52;
    if (near) {
      const motif = key === 'pipe' ? CELL.STAR : key === 'kicker' ? CELL.CHEVRON2 : key === 'rings' ? CELL.CROWN : CELL.CHEVRON2;
      const mc = key === 'pipe' ? PAL.yellow : key === 'kicker' ? PAL.ink : key === 'rings' ? PAL.pink : PAL.white;
      if (key === 'pipe') {
        for (const du of [-1.9, 0, 1.9]) boxFaceDecal(lit, B, CELL.STAR, mc, face, 0, yc, 0, hx, hy, hz, 1.9, 1.9, du, dvAt(mid + 0.45), 0.04);
        boxFaceDecal(lit, B, CELL.ZIGZAG, PAL.white, face, 0, yc, 0, hx, hy, hz, L * 0.85, 1.1, 0, dvAt(gy + 1.05), 0.045);
      } else {
        boxFaceDecal(lit, B, motif, mc, face, 0, yc, 0, hx, hy, hz, (motif === CELL.CHEVRON2 ? 3.6 : 2.2) * fl, 2.4, -0.9 * fl, dvAt(mid + 0.2), 0.04);
        boxFaceDecal(lit, B, pick(R, [CELL.WILD, CELL.SPLAT, CELL.XMARK]), PAL.white, face, 0, yc, 0, hx, hy, hz, 1.8, 1.4, 1.9 * fl, dvAt(mid - 0.3), 0.05);
      }
    } else if (k % 2 === 0) {
      boxFaceDecal(lit, B, CELL.CHEVRON2, PAL.white, face, 0, yc, 0, hx, hy, hz, 3.4 * fl, 1.9, -0.8 * fl, dvAt(mid + 0.1), 0.04);
      boxFaceDecal(lit, B, pick(R, [CELL.CROWN, CELL.XMARK, CELL.BOLT, CELL.STARSTICKER]), pick(R, [PAL.yellow, PAL.pink, PAL.cyan]), face, 0, yc, 0, hx, hy, hz, 1.2, 1.2, 2.0 * fl, dvAt(mid + 0.3), 0.05);
    } else if (nearTag) {
      // concrete between lane murals: a big lane-coloured tag and white chevrons
      const tag = hasRail ? pick(R, [CELL.BOLT, CELL.CROWN, CELL.SPLAT]) : pick(R, [CELL.CROWN, CELL.BURST, CELL.SPLAT]);
      boxFaceDecal(lit, B, tag, hasRail && tag === CELL.BOLT ? PAL.yellow : lane.body, face, 0, yc, 0, hx, hy, hz, 2.6, 2.3, 1.2 * fl, dvAt(mid + 0.2), 0.04);
      boxFaceDecal(lit, B, CELL.CHEVRON2, PAL.white, face, 0, yc, 0, hx, hy, hz, 2.4 * fl, 1.3, -1.7 * fl, dvAt(mid - 0.2), 0.05);
    } else if (R() < 0.5) {
      boxFaceDecal(lit, B, CELL.WILD, PAL.white, face, 0, yc, 0, hx, hy, hz, 4.4, 2.2, 0, dvAt(mid), 0.04);
    } else {
      boxFaceDecal(lit, B, pick(R, [CELL.CROWN, CELL.ZIGZAG, CELL.BURST]), pick(R, [PAL.pink, PAL.yellow, PAL.cyan]), face, 0, yc, 0, hx, hy, hz, 3.0, 2.0, -0.6, dvAt(mid), 0.04);
      boxFaceDecal(lit, B, CELL.SPLAT, pick(R, [PAL.cyan, PAL.pink, PAL.violet]), face, 0, yc, 0, hx, hy, hz, 1.6, 1.5, 2.0, dvAt(mid - 0.4), 0.05);
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Canyon: big burnt orange crates on the cliff edge (fewer, larger, four tag variants)
// ---------------------------------------------------------------------------------------------

const CRATE_TAGS = [
  [CELL.BOLT, PAL.yellow],
  [CELL.SPLAT, PAL.pink],
  [CELL.CROWN, PAL.cream],
  [CELL.XMARK, PAL.white],
];

function flankCrates(lit, B, y0, k, R, face, fl) {
  if (k % 4 === 3) return; // gaps: a rhythm of crates, not a wall
  const cs = 3.3;
  const stack = k % 3 === 1 ? 2 : 1;
  for (let q = 0; q < stack; q++) {
    const w = q ? cs * 0.82 : cs;
    const y = y0 + w / 2 - 0.2 + q * cs * 0.97;
    const ry = (R() - 0.5) * 0.22;
    trs(q ? (R() - 0.5) * 0.4 : 0, y, 0, 0, ry, 0, 1, 1, 1, _L);
    _L.premultiply(B);
    const BB = _L.clone();
    lit.geo(bevelBox(w, w, w, 0.26), BB, PAL.orange);
    // painted bevel highlight: a light top slab and deep plank bands (top / bottom)
    const M = (x, yy, z, sx, sy, sz) => trs(x, yy, z, 0, 0, 0, sx, sy, sz, new THREE.Matrix4()).premultiply(BB);
    lit.geo(bevelBox(w - 0.36, 0.12, w - 0.36, 0.04), M(0, w / 2 + 0.01, 0, 1, 1, 1), PAL.orangeLight);
    for (const yy of [-1, 1]) lit.geo(bevelBox(w + 0.06, 0.34, w + 0.06, 0.08), M(0, yy * (w / 2 - 0.2), 0, 1, 1, 1), PAL.orangeDeep);
    const h = w / 2 + 0.04;
    boxFaceDecal(lit, BB, CELL.CHEVRON2, PAL.cream, face, 0, 0, 0, h, h, h, w * 0.78 * fl, w * 0.56, 0, 0.06, 0.03);
    boxFaceDecal(lit, BB, CELL.HAZARD, PAL.white, face, 0, 0, 0, h, h, h, w * 0.84, 0.3, 0, -w * 0.5 + 0.52, 0.025);
    for (const f2 of ['+z', '-z']) boxFaceDecal(lit, BB, CELL.CHEVRON2, PAL.cream, f2, 0, 0, 0, h, h, h, w * 0.7 * (f2 === '+z' ? fl : -fl), w * 0.5, 0, 0.06, 0.03);
    const [tag, tc] = CRATE_TAGS[(k + q * 2) % CRATE_TAGS.length];
    boxFaceDecal(lit, BB, tag, tc, face, 0, 0, 0, h, h, h, w * 0.34, w * 0.36, w * 0.3 * fl, -w * 0.12, 0.045);
    boxFaceDecal(lit, BB, tag, tc, '+z', 0, 0, 0, h, h, h, w * 0.3, w * 0.32, -w * 0.28, -w * 0.15, 0.045);
  }
}

// ---------------------------------------------------------------------------------------------
// Flank rail: chunky neon cyan tube on sticker-bombed posts, white specular stripe, cyan drips
// ---------------------------------------------------------------------------------------------

const FR_R = 0.5; // tube radius
const FR_H = 1.45; // tube centre above the ground

function flankRail(parts, T, side, a, b, capA, capB, seg, sA, R0) {
  const lane = LANE.rail;
  const u = side * RAIL_U;
  const at = (s, out) => ground(T, s, u, FR_H, out);
  const n = Math.max(2, Math.ceil((b - a) / 1.6));
  const rows = [];
  const rr = [];
  const sOf = [];
  const CAP = 3;
  const tA = new THREE.Vector3();
  const tB = new THREE.Vector3();
  const tangent = (s, out) => {
    at(s - 0.3, tA);
    at(s + 0.3, tB);
    return out.subVectors(tA, tB).normalize(); // along -s (world forward is -z)
  };
  const c0 = at(a, new THREE.Vector3());
  const tg0 = tangent(a, new THREE.Vector3());
  if (capA) {
    for (let k = CAP; k >= 1; k--) {
      const ph = (k / CAP) * (Math.PI / 2);
      rows.push(c0.clone().addScaledVector(tg0, FR_R * Math.sin(ph)));
      rr.push(FR_R * Math.cos(ph) + 1e-4);
      sOf.push(a);
    }
  }
  for (let i = 0; i <= n; i++) {
    const s = a + ((b - a) * i) / n;
    rows.push(at(s, new THREE.Vector3()));
    rr.push(FR_R);
    sOf.push(s);
  }
  if (capB) {
    const c1 = at(b, new THREE.Vector3());
    const tg1 = tangent(b, new THREE.Vector3());
    for (let k = 1; k <= CAP; k++) {
      const ph = (k / CAP) * (Math.PI / 2);
      rows.push(c1.clone().addScaledVector(tg1, -FR_R * Math.sin(ph)));
      rr.push(FR_R * Math.cos(ph) + 1e-4);
      sOf.push(b);
    }
  }
  const RAD = 10;
  const tg = new THREE.Vector3();
  const rt = new THREE.Vector3();
  const up = new THREE.Vector3();
  const frame = (s) => {
    tangent(s, tg);
    rt.crossVectors(tg, W_UP).normalize();
    up.crossVectors(rt, tg);
  };
  parts.lit.grid(
    rows.length,
    RAD,
    (i, j, out) => {
      frame(sOf[i]);
      const ang = (j / RAD) * Math.PI * 2;
      return out.copy(rows[i]).addScaledVector(rt, Math.cos(ang) * rr[i]).addScaledVector(up, Math.sin(ang) * rr[i]);
    },
    (i, j) => {
      const sn = Math.sin((j / RAD) * Math.PI * 2);
      if (rr[i] < FR_R * 0.99) return lane.deep;
      return sn < -0.45 ? lane.deep : sn > 0.75 ? lane.light : lane.body;
    },
    (i, out) => out.copy(rows[i]),
    null,
    true
  );
  // hard white specular stripe along the top (glow layer: never shaded)
  {
    const m = n + 1;
    const fc = new THREE.Vector3();
    parts.glow.grid(
      m,
      2,
      (i, j, out) => {
        const s = a + 0.4 + ((b - a - 0.8) * i) / (m - 1);
        frame(s);
        at(s, fc);
        const ang = Math.PI * 0.5 + (j ? 0.34 : 0.04);
        return out.copy(fc).addScaledVector(rt, Math.cos(ang) * (FR_R + 0.012)).addScaledVector(up, Math.sin(ang) * (FR_R + 0.012));
      },
      () => PAL.glowCream,
      (i, out) => at(a + 0.4 + ((b - a - 0.8) * i) / (m - 1), out)
    );
  }
  // posts at the panel joints: plum, sticker-bombed, hazard footing; drips and stickers between
  const fc = new THREE.Vector3();
  for (let k = 0; sA + 1.6 + k * seg < b - 0.6; k++) {
    const sp = sA + 1.6 + k * seg;
    if (sp < a) continue;
    const top = at(sp, new THREE.Vector3());
    const g = ground(T, sp, u, 0, new THREE.Vector3());
    const B = basisAt(T, sp, g);
    const len = r1(top.y - g.y + 0.3);
    put(parts.lit, bevelBox(0.62, len, 0.62, 0.1), B, 0, len / 2 - 0.3, 0, PAL.plumDeep);
    const fh = 0.6;
    put(parts.lit, bevelBox(1.1, fh, 1.1, 0.12), B, 0, fh / 2 - 0.12, 0, PAL.concrete);
    for (const f of ['+z', '-z', '+x', '-x']) boxFaceDecal(parts.lit, B, CELL.HAZARD, PAL.white, f, 0, fh / 2 - 0.12, 0, 0.55, fh / 2, 0.55, 0.92, 0.3, 0, 0.02);
    for (const f of ['+z', '-z', '+x', '-x']) {
      const cell = pick(R0, [CELL.BOLT, CELL.XMARK, CELL.STARSTICKER, CELL.BOLT, CELL.CROWN, CELL.SMILEY]);
      const col = cell === CELL.BOLT || cell === CELL.CROWN ? PAL.yellow : PAL.white;
      boxFaceDecal(parts.lit, B, cell, col, f, 0, len * 0.42, 0, 0.31, 0, 0.31, 0.56, 0.56);
    }
    // cyan drips hanging off the tube just downhill of each post (two-sided sheet)
    const da = sp + 1.0;
    const db = sp + 2.6 + R0() * 1.2;
    if (db < b - 0.3) {
      for (const sd of [-1, 1]) {
        decal(
          parts.lit,
          CELL.DRIPS,
          lane.body,
          (aa, bb, out) => {
            const s = sd > 0 ? da + (db - da) * aa : db - (db - da) * aa;
            frame(s);
            at(s, fc);
            return out.copy(fc).addScaledVector(rt, sd * 0.03).addScaledVector(up, -FR_R * 0.5 - (1 - bb) * 1.0);
          },
          (out) => {
            frame((da + db) / 2);
            at((da + db) / 2, out);
            return out.addScaledVector(rt, -sd).addScaledVector(up, -FR_R);
          },
          2,
          4
        );
      }
    }
    // a sticker wrapped on the track-facing side of the tube midway to the next post
    const st = sp + seg * 0.5;
    if (st < b - 0.8) {
      const cell = pick(R0, [CELL.STARSTICKER, CELL.SMILEY, CELL.XMARK]);
      const span = 0.85 / FR_R;
      const phi = side < 0 ? Math.PI : 0; // the side facing the track (rt points to -x)
      decal(
        parts.lit,
        cell,
        PAL.white,
        (aa, bb, out) => {
          const s = st + (side < 0 ? aa - 0.5 : 0.5 - aa) * 0.9;
          frame(s);
          at(s, fc);
          const ang = phi + (side < 0 ? 0.5 - bb : bb - 0.5) * span;
          return out.copy(fc).addScaledVector(rt, Math.cos(ang) * (FR_R + 0.016)).addScaledVector(up, Math.sin(ang) * (FR_R + 0.016));
        },
        (out) => at(st, out),
        4,
        2
      );
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Flank star quarter pipe: curved hot pink wall, big yellow dripping stars, cream zig-zag
// ---------------------------------------------------------------------------------------------

function quarterPipe(parts, T, { sA, sB, side, lane, R: Rr }) {
  const lit = parts.lit;
  const uToe = 16.75;
  const RQ = 3.6; // transition radius
  const H = 6.0; // top of the face above the toe
  const DECK = 1.1; // deck behind the coping
  const BACK = RQ + DECK;
  const n = Math.max(6, Math.ceil((sB - sA) / 1.6));
  const NF = 11;
  const U = (x) => side * (uToe + x);
  const g0 = (s) => T.groundY(s, side * uToe);
  const bot = (s) => Math.min(0, T.groundY(s, U(BACK)) - g0(s)) - 0.5;
  const P = (s, x, y, out) => out.set(T.centerX(s) + U(x), g0(s) + y, -s);
  const arcL = (RQ * Math.PI) / 2;
  const faceLen = arcL + (H - RQ);
  const q = new THREE.Vector2();
  const qn = new THREE.Vector2();
  const faceD = (d, out, nrm) => {
    if (d <= arcL) {
      const ph = d / RQ;
      if (nrm) nrm.set(-Math.sin(ph), Math.cos(ph));
      return out.set(RQ * Math.sin(ph), RQ - RQ * Math.cos(ph));
    }
    if (nrm) nrm.set(-1, 0);
    return out.set(RQ, RQ + (d - arcL));
  };
  const facePt = (k, out) => (k === 0 ? out.set(-0.35, -0.3) : faceD((faceLen * (k - 1)) / (NF - 2), out, null));
  const S = (i) => sA + ((sB - sA) * i) / n;
  const inside = (i, out) => P(S(i), RQ + DECK * 0.5, Math.min(2.0, H * 0.4), out);
  // riding face: deep pink at the toe -> body -> light under the coping (painted gradient)
  lit.grid(
    n + 1,
    NF,
    (i, j, out) => {
      facePt(j, q);
      return P(S(i), q.x, q.y, out);
    },
    (i, j) => {
      const f = j / (NF - 1);
      return f < 0.4 ? _col.copy(lane.deep).lerp(lane.body, f / 0.4) : _col.copy(lane.body).lerp(lane.light, (f - 0.4) / 0.6);
    },
    inside
  );
  // deck and back
  lit.grid(n + 1, 2, (i, j, out) => P(S(i), j ? BACK : RQ, H, out), () => lane.deep, inside);
  lit.grid(n + 1, 2, (i, j, out) => P(S(i), BACK, j ? H : bot(S(i)), out), (i, j) => (j ? lane.body : lane.deep), inside);
  // coping: concrete tube along the lip
  const RC = 0.3;
  const RADC = 8;
  const cc = [];
  for (let i = 0; i <= n; i++) cc.push(P(S(i), RQ + 0.06, H + 0.04, new THREE.Vector3()));
  const tan = new THREE.Vector3();
  const rt = new THREE.Vector3();
  const up = new THREE.Vector3();
  lit.grid(
    n + 1,
    RADC,
    (i, j, out) => {
      tan.subVectors(cc[Math.min(n, i + 1)], cc[Math.max(0, i - 1)]).normalize();
      rt.crossVectors(tan, W_UP).normalize();
      up.crossVectors(rt, tan);
      const ang = (j / RADC) * Math.PI * 2;
      return out.copy(cc[i]).addScaledVector(rt, Math.cos(ang) * RC).addScaledVector(up, Math.sin(ang) * RC);
    },
    (i, j) => (Math.sin((j / RADC) * Math.PI * 2) > 0.5 ? PAL.cream : PAL.concrete),
    (i, out) => out.copy(cc[i]),
    null,
    true
  );
  // end caps (hidden in the end blocks, closed for the outline / shadow)
  for (const i of [0, n]) {
    const s = S(i);
    const pts = [P(s, BACK, bot(s), new THREE.Vector3())];
    for (let k = 0; k < NF; k++) {
      facePt(k, q);
      pts.push(P(s, q.x, q.y, new THREE.Vector3()));
    }
    pts.push(P(s, BACK, H, new THREE.Vector3()));
    lit.fan(pts, lane.deep, P(S(i === 0 ? 0.5 : n - 0.5), RQ, 1.5, new THREE.Vector3()));
  }
  // end blocks: chunky concrete pillars with a hazard band and a sticker, proud of the wall
  // end posts: slim cream concrete posts with a yellow hazard band (proud of the face)
  for (const s of [sA, sB]) {
    const mid = (BACK - 0.6) / 2;
    const g = P(s, mid, 0, new THREE.Vector3());
    const B = basisAt(T, s, g);
    const hB = H + 0.7 - bot(s);
    const wB = BACK + 0.6;
    const dB = 1.0;
    const yB = bot(s) + hB / 2;
    put(lit, bevelBox(r1(wB), r1(hB), dB, 0.2), B, 0, yB, 0, PAL.cream);
    put(lit, bevelBox(r1(wB + 0.16), 0.32, dB + 0.16, 0.08), B, 0, yB + hB / 2 + 0.1, 0, PAL.yellow);
    for (const f of ['+z', '-z']) boxFaceDecal(lit, B, CELL.HAZARD, PAL.white, f, 0, yB, 0, wB / 2, hB / 2, dB / 2, wB * 0.94, 1.1, 0, -yB + 0.7, 0.02);
    const tf = side < 0 ? '+x' : '-x';
    boxFaceDecal(lit, B, CELL.HAZARD, PAL.white, tf, 0, yB, 0, wB / 2, hB / 2, dB / 2, dB * 0.9, 1.1, 0, -yB + 0.7, 0.02);
    boxFaceDecal(lit, B, pick(Rr, [CELL.STARSTICKER, CELL.SMILEY, CELL.XMARK]), PAL.white, tf, 0, yB, 0, wB / 2, hB / 2, dB / 2, 0.8, 0.8, 0, -yB + 2.4, 0.04);
  }
  // ---- graffiti on the face (cell u runs along -s for the right wall so it reads unmirrored)
  const sg = -side;
  const L = sB - sA;
  const inWall = (sc) => (out) => P(sc, RQ + DECK * 0.5, 1.2, out);
  const faceDecal = (cell, col, sc, wlen, dc, h, lift = 0.05, rows = 5, part = lit) => {
    decal(
      part,
      cell,
      col,
      (a, b, out) => {
        const s = Math.min(sB - 0.6, Math.max(sA + 0.6, sc + sg * (a - 0.5) * wlen));
        const d = Math.min(faceLen - 0.15, Math.max(0.1, dc + (b - 0.5) * h));
        faceD(d, q, qn);
        return P(s, q.x + qn.x * lift, q.y + qn.y * lift, out);
      },
      inWall(sc),
      rows,
      3
    );
  };
  const step = L / 3.4;
  // the stars are painted in the glow layer: signal yellow on the wall whatever side the sun is
  for (let k = 0; k < 3; k++) faceDecal(CELL.STAR, gcol(PAL.yellow), sA + step * (0.95 + k * 0.85) + (k === 1 ? 0.3 : 0), 4.2, arcL - 0.25 + (k === 1 ? 0.3 : 0), 4.2, 0.06, 6, parts.glow);
  for (const f of [0.3, 0.64]) faceDecal(CELL.ZIGZAG, PAL.cream, sA + L * f, 8.0, 1.45, 1.9, 0.045, 5);
  faceDecal(CELL.CROWN, pick(Rr, [PAL.cyan, PAL.cyanLight]), sA + L * 0.9, 2.6, arcL + 0.4, 2.4, 0.055);
  faceDecal(CELL.SPLAT, PAL.cyan, sA + L * 0.1, 2.8, 2.2, 2.6, 0.04);
  faceDecal(CELL.ARROW, PAL.white, sA + L * 0.82, 3.2, 1.0, 1.4, 0.05, 4);
  // white drips under the coping along the whole wall
  for (let sc = sA + 2.6; sc < sB - 2; sc += 4.8) {
    decal(
      lit,
      CELL.DRIPS,
      PAL.white,
      (a, b, out) => {
        const s = sc + sg * (a - 0.5) * 4.6;
        faceD(faceLen - 0.12 - (1 - b) * 1.4, q, qn);
        return P(s, q.x + qn.x * 0.04, q.y + qn.y * 0.04, out);
      },
      inWall(sc),
      2,
      3
    );
  }
  // snow / dirt drifts against the toe
  const drift = T.getBiomeInfo(sA).biome.id === 'canyon' ? PAL.dirt : PAL.snow;
  for (let sc = sA + 1.5; sc < sB; sc += 3.6 + Rr() * 2) {
    const w = P(sc, -0.1, -0.15, new THREE.Vector3());
    const B = basisAt(T, sc, w);
    put(lit, icosa(1), B, 0, 0, 0, drift, 0, Rr() * 3, 0, 1.0 + Rr() * 0.6, 0.38, 1.6 + Rr());
  }
}

// ---------------------------------------------------------------------------------------------
// Fork lane gantry: chunky concrete pillars outside the track, a hazard-ended beam and one
// lane-coloured banner over each lane carrying that lane's motif (the lane read at 100 m+)
// ---------------------------------------------------------------------------------------------

const GANTRY_BACK = 9; // metres before the fork
const GANTRY_U = 19.2;

function buildGantry(parts, T, fork, biome) {
  const lit = parts.lit;
  const R = rngFor(fork.id + 977);
  const sG = fork.s - GANTRY_BACK;
  const base = ground(T, sG, 0, 0, new THREE.Vector3());
  const B = basisAt(T, sG, base);
  const Ht = 10.8; // beam underside above the track centre
  const beamH = 1.5;
  const beamD = 1.4;
  const pw = 1.8;
  const conc = biome === 'sunset' ? PAL.cream : PAL.concrete;
  for (const side of [-1, 1]) {
    const px = side * GANTRY_U;
    const gy = ground(T, sG, px, 0, new THREE.Vector3()).y - base.y;
    const len = r1(Ht + beamH - gy + 0.4);
    put(lit, bevelBox(pw, len, pw, 0.28), B, px, Ht + beamH - len / 2, 0, conc);
    const fh = 1.8;
    const fy = gy + fh / 2 - 0.35;
    put(lit, bevelBox(pw + 1.0, fh, pw + 1.0, 0.24), B, px, fy, 0, PAL.concreteDeep);
    for (const f of ['+z', '-z', '+x', '-x']) boxFaceDecal(lit, B, CELL.HAZARD, PAL.white, f, px, fy, 0, (pw + 1) / 2, fh / 2, (pw + 1) / 2, pw + 0.8, 0.8, 0, 0.12);
    const tag = side < 0 ? CELL.CROWN : CELL.BOLT;
    boxFaceDecal(lit, B, tag, side < 0 ? PAL.pink : PAL.yellow, '+z', px, gy + (Ht - gy) * 0.55, 0, pw / 2, 0, pw / 2, 1.5, 1.5);
    boxFaceDecal(lit, B, CELL.CHEVRON, PAL.white, '+z', px, gy + (Ht - gy) * 0.3, 0, pw / 2, 0, pw / 2, 1.5, 1.2);
    boxFaceDecal(lit, B, CELL.STARSTICKER, PAL.white, side < 0 ? '+x' : '-x', px, gy + (Ht - gy) * 0.45, 0, pw / 2, 0, pw / 2, 1.1, 1.1);
  }
  // beam: deep plum with hazard ends, a wildstyle piece and drips; a light top edge
  const beamW = r1(2 * GANTRY_U + pw + 0.6);
  const by = Ht + beamH / 2;
  put(lit, bevelBox(beamW, beamH, beamD, 0.3), B, 0, by, 0, PAL.plum);
  put(lit, box(beamW - 0.5, 0.1, beamD - 0.3), B, 0, Ht + beamH + 0.01, 0, PAL.lavender);
  const hz = beamD / 2;
  for (const f of ['+z', '-z']) {
    for (const sx of [-1, 1]) boxFaceDecal(lit, B, CELL.HAZARD, PAL.white, f, sx * (GANTRY_U - 1.2), by, 0, 0, 0, hz, 4.2, beamH * 0.9, 0, 0, 0.02);
    boxFaceDecal(lit, B, CELL.WILD, PAL.white, f, 0, by, 0, 0, 0, hz, 5.0, beamH * 1.05, (f === '+z' ? 1 : -1) * 4.3, 0, 0.03);
    boxFaceDecal(lit, B, CELL.BURST, PAL.yellow, f, 0, by, 0, 0, 0, hz, 1.8, 1.5, (f === '+z' ? -1 : 1) * 4.3, 0, 0.035);
  }
  // one banner over each lane
  const lanes = fork.lanes || [];
  for (const lf of lanes) {
    if (!lf) continue;
    const lane = LANE[lf.type] || LANE.kicker;
    const lx = lf.u;
    const bw = 6.2;
    const bh = 3.6;
    const bd = 0.5;
    const bcy = Ht - 0.55 - bh / 2;
    // bevelled frame in the lane's deep paint (lit, casts a shadow) and a flat neon face on both
    // sides in the glow layer: an overhead sign keeps its exact lane colour against the sun
    put(lit, bevelBox(bw, bh, bd, 0.18), B, lx, bcy, 0, lane.deep);
    for (const sx of [-1, 1]) put(lit, cyl(0.1, 0.1, 0.8, 5), B, lx + sx * (bw / 2 - 0.7), Ht - 0.3, 0, PAL.ink);
    const face = gcol(lane.body);
    planeDecal(parts.glow, B, CELL.SOLID, face, lx, bcy, bd / 2 + 0.012, 1, 0, 0, 0, 1, 0, bw - 0.34, bh - 0.34);
    planeDecal(parts.glow, B, CELL.SOLID, face, lx, bcy, -bd / 2 - 0.012, -1, 0, 0, 0, 1, 0, bw - 0.34, bh - 0.34);
    bannerArt(parts.glow, B, lf.type, lx, bcy, bw, bh, bd / 2, R);
  }
}

/** The lane motif on a gantry banner (front, facing the riders) and a tag on the back. */
function bannerArt(part, B, type, lx, cy, bw, bh, hz, R) {
  const F = (cell, col, w, h, du, dv, lift = 0.03, face = '+z') => boxFaceDecal(part, B, cell, gcol(col), face, lx, cy, 0, bw / 2, bh / 2, hz, w, h, du, dv, lift);
  if (type === 'kicker') {
    // three stacked black stencil chevrons pointing up (the kicker deck's own treatment)
    for (let k = 0; k < 3; k++) F(CELL.CHEVRON, PAL.ink, 3.8, 1.55, 0, -1.05 + k * 0.95, 0.03 + k * 0.006);
    F(CELL.CROWN, PAL.pink, 1.2, 1.1, -2.2, 1.05, 0.05);
  } else if (type === 'rail') {
    F(CELL.BOLT, PAL.yellow, 2.2, 2.7, -0.4, 0.05, 0.04);
    F(CELL.CHEVRON2, PAL.white, 1.9, 1.3, 1.85, 0.3, 0.035);
    F(CELL.STARSTICKER, PAL.white, 1.1, 1.1, -2.3, -0.9, 0.05);
  } else if (type === 'pipe') {
    for (const du of [-1.95, 0, 1.95]) F(CELL.STAR, PAL.yellow, 1.95, 1.95, du, du === 0 ? 0.45 : 0.15, 0.04);
    F(CELL.ZIGZAG, PAL.white, 5.0, 0.9, 0, -1.2, 0.045);
  } else if (type === 'rings') {
    F(CELL.CROWN, PAL.pink, 2.4, 2.2, -1.2, 0.2, 0.04);
    F(CELL.CHEVRON, PAL.ink, 2.0, 1.4, 1.6, 0.2, 0.035);
  } else {
    // smash: cream double chevrons and a yellow bolt
    F(CELL.CHEVRON2, PAL.cream, 3.4, 2.0, -0.6, 0.15, 0.035);
    F(CELL.BOLT, PAL.yellow, 1.4, 1.8, 2.1, 0.1, 0.045);
  }
  F(CELL.DRIPS, PAL.ink, bw * 0.9, 0.9, 0, -bh / 2 + 0.75, 0.025);
  F(pick(R, [CELL.WILD, CELL.SPLAT, CELL.CROWN]), PAL.white, 3.0, 1.8, 0, 0, 0.03, '-z');
}

/** Chunky masts on both track edges with a sagging cable between them that holds a sky
 *  target (the wingsuit orb hangs from a built thing instead of floating). */
export function buildTargetRig(parts, T, se, deckFn) {
  const lit = parts.lit;
  const biome = T.getBiomeInfo(se.s).biome.id;
  const w = deckFn(T, se.s, 0, 0, new THREE.Vector3());
  const B = basisAt(T, se.s, w);
  const topY = se.h + 4.6; // cable height above the deck at the target
  const pole = biome === 'sunset' ? PAL.cream : PAL.concrete;
  const ends = [];
  for (const side of [-1, 1]) {
    const px = side * GANTRY_U;
    const gy = ground(T, se.s, px, 0, new THREE.Vector3()).y - w.y;
    const len = r1(topY + 1.4 - gy + 0.4);
    put(lit, bevelBox(1.1, len, 1.1, 0.18), B, px, topY + 1.4 - len / 2, 0, pole);
    const fh = 1.4;
    put(lit, bevelBox(2.0, fh, 2.0, 0.2), B, px, gy + fh / 2 - 0.3, 0, PAL.concreteDeep);
    for (const f of ['+z', '-z', '+x', '-x']) boxFaceDecal(lit, B, CELL.HAZARD, PAL.white, f, px, gy + fh / 2 - 0.3, 0, 1.0, fh / 2, 1.0, 1.8, 0.62, 0, 0.1);
    // yellow cross arm with an ink cap at the top
    put(lit, bevelBox(2.6, 0.5, 0.7, 0.1), B, px - side * 0.5, topY + 0.9, 0, PAL.yellow);
    put(lit, bevelBox(1.3, 0.4, 1.3, 0.1), B, px, topY + 1.6, 0, PAL.ink);
    boxFaceDecal(lit, B, side < 0 ? CELL.CROWN : CELL.BOLT, side < 0 ? PAL.pink : PAL.yellow, '+z', px, gy + (topY - gy) * 0.5, 0, 0.55, 0, 0.55, 1.0, 1.0);
    ends.push(new THREE.Vector3(px - side * 1.4, topY + 0.7, 0));
  }
  // cable: ink strip sagging through the point above the target
  const mid = new THREE.Vector3(se.u, topY - 0.6, 0);
  const NS = 10;
  const pts = [];
  for (let i = 0; i <= NS; i++) {
    const f = i / NS;
    const x = ends[0].x + (ends[1].x - ends[0].x) * f;
    // parabola through both ends and the hanger point
    const fm = (mid.x - ends[0].x) / (ends[1].x - ends[0].x);
    const y0 = ends[0].y;
    const sag = (y0 - mid.y) / Math.max(1e-3, 4 * fm * (1 - fm));
    pts.push(new THREE.Vector3(x, y0 - 4 * sag * f * (1 - f), 0));
  }
  for (let i = 0; i < NS; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const len = a.distanceTo(b);
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    put(lit, box(r1(len + 0.06), 0.16, 0.16), B, (a.x + b.x) / 2, (a.y + b.y) / 2, 0, PAL.ink, 0, 0, ang);
  }
  // hanger: a short ink rod from the cable to the top of the target ring
  const hTop = mid.y - 0.05;
  const hBot = se.h + 3.3;
  if (hTop > hBot + 0.1) put(lit, box(0.14, r1(hTop - hBot), 0.14), B, se.u, (hTop + hBot) / 2, 0, PAL.ink);
  // pennant flags on the cable in the lane colours
  const flags = [PAL.pink, PAL.yellow, PAL.cyan, PAL.lime];
  for (let i = 1; i < NS; i += 2) {
    const p = pts[i];
    planeDecal(lit, B, CELL.SOLID, flags[(i >> 1) % 4], p.x, p.y - 0.55, 0.02, 1, 0, 0, 0, 1, 0, 0.9, 1.0);
    planeDecal(lit, B, CELL.SOLID, flags[(i >> 1) % 4], p.x, p.y - 0.55, -0.02, -1, 0, 0, 0, 1, 0, 0.9, 1.0);
  }
}

