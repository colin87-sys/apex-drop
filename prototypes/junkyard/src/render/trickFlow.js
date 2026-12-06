// The trick layer (FABLE-TRICK-JUMP-LANDING-ANIMATION-PLAN.md 4.1): the rotating air, the grab's timing, the take-off's throw, the
// head's aim, the reach and the graded landing, as springs the phases of a jump move the targets of. A sibling of flowLayer.js:
// pure (no three.js, no DOM, no import from the animator), no allocation in step() (tests/trickFlow.test.mjs), constants from
// config.js TRICKLAYER, so it runs in Node.
//
//   const tf = createTrickFlow();
//   tf.takeoff({ kind, air, tier, wind })   // take-off kind, predicted air (s), tier index 0..3 (LATE..WOUND), the set zone's wind (rad, signed)
//   tf.trickStart({ kind, sign })           // 'spin' | 'flip' | 'cork' | 'rodeo' (not 'shifty'); sign of the shown turn
//   tf.grabStart({ peaked, lead })          // a grab begins (latch or hold); lead: s since the sim's blend began
//   tf.land({ kind, air, turned, impact })  // grade as flowLayer.land; turned: rad of rotation landed this air
//   tf.stomp()                              // a late STOMP tap
//   tf.reset()
//   const o = tf.step(dt, { mode, active, sign, progress, target, omega, canGrow, airT, airLeft, landLeft, peak, grab, grabReach, switch, speed });
//     mode 'air' | 'ride' | 'off' (off: rails, lip, press, pause, tow, knockback: everything relaxes to neutral)
//     active, sign, progress, target, omega, canGrow: the sim's trick view and trickPose's shown rate (read-only); airT s since
//     take-off; airLeft / landLeft s to touchdown; peak { from, to } or null; grab: the grab layer wants a grab; grabReach 0..1
// Outputs (the same object every call; 4.1):
//   o.phase  'ground' | 'throw' | 'tuck' | 'open' | 'reach' | 'impact' | 'settle' | 'off'        o.tuck 0..1   o.kindW { flip, spin }
//   o.air    { stretch, pitch, arms } for flowLayer.step's air target, or null    o.wind rad (chest and torso, + with the turn)   o.board rad
//   o.trail  rad    o.spread 0..1    o.head { mode: 'lead' | 'spot', lead, pitch, w }    o.pull 0..1    o.handGo 0..1    o.pop 0..1
//   o.level  0..1   o.land { squash, twist, rebound }     o.te s to the rotation's end     o.gain the gain in force
import { TRICKLAYER as T, FLOWLAYER as FL } from '../config.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth01 = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
/** A critically damped follower { x, v } toward `to`, 80% there in about `Tm` seconds; exact for any dt. */
const crit = (sp, to, Tm, dt) => { const w = 3 / Tm, e = sp.x - to, k = sp.v + w * e, ex = Math.exp(-w * dt); sp.x = to + (e + k * dt) * ex; sp.v = (sp.v - w * k * dt) * ex; };
/** A second-order follower { x, v } of natural frequency w (rad/s) and damping zeta, in fixed sub-steps `h`, the target moving through the frame. */
const SUB = 1 / 240;
const spring = (sp, to, w, zeta, dt) => {
  const n = dt > 0 ? Math.max(1, Math.ceil(dt / SUB - 1e-9)) : 0, h = n ? dt / n : 0;
  for (let i = 0; i < n; i++) { sp.v += ((to - sp.x) * w * w - 2 * zeta * w * sp.v) * h; sp.x += sp.v * h; }
};
const sp0 = (x = 0) => ({ x, v: 0 });
const KIND = { spin: 0, flip: 1, cork: 2, rodeo: 3 };

