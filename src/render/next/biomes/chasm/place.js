// APEX DROP next — ice chasm kit placement (WS7). Pure and deterministic per (seed, chunk).
//
// The chasm flanks (terrain/heights.js chasm()) are a snow shelf beside the lip, then sheer ice
// cliffs 13-19 m out rising 24-40 m to flat snowy tops, which fall away into the cloud sea ~80 m
// out; in the two sky-chasm gaps the shelf is cut away into a trench. Rather than re-deriving
// that maths, each cliff is found from the visual height field itself (steepest rise across the
// flank), so the kit follows whatever the terrain owner builds, including a PR #7 Rift wall.
//
// Per chunk (CHUNK m of track) and side:
//   panel   ice wall modules on the cliff face every PANEL_STEP m (front at the foot of the rise,
//           top on the plateau), facing the track, tag variant per panel
//   cluster chunky crystal clusters on the shelf (never inside |u| < CLEAR_U) and on the cliff top,
//           one right on the top edge breaking the skyline
//   shard   big leaning shards on the cliff top, leaning over the corridor (tips kept outside
//           |u| >= SHARD_TIP_U and well above the flight line); upright spires out in the cloud sea
//   rock    floating ice rocks high over the cloud sea
//   abyss   violet glowing crystals far below in the trench and rising out of the cloud sea
//   cloud   two layers of pink / magenta cloud banks filling the trench under the flight line in
//           the sky-chasm gaps (tops <= deck - CLOUD_TOP_CLEAR), and banks out in the cloud sea
// Nothing is placed over the playable corridor: every instance keeps |u| - radius >= CLEAR_U,
// except the arch (overhead) and the abyss crystals / clouds (far below the deck).

import * as THREE from 'three';
import { rng, SEL, ARCH } from './geo.js';

export const CHUNK = 60;
export const PANEL_STEP = 15;
export const CLEAR_U = 20.5; // lip of the sim corridor is 18.3; playable half width 16.5
const SHARD_TIP_U = 25;
/** Cloud bank top above its origin at scale 1 (geo.js cloudGeometry: 0.6 + 7.6 x 0.64). */
export const CLOUD_TOP = 5.6;
export const CLOUD_TOP_CLEAR = 15;
const LIP_U = 18.3;

const _X = new THREE.Vector3();
const _Y = new THREE.Vector3(0, 1, 0);
const _Z = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _m = new THREE.Matrix4();

/** Track basis at s for one side: x along the wall (downhill on the left, uphill on the right),
 *  y up, z toward the track centre. */
function sideBasis(T, s, side, out) {
  const a = T.centerXSlope(s);
  const n = Math.hypot(1, a);
  // downhill tangent (+s means world -z): (a, 0, -1) normalised
  _X.set(a / n, 0, -1 / n);
  if (side > 0) _X.negate();
  _Z.crossVectors(_X, _Y);
  out.makeBasis(_X, _Y, _Z);
  return out;
}

/**
 * Cliff on one side at s: { dFront, top, foot, rise } in metres beyond the lip, or null when
 * there is no wall worth dressing (biome blend, open ground).
 */
export function findCliff(env, s, side) {
  let best = -1;
  let bestK = -1;
  const hs = env._hs || (env._hs = new Float32Array(48));
  for (let k = 0; k < 48; k++) hs[k] = env.h(s, side * (LIP_U + k));
  for (let k = 2; k < 47; k++) {
    const d = hs[k + 1] - hs[k];
    if (d > best) {
      best = d;
      bestK = k;
    }
  }
  if (best < 2.5) return null;
  let top = -Infinity;
  for (let k = bestK + 2; k < Math.min(48, bestK + 9); k++) top = Math.max(top, hs[k]);
  let foot = Infinity;
  for (let k = Math.max(0, bestK - 6); k <= bestK; k++) foot = Math.min(foot, hs[k]);
  const rise = top - foot;
  if (rise < 12) return null;
  // the rise starts about 1.5 m before the steepest sample
  return { dFront: Math.max(3, bestK - 1.2), top, foot, rise, shelf: hs[3] };
}

function push(out, kind, s, m, sel = 0, gain = 1, pal = 0) {
  out.push({ kind, s, e: m.elements.slice(), p: [sel, gain, pal] });
}

