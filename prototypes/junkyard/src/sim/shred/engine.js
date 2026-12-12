// ?air=shred: Shredders' air movement, from take-off to touchdown, decoded from their GameAssembly.dll in Phase 0
// (project files air-feel-diagnosis/phase0: W1 scoring, W3 blend / time-to-pose / per-part follower, W4 air physics).
// Each step: their pose scoring weighs every in-air sequence against the moment (orientation, spin, stick, the jump's
// progress), the weighted poses blend in order into a target, each body part follows it on its own time, and the
// rigid body turns on angular momentum over the blended pose's moment of inertia. Nothing here is a curve of ours.
//
// Tags in the comments: [code] read from their code, [data] their data files, [inferred] reconstructed where the code
// was not decoded, [ours] no Shredders data exists (a phone flick is not a stick; the context fields W2 leaves open).
//
// Frames. "Jump space" is Unity's: x right of the travel at take-off, y up, z the travel (a left-handed triple; all
// the math here is numeric, so it is consistent). Their pose space: x toward the toes, y up, z toward the nose.
import { makeJob, makeContext, step as scoreStep, setLayoutKeys } from './score.js';
import { POSE_N, PO, ANG, ARM_SLOTS, HAND_SLOTS } from './poseLayout.js';

const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const clamp01 = (x) => clamp(x, 0, 1);
const lerp = (a, b, t) => a + (b - a) * t;
const dAng = (a, b) => { let d = (b - a) % 360; if (d > 180) d -= 360; else if (d < -180) d += 360; return d; };
const wrap180 = (a) => dAng(0, a);
const wrap360 = (a) => ((a % 360) + 360) % 360;

// ---- vectors and quaternions (numeric; q = [x, y, z, w]) ----
const V = (x = 0, y = 0, z = 0) => ({ x, y, z });
const add = (a, b) => V(a.x + b.x, a.y + b.y, a.z + b.z);
const sub = (a, b) => V(a.x - b.x, a.y - b.y, a.z - b.z);
const scl = (a, s) => V(a.x * s, a.y * s, a.z * s);
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const crs = (a, b) => V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const len = (a) => Math.sqrt(dot(a, a));
const nrm = (a) => { const l = len(a); return l > 1e-9 ? scl(a, 1 / l) : V(); };
const lerpV = (a, b, t) => V(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t));
const clampV = (a, lo, hi) => V(clamp(a.x, lo.x, hi.x), clamp(a.y, lo.y, hi.y), clamp(a.z, lo.z, hi.z));
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qrot = (q, v) => { // q v q*
  const [x, y, z, w] = q, ix = w * v.x + y * v.z - z * v.y, iy = w * v.y + z * v.x - x * v.z, iz = w * v.z + x * v.y - y * v.x, iw = -x * v.x - y * v.y - z * v.z;
  return V(ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x);
};
const qinvrot = (q, v) => qrot([-q[0], -q[1], -q[2], q[3]], v);
const qnorm = (q) => { const n = Math.hypot(q[0], q[1], q[2], q[3]); return [q[0] / n, q[1] / n, q[2] / n, q[3] / n]; };
const qaxis = (deg, ax) => { const a = nrm(ax), h = deg * D2R / 2, s = Math.sin(h); return [a.x * s, a.y * s, a.z * s, Math.cos(h)]; };
/** Unity Vector3.SignedAngle(from, to, axis), degrees */
const signedAngle = (a, b, ax) => { const d = clamp(dot(nrm(a), nrm(b)), -1, 1); const ang = Math.acos(d) * R2D; return dot(ax, crs(a, b)) < 0 ? -ang : ang; };

// ---- constants, each with its source ----
export const PHYS = { JumpGravity: -10, DefaultMOI: V(8.5, 4.5, 7.3), MoiScaler: 1 }; // PhysicsSettings ctor [code]
export const JUMP = { // 8095_JumpSettings.json [data]
  PoseMOIStrength: 0.3, MinMOILerpSpeed: 0.25, CustomPoseMOIScale: V(1, 1, 1),
  InputMOIStrength: 0.6, InputMOIDoubleStrength: 0.6, ReverseInputMOIStrength: V(0, 2, 0),
  NoAnimationInputStrength: V(0, 0.3, 0), InputFlipMOIStrength: 0.5, InputRollMOIStrength: 0.5,
  SpinInputMax: 100, InputAcceleration: 150, FlipSpaceStrength: 75, FlipSpaceStrengthAVLimit: [150, 50],
  MaxSpaceDivergence: 1200, BreakMomentumStrength: 4, MinMaxTimeToUp: [0.6, 8], MinMaxTimeToLand: [0.5, 8],
  MaxRestoreAngle: 25, AVRestoreStrength: 120, MaxRestoreAVChange: 200, MaxLandRestoreAVChange: 300,
  SpaceRestoreMomentumLeanMax: 2, UpRestoreAlign: [-0.25, 0.25], UpRestoreAlignLand: [-0.5, 0],
};
const MOI_MIN = V(0.3, 0.3, 0.3), MOI_MAX = V(25, 25, 25), MAX_WM_DIFF = 800, MIN_TTL = 0.1; // ctors [code]
// SnowboardPhysics.Awake sets the rigid body's maxAngularVelocity to 5000 rad/s [code]: in effect no cap, so a long air
// keeps turning into doubles and triples (the Unity default 7 rad/s held every flip to one turn a second)
const MAX_AV = 5000 * R2D;
// 8099_TakeoffSettings.json [data]: per flick category, the left / right stick flick tables and the nudges (x flip, y spin, z roll)
export const TAKEOFF = {
  Scale: V(1, 1.2, 1.1),
  NoFlick: { LSFS: V(0, 0, 0), RSFS: V(0, 0, 0), LN: V(800, 300, 0), RN: V(200, 500, 0) },
  RightHalfFlick: { LSFS: V(0, 0, 0), RSFS: V(300, 450, 0), LN: V(700, 250, 0), RN: V(0, 250, 0) },
  RightFullFlick: { LSFS: V(0, 0, 0), RSFS: V(250, 530, 0), LN: V(500, 350, 300), RN: V(0, 770, 0) },
  LeftFullFlick: { LSFS: V(400, 0, -600), RSFS: V(0, 0, 0), LN: V(900, 50, -1350), RN: V(0, 100, 0) },
  LeftFullRollFlick: { LSFS: V(400, 0, -500), RSFS: V(0, 0, 0), LN: V(0, 0, -1100), RN: V(0, 300, 0) },
  BothFullFlick: { LSFS: V(950, 0, -750), RSFS: V(60, 950, 0), LN: V(950, 0, -750), RN: V(275, 350, 0) },
  BothHalfFlick: { LSFS: V(750, 0, -900), RSFS: V(300, 550, 0), LN: V(200, 50, -200), RN: V(100, 50, 0) },
  LeftFullRightHalfFlick: { LSFS: V(1250, 0, -1250), RSFS: V(300, 250, 0), LN: V(275, 0, 275), RN: V(0, 150, 0) },
  LeftFullRollRightHalfFlick: { LSFS: V(400, 0, -1250), RSFS: V(150, 150, 0), LN: V(0, 0, 350), RN: V(0, 150, 0) },
  LeftHalfRightFullFlick: { LSFS: V(150, 0, -150), RSFS: V(150, 800, 0), LN: V(50, 0, -50), RN: V(59, 700, 0) },
};
/**
 * TakeoffInput.FinalizeTakeoff [code]: the flick category from the two sticks (none / half / full each; a left full
 * flick sideways is a roll), its table, and the momentum (x flip, y spin, z roll) from the sticks at the take-off.
 * l = { x, z, cat, roll } the left stick, r = { x, y, cat } the right; cat 0 none, 1 half, 2 full. lStr = rStr = 1
 * [inferred: their flick strength is 1 for a clean flick].
 */
