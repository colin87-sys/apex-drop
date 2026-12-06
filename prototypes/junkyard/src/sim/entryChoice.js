// Entry choice (play assist, PARAMS.play.choose; the engine's own rules apply where it is null, as on map 1): when several rails (or a rail and a take-off) could take the rider,
// the best one wins by a score, not the nearest or the first in the list. Lower is better; every term is in metres or metres-equivalent:
//   lateral offset of the entry from the heading line (the steering input shifts the line the rider means by `steerShift` m per unit of steer, scoring only: never eligibility),
//   heading error to the entry's direction of travel, how far ahead it is (the nearer ahead wins a tie), and the climb to it above `climbFree`.
// Pure: no three.js, no DOM.

/** cand: { signed (m, + = to the right of the heading line), side (m), ang (rad, heading to the entry's direction), ahead (m), dy (m, entry height minus rider height) }. */
export function entryScore(C, cand, steer = 0) {
  const lat = Math.abs(cand.signed - C.steerShift * steer);
  return C.wSide * lat + C.wAng * cand.ang + C.wAhead * cand.ahead + C.wClimb * Math.max(0, cand.dy - C.climbFree);
}

/** The air lock's score for a rail inside the window: n = distance across to the rail (m), dy = rider height over its riding line (+ above), ang = heading to the rail's line (rad),
 *  target = the rail the rider aimed at (a hop-on, an aim). The window itself (side, above, below, angle) is untouched: this only decides among rails already inside it. */
export function lockScore(C, n, dy, ang, target) {
  return C.lockSide * n + C.lockAng * ang + C.lockDy * Math.abs(dy) - (target ? C.lockTarget : 0);
}