export function createTrickFlow() {
  const st = {
    mode: null, kind: 'spin', sign: 1, tAct: 0, active: false, len: 0, te: 9, tier: 2, takeoffKind: 'pop', air: 0, wind0: 0, windRelease: 0,
    grabT: -1, grabLeft: -1, grabPeaked: false, peakedT: 9, grabOn: false, unwinding: false,
    landKind: 'CLEAN', landT: 99, landed: false, turned: 0, big: 1, stomped: false, impact: 0, flipLand: false,
    tuck: sp0(), open: sp0(), reach: sp0(), spread: sp0(), trail: sp0(), wind: sp0(), board: sp0(), level: sp0(), pull: sp0(), handGo: sp0(),
    pop: sp0(), headW: sp0(), headLead: sp0(), headPitch: sp0(), check: sp0(), squash: 0, twist: sp0(), twistK: 0, rebound: sp0(), pitchSettle: sp0(),
  };
  const air = { stretch: 1, pitch: 0, arms: 0 };
  const head = { mode: 'spot', lead: 0, pitch: 0, w: 0 };
  const land = { squash: 0, twist: 0, pitch: 0, rebound: 0 };
  const kindW = { flip: 0, spin: 0 };
  const out = { phase: 'ground', tuck: 0, kindW, air: null, wind: 0, board: 0, trail: 0, spread: 0, head, pull: 0, handGo: 0, pop: 0, level: 0, land, te: 9, gain: 1, profile: null };
  const gainOf = () => clamp(T.GAIN, T.GAIN_MIN, T.GAIN_MAX);
  const resetSprings = () => {
    for (const k of ['tuck', 'open', 'reach', 'spread', 'trail', 'wind', 'board', 'level', 'pull', 'handGo', 'pop', 'headW', 'headLead', 'headPitch', 'check', 'twist', 'rebound', 'pitchSettle']) { st[k].x = 0; st[k].v = 0; }
  };

  return {
    out, state: st,
    reset() {
      resetSprings();
      st.mode = null; st.active = false; st.tAct = 0; st.len = 0; st.te = 9; st.grabT = -1; st.grabOn = false; st.unwinding = false; st.landed = false; st.landT = 99; st.squash = 0; st.twistK = 0;
      out.phase = 'ground'; out.air = null;
    },
    takeoff(e) {
      st.takeoffKind = e?.kind || 'pop'; st.air = e?.air || 0; st.tier = clamp(e?.tier ?? 2, 0, T.TIER_K.length - 1);
      st.wind0 = e?.wind || 0; st.landed = false; st.landT = 99; st.stomped = false; st.turned = 0; st.grabT = -1; st.grabOn = false; st.unwinding = false; st.active = false; st.len = 0;
      st.big = 1 + (T.BIG_K - 1) * smooth01((st.air - 0.8) / (T.BIG_AIR - 0.8));
    },
    trickStart(e) {
      st.kind = e && KIND[e.kind] != null ? e.kind : 'spin'; st.sign = e && e.sign < 0 ? -1 : 1; st.tAct = 0; st.active = true; st.len = 0;
    },
    grabStart(e) { st.grabT = e && e.lead > 0 ? e.lead : 0; st.grabLeft = -1; st.grabPeaked = !!(e && e.peaked); st.grabOn = true; st.unwinding = false; st.peakedT = 0; },
    land(e) {
      st.landKind = e && T.LAND[e.kind] ? e.kind : 'CLEAN'; st.landT = 0; st.landed = true; st.turned = Math.abs((e && e.turned) || 0); st.impact = (e && e.impact) || 0;
      st.stomped = st.landKind === 'STOMPED'; st.flipLand = st.kind === 'flip' && st.turned > 3;
      const k = (e && e.air != null ? e.air : st.air);
      st.big = 1 + (T.BIG_K - 1) * smooth01((k - 0.8) / (T.BIG_AIR - 0.8));
    },
    stomp() { if (st.landed && st.landT < 0.5) { st.landKind = 'STOMPED'; st.stomped = true; st.landT = 0; } },
    step(dt, inp) {
      const G = gainOf(), mode = inp.mode, S = T.STAGE;
      st.mode = mode;
      const live = mode === 'air' || mode === 'ride';
      let phase = 'ground';
      let want = null; // the air target the flow layer gets, or null
      // ---- the rotation: te, the tuck curve, the open ----
      const act = mode === 'air' && !!inp.active && inp.active !== 'shifty';
      const rot = act && S >= 4; // the tuck, open, trail and the stop check are stage T4's; the throw T6's; the grab T5's
      if (act !== st.active && act) { st.active = true; st.tAct = 0; }
      if (!act) st.active = false;
      let te = 9;
      if (act) {
        st.tAct += dt;
        const rate = Math.max(Math.abs(inp.omega || 0), T.FILL_RATE_MIN) / 57.29578;
        te = Math.max(0, ((inp.target || 0) - (inp.progress || 0)) / rate);
        st.len = Math.max(st.len, st.tAct + te);
      }
      st.te = te; out.te = te;
      const openT = clamp(T.OPEN_SHARE * st.len, T.OPEN_MIN, T.OPEN_MAX);
      const opening = rot && te < openT && !inp.canGrow;
      const short = smooth01((st.len - T.SHORT_FROM) / T.SHORT_SPAN);
      const tuckOn = rot && st.tAct > T.WIND_T && !opening && !st.grabOn;
      crit(st.tuck, tuckOn ? 1 : 0, T.TUCK_IN, dt);
      // the open: in as the rotation ends, then the pose is held (a flip on a long air floats on it) until the reach takes over
      if (opening) crit(st.open, 1, 0.12, dt);
      else if (mode !== 'air' || act) crit(st.open, 0, act ? 0.1 : 0.2, dt);
      else if ((inp.landLeft || 0) > 0 && (inp.landLeft || 0) < T.REACH_AT) crit(st.open, 0, T.REACH_RAMP, dt);
      const tk = clamp(st.tuck.x, 0, 1) * short * G, op = clamp(st.open.x, 0, 1) * G;
      const kindKey = st.kind;
      const held = Math.abs(inp.omega || 0) > T.HOLD_RATE ? T.TUCK_HOLD_EXTRA : 0;
      kindW.flip = clamp(tk * T.TUCK_W[kindKey], 0, 1) * (kindKey === 'spin' ? 1 : 1);
      kindW.spin = clamp(tk * (T.SPIN_ARMS_W[kindKey] || 0), 0, 1);
      out.tuck = clamp(st.tuck.x, 0, 1) * short;
      // ---- the arms: trail, spread, the stop check ----
      const flip = kindKey === 'flip';
      const trailTo = rot && !flip && !st.grabOn ? -st.sign * T.TRAIL * smooth01(Math.abs(inp.omega || 0) / T.TRAIL_RATE) * G : 0;
      spring(st.trail, trailTo, T.TRAIL_W, T.TRAIL_ZETA, dt);
      const reachOn = S >= 3 && mode === 'air' && st.air >= T.REACH_MIN_AIR && (inp.landLeft || 0) > 0 && (inp.landLeft || 0) < T.REACH_AT;
      crit(st.reach, reachOn ? 1 : 0, T.REACH_RAMP, dt);
      const spreadTo = reachOn ? T.REACH_SPREAD : op > 0.3 ? T.SPREAD : 0;
      spring(st.spread, spreadTo * (reachOn ? 1 : G), 4 / T.SPREAD_T, T.SPREAD_ZETA, dt);
      crit(st.level, reachOn || (st.landed && st.landT < 0.2) ? 1 : 0, T.LEVEL_T, dt);
      const checkTo = rot && te < T.CHECK_AT ? -st.sign * T.CHECK * G : 0;
      crit(st.check, checkTo, checkTo ? T.CHECK_T * 0.5 : T.CHECK_T, dt);
      // ---- the throw: the counter-wind against the turn, the swing with it, the lead ----
      const tierK = T.TIER_K[st.tier] * (st.takeoffKind === 'quarter' || st.takeoffKind === 'push' ? T.PIPE_K : st.takeoffKind === 'rail-end' && st.tAct < T.RAIL_OUT_T ? T.PIPE_K : 1);
      let windTo = 0, boardTo = 0;
      if (act && S >= 6) {
        if (flip) windTo = st.tAct < T.WIND_T ? -T.FLIP_WIND * tierK : 0;
        else if (st.tAct < T.WIND_T) windTo = -st.sign * T.WIND * tierK;
        else if (st.tAct < T.THROW_T) { windTo = st.sign * T.LEAD_THROW * tierK; boardTo = -st.sign * T.BOARD_TRAIL * tierK; }
        else windTo = st.sign * T.LEAD * tierK;
      }
      spring(st.wind, (windTo + st.check.x) * G, 4 / 0.06, 0.8, dt);
      spring(st.board, boardTo * G, 4 / 0.10, 0.8, dt);
      // ---- the head (4.5): spot when it can, lead when it cannot, flips chin in then back, always spot in the last SPOT_LAST s ----
      const last = mode === 'air' && (inp.landLeft || 0) > 0 && (inp.landLeft || 0) < T.SPOT_LAST;
      const fast = Math.abs(inp.omega || 0) > T.SPOT_OMEGA_MAX;
      const lead = act && !last && fast;
      head.mode = lead ? 'lead' : 'spot';
      crit(st.headW, live ? 1 : 0, 0.2, dt);
      crit(st.headLead, lead ? st.sign * T.HEAD_LEAD : 0, 0.15, dt);
      const share = st.len > 0 ? st.tAct / st.len : 0;
      const pitchTo = act && flip && !last ? (share < T.FLIP_CHIN_SHARE ? 0.35 : T.HEAD_FLIP_BACK) : T.HEAD_PITCH_NONE;
      crit(st.headPitch, pitchTo, 0.2, dt);
      head.lead = st.headLead.x; head.pitch = st.headPitch.x; head.w = clamp(st.headW.x, 0, 1);
      // ---- the grab (4.6): the board comes to the hand ----
      const gOn = S >= 5 && mode === 'air' && st.grabOn && !!inp.grab;
      if (gOn) st.grabT += dt;
      const left = inp.landLeft || 0;
      if (gOn && st.grabLeft < 0) st.grabLeft = Math.max(left, 0.0001); // the air left when the grab began: a short air pulls less
      const unwind = gOn && left > 0 && left < T.UNWIND_AT;
      const airScale = smooth01((st.grabLeft - T.PULL_AIR_FROM) / T.PULL_AIR_SPAN);
      if (st.grabPeaked && gOn) st.peakedT += dt;
      const pullTo = gOn && !unwind ? Math.max(0.0001, airScale) : 0;
      if (gOn && !unwind && st.grabPeaked && st.peakedT < T.PEAK_T) spring(st.pull, T.PEAK_OVER * airScale, 4 / T.PULL_T, T.PEAK_ZETA, dt);
      else if (unwind) crit(st.pull, 0, T.UNWIND_T, dt);
      else crit(st.pull, pullTo, T.PULL_T, dt);
      if (!inp.grab && st.grabOn && st.pull.x < 0.02) st.grabOn = false;
      crit(st.handGo, gOn && st.grabT >= T.HAND_DELAY && !unwind ? 1 : 0, 0.05, dt);
      crit(st.pop, gOn && st.grabPeaked && st.peakedT < T.PEAK_T * 2 ? 1 : 0, 0.12, dt);
      // ---- the landing: the grade's profile, the rotation's carry-on ----
      if (st.landed) st.landT += dt;
      let squashTo = 0;
      if (st.landed && S >= 3) {
        const P = T.LAND[st.landKind];
        out.profile = P;
        const k = smooth01(st.landT / 0.04);
        squashTo = P.squash * k * (st.landT < P.down + P.hold ? 1 : 1 - smooth01((st.landT - P.down - P.hold) / P.up));
        if (st.landT > 0 && st.twistK === 0 && st.turned > 0) {
          st.twistK = Math.min(T.SETTLE_TWIST, T.SETTLE_PER * st.turned / Math.PI * 1) * (flip ? 0 : 1) * G * Math.sign(st.sign);
          st.twist.x = st.twistK; st.twist.v = 0;
          if (st.flipLand) { st.pitchSettle.x = T.FLIP_SETTLE * G; st.pitchSettle.v = 0; }
        }
        spring(st.twist, 0, 4 / T.SETTLE_T, T.SETTLE_ZETA, dt);
        spring(st.pitchSettle, 0, 4 / T.SETTLE_T, T.SETTLE_ZETA, dt);
        if (st.stomped) spring(st.rebound, st.landT > T.LAND.STOMPED.reboundAt ? 1 : 0, 4 / 0.2, T.LAND.STOMPED.reboundZeta, dt);
        if (st.landT > 1.6) { st.landed = false; st.twistK = 0; }
      } else { st.twistK = 0; }
      st.squash += (squashTo * G - st.squash) * Math.min(1, dt * 60);
      land.squash = clamp(st.squash, 0, 1.6); land.twist = st.twist.x; land.pitch = st.pitchSettle.x; land.rebound = clamp(st.rebound.x, 0, 1.2);
      // ---- the air target the flow layer gets while a trick turns, opens or reaches ----
      const rk = clamp(st.reach.x, 0, 1);
      if (mode === 'air') {
        const base = FL.AIR_STRETCH;
        const tuckStretch = T.TUCK[kindKey] + held;
        let s = base + (tuckStretch - base) * clamp(st.tuck.x, 0, 1) * short * G;
        s += (T.OPEN_STRETCH - s) * clamp(st.open.x, 0, 1);
        s += (T.REACH_STRETCH - s) * rk;
        if (left > 0 && left < T.SOFT_AT && st.air >= T.REACH_MIN_AIR) s = T.SOFT_STRETCH;
        let pch = FL.PITCH.air + T.TUCK_PITCH[kindKey] * clamp(st.tuck.x, 0, 1) * short * G;
        pch += (T.OPEN_PITCH - pch) * clamp(st.open.x, 0, 1);
        pch += (T.REACH_PITCH - pch) * rk * G;
        s = Math.max(FL.STRETCH_MIN, s); // the safety clamp, after the gain
        air.stretch = s; air.pitch = pch; air.arms = FL.ARMS.air + clamp(st.spread.x, 0, 1.2) * (T.ARMS_OPEN - FL.ARMS.air) + st.tuck.x * (FL.ARMS.tuck - FL.ARMS.air);
        // the flow layer's own air stands unless this layer has something to say: a tuck or an open (T4), the reach (T3)
        const soft = left > 0 && left < T.SOFT_AT && st.air >= T.REACH_MIN_AIR;
        want = (S >= 4 && (st.tuck.x > 0.005 || st.open.x > 0.005)) || (S >= 3 && (rk > 0.005 || soft)) ? air : null;
        phase = S >= 3 && left > 0 && left < T.REACH_AT && st.air >= T.REACH_MIN_AIR ? 'reach' : opening || st.open.x > 0.3 ? 'open' : tuckOn || st.tuck.x > 0.3 ? 'tuck' : act && st.tAct < T.THROW_T ? 'throw' : 'ground';
      } else if (mode === 'ride') {
        phase = st.landed && st.landT < T.LAND[st.landKind].down + T.LAND[st.landKind].hold ? 'impact' : st.landed && st.landT < 1.2 ? 'settle' : 'ground';
      } else phase = 'off';
      if (mode === 'off') { st.grabOn = false; }
      out.phase = phase; out.air = want; out.gain = G; out.reachMode = S >= 3 && mode === 'air' && st.air >= T.REACH_MIN_AIR;
      out.wind = st.wind.x; out.board = st.board.x; out.trail = st.trail.x; out.spread = clamp(st.spread.x, 0, 1);
      out.pull = clamp(st.pull.x, 0, 1.2); out.handGo = clamp(st.handGo.x, 0, 1); out.pop = clamp(st.pop.x, 0, 1); out.level = clamp(st.level.x, 0, 1);
      return out;
    },
  };
}