export function finalizeTakeoff(l, r) {
  const lc = l.cat | 0, rc = r.cat | 0;
  let name;
  if (lc === 2) name = rc === 2 ? 'BothFullFlick' : rc === 1 ? (l.roll ? 'LeftFullRollRightHalfFlick' : 'LeftFullRightHalfFlick') : l.roll ? 'LeftFullRollFlick' : 'LeftFullFlick';
  else if (lc === 1) name = rc === 2 ? 'LeftHalfRightFullFlick' : rc === 1 ? 'BothHalfFlick' : 'NoFlick'; // (LeftHalfFlick is never read [code])
  else name = rc === 2 ? 'RightFullFlick' : rc === 1 ? 'RightHalfFlick' : 'NoFlick';
  const T = TAKEOFF[name], ld = lc ? l : V(), rd = rc ? r : V();
  const spin = T.RSFS.y * (rd.x || 0) + T.RN.y * (rd.x || 0);
  const flip = T.LSFS.x * (ld.z || 0) + T.RSFS.x * (rd.y || 0) + T.LN.x * (ld.z || 0) + T.RN.x * (rd.y || 0);
  const roll = T.LSFS.z * (ld.x || 0) + T.LN.z * (ld.x || 0);
  const type = name === 'NoFlick' ? TYPE.None : lc && rc ? TYPE.BothFlick : lc ? TYPE.LeftFlick : TYPE.RightFlick;
  return { name, spin: spin * TAKEOFF.Scale.y, flip: flip * TAKEOFF.Scale.x, roll: roll * TAKEOFF.Scale.z, type };
}
// 8100_PoseWeights.json and 8098_IKRigSettings.json [data] (W3 section 2.2 and 3.2)
const PW = { MinPoseTime: 0.1, MaxSyncTime: 0.5, MinBoardTime: 0.1, MinPosTime: 0.1, MinArmTime: 0.1, BipRotError: 0.3, SpineError: 0.2,
  BipError: 0.2, BipErrorScale: 1, BoardPosError: 0.3, BoardRotError: 0.3, ArmError: 0.15, ArmErrorScale: 2, MaxUpperArmAngles: 150,
  MaxLowerArmAngles: 150, MaxSpineAngles: 40, MaxBipAngles: 60, MaxBoardAngles: 60, MaxBoardPos: 0.3 };
const RIG = { SpineRelaxTimeAdd: 0.3, ArmRelaxTimeAdd: 0.15, Acc: 12, MaxAngV: 2100, MaxArmChg: 180, MaxSpineChg: 150,
  MaxBipChg: V(180, 190, 180), MaxBoardV: 700, MaxBoardChg: 300, MaxLinV: 10, MaxLinChg: 10, BoardClamp: 110 };
// ActionInAir [code] (W2 1b): the take-off pose's fade; the landing's "inverse progress" window (Interpolator(0.2, 0.5)
// of the time to land: 0 far, 1 at touchdown [inferred direction and argument])
const INAIR = { TakeoffOffset: 0.3, TakeoffFadeout: 0.5, TakeoffSpinOffset: 0.1, TakeoffSpinFadeout: 0.3, LandFar: 0.5, LandNear: 0.2 };
/** [inferred] the prepare-land action starts this many seconds before the predicted touchdown (its trigger was not decoded) */
export const PREP_TTL = 0.4;
/** [ours] how long the take-off job runs after the flick (their throw sequences are 0.15 to 0.3 s long) */
export const TAKEOFF_T = 0.3;
/** [ours] the prepare-land (legs reaching for the snow) waits until the body is near upright (up axis within 60 deg of
 * vertical) unless the touchdown is this close: their prepare-land is the player's land input, given when upright;
 * started by the clock alone it opened the legs while the body was still upside down (the "handstand"). */
export const PREP_MIN = 0.15;
/** [ours] a flick counts as a stick push this long even when the finger lifts at once (a swipe takes about this long) */
export const FLICK_STICK = 0.12;
/** [ours] a sideways swipe at least this long (px) is a full right-stick flick, a shorter one a half */
export const FULL_FLICK_PX = 70;
/**
 * [ours] the phone's swipes as their two sticks. The throw thumb: up or down is the left stick pushed forward or back
 * (stick forward is the Frontflip [code: Rewired's default sign]), sideways the right stick (the spin; half or full by
 * the swipe's length), a diagonal both sticks. The hold thumb's sideways swipe off the lip is the left stick's roll flick
 * (the somersault about the travel, toward the side swiped).
 */
