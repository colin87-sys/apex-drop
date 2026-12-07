// The diamond run: a short tunnel of diamond-shaped frames standing on a kicker's lip, flown through at take-off.
// Pure data and geometry: no three.js, no sim.
//
// The runs are data of the chosen map (src/park/targets/: the Yard's DR-LU1 is in targets/junkyard.js); a map with
// none has an empty list, so no other map draws or senses the Yard's frames.
//
// How it scores follows Shredders' line gates (cpp2il: Lirp.LineGateResponse has gate types Start, Checkpoint, End
// and an index; Lirp.Gate.CheckGate(nextPosition, lastPosition) tests the step's segment against the gate's plane):
// frame 0 is the start, the middle ones checkpoints, the last the end; each frame is checked by the rider's step
// crossing its plane, in order, and the run pays its bonus only when every frame was threaded in that one air.
//
// px across (+ right), pz down the hill. Each frame is [pz, px, y]: its centre, `y` in the park's own y (not over the
// snow). `yaw` turns the frames to face the flight (radians, + toward +px). A run with `via: null` and an `arm`
// ({ at: [px, pz], r }) is armed by a take-off within r m of `at` (plan 2.6: a take-off off natural snow).
import { DIAMOND_RUNS } from './targets/index.js';

export { DIAMOND_RUNS };

/** The rider's centre is feet + this (as a ring's, src/park/objects.js OBJ.CENTRE). */
export const DIAMOND_CENTRE = 0.8;

/**
 * How far the point (u across the frame, y) is outside the frame's opening, in metres along the diagonal measure:
 * 0 or less is inside. The opening is a square turned 45 degrees: |u| + |dy| <= R.
 */
export const diamondMiss = (run, fy, u, y) => Math.abs(u) + Math.abs(y - fy) - run.R;

/** Signed distance of (x, z) along the run's facing from frame f's plane, and its offset across the frame. */
export function framePlane(run, f, x, z, out = { s: 0, u: 0 }) {
  const sn = Math.sin(run.yaw || 0), cs = Math.cos(run.yaw || 0), dx = x - f[1], dz = z - f[0];
  out.s = dx * sn + dz * cs;
  out.u = dx * cs - dz * sn;
  return out;
}

/** The run whose kicker is `via`, or null. */
export const diamondRunFrom = (via) => DIAMOND_RUNS.find((d) => d.via === via) || null;
