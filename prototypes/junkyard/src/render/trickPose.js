// The shown trick rotation (FABLE-ANIM-ASSESSMENT.md 2.1, 2.2): a filter over the simulation's rotation. The sim
// stays the truth for scoring and timing (its yaw, pitch, progress and tilt are untouched); this decides what is
// drawn. Pure: no three.js, no DOM.
//
//   const tp = createTrickPose();
//   tp.update(dt, { yaw, pitch, active, sign, target, progress, hold, airLeft, mode, switch, snap, rdt })  // each drawn frame
//     hold         the sim is holding a flick trick (it may still go bigger)
//     yaw, pitch   the sim's rotation (radians, cumulative over the air), interpolated like the position
//     snap         the sim's landing residuals ({ yaw, pitch }) on the first frame on the ground, else ignored
//     lip          optional, pipe plan P4: the lip stall or handplant in progress ({ kind, side }), else null
//     rdt          optional: the real frame time (dt is the animation's: slowed by hang time). The follow runs in steps
//                  of REF_DT of real time (see "Frame rate" below); without it dt is taken as real
//   -> { q: [x, y, z, w], omega, alpha, corkC, phiYaw, phiPitch, forced, residual, spinning }
//
// - The shown angle chases the sim's per axis: a critically damped follow of the sim's angle and rate
//   (time constant LAG), its acceleration limited to ACC_MAX, so a trick winds up over about 8 frames instead of 2
//   and a change of pace (a hold going bigger) eases in.
// - Ease-out tail: once the sim's trick is done the last of the turn slows over up to TAIL_MAX (it ends
//   LAND_MARGIN before touchdown when it can).
// - Must-finish: the rate never falls below what reaches the sim's angle before touchdown, and never passes it.
// - Corks and rodeos turn about one axis tilted by corkC (CORK_AXIS while the cork turns, damped over CORK_DAMP):
//   Q = Rz(c) Ry(-yaw) Rz(-c) Rx(pitch) Ry(switch ? PI : 0). At each full turn the figure is upright whatever c is;
//   a change of target only moves c's goal, so nothing jumps.
// - Landing: the shown residual (shown angle against the flat pose the sim snapped to) springs to zero from the
//   rate it had (critically damped, settling in about SNAP_TIME, acceleration at most ACC_LAND).
// - Frame rate (rider jank J11): the follow is an explicit step, so its numbers depend on the step: against the angle
//   the sim has now, the shown angle is one step behind, and the shown rate settles (1 + step / 2 LAG) above the sim's
//   (9% at 60 frames a second, 18% at 30, 5% at 120). The animator's tuck, the trick layer's open and the head read
//   that rate, so the body differed with the frame rate. The step is now REF_DT of real time whatever the frame: a
//   longer frame is taken in equal steps of at most REF_DT with the sim's angle moving through it, a shorter one aims
//   the same REF_DT ahead of the sim's angle. At 60 frames a second nothing changes, bit for bit.
// - Handplant (pipe plan P4, clip C9): the figure rolls over the lip about the travel axis, PLANT_ROLL toward the
//   wall's side (lip.side), in over PLANT_IN and back over PLANT_OUT. Drawn only: the sim's angles are untouched.
import { qaxis, qmul, qinv } from '../vendor/apex/ik.js';
/** ?air=shred touchdown [ours: their land job (8064) is not ported]: the body's last air turn eases into the ground
 * pose's over SHRED_LAND s by the shortest arc, never a jump */
const SHRED_LAND = 0.3;
/** q = slerp(identity, r, w), shortest arc */
function qpow(r, w, o) {
  let x = r[0], y = r[1], z = r[2], ww = r[3];
  if (ww < 0) { x = -x; y = -y; z = -z; ww = -ww; }
  const a = Math.acos(Math.min(1, ww)), sa = Math.sin(a);
  if (sa < 1e-6) { o[0] = 0; o[1] = 0; o[2] = 0; o[3] = 1; return o; }
  const k = Math.sin(w * a) / sa;
  o[0] = x * k; o[1] = y * k; o[2] = z * k; o[3] = Math.cos(w * a); return o;
}

