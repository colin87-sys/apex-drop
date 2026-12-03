// APEX DROP — Air tricks (the one air system): commit at takeoff, hold to count, release to finish, graded landings.
// Plan: plans/air-tricks/PLAN.md (sections 3 to 7). Pure and deterministic: stepped at the fixed 60 Hz tick.
//
// One air = one trick on one axis. The first stick/thumb push inside the commit window picks the axis and direction
// (spin left/right, backflip, frontflip). Holding keeps the count climbing (180, 360, 540 ... or 1, 2 flips) up to
// what the predicted airtime allows. Letting go finishes the current unit forwards, never backwards. While a spin is
// young, pushing up or down turns it into one off-axis trick (cork / rodeo / misty). Then the rider "spots" the
// landing and the touchdown is graded.
//
// Two promises (the "trick director" rules, 2026-12-03): a push is never refused for want of a little air, and no
// touchdown is a crash. A first unit that doesn't quite fit turns faster (rescueMax); when even that can't fit, the
// push is a grab (the `style` phase). A landing short of finished is SKETCHY and costs speed (landingSpeedKeep).

import { TICK } from './constants.js';
import { FLOAT_BAND, FLOAT_MUL, gravityAccel } from './air.js';

export const AIR_V2 = {
  commitWindow: 0.4, // s after takeoff (touch latency + thumb still steering at the lip)
  commitWindowFrac: 0.35, // or this share of the predicted air, whichever is longer
  commitThreshold: 0.4, // stick magnitude to commit (about 22 px of thumb travel)
  neutralThreshold: 0.25, // the stick must pass through neutral after takeoff (no carve leak)
  holdThreshold: 0.2, // still "holding" the trick above this
  upgradeFrac: 0.4, // share of the first unit during which a spin can become off-axis
  upgradeTime: 0.3, // ...or this long after the commit, whichever is longer (thumbs are slower than sticks)
  upgradeThreshold: 0.45,
  spotGap: 0.12, // s: rotation should be done this long before touchdown
  fitMin: 0.85, // assisted rate fit range
  fitMax: 1.15,
  // Rescue: the first unit, or a unit already under way when the touchdown comes sooner than predicted, may turn
  // as fast as rescueMax of the full rate to fit (the BFCM skate game speeds its flip clips up to 1.75x the same
  // way). The count while holding still climbs at fitMax, so held tricks are no bigger than before.
  rescueMax: 1.75,
  rescueEase: 0.02, // s kept back for the ease-out when checking a rescued unit fits
  // Style fallback: when not even one rescued unit fits (a flip off a roller, a bike spin off a small hop), the
  // push is a grab instead: on for at least styleMinHold, while the push is held, and off styleLead before
  // touchdown. With less than styleMinAir of air left a push does nothing.
  styleMinAir: 0.3,
  styleMinHold: 0.25,
  styleLead: 0.14,
  // Stretch: the last unit (after letting go, or once the count is at its cap) turns as slowly as finishMin of the
  // full rate so it fills more of the air, instead of finishing at full speed and hanging still until touchdown.
  // finishLead leaves room for the ease-out so it is still spotted (PERFECT) before touchdown.
  stretchFinish: true,
  finishMin: 0.45,
  finishDecel: 0.35, // s to slow from full rate after letting go (a fast spin eases down instead of braking)
  finishLead: 0.12,
  // Release carry (off: the player's count stands): letting go keeps turning at carryPace and finishes on the unit
  // nearest touchdown, adding units on an early release.
  releaseCarry: false,
  carryPace: 0.7,
  landCarryFrac: 2 / 3, // touched down mid-spin with this share of the unit or less to go: finish it forwards
  flipMinAir: 1.15, // s of predicted air needed to offer a flip: medium kickers and up. Bumps, rollers and ollies stay forgiving
  rampIn: 0.1, // s to reach full rate
  easeOutDeg: 30,
  offAxisRateMul: 0.9,
  offAxisStyleMul: 1.3, // points for an off-axis spin with no inversion (bike cork 360 / flat 360)
  settleDeg: 25, // assisted: leftover error corrected at touchdown (CLEAN, not PERFECT)
  perfectDeg: 8,
  perfectSpot: 0.1,
  // Sloppy landing: speed kept = 1 - sloppyK x sin^2(error), error capped at 90 degrees. The cost halves between
  // sloppyAir0 and sloppyAir1 seconds of air.
  sloppyK: 0.3,
  sloppyAir0: 1.2,
  sloppyAir1: 3.2,
  airLateralWhileRotating: 0.35,
  // Apex float for trick launches: gravity x0.5 while |vy| < 8 (PLAN.md section 6.1)
  floatBand: FLOAT_BAND,
  floatMul: FLOAT_MUL,
  perfectMul: 1.25,
  perfectChainStep: 0.1,
  perfectChainMax: 0.5,
};

