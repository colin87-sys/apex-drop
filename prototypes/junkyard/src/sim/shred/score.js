// Shredders' pose scoring (Lirp.AnimationWeightJob: Execute / UpdateSequenceTime / GetModePhase / BlendControls /
// GetWeight / GetMaxWeight, and RTPoseSequence.Finalize), decoded from their GameAssembly.dll in Phase 0
// (project files air-feel-diagnosis/phase0/W1-weighting.md; this is w1_score.mjs from there, with the file loading taken
// out and a packed library read instead). Float32 arithmetic (Math.fround) as their SSE code. ?air=shred only.
// The library is made by tools/shredders/gen_shredAirLib.mjs from their pose files.

const f = Math.fround;
const EPS = f(1e-5);
const F_ONE_MINUS = f(0.99999);

// ---------------------------------------------------------------- Unity / Lirp math helpers [code]
// Mathf.Max as compiled (0x75d3c0): returns a if b is NaN or a > b.
const fmax = (a, b) => (b !== b || a > b) ? a : b;
const fmin = (a, b) => (b !== b || a < b) ? a : b;                   // 0x75d440 (assumed mirror)
const clamp = (v, lo, hi) => fmax(lo, fmin(hi, v));                   // 0x75d2e0
const clamp01 = (v) => v < 0 ? 0 : (v > 1 ? 1 : v);                   // NaN passes through
const applyError = (cur, err) => (err > cur ? err : cur);            // ApplyError (comiss; ja: a NaN error is ignored, critic 3)
const ramp = (v, mn, mx) => clamp01(f(f(v - mn) / f(mx - mn)));       // EC.GetRampClamped 0x1b78050
const rampErr = (v, mn, mx) => f(1 - ramp(v, mn, mx));                // 0x1ecedf0
const rampSigned = (v, mn, mx) => {                                   // 0x1b77fe0
  const span = f(mx - mn);
  if (span >= 0) return clamp01(f(f(v - mn) / span));
  return f(1 - clamp01(f(f(v - mx) / f(mn - mx))));
};
const rangeFalloff = (v, mn, mx, fo) => {                             // 0x1ecee30
  let d = 0;
  if (f(mx - mn) >= 0) { if (v < mn) d = f(mn - v); else if (v > mx) d = f(v - mx); }
  else { if (v < mx) d = f(mx - v); else if (v > mn) d = f(v - mn); }
  return clamp01(f(Math.abs(d) / fo));
};
const repeat = (t, len) => clamp(f(t - f(Math.floor(f(t / len)) * len)), 0, len);
const deltaAngle = (a, b) => { let t = repeat(f(b - a), 360); if (t > 180) t = f(t - 360); return t; }; // 0x4dd660
const approximately = (a, b) => Math.abs(f(b - a)) < fmax(f(1e-6 * fmax(Math.abs(a), Math.abs(b))), f(8 * 1.401298e-45));
const angleRangeFalloff = (v, mn, mx, fo) => {                        // 0x1ececb0
  let d = 0;
  if (approximately(mn, mx)) { let r = repeat(f(v - mx), 360); if (r > 180) r = f(r - 360); d = Math.abs(r); }
  else if (mx < mn) { if (v < mn && v > mx) d = fmin(f(v - mx), f(mn - v)); }
  else if (v < mn || v > mx) d = fmin(Math.abs(deltaAngle(v, mn)), Math.abs(deltaAngle(v, mx)));
  return clamp01(f(d / fo));
};
const clampedStep = (v, mn, mx) => {                                  // 0x1ecec70
  const lo = mn < mx ? mn : mx, hi = mn < mx ? mx : mn;
  return (v > lo && v < hi) ? 0 : 1;
};
const angleDelta = (a, b) => { let d = f(b - a); if (d > 180) d = f(d - 360); else if (d < -180) d = f(d + 360); return d; }; // 0x1b799f0
const wrap360 = (x) => x < 0 ? f(x + 360) : (x > 360 ? f(x - 360) : x);                // 0x1b7a730

// ---------------------------------------------------------------- struct layouts
const CTRL_INT = new Set(['JumpInput', 'ShiftInput', 'RawBoardInput', 'RawTurnInput', 'FlickInputLeft',
  'FlickInputRight', 'HalfFlickInputLeft', 'HalfFlickInputRight', 'TurnInputModeX', 'TurnInputModeZ',
  'BoardInputModeX', 'BoardInputModeZ', 'InverseGoofyBoardY', 'InverseGoofyTurnZ']);
let C = null, CI = null, NCF = 0, NCI = 0, CF_KEYS = null, CI_KEYS = null;   // control index maps
let W = null, NW = 0, W_KEYS = null;                                         // weights index map
export function buildLayouts(ctrlSample, wSample) {
  C = {}; CI = {}; CF_KEYS = []; CI_KEYS = [];
  for (const [k, v] of Object.entries(ctrlSample)) {
    if (CTRL_INT.has(k)) { CI[k] = CI_KEYS.length; CI_KEYS.push(k); }
    else if (v && typeof v === 'object') for (const c of Object.keys(v)) { C[k + '_' + c] = CF_KEYS.length; CF_KEYS.push([k, c]); }
    else { C[k] = CF_KEYS.length; CF_KEYS.push([k, null]); }
  }
  NCF = CF_KEYS.length; NCI = CI_KEYS.length;
  W = {}; W_KEYS = [];
  for (const [k, v] of Object.entries(wSample)) {
    if (v && typeof v === 'object') for (const c of Object.keys(v)) { W[k + '_' + c] = W_KEYS.length; W_KEYS.push([k, c]); }
    else { W[k] = W_KEYS.length; W_KEYS.push([k, null]); }
  }
  NW = W_KEYS.length;
}
const flat = (obj, keys, n) => {
  const a = new Float32Array(n);
  keys.forEach(([k, c], i) => { const v = obj[k]; a[i] = c ? (v ? +v[c] : 0) : (+v || 0); });
  return a;
};

