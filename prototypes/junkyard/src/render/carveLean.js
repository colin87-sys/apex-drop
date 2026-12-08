// The drawn carve (FABLE-RIDE-LEAN-AND-FLOW-PLAN.md 2.2): one signal, owned by the render side, that turns the
// steer, the speed and the mode into the board's roll on a spring. Pure: no three.js, no DOM.
//
//   const cl = createCarveLean();
//   const c = cl.update(dt, { steer, speed, mode, flowLean, trick, grab, grind, press, lip, paused });
//   c.roll   rad, + into a right turn, in the travel frame (the view rolls the whole figure by it, outside the
//            trick pivot, so switch and regular lean the same way)
//   c.edge   the springed edge, -1..1 (roll / ROLL_MAX)
//   c.lead   the same target on a faster spring (head and hips, stage P2)
//   c.body   the roll followed on T_BODY (the torso's counter-lean)
//   c.rate   d(edge)/dt
//   c.load   |edge|
//   c.bank   rad, P5: the pipe wall's bank (in c.roll already; the edge and the counter-lean leave it out: the figure
//            stands square to the face, as on the snow)
//   cl.reset()  (a respawn)
//
// P5 (CARVE.WALL_BANK): s.wallTheta (rad, signed by the wall's side) banks the figure with the face under it:
// roll = bank + steerRoll x (1 - 0.5 x |bank| / BANK_MAX), bank = wallTheta x BANK_SHARE capped at BANK_MAX, on T_BANK.
// Off a wall into the air the bank holds at BANK_AIR of itself for up to BANK_HOLD s; a lip stall (the handplant's
// roll is trickPose's) and the snow take it to 0.
//
// The edge target is clamp(steer x K(speed) x M(mode) + flowLean / ROLL_MAX, -1, 1). The simulation's r.lean
// (32 deg at full steer at any speed, halved in the air in one step) is no longer what the figure rolls by.
import { CARVE, POSEANIM } from '../config.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth01 = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

/** A critically damped spring { x, v } toward `to`, 80% there in about T s (w = 3 / T); exact for any dt. */
function crit(sp, to, T, dt) {
  if (dt <= 0) return sp.x;
  const w = 3 / T, e = sp.x - to, k = sp.v + w * e, ex = Math.exp(-w * dt);
  sp.x = to + (e + k * dt) * ex;
  sp.v = (sp.v - w * k * dt) * ex;
  return sp.x;
}

/** K(speed): SLOW_SHARE of the roll at V_SLOW and under, all of it from V_FULL. */
export function speedShare(speed, C = CARVE) {
  return C.SLOW_SHARE + (1 - C.SLOW_SHARE) * smooth01((speed - C.V_SLOW) / (C.V_FULL - C.V_SLOW));
}

/**
 * M(mode): the target's share of the snow's law. `s`: { mode, trick: { active, grab } | null, grab (a hand's
 * reach over 0.02), grind: { kind, style, shape } | null, press, lip, paused }.
 */
export function modeShare(s, C = CARVE) {
  const M = C.M;
  if (s.paused) return M.PAUSED;
  if (s.lip) return M.LIP;
  if (s.mode === 'AIR') return (s.trick && s.trick.active) || s.grab ? M.AIR_TRICK : M.AIR;
  if (s.mode === 'GRIND') {
    if (s.grind && s.grind.kind === 'rail') return s.grind.shape !== 'wall' && s.grind.style === '5050' ? M.RAIL_5050 : M.RAIL_STYLE;
    return M.TOW;
  }
  if (s.press) return M.PRESS;
  return s.wall ? M.WALL : M.RIDE;
}