/** Launch sources that get apex float (kickers, thermal ramps, the boss jumps when they land). */
export const FLOAT_SOURCES = new Set(['MEGA KICKER', 'THERMAL LAUNCH', 'KICKER CATCH', 'BOSS']);

const SPIN_UNIT = { board: 180, ski: 180, bike: 360 };
// Hard limits only bite on very long airs (boss jumps): ordinary kickers are capped by their airtime first
const SPIN_MAX = { board: 2520, ski: 2520, bike: 1440 };
const FLIP_MAX = 4;

/** Gravity for one tick of ground-vehicle air, the same formula the sim uses. */
export function airGravity(vy, airT, floated) {
  return gravityAccel(vy, airT, !!floated);
}

/** Seconds until h reaches 0 from (h, vy) with the sim's gravity (flat ground at h = 0). */
export function predictAirRemaining(h, vy, airT, floated) {
  let t = 0;
  let y = h;
  let v = vy;
  let at = airT;
  for (let i = 0; i < 600; i++) {
    v -= airGravity(v, at, floated) * TICK;
    y += v * TICK;
    t += TICK;
    at += TICK;
    if (y <= 0) return t;
  }
  return t;
}

export function createAirTrick() {
  return {
    phase: 'none', // none | window | rotating | finishing | spotted | straight | style
    vehicle: 'board',
    axis: '', // 'spin' | 'flip'
    dir: 0, // spin: +1 = stick right; flip: +1 = backflip
    offAxis: '', // '' | 'cork' | 'rodeo' | 'misty' | 'flat' (bike flat spin)
    angle: 0, // deg along the committed axis, never decreases
    omega: 0, // deg/s
    rate: 0, // nominal deg/s for this trick
    unit: 180,
    unitsTarget: 0,
    capUnits: 0,
    spotT: 0,
    neutralSeen: false,
    windowEnd: 0,
    predictedAir: 0,
    remaining: 0, // predicted s to touchdown
    floated: false,
    lastUnitsDone: 0,
    holding: false,
    maxSent: false,
    capNow: 0,
    offAxisFrom: 0,
    // Input debug (?inputdebug=1): why a push did or didn't become a trick
    commitT: -1, // airT when the trick committed
    pushReject: '', // first reason a push inside the window was refused
    pushRejectT: -1,
    latePushT: -1, // first push after the window closed
    neutralAtT: -1, // airT when the stick was first seen at centre
    prewind: false, // the trick came from a flick just before the lip
    rescued: false, // the first unit only fits above fitMax (it turns faster)
    styleAxis: '', // style fallback: the push it stood in for ('spin' | 'flip') and its direction
    styleDir: 0,
    styleT: 0,
    styleOn: false, // the fallback grab is held this tick (the sim reads it as a grab)
    predict: null, // optional touchdown predictor (see startAirTrick)
  };
}

function capFor(st, vehRates, axis, usable, fit = AIR_V2.fitMax) {
  if (axis === 'spin') {
    const unit = SPIN_UNIT[st.vehicle] || 180;
    const units = Math.floor((Math.max(0, usable) * vehRates.spinRate * fit) / unit);
    return Math.min(units, Math.round((SPIN_MAX[st.vehicle] || 1440) / unit));
  }
  if (st.predictedAir < AIR_V2.flipMinAir) return 0;
  const units = Math.floor((Math.max(0, usable) * vehRates.flipRate * fit) / 360);
  return Math.min(units, FLIP_MAX);
}