/** World position for (s, u, y). */
function wpos(T, s, u, y, out) {
  return out.set(T.centerX(s) + u, y, -s);
}

const _qp = new THREE.Quaternion();
const _xAxis = new THREE.Vector3(1, 0, 0);

/** The Rift ice arch (sim: terrain.riftAt(s).arch, underside a.bottom below the rim), stacked to the rim. */
function placeRiftArch(env, s0, s1, out) {
  const { T } = env;
  let r = null;
  for (const s of [s0 + 1, (s0 + s1) / 2, s1 - 1]) if (!r) r = env.riftAt(s);
  const a = r && r.arch;
  if (!a) return;
  const mid = (a.s0 + a.s1) / 2;
  if (mid < s0 || mid >= s1) return;
  const rm = env.riftAt(mid) || r;
  const half = rm.rimHalfWidth || 20;
  const uc = rm.uc || 0;
  const rim = typeof T.deckY === 'function' ? T.deckY(mid, uc) : env.deck(mid);
  const a2 = T.centerXSlope(mid);
  const n = Math.hypot(1, a2);
  _X.set(1 / n, 0, a2 / n);
  _Z.set(-a2 / n, 0, 1 / n);
  const B = new THREE.Matrix4().makeBasis(_X, _Y, _Z);
  _q.setFromRotationMatrix(B).multiply(_qp.setFromAxisAngle(_xAxis, Math.atan(T.baseYSlope ? T.baseYSlope(mid) : 0)));
  // crown underside a metre over the sim's collision underside: the shallow sag over the corridor
  // edges then sits right on it. Courses of blocks stack up to the rim
  const len = a.s1 - a.s0;
  const thick = -a.bottom;
  const layers = Math.max(2, Math.ceil(thick / 4)); // blocks are 4.2-5.8 m thick: courses overlap
  for (let i = 0; i < layers; i++) {
    const y = rim + a.bottom + 1 + (i * (thick - 5.5)) / (layers - 1);
    wpos(T, mid, uc, y, _p);
    _s.set((half + 8) / ARCH.HALF, 1, (len / 7) * (1 - i * 0.03));
    push(out, 'arch', mid, _m.compose(_p, _q, _s));
  }
}

/**
 * Course redesign (PR #7): the Rift is flown deep in its trench (flight line down to ~42 m under
 * the rim, floor up to ~66 m), so the fixed-depth gap clouds and crystals would sit in the flight
 * path or poke through the floor. Here they rest on the Rift floor, 8 m under the line (and at
 * least CLOUD_TOP_CLEAR under the rim).
 */
function riftTrench(out, env, s, side, k, uWall, rr, Rk) {
  const { T } = env;
  const deck = env.deck(s);
  const floorY = deck - rr.depth;
  const line = typeof T.riftLine === 'function' ? T.riftLine(s) : null;
  const clear = deck + Math.min(-CLOUD_TOP_CLEAR, line ? line.h - 8 : 0);
  if (k % 2 === (side < 0 ? 0 : 1)) {
    // one bank on the floor (hides where the floor meets the walls)
    const sc = 1.6 + Rk() * 0.6;
    const ys = 0.8 + Rk() * 0.3;
    const ss = s + (Rk() - 0.5) * 12;
    const u = side * (2 + Rk() * Math.max(4, uWall - 6));
    const y = floorY - 1.5;
    if (y + CLOUD_TOP * sc * ys < clear) {
      wpos(T, ss, u, y, _p);
      _q.setFromEuler(_e.set(0, Rk() * 6.28, 0));
      _s.set(sc, sc * ys, sc);
      push(out, 'cloud', ss, _m.compose(_p, _q, _s), 0, 1, 2);
    }
  }
  if (k % 6 === (side < 0 ? 1 : 4)) {
    // a violet crystal standing on the floor, its top (~9 m x scale) under the line
    const ss = s + (Rk() - 0.5) * 8;
    const u = side * (4 + Rk() * 10);
    const y = floorY - 2;
    const sc = Math.min(2.6 + Rk() * 0.8, (clear - 0.5 - y) / 9);
    if (sc >= 0.8) {
      wpos(T, ss, u, y, _p);
      _q.setFromEuler(_e.set((Rk() - 0.5) * 0.3, Rk() * 6.28, (Rk() - 0.5) * 0.3));
      _s.set(sc, sc, sc);
      push(out, 'abyss', ss, _m.compose(_p, _q, _s), 0, 2.6, 1);
    }
  }
}