export function sticksOf(dir, o = {}) {
  const h = dir.includes('left') ? -1 : dir.includes('right') ? 1 : 0;
  const v = dir.startsWith('up') ? 1 : dir.startsWith('down') ? -1 : 0;
  if (o.roll) return { l: { x: h, z: 0, cat: 2, roll: true }, r: { x: 0, y: 0, cat: 0 } };
  const rcat = h ? (o.len == null || o.len >= FULL_FLICK_PX ? 2 : 1) : 0; // (a short diagonal: their LeftFullRightHalfFlick, the cork with less spin)
  return { l: { x: 0, z: v, cat: v ? 2 : 0 }, r: { x: h, y: 0, cat: rcat } };
}
const TYPE = { None: 0, RightFlick: 2, LeftFlick: 3, BothFlick: 4, RollFlick: 7, BothFlipFlick: 9 }; // (TakeoffType [code])

// ---- the library ----
const revive = (x) => (x === 'NaN' ? NaN : x === 'Inf' ? Infinity : x === '-Inf' ? -Infinity : x);
const reviveTD = (o) => { if (o && typeof o === 'object') { for (const k in o) o[k] = o[k] === null ? NaN : typeof o[k] === 'object' ? reviveTD(o[k]) : revive(o[k]); } return o; };
/** The packed library (airLibData.js) as scoring jobs with their poses. */
export function prepareLib(raw) {
  setLayoutKeys(raw.keys);
  const jobs = {};
  for (const [name, d] of Object.entries(raw.jobs)) {
    const job = makeJob({ seqs: d.seqs.map((s) => ({ ...s, td: reviveTD({ ...s.td }), w: s.w.map(revive) })), ctrlF: d.ctrlF.map((a) => a.map(revive)), ctrlI: d.ctrlI });
    job.poses = d.poses.map((ps) => ps.map((p) => ({ phase: p[0], mode: p[1], v: Float32Array.from(p.slice(2), revive) })));
    jobs[name] = job;
  }
  return jobs;
}

// ---- RTPose blends (W3 1.3) on the flat layout ----
function lerpInto(out, a, b, t, slots = null) {
  if (slots) { for (const i of slots) out[i] = ANG[i] ? a[i] + dAng(a[i], b[i]) * t : a[i] + (b[i] - a[i]) * t; return out; }
  for (let i = 0; i < POSE_N; i++) out[i] = ANG[i] ? a[i] + dAng(a[i], b[i]) * t : a[i] + (b[i] - a[i]) * t;
  return out;
}
/** getBlendTargets [code]: the pose of sequence i at its time */
function samplePose(job, i, out) {
  const ps = job.poses[i], n = ps.length, t = job.times[i];
  if (n === 1) { out.set(ps[0].v); return out; }
  let a = n - 1;
  while (a > 0 && ps[a].phase > t) a--;
  const loop = job.seqs[i].Loop;
  let b = a + 1, span;
  if (b < n) span = ps[b].phase - ps[a].phase;
  else if (loop) { b = 0; span = 1 - ps[a].phase + ps[0].phase; } else { b = a; span = 1; }
  const u = span > 1e-6 ? clamp01((t - ps[a].phase + (t < ps[a].phase ? 1 : 0)) / span) : 0;
  return lerpInto(out, ps[a].v, ps[b].v, u);
}

