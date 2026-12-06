// Fixed cameras for screenshots and look checks, in park coordinates: position and target as
// [px, metres above the ground there, pz]. `fov` is the vertical field of view in landscape.
import { groundAt } from '../park/terrain.js';
import { CAMERA } from '../config.js';
import { GARDEN } from '../park/layout.js';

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

// Park v2: the shots of today's park are written in today's frame and moved to the Scrap Garden (pz + DZ).
const DZ = GARDEN.DZ;
const g = ([px, y, pz]) => [px, y, pz + DZ];
const gc = (px, pz, heading) => chase(px, pz + DZ, heading);
const fixed = (pos, look, rider, fov) => ({ pos: g(pos), look: g(look), ...(rider ? { rider: { ...rider, pz: rider.pz + DZ } } : {}), ...(fov ? { fov } : {}) });

export const SHOT_CAMS = {
  start: () => gc(0, -8, 0),
  d1: () => gc(8.5, 29.5, -0.32),
  d1close: () => fixed([4.5, 1.7, 29.5], [-0.5, 1.6, 35.8], { px: 3.2, pz: 31.5, heading: -0.45 }),
  r1: () => fixed([-21.5, 2.0, 14.5], [-28, 0.6, 26]),
  sun: () => fixed([6, 2.0, 22], [6 - 40 * Math.sin(0.436), 15, 22 + 40 * Math.cos(0.436)]),
  bank: () => gc(-57, 52, -0.12),
  leftLine: () => gc(-34, 4, -0.25),
  terraceB: () => gc(0, 84, 0),
  pit: () => fixed([-4, 3.5, 146], [-18, 0, 168]),
  overview: () => fixed([70, 70, -50], [0, -15, 95], null, 50),
  bus: () => fixed([9, 3.2, 86], [2, 2.2, 104]),
  hoop: () => fixed([-2, 2.4, 124], [10, 7.5, 144]),
  wall: () => fixed([4, 4.5, 14], [8, 4.5, -18]),
  // the mountain above the Garden
  summit: () => chase(0, -20, 0),
  summitView: () => ({ pos: [0, 6, -26], look: [0, -30, 160], fov: 55 }),
  gardenGate: () => chase(0, GARDEN.pz0 - 24, 0),
};

/** Resolve a named shot camera to world-space vectors { pos: [x,y,z], look: [x,y,z], fov, rider }. */
export function resolveShotCam(name) {
  // a free camera for checks: cam=at:px,h,pz,lookPx,lookH,lookPz (h above the snow; tools/object-shots.mjs)
  if (/^at:/.test(name || '')) {
    const v = name.slice(3).split(',').map(Number);
    const w = (px, h, pz) => [px, groundAt(px, pz) + h, -pz];
    return { pos: w(v[0], v[1], v[2]), look: w(v[3], v[4], v[5]), fov: v[6] || null, rider: null };
  }
  const def = (SHOT_CAMS[name] || SHOT_CAMS.start)();
  const w = (p, abs) => [p[0], abs ? p[1] : groundAt(p[0], p[2]) + p[1], -p[2]];
  return { pos: w(def.pos, def.absolute), look: w(def.look, def.absolute), fov: def.fov || null, rider: def.rider || null };
}
