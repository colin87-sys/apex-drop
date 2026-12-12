// The pose fields the ?air=shred engine keeps from each of Shredders' poses (RTPose), in a flat Float32 layout.
// 'ang' fields blend on the short path per axis (mathfx.LerpAngles), 'lin' ones linearly (RTPose.Lerp, W3 section 1.3).
// Render: the board, hips and spine Euler angles, the hips and board positions and the two hand targets (what our pose
// channels are made from, tools/shredders/gen_shredGrabsTwo.mjs). Physics: CustomMOI and the strengths the air step
// reads (W4 section 3). Times: the per-pose time adds and syncs TimeToPoseJob reads (W3 section 2).
export const POSE_FIELDS = [
  ['BoardEulerAngles', 3, 'ang'], ['BoardPosition', 3, 'lin'], ['BipEulerAngles', 3, 'ang'], ['pBip', 3, 'lin'],
  ['SpineAngles0', 3, 'ang'], ['SpineAngles1', 3, 'ang'], ['SpineAngles2', 3, 'ang'],
  ['LArmTarget', 3, 'lin'], ['RArmTarget', 3, 'lin'],
  ['LArmAngles1', 3, 'ang'], ['LArmAngles2', 3, 'ang'], ['RArmAngles1', 3, 'ang'], ['RArmAngles2', 3, 'ang'],
  ['CustomMOI', 3, 'lin'], ['CustomMOIStrength', 1, 'lin'], ['BrakeStrength', 1, 'lin'], ['RestoreStrength', 1, 'lin'],
  ['IntentionStrength', 1, 'lin'], ['AngularAccelerationMask', 3, 'lin'],
  ['ArmTimeAdd', 1, 'lin'], ['BoardRotExtraTime', 1, 'lin'], ['BoardPosExtraTime', 1, 'lin'], ['BipRotTimeAdd', 1, 'lin'],
  ['SyncAll', 1, 'lin'], ['SyncPose', 1, 'lin'], ['SyncArms', 1, 'lin'], ['SyncBoard', 1, 'lin'],
  ['AnimationRelax', 1, 'lin'], ['ArmRelax', 1, 'lin'], ['LockBoardRotStrength', 1, 'lin'],
  // the hand layer (LerpHand, blend mode 4): where each hand locks onto the board (board frame, their nose +Z) and how hard
  ['LeftHandLockPosition', 3, 'lin'], ['RightHandLockPosition', 3, 'lin'], ['LeftHandLockStrength', 1, 'lin'], ['RightHandLockStrength', 1, 'lin'],
];
/** name -> offset in the flat pose */
export const PO = {};
/** per slot: 1 when it blends as an angle */
export const ANG = [];
let n = 0;
for (const [name, k, kind] of POSE_FIELDS) { PO[name] = n; for (let i = 0; i < k; i++) ANG.push(kind === 'ang' ? 1 : 0); n += k; }
export const POSE_N = n;
// the arm fields (LerpArms, blend mode 5) and the hand fields (LerpHand, 4)
export const ARM_SLOTS = [...Array(18)].map((_, i) => PO.LArmTarget + i).concat([PO.ArmTimeAdd, PO.ArmRelax]);
export const HAND_SLOTS = [...Array(8)].map((_, i) => PO.LeftHandLockPosition + i);
/** One of their poses (a JSON object) as the flat layout. */
export function flatPose(p) {
  const out = new Array(POSE_N).fill(0);
  for (const [name, k] of POSE_FIELDS) {
    const m = /^(SpineAngles|LArmAngles|RArmAngles)(\d)$/.exec(name);
    const v = m ? p[m[1]][+m[2]] : p[name];
    if (v == null) continue;
    if (k === 1) out[PO[name]] = +v || 0;
    else { out[PO[name]] = +v.x || 0; out[PO[name] + 1] = +v.y || 0; out[PO[name] + 2] = +v.z || 0; }
  }
  return out;
}