// RTSortPose: float slots by byte offset / 4 (0x130 bytes). Names from RTSortPose.cs.
const SP = {
  Error: 0x8, FadeInError: 0xC, FadeOutError: 0x10, FadeFromStartError: 0x14, BoardRotationErrorY: 0x18,
  BoardSpaceErrorY: 0x1C, BoardPositionErrorY: 0x20, LegLeanError: 0x24, BalanceErrorX: 0x28, BalanceErrorZ: 0x2C,
  PositionError: 0x30, StretchError: 0x34, ToUp_x: 0x38, ToUp_y: 0x3C, ToUp_z: 0x40, InputTurningErrorX: 0x44,
  InputTurningErrorZ: 0x48, InputBoardErrorX: 0x4C, InputBoardErrorZ: 0x50, CompressionError: 0x54,
  RideProgressError: 0x58, TargetLeanError: 0x5C, GravityError: 0x60, LeanError: 0x64, BipAngleZError: 0x68,
  TiltError: 0x6C, RotationError: 0x70, SpaceAngleXError: 0x74, SpaceAngleZError: 0x78, SpaceAngleYError: 0x7C,
  AngleXError: 0x80, AngleZError: 0x84, DeepSnowError: 0x88, UpsideDownError: 0x8C, BodyAlignError_x: 0x90,
  BodyAlignError_y: 0x94, BodyAlignError_z: 0x98, VelocityError_x: 0x9C, VelocityError_y: 0xA0, VelocityError_z: 0xA4,
  AngularVelocityError_x: 0xA8, AngularVelocityError_y: 0xAC, AngularVelocityError_z: 0xB0, RotationCounter_x: 0xB4,
  RotationCounter_y: 0xB8, RotationCounter_z: 0xBC, TurnError: 0xC0, AccelerationError: 0xC4, PoseError: 0xC8,
  BoardStrengthError: 0xCC, HandStrengthError: 0xD0, BodyStrengthError: 0xD4, DepthError: 0xD8,
  VerticalAlignError: 0xDC, SpeedProgressError: 0xE0, UnbalanceError: 0xE4, TargetMOIStrengthX: 0xE8,
  TargetMOIStrengthY: 0xEC, TargetMOIStrengthZ: 0xF0, OneFootError: 0xF4, MaterialControlError: 0xF8,
  ProgressFeedbackError: 0xFC, RestoreFeedbackError: 0x100, CrashFeedbackError: 0x104, CutFeedbackError: 0x108,
  Custom01Error: 0x10C, Custom02Error: 0x110, Custom03Error: 0x114, Custom04Error: 0x118, Custom05Error: 0x11C,
  SelectorError: 0x120, StateError: 0x124, RandomOscilatorError: 0x128, Weight: 0x12C,
};
for (const k in SP) SP[k] >>= 2;
const SP_N = 0x130 >> 2;
// GetMaxWeight ApplyError chain, exact order from code (byte offsets).
const MAXW_ORDER = new Int32Array([0x44, 0x48, 0x4c, 0x50, 0x60, 0x30, 0x34, 0x9c, 0xa0, 0xa4, 0xa8, 0xac, 0xb0, 0xc0,
  0xc4, 0xc8, 0xd8, 0xcc, 0x18, 0x1c, 0x70, 0x74, 0x7c, 0x78, 0x64, 0x6c, 0x28, 0x2c, 0x54, 0x58, 0x5c, 0x8c, 0xdc, 0xe0,
  0x68, 0xe4, 0xe8, 0xec, 0xf0, 0xb4, 0xb8, 0xbc, 0xd0, 0x128, 0xfc, 0x100, 0x104, 0x108, 0x124, 0x90, 0x94, 0x98, 0x38,
  0x3c, 0x40, 0x24, 0x14, 0x0c, 0x10, 0x120, 0xf8, 0x10c, 0x110, 0x114, 0x118, 0x11c].map((o) => o >> 2));

// ---------------------------------------------------------------- loading + RTPoseSequence.Finalize

// Runtime inclusion [inferred approximation of PoseAnimationData.AddToWithFilter 0x1ed07e0].
export function runtimeFilter(s, { skis = false } = {}) {
  return !!s.IsActive && !!s.AutoUpdate && !s.IsGuide && !s.DisableInRuntime && (!!s.IsSkis === skis);
}

function controlRotationToSwitch(mn, mx) {
  return [wrap360(f(wrap360(f(-mx)) + 180)), wrap360(f(wrap360(f(-mn)) + 180))];
}

