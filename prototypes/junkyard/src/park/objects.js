// World objects, resolved (junkyard-proto/v2-objects/FABLE-WORLD-OBJECTS-PLAN.md 4.2 and 6.1, stage W0): world
// heights, colliders, ring zones, tap targets, sensors and a lookup by pz. Pure: no three.js, no sim.
//
// Colliders use the physics audit's format (v2-physics/tools/collide-audit.mjs buildColliders): capsules
// { shape: 'capsule', a: [x, y, z], b: [x, y, z], r } and boxes { shape: 'box', x0, x1, z0, z1, y0, y1 }, world y,
// each with the object's id (`obj`), `solid` (SMACK on contact, stage W3) or `soft` (a sensor body only), and its
// pz span (`zmin`, `zmax`). The rider's body is a vertical capsule from the feet to BODY_H, radius BODY_R.
//
// Stage W0 is dark: only tests/objects.test.mjs and tools/fit-objects.mjs import this. The sim (W1), the props (W2)
// and the collision system (W3) come later.
import { OBJECTS as MAP1_OBJECTS } from './layout/objects.js';
import { MAP_ID } from './map.js';
import { snowAt, BIN } from './terrain.js';
import { KICKERS } from './layout.js';
import { ARCS, TARGET_OBJECTS } from './targets/index.js';

// map 1's world objects are solid colliders; another map has only the target layer's token arcs (src/park/targets/,
// TARGET_LAYER_PLAN.md 2.1): the same scrap sensor, look, sound and score as the Yard's; and its own objects (Peak Park's limbo banners)
export const OBJECTS = MAP_ID === 'junkyard' ? MAP1_OBJECTS : TARGET_OBJECTS.length ? [...ARCS, ...TARGET_OBJECTS] : ARCS;

/** Sensor and body sizes (plan 3.3 and 4.1). */
export const OBJ = {
  BODY_H: 1.7, // the rider's body capsule: feet to head
  BODY_R: 0.3,
  CENTRE: 0.8, // a ring is threaded by the rider's centre: feet + 0.8 m
  GRAZE: 1.2, // CLOSE CALL: the smallest clearance to a solid ends inside (0, GRAZE] m
  GRAZE_SPEED: 8, // ... at 8 m/s or more
  BONK_RANGE: 0.9, // a tap: the body within 0.9 m of the target (today's bonk test)
  SCRAP_R: 1.5, // a token's catch radius around the rider's centre
  SCRAP_CENTRE: 0.9,
  UNDER_GAP: 2.5, // UNDER: the underside at most 2.5 m over the head
  RING_SEGMENTS: 12,
  PORTAL_POST: 0.3, // stage N2: a portal's posts stand this far outside its opening, this thick
  PORTAL_HEAD: 1.1, // its top beam this far over the opening's top (the rider's head is centre + 0.9 m)
  PORTAL_OPEN: 4, // a portal with no top: its posts stand this tall over h0 (the drawn slot is taller)
  NEAR: 12, // a sensor is looked at from 12 m before its first part to 12 m after its last
};

const g = snowAt;

/** The (px, pz) points an object stands on: its pieces, posts, tokens or centre. */
export function pointsOf(o) {
  if (o.pts) return o.pts.map((p) => [p[0], p[1]]);
  if (o.pieces) return o.pieces;
  if (o.a) return [o.a, o.b];
  return [o.at];
}

/** pz span of the object's parts. */
export function zSpan(o) {
  const zs = o.box ? [o.box[2], o.box[3]] : pointsOf(o).map((p) => p[1]);
  return [Math.min(...zs), Math.max(...zs)];
}

/** Does any part of the object stand on the snow (a post, a trunk, a piece, a ground target)? */
export const isGround = (o) => ['pass', 'gate', 'knock', 'spray'].includes(o.verb) || (o.verb === 'tap' && o.h0 === 0);

