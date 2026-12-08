// The passive motion layer (FABLE-FEEL-AND-CAMERA-PLAN.md 3.3, stage F3): with no finger on the snow the drawn
// rider makes gentle S arcs, as the video's rider does between features. Drawn only: the simulation's position,
// heading and speed never change, so the speed table and every simulation test stay as they are. Pure: no three.js,
// no DOM.
//
//   const fm = createFlowMotion();
//   fm.update(dt, rider, { portrait })   // each displayed frame (dt: the animation's time)
//   -> { e, offset, yaw, lean, crouch, dx, dz }
//      offset  m across the heading, toward the side a positive steer turns to (heading + PI/2 in park axes)
//      yaw     rad added to the drawn heading (the arc's tangent)
//      lean    rad added to the drawn lean (the rider's lean convention: + when the heading is turning up)
//      crouch  m (<= 0): the unweight at each edge change
//      dx, dz  the offset in park axes
//
// The envelope e (0..1) goes to 1 only on open snow: riding, over FLOW_MOTION.SPEED_MIN, not on a feature's run
// (kicker run, set zone, pop zone, rail or wall zone, any shape under the board), the finger's steer under STEER_MAX
// for STILL_FOR, at least AFTER_LAND after a landing, and the next feature more than CLEAR ahead. The next feature
// is found by one probe PROBE seconds ahead along the heading each frame; the time since it last hit gives how far
// the feature is (exact for straight travel, the only time the arcs run). The amplitude also shrinks with the free
// width beside the rider (colliders within FREE_W), so the drawing never swings into a wall it is riding along.
import { shapeInfo } from '../park/terrain.js';
import { collidersNear } from '../park/colliders.js';
import { FOOTPRINTS, distanceTo, footprintBounds } from '../park/footprints.js';
import { popZoneAt, kickerAt } from '../sim/rider.js';

export const FLOW_MOTION = {
  ON: true,
  WAVELEN: 55, P_MIN: 2.4, P_MAX: 3.8, // m, and s: the period of one S is WAVELEN / speed, kept in this range
  AMP_K: 0.045, AMP_MIN: 0.35, AMP_MAX: 0.9, AMP_MAX_PORTRAIT: 0.7, // m of sway per m/s, and its range
  CROUCH: 0.04, // m, the unweight at each edge change
  LEAN_MAX: 17 * Math.PI / 180, // the drawn roll is about 1.2 x the lean, so about 20 deg at most
  SPEED_MIN: 6, // m/s
  STEER_MAX: 0.06, STILL_FOR: 0.35, AFTER_LAND: 0.5, // the finger still for this long, this long after a landing
  CLEAR: 0.6, CLEAR_RAMP: 1.2, // s: no arcs this close to the next feature, full arcs CLEAR + CLEAR_RAMP away
  PROBE: 1.8, // s ahead of the rider the feature probe looks
  IN_HALF: 0.35, OUT_HALF: 0.2, // s, the envelope's half-lives in and out
  FREE_W: 3, // m beside the rider checked for colliders
  SHAPE_H: 0.05, // m: a shape this high under the board or the probe is a feature
};

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// features with a footprint (rails, boxes, bonks), by 8 m bins of pz, for the probe
const BIN = 8;
const bins = new Map();
for (const f of FOOTPRINTS) {
  if (f.kind === 'pad') continue; // the groomed pads are open snow
  const [, , z0, z1] = footprintBounds(f, 2);
  for (let i = Math.floor(z0 / BIN); i <= Math.floor(z1 / BIN); i++) { if (!bins.has(i)) bins.set(i, []); bins.get(i).push(f); }
}