export function finalizeSequences(list, { goofy = null } = {}) {
  // Prepare: sort by Layer then SortOrder. Game uses List.Sort (unstable); we use a stable sort.
  list.sort((a, b) => (a.Layer - b.Layer) || (a.SortOrder - b.SortOrder));
  if (goofy !== null) list = list.filter((s) => !!s.IsGoofy === goofy);       // Filter(shouldBeGoofy)
  const seqs = [], ctrlF = [], ctrlI = [];
  for (const s of list) {
    const isGoofy = !!s.IsGoofy, genGoofy = !!s.GenerateGoofy;
    const killSwitch = (isGoofy || genGoofy) && !s.ResetSwitchOnGoofy;
    const rt = {
      name: s.Name, file: s._file, layer: s.Layer | 0,
      IsSwitch: killSwitch ? false : !!s.IsSwitch,
      IsRegular: killSwitch ? false : !!s.GenerateSwitch,
      OnlyInGoofy: isGoofy, OnlyInRegular: genGoofy && !isGoofy,
      length: f(+s.length), Loop: !!s.Loop, InvertTime: !!s.InvertTime, ClampDeltaTime: !!s.ClampDeltaTime,
      ManualTime: !!s.ManualTime, ManualWeight: !!s.ManualWeight,
      TimeInitializationMode: s.TimeInitializationMode | 0, TimeMode: s.TimeMode | 0, AdvanceMode: s.AdvanceMode | 0,
      td: normTD(s.TimeData), w: flat(s.weights, W_KEYS, NW),
      wb: { Error: !!s.weights.Error, filterJumpInput: !!s.weights.filterJumpInput,
        filterShiftInput: !!s.weights.filterShiftInput, State0: !!s.weights.State0, State1: !!s.weights.State1,
        State2: !!s.weights.State2 },
      firstPoseBlendMode: s.poses.length ? (s.poses[0].BlendMode | 0) : 0,
      poseFirst: poseKeys(s.poses[0]), poseLast: poseKeys(s.poses[s.poses.length - 1]),
      controlStart: ctrlF.length, controlCount: s.controls.length,
    };
    for (const c of s.controls) {                                              // RTControl.Convert
      const a = flat(c, CF_KEYS, NCF);
      const ia = new Int32Array(NCI); CI_KEYS.forEach((k, j) => { ia[j] = c[k] | 0; });
      if (s.IsSwitch) {                                                        // source IsSwitch
        const [mn, mx] = controlRotationToSwitch(a[C.CharacterRotationMin], a[C.CharacterRotationMax]);
        a[C.CharacterRotationMin] = mn; a[C.CharacterRotationMax] = mx;
      }
      ctrlF.push(a); ctrlI.push(ia);
    }
    seqs.push(rt);
  }
  return { seqs, ctrlF, ctrlI };
}
function normTD(t) {
  const v3 = (o) => ({ x: f(+o.x), y: f(+o.y), z: f(+o.z) });
  return { MinStretch: f(+t.MinStretch), MaxStretch: f(+t.MaxStretch), MinMaxValue: { x: f(+t.MinMaxValue.x), y: f(+t.MinMaxValue.y) },
    MaxTimeAdvance: f(+t.MaxTimeAdvance), InputMin: f(+t.InputMin), InputMax: f(+t.InputMax), AngleMin: f(+t.AngleMin),
    AngleMax: f(+t.AngleMax), TargetTime: f(+t.TargetTime), FadeTimeStart: f(+t.FadeTimeStart), FadeTimeEnd: f(+t.FadeTimeEnd),
    LinearVelocity: v3(t.LinearVelocity), AngularVelocity: v3(t.AngularVelocity), VelocityWeight: f(+t.VelocityWeight),
    AngularVelocityWeight: f(+t.AngularVelocityWeight), LimitByWeight: !!t.LimitByWeight,
    ApplyRotationVelocityTime: f(+t.ApplyRotationVelocityTime) };
}
function poseKeys(p) {
  if (!p) return { phase: 0, boardY: 0, keyY: 0 };
  return { phase: f(+p.phase), boardY: f(+(p.BoardEulerAngles?.y ?? 0)), keyY: f(+(p.KeyAngles?.y ?? 0)) };
}


// ---------------------------------------------------------------- job / context
const v3 = (x = 0, y = 0, z = 0) => ({ x, y, z });
export function makeContext(o = {}) {
  return Object.assign({
    IsGrounded: false, IsSwitch: false, IsGoofy: false, JumpInput: false, ShiftInput: 0,
    RawTurningInput: v3(), TurningInput: v3(), TurnRadial: { x: 0, y: 0 }, BoardRadial: { x: 0, y: 0 },
    BoardControlXRaw: 0, BoardControlYRaw: 0, BoardControlX: 0, BoardControlY: 0,
    groundVelocity: v3(), groundAngularVelocity: v3(), groundPosition: v3(), groundHeight: 0, groundStretch: 0,
    boardEulerAngles: v3(), groundVelocityDirection: v3(0, 0, 1), groundRotationAxis: v3(0, 1, 0),
    groundBalanceAngles: v3(), groundSpaceAngles: v3(), SpaceBalance: v3(), Compression: 0, RotationCounter: v3(),
    Legs: { angleLift: 0, angleRot: 0 }, boardStrength: 0, handStrength: 0, materialControl: 0, OneFootStrength: 0,
    verticalAlign: 1, speedProgress: 0, groundSpeed: 0, groundRotationSpeed: 0, rideProgress: 0, groundLean: 0,
    groundTilt: 0, groundRotation: 0, groundRotation360: 0, BoardSpaceAngle: 0, characterAxis: v3(0, 1, 0),
    BodyAlign: v3(), LeanVelocity: 0, TiltVelocity: 0, LeftStickFlick: v3(), LeftStickFalloff: 0,
    RightStickFlick: v3(), RightStickFalloff: 0, ToUp: v3(0, 1, 0), unbalance: 0, targetMOI: v3(),
    targetLean: 0, targetTilt: 0, targetRotation: 0,
    ProgressFeedback: 0, RestoreFeedback: 0, CrashFeedback: 0, CutFeedback: 0,
  }, o);
}

export function makeJob(packed) {
  const seqs = packed.seqs.map((s) => ({ ...s, w: Float32Array.from(s.w) }));
  const ctrlF = packed.ctrlF.map((a) => Float32Array.from(a)), ctrlI = packed.ctrlI.map((a) => Int32Array.from(a));
  const n = seqs.length;
  return {
    seqs, ctrlF, ctrlI, n,
    weights: new Float32Array(n), times: new Float32Array(n), sortPoses: new Float32Array(n * SP_N),
    sp: new Float32Array(SP_N),                          // local copy used inside GetWeight
    control: new Float32Array(NCF), controlI: new Int32Array(NCI),  // job.control (0xE0), shared across i
    errorInput: { Custom01: 0, Custom02: 0, Custom03: 0, Custom04: 0, Custom05: 0, State1: false, State2: false,
      T1: 0, T2: 0, TimeScale: 1, Selector: 0 },
    timings: { Random: 0, Slow: 0, Fast: 0 },
    time: 0, deltaTime: f(1 / 60), poseStartTime: 0,
    UseProcedurals: false, InitializeTime: false, OnlyRenderAllBlends: false,
  };
}