/** The colliders of one object (plan 4.2), world y. Spray and scrap have none. */
export function collidersOf(o) {
  const out = [];
  const base = { obj: o.id, verb: o.verb, kind: o.kind, solid: !!o.solid, soft: !o.solid };
  const cap = (a, b, r, extra = {}) => out.push({ ...base, shape: 'capsule', a, b, r, zmin: Math.min(a[2], b[2]) - r, zmax: Math.max(a[2], b[2]) + r, ...extra });
  const box = (x0, x1, z0, z1, y0, y1, extra = {}) => out.push({ ...base, shape: 'box', x0, x1, z0, z1, y0, y1, zmin: z0, zmax: z1, ...extra });
  const post = (x, z, H, r, extra) => cap([x, g(x, z), z], [x, g(x, z) + H, z], r, extra);
  switch (o.verb) {
    case 'ring': {
      // the rim: RING_SEGMENTS capsules round a circle of radius innerR + tube in the plane pz = at[1]
      const [x, z] = o.at, y = g(x, z) + o.h, R = o.innerR + o.tube, n = OBJ.RING_SEGMENTS;
      const p = (k) => [x + R * Math.cos((k / n) * 2 * Math.PI), y + R * Math.sin((k / n) * 2 * Math.PI), z];
      for (let k = 0; k < n; k++) cap(p(k), p(k + 1), o.tube, { solid: false, soft: true });
      break;
    }
    case 'portal': {
      // stage N2: two posts beside the opening and, with a top, a beam over it (the rider's head clears it)
      const [x, z] = o.at, half = o.w / 2 + OBJ.PORTAL_POST, top = (o.h1 ?? o.h0 + OBJ.PORTAL_OPEN) + OBJ.PORTAL_HEAD;
      for (const s of [-1, 1]) cap([x + s * half, g(x + s * half, z), z], [x + s * half, g(x, z) + top, z], OBJ.PORTAL_POST, { solid: false, soft: true });
      if (o.h1 != null) cap([x - half, g(x, z) + top, z], [x + half, g(x, z) + top, z], OBJ.PORTAL_POST, { solid: false, soft: true });
      break;
    }
    case 'tap': {
      const [x, z] = o.at, y = g(x, z);
      cap([x, y + o.h0, z], [x, y + o.h1, z], o.r, { solid: false, soft: true });
      break;
    }
    case 'pass': post(o.at[0], o.at[1], o.H, o.r); break;
    case 'gate': for (const [x, z] of [o.a, o.b]) post(x, z, o.H, o.r); break;
    case 'knock': o.pieces.forEach(([x, z], piece) => post(x, z, o.H, o.r, { piece, solid: false, soft: true })); break;
    case 'over': {
      // (a bar's or an arch's GOLD over, stage N2: the beam alone, from h0 over the snow, soft)
      const [x0, x1, z0, z1] = o.box, y0 = o.h0 != null ? g(o.at[0], o.at[1]) + o.h0 : Math.min(g(x0, z0), g(x1, z1), g(o.at[0], o.at[1]));
      box(x0, x1, z0, z1, y0, g(o.at[0], o.at[1]) + o.H, { soft: false });
      break;
    }
    case 'under': {
      // solid, but a bar (stage N2) is soft: touching it scores nothing and costs nothing
      const [x0, x1, z0, z1] = o.box, y = g(o.at[0], o.at[1]), solid = o.solid !== false;
      box(x0, x1, z0, z1, y + o.h0, y + o.h1, { solid, soft: !solid });
      break;
    }
    default: break;
  }
  return out;
}

/**
 * The sensor of one object (plan 4.2, last column): what W1's src/sim/objects.js tests, as data.
 * - plane: a disc of `innerR` at pz = z, centred on (x, y), threaded by the rider's centre
 * - rect: a portal's opening at pz = z, x0 to x1, the rider's centre h0 to h1 m over the snow
 * - bonk: today's bonk test, the body within `range` of a capsule (`ground`: on snow as well as in the air)
 * - clearance: a band of `band` m round the solid colliders, at `speed` m/s or more
 * - segment: the xz segment between two posts, crossed under 4 m above the snow
 * - column: above (over) or below (under, up to `gap` m over the head) a box
 * - overlap: the body overlaps a piece
 * - distance: within `reach` (spray, on snow) or `r` (scrap tokens, the rider's centre) of a point
 */