/**
 * Can one unit on `axis` be turned in `usable` seconds at the rescue rate? A rescued trick reaches that rate in
 * rampIn (see the ramp in stepAirTrick), which costs half of it, plus a moment for the ease-out at the end.
 */
function rescueFits(st, vehRates, axis, usable) {
  return capFor(st, vehRates, axis, usable - 0.5 * AIR_V2.rampIn - AIR_V2.rescueEase, AIR_V2.rescueMax) >= 1;
}

/**
 * Start a ground-vehicle air. `straight` = no trick allowed (e.g. swapping out of the wingsuit mid-air).
 * `predict(h, vy, airT, floated)` optionally replaces the flat-ground touchdown prediction (a course whose ground
 * falls away or rises under the rider passes one that steps over its terrain).
 */
export function startAirTrick(st, { vehicle, h, vy, floated, straight = false, predict = null }) {
  Object.assign(st, createAirTrick());
  st.vehicle = vehicle;
  st.floated = !!floated;
  st.predict = predict;
  st.predictedAir = (predict || predictAirRemaining)(h, vy, 0, st.floated);
  st.remaining = st.predictedAir;
  st.windowEnd = Math.max(AIR_V2.commitWindow, st.predictedAir * AIR_V2.commitWindowFrac);
  st.phase = straight ? 'straight' : 'window';
}

/** Units completed so far (whole 180s / 360s / flips). */
export function unitsDone(st) {
  if (!st.unit) return 0;
  return Math.floor((st.angle + 0.001) / st.unit);
}

/**
 * Advance one tick.
 * input: { steer, pitch } in -1..1 (thumb displacement since takeoff, or keys)
 * ctx: { dt, airT, h, vy, vehRates: { spinRate, flipRate }, rateMul, stomping }
 * Returns an array of small events: { type: 'commit' | 'unit' | 'upgrade' | 'spotted' | 'max' }.
 */