/** A crystal cluster standing on a wall top (front of the module at |u| = uFront, top y). */
function skyline(out, env, ss, side, uFront, y, R, big) {
  const sc = big ? 1.7 + R() * 0.9 : 1.3 + R() * 0.7;
  // the module's snow cornice sits at the front ~2.5 m; the cluster stands just behind it, never
  // closer to the corridor than its own radius (3.2 m x scale)
  const uu = Math.max(uFront + 2.5 + R() * 2, CLEAR_U + 3.2 * sc);
  wpos(env.T, ss, side * uu, y + 0.5, _p);
  _q.setFromEuler(_e.set((R() - 0.5) * 0.2, R() * 6.28, -side * (0.08 + R() * 0.18)));
  _s.set(sc * (0.9 + R() * 0.25), sc * (1.0 + R() * 0.25), sc * (0.9 + R() * 0.25));
  push(out, 'cluster', ss, _m.compose(_p, _q, _s));
  out[out.length - 1].extra = true; // dropped on the low tier (triangle budget)
}

const TAGS = [SEL.PLAIN, SEL.CROWN, SEL.XMARK, -1, SEL.WILD, SEL.CROWN, SEL.XMARK, SEL.PLAIN, -1];

/**
 * Place everything for chunk c (track s in [c * CHUNK, (c + 1) * CHUNK)). env: { T, h(s, u),
 * deck(s), w(s) (chasm biome weight 0..1), gap(s) (trench below the deck here), seed }.
 * Returns an array of { kind, s, e (matrix elements), p [sel, gain, pal] }.
 */