// ---- the engine ----
export function createShredAir(jobs) {
  const air = jobs.air, prep = jobs.prep, takeoffJob = jobs.takeoff || null;
  // the grab jobs (ActionTrick: one pose file per grab), by our grab job name
  const grabJobs = { bloody: jobs.bloody || null };
  const resetJob = (j) => { j.weights.fill(0); j.times.fill(0); j.InitializeTime = true; j.time = 0; };
  const tmp = new Float32Array(POSE_N), cur = new Float32Array(POSE_N), layerW = new Float32Array(16);
  const target = new Float32Array(POSE_N), next = new Float32Array(POSE_N), vel = new Float32Array(POSE_N);
  let followed = false;
  const s = { on: false };

  /** PoseInterpolatorJob.Execute [code], with the game's index-for-weight slip (0x1f01a51) */
  function blend(job, out) {
    const w = job.weights, seqs = job.seqs, n = job.n;
    layerW.fill(0);
    for (let i = 0; i < n; i++) layerW[seqs[i].layer] += w[i];
    let lastBase = -1;
    for (let i = 0; i < n; i++) if (seqs[i].layer < 1) lastBase = i;
    let idx = 0, m = 0, first = true;
    for (let i = 0; i < lastBase; i++) if (w[i] > m) { m = i; idx = i; first = false; }
    samplePose(job, idx, out);
    for (let i = 0; i < n; i++) {
      if (!(w[i] > 1e-4)) continue;
      if (first) { samplePose(job, i, out); first = false; continue; }
      const L = seqs[i].layer;
      if (!(layerW[L] > 1e-4)) continue;
      let t = w[i];
      if (L >= 1 && L < 6) t = clamp01(layerW[L]) * (w[i] / layerW[L]);
      const p = samplePose(job, i, tmp), mode = job.poses[i][0].mode;
      if (mode === 0) lerpInto(out, out, p, t);
      else if (mode === 7) lerpInto(out, out, p, t); // LerpAllButPhysics: our layout's physics fields are only CustomMOI.. [inferred same]
      else if (mode === 5) lerpInto(out, out, p, t, ARM_SLOTS);
      else if (mode === 10) for (let k = 0; k < POSE_N; k++) out[k] = out[k] + p[k] * t; // AdditiveBlend float fields [code]
      else if (mode === 4) lerpInto(out, out, p, t, HAND_SLOTS); // LerpHand: the hand-lock fields
      // 11 (mask) is not decoded
    }
    return out;
  }

  /** TimeToPoseJob, the air branch [code] (W3 2.3), on our fields */
  function timeToPose(P, T) {
    const err3 = (o, mx) => Math.max(Math.abs(dAng(P[o], T[o])), Math.abs(dAng(P[o + 1], T[o + 1])), Math.abs(dAng(P[o + 2], T[o + 2]))) / mx;
    const errL3 = (o, mx) => Math.max(Math.abs(T[o] - P[o]), Math.abs(T[o + 1] - P[o + 1]), Math.abs(T[o + 2] - P[o + 2])) / mx;
    const e = (x) => clamp01(x);
    const armL = PW.ArmError * Math.min(1, 0.5 * (e(err3(PO.LArmAngles1, PW.MaxUpperArmAngles)) + e(err3(PO.LArmAngles2, PW.MaxLowerArmAngles))) * PW.ArmErrorScale) + T[PO.ArmTimeAdd];
    const armR = PW.ArmError * Math.min(1, 0.5 * (e(err3(PO.RArmAngles1, PW.MaxUpperArmAngles)) + e(err3(PO.RArmAngles2, PW.MaxLowerArmAngles))) * PW.ArmErrorScale) + T[PO.ArmTimeAdd];
    const spineT = Math.min(1, e(err3(PO.SpineAngles0, PW.MaxSpineAngles)) * PW.BipErrorScale) * PW.SpineError;
    const dp = V(T[PO.pBip] - P[PO.pBip], T[PO.pBip + 1] - P[PO.pBip + 1], T[PO.pBip + 2] - P[PO.pBip + 2]);
    const bipPosT = Math.min(1, len(dp) * PW.BipErrorScale) * PW.BipError;
    const boardPosT = e(errL3(PO.BoardPosition, PW.MaxBoardPos)) * PW.BoardPosError + T[PO.BoardPosExtraTime];
    const boardRotT = e(errL3(PO.BoardEulerAngles, PW.MaxBoardAngles)) * PW.BoardRotError + T[PO.BoardRotExtraTime]; // no wrap [code]
    const bipRotErr = e(err3(PO.BipEulerAngles, PW.MaxBipAngles)) * PW.BipRotError;
    // the bip-space term: their air poses carry no bip space (qBipSpace 0), so it adds nothing [data]
    const bipRotT = bipRotErr + T[PO.BipRotTimeAdd];
    const bipT = Math.max(bipRotT, bipPosT);
    const poseT = Math.max(PW.MinPoseTime, bipRotT, bipT, spineT);
    const posT2 = PW.MinPosTime;
    const bRotT = Math.max(PW.MinBoardTime, boardRotT), bPosT = Math.max(PW.MinBoardTime, boardPosT);
    const armT = Math.max(PW.MinArmTime, Math.max(armL, armR));
    const sync = Math.min(poseT + T[PO.SyncAll] * (Math.max(poseT, T[PO.SyncArms] * armT, T[PO.SyncBoard] * bRotT) - poseT), PW.MaxSyncTime);
    return {
      pose: poseT, sync,
      spine: lerp(poseT + T[PO.AnimationRelax] * RIG.SpineRelaxTimeAdd, sync, T[PO.SyncPose]),
      arms: lerp(armT, sync, T[PO.SyncArms]) + T[PO.ArmRelax] * RIG.ArmRelaxTimeAdd,
      boardRot: lerp(bRotT, sync, T[PO.SyncBoard]), boardPos: lerp(bPosT, sync, T[PO.SyncBoard]),
      bip: lerp(poseT, sync, T[PO.SyncPose]), pos: posT2,
    };
  }

  /** PoseUpdaterJob [code] (W3 3.3): each part chases the target at error / its time, its velocity eased at 12 / s */
  function follow(P, T, r, dt) {
    const ang = (o, Tm, maxChg) => { // UpdateAngleValue
      for (let k = 0; k < 3; k++) {
        const des = clamp(dAng(P[o + k], T[o + k]) / Tm, -RIG.MaxAngV, RIG.MaxAngV), mc = typeof maxChg === 'number' ? maxChg : [maxChg.x, maxChg.y, maxChg.z][k];
        vel[o + k] += clamp(des - vel[o + k], -mc, mc) * RIG.Acc * dt;
        next[o + k] = P[o + k] + vel[o + k] * dt;
      }
    };
    const lin = (o, Tm, cap = RIG.MaxLinV, chg = RIG.MaxLinChg) => { // UpdateValue
      for (let k = 0; k < 3; k++) {
        const des = clamp((T[o + k] - P[o + k]) / Tm, -cap, cap);
        vel[o + k] += clamp(des - vel[o + k], -chg, chg) * RIG.Acc * dt;
        next[o + k] = P[o + k] + vel[o + k] * dt;
      }
    };
    // arms: their arm bones' angles follow on TimeToArms; our rig is driven by the hand targets, so the targets follow
    // on the same time and acceleration [ours: their IK targets are copied, their arm angles followed]
    ang(PO.LArmAngles1, r.arms, RIG.MaxArmChg); ang(PO.LArmAngles2, r.arms, RIG.MaxArmChg);
    ang(PO.RArmAngles1, r.arms, RIG.MaxArmChg); ang(PO.RArmAngles2, r.arms, RIG.MaxArmChg);
    lin(PO.LArmTarget, r.arms); lin(PO.RArmTarget, r.arms);
    // the hand locks follow on the arms' time [ours: their HandLock blend time is not decoded]
    lin(PO.LeftHandLockPosition, r.arms); lin(PO.RightHandLockPosition, r.arms);
    for (const o of [PO.LeftHandLockStrength, PO.RightHandLockStrength]) next[o] = P[o] + (T[o] - P[o]) * Math.min(1, dt / Math.max(r.arms, 1e-3));
    ang(PO.SpineAngles0, r.spine, RIG.MaxSpineChg); ang(PO.SpineAngles1, r.spine, RIG.MaxSpineChg); ang(PO.SpineAngles2, r.spine, RIG.MaxSpineChg);
    // the board: no wrap, its own caps and lock [code]
    const lock = T[PO.LockBoardRotStrength];
    for (let k = 0; k < 3; k++) {
      const o = PO.BoardEulerAngles + k, bv = vel[o] * (1 - lock);
      const des = clamp((T[o] - P[o]) / r.boardRot, -RIG.MaxBoardV, RIG.MaxBoardV);
      const v1 = bv + clamp(des - bv, -RIG.MaxBoardChg, RIG.MaxBoardChg);
      let bv1 = bv + dt * RIG.Acc * (v1 - bv);
      bv1 += lock * (v1 - bv1);
      vel[o] = bv1;
      next[o] = clamp(P[o] + bv1 * dt, -RIG.BoardClamp, RIG.BoardClamp);
    }
    lin(PO.BoardPosition, r.boardPos);
    ang(PO.BipEulerAngles, r.bip, RIG.MaxBipChg);
    lin(PO.pBip, r.bip);
    // the rest of the layout (physics and times) is the target's
    for (const o of [PO.CustomMOI, PO.CustomMOI + 1, PO.CustomMOI + 2, PO.CustomMOIStrength, PO.BrakeStrength, PO.RestoreStrength, PO.IntentionStrength]) next[o] = T[o];
  }

  /**
   * [ours: Shredders has no assist; its players hold the stick themselves] The auto-tuck: aim the turn at a whole turn
   * (a flip or somersault 360, a spin 180) at the touchdown, using the stick the way a player would: held, the tuck
   * (their FlipInput poses, the lower MOI) turns fast; let go, the body opens (their IdleJump cells) and turns slower.
   * The range it can reach runs from all-open to all-held: the tuck's rate is the held rate's running mean once the tuck
   * has settled (SETTLE s after the flick, held till then), the open rate the slowest since letting go (before that
   * OPEN_K of the tuck's: about 165 against 255 deg/s in the sim); over the last LAND_T s the
   * turn slows to LAND_K of its rate on average (their FlipInput fades as the landing nears and the prepare-land pose
   * has the larger MOI; measured in the sim). The aim is kept once taken, unless the tuck can no longer get there or
   * letting go would still overshoot it by half a turn. It aims at the most turns inside that range
   * (TOL of a turn short still counts: the landing's restore takes the rest), else at the nearer end, and holds only
   * while letting go now would fall short. So the body tucks for the part of the turn that needs it, not the whole air.
   */
  const upY = () => (s.rot ? qrot(s.rot, V(0, 1, 0)).y : 1);
  const AXIS = { spin: 'y', flip: 'x', roll: 'z' };
  const LAND_T = 0.55, LAND_K = 0.72, OPEN_K = 0.65, TOL = 0.1, SETTLE = 0.4;
  function assistWants() {
    const m = s.main || 'spin', unit = m === 'spin' ? 180 : 360;
    const w = Math.abs(s.localAV[AXIS[m]] || 0), ttl = Math.max(0, s.ttl), acc = Math.abs(s.acc[m]);
    const since = s.t - s.flickT;
    if (since < SETTLE) return true; // the tuck settles (and its rate shows) first
    if (s.held) s.wHeld = s.wHeld ? s.wHeld + (w - s.wHeld) * 0.02 : w;
    else if (since > SETTLE + 0.3) s.wOpen = Math.min(s.wOpen || Infinity, w);
    const wH = s.wHeld || w, wO = Math.min(s.wOpen || OPEN_K * wH, wH);
    const ahead = (r) => r * Math.max(0, ttl - LAND_T) + LAND_K * r * Math.min(ttl, LAND_T);
    const reachH = acc + ahead(wH), reachO = acc + ahead(wO);
    let target = s.aimed;
    if (!target || reachH < target - 2 * TOL * unit || reachO > target + 0.5 * unit) {
      target = Math.floor((reachH + TOL * unit) / unit) * unit;
      if (target < reachO - TOL * unit) { // no whole turn in reach: the nearer end
        const up = target + unit;
        target = up - reachH < reachO - target ? up : target;
      }
      if (target < unit) target = unit; // always try to finish the one turn
    }
    s.aimed = target;
    return acc + ahead(wO) < target - 0.03 * unit;
  }

  const api = {
    state: s, jobs: { air, prep },
    /**
     * Leave the snow. o: { switch, air: predicted air (s), takeoffNormal / landNormal in jump space }. Every take-off
     * starts with no angular momentum (StartUnexpectedJump [code]); the first flick sets it (flick()).
     */
    takeoff(o = {}) {
      s.on = true; s.t = 0; s.air0 = o.air || 1; s.ttl = s.air0;
      s.rot = o.switch ? [0, 1, 0, 0] : [0, 0, 0, 1]; // the board's nose along the travel (switch: against it)
      s.worldL = V(); s.startWorldL = V(); s.moi = null; s.angleAdd = 0; s.irv = 0;
      s.dirs = { spin: 1, flip: 1, roll: 1 }; s.type = TYPE.None; s.flicked = false; s.flickT = -1;
      s.space = { up: V(0, 1, 0), fwd: V(0, 0, 1), right: V(1, 0, 0) };
      s.takeoffAxis = o.takeoffNormal || V(0, 1, 0); s.landNormal = o.landNormal || V(0, 1, 0);
      s.stick = V(); s.stickDir = null; s.flickStick = null; s.held = false; s.assistHeld = false; s.wHeld = 0; s.wOpen = 0; s.aimed = 0; s.main = null; s.takeoffName = null; s.flipSign = 0; s.rollSign = 0; s.av = V(); s.localAV = V();
      s.acc = { spin: 0, flip: 0, roll: 0 }; s.inv = 0; s.wasInv = false; s.nHalf = 0; s.below = false; s.minUpY = 1;
      s.job = 'air'; s.prepT = 0; s.prepTTL = 0; s.sub = 0;
      for (const j of [air, prep]) { j.weights.fill(0); j.times.fill(0); j.InitializeTime = true; }
      if (!followed) { // the follower starts from the air's own first pose
        followed = true; scoreOnce(air, 1 / 60); cur.set(target); vel.fill(0);
      }
      s.pose = cur;
    },
    /**
     * A flick in the air [ours: a phone has no stick]. The air's first sets the take-off momentum (a thumb flicks later
     * than the lip). Each flick then holds the stick that way, as their players hold it through the trick, until the next
     * flick or the prepare-land, where the stick is let go to land.
     */
    flick(dir, o = {}) {
      const st = sticksOf(dir, o);
      // the stick held after it: x the spin (right stick x) or the roll (left stick x), z the flip (left stick z)
      s.flickStick = o.roll ? { x: 0, y: 0, z: 0, r: st.l.x } : { x: st.r.x, y: 0, z: st.l.z, r: 0 }; s.stickT = s.t;
      if (s.flicked) return null;
      s.flicked = true; s.flickT = s.t;
      // their take-off job (ActionTakeoff: the flick's throw, FlipBackwardFlick, the spin cells, the roll flicks) for
      // TAKEOFF_T s from the flick [timing ours: theirs runs on the ramp before the lip, our flick comes just off it]
      if (takeoffJob && s.job === 'air') { s.job = 'takeoff'; resetJob(takeoffJob); }
      const L = finalizeTakeoff(st.l, st.r);
      s.type = L.type; s.takeoffName = L.name; s.flipSign = Math.sign(L.flip); s.rollSign = Math.sign(L.roll); s.main = o.roll ? 'roll' : L.spin && Math.abs(L.spin) >= Math.abs(L.flip) * 0.5 ? 'spin' : L.flip ? 'flip' : 'spin';
      // L = RotationAxis spin + FlipAxis flip + bf roll, the axes from the board at the flick [code]
      const up = V(0, 1, 0), bfw = qrot(s.rot, V(0, 0, 1)), f = Math.sign(dot(s.space.fwd, bfw)) || 1;
      const bf = nrm(V(bfw.x * f, 0, bfw.z * f)), flipAxis = nrm(crs(up, bf));
      const Lw = add(add(scl(up, L.spin), scl(flipAxis, L.flip)), scl(bf, L.roll));
      s.worldL = Lw; s.startWorldL = { ...Lw };
      const loc = V(dot(Lw, s.space.right), dot(Lw, up), dot(Lw, s.space.fwd));
      s.dirs = { spin: loc.y >= 0 ? 1 : -1, flip: loc.x >= 0 ? 1 : -1, roll: loc.z >= 0 ? 1 : -1 }; // SetupData [code]
      return L;
    },
    /** One sim step in the air. i: { hold, ttl (s to the predicted touchdown), landNormal } */
    step(dt, i = {}) {
      if (!s.on) return;
      s.t += dt; s.ttl = i.ttl ?? Math.max(0, s.air0 - s.t);
      if (i.landNormal) s.landNormal = i.landNormal;
      // the stick: the last flick's way while the finger stays down after it (their players hold the stick through the
      // trick and let go to stop adding turn); a lifted finger is a centred stick [ours: a phone has no stick]
      // (air moves rebuild) i.assist: the auto-tuck holds the stick for the rider while it brings the turn to a whole one
      s.assistHeld = !!(i.assist && s.flickStick && assistWants());
      s.held = !!(s.flickStick && (i.hold || s.assistHeld || s.t - (s.stickT ?? s.flickT) <= FLICK_STICK));
      s.stickDir = s.held ? s.flickStick : null;
      s.stick = s.job !== 'prep' && s.stickDir ? s.stickDir : V();
      s.grabWant = i.grab || null; s.tweak = !!i.tweak;
      // their pose job: scoring, blend, time to pose, follower, at 60 Hz (their fixed step [inferred: DECOMPILE_NOTES])
      // [ours] stepped with every sim step, not held for 60 Hz ticks: a pose that moves on only some frames judders on a
      // phone (the sim's 1.83 steps a frame put two pose steps in some frames and none in others)
      poseStep(dt);
      physics(dt);
    },
    /** A smack in the air: the body's spin stops (its momentum and the stick's spin), the restore levels it [ours] */
    smack() { s.worldL = V(); s.startWorldL = V(); s.irv = 0; },
    /** What the landing and the view read: the board's rotation in jump space and the counts of the turn. */
    land() { s.on = false; return { rot: s.rot, acc: { ...s.acc }, inv: s.inv, nHalf: s.nHalf, main: s.main, takeoff: s.takeoffName, flipSign: s.flipSign || 0, rollSign: s.rollSign || 0 }; },
  };

  // the in-air context [W2: code where named; the body-angle fields are inferred from the orientation cells' keys]
  const ctx = makeContext({ speedProgress: 1, verticalAlign: 1 });
  function fillContext(job) {
    const u = qrot(s.rot, V(0, 1, 0)), f = qrot(s.rot, V(0, 0, 1));
    const heading = wrap360(Math.atan2(f.x, f.z) * R2D);
    ctx.characterAxis = u;
    // orientation cells: z the up axis's tilt from vertical, x the way it tips (0 forward, 90 right, 180 back, 270 left),
    // y the heading [inferred from the cells' BodyMin/Max: Center 0/0/0, TiltForward 0/*/90, LeanRight 90/*/90, ...]
    ctx.groundSpaceAngles = V(wrap360(Math.atan2(u.x, u.z) * R2D), heading, Math.acos(clamp(u.y, -1, 1)) * R2D);
    ctx.groundRotation360 = heading; ctx.groundRotation = wrap180(heading); ctx.BoardSpaceAngle = wrap180(heading);
    ctx.groundAngularVelocity = s.localAV; // body-frame deg/s (JumpLeft cells: -15..-100, JumpRight 100..200)
    ctx.TurningInput = s.stick; ctx.RawTurningInput = s.stick;
    ctx.IsSwitch = false; // the switch copies key on it; the board's own facing is in the rotation [inferred]
    const ei = job.errorInput, jt = s.t, ty = s.type;
    ctx.JumpInput = false;
    if (job === takeoffJob) { // ActionTakeoff.OnFixedUpdate [code] (W2 1b)
      ei.Custom01 = ty === TYPE.RightFlick || ty === TYPE.BothFlick || ty === TYPE.BothFlipFlick ? 1 : 0;
      ei.Custom02 = ty === TYPE.LeftFlick || ty === TYPE.BothFlick || ty === TYPE.BothFlipFlick ? 1 : 0;
      ei.Custom03 = ty === TYPE.RollFlick ? 1 : 0;
      ei.Custom04 = 0; // (the board stick's raw fore and aft: no second stick on a phone)
      ei.Custom05 = 0; ei.Selector = 0;
      return;
    }
    if (job === grabJobs[s.grabName]) { // ActionTrick [inferred: its PoseInput writes were not found]: the tweak is the
      // grab file's JumpInput-filtered tweak sequences (tailgrabtweak1/2, Custom01 weighted)
      ei.Custom01 = s.tweak ? 1 : 0; ctx.JumpInput = s.tweak;
      return;
    }
    if (job === air) { // ActionInAir.OnFixedUpdate [code]
      ei.Custom01 = clamp01((INAIR.LandFar - s.ttl) / (INAIR.LandFar - INAIR.LandNear));
      ei.Custom02 = ty === TYPE.None ? clamp01((jt - INAIR.TakeoffOffset) / INAIR.TakeoffFadeout) : clamp01((jt - INAIR.TakeoffSpinOffset) / INAIR.TakeoffSpinFadeout);
      ei.Custom03 = clamp01(jt / Math.max(1e-3, s.t + s.ttl));
      ei.Custom04 = ty === TYPE.RightFlick || ty === TYPE.BothFlick ? 1 : 0;
      ei.Custom05 = ty === TYPE.LeftFlick || ty === TYPE.BothFlick ? 1 : 0;
      ei.Selector = ty === TYPE.LeftFlick || ty === TYPE.BothFlick ? 2 : ty === TYPE.RightFlick ? 3 : 1;
      ei.T1 = ei.Custom03; ei.T2 = ei.Custom01;
    } else { // ActionPrepareLand [code]: 1 - progress over max(TTL at its start, 0.3)
      const p = clamp01(s.prepT / Math.max(s.prepTTL, 0.3));
      ei.Custom01 = 1 - p; ei.T1 = p; ei.Custom03 = 0.5 + 0.5 * Math.sin(s.t * 2); // (oscillator ShortWeightCombo [inferred])
    }
  }
  function scoreOnce(job, h) {
    job.deltaTime = Math.fround(h); job.time += h;
    if (s.rot) fillContext(job);
    scoreStep(job, ctx);
    job.InitializeTime = false;
    blend(job, target);
  }
  function poseStep(h) {
    if (s.job === 'takeoff' && s.t - s.flickT > TAKEOFF_T) s.job = 'air';
    const gj = s.grabWant ? grabJobs[s.grabWant] : null;
    if (s.job !== 'prep' && s.job !== 'takeoff') {
      // ActionTrick replaces ActionInAir while a grab is held [code: the action switch], and back when it lets go
      if (gj && (s.job !== 'grab' || s.grabName !== s.grabWant)) { s.job = 'grab'; s.grabName = s.grabWant; resetJob(gj); }
      else if (!gj && s.job === 'grab') { s.job = 'air'; s.grabName = null; }
    }
    if ((s.job === 'air' || s.job === 'grab') && s.ttl < PREP_TTL && (s.ttl < PREP_MIN || upY() > 0.5)) { s.job = 'prep'; s.prepT = 0; s.prepTTL = s.ttl; }
    if (s.job === 'prep') s.prepT += h;
    scoreOnce(s.job === 'air' ? air : s.job === 'prep' ? prep : s.job === 'takeoff' ? takeoffJob : grabJobs[s.grabName], h);
    s.resp = timeToPose(cur, target);
    follow(cur, target, s.resp, h);
    cur.set(next);
    for (const o of [PO.CustomMOI, PO.CustomMOI + 1, PO.CustomMOI + 2, PO.CustomMOIStrength, PO.BrakeStrength, PO.RestoreStrength, PO.IntentionStrength, PO.AngularAccelerationMask + 1]) cur[o] = target[o];
  }

  /** JumpPosePhysics.OnPhysics + JumpPhysics.FixedUpdate [code] (W4 section 3) */
  function physics(dt) {
    const J = JUMP, T = target, ti = s.stick;
    if (!s.resp) s.resp = { pose: 0.1 };
    // 3.1 the stick's MOI strengths
    let sS = J.InputMOIStrength, fS = J.InputFlipMOIStrength, rS = J.InputRollMOIStrength;
    if (ti.x * s.dirs.spin < 0) sS = J.ReverseInputMOIStrength.y;
    if (ti.z * s.dirs.flip < 0) fS = J.ReverseInputMOIStrength.x;
    const am = T[PO.AngularAccelerationMask + 1], N = J.NoAnimationInputStrength;
    const wF = clamp01((1 - N.x) * am + N.x), wS = clamp01((1 - N.y) * am + N.y), wR = clamp01((1 - N.z) * am + N.z);
    // 3.2 the pose's MOI target (the blended CustomMOI)
    const cm = V(T[PO.CustomMOI], T[PO.CustomMOI + 1], T[PO.CustomMOI + 2]);
    let m = scl(lerpV(PHYS.DefaultMOI, cm, clamp01(J.PoseMOIStrength)), PHYS.MoiScaler);
    m = lerpV(m, cm, clamp01(T[PO.CustomMOIStrength]));
    const tgt = clampV(add(m, V(-ti.z * s.dirs.flip * fS * wF, -ti.x * s.dirs.spin * sS * wS, -(ti.r || 0) * s.dirs.roll * rS * wR /* the left stick's x is the roll [inferred: the decode wrote it as the flip's z] */)), MOI_MIN, MOI_MAX);
    // 3.3 smoothing
    s.moi = s.moi ? lerpV(s.moi, tgt, clamp01(dt / Math.max(s.resp.pose, J.MinMOILerpSpeed))) : tgt;
    // 3.6 momentum to angular velocity: AV = R ((R^T L) / MOI)
    const cl = qinvrot(s.rot, s.worldL);
    let av = qrot(s.rot, V(cl.x / s.moi.x, cl.y / s.moi.y, cl.z / s.moi.z));
    const right = s.space.right, fwd = s.space.fwd, up = qrot(s.rot, V(0, 1, 0));
    // 3.8 the stick: the flip "space" stick when no flick set the flip, the spin stick on a plain take-off
    if (s.type !== TYPE.LeftFlick && s.type !== TYPE.BothFlick && ti.z) {
      const ax = dot(av, right), [lim, span] = J.FlipSpaceStrengthAVLimit;
      const fade = ti.z * ax > 0 ? 1 - clamp01((Math.abs(ax) - lim) / span) : 1; // [inferred sign test]
      let d = dt * ti.z * J.FlipSpaceStrength * fade;
      d = clamp(s.angleAdd + d, -J.MaxSpaceDivergence, J.MaxSpaceDivergence) - s.angleAdd;
      s.angleAdd += d; av = add(av, scl(right, d / dt));
      const q = qaxis(d, right); s.worldL = qrot(q, s.worldL); s.startWorldL = qrot(q, s.startWorldL);
    }
    if (s.type === TYPE.None) {
      s.irv = clamp(s.irv + ti.x * up.y * dt * J.InputAcceleration, -J.SpinInputMax, J.SpinInputMax);
      av = add(av, scl(up, s.irv));
    }
    // 3.10 the space restore toward the landing, over the time left [code]
    const ttl = clamp(s.ttl, MIN_TTL, 10), I = clamp01(T[PO.IntentionStrength]);
    const Tt = lerp(clamp(ttl, J.MinMaxTimeToUp[0], J.MinMaxTimeToUp[1]), clamp(ttl, J.MinMaxTimeToLand[0], J.MinMaxTimeToLand[1]), I);
    const angle = signedAngle(s.takeoffAxis, s.landNormal, right);
    const d = (angle - s.angleAdd) / Tt * dt;
    s.angleAdd += d; av = add(av, scl(right, d / dt));
    { const q = qaxis(d, right); s.worldL = qrot(q, s.worldL); s.startWorldL = qrot(q, s.startWorldL); }
    // CToU: the body rolled upright about the travel [code]; the restore's strength from how upright it is (3.5)
    const c = dot(up, s.landNormal), rp = (r, x) => clamp01((x - r[0]) / (r[1] - r[0])); // Eval of the range [inferred]
    const restore = lerp(rp(J.UpRestoreAlign, c), rp(J.UpRestoreAlignLand, c), clamp01(I * T[PO.RestoreStrength]));
    const a = clamp(signedAngle(up, V(0, 1, 0), fwd), -J.MaxRestoreAngle, J.MaxRestoreAngle);
    const lim = lerp(J.MaxRestoreAVChange, J.MaxLandRestoreAVChange, I);
    av = add(av, scl(fwd, clamp(J.AVRestoreStrength * dt * restore * a / Tt, -lim, lim)));
    s.worldL = sub(s.worldL, scl(right, clamp(dot(right, s.worldL) / Tt, -J.SpaceRestoreMomentumLeanMax, J.SpaceRestoreMomentumLeanMax) * dt));
    // 3.11 air resistance (the pose's BrakeStrength) [code]
    const tg = add(s.startWorldL, clampV(sub(scl(s.worldL, 1 / J.BreakMomentumStrength), s.startWorldL), V(-MAX_WM_DIFF, -MAX_WM_DIFF, -MAX_WM_DIFF), V(MAX_WM_DIFF, MAX_WM_DIFF, MAX_WM_DIFF)));
    const k = clamp01(T[PO.BrakeStrength] * dt * 0.5);
    s.startWorldL = lerpV(s.startWorldL, tg, k); s.worldL = lerpV(s.worldL, tg, k);
    // the rigid body: Unity clamps to maxAngularVelocity, then integrates
    let w = len(av);
    if (w > MAX_AV) { av = scl(av, MAX_AV / w); w = MAX_AV; }
    if (w > 1e-9) s.rot = qnorm(qmul(qaxis(w * dt, av), s.rot));
    s.av = av; s.localAV = qinvrot(s.rot, av);
    // the counts of the turn (for its name) [ours: their trick naming was not decoded]
    s.acc.spin += s.localAV.y * dt; s.acc.flip += s.localAV.x * dt; s.acc.roll += s.localAV.z * dt;
    const uy = qrot(s.rot, V(0, 1, 0)).y;
    s.minUpY = Math.min(s.minUpY, uy);
    // (a cork's tilted spin dips the up axis below level without turning over: count only a real upside down)
    if (uy < -0.5 && !s.wasInv) { s.inv++; s.wasInv = true; } else if (uy > 0.5) s.wasInv = false;
    // their flip counter [code]: half a flip each time the up axis crosses 0.05 (TrickHandler; NFlips = floor(nHalf / 2))
    const below = uy < 0.05;
    if (below !== s.below) { s.nHalf++; s.below = below; }
  }

  return api;
}