export function sensorOf(o) {
  const yAt = (x, z, h) => g(x, z) + h;
  switch (o.verb) {
    case 'ring': return { type: 'plane', x: o.at[0], y: yAt(o.at[0], o.at[1], o.h), z: o.at[1], r: o.innerR };
    case 'portal': return { type: 'rect', x0: o.at[0] - o.w / 2, x1: o.at[0] + o.w / 2, z: o.at[1], h0: o.h0, h1: o.h1 ?? Infinity, centre: OBJ.CENTRE };
    case 'tap': return { type: 'bonk', range: OBJ.BONK_RANGE, ground: !!o.ground };
    case 'pass': return { type: 'clearance', band: OBJ.GRAZE, speed: OBJ.GRAZE_SPEED };
    case 'gate': return { type: 'segment', a: o.a, b: o.b, below: 4 };
    case 'over': return { type: 'column', side: 'above' };
    case 'under': return { type: 'column', side: 'below', gap: OBJ.UNDER_GAP };
    case 'knock': return { type: 'overlap' };
    case 'spray': return { type: 'distance', points: [[o.at[0], yAt(o.at[0], o.at[1], 0), o.at[1]]], r: o.reach, on: 'snow' };
    case 'scrap': return { type: 'distance', points: o.pts.map(([x, z, h]) => [x, yAt(x, z, h), z]), r: OBJ.SCRAP_R, centre: OBJ.SCRAP_CENTRE };
    default: return null;
  }
}

/**
 * Clearance from the rider's body (feet at x, y, z) to a collider: the gap in metres, 0 or less on contact.
 * Box: from the body's segment to the box; capsule: from the body's axis to the capsule's segment (a vertical
 * capsule exactly; a sloped one by its nearest point to the body's axis line, which is what the physics audit does).
 */
export function clearance(c, x, y, z) {
  const { BODY_H: H, BODY_R: R } = OBJ;
  if (c.shape === 'box') {
    const dx = Math.max(c.x0 - x, 0, x - c.x1), dz = Math.max(c.z0 - z, 0, z - c.z1), dy = Math.max(c.y0 - (y + H), 0, y - c.y1);
    return Math.hypot(dx, dy, dz) - R;
  }
  const [ax, ay, az] = c.a, [bx, by, bz] = c.b;
  if (ax === bx && az === bz) { // vertical
    const dh = Math.hypot(x - ax, z - az), dy = Math.max(Math.min(ay, by) - (y + H), 0, y - Math.max(ay, by));
    return Math.hypot(dh, dy) - c.r - R;
  }
  // nearest point on the capsule's segment to the point (x, ., z), then the vertical gap to the body
  const ux = bx - ax, uy = by - ay, uz = bz - az, L2 = ux * ux + uz * uz || 1;
  let best = Infinity;
  for (let k = 0; k <= 8; k++) {
    const t = k / 8, px = ax + ux * t, py = ay + uy * t, pz = az + uz * t;
    const dh = Math.hypot(x - px, z - pz), dy = Math.max(py - (y + H), 0, y - py);
    best = Math.min(best, Math.hypot(dh, dy));
  }
  // refine along xz
  const tq = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / L2));
  { const px = ax + ux * tq, py = ay + uy * tq, pz = az + uz * tq; best = Math.min(best, Math.hypot(Math.hypot(x - px, z - pz), Math.max(py - (y + H), 0, y - py))); }
  return best - c.r - R;
}

/** Every object's colliders, flat (the list the physics thread's collision system takes in stage W3). */
export const OBJECT_COLLIDERS = OBJECTS.flatMap(collidersOf);

/** The rings, for W1's RING_ZONES (rider.js `r.hoop` is armed by a take-off from `via`). */
export const RING_ZONES = OBJECTS.filter((o) => o.verb === 'ring').map((o) => ({
  id: o.id, via: o.via, x: o.at[0], z: o.at[1], y: g(o.at[0], o.at[1]) + o.h, h: o.h, innerR: o.innerR, tube: o.tube,
  label: o.label || null, points: o.points ?? null, auto: o.auto || [], tier: o.tier || 'plain',
}));

/**
 * Stage N2: is the rider's centre (feet at x, y) inside a portal's opening? Returns the distance outside it in metres
 * (0 or less: inside).
 */
export function portalMiss(o, x, y) {
  const h = y + OBJ.CENTRE - g(o.at[0], o.at[1]), half = o.w / 2;
  return Math.max(Math.abs(x - o.at[0]) - half, o.h0 - h, h - (o.h1 ?? Infinity));
}

