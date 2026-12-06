// The pose animator's body channels (rider animation overhaul, v3-pose-anim/PLAN.md section 3.1). The whole rider is
// these numbers; solve.js turns them into the 22-bone pose. Each channel follows its target on its own spring, so
// the legs arrive first, then the chest, then the arms (Shredders' per-channel relax times: board 0.08 s, hips
// 0.06, spine about 0.2 to 0.4, arms 0.25), and the arms, board and figure squash overshoot and settle.
//
// Units, in the board's frame (X toward the toe edge, Y up, Z toward the tail, the nose is -Z):
//   hipY, hipX, hipZ   the hips joint (m). 0.70 is the ride, 0.84 a straight leg, under 0.40 the leg's floor
//   yaw, bend, roll    the hips: open toward the nose, pitch over the toes, roll toward the nose (rad)
//   twist, lean, side  the spine: chest against hips (rad)
//   headY, headP       the head against the chest: toward the nose, down (rad)
//   hLx/hLy/hLz, hRx/hRy/hRz   each wrist's target from the hips joint, in the board's frame (m). Board-frame targets
//                      because the chase camera looks along the board: X is across the screen, Y up it, Z its depth, so a
//                      pose's outline on the phone is read straight off these numbers (the shoulder line runs along Z and
//                      hides any 'out to the side' move). The springs run on each hand's direction from its shoulder
//                      (hLa / hLe: azimuth from the shoulder's outward side toward the toes, elevation; hLr: reach, a
//                      share of the arm), so a hand swings on an arc around the shoulder and never passes through it
//                      (the arm folded onto itself is where the elbow flips); arms.js converts
//   bPitch, bYaw, bRoll   the board against the body (rad; pitch + lifts the nose)
//   bY                 the board's lift toward the hips (m): the air's tuck
//   bX, bZ             the board's shift under the body (m): a slide on one end (P3)
//   knee               the knees' direction: 0 over the toes, + toward the nose (rad)
//   reach              a grab: 0 free hands, 1 the grab hand on the board
//   squash             whole-figure scale: + squashes (wider, lower), - stretches (taller)

/** name: [settle time T (s, ~95% there), damping (1 critical, under 1 overshoots), optional top speed (units/s)] */
export const CHANNELS = {
  hipY: [0.07, 1], hipX: [0.12, 1], hipZ: [0.12, 1],
  // (P4: Shredders' IKRigSettings and PoseWeights: key angles 0.1 s, the spine 0.1 + 0.3 s, arms 0.1 + 0.15 s)
  yaw: [0.14, 1], bend: [0.12, 1], roll: [0.14, 1],
  twist: [0.4, 0.8], lean: [0.4, 0.9], side: [0.4, 0.8],
  headY: [0.14, 1], headP: [0.14, 1],
  hLa: [0.24, 0.65, 8], hLe: [0.24, 0.65, 8], hLr: [0.2, 0.8, 3],
  hRa: [0.28, 0.65, 8], hRe: [0.28, 0.65, 8], hRr: [0.22, 0.8, 3],
  bPitch: [0.08, 0.55], bYaw: [0.1, 0.6], bRoll: [0.1, 0.6], bY: [0.1, 0.85], bX: [0.1, 0.85], bZ: [0.1, 0.85],
  knee: [0.15, 1],
  reach: [0.28, 1, 3],
  squash: [0.12, 0.5],
};
export const NAMES = Object.keys(CHANNELS);

/**
 * A second-order follower per channel: x'' = w^2 (target - x) - 2 z w x', w = 4.7 / T (critically damped it is
 * ~95% there in T). Sub-stepped at 1/240 s so any frame rate gives the same motion. `scaleT` multiplies every
 * settle time (per channel overrides in `overT`).
 */
export function createChannels(rest) {
  const x = {}, v = {}, target = {};
  for (const n of NAMES) { x[n] = rest[n] ?? 0; v[n] = 0; target[n] = x[n]; }
  return {
    x, v, target,
    reset(p) { for (const n of NAMES) { x[n] = p[n] ?? 0; v[n] = 0; target[n] = x[n]; } },
    /** realDt, realSet: channels in realSet step on realDt (the arms' balance through hang time's slow motion) */
    step(dt0, overT = null, realDt = dt0, realSet = null) {
      for (const n of NAMES) {
        const dt = realSet && realSet.has(n) ? realDt : dt0;
        if (dt <= 0) continue;
        const steps = Math.max(1, Math.ceil(dt * 240)), h = dt / steps;
        const [T0, z, vmax = Infinity] = CHANNELS[n];
        const T = (overT && overT[n]) || T0;
        const w = 4.7 / T, w2 = w * w, c = 2 * z * w, to = target[n];
        let p = x[n], u = v[n];
        for (let i = 0; i < steps; i++) { u += (w2 * (to - p) - c * u) * h; if (u > vmax) u = vmax; else if (u < -vmax) u = -vmax; p += u * h; }
        x[n] = p; v[n] = u;
      }
    },
  };
}