// ---------------------------------------------------------------- GetModePhase [code]
function getModePhase(job, seq, mode, td, phase, ctx) {
  switch (mode) {
    case 1: return ramp(ctx.BoardControlXRaw, td.InputMin, td.InputMax);
    case 2: return ramp(ctx.BoardControlYRaw, td.InputMin, td.InputMax);
    case 3: return ramp(ctx.groundPosition.y, td.MinStretch, td.MaxStretch);
    case 4: return ramp(ctx.groundLean, td.AngleMin, td.AngleMax);
    case 5: return ramp(ctx.groundTilt, td.AngleMin, td.AngleMax);
    case 6: return job.errorInput.T1;
    case 7: return job.errorInput.T2;
    case 10: return rampSigned(ctx.boardEulerAngles.y, seq.poseFirst.boardY, seq.poseLast.boardY);   // [inferred ranges]
    case 12: return ramp(ctx.RawTurningInput.x, td.InputMin, td.InputMax);
    case 13: return ramp(ctx.RawTurningInput.z, td.InputMin, td.InputMax);
    case 16: return 0;
    case 17: return 0.5;
    case 18: return 1;
    case 19: return ctx.JumpInput ? 1 : 0;
    case 20: return f(ctx.ShiftInput);
    case 21: return rot360(ctx, td);
    case 22: { const a = rot360(ctx, td); return seq.IsSwitch ? (a > 0.5 ? f(1 - f(a - 0.5)) : f(0.5 - a)) : a; }
    case 23: return ramp(ctx.groundBalanceAngles.z, td.AngleMin, td.AngleMax);
    case 24: return ramp(ctx.groundBalanceAngles.x, td.AngleMin, td.AngleMax);
    case 25: return f(ctx.Compression);
    case 26: return rampSigned(ctx.groundRotation, seq.poseFirst.keyY, seq.poseLast.keyY);           // [inferred ranges]
    case 27: return ramp(ctx.targetLean, td.AngleMin, td.AngleMax);
    case 28: return ramp(ctx.targetTilt, td.AngleMin, td.AngleMax);
    case 29: { let r = f(ctx.targetRotation); if (r < 0) r = f(r + 360); return f(r / 360); }
    case 30: { const a = rot360(ctx, td); return seq.IsSwitch ? f(1 - a) : (a > 0.5 ? f(a - 0.5) : f(a + 0.5)); }
    case 31: {
      const a = rot360(ctx, td);
      if (!seq.IsSwitch) {
        if (a > 0.5) return a < 0.75 ? 0 : f(f(f(a - 0.75) * 0.5) * 4);
        if (a <= 0.25) return f(f(f(a * 4) * 0.5) + 0.5);
        return 1;
      }
      if (a > 0.75) return 0;
      if (a >= 0.25) return f(1 - f(2 * f(a - 0.25)));
      return 1;
    }
    case 38: return job.timings.Fast;
    case 39: return job.timings.Slow;
    case 40: return job.timings.Random;
    case 41: return rampSigned(ctx.boardEulerAngles.y, td.AngleMin, td.AngleMax);
    case 42: return rampSigned(ctx.characterAxis.y, td.MinStretch, td.MaxStretch);
    case 43: return rampSigned(ctx.BodyAlign.x, td.MinMaxValue.x, td.MinMaxValue.y);
    case 44: return rampSigned(ctx.BodyAlign.y, td.MinMaxValue.x, td.MinMaxValue.y);
    case 45: return rampSigned(ctx.BodyAlign.z, td.MinMaxValue.x, td.MinMaxValue.y);
    case 46: return ramp(ctx.Legs.angleRot, td.AngleMin, td.AngleMax);
    case 47: return ramp(ctx.Legs.angleLift, td.AngleMin, td.AngleMax);
    case 48: return rampSigned(f(job.time - job.poseStartTime), td.FadeTimeStart, td.FadeTimeEnd);
    case 49: return f(1 - ramp(f(job.time - job.poseStartTime), td.FadeTimeStart, td.FadeTimeEnd));
    default: return phase;   // 0, 8 (unclear), 11, 14, 15; 9 and 32-37 throw in game
  }
}
function rot360(ctx, td) {
  const a = td.ApplyRotationVelocityTime > 0
    ? f(f(ctx.groundAngularVelocity.y * td.ApplyRotationVelocityTime) + ctx.groundRotation360)
    : f(ctx.groundRotation360);
  return f(a / 360);
}

// ---------------------------------------------------------------- UpdateSequenceTime [code]
function updateSequenceTime(job, seq, lastWeight, td, mode, adv, cur, clampDT, limitByWeight, loop, invert, ctx) {
  if (mode === 0) return cur;
  const p = getModePhase(job, seq, mode, td, cur, ctx);
  if (limitByWeight && td.LimitByWeight && lastWeight < 0.001) cur = p;
  const dt = job.deltaTime, len = seq.length;
  let t;
  switch (adv) {
    case 1: t = f(p + f(0.5 - p)); break;
    case 2: t = 1; break;
    case 3: t = 0; break;
    case 4: {   // Velocity [code, divisor uncertain]
      const dl = f(f(ctx.groundVelocityDirection.x * td.LinearVelocity.x + ctx.groundVelocityDirection.y * td.LinearVelocity.y) + ctx.groundVelocityDirection.z * td.LinearVelocity.z);
      const da = f(f(ctx.groundRotationAxis.x * td.AngularVelocity.x + ctx.groundRotationAxis.y * td.AngularVelocity.y) + ctx.groundRotationAxis.z * td.AngularVelocity.z);
      const rl = dl > EPS ? f(ctx.groundSpeed / dl) : 0, ra = da > EPS ? f(ctx.groundRotationSpeed / da) : 0;
      t = f(f(f(f(f(rl * td.VelocityWeight) * dt) / len) + p) + f(f(f(ra * td.AngularVelocityWeight) * dt) / len));
      break;
    }
    case 6: t = f(p + ctx.TurningInput.x); break;
    case 7: t = f(cur + f(f(dt * job.errorInput.TimeScale) / len)); break;
    case 8: t = f(p + ctx.TurningInput.y); break;
    case 9: t = f(p + ctx.BoardControlX); break;
    case 10: t = f(p + ctx.BoardControlY); break;
    case 11: t = td.TargetTime; break;
    case 12: t = f(cur + f(f(f(job.timings.Fast * job.errorInput.TimeScale) * dt) / len)); break;
    case 13: t = f(cur + f(f(f(job.timings.Slow * job.errorInput.TimeScale) * dt) / len)); break;
    case 14: t = f(cur + f(f(f(job.timings.Fast * job.errorInput.TimeScale) * dt) / len)); break;   // sic (Fast)
    case 15: t = f(cur + f(f(ctx.speedProgress * dt) / len)); break;                                 // [inferred]
    default: t = p;
  }
  if (clampDT) {
    let d;
    if (loop) {
      const d0 = f(t - cur), d1 = f(f(t + 1) - cur), d2 = f(f(t - 1) - cur);
      if (Math.abs(d0) > Math.abs(d1) && Math.abs(d2) > Math.abs(d1)) d = d1;
      else { d = d0; if (Math.abs(d2) < Math.abs(d0) && Math.abs(d2) < Math.abs(d1)) d = d2; }
    } else d = f(t - cur);
    const m = f(td.MaxTimeAdvance * dt);
    t = f(cur + clamp(d, f(-m), f(dt * td.MaxTimeAdvance)));
  }
  if (limitByWeight && td.LimitByWeight) t = f(f(f(t - cur) * lastWeight) + cur);
  if (loop) { if (t > 1) t = f(t - 1); if (t < 0) t = f(t + 1); } else t = clamp(t, 0, 1);
  if (invert) t = f(1 - t);
  return t;
}

