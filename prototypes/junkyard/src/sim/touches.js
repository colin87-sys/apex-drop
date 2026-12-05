// The small touches (junkyard-proto/v2-collide/FABLE-OBJECT-COLLISION-PLAN.md 1.2 and 3, stage C5): things a rider
// passes through by design now answer, so a pass never reads as a bug. Events only (and a 2% cost for a low rock):
//
//   flex   { id, part, x, z }          a slalom or street gate pole ridden through: it folds and springs back
//   wobble { id, x, z }                a tap target (lamp, bell, drum, stump...) ridden through on the snow: it
//                                      wobbles and tinks (a ground target's own touch is already a bonk)
//   brush  { id, canopy: true, air }   a fir's or a tree's canopy passed through, on the snow or in the air (the
//                                      trunk is the collider: its canopy is never solid, plan D9)
//   rock-bump { id, x, z }             a rock under ROCK_LOW m ridden over: a thud, 2% of the speed
//
// Each fires once on entry and again only after the rider has left it. Pure: no three.js. No allocation per step:
// the parts sit in 16 m strips of pz, and the state is one Set of ids inside now.
import { OBJECTS, collidersOf } from '../park/objects.js';
import { COLLIDERS } from '../park/colliders.js';
import { ROCKS, FEATURE_ROCKS } from '../park/layout.js';
import { groundAt } from '../park/terrain.js';
import { rockTop } from '../park/scatter.js';
import { DEFLECT } from '../config.js';

export const TOUCH = {
  RIDER_R: 0.3, // the body's radius for a touch (the drawn rider; a touch is never a contact)
  BODY_H: 1.7,
  CANOPY_K: 0.27, // a canopy's radius: this much of the tree's collider height (a 6 m fir: 1.6 m)
  CANOPY_FROM: 0.25, // ... from this much of its height up (under it the trunk alone)
  ROCK_LOW: 0.45, // m: a rock lower than this is ridden over with a bump (taller ones are hopped or met: park/colliders)
  ROCK_COST: 0.98,
};

const parts = [];
// gate poles: the posts of a gate not flagged solid (flag, stubby, scaffold, tape)
for (const o of OBJECTS) {
  if (o.verb !== 'gate' || o.solid) continue;
  collidersOf(o).forEach((c, k) => parts.push({ kind: 'flex', id: o.id, part: k, x: c.a[0], z: c.a[2], r: c.r + TOUCH.RIDER_R, y0: c.a[1], y1: c.b[1] }));
}
// tap targets standing on the snow that are not ground targets (those score their touch as a GROUND TAP)
for (const o of OBJECTS) {
  if (o.verb !== 'tap' || o.ground || o.h0 > 0.5) continue;
  const c = collidersOf(o)[0];
  parts.push({ kind: 'wobble', id: o.id, x: c.a[0], z: c.a[2], r: c.r + TOUCH.RIDER_R, y0: c.a[1], y1: c.b[1] });
}
// canopies: every tall wooden trunk (the scattered trees, the firs and the Lone Birch)
for (const c of COLLIDERS) {
  if (c.cls !== 'solid' || c.mat !== 'wood' || c.thick !== 'trunk' || c.shape !== 'capsule') continue;
  const H = Math.abs(c.b[1] - c.a[1]);
  if (H < 4) continue;
  parts.push({ kind: 'brush', id: c.group && c.group !== 'TREES' ? c.id : c.id, x: c.a[0], z: c.a[2], r: TOUCH.CANOPY_K * H + TOUCH.RIDER_R, rIn: c.r + DEFLECT.RIDER_R + 0.05, y0: Math.min(c.a[1], c.b[1]) + TOUCH.CANOPY_FROM * H, y1: Math.max(c.a[1], c.b[1]) + c.r });
}
// low rocks: those under ROCK_LOW (the colliders' rocks, a box as drawn)
for (const k of [...ROCKS, ...FEATURE_ROCKS]) {
  if (!k.solid || rockTop(k) >= TOUCH.ROCK_LOW) continue;
  const e = k.scale * 0.8, y = groundAt(k.px, k.pz);
  parts.push({ kind: 'rock-bump', id: `ROCK@${k.px.toFixed(0)},${k.pz.toFixed(0)}`, x: k.px, z: k.pz, half: e, y0: y, y1: y + rockTop(k) });
}
/** Every touchable part (tests). */
export const TOUCH_PARTS = parts;

const STRIP = 16;
const strips = new Map();
for (const p of parts) {
  const ext = p.half ?? p.r;
  for (let i = Math.floor((p.z - ext) / STRIP); i <= Math.floor((p.z + ext) / STRIP); i++) {
    if (!strips.has(i)) strips.set(i, []);
    strips.get(i).push(p);
  }
}
const NONE = [];

/** The touches' state for one rider. `step(r)` once a step after the move; `reset()` on a respawn. */
export function createTouches(emit) {
  const inside = new Set();
  function inPart(p, r) {
    const dx = r.x - p.x, dz = r.z - p.z;
    if (p.half !== undefined) {
      if (Math.abs(dx) > p.half || Math.abs(dz) > p.half) return false;
    } else {
      const d2 = dx * dx + dz * dz;
      if (d2 > p.r * p.r) return false;
      if (p.rIn !== undefined && d2 < p.rIn * p.rIn) return false; // at the trunk: the collider's, not a brush
    }
    return r.y <= p.y1 && r.y + TOUCH.BODY_H >= p.y0;
  }
  function step(r) {
    const air = r.mode === 'AIR';
    if (r.mode === 'GRIND') return;
    const list = strips.get(Math.floor(r.z / STRIP)) || NONE;
    for (let i = 0; i < list.length; i++) {
      const p = list[i], key = p.kind === 'flex' ? `${p.id}#${p.part}` : p.id;
      const on = (!air || p.kind === 'brush') && inPart(p, r);
      if (!on) { if (inside.size && inside.has(key)) inside.delete(key); continue; }
      if (inside.has(key)) continue;
      inside.add(key);
      if (p.kind === 'flex') emit({ type: 'flex', id: p.id, part: p.part, x: p.x, z: p.z });
      else if (p.kind === 'wobble') emit({ type: 'wobble', id: p.id, x: p.x, z: p.z });
      else if (p.kind === 'brush') emit({ type: 'brush', id: p.id, canopy: true, air, x: r.x, y: r.y, z: r.z });
      else { r.speed *= TOUCH.ROCK_COST; emit({ type: 'rock-bump', id: p.id, x: p.x, z: p.z }); }
    }
  }
  return { step, reset: () => inside.clear() };
}
