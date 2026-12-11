// Board / body penetration of the rider's pose (the animation port's clipping check, /mnt/project-files/animation-port/
// CLIPPING.md). Per frame: how deep any body part is inside the board, in metres.
// framePen's `parts` keeps each part's raw number (negative: its clearance).
//
// The board: the deck of src/render/riderBoard.js in the board bone's frame (long axis Z, toes +X, base at y = 0), as
// a slab of its real half-width hw(z), its real thickness th(z) about its centre line yc(z) (the tip kicks), |z| <= 0.78.
// Bindings and boots are not part of it (the feet stand on them).
// The body: capsules round the toy joints, about as thick as the clothes of src/render/riderModel.js (baggy pants
// 0.094 to 0.112, sleeves 0.072 to 0.092, the hoodie 0.15 to 0.165 deep, the head 0.125):
//   thighs (hip -> knee 0.10), shins (knee -> 0.10 m above the ankle 0.095: the boot and the cuff below that stand
//   in the binding), torso (hips -> chest 0.16; chest -> head 0.15), head (0.125), upper arms (0.08), forearms
//   (0.065), hands (0.045 round the palm, 6 cm down the hand). Feet: never (bound to the deck).
// The grab hand at its grip: the hand and forearm points within GRIP_FREE of the grip (one-hand grab: GRABS[g];
// two-hand: GRAB_TWO[g]'s second grip) do not count while that grab is held.
// Depth of a part = its radius less the signed distance of its axis to the slab (negative inside); a part's depth is
// the most over its axis (17 points). Board through a limb and a limb through the board are the same number here.
import { riderWorld, vehicleWorld, qrot } from '../src/vendor/apex/ik.js';
import { gripOf } from '../src/render/poseAnim/solve.js';
import { GRABS, GRAB_TWO } from '../src/render/poseAnim/poses.js';

export const BOARD_L = 0.78;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hw = (z) => { const s = Math.abs(z) / BOARD_L; return 0.126 - 0.012 * Math.cos(s * Math.PI * 0.5) + 0.016 * smooth(0.6, 0.9, s); };
const yc = (z) => 0.011 + Math.pow(smooth(0.76, 1.0, Math.abs(z) / BOARD_L), 1.4) * 0.085;
const th = (z) => 0.02 - 0.006 * smooth(0.7, 1, Math.abs(z) / BOARD_L);

/** signed distance (m) of a board-local point to the deck slab (negative inside) */
export function deckDist(x, y, z) {
  const zc = Math.max(-BOARD_L, Math.min(BOARD_L, z));
  const dx = Math.abs(x) - hw(zc), dy = Math.abs(y - yc(zc)) - th(zc) / 2, dz = Math.abs(z) - BOARD_L;
  const ox = Math.max(dx, 0), oy = Math.max(dy, 0), oz = Math.max(dz, 0);
  return Math.hypot(ox, oy, oz) + Math.min(Math.max(dx, dy, dz), 0);
}

export const PARTS = [
  // name, from bone, to bone, radius, trim (m off the `to` end); `up` / `down`: a point that far along the bone's own +Y / -Y
  { name: 'thighL', a: 'hipL', b: 'kneeL', r: 0.1 }, { name: 'thighR', a: 'hipR', b: 'kneeR', r: 0.1 },
  { name: 'shinL', a: 'kneeL', b: 'footL', r: 0.095, trim: 0.1 }, { name: 'shinR', a: 'kneeR', b: 'footR', r: 0.095, trim: 0.1 },
  { name: 'torso', a: 'hips', b: 'chest', r: 0.16 }, { name: 'chest', a: 'chest', b: 'head', r: 0.15 },
  { name: 'head', a: 'head', b: 'head', r: 0.125, up: 0.13 },
  { name: 'upperArmL', a: 'armL', b: 'elbowL', r: 0.08 }, { name: 'upperArmR', a: 'armR', b: 'elbowR', r: 0.08 },
  { name: 'forearmL', a: 'elbowL', b: 'handL', r: 0.065, hand: 'L' }, { name: 'forearmR', a: 'elbowR', b: 'handR', r: 0.065, hand: 'R' },
  { name: 'handL', a: 'handL', b: 'handL', r: 0.045, down: 0.06, hand: 'L' }, { name: 'handR', a: 'handR', b: 'handR', r: 0.045, down: 0.06, hand: 'R' },
];
export const GRIP_FREE = 0.12;
const N = 17;