// ---------------------------------------------------------------- BlendControls [code]
function blendControls(job, phase, start, num) {
  const cf = job.ctrlF, out = job.control;
  if (num === 1 || phase <= 0) { out.set(cf[start]); job.controlI.set(job.ctrlI[start]); return; }
  const P = C.phase;
  for (let k = start + 1; k < start + num; k++) {
    if (phase < cf[k][P]) {
      const a = cf[k - 1], b = cf[k];
      const t = f(f(phase - a[P]) / f(b[P] - a[P]));            // no clamp
      for (let j = 0; j < NCF; j++) out[j] = f(a[j] + f(f(b[j] - a[j]) * t));   // RTControl.Lerp: floats only
      return;                                                    // ints/bools keep previous job.control
    }
  }
  out.set(cf[start + num - 1]); job.controlI.set(job.ctrlI[start + num - 1]);
}

// ---------------------------------------------------------------- GetMaxWeight [code]
function getMaxWeight(sp) {
  let m = 0;
  for (let k = 0; k < MAXW_ORDER.length; k++) m = applyError(m, sp[MAXW_ORDER[k]]);
  const r = f(1 - m);
  return (r !== r || r < 0) ? 0 : r;
}

// ---------------------------------------------------------------- GetWeight(int i, ...) 0x1eefd40 [code]
function inputErr(mode, v, mn, mx, fo, radial, radialMode) {
  if (mode === radialMode) return radialMode === 4 ? angleRangeFalloff(radial, mn, mx, fo) : rangeFalloff(radial, mn, mx, fo);
  if (mode === 1) return rampErr(v, mn, mx);
  if (mode === 2) return rangeFalloff(v, mn, mx, fo);
  if (mode === 3) return clampedStep(v, mn, mx);
  return Math.abs(f(mx - v));
}
const store = (sp, slot, err, wv) => { sp[slot] = wv < -EPS ? f(f(1 - err) * f(-wv)) : f(err * wv); };
// pos: RampErr(v,min,max)*w ; neg: RangeFalloff(v,min,max,falloff)*(-w) ; |w|<=eps: slot untouched
const pr = (sp, slot, wv, v, mn, mx, fo) => {
  if (wv > EPS) sp[slot] = f(rampErr(v, mn, mx) * wv);
  else if (wv < -EPS) sp[slot] = f(rangeFalloff(v, mn, mx, fo) * f(-wv));
};

