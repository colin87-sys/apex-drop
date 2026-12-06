// Measured poses of the video rider, retargeted onto our figure (fields: riderAnimKeys.js).
//
// The numbers come from pose tracking of the gameplay video (MediaPipe Pose, heavy model, 15 frames a second over
// 0 to 17 s, 300 to 330 s and 352 to 378 s), reduced to measures that do not depend on the camera or on our
// figure's size (tools/mocap-retarget.mjs --measures): knee bend, elbow bend, spine pitch, the shoulders' twist
// against the hips, and each wrist's height and reach from its shoulder in arm lengths. Medians per window; the
// windows and the raw tables are in /mnt/project-files/junkyard-proto/v2-rider/RETARGET.md. Hip height is not
// copied: the knee bend is, and the hips go where our shorter legs give that bend. Wrists are placed in arm
// lengths from our own shoulders, so our shorter arms reach the same way.
//
// Flips and fast spins blur in the video (the tracking loses the limbs in most frames), so those keys are set by
// hand, inside the ranges the readable frames give (knees and elbows in a spin, the arms' height at the pop).
// The split of each wrist's reach between out (along the shoulder line) and forward is read from the stills, as the
// tracking's depth is the least reliable axis: from behind, the lead arm shows out on the heel side and the back
// arm out on the toe side, so the lead wrist sits a little behind the chest's plane and the back wrist ahead of it.
const d = (deg) => (deg * Math.PI) / 180;

// riding on flat snow (305 to 307.8 s and 352 to 359 s): knees 47 to 70 deg, elbows 30, spine 15 to 25, shoulders
// 12 to 24 deg ahead of the hips, the wrists low (0.8 of an arm under the shoulder) and half an arm out
const ride = { kneeFlex: d(56), elb: d(32), yaw: 0.4, bend: d(11), lean: d(8), twist: d(18), head: [0.72, 0.14],
  aL: [0.42, -0.8, 0.04], aR: [0.4, -0.8, 0.14] };

// the air with no trick (between the pop and the landing): knees up, arms half out (reach 0.7, 0.5 under)
const air = { kneeFlex: d(62), elb: d(45), yaw: 0.4, bend: d(14), lean: d(10), twist: d(14), head: [0.72, 0.3],
  aL: [0.62, -0.5, 0.0], aR: [0.58, -0.5, 0.18] };

/** A grab key: knee bend, hips bend, spine lean, chest twist (deg), hips toward the toes, board toward the toes and the tail (m),
 * board [pitch, yaw, roll] (rad), the hand ('L', 'R', 'B') and the mount it holds. */
function grabKey(knee, bend, lean, twist, hx, bx, bz, board, gH, gM, kp) {
  const free = [0.85, 0.2, 0.1];
  return { ...air, kneeFlex: d(knee), elb: d(40), bend: d(bend), lean: d(lean), twist: d(twist), head: [0.6, 0.35], hip: [hx, 0.7, 0],
    boardP: [bx, 0.16, bz], board, gH, gM, kp, aL: gH === 'L' || gH === 'B' ? null : free, aR: gH === 'R' || gH === 'B' ? null : free };
}

// the frontside boardslide, kept apart so the slides on one end start from it (see VIDEO_MEASURED.boardslide)
const VIDEO_BOARDSLIDE = { ...ride, kneeFlex: d(76), elb: d(46), yaw: 1.4, bend: d(20), lean: d(15), twist: d(-32), head: [0.4, 0.3], knee: Math.PI / 2,
    aL: [0.72, -0.4, 0.12], aR: [0.72, -0.4, -0.05], board: [0, Math.PI / 2, 0] };