/** True if a feature is at (x, z): a shape, a kicker, a pop zone, or a footprint within 2 m. */
export function featureAt(x, z, C = FLOW_MOTION) {
  if (shapeInfo(x, z).h > C.SHAPE_H || kickerAt(x, z) || popZoneAt(x, z)) return true;
  const list = bins.get(Math.floor(z / BIN));
  if (list) for (const f of list) if (distanceTo(f, x, z) < 2) return true;
  return false;
}
/** The free width beside (x, z) across heading h: the nearest collider within FREE_W either side (m). */
function freeWidth(x, z, h, C) {
  let best = C.FREE_W;
  const rx = Math.cos(h), rz = -Math.sin(h); // across the heading
  for (const c of collidersNear(x, z)) {
    const a = c.aabb;
    const cx = clamp(x, a.x0, a.x1), cz = clamp(z, a.z0, a.z1);
    const dx = cx - x, dz = cz - z;
    if (Math.abs(dx * Math.sin(h) + dz * Math.cos(h)) > 4) continue; // not beside the rider
    const side = Math.abs(dx * rx + dz * rz);
    if (side < best) best = side;
  }
  return best;
}

export function createFlowMotion(C = FLOW_MOTION) {
  let phase = 0, e = 0, still = 0, sinceLand = 9, sinceHit = 9, wasAir = false;
  const out = { e: 0, offset: 0, yaw: 0, lean: 0, crouch: 0, dx: 0, dz: 0 };
  return {
    out,
    reset() { phase = 0; e = 0; still = 0; sinceLand = 9; sinceHit = 9; Object.assign(out, { e: 0, offset: 0, yaw: 0, lean: 0, crouch: 0, dx: 0, dz: 0 }); },
    update(dt, r, { portrait = false } = {}) {
      if (dt <= 0) return out;
      const speed = r.speedNow ?? r.speed ?? 0;
      const ride = r.mode === 'RIDE';
      if (ride && wasAir) sinceLand = 0;
      wasAir = r.mode !== 'RIDE';
      sinceLand += dt;
      still = Math.abs(r.steer || 0) < C.STEER_MAX ? still + dt : 0;
      // the probe: a feature PROBE s ahead along the heading
      const h = r.heading ?? 0, ahead = speed * C.PROBE;
      const px = r.x + Math.sin(h) * ahead, pz = r.z + Math.cos(h) * ahead;
      if (featureAt(px, pz, C)) sinceHit = 0; else sinceHit += dt;
      const toNext = Math.max(0, C.PROBE - sinceHit); // s to the feature the probe last met (or PROBE+ when none)
      const clear = sinceHit > C.PROBE ? 1 : clamp((toNext - C.CLEAR) / C.CLEAR_RAMP, 0, 1);
      const open = C.ON && ride && speed > C.SPEED_MIN && still >= C.STILL_FOR && sinceLand >= C.AFTER_LAND &&
        !r.kickerRun && !r.setZone && !r.railZone && !r.wallZone && !(r.pressT > 0) && !popZoneAt(r.x, r.z) && shapeInfo(r.x, r.z).h <= C.SHAPE_H;
      const want = open ? clear : 0;
      const half = want > e ? C.IN_HALF : C.OUT_HALF;
      e += (want - e) * (1 - Math.pow(0.5, dt / half));
      if (e < 1e-4 && want === 0) e = 0;
      const P = clamp(C.WAVELEN / Math.max(speed, 1), C.P_MIN, C.P_MAX), w = (2 * Math.PI) / P;
      // the arcs start from the middle (no offset while the envelope is shut)
      if (e === 0) phase = 0; else phase += w * dt;
      const free = freeWidth(r.x, r.z, h, C);
      const A = clamp(C.AMP_K * speed, C.AMP_MIN, portrait ? C.AMP_MAX_PORTRAIT : C.AMP_MAX) * clamp((free - 0.6) / (C.FREE_W - 0.6), 0, 1);
      const s = Math.sin(phase), c = Math.cos(phase);
      out.e = e;
      out.offset = A * e * s;
      out.yaw = Math.atan((A * e * w * c) / Math.max(speed, 1));
      // the path's curvature toward +offset is -A w^2 sin: lean into it (the lean's sign is the steer's)
      out.lean = clamp(Math.atan((-A * e * w * w * s) / 9.81), -C.LEAN_MAX, C.LEAN_MAX);
      out.crouch = -C.CROUCH * e * Math.abs(s); // down through each arc, up at each edge change (offset crossing 0)
      out.dx = out.offset * Math.cos(h);
      out.dz = -out.offset * Math.sin(h);
      return out;
    },
  };
}