function getWeight(job, i, ctx, lastWeight) {
  const seq = job.seqs[i], w = seq.w, wb = seq.wb, c = job.control, ci = job.controlI, ei = job.errorInput;
  const sp = job.sp; sp.set(job.sortPoses.subarray(i * SP_N, i * SP_N + SP_N));
  if (wb.filterJumpInput && (!!ci[CI.JumpInput]) !== !!ctx.JumpInput) return 0;
  if (wb.filterShiftInput && (!!ci[CI.ShiftInput]) !== (ctx.ShiftInput > 0)) return 0;
  const tsp = f(job.time - job.poseStartTime);
  if (w[W.FadeInError] > EPS) {
    sp[SP.FadeInError] = f(1 - f(ramp(tsp, c[C.FadeInTimeStart], c[C.FadeInTimeEnd]) * w[W.FadeInError]));
    if (sp[SP.FadeInError] > F_ONE_MINUS) return 0;
  }
  if (w[W.FadeOutError] > EPS) {
    sp[SP.FadeOutError] = f(ramp(tsp, c[C.FadeOutTimeStart], c[C.FadeOutTimeEnd]) * w[W.FadeOutError]);
    if (sp[SP.FadeOutError] > F_ONE_MINUS) return 0;
  }
  // ---- stick inputs
  let turnX = ci[CI.RawTurnInput] ? ctx.RawTurningInput.x : ctx.TurningInput.x;
  let turnZ = ci[CI.RawTurnInput] ? ctx.RawTurningInput.z : ctx.TurningInput.z;
  let boardX = ci[CI.RawBoardInput] ? ctx.BoardControlXRaw : ctx.BoardControlX;
  let boardY = ci[CI.RawBoardInput] ? ctx.BoardControlYRaw : ctx.BoardControlY;
  if (ci[CI.FlickInputRight]) { boardX = ctx.RightStickFlick.x; boardY = ctx.RightStickFlick.y; }
  if (ci[CI.FlickInputLeft]) { turnX = ctx.LeftStickFlick.x; turnZ = ctx.LeftStickFlick.y; }
  if (ci[CI.InverseGoofyBoardY]) boardY = f(boardY * (ctx.IsGoofy ? -1 : 1));
  if (ci[CI.InverseGoofyTurnZ]) turnZ = f(turnZ * (ctx.IsGoofy ? -1 : 1));
  let eTX = inputErr(ci[CI.TurnInputModeX], turnX, c[C.turningInputMin_x], c[C.turningInput_x], ci[CI.TurnInputModeX] === 4 ? c[C.turningInputMin_y] : c[C.turningInput_y], ctx.TurnRadial.x, 4);
  let eTZ = inputErr(ci[CI.TurnInputModeZ], turnZ, c[C.turningInputMin_z], c[C.turningInput_z], c[C.turningInput_y], ctx.TurnRadial.y, 5);
  if (ci[CI.FlickInputLeft] && ctx.LeftStickFalloff < EPS) { eTX = 1; eTZ = 1; }
  let eBX = ci[CI.BoardInputModeX] === 4
    ? Math.abs(f(c[C.boardInput_x] - boardX))     // BUG in game: AngleRangeFalloff result overwritten
    : inputErr(ci[CI.BoardInputModeX], boardX, c[C.boardInputMin_x], c[C.boardInput_x], c[C.boardInput_y], 0, -1);
  let eBZ = inputErr(ci[CI.BoardInputModeZ], boardY, c[C.boardInputMin_z], c[C.boardInput_z], c[C.boardInput_y], ctx.BoardRadial.y, 5);
  if (ci[CI.FlickInputRight] && ctx.RightStickFalloff < EPS) { eBX = 1; eBZ = 1; }
  store(sp, SP.InputTurningErrorX, eTX, w[W.InputTurningErrorX]);
  store(sp, SP.InputTurningErrorZ, eTZ, w[W.InputTurningErrorZ]);
  store(sp, SP.InputBoardErrorX, eBX, w[W.InputBoardErrorX]);
  store(sp, SP.InputBoardErrorZ, eBZ, w[W.InputBoardErrorZ]);

  let wv, r;
  // ---- angles
  wv = w[W.BoardRotationErrorY];
  if (wv > EPS || wv < -EPS) { const fo = rangeFalloff(ctx.boardEulerAngles.y, c[C.TargetBoardYMin], c[C.TargetBoardYMax], c[C.BoardAngleSpan]); sp[SP.BoardRotationErrorY] = wv > EPS ? f(fo * wv) : f(f(fo * wv) + 1); }
  wv = w[W.BoardSpaceErrorY];
  if (wv > EPS || wv < -EPS) {
    const v = seq.IsSwitch ? angleDelta(ctx.BoardSpaceAngle, 180) : ctx.BoardSpaceAngle;
    const fo = rangeFalloff(v, c[C.SpaceBoardYMin], c[C.SpaceBoardYMax], c[C.SpaceBoardAngleSpan]);
    sp[SP.BoardSpaceErrorY] = wv > EPS ? f(fo * wv) : f(f(fo * wv) + 1);
  }
  wv = w[W.RotationError];
  if (wv > EPS || wv < -EPS) { const fo = angleRangeFalloff(ctx.groundRotation360, c[C.CharacterRotationMin], c[C.CharacterRotationMax], c[C.CharacterRotationSpan]); sp[SP.RotationError] = wv > EPS ? f(fo * wv) : f(f(fo * wv) + 1); }
  if ((wv = w[W.SpaceAngleXError]) > 0) sp[SP.SpaceAngleXError] = f(angleRangeFalloff(ctx.groundSpaceAngles.x, c[C.BodyMin_x], c[C.BodyMax_x], c[C.BodyFalloff_x]) * wv);
  if ((wv = w[W.SpaceAngleZError]) > 0) sp[SP.SpaceAngleZError] = f(angleRangeFalloff(ctx.groundSpaceAngles.z, c[C.BodyMin_z], c[C.BodyMax_z], c[C.BodyFalloff_z]) * wv);
  if ((wv = w[W.SpaceAngleYError]) > 0) sp[SP.SpaceAngleYError] = f(angleRangeFalloff(ctx.groundSpaceAngles.y, c[C.BodyMin_y], c[C.BodyMax_y], c[C.BodyFalloff_y]) * wv);
  // ---- generic pos RampErr / neg RangeFalloff terms
  pr(sp, SP.LeanError, w[W.LeanError], ctx.groundLean, c[C.LeanMin], c[C.LeanMax], c[C.LeanFalloff]);
  pr(sp, SP.LegLeanError, w[W.LegLeanError], ctx.Legs.angleRot, c[C.LegLeanMin], c[C.LegLeanMax], c[C.Falloff]);
  pr(sp, SP.TiltError, w[W.TiltError], ctx.groundTilt, c[C.TiltMin], c[C.TiltMax], c[C.TiltFalloff]);
  wv = w[W.PositionError];
  if (wv > EPS) sp[SP.PositionError] = f(rampSigned(ctx.groundHeight, c[C.GroundStretchMin], c[C.GroundStretchMax]) * wv);
  else if (wv < -EPS) sp[SP.PositionError] = f(rangeFalloff(ctx.groundHeight, c[C.GroundStretchMin], c[C.GroundStretchMax], c[C.GroundStretchFalloff]) * f(-wv));
  if (Math.abs(w[W.PositionError]) <= EPS && w[W.StretchError] > EPS)
    sp[SP.StretchError] = f(rangeFalloff(ctx.groundStretch, c[C.GroundStretchMin], c[C.GroundStretchMax], c[C.GroundStretchFalloff]) * w[W.StretchError]);
  pr(sp, SP.BalanceErrorX, w[W.BalanceErrorX], ctx.SpaceBalance.x, c[C.BalanceXMin], c[C.BalanceXMax], c[C.BalanceXFalloff]);
  pr(sp, SP.BalanceErrorZ, w[W.BalanceErrorZ], ctx.SpaceBalance.z, c[C.BalanceZMin], c[C.BalanceZMax], c[C.BalanceZFalloff]);
  pr(sp, SP.ToUp_x, w[W.ToUp_x], ctx.ToUp.x, c[C.ToUpMin_x], c[C.ToUpMax_x], c[C.ToUpFalloff_x]);
  pr(sp, SP.ToUp_y, w[W.ToUp_y], ctx.ToUp.y, c[C.ToUpMin_y], c[C.ToUpMax_y], c[C.ToUpFalloff_y]);
  pr(sp, SP.ToUp_z, w[W.ToUp_z], ctx.ToUp.z, c[C.ToUpMin_z], c[C.ToUpMax_z], c[C.ToUpFalloff_z]);
  if ((wv = w[W.RotationCounter_x]) > EPS) sp[SP.RotationCounter_x] = f((rampErr(ctx.RotationCounter.x, c[C.RotationCounterMin_x], c[C.RotationCounterMax_x])) * wv);
  if ((wv = w[W.RotationCounter_y]) > EPS) sp[SP.RotationCounter_y] = f((rampErr(ctx.RotationCounter.y, c[C.RotationCounterMin_y], c[C.RotationCounterMax_y])) * wv);
  if ((wv = w[W.RotationCounter_z]) > EPS) sp[SP.RotationCounter_z] = f((rampErr(ctx.RotationCounter.z, c[C.RotationCounterMin_z], c[C.RotationCounterMax_z])) * wv);
  if ((wv = w[W.CompressionError]) > EPS) sp[SP.CompressionError] = f((c[C.TargetCompress] > 0.5 ? rampErr(ctx.Compression, 0, 1) : rampErr(ctx.Compression, 1, 0)) * wv);
  if ((wv = w[W.TargetLeanError]) > EPS) sp[SP.TargetLeanError] = f((rangeFalloff(ctx.targetLean, c[C.LeanMin], c[C.LeanMax], 90)) * wv);
  if ((wv = w[W.BoardStrengthError]) > EPS) sp[SP.BoardStrengthError] = f((rampSigned(ctx.boardStrength, c[C.GroundStrengthMin], c[C.GroundStrengthMax])) * wv);
  if ((wv = w[W.HandStrengthError]) > EPS) sp[SP.HandStrengthError] = f((rampSigned(ctx.handStrength, c[C.HandStrengthMin], c[C.HandStrengthMax])) * wv);
  wv = w[W.VerticalAlignError];
  r = rampSigned(ctx.verticalAlign, c[C.VerticalAlignOffset], 1);
  sp[SP.VerticalAlignError] = wv >= 0 ? f(r * wv) : f(1 - r);
  wv = w[W.RideProgressError];
  if (wv > EPS) sp[SP.RideProgressError] = f(f(1 - ctx.rideProgress) * wv);
  else if (wv < -EPS) sp[SP.RideProgressError] = f(ctx.rideProgress * f(-wv));
  sp[SP.SpeedProgressError] = fmax(f(ctx.speedProgress * w[W.LowSpeedProgressError]), f(f(1 - ctx.speedProgress) * w[W.SpeedProgressError]));
  if ((wv = w[W.UpsideDownError]) > EPS) sp[SP.UpsideDownError] = f((rampErr(ctx.characterAxis.y, c[C.UpsideDownError_x], c[C.UpsideDownError_y])) * wv);
  if ((wv = w[W.BodyAlignError_x]) > EPS) sp[SP.BodyAlignError_x] = f((rampErr(ctx.BodyAlign.x, c[C.BodyAlignMin_x], c[C.BodyAlignMax_x])) * wv);
  if ((wv = w[W.BodyAlignError_y]) > EPS) sp[SP.BodyAlignError_y] = f((rampErr(ctx.BodyAlign.y, c[C.BodyAlignMin_y], c[C.BodyAlignMax_y])) * wv);
  pr(sp, SP.BodyAlignError_z, w[W.BodyAlignError_z], ctx.BodyAlign.z, c[C.BodyAlignMin_z], c[C.BodyAlignMax_z], c[C.Falloff]);
  pr(sp, SP.VelocityError_x, w[W.VelocityError_x], ctx.groundVelocity.x, c[C.GroundVelocityMin_x], c[C.GroundVelocityMax_x], c[C.Falloff]);
  if ((wv = w[W.VelocityError_y]) > EPS) sp[SP.VelocityError_y] = f((rampErr(ctx.groundVelocity.y, c[C.GroundVelocityMin_y], c[C.GroundVelocityMax_y])) * wv);
  pr(sp, SP.VelocityError_z, w[W.VelocityError_z], ctx.groundVelocity.z, c[C.GroundVelocityMin_z], c[C.GroundVelocityMax_z], c[C.Falloff]);
  pr(sp, SP.AngularVelocityError_x, w[W.AngularVelocityError_x], ctx.TiltVelocity, c[C.GroundAngularVelocityMinV_x], c[C.GroundAngularVelocityMaxV_x], c[C.Falloff]);
  pr(sp, SP.AngularVelocityError_y, w[W.AngularVelocityError_y], ctx.groundAngularVelocity.y, c[C.GroundAngularVelocityMinV_y], c[C.GroundAngularVelocityMaxV_y], c[C.Falloff]);
  pr(sp, SP.AngularVelocityError_z, w[W.AngularVelocityError_z], ctx.LeanVelocity, c[C.GroundAngularVelocityMinV_z], c[C.GroundAngularVelocityMaxV_z], c[C.Falloff]);
  wv = w[W.UnbalanceError];
  if (wv > EPS) sp[SP.UnbalanceError] = f(rampErr(ctx.unbalance, 0, 1) * wv);
  else if (wv < -EPS) sp[SP.UnbalanceError] = f(rampErr(ctx.unbalance, 1, 0) * f(-wv));
  if ((wv = w[W.TargetMOIStrengthX]) > EPS) sp[SP.TargetMOIStrengthX] = f((rampErr(ctx.targetMOI.x, c[C.MinMOITarget_x], c[C.MaxMOITarget_x])) * wv);
  if ((wv = w[W.TargetMOIStrengthY]) > EPS) sp[SP.TargetMOIStrengthY] = f((rampErr(ctx.targetMOI.y, c[C.MinMOITarget_y], c[C.MaxMOITarget_y])) * wv);
  if ((wv = w[W.TargetMOIStrengthZ]) > EPS) sp[SP.TargetMOIStrengthZ] = f((rampErr(ctx.targetMOI.z, c[C.MinMOITarget_z], c[C.MaxMOITarget_z])) * wv);
  if ((wv = w[W.OneFootError]) > EPS) sp[SP.OneFootError] = f((rampErr(ctx.OneFootStrength, c[C.OneFootMin], c[C.OneFootMax])) * wv);
  if ((wv = w[W.MaterialControlError]) > EPS) sp[SP.MaterialControlError] = f((rampErr(ctx.materialControl, c[C.MaterialControlMin], c[C.MaterialControlMax])) * wv);
  if ((wv = w[W.ProgressFeedbackError]) > EPS) sp[SP.ProgressFeedbackError] = f((rampErr(ctx.ProgressFeedback, c[C.ProgressFeedback_x], c[C.ProgressFeedback_y])) * wv);
  if ((wv = w[W.RestoreFeedbackError]) > EPS) sp[SP.RestoreFeedbackError] = f((rampErr(ctx.RestoreFeedback, c[C.RestoreFeedback_x], c[C.RestoreFeedback_y])) * wv);
  if ((wv = w[W.CrashFeedbackError]) > EPS) sp[SP.CrashFeedbackError] = f((rampErr(ctx.CrashFeedback, c[C.CrashFeedback_x], c[C.CrashFeedback_y])) * wv);
  if ((wv = w[W.CutFeedbackError]) > EPS) sp[SP.CutFeedbackError] = f((rampErr(ctx.CutFeedback, c[C.CutFeedback_x], c[C.CutFeedback_y])) * wv);
  if ((wv = w[W.Custom01Error]) > EPS) sp[SP.Custom01Error] = f((rampErr(ei.Custom01, c[C.CustomError01_x], c[C.CustomError01_y])) * wv);
  if ((wv = w[W.Custom02Error]) > EPS) sp[SP.Custom02Error] = f((rampErr(ei.Custom02, c[C.CustomError02_x], c[C.CustomError02_y])) * wv);
  if ((wv = w[W.Custom03Error]) > EPS) sp[SP.Custom03Error] = f((rampErr(ei.Custom03, c[C.CustomError03_x], c[C.CustomError03_y])) * wv);
  if ((wv = w[W.Custom04Error]) > EPS) sp[SP.Custom04Error] = f((rampErr(ei.Custom04, c[C.CustomError04_x], c[C.CustomError04_y])) * wv);
  if ((wv = w[W.Custom05Error]) > EPS) sp[SP.Custom05Error] = f((rampErr(ei.Custom05, c[C.CustomError05_x], c[C.CustomError05_y])) * wv);
  // ---- state / selector / oscillators
  if (wb.State0) sp[SP.StateError] = (ei.State1 || ei.State2) ? 1 : 0;
  if (wb.State1 && wb.State2) sp[SP.StateError] = (ei.State1 && ei.State2) ? 0 : 1;
  else { if (wb.State1) sp[SP.StateError] = ei.State1 ? 0 : 1; if (wb.State2) sp[SP.StateError] = ei.State2 ? 0 : 1; }
  if ((wv = w[W.SelectorError]) > EPS) sp[SP.SelectorError] = (Math.trunc(c[C.Selector]) !== (ei.Selector | 0)) ? wv : 0;
  if ((wv = w[W.RandomOscilatorError]) > EPS) sp[SP.RandomOscilatorError] = f(wv * job.timings.Random);
  if ((wv = w[W.SlowOscilatorError]) > EPS) sp[SP.RandomOscilatorError] = f(wv * job.timings.Slow);
  if ((wv = w[W.FastOscilatorError]) > EPS) sp[SP.RandomOscilatorError] = f(wv * job.timings.Fast);
  // ---- combine + rate limit
  let Wt = getMaxWeight(sp);
  if (wb.Error) Wt = f(Wt * c[C.Error]);
  let d = f(Wt - lastWeight);
  const mdw = c[C.MaxDeltaWeight];
  if (mdw > EPS) { const m = f(mdw * job.deltaTime); d = clamp(d, f(-m), m); }
  Wt = f(d + lastWeight);
  sp[SP.Weight] = Wt;
  job.sortPoses.set(sp, i * SP_N);
  return Wt;
}

