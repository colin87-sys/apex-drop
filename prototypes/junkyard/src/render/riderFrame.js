// One displayed frame of the rider: the part of game.frame() that turns the simulation into what is drawn
// (interpolation between the last two fixed steps, hang time, the landing squash, the slash twist, the animator's
// pose and the whole-figure trick rotation). Pure: no three.js, no DOM, so tools/rider-jank.mjs runs exactly
// what the game runs, in Node.
//
//   const rf = createRiderFrame();
//   rf.event(e)                                   // every rider event, in order
//   const out = rf.frame({ dt, adt, alpha, prev, now, rider, zone, paused })
//   out.p        interpolated { x, y, z, yaw, lean } (park axes)
//   out.viewYaw  the holder's heading: out.p.yaw plus the slash twist
//   out.q        the pivot's quaternion [x, y, z, w] (trick rotation and switch)
//   out.squash   landing squash 0..1
//   rf.anim.pose the Pose to show
//
// The view's transform chain (riderView.js): holder (position, heading, squash scale) -> pivot (PIVOT_Y above the
// feet: out.q) -> body (back down) -> lean (roll by -lean * LEAN_ROLL) -> the skeleton.
import { FEEL } from '../config.js';
import { createRiderAnim, riderState } from './riderAnim.js';
import { qaxis, qmul } from '../vendor/apex/ik.js';

export const PIVOT_Y = 0.78; // tricks turn the figure about the hips (riding height)
export const LEAN_ROLL = 0.75; // share of the simulation's lean the whole figure rolls by (the clips lean the body too)

const lerp = (a, b, t) => a + (b - a) * t;
const lerpAngle = (a, b, t) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; };

/** Fun pass 1a: hang time. Near the top of a big air the world runs up to FEEL.HANG_SLOW slower. */
export function hangOf(r) {
  if (r.mode === 'AIR' && r.landing && r.landing.time + r.airTime >= FEEL.HANG_AIR) return 1 - FEEL.HANG_SLOW * Math.max(0, 1 - Math.abs(r.vy) / FEEL.HANG_VY);
  return 1;
}

/** The state interpolated between two fixed steps (taken before and after each step). */
export function snapRider(r) {
  return { x: r.x, y: r.y, z: r.z, yaw: r.mode === 'AIR' ? Math.atan2(r.vx, r.vz) : r.heading, lean: r.lean, mode: r.mode };
}

const _a = [0, 0, 0, 1], _b = [0, 0, 0, 1];
/** Euler 'YXZ' (x, y, z) as a quaternion: Ry(y) * Rx(x) * Rz(z). */
export function qEulerYXZ(x, y, z, out = [0, 0, 0, 1]) {
  qaxis(0, 1, 0, y, out);
  qmul(out, qaxis(1, 0, 0, x, _a), out);
  return qmul(out, qaxis(0, 0, 1, z, _b), out);
}

export function createRiderFrame({ anim = createRiderAnim() } = {}) {
  let squashT = 9, squashK = 1, twistT = 1, twistAmp = 0, twistDur = 0.3;
  const out = { p: null, q: [0, 0, 0, 1], squash: 0, trick: null };
  return {
    anim,
    event(e) {
      anim.event(e);
      if (e.type === 'land') { squashT = 0; squashK = Math.min(1, 0.35 + Math.max(0, e.drop || 0) / FEEL.SQUASH_DROP_FULL); }
      if (e.type === 'slash') { twistAmp = -0.55; twistDur = 0.38; twistT = 0; }
    },
    /**
     * dt: real frame time; adt: the animation's time (dt with hang time and the hit pause); alpha: the fixed
     * step's interpolation factor; prev, now: snapRider() before and after the last step (prev may be null).
     */
    frame({ dt, adt, alpha, prev, now, rider, zone = false, paused = false }) {
      const p = prev ? {
        x: lerp(prev.x, now.x, alpha), y: lerp(prev.y, now.y, alpha), z: lerp(prev.z, now.z, alpha),
        yaw: lerpAngle(prev.yaw, now.yaw, alpha), lean: lerp(prev.lean, now.lean, alpha),
      } : { x: now.x, y: now.y, z: now.z, yaw: now.yaw, lean: now.lean };
      twistT += dt;
      const tw = twistT < twistDur ? twistAmp * Math.sin(Math.PI * twistT / twistDur) : 0;
      anim.update(adt, riderState(rider, { zone, paused }));
      // fun pass 1g: landing squash, down fast and back over FEEL.SQUASH_TIME
      squashT += adt;
      const sqk = squashT / FEEL.SQUASH_TIME;
      out.squash = sqk < 1 ? FEEL.SQUASH * squashK * (sqk < 0.25 ? sqk / 0.25 : 1 - (sqk - 0.25) / 0.75) : 0;
      const tr = rider.tricks.view();
      qEulerYXZ(tr.pitch, -tr.yaw + (rider.switch ? Math.PI : 0), tr.tilt, out.q);
      out.trick = tr;
      out.p = p;
      out.viewYaw = p.yaw + tw;
      return out;
    },
  };
}
