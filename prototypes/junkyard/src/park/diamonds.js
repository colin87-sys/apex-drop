// The diamond run: a short tunnel of diamond-shaped frames standing on a kicker's lip, flown through at take-off.
// Pure data and geometry: no three.js, no sim.
//
// Where it comes from: the owner's Shredders recording (12-06-2026 17:38, at about 0:05 to 0:08). A stack of four
// pink and blue diamond frames (squares turned 45 degrees) stands on the lip of a big park kicker; the rider flies
// through all four in the first half second of the air, at about 44 mph. Measured from the frames: the frame's outer
// width is about the kicker's width (8 m here), the opening about five times a crouched rider's height, four frames
// about 2 m apart, the bottom corner below the lip, so the rider passes through the lower middle of the opening.
// The frame mesh is not in the extracted game files, so the look is built in code (src/render/diamonds.js).
//
// Where it stands (owner feedback 2026-12-06: bigger, and in open land, not among other features): on the Luge
// kicker (LUK1), the yard line's kicker with the fewest features around it, the open run-out of the Luge.
//
// How it scores follows Shredders' line gates (cpp2il: Lirp.LineGateResponse has gate types Start, Checkpoint, End
// and an index; Lirp.Gate.CheckGate(nextPosition, lastPosition) tests the step's segment against the gate's plane):
// frame 0 is the start, the middle ones checkpoints, the last the end; each frame is checked by the rider's step
// crossing its plane, in order, and the run pays its bonus only when every frame was threaded in that one air.
//
// px across (+ right), pz down the hill. Each frame is [pz, px, y]: its centre, `y` in the park's own y (not over the
// snow). `yaw` turns the frames to face the flight (radians, + toward +px): the Luge kicker throws the rider about
// 18 degrees right. Fitted to the yard line's three flights off the kicker: no pop, a plain pop and a PERFECT POP;
// all three thread every frame (tests/diamonds.test.mjs keeps that true).

import { MAP_ID } from './map.js';

// Map 1 (the Yard) only: its frames are in the Yard's coordinates. On another map the posts would run from these heights to that map's
// snow, hundreds of metres away (the two tall lines the owner saw on the Glacier).
const YARD_RUNS = [
  {
    id: 'DR-LU1', name: 'Luge diamonds', via: 'LUK1', label: 'DIAMOND RUN',
    yaw: 0.31,
    frames: [[1471, -80.84, -386.6], [1473, -80.21, -386.1], [1475, -79.57, -385.8], [1477, -78.91, -385.7]],
    R: 3.5, // m: the opening's half-diagonal (centre to an inside corner); the sensor's diamond
    tube: 0.7, // m: the frame's band (a pink stripe outside a blue one), drawn outside R
  },
];
export const DIAMOND_RUNS = MAP_ID === 'junkyard' ? YARD_RUNS : [];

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