export function stepAirTrick(st, input, ctx) {
  const out = [];
  const dt = ctx.dt;
  if (st.phase === 'none') return out;
  if (st.phase === 'straight') {
    const m = Math.max(Math.abs(input.steer || 0), Math.abs(input.pitch || 0));
    if (st.latePushT < 0 && m >= AIR_V2.commitThreshold) st.latePushT = ctx.airT;
    return out;
  }

  // Refresh the touchdown prediction a few times a second (cheap, deterministic)
  if (ctx.tick % 15 === 0 || st.remaining <= 0) {
    st.remaining = (st.predict || predictAirRemaining)(ctx.h, ctx.vy, ctx.airT, st.floated);
  } else {
    st.remaining = Math.max(0, st.remaining - dt);
  }

  const steer = input.steer || 0;
  const pitch = input.pitch || 0;
  const mag = Math.max(Math.abs(steer), Math.abs(pitch));

  if (st.phase === 'style') {
    // The fallback grab: on while the push is held (a touch thumb: while it is on the glass), for at least
    // styleMinHold so a flick still shows, and let go before touchdown. Then the air is a straight air.
    st.styleT += dt;
    const held = mag >= AIR_V2.holdThreshold || !!input.stickHeld;
    st.styleOn = !ctx.stomping && st.remaining > AIR_V2.styleLead && (held || st.styleT < AIR_V2.styleMinHold);
    if (!st.styleOn) {
      st.phase = 'straight';
      out.push({ type: 'styleEnd' });
    }
    return out;
  }

  if (st.phase === 'window') {
    // A flick made in the last moment before the lip counts as a fresh push (the controller decides, see reanchorStick)
    if (input.prewind && !st.neutralSeen) {
      st.neutralSeen = true;
      st.neutralAtT = ctx.airT;
      st.prewind = true;
    }
    // The touch stick was re-centred on the thumb at takeoff: that is the pass through centre
    if (input.recentred && !st.neutralSeen) {
      st.neutralSeen = true;
      st.neutralAtT = ctx.airT;
    }
    if (!st.neutralSeen && mag < AIR_V2.neutralThreshold) {
      st.neutralSeen = true;
      st.neutralAtT = ctx.airT;
    }
    if (ctx.airT > st.windowEnd) {
      st.phase = 'straight';
      if (st.latePushT < 0 && mag >= AIR_V2.commitThreshold) st.latePushT = ctx.airT;
      return out;
    }
    if (mag < AIR_V2.commitThreshold) return out;
    const reject = (why) => {
      if (!st.pushReject) {
        st.pushReject = why;
        st.pushRejectT = ctx.airT;
      }
      return out;
    };
    if (!st.neutralSeen) return reject('no-neutral');
    if (ctx.stomping) return reject('stomping');
    // Four sectors: the dominant direction wins, so a sloppy diagonal is still a clean spin or flip
    let axis = Math.abs(steer) >= Math.abs(pitch) ? 'spin' : 'flip';
    const usable = st.remaining - AIR_V2.spotGap;
    let cap = capFor(st, ctx.vehRates, axis, usable);
    let rescued = false;
    if (cap < 1 && rescueFits(st, ctx.vehRates, axis, usable)) {
      // a little too little air for one unit at the usual pace: it turns faster instead of being refused
      cap = 1;
      rescued = true;
    }
    // A thumb arcing up while swiping sideways on a jump too small to flip: take it as the spin it was meant to be
    if (cap < 1 && axis === 'flip' && Math.abs(steer) >= AIR_V2.holdThreshold + 0.05) {
      const spinCap = capFor(st, ctx.vehRates, 'spin', usable);
      if (spinCap >= 1) {
        axis = 'spin';
        cap = spinCap;
      } else if (rescueFits(st, ctx.vehRates, 'spin', usable)) {
        axis = 'spin';
        cap = 1;
        rescued = true;
      }
    }
    // A drag up through a kicker lip (prewind, see reanchorStick) is a backflip only when one fits: on a jump too
    // small for it the rider just pops (owner 2026-12-03), no grab
    if (cap < 1 && st.prewind && axis === 'flip') {
      st.phase = 'straight';
      return out;
    }
    if (cap < 1) {
      // Not even one unit fits: the push is a grab instead (the biggest trick this air has room for). Only a
      // push with almost no air left does nothing.
      if (st.remaining < AIR_V2.styleMinAir) return reject(axis === 'flip' ? 'flip-needs-air' : 'spin-needs-air');
      st.phase = 'style';
      st.styleAxis = axis;
      st.styleDir = axis === 'spin' ? Math.sign(steer) : Math.sign(pitch);
      st.styleT = 0;
      st.styleOn = true;
      st.commitT = ctx.airT;
      out.push({ type: 'style', axis, dir: st.styleDir });
      return out;
    }
    st.rescued = rescued;
    st.axis = axis;
    st.dir = axis === 'spin' ? Math.sign(steer) : Math.sign(pitch);
    st.unit = axis === 'spin' ? SPIN_UNIT[st.vehicle] || 180 : 360;
    st.rate = (axis === 'spin' ? ctx.vehRates.spinRate : ctx.vehRates.flipRate) * (ctx.rateMul || 1);
    st.capUnits = cap;
    st.capNow = cap;
    st.unitsTarget = 1;
    st.phase = 'rotating';
    st.holding = true;
    st.commitT = ctx.airT;
    out.push({ type: 'commit', axis, dir: st.dir });
  }

  if (st.phase === 'rotating') {
    const along = st.axis === 'spin' ? steer * st.dir : pitch * st.dir;
    // A key or stick holds while pushed. A touch thumb holds while it stays on the glass: thumbs relax back toward
    // the anchor mid-spin, and that drift must not read as letting go. Lifting it (or a clear push the other way)
    // finishes the trick.
    st.holding = along >= AIR_V2.holdThreshold || (!!input.stickHeld && along > -AIR_V2.commitThreshold);

    // Upgrade a young spin into one off-axis trick. Board and skis: down = cork, up = rodeo / misty, from 360.
    // Bike (MTB slopestyle): down = cork 360 / 720, up = flat 360 (laid flat like a frisbee).
    const bike = st.vehicle === 'bike';
    if (
      st.axis === 'spin' &&
      !st.offAxis &&
      st.angle < Math.max(st.unit * AIR_V2.upgradeFrac, st.rate * AIR_V2.upgradeTime) &&
      Math.abs(pitch) >= AIR_V2.upgradeThreshold &&
      st.capUnits >= (bike ? 1 : 2)
    ) {
      st.offAxis = bike ? (pitch > 0 ? 'flat' : 'cork') : pitch > 0 ? (st.vehicle === 'ski' ? 'misty' : 'rodeo') : 'cork';
      st.offAxisFrom = st.angle; // the tilt eases in from here, so a late upgrade never jumps
      st.rate *= AIR_V2.offAxisRateMul;
      st.unitsTarget = Math.max(st.unitsTarget, bike ? 1 : 2); // off-axis tricks start at 360
      out.push({ type: 'upgrade', offAxis: st.offAxis });
    }

    // What is still reachable from here at the fastest fitted rate (the count stops climbing past it)
    const reachable = st.angle + Math.max(0, st.remaining - AIR_V2.spotGap) * st.rate * AIR_V2.fitMax;
    // (the hard limit, not the count allowed at commit: a long air whose prediction grows can keep climbing)
    const hardMax = st.axis === 'spin' ? Math.round((SPIN_MAX[st.vehicle] || 1440) / st.unit) : FLIP_MAX;
    st.capNow = Math.max(Math.ceil((st.angle - 0.001) / st.unit), Math.min(hardMax, Math.floor(reachable / st.unit)));
    st.maxBound = st.capNow >= hardMax; // the limit, not the airtime, caps this one (a boss jump's long air)
    if (st.holding) {
      const want = Math.min(st.capNow, unitsDone(st) + 1);
      if (want > st.unitsTarget) st.unitsTarget = want;
      if (st.unitsTarget >= st.capNow && !st.maxSent) {
        st.maxSent = true;
        out.push({ type: 'max' });
      }
    } else {
      // released: finish the unit the rotation is in now (a release just past a boundary never turns it back)
      const into = Math.min(st.capNow, Math.ceil((st.angle - 0.001) / st.unit));
      if (into > st.unitsTarget) st.unitsTarget = into;
      if (AIR_V2.releaseCarry) {
        // momentum carries the rotation on: finish on the unit a natural pace reaches nearest touchdown
        const avail = Math.max(0, st.remaining - AIR_V2.spotGap - AIR_V2.finishLead);
        const carry = Math.min(st.capNow, Math.round((st.angle + avail * st.rate * AIR_V2.carryPace) / st.unit));
        if (carry > st.unitsTarget) st.unitsTarget = carry;
      }
      st.phase = 'finishing';
    }
  }

  if (st.phase === 'rotating' || st.phase === 'finishing') {
    const targetDeg = st.unitsTarget * st.unit;
    const remainingDeg = Math.max(0, targetDeg - st.angle);
    let wantOmega = st.rate;
    // Held into the hard limit on a very long air: pace every unit left to the limit across the air, so the count
    // doesn't race to the limit and hang there
    const paceToMax = AIR_V2.stretchFinish && st.phase === 'rotating' && st.maxBound;
    if (st.phase === 'finishing' || st.unitsTarget >= st.capNow || paceToMax) {
      // Assisted fit: finish one spot gap before touchdown, within the fit range
      // stretch after letting go and on a long air held into the limit; a count held to its airtime cap keeps the
      // brisk fit (it already ends close to touchdown)
      const stretch = AIR_V2.stretchFinish && (st.phase === 'finishing' || paceToMax);
      const lead = stretch ? AIR_V2.finishLead : 0;
      const avail = Math.max(0.05, st.remaining - AIR_V2.spotGap - lead);
      const fit = (paceToMax ? st.capNow * st.unit - st.angle : remainingDeg) / avail;
      const floor = stretch ? AIR_V2.finishMin : AIR_V2.fitMin;
      // (up to rescueMax: only a unit that no longer fits at fitMax asks for more, see capNow and rescueFits)
      wantOmega = Math.min(st.rate * AIR_V2.rescueMax, Math.max(st.rate * floor, fit));
    }
    // Ease out over the last few degrees so the rotation "sticks" instead of stopping dead
    if (st.phase === 'finishing' && remainingDeg < AIR_V2.easeOutDeg) {
      wantOmega *= Math.max(0.45, remainingDeg / AIR_V2.easeOutDeg);
    }
    // Ramp in (never instant full speed); omega never goes negative
    const accel = (st.rescued ? st.rate * AIR_V2.rescueMax : st.rate) / AIR_V2.rampIn; // a rescued unit snaps in faster
    if (st.omega < wantOmega) st.omega = Math.min(wantOmega, st.omega + accel * dt);
    else {
      // after letting go, ease down to the finishing pace (the last few degrees still brake quickly to stick it)
      const gentle = AIR_V2.stretchFinish && (st.phase === 'finishing' || paceToMax) && remainingDeg >= AIR_V2.easeOutDeg;
      st.omega = Math.max(wantOmega, st.omega - (gentle ? st.rate / AIR_V2.finishDecel : accel * 2) * dt);
    }

    const step = st.omega * dt;
    const atCap = st.unitsTarget >= st.capNow;
    if ((st.phase === 'finishing' || atCap) && step >= remainingDeg) {
      // Done: land exactly on the unit boundary and spot the landing
      st.angle = targetDeg;
      st.omega = 0;
      st.phase = 'spotted';
      st.spotT = 0;
      out.push({ type: 'spotted' });
    } else {
      st.angle += step;
    }
    const done = unitsDone(st);
    if (done > st.lastUnitsDone) {
      st.lastUnitsDone = done;
      out.push({ type: 'unit', units: done });
    }
  } else if (st.phase === 'spotted') {
    st.spotT += dt;
  }
  return out;
}