export function placeChunk(env, c, out = []) {
  const { T } = env;
  const s0 = c * CHUNK;
  const s1 = s0 + CHUNK;
  const B = new THREE.Matrix4();
  // Course redesign (PR #7): the Rift's ice arch is a sim object (riders collide with it and thread
  // under it), so draw it exactly there, from its underside up to the rim, instead of the high
  // decorative arch the gap path below places
  if (env.riftAt) placeRiftArch(env, s0, s1, out);
  for (const side of [-1, 1]) {
    const R = rng(env.seed * 131 + c * 7 + (side > 0 ? 3 : 0));
    // ---- wall panels on the cliff face
    let lastTag = -9;
    for (let s = Math.ceil(s0 / PANEL_STEP) * PANEL_STEP; s < s1; s += PANEL_STEP) {
      if (env.w(s) < 0.6) continue;
      const cl = findCliff(env, s, side);
      if (!cl) continue;
      const k = Math.round(s / PANEL_STEP);
      const Rk = rng(env.seed * 977 + k * 13 + (side > 0 ? 5 : 0));
      const gap = env.gap(s);
      let tag = TAGS[Math.floor(Rk() * TAGS.length)];
      if (tag === lastTag && tag !== SEL.PLAIN) tag = SEL.PLAIN;
      // the gap walls tower right beside the wingsuit line: always a hero tag there (lime crown /
      // chevron sign on the left, giant pink X / chevron sign on the right, like the key art)
      if (gap && (tag === SEL.PLAIN || tag === lastTag)) tag = side < 0 ? (lastTag === SEL.CROWN ? -1 : SEL.CROWN) : lastTag === SEL.XMARK ? -1 : SEL.XMARK;
      lastTag = tag;
      if (tag === -1) tag = side < 0 ? SEL.CHEV_L : SEL.CHEV_R;
      sideBasis(T, s, side, B);
      const yaw = (Rk() - 0.5) * 0.12;
      _q.setFromRotationMatrix(B).multiply(new THREE.Quaternion().setFromEuler(_e.set(0, yaw, 0)));
      const u = side * (LIP_U + cl.dFront - 0.3 + (Rk() - 0.5) * 0.5);
      // in the sky-chasm gaps the whole flank sits 42 m down with the track (terrain/heights.js),
      // so the plateau is below the flight line: the wall modules stand up out of it to tower over
      // the wingsuit corridor like the target's canyon walls
      const top = gap ? Math.max(cl.top, env.deck(s) + 20 + Rk() * 10) : cl.top;
      wpos(T, s, u, top - 0.6 + (Rk() - 0.5) * 1.2, _p);
      _s.set(0.95 + Rk() * 0.15, 1, 1);
      _m.compose(_p, _q, _s);
      push(out, 'panel', s, _m, tag, 1, 0);
      if (gap) push(out, 'shade', s, _m);
      // stepped upper ledge: a second module set back and higher, so the walls tower over the
      // flight line in the gaps (and break the skyline into ledges elsewhere)
      if (gap || Rk() < 0.35) {
        const raise = gap ? 6 + Rk() * 8 : 5 + Rk() * 7;
        const uu = side * (LIP_U + cl.dFront + 3.5 + Rk() * 2.5);
        wpos(T, s + PANEL_STEP * 0.5, uu, top + raise, _p);
        _q.setFromRotationMatrix(B).multiply(new THREE.Quaternion().setFromEuler(_e.set(0, (Rk() - 0.5) * 0.16, 0)));
        _s.set(0.9 + Rk() * 0.2, 1, 1);
        _m.compose(_p, _q, _s);
        push(out, 'panel', s + PANEL_STEP * 0.5, _m, raise > 13 && Rk() < 0.5 ? SEL.CROWN : SEL.PLAIN, 1, 0);
        if (gap) push(out, 'shade', s + PANEL_STEP * 0.5, _m);
        // r4: a crystal cluster crowning the upper ledge, set just behind its snow cornice, so the
        // wall tops break the skyline into cyan crystals like the key art (not flat snow tops)
        if (R() < (gap ? 0.85 : 0.5)) skyline(out, env, s + PANEL_STEP * 0.5 + (R() - 0.5) * 6, side, Math.abs(uu), top + raise, R, gap);
      } else if (gap || R() < 0.4) {
        skyline(out, env, s + (R() - 0.5) * 6, side, Math.abs(u), top, R, gap);
      }

      // ---- ice arch over each sky-chasm gap, 30-45 m before its far end, high (deck + 46) so it frames the far end through the ring (left side places it,
      // once): the gateway the wingsuit line aims through, framed by the first ring
      if (!env.riftAt && side < 0 && gap && !env.gap(s + 3 * PANEL_STEP) && env.gap(s + 2 * PANEL_STEP) && env.gap(s - PANEL_STEP)) {
        const cr = findCliff(env, s, 1);
        const uL = LIP_U + cl.dFront + 4;
        const uR = LIP_U + (cr ? cr.dFront : cl.dFront) + 4;
        const sc = (uL + uR) / (2 * ARCH.HALF);
        const a = T.centerXSlope(s);
        const n = Math.hypot(1, a);
        _X.set(1 / n, 0, a / n);
        _Z.set(-a / n, 0, 1 / n);
        B.makeBasis(_X, _Y, _Z);
        _q.setFromRotationMatrix(B);
        wpos(T, s, (uR - uL) / 2, env.deck(s) + 46, _p);
        _s.set(sc, 1, 1);
        push(out, 'arch', s, _m.compose(_p, _q, _s));
      }
      // ---- cliff-top dressing behind this panel
      // a cluster right on the edge (breaks the skyline over the wall)
      if (Rk() < 0.55) {
        const d = cl.dFront + 3 + Rk() * 3;
        const sc = 1.1 + Rk() * 0.9;
        const ss = s + (Rk() - 0.5) * 10;
        wpos(T, ss, side * (LIP_U + d), Math.max(env.h(ss, side * (LIP_U + d)) - 0.4, top + 0.6), _p);
        _q.setFromEuler(_e.set((Rk() - 0.5) * 0.2, Rk() * 6.28, -side * (0.1 + Rk() * 0.2)));
        _s.set(sc * (0.85 + Rk() * 0.3), sc, sc * (0.85 + Rk() * 0.3));
        push(out, 'cluster', ss, _m.compose(_p, _q, _s));
      }
      // big clusters further back on the plateau
      if (Rk() < 0.6) {
        const d = cl.dFront + 9 + Rk() * 22;
        const sc = 1.4 + Rk() * 1.5;
        const ss = s + (Rk() - 0.5) * 12;
        wpos(T, ss, side * (LIP_U + d), env.h(ss, side * (LIP_U + d)) - 0.5, _p);
        _q.setFromEuler(_e.set((Rk() - 0.5) * 0.25, Rk() * 6.28, (Rk() - 0.5) * 0.25));
        _s.set(sc, sc * (0.9 + Rk() * 0.3), sc);
        push(out, 'cluster', ss, _m.compose(_p, _q, _s));
      }
      // ---- leaning hero shards on the edge, leaning over the corridor (every ~60-75 m per side)
      if (k % 5 === (side < 0 ? 1 : 3) && Rk() < 0.85) {
        const d = cl.dFront + 5 + Rk() * 5;
        const sc = 2.2 + Rk() * 1.2; // blade height ~18 m x sc
        const baseU = LIP_U + d;
        const hgt = 18 * sc;
        // lean toward the centre: keep the tip outside SHARD_TIP_U
        const maxLean = Math.asin(Math.min(0.95, Math.max(0, (baseU - SHARD_TIP_U) / hgt)));
        const lean = Math.min(maxLean, 0.35 + Rk() * 0.3);
        wpos(T, s, side * baseU, Math.max(env.h(s, side * baseU) - 1, top - 3), _p);
        // blade leans toward local +x; turn +x toward the centre (-side in world x) and tilt
        _q.setFromEuler(_e.set((Rk() - 0.5) * 0.25, side < 0 ? 0 : Math.PI, 0, 'YXZ'));
        const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -lean);
        _q.multiply(tilt);
        _s.set(sc, sc, sc);
        push(out, 'shard', s, _m.compose(_p, _q, _s), 0, 1, 0);
      }
      // ---- abyss / cloud sea beyond the plateau: violet crystals and spires
      if (k % 8 === (side < 0 ? 0 : 4)) {
        const d = cl.dFront + 70 + Rk() * 90;
        const ss = s + (Rk() - 0.5) * 10;
        const sc = 4 + Rk() * 3;
        wpos(T, ss, side * (LIP_U + d), env.deck(ss) - 38 - Rk() * 10, _p);
        _q.setFromEuler(_e.set((Rk() - 0.5) * 0.3, Rk() * 6.28, (Rk() - 0.5) * 0.3));
        _s.set(sc, sc, sc);
        push(out, 'abyss', ss, _m.compose(_p, _q, _s), 0, 2.2, 1);
      } else if (k % 4 === (side < 0 ? 2 : 0) && Rk() < 0.7) {
        // tall upright ice spire out in the cloud sea
        const d = cl.dFront + 60 + Rk() * 70;
        const ss = s + (Rk() - 0.5) * 10;
        const sc = 3 + Rk() * 2.5;
        wpos(T, ss, side * (LIP_U + d), env.deck(ss) - 45, _p);
        _q.setFromEuler(_e.set((Rk() - 0.5) * 0.3, Rk() * 6.28, (Rk() - 0.5) * 0.35));
        // chunky, not a needle: wider than tall-scaled (kit sheet spires are stout)
        _s.set(sc * 1.45, sc * 0.95, sc * 1.45);
        push(out, 'shard', ss, _m.compose(_p, _q, _s));
      }
      // ---- cloud banks out in the cloud sea beyond the plateau
      if (Rk() < 0.35) {
        const d = cl.dFront + 120 + Rk() * 130;
        const ss = s + (Rk() - 0.5) * 12;
        const sc = 1.6 + Rk() * 1.2;
        wpos(T, ss, side * (LIP_U + d), env.deck(ss) - 20 - Rk() * 35, _p);
        _q.setFromEuler(_e.set(0, Rk() * 6.28, 0));
        _s.set(sc, sc * (0.8 + Rk() * 0.3), sc);
        push(out, 'cloud', ss, _m.compose(_p, _q, _s), 0, 1, 2);
        out[out.length - 1].extra = true; // far cloud sea: dropped on the low tier (triangle budget)
      }
      // ---- floating rocks high over the cloud sea
      if (Rk() < 0.14) {
        const d = cl.dFront + 35 + Rk() * 80;
        const ss = s + (Rk() - 0.5) * 12;
        const sc = 1.3 + Rk() * 1.6;
        wpos(T, ss, side * (LIP_U + d), top + 12 + Rk() * 40, _p);
        _q.setFromEuler(_e.set((Rk() - 0.5) * 0.3, Rk() * 6.28, (Rk() - 0.5) * 0.3));
        _s.set(sc, sc, sc);
        push(out, 'rock', ss, _m.compose(_p, _q, _s));
      }

      if (!gap) {
        // ---- shelf clusters between the lip and the wall (foreground crystals)
        if (Rk() < 0.5 && cl.dFront > 9) {
          const sc = 0.7 + Rk() * 0.7;
          const rad = 3.2 * sc;
          const dMin = Math.max(2, CLEAR_U - LIP_U + rad);
          const dMax = cl.dFront - 2.5;
          if (dMax > dMin) {
            const d = dMin + Rk() * (dMax - dMin);
            const ss = s + (Rk() - 0.5) * 10;
            wpos(T, ss, side * (LIP_U + d), env.h(ss, side * (LIP_U + d)) - 0.35, _p);
            _q.setFromEuler(_e.set((Rk() - 0.5) * 0.15, Rk() * 6.28, -side * Rk() * 0.12));
            _s.set(sc, sc * (0.9 + Rk() * 0.3), sc);
            push(out, 'cluster', ss, _m.compose(_p, _q, _s));
          }
        }
      } else {
        // ---- in a gap: two layers of cloud banks fill the trench under the flight line (this
        // side's half), a violet crystal far below rising through them
        const uWall = LIP_U + cl.dFront;
        const rr = env.riftAt ? env.riftAt(s) : null;
        if (rr) {
          riftTrench(out, env, s, side, k, uWall, rr, Rk);
          continue;
        }
        if (Rk() < 0.7) {
          const sc = 1.0 + Rk() * 0.5;
          const ys = 0.85 + Rk() * 0.3;
          const ss = s + (Rk() - 0.5) * 12;
          const u = side * (4 + Rk() * Math.max(4, uWall - 12));
          wpos(T, ss, u, env.deck(ss) - CLOUD_TOP_CLEAR - CLOUD_TOP * sc * ys - 0.5 - Rk() * 4, _p);
          _q.setFromEuler(_e.set(0, Rk() * 6.28, 0));
          _s.set(sc, sc * ys, sc);
          push(out, 'cloud', ss, _m.compose(_p, _q, _s), 0, 1, 2);
          if (k % 2) out[out.length - 1].extra = true; // the low tier keeps every other upper bank
        }
        if (k % 2 === (side < 0 ? 0 : 1)) {
          // the lower bank sits just above the trench floor (deck - 42) and hides it
          const sc = 1.6 + Rk() * 0.6;
          const ss = s + (Rk() - 0.5) * 12;
          const u = side * (2 + Rk() * Math.max(4, uWall - 6));
          wpos(T, ss, u, env.deck(ss) - 31 - Rk() * 4, _p);
          _q.setFromEuler(_e.set(0, Rk() * 6.28, 0));
          _s.set(sc, sc * (0.8 + Rk() * 0.3), sc);
          push(out, 'cloud', ss, _m.compose(_p, _q, _s), 0, 1, 2);
        }
        if (k % 6 === (side < 0 ? 1 : 4)) {
          const ss = s + (Rk() - 0.5) * 8;
          const u = side * (4 + Rk() * 10);
          const sc = 2.6 + Rk() * 0.8;
          wpos(T, ss, u, env.deck(ss) - 50 - Rk() * 6, _p);
          _q.setFromEuler(_e.set((Rk() - 0.5) * 0.3, Rk() * 6.28, (Rk() - 0.5) * 0.3));
          _s.set(sc, sc, sc);
          push(out, 'abyss', ss, _m.compose(_p, _q, _s), 0, 2.6, 1);
        }
      }
    }
  }
  return out;
}