const _p = [0, 0, 0], _q = [0, 0, 0, 1], _bp = [0, 0, 0], _bq = [0, 0, 0, 1], _bi = [0, 0, 0, 1], _a = [0, 0, 0], _b = [0, 0, 0], _o = [0, 0, 0], _v = [0, 0, 0];
const _g = { L: [0, 0, 0], R: [0, 0, 0] }, _gOn = { L: false, R: false };
const W = {};
const world = (pose, bone) => { const w = W[bone] || (W[bone] = { p: [0, 0, 0], q: [0, 0, 0, 1] }); riderWorld(pose, bone, w.p, w.q); return w; };

/**
 * The deepest part this frame: { depth (m, 0 when clear), part, parts: { name: depth } }.
 * grab: the held grab (anim.info.grab) or null; two: true while its second hand is on (default: when the second
 * hand's wrist is within GRIP_FREE of its grip).
 */
export function framePen(pose, grab = null) {
  vehicleWorld(pose, 'board', _bp, _bq);
  _bi[0] = -_bq[0]; _bi[1] = -_bq[1]; _bi[2] = -_bq[2]; _bi[3] = _bq[3];
  _gOn.L = false; _gOn.R = false;
  if (grab && GRABS[grab]) { const G = GRABS[grab]; gripOf(pose, G, _g[G.hand]); _gOn[G.hand] = true; }
  if (grab && GRAB_TWO[grab]) { const T = GRAB_TWO[grab]; if (T.hand && T.grip) { gripOf(pose, { grip: T.grip }, _g[T.hand]); _gOn[T.hand] = true; } }
  const out = { depth: 0, part: null, parts: {} };
  for (const P of PARTS) {
    const A = world(pose, P.a); _a[0] = A.p[0]; _a[1] = A.p[1]; _a[2] = A.p[2];
    if (P.up || P.down) {
      qrot(A.q, [0, P.up ? P.up : -P.down, 0], _o);
      _b[0] = _a[0] + _o[0]; _b[1] = _a[1] + _o[1]; _b[2] = _a[2] + _o[2];
      if (P.up) { _a[0] = _b[0]; _a[1] = _b[1]; _a[2] = _b[2]; }
    } else {
      const B = world(pose, P.b); _b[0] = B.p[0]; _b[1] = B.p[1]; _b[2] = B.p[2];
      if (P.trim) { const dx = _b[0] - _a[0], dy = _b[1] - _a[1], dz = _b[2] - _a[2], l = Math.hypot(dx, dy, dz) || 1, k = Math.max(0, l - P.trim) / l; _b[0] = _a[0] + dx * k; _b[1] = _a[1] + dy * k; _b[2] = _a[2] + dz * k; }
    }
    let d = -1;
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      _v[0] = _a[0] + (_b[0] - _a[0]) * t; _v[1] = _a[1] + (_b[1] - _a[1]) * t; _v[2] = _a[2] + (_b[2] - _a[2]) * t;
      if (P.hand && _gOn[P.hand]) { const g = _g[P.hand]; if (Math.hypot(_v[0] - g[0], _v[1] - g[1], _v[2] - g[2]) < GRIP_FREE) continue; }
      _o[0] = _v[0] - _bp[0]; _o[1] = _v[1] - _bp[1]; _o[2] = _v[2] - _bp[2];
      qrot(_bi, _o, _p);
      const x = P.r - deckDist(_p[0], _p[1], _p[2]);
      if (x > d) d = x;
    }
    out.parts[P.name] = d; // (negative: clear of the deck by that much)
    if (d > out.depth) { out.depth = d; out.part = P.name; }
  }
  return out;
}

/** Over a run: an onFrame(pose, i) for runScenario plus the result { max, part, over1 (frames over 1 cm), frames, at, byPart } */
export function penMeter(anim, { id = null, minShown = 0 } = {}) {
  const m = { max: 0, part: null, over1: 0, frames: 0, at: -1, byPart: {}, shownMax: 0, shownOver1: 0, shownFrames: 0 };
  const onFrame = (pose) => {
    const f = framePen(pose, anim.info.grab || null);
    const shown = id ? ((anim.info.variants && anim.info.variants.shown && anim.info.variants.shown[id]) || 0) : 1;
    if (f.depth > m.max) { m.max = f.depth; m.part = f.part; m.at = m.frames; }
    if (f.depth > 0.01) { m.over1++; m.byPart[f.part] = (m.byPart[f.part] || 0) + 1; }
    if (shown > minShown) { m.shownFrames++; if (f.depth > m.shownMax) m.shownMax = f.depth; if (f.depth > 0.01) m.shownOver1++; }
    m.frames++;
  };
  return { m, onFrame };
}
