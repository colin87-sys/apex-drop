// What the snow does to the drawn rider (riding-feel plan: S1 and S2). Render only, no three.js, no DOM; runs in Node.
// Off unless the ride profile turns GROUNDFEEL.FOLLOW and .ABSORB on (?ride=feel1).
//
//   const gf = createGroundFeel();
//   const o = gf.update(dt, { x, z, yaw }, rider, { lip, press, paused });   // dt: the animation's time
//   o.pitch   rad, + nose up: the board's pitch to the snow's slope along its heading (already weighted)
//   o.roll    rad, in carveLean's sense (+ into a right turn): minus the snow's bank across the board (weighted)
//   o.hip     m, the legs' crouch (-) or extension (+) from the rollers (S2), 0 when it is off
//   o.cam     m, the camera's share of it
//   gf.reset()  (a respawn)
//
// S1: the snow is sampled FOLLOW.AHEAD m ahead and behind the board and FOLLOW.SIDE m either side (and under it: one
// side only across a step, capped at PITCH_MAX); the pitch and bank go through a critically damped follower. The view rolls and pitches the whole figure by it (the board takes BOARD of
// it) and the torso is turned back to TORSO of it (riderFrame.js). The weight is 0 in the air, on rails, in the pipe, in
// a press or lip stall and for AFTER_LAND s after a landing.
// S2: the load proxy a_n / g = 1 + (change of the vertical speed) / g, smoothed, drives the hips (a crouch up to 8 cm
// under load, 5 cm of extension when light) on a follower; the camera takes CAM_SHARE of it. Off for AFTER_LAND s after
// a landing (the landing sequence owns the body).
import { GROUNDFEEL, AIR } from '../config.js';
import { groundAt } from '../park/terrain.js';
import { pipeFloorAt } from '../sim/rider.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const follow = (T, dt) => 1 - Math.pow(0.5, dt / T);
export const PITCH_MAX = 35 * Math.PI / 180; // the board's pitch and bank to the snow are capped here
const STEP = 1.2; // a rise over run steeper than this (50 deg) is a feature's side or a lip's drop, not snow to ride on

/** The angle of the snow through three samples `e` apart (front or right, centre, back or left): both halves when
 *  they are snow, the other half when one crosses a step (a kicker's lip, a feature's side wall), capped at PITCH_MAX. */
function slope2(hf, h0, hb, e) {
  const sf = (hf - h0) / e, sb = (h0 - hb) / e;
  const okF = Math.abs(sf) <= STEP, okB = Math.abs(sb) <= STEP;
  const s = okF && okB ? (sf + sb) / 2 : okF ? sf : okB ? sb : (sf + sb) / 2;
  return clamp(Math.atan(s), -PITCH_MAX, PITCH_MAX);
}

/** A critically damped follower { x, v } toward `to`, 80% there in about T s; exact for any dt (carveLean.js). */
function crit(sp, to, T, dt) {
  if (dt <= 0) return sp.x;
  const w = 3 / T, e = sp.x - to, k = sp.v + w * e, ex = Math.exp(-w * dt);
  sp.x = to + (e + k * dt) * ex;
  sp.v = (sp.v - w * k * dt) * ex;
  return sp.x;
}

export function createGroundFeel() {
  const pitch = { x: 0, v: 0 }, bank = { x: 0, v: 0 }, hip = { x: 0, v: 0 };
  let tgtP = 0, tgtB = 0, w = 0, since = 9, lastMode = null, lastT = null, lastVy = 0, acc = 0, inited = false;
  const out = { pitch: 0, roll: 0, hip: 0, cam: 0, w: 0, load: 1 };
  const reset = () => {
    pitch.x = pitch.v = bank.x = bank.v = hip.x = hip.v = 0;
    tgtP = tgtB = 0; w = 0; since = 9; lastMode = null; lastT = null; acc = 0; inited = false;
    out.pitch = out.roll = out.hip = out.cam = out.w = 0; out.load = 1;
  };
  return {
    out, reset, state: { pitch, bank, hip },
    update(dt, p, r, s = {}) {
      const F = GROUNDFEEL.FOLLOW, A = GROUNDFEEL.ABSORB;
      if (!F.ON && !A.ON) return out;
      if (r.mode !== lastMode) { if (r.mode === 'RIDE' && lastMode !== null) since = 0; lastMode = r.mode; }
      since += dt;
      const snow = r.mode === 'RIDE' && !r.wallRide && !s.lip && !s.press && !s.paused && !pipeFloorAt(r.x, r.z);
      if (F.ON) {
        // off the snow (air, rails, pipe, a stall) the targets hold their last value: the weight fades the board out
        // from where it was, not toward the ground under a jump (which at a lip is the drop behind the kicker)
        if (snow) {
          const sn = Math.sin(p.yaw), cs = Math.cos(p.yaw), a = F.AHEAD, d = F.SIDE, h0 = groundAt(p.x, p.z);
          // (the right of the heading, in park axes, is (cos, -sin))
          const tp = slope2(groundAt(p.x + sn * a, p.z + cs * a), h0, groundAt(p.x - sn * a, p.z - cs * a), a);
          const tb = slope2(groundAt(p.x + cs * d, p.z - sn * d), h0, groundAt(p.x - cs * d, p.z + sn * d), d);
          if (Number.isFinite(tp) && Number.isFinite(tb)) { tgtP = tp; tgtB = tb; }
          if (!inited) { pitch.x = tgtP; bank.x = tgtB; inited = true; }
        }
        crit(pitch, tgtP, F.T, dt);
        crit(bank, tgtB, F.T, dt);
        w += ((snow && since >= F.AFTER_LAND ? 1 : 0) - w) * follow(F.OFF_T / 2, dt);
        out.pitch = pitch.x * w;
        out.roll = -bank.x * w;
        out.w = w;
      } else out.pitch = out.roll = out.w = 0;
      if (A.ON) {
        // the load proxy from the vertical speed's change over the simulation's own time (the displayed frame may hold
        // no step or several)
        if (lastT !== null && r.time > lastT + 1e-9) { acc += ((r.vy - lastVy) / (r.time - lastT) - acc) * follow(A.VY_T, r.time - lastT); lastT = r.time; lastVy = r.vy; }
        else if (lastT === null || r.time < lastT) { lastT = r.time; lastVy = r.vy; acc = 0; }
        const on = snow && since >= A.AFTER_LAND;
        if (!on) { acc = 0; lastVy = r.vy; }
        out.load = clamp(1 + acc / AIR.GRAVITY, A.LOAD[0], A.LOAD[1]);
        crit(hip, clamp(-A.HIP_K * (out.load - 1), A.HIP[0], A.HIP[1]) * (on ? 1 : 0), A.HIP_T, dt);
        out.hip = hip.x; out.cam = hip.x * A.CAM_SHARE;
      } else { out.hip = out.cam = 0; }
      return out;
    },
  };
}
