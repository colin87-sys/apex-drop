// Fixed cameras for screenshots and look checks, in park coordinates: position and target as
// [px, metres above the ground there, pz]. `fov` is the vertical field of view in landscape.
import { groundAt } from '../park/terrain.js';
import { CAMERA } from '../config.js';

// The riding chase pose from the plan: 5.2 m behind, 2.3 m above the feet, looking at 1.1 m above the feet
// 3.5 m ahead. `chase(px, pz, heading)` builds it for a rider standing at (px, pz).
export function chase(px, pz, heading = 0) {
  const s = Math.sin(heading), c = Math.cos(heading);
  const feet = groundAt(px, pz);
  const bx = px - s * CAMERA.RIDE.dist, bz = pz - c * CAMERA.RIDE.dist;
  return {
    pos: [bx, feet + CAMERA.RIDE.height, bz], absolute: true,
    look: [px + s * CAMERA.LOOK_AHEAD, feet + CAMERA.LOOK_UP, pz + c * CAMERA.LOOK_AHEAD],
    rider: { px, pz, heading },
  };
}

export const SHOT_CAMS = {
  start: () => chase(0, -8, 0),
  d1: () => chase(8.5, 29.5, -0.32),
  d1close: () => ({ pos: [4.5, 1.7, 29.5], look: [-0.5, 1.6, 35.8], rider: { px: 3.2, pz: 31.5, heading: -0.45 } }),
  r1: () => ({ pos: [-21.5, 2.0, 14.5], look: [-28, 0.6, 26] }),
  sun: () => ({ pos: [6, 2.0, 22], look: [6 - 40 * Math.sin(0.436), 15, 22 + 40 * Math.cos(0.436)] }),
  bank: () => chase(-57, 52, -0.12),
  leftLine: () => chase(-34, 4, -0.25),
  terraceB: () => chase(0, 84, 0),
  pit: () => ({ pos: [-4, 3.5, 146], look: [-18, 0, 168] }),
  overview: () => ({ pos: [70, 70, -50], look: [0, -15, 95], fov: 50 }),
  bus: () => ({ pos: [9, 3.2, 86], look: [2, 2.2, 104] }),
  hoop: () => ({ pos: [-2, 2.4, 124], look: [10, 7.5, 144] }),
  wall: () => ({ pos: [4, 4.5, 14], look: [8, 4.5, -18] }),
};

/** Resolve a named shot camera to world-space vectors { pos: [x,y,z], look: [x,y,z], fov, rider }. */
export function resolveShotCam(name) {
  const def = (SHOT_CAMS[name] || SHOT_CAMS.start)();
  const w = (p, abs) => [p[0], abs ? p[1] : groundAt(p[0], p[2]) + p[1], -p[2]];
  return { pos: w(def.pos, def.absolute), look: w(def.look, def.absolute), fov: def.fov || null, rider: def.rider || null };
}