// ---------------------------------------------------------------- Execute(i) without pose interpolation [code]
function execute(job, i, ctx) {
  const seq = job.seqs[i];
  let filtered = false;
  if (seq.IsSwitch) filtered = !ctx.IsSwitch;
  if (seq.IsRegular) filtered = ctx.IsSwitch || filtered;
  if (seq.OnlyInRegular && ctx.IsGoofy) filtered = true;
  if (seq.OnlyInGoofy && !ctx.IsGoofy) filtered = true;
  const td = seq.td;
  if (job.InitializeTime && seq.TimeInitializationMode !== 15) {
    job.weights[i] = 0;
    job.times[i] = updateSequenceTime(job, seq, 0, td, seq.TimeInitializationMode, 0, job.times[i], false, false, false, seq.InvertTime, ctx);
  }
  if (!seq.ManualTime)
    job.times[i] = updateSequenceTime(job, seq, job.weights[i], td, seq.TimeMode, seq.AdvanceMode, job.times[i], seq.ClampDeltaTime, true, seq.Loop, seq.InvertTime, ctx);
  const phase = job.times[i];
  blendControls(job, phase, seq.controlStart, seq.controlCount);
  const tw = seq.w[W.TotalWeight];
  let weight;
  if (filtered) weight = 0;
  else if (!seq.ManualWeight) weight = f(getWeight(job, i, ctx, job.weights[i]) * tw);
  else weight = f(tw * job.weights[i]);
  if (job.OnlyRenderAllBlends && seq.firstPoseBlendMode !== 0) weight = 0;
  job.weights[i] = weight;
  // weight > 0 -> game interpolates poses[i] here (getBlendTargets + RTPose.Lerp [+ ApplyProcedural]); out of scope.
}