// (Shredders pace) their air turn is angular momentum over the body's moment of inertia, w = L / I, I set by the pose
// (animation/raw/poseanim: JumpCommon and JumpPoseData, the MOI of each pose, x flip, y spin, z roll): the take-off pose
// StartJump, the tucked FlipInput within about 0.2 s (the air clip folds the knees in 0.2 s), and AutoLandStraight over the
// last MinMaxTimeToLand.x = 0.5 s (JumpSettings). L stays, so the turn starts slower, speeds up in the tuck and slows as the
// body opens for the landing. pace(axis, u, T): the share of the turn done when the sim (even pace) has done u of it
export const SHRED_MOI = {
  x: { start: 8.17, tuck: 5.10, land: 12.72 },
  y: { start: 3.72, tuck: 4.10, land: 4.11 },
  z: { start: 9.22, tuck: 5.10, land: 11.93 },
};
const SHRED_TUCK_T = 0.2, SHRED_LAND_T = 0.5, PACE_N = 48;
const paceCache = new Map();
function paceTable(axis, T) {
  const key = axis + Math.round(T * 50);
  let tab = paceCache.get(key);
  if (tab) return tab;
  const m = SHRED_MOI[axis], Tq = Math.round(T * 50) / 50, Lt = Math.min(SHRED_LAND_T, 0.4 * Tq);
  const sm = (x) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
  const I = (t) => t > Tq - Lt ? m.tuck + (m.land - m.tuck) * sm((t - (Tq - Lt)) / Lt) : m.start + (m.tuck - m.start) * sm(t / SHRED_TUCK_T);
  tab = new Float64Array(PACE_N + 1);
  for (let i = 1; i <= PACE_N; i++) { const t = Tq * (i - 0.5) / PACE_N; tab[i] = tab[i - 1] + 1 / I(t); }
  for (let i = 1; i <= PACE_N; i++) tab[i] /= tab[PACE_N];
  if (paceCache.size > 512) paceCache.clear();
  paceCache.set(key, tab);
  return tab;
}
export function shredPace(axis, u, T) {
  if (!(T > 0.05)) return u;
  const c = Math.min(1, Math.max(0, u)), tab = paceTable(axis, T), x = c * PACE_N, i = Math.min(PACE_N - 1, Math.floor(x));
  return tab[i] + (tab[i + 1] - tab[i]) * (x - i);
}

const DEG = Math.PI / 180;
const PI = Math.PI;
export const TRICK_POSE = {
  ACC_MAX: 5000 * DEG, // rad/s2, the most the shown rate changes (the plan's "about 6000": 5000 keeps a cork's
  // change of turn per frame under 2 deg while its axis still tilts in)
  LAG: 0.09, // s, catch-up time constant
  TAIL_MAX: 0.35, // s, longest ease-out of the last turn
  TAIL_MIN: 0.08, // s, shortest
  OMEGA_FLOOR: 120 * DEG, // rad/s, slowest finishing rate
  TAIL_DECEL: 3000 * DEG, // rad/s2: the turn slows into its end at most this hard, so it eases out (about 0.25 s from a fast spin)
  FORCE_WITHIN: 0.5, // s of air left: while the sim still turns, must-finish only looks this close to touchdown
  LAND_MARGIN: 0.15, // s, the shown turn ends this long before touchdown when it can
  SNAP_TIME: 0.18, // s, landing unwind (a critically damped spring that settles in about this time)
  ACC_LAND: 20000 * DEG, // rad/s2, the landing unwind's largest acceleration (an unfinished spin turns back)
  CORK_AXIS: 35 * DEG, // axis tilt on the turns that stay off axis (body 70 deg off at their half turn)
  // flashier tricks (PLAN.md 1.1): a real cork goes upside down. From a 720 the axis tilts CORK_INVERT, so at each later half turn the
  // body is about 2 x CORK_INVERT off (head below the board): a cork 720 inverts once, a 1080 twice (DOUBLE CORK, named in sim/tricks.js).
  // A 360 stays on CORK_AXIS, a 540 lays over on CORK_SIDE. ?cork=flat keeps the old 35 deg on every cork.
  CORK_INVERT: 66 * DEG,
  CORK_SIDE: 55 * DEG, // a 540: laid well over on its side
  CORK_DAMP: 0.24, // s, axis tilt smoothing (half way in this time)
  CORK_LEVEL_WITHIN: 300 * DEG, // level the axis over the last part of an odd half-turn target or an inverting cork (was 120: the bigger tilt needs longer)
  CORK_LEVEL_AIR: 0.7, // s of air left: level the axis (was 0.3; the inverting cork lands upright, jank J1all)
  // Shredders rebuild: a cork or rodeo with its own flip count (sim TRICK.CORK_FLIPS, s.flips) turns the figure over that many times
  // about its own side axis (fully upside down each time) while the spin turns, ending with it; the axis keeps a lean of CORK_FLIP_AXIS
  CORK_FLIP_AXIS: 10 * DEG,
  CORK_FLIP_LAG: 0.06, CORK_FLIP_RATE: 600 * DEG, CORK_FLIP_DONE: 0.3, ROLL_SIGN: 1, SHRED_PACE: true, // s, the flip follows the spin's progress with this time constant (a hold that adds flips eases in)
  PLANT_ROLL: 150 * DEG, // the handplant's roll over the lip (the wall ride's own lean gives the rest)
  PLANT_IN: 0.22, PLANT_OUT: 0.4, // s, critically damped, 80% there in about this
  REF_DT: 1 / 60, // s of real time: the follow's reference step (the frame the numbers above were tuned at)
  REF_TOL: 0.35, // a frame up to this share over REF_DT is still one step (a 60 Hz screen's frames are never exactly even)
};

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('cork') === 'flat') TRICK_POSE.CORK_INVERT = 0;