export function createCarveLean(C = CARVE) {
  const roll = { x: 0, v: 0 }, lead = { x: 0, v: 0 }, body = { x: 0, v: 0 }, bank = { x: 0, v: 0 };
  let lastMode = null, sinceTouch = 9, lastTarget = null, lastM = 1, mFrom = 1;
  let wallBank = 0, wallAirT = -1, lastBankTo = null;
  const out = { roll: 0, edge: 0, lead: 0, body: 0, rate: 0, load: 0, target: 0, k: 1, m: 1, bank: 0 };
  const reset = () => {
    roll.x = roll.v = lead.x = lead.v = body.x = body.v = bank.x = bank.v = 0;
    lastMode = null; sinceTouch = 9; lastTarget = null; lastM = mFrom = 1;
    wallBank = 0; wallAirT = -1; lastBankTo = null;
    out.roll = out.edge = out.lead = out.body = out.rate = out.load = out.target = out.bank = 0;
  };
  /** P5: the bank's target this frame (rad). */
  const bankTarget = (dt, s) => {
    if (!C.WALL_BANK) return 0;
    if (s.wall && !s.lip && !s.paused) {
      wallBank = clamp((s.wallTheta || 0) * C.BANK_SHARE, -C.BANK_MAX, C.BANK_MAX);
      wallAirT = 0;
      return wallBank;
    }
    // a wall air: the bank held at BANK_AIR of the take-off's until a landing (on the wall: back to full above) or
    // BANK_HOLD s
    if (s.mode === 'AIR' && wallAirT >= 0 && !s.paused) {
      wallAirT += dt;
      if (wallAirT <= C.BANK_HOLD) return wallBank * C.BANK_AIR;
    }
    if (s.mode !== 'AIR') wallAirT = -1;
    return 0;
  };
  return {
    out, reset,
    update(dt, s) {
      // (pose animator P8) Shredders' carve puts the board 45 deg on edge: POSEANIM.CARVE_ROLL (deg) overrides the cap
      // while the pose animator draws the rider, the hard clamp scaled with it
      const over = C === CARVE && POSEANIM.ON && POSEANIM.CARVE_ROLL ? POSEANIM.CARVE_ROLL * Math.PI / 180 : 0;
      const RM = over || C.ROLL_MAX, RH = over ? C.ROLL_HARD * over / C.ROLL_MAX : C.ROLL_HARD;
      const k = speedShare(s.speed || 0, C);
      let m = modeShare(s, C);
      if (s.mode !== lastMode && s.mode === 'RIDE' && lastMode !== null) { sinceTouch = 0; mFrom = lastM; }
      lastMode = s.mode;
      sinceTouch += dt;
      // a touchdown: the share comes back from the one in the air over ON_FOR, eased in (the landing's fold owns the
      // first frames; the edge rolls in as the rider rises out of it)
      if (s.mode === 'RIDE' && sinceTouch < C.ON_FOR) m = mFrom + (m - mFrom) * smooth01(sinceTouch / C.ON_FOR);
      lastM = m;
      const bankTo = bankTarget(dt, s);
      if (lastBankTo === null) lastBankTo = bankTo;
      const target = clamp((s.steer || 0) * k * m + (s.flowLean || 0) / RM, -1, 1);
      // (after a touchdown the time eases from T_ON back to T_ROLL over ON_FOR: a step in T would jerk the roll)
      const T = s.paused || s.lip ? C.T_SET : s.mode === 'RIDE' ? C.T_ON + (C.T_ROLL - C.T_ON) * smooth01(sinceTouch / C.ON_FOR) : C.T_OFF;
      const hard = RH / RM;
      // fixed sub-steps with the target moving through the frame (last frame's to this one's), so 30 and 120 frames
      // a second show the same roll (J23)
      if (lastTarget === null) lastTarget = target;
      const n = dt > 0 ? Math.max(1, Math.ceil(dt / C.SUB_DT - 1e-9)) : 0, h = n ? dt / n : 0;
      for (let j = 1; j <= n; j++) {
        const tg = lastTarget + (target - lastTarget) * (j / n);
        crit(roll, tg, T, h);
        crit(lead, tg, Math.min(T, C.T_LEAD), h);
        crit(body, clamp(roll.x, -hard, hard), C.T_BODY, h);
        crit(bank, lastBankTo + (bankTo - lastBankTo) * (j / n), C.T_BANK, h);
      }
      lastTarget = target; lastBankTo = bankTo;
      const edge = clamp(roll.x, -hard, hard);
      out.bank = bank.x;
      out.edge = edge; out.roll = bank.x + edge * RM * (1 - 0.5 * Math.min(1, Math.abs(bank.x) / C.BANK_MAX)); out.lead = lead.x; out.body = body.x * RM;
      out.rate = roll.v; out.load = Math.abs(edge); out.target = target; out.k = k; out.m = m;
      return out;
    },
  };
}