/** The tap targets (air and ground), for W1's bonk test. */
export const TAP_TARGETS = OBJECTS.filter((o) => o.verb === 'tap').map((o) => {
  const y = g(o.at[0], o.at[1]);
  return { id: o.id, via: o.via, kind: o.kind, x: o.at[0], z: o.at[1], y0: y + o.h0, y1: y + o.h1, r: o.r, ground: !!o.ground, existing: o.existing || null };
});

// pz bins (terrain BIN, 16 m): every object is listed in each bin its parts and sensor margin touch
const NB = Math.ceil((BIN.Z1 - BIN.Z0) / BIN.SIZE);
const binOf = (z) => Math.max(0, Math.min(NB - 1, Math.floor((z - BIN.Z0) / BIN.SIZE)));
const BINS = Array.from({ length: NB }, () => []);
for (const o of OBJECTS) {
  const [z0, z1] = zSpan(o);
  for (let b = binOf(z0 - OBJ.NEAR); b <= binOf(z1 + OBJ.NEAR); b++) BINS[b].push(o);
}

/** The objects whose parts or sensors may be met at this pz (its 16 m bin). */
export const objectsNear = (pz) => BINS[binOf(pz)];

/** Object by id. */
export const OBJECT_BY_ID = Object.fromEntries(OBJECTS.map((o) => [o.id, o]));

/** Stage N1 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN.md 3.4): six gold dots mark a GOLD arc's PERFECT POP flight. */
export const GOLD_DOTS = 6;
/**
 * The gold dots of a GOLD arc (`tier: 'gold'`, verb scrap): GOLD_DOTS points [x, y, z] (world y, park z) on its
 * PERFECT POP flight from its kicker's lip to 1.5 m before its first token. The tokens sit on that flight (the fit),
 * which is a parabola in the distance along the kicker's heading while the air lasts, so the dots are the
 * least-squares parabola y(u) and line w(u) (w: across the heading) through the five tokens, carried back to the lip.
 * Read along the kicker's own heading (TARGET_LAYER_PLAN.md 2.3), so a kicker turned near 90 degrees off the fall
 * line (Glacier's MJ19, 81 degrees) gets its dots on its flight; for a kicker pointing down the map u is pz.
 * tests/objects.test.mjs and tests/targets.test.mjs check them against the ridden flight.
 */
export function goldDots(o) {
  if (o.tier !== 'gold' || o.verb !== 'scrap') return [];
  const k = KICKERS.find((q) => q.id === o.via);
  const rot = k ? ((k.rot || 0) * Math.PI) / 180 : 0, sn = Math.sin(rot), cs = Math.cos(rot);
  const ox = k ? k.c[0] : o.pts[0][0], oz = k ? k.c[1] : o.pts[0][1] - 20;
  // (u along the heading from the lip, w across it, y world)
  const P = o.pts.map(([x, z, h]) => [(x - ox) * cs - (z - oz) * sn, (x - ox) * sn + (z - oz) * cs, snowAt(x, z) + h]);
  const u0 = P[0][1], ul = k ? 0 : u0 - 20, n = P.length;
  // least squares in t = u - u0: y = a + b t + c t2, w = d + e t
  const S = (f) => P.reduce((acc, p) => acc + f(p[1] - u0, p), 0);
  const s0 = n, s1 = S((t) => t), s2 = S((t) => t * t), s3 = S((t) => t ** 3), s4 = S((t) => t ** 4);
  const t0 = S((t, p) => p[2]), t1 = S((t, p) => t * p[2]), t2 = S((t, p) => t * t * p[2]);
  const det3 = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const M = [[s0, s1, s2], [s1, s2, s3], [s2, s3, s4]], D = det3(M), T = [t0, t1, t2];
  const col = (j) => det3(M.map((row, i) => row.map((v, c) => (c === j ? T[i] : v)))) / D;
  const a = col(0), b = col(1), c = col(2);
  const ws = S((t, p) => p[0]), wt = S((t, p) => t * p[0]), e = (n * wt - s1 * ws) / (n * s2 - s1 * s1 || 1), d = (ws - e * s1) / n;
  const out = [];
  for (let i = 0; i < GOLD_DOTS; i++) {
    const u = ul + ((u0 - 1.5 - ul) * (i + 0.5)) / GOLD_DOTS, t = u - u0, w = d + e * t;
    out.push([ox + w * cs + u * sn, a + b * t + c * t * t, oz - w * sn + u * cs]);
  }
  return out;
}