/** A slide on one end of the board: end 1 the nose, -1 the tail; pitch (deg) and the board's move (m) to the rail. */
function slide(end, pitch, dx, dy, blunt = false) {
  const b = VIDEO_BOARDSLIDE;
  return { ...b, kneeFlex: d(blunt ? 88 : 80), bend: d(blunt ? 26 : 22), lean: d(blunt ? 20 : 16), side: d(14) * end,
    hip: [0.15 * end, 0.7, 0], head: [0.4 - 0.15 * end, 0.42], board: [-end * d(pitch), Math.PI / 2, 0], boardP: [dx * end, dy, 0],
    aL: [0.78, -0.3 + 0.1 * end, 0.1], aR: [0.78, -0.3 - 0.1 * end, -0.05] };
}

export const VIDEO_MEASURED = {
  ride,
  air,
  // carves: no window of its own in the tracking (the chase camera hides the edge). FABLE-RIDE-LEAN-AND-FLOW-PLAN
  // 2.3: the board shows the edge (the view's roll), the legs carry it: knees deeper, the hips over the edge. Toeside
  // the chest stays up and the knees drive forward (was a 22 deg fold at the waist over the toes); heelside the
  // rider sits back with the chest over the knees. The hands: toeside the front hand forward and level, the back
  // hand out over the heel edge; heelside both forward of the chest
  carveToe: { ...ride, hip: [0.10, 0.7, 0], kneeFlex: d(78), bend: d(6), lean: d(6), yaw: 0.40, twist: d(20), head: [0.72, 0.20],
    aL: [0.50, -0.55, 0.30], aR: [0.55, -0.45, -0.10] },
  carveHeel: { ...ride, hip: [-0.10, 0.7, 0], kneeFlex: d(82), bend: d(16), lean: d(12), yaw: 0.5, twist: d(20), head: [0.72, 0.10],
    aL: [0.50, -0.50, 0.45], aR: [0.45, -0.55, 0.30] },
  // tuck and the gold-zone preload: the compression before a pop on the pipe's walls (309.1 to 311.2 s): knees
  // 75 to 90 deg, spine 40 to 50, arms back and low
  tuck: { ...ride, kneeFlex: d(92), bend: d(26), lean: d(16), yaw: 0.55, twist: d(24), head: [0.6, -0.15],
    aL: [0.2, -0.75, 0.45], aR: [0.25, -0.75, 0.35] },
  preload: { ...ride, kneeFlex: d(84), bend: d(26), lean: d(18), twist: d(5), head: [0.8, 0.18],
    aL: [0.3, -0.82, -0.3], aR: [0.35, -0.72, -0.45] },
  spot: { ...air, kneeFlex: d(32), bend: d(10), lean: d(10), head: [0.72, 0.5], aL: [0.5, -0.45, 0.45], aR: [0.55, -0.45, 0.0] },
  // the pop (311.1 to 311.4 s, 315.0 to 315.5 s): load 0.07 s (the takeoff event comes as the board leaves, so
  // most of the video's 0.1 s load is already spent), then the legs snap straight (knees 25 to 40 deg) as
  // the arms swing up to the shoulders' height (wrists level, reach 0.9), then the knees come up
  pop: [
    [0, ride],
    [0.07, { ...ride, kneeFlex: d(84), bend: d(26), lean: d(18), twist: d(5), head: [0.8, 0.2], aL: [0.3, -0.82, -0.3], aR: [0.35, -0.72, -0.45], board: [0, 0, 0] }],
    [0.2, { ...ride, kneeFlex: d(28), elb: d(25), bend: d(6), lean: d(4), twist: d(20), head: [0.72, 0.05], aL: [0.55, -0.05, 0.65], aR: [0.8, -0.05, -0.2], board: [0.2, 0, 0] }],
    [0.34, { ...air, board: [0.04, 0, 0] }],
    [0.5, { ...air, board: [0, 0, 0] }],
  ],
  // spins: reach 0.7 to 0.8 and wrists 0.6 under the shoulders in the readable frames (311.6 to 312.1 s), but
  // those are grabbed spins; the ungrabbed spins in the stills hold the arms wider and higher, so by hand: elbows
  // 36 deg, wrists 0.2 under; the shoulders wound 0.55 rad into the turn and the head ahead of them
  spin: (dir, amp = 0) => ({ ...air, kneeFlex: d(66) - amp, elb: d(36), bend: d(16), twist: dir * 0.55, head: [0.72 + dir * 0.4, 0.3],
    aL: [0.85, -0.22 + amp, 0.15 * dir], aR: [0.88, -0.22 - amp, -0.15 * dir] }),
  // flips (by hand): knees pulled to the chest, hands forward to the shins
  flip: { ...air, kneeFlex: d(112), elb: d(70), bend: d(34), lean: d(26), twist: 0, head: [0.5, 0.45], aL: [0.15, -0.72, 0.6], aR: [0.2, -0.72, 0.55] },
  // landings (362.0 to 362.6 s, 373.7 to 374.3 s, 313.6 to 314.6 s): the first half second has knees 71 to 76 deg,
  // spine 41 to 47 deg, elbows 20 to 44, the arms out wide (reach 0.9, 0.2 to 0.55 under the shoulders). depth
  // scales the fold (1 clean, 1.6 a big drop); sketchy throws the arms up and the hips back
  // (stage 3: the first key is the spot pose the air ends in, and the rise overshoots the riding knees by 6%)
  land: (depth, sketchy = false) => [
    [0, { ...air, kneeFlex: d(32), bend: d(10), lean: d(10), head: [0.72, 0.5], aL: [0.5, -0.45, 0.45], aR: [0.55, -0.45, 0.0] }],
    [0.07 + 0.04 * depth, { ...ride, elb: d(30), hip: [sketchy ? -0.06 : 0.02, 0.7, 0], kneeFlex: d(Math.min(110, 50 + 24 * depth)), bend: d(16 + 10 * depth), lean: d(10 + 8 * depth), twist: d(26), head: [0.72, 0.32],
      aL: sketchy ? [0.7, 0.15, 0.0] : [0.8, -0.35, 0.05], aR: sketchy ? [0.75, 0.2, 0.1] : [0.78, -0.35, 0.2] }],
    [0.22 * depth, { ...ride, elb: d(40), kneeFlex: d(60 + 8 * depth), bend: d(18), lean: d(12), twist: d(24), head: [0.72, 0.2], aL: [0.65, -0.55, 0.05], aR: [0.62, -0.55, 0.18] }],
    [0.45 * Math.min(1.4, depth), { ...ride, kneeFlex: ride.kneeFlex * 0.94 }],
    [0.6 * Math.min(1.4, depth), ride],
  ],
  // rails (359.9 to 360.9 s, 365.45 to 366.8 s, 372.4 to 373.3 s): knees 40 to 76 deg, elbows 47, spine 10 to 22,
  // shoulders 20 to 30 deg ahead of the hips, wrists half an arm under the shoulders and 0.7 to 0.8 out
  rail: { ...ride, kneeFlex: d(58), elb: d(47), bend: d(10), lean: d(7), yaw: 0.5, twist: d(25), head: [0.62, 0.32],
    aL: [0.72, -0.5, -0.12], aR: [0.62, -0.48, 0.25] },
  // the frontside boardslide (7.8 to 11.8 s): the board turned across the rail (nose to -X, the toe edge facing
  // the travel, -Z), the chest down the rail; knees 76, elbows 46, spine 35, shoulders 32 deg off the hips,
  // wrists 0.4 under, 0.74 out, along the board
  boardslide: VIDEO_BOARDSLIDE,
  // the slides on one end (trick depth stage 1: the pad's up and down rows), by hand from the boardslide: the board
  // still across the rail (nose to -X), pitched so one end sits on the rail (the tips are 0.64 m from the centre, so
  // the board moves 0.37 m and up 0.08 m to put that end at the rail), the hips a little over it and the spine
  // bent toward it (`side`, toward the nose). A noseslide drops the tail (nose on the rail, pitch down), a tailslide
  // the nose. The blunts are the same two pressed steeper (25 deg) and higher, the hips sat back over the low end;
  // the animator plays them mirrored, as the lipslide (the pad's lipslide column)
  noseslide: slide(1, 12, 0.37, 0.08),
  tailslide: slide(-1, 12, 0.37, 0.08),
  noseblunt: slide(1, 25, 0.34, 0.16, true),
  bluntslide: slide(-1, 25, 0.34, 0.16, true),
  // wall rides: not in the tracked windows; the rail's numbers, lower, leaning back off the wall
  wall: { ...ride, hip: [-0.06, 0.7, 0], kneeFlex: d(68), bend: d(4), lean: d(6), yaw: 0.5, twist: d(22), head: [0.6, 0.15],
    aL: [0.68, -0.4, -0.05], aR: [0.65, -0.35, 0.2] },
  // grabs (by hand, in this family, replacing the old pack's grab clips): a deep tuck that brings the board to the
  // hand. Our figure's arms (0.435 m) are short for its legs (0.65 m) and the legs stay unfolded past 0.34 m hip
  // to ankle (the old pack folded them to 0.15), so the hand gets there by the spine curling forward (lean 90 deg
  // split over torso and chest), the hips bending up to 30 deg, the board coming forward under the chest (the
  // hips toward the heel side, the board toward the toes) and turning up to 25 deg toward the hand, not by lifting
  // it into the chest (lifted 0.16 m). Hip flexion stays under 130 deg and the thighs' twist under 50, with the
  // knees' pole set (kp) so a folded knee goes over the toes. The chest turns toward the grabbing hand; the free arm
  // goes out and up. The tail grab holds the toe edge behind the back foot (toeBack) and the rocket the toe edge in
  // front (toeFront, both hands): the tips are out of these arms' reach. Found by a grid search for a
  // shoulder-to-grip distance under 0.40 to 0.46 m (the arm reaches 0.435 m; the IK leaves mute, nose and method
  // up to 6 cm short).
  grab: {
    indy: grabKey(112, 30, 90, 30, -0.15, 0.15, 0, [0, d(25), 0], 'R', 'toeMid', [1, 0, 0]),
    method: grabKey(96, 30, 90, -30, -0.15, 0.15, 0, [0, 0, d(-25)], 'L', 'heelMid', [1, 0.6, 0]),
    tail: grabKey(104, 30, 90, 0, -0.15, 0.15, 0.2, [d(12), d(25), 0], 'R', 'toeBack', [1, 0, 0]),
    mute: grabKey(112, 30, 90, -30, -0.15, 0.15, 0, [0, d(25), 0], 'L', 'toeMid', [1, 1.5, 0]),
    stalefish: grabKey(104, 15, 90, 30, -0.15, 0.15, 0, [0, 0, d(-25)], 'R', 'heelBack', [1, 1.5, 0]),
    japan: grabKey(112, 30, 90, -30, -0.15, 0.15, 0, [0, d(25), 0], 'L', 'toeFront', [1, 0, 0]),
    melon: grabKey(96, 30, 90, -30, -0.15, 0.15, 0, [0, 0, d(-25)], 'L', 'heelMid', [1, 0.6, 0]),
    nose: grabKey(96, 30, 90, -30, -0.15, 0.15, 0.2, [d(-12), 0, d(-25)], 'L', 'noseTip', [1, 0, 0]),
    rocket: grabKey(112, 15, 90, -30, 0, 0, -0.2, [d(-45), 0, 0], 'B', 'toeFront', [1, 0.6, 0]),
  },
  idle: { ...ride, kneeFlex: d(18), elb: d(15), bend: d(3), lean: d(3), twist: d(8), head: [0.9, 0.05], aL: [0.12, -0.95, 0.1], aR: [0.12, -0.95, 0.05] },
};
