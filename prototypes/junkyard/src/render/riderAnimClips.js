// The rider's clips, keyed from the video rider's measured poses (riderAnimVideoData.js) and baked into the board
// pack's clip format (riderAnimKeys.js). Each replaces the pack clip of the same name (the grabs and the rocket
// too, since the smooth trick animation); the pack keeps the other ubers, the butter, the hockey stop, the gate hop, the push, the celebration and the bails, which the hand
// IK and the code layers already place.
//
// Loops breathe: every held pose has a second key a little off it (knees, wrists), so nothing stands frozen.
// Times are seconds.
import { bakeClips } from './riderAnimKeys.js';
import { VIDEO_MEASURED as M } from './riderAnimVideoData.js';

const d = (deg) => (deg * Math.PI) / 180;
/** A key moved a little: knees by dk degrees, the wrists up by dl / dr arm lengths. */
const breathe = (k, dk, dl = 0, dr = dl) => ({ ...k, kneeFlex: k.kneeFlex + d(dk), aL: [k.aL[0], k.aL[1] + dl, k.aL[2]], aR: [k.aR[0], k.aR[1] + dr, k.aR[2]] });
const loop = (dur, k, dk, dl, dr) => ({ dur, loop: true, keys: [[0, k], [dur / 2, breathe(k, dk, dl, dr)]] });

const COIL = { ...M.tuck, kneeFlex: M.tuck.kneeFlex + d(10), lean: M.tuck.lean + d(18), bend: M.tuck.bend + d(4), twist: d(10),
  head: [M.tuck.head[0], M.tuck.head[1] + d(10)], aL: [0.3, -0.9, -0.3], aR: [0.35, -0.85, -0.4], elb: d(14) };
export const CLIP_DEFS = {
  // riding: a slow bob in the knees with the wrists lagging it, a little out of step between the hands
  board_ride: { dur: 2.4, loop: true, keys: [[0, M.ride], [0.6, breathe(M.ride, 5, 0.03, 0.0)], [1.2, breathe(M.ride, 1, -0.02, 0.03)], [1.8, breathe(M.ride, 6, 0.01, -0.02)]] },
  board_idle: loop(4, M.idle, 3, 0.02),
  board_carve_toe: loop(1.2, M.carveToe, 4, -0.03, 0.03),
  board_carve_heel: loop(1.2, M.carveHeel, 4, 0.03, -0.02),
  board_tuck: loop(1.0, M.tuck, 3, 0.02),
  board_preload: loop(0.8, M.preload, 4, -0.02),
  // animation plan A1: the coil, the loaded pose over the tuck the duck winds into (keyed by hand): knees 10 deg
  // deeper, the chest pitched 18 deg further forward, the head down 10 deg, both hands low and back
  board_coil: loop(0.8, COIL, 3, -0.015),
  // the pop: load, snap, knees up (riderAnim plays it on every takeoff, over the air pose)
  board_ollie: { dur: 0.5, keys: M.pop },
  board_nollie: { dur: 0.5, keys: M.pop.map(([t, k]) => [t, k.board ? { ...k, board: [-k.board[0], k.board[1], k.board[2]] } : k]) },
  board_air: { dur: 1.6, loop: true, keys: [[0, M.air], [0.8, breathe(M.air, 6, 0.05, -0.04)]] },
  // spotting the landing: legs long under the hips, arms forward, eyes down
  board_land_spot: loop(1.0, M.spot, 3, 0.02),
  // spins (the view turns the whole figure): shoulders and head wound into the turn, arms wide
  board_spin_l: { dur: 0.6, loop: true, keys: [[0, M.spin(1)], [0.3, M.spin(1, 0.06)]] },
  board_spin_r: { dur: 0.6, loop: true, keys: [[0, M.spin(-1)], [0.3, M.spin(-1, 0.06)]] },
  board_flip_tuck: loop(0.8, M.flip, -6, 0.03),
  // landings: fold, arms out wide, rise back to riding with a small overshoot in the knees
  board_land_soft: { dur: 0.6, events: { contact: 0 }, keys: M.land(1) },
  board_land_sketchy: { dur: 0.7, events: { contact: 0 }, keys: M.land(1.2, true) },
  board_land_hard: { dur: 0.85, events: { contact: 0 }, keys: M.land(1.6) },
  // rails
  board_rail_enter: { dur: 0.3, keys: [[0, breathe(M.rail, 22, -0.1)], [0.3, M.rail]] },
  board_rail_5050: { dur: 1.8, loop: true, keys: [[0, M.rail], [0.6, { ...breathe(M.rail, 6, 0.06, -0.05), roll: 0.05 }], [1.2, { ...breathe(M.rail, 2, -0.03, 0.05), roll: -0.04 }]] },
  board_rail_boardslide: { dur: 2.0, loop: true, keys: [[0, M.boardslide], [0.7, { ...breathe(M.boardslide, 5, -0.05, 0.06), roll: 0.05 }], [1.4, { ...breathe(M.boardslide, 2, 0.05, -0.03), roll: -0.04 }]] },
  ...Object.fromEntries(['noseslide', 'tailslide', 'noseblunt', 'bluntslide'].map((n) => [`board_rail_${n}`, { dur: 2.0, loop: true, keys: [[0, M[n]], [0.7, { ...breathe(M[n], 4, -0.04, 0.05), roll: 0.04 }], [1.4, { ...breathe(M[n], 2, 0.04, -0.03), roll: -0.03 }]] }])),
  board_rail_exit: { dur: 0.55, keys: [[0, M.rail], [0.16, M.pop[2][1]], [0.55, M.air]] },
  board_wall_ride: loop(1.6, M.wall, 4, 0.03, -0.03),
  // grabs (the animator samples the hold window, breathing between its two keys; the reach is its own)
  ...Object.fromEntries(['indy', 'method', 'tail', 'mute', 'stalefish', 'japan', 'melon', 'nose'].map((g) => [`board_grab_${g}`, grabClip(M.grab[g])])),
  board_uber_rocket: grabClip(M.grab.rocket),
};

function grabClip(k) {
  const b = { ...k, kneeFlex: k.kneeFlex + d(3), lean: k.lean + d(3) };
  return { dur: 0.6, hold: [0.3, 0.6], keys: [[0, k], [0.3, k], [0.6, b]] };
}

let clips = null;
/** The baked clips (Map name -> clip), in the board pack's layout. */
export function videoClips(layout) {
  if (!clips) clips = bakeClips(CLIP_DEFS, layout);
  return clips;
}
