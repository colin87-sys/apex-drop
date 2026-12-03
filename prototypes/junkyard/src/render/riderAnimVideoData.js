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

export const VIDEO_MEASURED = {
  ride,
  air,
  // carves: no window of its own in the tracking (the chase camera hides the edge); the ride's numbers, deeper
  // and leaning over the edge, the inside hand low
  carveToe: { ...ride, hip: [0.08, 0.7, 0], kneeFlex: d(70), bend: d(22), lean: d(12), yaw: 0.34, head: [0.72, 0.22],
    aL: [0.45, -0.85, 0.35], aR: [0.5, -0.6, -0.15] },
  carveHeel: { ...ride, hip: [-0.08, 0.7, 0], kneeFlex: d(72), bend: d(2), lean: d(4), yaw: 0.5, head: [0.72, 0.08],
    aL: [0.45, -0.55, 0.45], aR: [0.4, -0.7, 0.2] },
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
  land: (depth, sketchy = false) => [
    [0, { ...air, kneeFlex: d(40) }],
    [0.07, { ...ride, elb: d(30), hip: [sketchy ? -0.06 : 0.02, 0.7, 0], kneeFlex: d(Math.min(110, 50 + 24 * depth)), bend: d(16 + 10 * depth), lean: d(10 + 8 * depth), twist: d(26), head: [0.72, 0.32],
      aL: sketchy ? [0.7, 0.15, 0.0] : [0.8, -0.35, 0.05], aR: sketchy ? [0.75, 0.2, 0.1] : [0.78, -0.35, 0.2] }],
    [0.22 * depth, { ...ride, elb: d(40), kneeFlex: d(60 + 8 * depth), bend: d(18), lean: d(12), twist: d(24), head: [0.72, 0.2], aL: [0.65, -0.55, 0.05], aR: [0.62, -0.55, 0.18] }],
    [0.6 * Math.min(1.4, depth), ride],
  ],
  // rails (359.9 to 360.9 s, 365.45 to 366.8 s, 372.4 to 373.3 s): knees 40 to 76 deg, elbows 47, spine 10 to 22,
  // shoulders 20 to 30 deg ahead of the hips, wrists half an arm under the shoulders and 0.7 to 0.8 out
  rail: { ...ride, kneeFlex: d(58), elb: d(47), bend: d(10), lean: d(7), yaw: 0.5, twist: d(25), head: [0.62, 0.32],
    aL: [0.72, -0.5, -0.12], aR: [0.62, -0.48, 0.25] },
  // the frontside boardslide (7.8 to 11.8 s): the board turned across the rail (nose to -X, the toe edge facing
  // the travel, -Z), the chest down the rail; knees 76, elbows 46, spine 35, shoulders 32 deg off the hips,
  // wrists 0.4 under, 0.74 out, along the board
  boardslide: { ...ride, kneeFlex: d(76), elb: d(46), yaw: 1.4, bend: d(20), lean: d(15), twist: d(-32), head: [0.4, 0.3], knee: Math.PI / 2,
    aL: [0.72, -0.4, 0.12], aR: [0.72, -0.4, -0.05], board: [0, Math.PI / 2, 0] },
  // wall rides: not in the tracked windows; the rail's numbers, lower, leaning back off the wall
  wall: { ...ride, hip: [-0.06, 0.7, 0], kneeFlex: d(68), bend: d(4), lean: d(6), yaw: 0.5, twist: d(22), head: [0.6, 0.15],
    aL: [0.68, -0.4, -0.05], aR: [0.65, -0.35, 0.2] },
  idle: { ...ride, kneeFlex: d(18), elb: d(15), bend: d(3), lean: d(3), twist: d(8), head: [0.9, 0.05], aL: [0.12, -0.95, 0.1], aR: [0.12, -0.95, 0.05] },
};