/** Off-axis tilt (deg) at the current progress: up and back to level over the trick, twice for doubles. */
export function offAxisTilt(st) {
  if (!st.offAxis || !st.unitsTarget) return 0;
  const total = st.unitsTarget * st.unit;
  const from = st.offAxisFrom || 0;
  const p = Math.min(1, Math.max(0, (st.angle - from) / Math.max(1, total - from)));
  const humps = Math.max(1, offAxisInversions(st));
  // bike: a cork 360 leans well over without going upside down; a cork 720 goes past it; a flat spin lies flat
  const peak = st.vehicle === 'bike' ? (st.offAxis === 'flat' ? 65 : total >= 720 ? 110 : 80) : st.offAxis === 'rodeo' ? 125 : 105;
  return peak * Math.abs(Math.sin(Math.PI * p * humps));
}

/** Times the rider goes upside down (counted as flips for points and names). */
export function offAxisInversions(st) {
  if (!st.offAxis) return 0;
  const total = st.unitsTarget * st.unit;
  if (st.vehicle === 'bike') return st.offAxis === 'flat' ? 0 : total >= 1080 ? 2 : total >= 720 ? 1 : 0;
  return total >= 900 ? 2 : 1;
}

/** Legacy-compatible angles for the HUD, landing checks and old code. */
export function derivedAngles(st) {
  if (st.axis === 'spin') return { spinDeg: -st.dir * st.angle, flipDeg: 0 };
  if (st.axis === 'flip') return { spinDeg: 0, flipDeg: st.dir * st.angle };
  return { spinDeg: 0, flipDeg: 0 };
}