export function step(job, ctx) { for (let i = 0; i < job.n; i++) execute(job, i, ctx); }

export function topWeights(job, k = 10) {
  const idx = [...job.weights.keys()].filter((i) => job.weights[i] > 0).sort((a, b) => job.weights[b] - job.weights[a]);
  return idx.slice(0, k).map((i) => ({ seq: job.seqs[i].name, layer: job.seqs[i].layer, w: +job.weights[i].toFixed(4), t: +job.times[i].toFixed(4) }));
}

// ---------------------------------------------------------------- packing (tools/shredders/gen_shredAirLib.mjs) and layouts
/** The control and weight layouts (key lists) the packed library was made with. */
export function layoutKeys() { return { CF: CF_KEYS, CI: CI_KEYS, W: W_KEYS }; }
/** Set the layouts from a packed library's key lists (before makeJob). */
export function setLayoutKeys(k) {
  C = {}; CI = {}; CF_KEYS = k.CF; CI_KEYS = k.CI; W_KEYS = k.W; W = {};
  CF_KEYS.forEach(([a, c], i) => { C[c ? a + '_' + c : a] = i; });
  CI_KEYS.forEach((a, i) => { CI[a] = i; });
  W_KEYS.forEach(([a, c], i) => { W[c ? a + '_' + c : a] = i; });
  NCF = CF_KEYS.length; NCI = CI_KEYS.length; NW = W_KEYS.length;
}
/** Index of a control key (e.g. 'Selector', 'Weight_x') in the float controls, for the blend. */
export const controlIndex = (k) => C[k];