export function createTrickPose(C = TRICK_POSE) {
  const ax = () => ({ phi: 0, om: 0, S: 0, Sprev: null, res: 0 });
  const Y = ax(), P = ax(), K = ax(); // K: a cork's own flips (Shredders rebuild)
  let kMem = null, rollMix = 0; // rollMix: 1 while the flips are somersaults about the board's length (WILDCAT, TAMEDOG)
  let c = 0, cV = 0, wasAir = false, t = 0, omPrev = 0, plant = 0, plantV = 0, plantSide = 1;
  const out = { q: [0, 0, 0, 1], omega: 0, alpha: 0, corkC: 0, phiYaw: 0, phiPitch: 0, forced: false, residual: 0, spinning: false, plant: 0 };
  const _a = [0, 0, 0, 1], _b = [0, 0, 0, 1];
  const shredQ = [0, 0, 0, 1], landR = [0, 0, 0, 1]; let shredWas = false, landT = -1; // ?air=shred touchdown

  /**
   * One axis in the air: follow the sim's angle S (rate omSim) toward its end. `n`: the equal steps the frame is taken
   * in (the sim's angle moving through them); `lead`: the share of the frame's turn the follow aims ahead by (a frame
   * shorter than REF_DT; 0 at REF_DT and in a longer frame's steps).
   */
  function air(A, S, turning, airLeft, dt, remSim = 0, decel = C.TAIL_DECEL, n = 1, lead = 0) {
    const S0 = A.Sprev;
    const omSim = S0 === null || dt <= 0 ? 0 : (S - S0) / dt;
    A.Sprev = S;
    if (dt <= 0) return false;
    const h = dt / n;
    let forced = false;
    for (let j = 1; j <= n; j++) {
      const Sj = n === 1 || S0 === null ? S : S0 + (S - S0) * (j / n), left = airLeft + (n - j) * h;
      const e = Sj - A.phi;
      let acc;
      if (turning) {
        const w = 1 / C.LAG;
        acc = w * w * (e + omSim * dt * lead) + 2 * w * (omSim - A.om);
      } else {
        const T = clamp(left - C.LAND_MARGIN, C.TAIL_MIN, C.TAIL_MAX);
        // (and never slower than the TAIL_DECEL stop curve from the rate it has: the turn keeps braking evenly into
        // its end instead of dropping to the floor rate when the sim's trick finishes)
        const curve = Math.sign(A.om) === Math.sign(e) ? Math.min(Math.abs(A.om), Math.sqrt(2 * decel * Math.abs(e))) : 0;
        let want = Math.abs(e) < 1e-5 ? 0 : Math.sign(e) * Math.max(C.OMEGA_FLOOR, Math.abs(e) / T, curve);
        const stop = Math.sqrt(2 * C.ACC_MAX * 0.9 * Math.abs(e)); // so it can still stop at S
        want = clamp(want, -stop, stop);
        acc = (want - A.om) / h;
      }
      A.om += clamp(acc, -C.ACC_MAX, C.ACC_MAX) * h;
      // ease out into the trick's end: never faster than stops there at TAIL_DECEL (the sim's own turn stops dead)
      // (the whole turn left: to the sim's angle at the frame's end, and the sim's own from there)
      const rem = (n === 1 ? e : S - A.phi) + remSim;
      // (the rate from which braking at `decel` frame by frame stops exactly there: v dt + v^2 / 2a <= rem)
      if (Math.sign(A.om) === Math.sign(rem)) { const cap = decel * (Math.sqrt(h * h + 2 * Math.abs(rem) / decel) - h); if (Math.abs(A.om) > cap) A.om = Math.sign(rem) * cap; }
      // must finish: never further from the sim at touchdown than the sim is from flat
      // (the whole turn left, the sim's included: the average rate that ends it before touchdown)
      const need = Math.abs(rem) / Math.max(left - 0.03, 0.02);
      const toward = Math.sign(A.om) === Math.sign(rem) ? Math.abs(A.om) : 0;
      if ((!turning || left < C.FORCE_WITHIN) && Math.abs(rem) > 1e-4 && need > 0.2 && need > toward) { A.om = Math.sign(rem) * need; forced = true; }
      const next = A.phi + A.om * h;
      if ((Sj - next) * e < 0 || (Math.abs(e) < 1e-9 && !turning)) { A.phi = Sj; if (!turning) A.om = 0; } else A.phi = next;
    }
    return forced;
  }
  /** One axis on the ground: the residual springs to zero from the rate it had. */
  function ground(A, dt) {
    const w = 4.7 / C.SNAP_TIME;
    const acc = clamp(-w * w * A.phi - 2 * w * A.om, -C.ACC_LAND, C.ACC_LAND);
    A.om += acc * dt;
    A.phi += A.om * dt;
    if (Math.abs(A.phi) < 1e-5 && Math.abs(A.om) < 1e-3) { A.phi = 0; A.om = 0; }
  }

  return {
    state: { Y, P, K },
    reset() { K.phi = K.om = 0; kMem = null; rollMix = 0; Y.phi = Y.om = P.phi = P.om = 0; Y.Sprev = P.Sprev = null; c = cV = 0; plant = plantV = 0; },
    update(dt, s) {
      t += dt;
      const inAir = s.mode === 'AIR';
      const airLeft = s.airLeft ?? 1;
      let forced = false;
      // the reference step (J11): n equal steps of at most REF_DT of real time; a shorter frame leads by the rest
      const rdt = s.rdt > 0 ? s.rdt : dt;
      const n = rdt > 0 ? Math.max(1, Math.ceil(rdt / C.REF_DT - C.REF_TOL)) : 1, h = dt / n;
      const lead = rdt > 0 ? Math.max(0, C.REF_DT / rdt - 1 / n) : 0;
      if (inAir && s.shred) {
        // ?air=shred: the body is the sim's rigid body (Shredders' air physics), shown as it is: no filter of ours. The
        // filter's angles follow the sim's so the touchdown's unwind starts from where the body is
        const q = out.q, sq = s.shred.q;
        q[0] = sq[0]; q[1] = sq[1]; q[2] = sq[2]; q[3] = sq[3];
        shredQ[0] = sq[0]; shredQ[1] = sq[1]; shredQ[2] = sq[2]; shredQ[3] = sq[3]; shredWas = true; landT = -1;
        Y.phi = Y.S = s.yaw; P.phi = P.S = s.pitch; Y.om = P.om = K.om = 0; K.phi = 0; kMem = null; rollMix = 0; c = cV = 0;
        Y.Sprev = P.Sprev = null; wasAir = true;
        out.omega = s.shred.omega; out.alpha = 0; out.corkC = 0; out.phiYaw = s.yaw; out.phiPitch = s.pitch;
        out.forced = false; out.residual = 0; out.plant = 0; out.spinning = s.shred.omega > 57;
        return out;
      }
      if (inAir) {
        if (!wasAir) {
          // take-off: the sim's angle starts at 0 (flat); what is left of a landing unwind carries on from there
          Y.Sprev = P.Sprev = null;
          kMem = null; K.phi -= Math.round(K.phi / (2 * PI)) * 2 * PI;
          rollMix = 0;
        }
        // a flip's axis is set as it starts (the figure is upright then, so the change of axis shows nothing)
        if (s.active === 'flip' && Math.abs(P.phi - Math.round(P.phi / (2 * PI)) * 2 * PI) < 0.05) rollMix = s.roll ? 1 : 0;
        const yawTurn = s.active && s.active !== 'flip' && s.active !== 'shifty';
        const pitchTurn = s.active === 'flip';
        // a jump the filter cannot follow (a respawn, a tool's fast-forward): show the sim's angle
        if (Math.abs(s.yaw - Y.phi) > 2 * PI || Math.abs(s.pitch - P.phi) > 2 * PI) { Y.phi = s.yaw; P.phi = s.pitch; Y.om = P.om = 0; Y.Sprev = P.Sprev = null; }
        let remSim = (s.sign || 0) * Math.max(0, (s.target || 0) - (s.progress || 0));
        // (spin-speed fix) a flick waiting to follow on: the turn carries on into it, so it does not ease out first
        if (s.queued && yawTurn) remSim += (s.sign || 0) * PI;
        // while the hold may still add a half turn the end is not known: brake late (ACC_MAX), not early
        const decel = s.hold || airLeft < C.TAIL_MAX ? C.ACC_MAX : C.TAIL_DECEL;
        // (Shredders pace) the shown turn runs on their MOI pace (shredPace), the sim's even pace mapped onto it; the end is the same
        let yawS = s.yaw, pitchS = s.pitch;
        if (C.SHRED_PACE && s.active && s.target > 0 && s.dur > 0) {
          const u = (s.progress || 0) / s.target, sg = s.sign || 0;
          if (yawTurn) yawS = s.yaw + sg * s.target * (shredPace('y', u, s.dur) - u);
          if (pitchTurn) pitchS = s.pitch + sg * s.target * (shredPace(s.roll ? 'z' : 'x', u, s.dur) - u);
        }
        forced = air(Y, yawS, yawTurn, airLeft, dt, yawTurn ? remSim : 0, decel, n, lead) | air(P, pitchS, pitchTurn, airLeft, dt, pitchTurn ? remSim : 0, decel, n, lead);
        Y.S = s.yaw; P.S = s.pitch; // (the sim's own angles: the touchdown snap works from them)
        // a cork's own flips: from where the figure is (Fa at the shown yaw ya) to its end (Fend at the spin's end yEnd), in step with the
        // shown spin; a change of either end (a hold that grows the spin or adds a flip) starts again from where the figure is, so nothing jumps
        if ((s.active === 'cork' || s.active === 'rodeo') && s.flips > 0 && s.target > 0) {
          const sg = s.sign || 1, from = s.corkFrom || 0, yS = s.yaw - sg * ((s.progress || 0) - from);
          const yEnd = yS + sg * (s.target - from);
          if (!kMem || Math.abs(kMem.yS - yS) > 1.0) kMem = { yS, F0: Math.round(K.phi / (2 * PI)) * 2 * PI, yEnd: null, Fend: null };
          const Fend = kMem.F0 + (s.active === 'cork' ? -1 : 1) * s.flips * 2 * PI;
          if (kMem.yEnd === null || Math.abs(kMem.yEnd - yEnd) > 0.1 || kMem.Fend !== Fend) { kMem.yEnd = yEnd; kMem.Fend = Fend; kMem.ya = Y.phi; kMem.Fa = K.phi; kMem.gPrev = kMem.gPrev0 = null; kMem.ua = null; }
        }
        if (kMem && dt > 0) {
          // (Shredders pace) the flips on their x MOI pace over the cork's own turn, from where the last re-plan left them
          let u;
          if (C.SHRED_PACE && s.dur > 0 && s.target > 0 && (s.active === 'cork' || s.active === 'rodeo')) {
            const from = s.corkFrom || 0, w = shredPace('x', ((s.progress || 0) - from) / Math.max(1e-6, s.target - from), s.dur * (s.target - from) / s.target);
            if (kMem.ua == null) kMem.ua = w;
            u = kMem.ua >= 1 - 1e-6 ? 1 : clamp((w - kMem.ua) / (1 - kMem.ua), 0, 1);
          } else { const span = kMem.yEnd - kMem.ya; u = Math.abs(span) > 1e-6 ? clamp((Y.phi - kMem.ya) / span, 0, 1) : 1; }
          // the goal moves at most CORK_FLIP_RATE (a short spin with three flips planned would whip them over; its hold
          // usually grows it): the flips may finish a little after the spin
          const want = kMem.Fa + (kMem.Fend - kMem.Fa) * u;
          // ... but never so slow that the flips are not round before the landing (CORK_FLIP_DONE s ahead of it)
          const lim = Math.max(C.CORK_FLIP_RATE, Math.abs(kMem.Fend - (kMem.g ?? K.phi)) / Math.max(airLeft - C.CORK_FLIP_DONE, 0.05)) * dt;
          if (kMem.g == null) kMem.g = K.phi;
          kMem.g += clamp(want - kMem.g, -lim, lim);
          const goalF = kMem.g;
          // a critically damped follow of the goal and its rate, its acceleration at most ACC_MAX (as the other axes)
          const gRate = kMem.gPrev == null ? 0 : (goalF - kMem.gPrev) / dt;
          kMem.gPrev = goalF;
          const w = 1 / C.CORK_FLIP_LAG;
          const g0 = kMem.gPrev0 == null ? goalF : kMem.gPrev0;
          kMem.gPrev0 = goalF;
          for (let j = 0; j < n; j++) {
            const gj = g0 + (goalF - g0) * (j + 1) / n; // the goal in even steps over the frame, so 30 and 120 fps follow one path (J11)
            const acc = clamp(w * w * (gj - K.phi) + 2 * w * (gRate - K.om), -C.ACC_MAX, C.ACC_MAX);
            K.om += acc * h;
            // the flips turn one way only and brake into their end (as the other axes), so the figure does not swing back
            // past it: a turn that reverses reads as a wobble, and flips the shown turn's sign (the arms' lead) at the end
            const dirF = Math.sign(kMem.Fend - kMem.F0), rem = (kMem.Fend - K.phi) * dirF;
            const dc = 0.7 * C.ACC_MAX;
            K.om = dirF * clamp(K.om * dirF, 0, dc * (Math.sqrt(h * h + 2 * Math.max(0, rem) / dc) - h));
            K.phi += K.om * h;
          }
        }
      } else {
        if (wasAir) {
          // touchdown: the flat pose the sim snapped to is its last angle less the snap's residual; the shown
          // angle becomes a residual against it (switch changes with odd half turns, so the drawn figure is
          // continuous)
          const sy = s.snap ? s.snap.yaw : 0, sp = s.snap ? s.snap.pitch : 0;
          const flatY = Math.round((Y.S - sy) / PI) * PI, flatP = Math.round((P.S - sp) / (2 * PI)) * 2 * PI;
          Y.phi -= flatY; P.phi -= flatP;
          K.phi -= Math.round(K.phi / (2 * PI)) * 2 * PI; kMem = null;
          if (Math.abs(Y.phi) > PI) Y.phi = 0;
          if (Math.abs(P.phi) > PI) P.phi = 0;
        }
        if (dt > 0) for (let j = 0; j < n; j++) { ground(Y, h); ground(P, h); ground(K, h); }
      }
      wasAir = inAir;
      // the cork axis
      let goal = 0;
      if (inAir && (s.active === 'cork' || s.active === 'rodeo')) {
        const halves = Math.round((s.target || 0) / PI), rem = (s.target || 0) - (s.progress || 0);
        // (the body is upside down only at a turn's half, yaw = PI mod 2 PI; the axis needs about 0.35 s to tilt in, so a 540's one half
        // comes too soon: it lays over on CORK_SIDE instead. From a 720 the axis tilts in from the start and every later half inverts)
        const own = s.flips > 0; // (Shredders rebuild: the cork's own flips turn it over; the axis only leans)
        const inverts = !own && C.CORK_INVERT > C.CORK_AXIS && halves >= 4;
        goal = (s.active === 'cork' ? 1 : -1) * (own ? C.CORK_FLIP_AXIS : inverts ? C.CORK_INVERT : halves === 3 && C.CORK_INVERT > C.CORK_AXIS ? C.CORK_SIDE : C.CORK_AXIS);
        if ((halves % 2 === 1 || inverts) && rem < C.CORK_LEVEL_WITHIN) goal *= clamp(rem / C.CORK_LEVEL_WITHIN, 0, 1);
        if (airLeft < C.CORK_LEVEL_AIR) goal = 0;
      }
      if (dt > 0) {
        const w = 1.68 / C.CORK_DAMP;
        for (let j = 0; j < n; j++) { cV += (w * w * (goal - c) - 2 * w * cV) * h; c += cV * h; }
      }
      // the handplant's roll (a critically damped spring toward PLANT_ROLL while planted)
      const planted = !!(s.lip && s.lip.kind === 'plant');
      if (planted) plantSide = s.lip.side < 0 ? -1 : 1;
      if (dt > 0) {
        const T = planted ? C.PLANT_IN : C.PLANT_OUT, w = 3 / T, e = plant - (planted ? C.PLANT_ROLL : 0), k = plantV + w * e, ex = Math.exp(-w * dt);
        plant = (planted ? C.PLANT_ROLL : 0) + (e + k * dt) * ex;
        plantV = (plantV - w * k * dt) * ex;
        if (!planted && Math.abs(plant) < 1e-4 && Math.abs(plantV) < 1e-3) plant = plantV = 0;
      }
      // Q = Rz(plant) Rz(c) Ry(-yaw) Rz(-c) Rx(pitch) Ry(switch ? PI : 0)
      const q = out.q;
      qaxis(0, 0, 1, c, q);
      if (plant) qmul(qaxis(0, 0, 1, plantSide * plant, _a), q, q);
      qmul(q, qaxis(0, 1, 0, -Y.phi, _a), q);
      qmul(q, qaxis(0, 0, 1, -c, _a), q);
      qmul(q, qaxis(1, 0, 0, (1 - rollMix) * P.phi + K.phi, _a), q);
      if (rollMix) qmul(q, qaxis(0, 0, 1, C.ROLL_SIGN * rollMix * P.phi, _a), q);
      if (s.switch) qmul(q, qaxis(0, 1, 0, PI, _b), q);
      // ?air=shred touchdown: the residual from the body's last air turn, eased out
      if (!inAir && shredWas) {
        if (landT < 0) { qmul(shredQ, qinv(q, _b), landR); landT = 0; }
        landT += dt;
        const u = Math.min(1, landT / SHRED_LAND), w = 1 - u * u * (3 - 2 * u);
        if (w > 0) qmul(qpow(landR, w, _b), q, q); else shredWas = false;
      } else if (inAir) shredWas = false;
      const pom = P.om + K.om, om = Math.abs(pom) > Math.abs(Y.om) ? pom : Y.om;
      out.omega = om / DEG;
      out.alpha = dt > 0 ? (Math.abs(om) - Math.abs(omPrev)) / dt / DEG : 0;
      omPrev = om;
      out.corkC = c;
      out.phiYaw = Y.phi; out.phiPitch = P.phi;
      out.forced = !!forced;
      out.residual = inAir ? 0 : Math.max(Math.abs(Y.phi), Math.abs(P.phi), Math.abs(K.phi)) / DEG;
      out.plant = plant / DEG;
      out.spinning = Math.abs(om) > 1;
      return out;
    },
  };
}