/** What the trick is worth so far: completed units only (no degree farming). */
export function trickSummary(st) {
  const done = unitsDone(st);
  if (st.axis === 'spin') {
    const spinDeg = done * st.unit;
    return { spinDeg, flips: st.offAxis && spinDeg >= 360 ? offAxisInversions(st) : 0, offAxis: st.offAxis, back: true };
  }
  if (st.axis === 'flip') return { spinDeg: 0, flips: done * (st.dir >= 0 ? 1 : -1), offAxis: '', back: st.dir >= 0 };
  return { spinDeg: 0, flips: 0, offAxis: '', back: true };
}

/**
 * Grade the touchdown by orientation. Returns { grade: 'perfect'|'clean'|'sketchy', err, switchLanding }.
 * No touchdown is a bail: however far off the rotation is, the rider rides away and the error costs speed
 * (landingSpeedKeep). `err` is in degrees: up to 180 for a flip landed upside down.
 */
export function gradeLanding(st, { grabbing }) {
  if (st.phase === 'none' || st.phase === 'window' || st.phase === 'straight' || st.phase === 'style') {
    return { grade: 'clean', err: 0, switchLanding: false, straight: true };
  }
  const unit = st.axis === 'spin' ? (st.vehicle === 'bike' ? 360 : 180) : 360;
  const mod = ((st.angle % unit) + unit) % unit;
  let err = Math.min(mod, unit - mod);
  let landedUnits = Math.round(st.angle / unit);
  if (st.axis === 'spin' && (st.phase === 'rotating' || st.phase === 'finishing') && mod > 0.001) {
    // Touched down mid-spin: momentum finishes it forwards (the rider swings round on the snow) unless it had only
    // just passed a boundary. Never turned back against the spin.
    const ahead = Math.ceil(st.angle / unit);
    landedUnits = ahead * unit - st.angle <= unit * AIR_V2.landCarryFrac ? ahead : ahead - 1;
    err = Math.abs(landedUnits * unit - st.angle);
  }
  if (st.offAxis) err = Math.max(err, offAxisTilt(st));
  const switchLanding = st.axis === 'spin' && st.vehicle !== 'bike' && landedUnits % 2 === 1;
  const isFlip = st.axis === 'flip';
  const front = isFlip && st.dir < 0;
  const tolMul = (front ? 0.8 : 1) * (st.vehicle === 'bike' ? 1.2 : 1);

  let grade;
  if (err <= AIR_V2.perfectDeg * tolMul && st.phase === 'spotted' && st.spotT >= AIR_V2.perfectSpot) grade = 'perfect';
  else if (err <= AIR_V2.settleDeg * tolMul) grade = 'clean';
  else grade = 'sketchy'; // under-rotation at any angle: sketchy, never a bail
  // Trial build: a grab still held at touchdown can't be PERFECT (the plan says SKETCHY; softened because the
  // second finger is also Nitro on the ground today, see PLAN.md section 16)
  if (grabbing && grade === 'perfect') grade = 'clean';
  return { grade, err, switchLanding };
}

/**
 * Share of speed kept through a SKETCHY touchdown `err` degrees from finished, after `airT` seconds of air.
 * A smooth curve instead of a crash: 25 degrees off keeps about 95%, 45 keeps 85%, 90 or more (sideways, or a
 * flip landed on its back) keeps 70%. Half that cost on a long air.
 */
export function landingSpeedKeep(err, airT = 0) {
  const e = (Math.min(90, Math.max(0, err)) * Math.PI) / 180;
  const long = Math.min(1, Math.max(0, (airT - AIR_V2.sloppyAir0) / (AIR_V2.sloppyAir1 - AIR_V2.sloppyAir0)));
  return 1 - AIR_V2.sloppyK * (1 - 0.5 * long) * Math.sin(e) ** 2;
}

/** Input debug: the caps a push would get right now, per axis. */
export function previewCaps(st, vehRates) {
  const usable = st.remaining - AIR_V2.spotGap;
  return { spin: capFor(st, vehRates, 'spin', usable), flip: capFor(st, vehRates, 'flip', usable), spinUnit: SPIN_UNIT[st.vehicle] || 180 };
}
