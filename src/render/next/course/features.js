// APEX DROP next — toy course feature builders (WS4).
//
// Each builder writes one sim entity (at the sim's exact positions and dimensions) into Parts for
// the merged layers: lit (toon-lit vertex colour, casts shadows), decal (lane paint on the track,
// lit, no shadow), glow (unlit flat bright bands) and label (zone / record cards from the atlas).
// Builders run once per entity at spawn time; nothing here runs per frame.
//
// Shape language: 3 to 5 big bevelled forms per object, 2 to 3 palette colours, flat bold
// graphics (chevrons, stars, icons) as geometry. Lane colours (palette.js LANE) are the same in
// every biome.

import * as THREE from 'three';
import { PAL, LANE, laneForHex } from './palette.js';
import { bevelBox, cyl, cone, torus, octa, starGeo, wedgeGeo, trs } from './shapes.js';

export const DECAL_LIFT = 0.09;
export const CHEVRON_LIFT = 0.15;

const _v = new THREE.Vector3();
const _o = new THREE.Vector3();
const _M = new THREE.Matrix4();
const _L = new THREE.Matrix4();
const _X = new THREE.Vector3();
const _Y = new THREE.Vector3(0, 1, 0);
const _Z = new THREE.Vector3();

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
export function basisAt(T, s, origin, out = _M) {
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

/** A forward-pointing chevron painted on a surface. h(s, u) gives the height above ground. */
export function chevron(part, T, sTip, uc, w, d, th, col, h = () => CHEVRON_LIFT) {
  for (const side of [-1, 1]) {
    const n = 4;
    part.grid(
      n,
      2,
      (i, j, out) => {
        const f = i / (n - 1);
        // outer edge (j = 0) from the arm end to the tip, inner edge offset back by th
        const s = sTip - d * (1 - f) - (j ? th : 0);
        const u = uc + side * w * (1 - f);
        return ground(T, s, u, h(s, u), out);
      },
      () => col,
      null
    );
  }
}

/** Lead-in paint before a lane feature: a lane-colour stripe with two cream chevrons. */
function leadIn(decal, T, s, u, lane) {
  stripe(decal, T, s - 15, s - 1.5, u, 2.8, lane.body);
  chevron(decal, T, s - 4, u, 1.1, 1.4, 0.7, PAL.cream);
  chevron(decal, T, s - 9, u, 1.1, 1.4, 0.7, PAL.cream);
}

// ---------------------------------------------------------------------------------------------
// Arches
// ---------------------------------------------------------------------------------------------

/**
 * A toy gantry: two bevelled pillars on cream feet, a cream beam, a coloured board.
 * opts: { s, u, width, height, lane, icon, label (atlas slot index or null), deckBased, thick }
 * Returns the label quad corner data when opts.label is set (label layer part).
 */
export function arch(parts, T, opts) {
  const { s, u, width: W, height: H, lane, icon = null, label = null, deckBased = false } = opts;
  const big = W > 12;
  const th = big ? 1.1 : 0.72;
  const base = (deckBased ? deck : ground)(T, s, u, 0, _o.clone());
  const B = basisAt(T, s, base, new THREE.Matrix4());
  for (const side of [-1, 1]) {
    const px = (side * W) / 2;
    const gy = (deckBased ? deck : ground)(T, s, u + px, 0, _v).y - base.y;
    const len = r1(H - gy + 0.4);
    put(parts.lit, bevelBox(th, len, th, big ? 0.2 : 0.14), B, px, H - len / 2, 0, lane.body);
    put(parts.lit, bevelBox(th + 0.5, 0.5, th + 0.5, 0.12), B, px, gy + 0.12, 0, PAL.cream);
    // flat bright strip on the inner face
    put(parts.glow, bevelBox(0.16, r1(H * 0.62), big ? 0.5 : 0.34, 0.05), B, px - side * (th / 2 + 0.02), H * 0.47, 0, lane.glow);
  }
  const beamH = big ? 0.95 : 0.66;
  put(parts.lit, bevelBox(r1(W + th + 0.8), beamH, th + 0.25, big ? 0.22 : 0.16), B, 0, H + beamH / 2, 0, PAL.cream);
  if (label !== null) {
    const bw = r1(Math.min(W * 0.74, 17));
    const bh = big ? 2.1 : 1.5;
    const by = H - bh / 2 + 0.1;
    put(parts.lit, bevelBox(bw, bh, 0.5, 0.14), B, 0, by, 0, lane.body);
    labelQuad(parts.label, B, 0, by, 0.27, bw * 0.95, bh * 0.82, label);
  } else {
    const bw = big ? 6 : 3.3;
    const bh = big ? 2.0 : 1.6;
    const by = H - bh / 2 + 0.1;
    put(parts.lit, bevelBox(bw, bh, 0.42, 0.13), B, 0, by, 0, lane.body);
    if (icon) iconShape(parts.glow, B, icon, 0, by, 0.23, bh * 0.62);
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

/** Bold icon for a lane (no text): rail bar, kicker wedge, ring, crate, star. */
function iconShape(part, B, type, x, y, z, size) {
  const k = size;
  const c = PAL.glowCream;
  if (type === 'rail') {
    put(part, bevelBox(1.5, 0.24, 0.1, 0.06), B, x, y + 0.12 * k, z, c, 0, 0, 0, k, k, 1);
    for (const sx of [-0.48, 0.48]) put(part, bevelBox(0.2, 0.42, 0.1, 0.05), B, x + sx * k, y - 0.2 * k, z, c, 0, 0, 0, k, k, 1);
  } else if (type === 'kicker') {
    put(part, wedgeGeo(1.4, 0.85, 0.1), B, x, y, z, c, 0, 0, 0, k, k, 1);
  } else if (type === 'rings') {
    put(part, torus(0.42, 0.11, 4, 16), B, x, y, z, c, 0, 0, 0, k, k, 1);
  } else if (type === 'smash') {
    put(part, bevelBox(0.78, 0.78, 0.1, 0.08), B, x, y, z, c, 0, 0, Math.PI / 4, k, k, 1);
  } else if (type === 'pipe') {
    put(part, starGeo(0.56, 0.25, 0.1, 0), B, x, y, z, c, 0, 0, 0, k, k, 1);
  }
}

// ---------------------------------------------------------------------------------------------
// Ramps (mega kicker, mini kicker, ring launch ramp, chasm launch deck)
// ---------------------------------------------------------------------------------------------

/**
 * Rounded wedge following the sim lift exactly: deck height = t^2 * lip above the ground at every
 * (s, u). Closed solid (top with rounded edges, side panels, lip face), outward wound.
 * cols: { top, lip, side, chev }.
 */
export function ramp(part, T, { s, u, length, width, lip, cols, chevrons = 2, deckBased = false }) {
  const pos = deckBased ? deck : ground;
  const hw = width / 2;
  const nMain = Math.max(8, Math.min(14, Math.round(length / 1.25)));
  const lipT = 0.87;
  const ts = [];
  for (let k = 0; k <= nMain; k++) ts.push((lipT * k) / nMain);
  ts.push(lipT, 0.935, 1);
  const lipRow = nMain + 1; // first cream row
  const rows = ts.length;
  const lift = (t) => t * t * lip;
  // cross-section: 3 arc pts + 3 flat + 3 arc pts across the top
  const ARC = [Math.PI, Math.PI * 0.75, Math.PI * 0.5];
  const prof = (t, j, out) => {
    const L = lift(t);
    const r = Math.min(0.42, L * 0.45, hw * 0.3);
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
  part.grid(
    rows,
    9,
    (i, j, out) => {
      prof(ts[i], j, p2);
      return pos(T, S(ts[i]), u + p2.x, p2.y, out);
    },
    (i) => (i >= lipRow ? cols.lip : cols.top),
    inside
  );
  for (const side of [-1, 1]) {
    part.grid(
      rows,
      2,
      (i, j, out) => {
        if (j === (side < 0 ? 1 : 0)) {
          prof(ts[i], side < 0 ? 0 : 8, p2);
          return pos(T, S(ts[i]), u + p2.x, p2.y, out);
        }
        return pos(T, S(ts[i]), u + side * (hw + 0.12), -0.25, out);
      },
      () => cols.side,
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
  part.fan(pts, cols.side, pos(T, S(0.9), u, lift(0.9) * 0.4, new THREE.Vector3()));
  // cream chevrons on the deck
  const hDeck = (ss) => {
    const t = Math.min(1, Math.max(0, (ss - s) / length));
    return lift(t) + 0.06;
  };
  const cw = hw * 0.5;
  for (let k = 0; k < chevrons; k++) {
    const tTip = 0.42 + (k * 0.27) / Math.max(1, chevrons - 1);
    chevron(part, T, S(tTip), u, cw, Math.min(1.6, length * 0.1), Math.min(0.85, length * 0.05), cols.chev, (ss) => hDeck(ss));
  }
}

// ---------------------------------------------------------------------------------------------
// Feature builders
// ---------------------------------------------------------------------------------------------

/** Rail: chunky cyan tube on 3 cyan posts with cream feet; cyan lead-in paint; lane arch. */
export function buildRail(parts, T, feat) {
  const lane = LANE.rail;
  const R = 0.27;
  const n = 26;
  const CAP = 3;
  const cs = [];
  const ts = [];
  const rs = [];
  const at = (t, out) => ground(T, feat.s + t * feat.length, feat.u + Math.sin(t * Math.PI) * feat.kinkU, feat.height - 0.22, out);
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
  // hemispherical caps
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
  const RAD = 9;
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const W = new THREE.Vector3(0, 1, 0);
  parts.lit.grid(
    rowsC.length,
    RAD,
    (i, j, out) => {
      right.crossVectors(rowsT[i], W).normalize();
      up.crossVectors(right, rowsT[i]);
      const a = (j / RAD) * Math.PI * 2;
      return out.copy(rowsC[i]).addScaledVector(right, Math.cos(a) * rowsR[i]).addScaledVector(up, Math.sin(a) * rowsR[i]);
    },
    (i) => (i < CAP + 1 || i > rowsC.length - CAP - 2 ? PAL.cream : lane.body),
    (i, out) => out.copy(rowsC[Math.min(Math.max(i, CAP), rowsC.length - CAP - 1)]),
    null,
    true
  );
  // posts and feet
  const B = new THREE.Matrix4();
  for (const t of [0.1, 0.5, 0.9]) {
    const top = at(t, new THREE.Vector3());
    const g = ground(T, feat.s + t * feat.length, feat.u + Math.sin(t * Math.PI) * feat.kinkU, 0, new THREE.Vector3());
    basisAt(T, feat.s + t * feat.length, g, B);
    const len = r1(top.y - g.y);
    put(parts.lit, cyl(0.17, 0.19, len, 7), B, 0, len / 2 - 0.02, 0, lane.body);
    put(parts.lit, bevelBox(0.95, 0.24, 0.95, 0.08), B, 0, 0.06, 0, PAL.cream);
  }
  leadIn(parts.decal, T, feat.s, feat.u, lane);
  arch(parts, T, { s: feat.s - 2.5, u: feat.u, width: 6.2, height: 6.4, lane, icon: 'rail' });
}

/** Mega kicker: rounded gold wedge, cream lip stripe, deep-gold side panels. */
export function buildKicker(parts, T, feat) {
  const lane = LANE.kicker;
  ramp(parts.lit, T, {
    s: feat.s,
    u: feat.u,
    length: feat.length,
    width: feat.width,
    lip: feat.lipHeight,
    cols: { top: lane.body, lip: PAL.cream, side: lane.deep, chev: PAL.cream },
  });
  leadIn(parts.decal, T, feat.s, feat.u, lane);
  arch(parts, T, { s: feat.s - 2.5, u: feat.u, width: 6.2, height: 6.4, lane, icon: 'kicker' });
}

/** Sky rings feature: emerald launch ramp + flat glow updraft bands; rings are dynamic. */
export function buildRingsFeature(parts, T, feat) {
  const lane = LANE.rings;
  ramp(parts.lit, T, {
    s: feat.s,
    u: feat.u,
    length: feat.length,
    width: feat.width,
    lip: feat.lipHeight,
    cols: { top: lane.body, lip: PAL.cream, side: lane.deep, chev: PAL.cream },
  });
  const lipW = ground(T, feat.s + feat.length, feat.u, feat.lipHeight, new THREE.Vector3());
  const B = basisAt(T, feat.s + feat.length, lipW, new THREE.Matrix4());
  for (const [y, r] of [
    [1.6, 2.0],
    [3.4, 2.4],
  ]) {
    put(parts.glow, torus(r, 0.14, 4, 20), B, 0, y, 0, lane.glow, Math.PI / 2);
  }
  leadIn(parts.decal, T, feat.s, feat.u, lane);
  arch(parts, T, { s: feat.s - 2.5, u: feat.u, width: 6.2, height: 6.4, lane, icon: 'rings' });
}

/** Smash lane: coral runway paint with cream chevrons; crates are dynamic. */
export function buildSmash(parts, T, feat) {
  const lane = LANE.smash;
  stripe(parts.decal, T, feat.s - 1, feat.s + feat.length, feat.u, feat.width, lane.body);
  for (let k = 0; k < 6; k++) chevron(parts.decal, T, feat.s + 3 + k * 6.2, feat.u, feat.width * 0.36, 1.7, 0.8, PAL.cream);
  leadIn(parts.decal, T, feat.s, feat.u, lane);
  arch(parts, T, { s: feat.s - 2.5, u: feat.u, width: 6.2, height: 6.4, lane, icon: 'smash' });
}

/**
 * Star wall: hot pink curved quarter wall (transition radius 3.4 m to vertical) on the
 * feature's wallSide, cream coping, deep pink back, gold star graphic on the approach end.
 * The riding surface passes the sim's wall-ride path (u offset 0 -> 1.4, h 0.6 -> 3.7).
 */
export function buildWall(parts, T, feat) {
  const lane = LANE.pipe;
  const side = feat.wallSide;
  const X0 = -2.0;
  const R = 3.4;
  const BACK = X0 + R + 0.55;
  const n = 18;
  const NF = 9;
  const ts = [];
  for (let i = 0; i <= n; i++) ts.push(i / n);
  const top = (t) => 1.9 + 2.6 * Math.pow(Math.sin(t * Math.PI), 0.7);
  const S = (t) => feat.s + t * feat.length;
  const U = (x) => feat.u + side * x;
  // riding face sample k of NF at top height Ht: toe dip, circle, then vertical
  const facePt = (Ht, k, out) => {
    if (k === 0) return out.set(X0 - 0.3, -0.2);
    const yc = Math.min(Ht, R);
    const phMax = Math.acos(1 - yc / R);
    const arcL = R * phMax;
    const vert = Math.max(0, Ht - R);
    const L = arcL + vert;
    const d = (L * (k - 1)) / (NF - 2);
    if (d <= arcL) {
      const ph = d / R;
      return out.set(X0 + R * Math.sin(ph), R - R * Math.cos(ph));
    }
    return out.set(X0 + R, R + (d - arcL));
  };
  const q = new THREE.Vector2();
  const inside = (i, out) => ground(T, S(ts[i]), U(BACK - 0.6), Math.min(1.2, top(ts[i]) * 0.3), out);
  const lit = parts.lit;
  lit.grid(
    n + 1,
    NF,
    (i, j, out) => {
      facePt(top(ts[i]), j, q);
      return ground(T, S(ts[i]), U(q.x), q.y, out);
    },
    () => lane.body,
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
    () => lane.deep,
    inside
  );
  // cream coping tube along the top edge (on the lane side)
  const RC = 0.24;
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
    () => PAL.cream,
    (i, out) => out.copy(cc[i]),
    null,
    true
  );
  // end caps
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
  // gold star graphic on the approach end cap (faces uphill)
  const capC = ground(T, S(0) - 0.08, U(BACK - 0.75), top(0) * 0.55, new THREE.Vector3());
  const B = basisAt(T, feat.s, capC, new THREE.Matrix4());
  put(parts.glow, starGeo(0.62, 0.27, 0.1, 0), B, 0, 0, 0, PAL.glowGold);
  leadIn(parts.decal, T, feat.s, feat.u, lane);
  arch(parts, T, { s: feat.s - 2.5, u: feat.u, width: 6.2, height: 6.4, lane, icon: 'pipe' });
}

export function buildFeature(parts, T, feat) {
  if (feat.type === 'rail') buildRail(parts, T, feat);
  else if (feat.type === 'kicker') buildKicker(parts, T, feat);
  else if (feat.type === 'rings') buildRingsFeature(parts, T, feat);
  else if (feat.type === 'smash') buildSmash(parts, T, feat);
  else if (feat.type === 'pipe') buildWall(parts, T, feat);
}

/** Bonus roller: smaller gold wedge, cream lip; side panels take a biome tone. */
export function buildMiniKicker(parts, T, k) {
  const biome = T.getBiomeInfo(k.s).biome.id;
  const side = biome === 'canyon' ? PAL.rust : biome === 'chasm' ? PAL.lavender : biome === 'sunset' ? PAL.goldDeep : PAL.goldDeep;
  ramp(parts.lit, T, {
    s: k.s,
    u: k.u,
    length: k.length,
    width: k.width,
    lip: k.lipHeight,
    cols: { top: LANE.kicker.body, lip: PAL.cream, side, chev: PAL.cream },
    chevrons: k.hero ? 2 : 1,
  });
}

/** Chasm launcher: wide emerald launch deck (sim lip 3.4 m), full-width labelled arch. */
export function buildChasm(parts, T, cl, labelSlot) {
  const lane = LANE.rings;
  ramp(parts.lit, T, {
    s: cl.s,
    u: 0,
    length: cl.sLip - cl.s,
    width: 19,
    lip: 3.4,
    cols: { top: lane.body, lip: PAL.cream, side: lane.deep, chev: PAL.cream },
    chevrons: 3,
  });
  arch(parts, T, { s: cl.s, u: 0, width: 20, height: 9.5, lane, label: labelSlot, deckBased: true });
  // chunky ice spires down in the gap
  for (let i = 0; i < 6; i++) {
    const spS = cl.gapStart + 14 + i * 16;
    const spU = (i % 2 === 0 ? -1 : 1) * (10 + (i % 3) * 4);
    const w = deck(T, spS, spU, -16, new THREE.Vector3());
    const B = basisAt(T, spS, w, new THREE.Matrix4());
    put(parts.lit, cone(4.4, 30, 6), B, 0, 0, 0, i % 2 ? PAL.ice : PAL.iceDeep, 0, i * 0.9, 0);
  }
}

/** Zone gate: full-width gantry in the zone's colour with its label card. */
export function buildZoneGate(parts, T, zg, labelSlot) {
  const lane = zoneLane(zg.color);
  arch(parts, T, { s: zg.s, u: 0, width: 21.5, height: 9.4, lane, label: labelSlot, deckBased: true });
}

function zoneLane(hex) {
  const l = laneForHex(hex);
  const body = new THREE.Color(hex).lerp(PAL.cream, 0.12);
  return { body, deep: l.deep, glow: l.glow };
}

/** Personal-best finish arch: gold gantry, gem finials, cream / gold finish blocks. */
export function buildRecordArch(parts, T, bestDist, labelSlot) {
  const lane = LANE.kicker;
  const B = arch(parts, T, { s: bestDist, u: 0, width: 20, height: 9.6, lane, label: labelSlot, deckBased: true });
  for (const side of [-1, 1]) put(parts.lit, octa(0.8), B, side * 10, 9.6 + 1.6, 0, PAL.gold, 0, 0, 0, 1, 1.4, 1);
  const n = 10;
  for (let k = 0; k < n; k++) {
    const u0 = -10 + (20 * k) / n;
    stripe(parts.decal, T, bestDist - 0.5, bestDist + 0.5, u0 + 1, 2, k % 2 ? PAL.gold : PAL.cream);
  }
}

/**
 * Butter (cyan) / turbo (gold) pad: flat pad paint with three cream chevrons, low rounded side
 * rails. flashed = true builds the emerald 'triggered' colouring (same topology, for recolor).
 */
export function buildPad(parts, T, pad, flashed = false) {
  const lane = flashed ? LANE.rings : pad.kind === 'butter' ? LANE.rail : LANE.kicker;
  const s0 = pad.s;
  const s1 = pad.s + pad.length;
  stripe(parts.decal, T, s0, s1, pad.u, pad.width, lane.body);
  for (let k = 0; k < 3; k++) {
    chevron(parts.decal, T, s0 + pad.length * (0.28 + k * 0.25), pad.u, pad.width * 0.3, 2.4, 1.1, PAL.cream);
  }
  const rows = Math.max(2, Math.ceil(pad.length / 2.5) + 1);
  const PRO = [
    [-0.2, -0.1],
    [-0.2, 0.12],
    [-0.1, 0.24],
    [0.1, 0.24],
    [0.2, 0.12],
    [0.2, -0.1],
  ];
  for (const side of [-1, 1]) {
    const uc = pad.u + side * (pad.width / 2 + 0.15);
    parts.lit.grid(
      rows,
      PRO.length,
      (i, j, out) => ground(T, s0 + (pad.length * i) / (rows - 1), uc + PRO[j][0], PRO[j][1], out),
      () => lane.body,
      (i, out) => ground(T, s0 + (pad.length * i) / (rows - 1), uc, -0.3, out)
    );
  }
}

/** Slalom gate: two chunky gold poles with cream bands and flags, cream bases, gold threshold. */
export function buildSlalom(parts, T, gate, passed = false) {
  const lane = passed ? LANE.rings : LANE.kicker;
  const width = gate.width || 7.0;
  const hw = width / 2;
  for (const side of [-1, 1]) {
    const g = ground(T, gate.s, gate.u + side * hw, 0, new THREE.Vector3());
    const B = basisAt(T, gate.s, g, new THREE.Matrix4());
    put(parts.lit, cyl(0.5, 0.62, 0.24, 9), B, 0, 0.1, 0, PAL.cream);
    put(parts.lit, cyl(0.16, 0.18, 1.8, 8), B, 0, 1.1, 0, lane.body);
    put(parts.lit, cyl(0.2, 0.2, 0.55, 8), B, 0, 2.25, 0, PAL.cream);
    put(parts.lit, cyl(0.15, 0.16, 1.6, 8), B, 0, 3.3, 0, lane.body);
    put(parts.lit, flagGeo(), B, side * 0.12, 3.55, 0, lane.body, 0, side < 0 ? Math.PI : 0, 0);
    put(parts.glow, octa(0.34), B, 0, 4.35, 0, lane.glow, 0, 0, 0, 1, 1.25, 1);
  }
  stripe(parts.decal, T, gate.s - 0.6, gate.s + 0.6, gate.u, width, lane.body);
}

let _flag = null;
function flagGeo() {
  if (!_flag) {
    const sh = new THREE.Shape();
    sh.moveTo(0, -0.5);
    sh.lineTo(1.35, 0.02);
    sh.lineTo(0, 0.5);
    sh.closePath();
    _flag = new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: false, curveSegments: 1 });
    _flag.translate(0, 0, -0.05);
    _flag.deleteAttribute('uv');
  }
  return _flag;
}

/** Twin-spire sky needle: lavender spires with cream tips, glow beacon rings, glow bridge. */
export function buildNeedle(parts, T, se, flashed = false) {
  const wp = deck(T, se.s, se.u, se.h, new THREE.Vector3());
  const B = basisAt(T, se.s, wp, new THREE.Matrix4());
  const halfGap = (se.gapWidth || 10.0) * 0.5 + 1.3;
  const glow = flashed ? PAL.glowEmerald : PAL.glowCyan;
  for (const side of [-1, 1]) {
    put(parts.lit, cyl(0.95, 2.1, 26, 7), B, side * halfGap, -2, 0, PAL.lavender, 0, 0, side * -0.06);
    // tip: spire centre (y -2) + 14.2 m up its tilted axis
    put(parts.lit, cone(0.95, 2.4, 7), B, side * (halfGap + 14.2 * Math.sin(0.06)), -2 + 14.2 * Math.cos(0.06), 0, PAL.cream, 0, 0, side * -0.06);
    put(parts.glow, torus(1.6, 0.2, 4, 16), B, side * halfGap + side * 0.2, 1.5, 0, glow, Math.PI / 2);
  }
  put(parts.glow, bevelBox(r1(halfGap * 2), 0.65, 1.4, 0.12), B, 0, 6.8, 0, glow);
}