// ---- our rider from their pose (tools/shredders/gen_shredGrabsTwo.mjs rules) ----
const S = 0.87, TG = 1.27, GAP = 0.10, AIR_HIP = 0.74, WRIST = [-0.03, 0.002, -0.103];
/** Their followed pose -> our body and board channels (radians, metres; the board frame from the hips, the nose at -Z). */
export function channelsOf(p, out = {}) {
  const bip = [p[PO.BipEulerAngles], p[PO.BipEulerAngles + 1], p[PO.BipEulerAngles + 2]];
  const be = [p[PO.BoardEulerAngles], p[PO.BoardEulerAngles + 1], p[PO.BoardEulerAngles + 2]];
  const sum = (k) => p[PO.SpineAngles0 + k] + p[PO.SpineAngles1 + k] + p[PO.SpineAngles2 + k];
  const fold = -(wrap180(bip[2]) + sum(2)) * D2R * TG;
  const pb = [p[PO.pBip], p[PO.pBip + 1], p[PO.pBip + 2]], bp = [p[PO.BoardPosition], p[PO.BoardPosition + 1], p[PO.BoardPosition + 2]];
  const hipX = pb[0], hipZ = -pb[2] * S;
  out.hipX = hipX; out.hipY = AIR_HIP; out.hipZ = hipZ;
  out.yaw = -wrap180(bip[1]) * D2R; out.twist = sum(1) * D2R; out.bend = 0.45 * fold; out.lean = 0.55 * fold;
  out.side = (wrap180(bip[0]) + sum(0)) * D2R;
  out.bPitch = -wrap180(be[0]) * D2R; out.bYaw = -wrap180(be[1]) * D2R; out.bRoll = wrap180(be[2]) * D2R;
  out.bX = hipX + (bp[0] - pb[0]) * S; out.bY = AIR_HIP - (-(bp[1] - pb[1]) * S + GAP); out.bZ = hipZ - (bp[2] - pb[2]) * S;
  out.armL = [p[PO.LArmTarget], p[PO.LArmTarget + 1], p[PO.LArmTarget + 2]];
  out.armR = [p[PO.RArmTarget], p[PO.RArmTarget + 1], p[PO.RArmTarget + 2]];
  // the hand locks: their board frame (nose +Z) -> ours (nose -Z, scaled S), then the wrist's place off the lock point
  // (WRIST: gen_shredGrabsTwo.mjs's calibration for the tail, their one-hand tail grab's lock against its wrist)
  const hl = PO.LeftHandLockPosition, hr = PO.RightHandLockPosition;
  out.lockL = [p[hl] * S + WRIST[0], p[hl + 1] * S + WRIST[1], -p[hl + 2] * S + WRIST[2]];
  out.lockR = [p[hr] * S + WRIST[0], p[hr + 1] * S + WRIST[1], -p[hr + 2] * S + WRIST[2]];
  out.lockLW = p[PO.LeftHandLockStrength]; out.lockRW = p[PO.RightHandLockStrength];
  return out;
}
