// Steering right after a landing, measured with simulated thumbs on the real touch path (coin, 10 Dec: "when I land
// there's a delay before I can steer again ... I have to swipe left or right repeatedly before it registers").
//
// The rider rides the main line on the autopilot up to a kicker; in the air the thumbs are read as in the game; from
// the touchdown on the rider steers only from the thumbs (the recogniser in src/input/gestures.js and the control in
// src/input/control.js, with a landscape phone screen so Throw and Hold is on). A scripted sideways swipe starts at a
// chosen moment around the touchdown and is kept down; we record, step by step, the steer the control hands the
// rider and the rider's own smoothed steer, and report how long after the swipe began each reached a level.
//
// The same swipe on plain snow well away from any air is the reference: whatever it takes there is the normal
// response, and anything more around a landing is the delay.
import { createRider } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { SPAWN } from '../src/park/zones.js';
import { createRecognizer } from '../src/input/gestures.js';
import { createControl } from '../src/input/control.js';
import { SIM, worldRate, airClockOn } from '../src/config.js';

export const SCREEN = { w: 844, h: 390 };
const DT = SIM.DT;
export const RIGHT_HOME = [640, 225], LEFT_HOME = [170, 255];

/**
 * One ride on the main line to the `airN`-th air of at least `minAir` s, then `afterMs` real ms past its touchdown.
 * `script(ctx)` adds thumb actions: ctx.at(realMs, fn) with times relative to the reference touchdown (see `landAt`).
 * Returns { land, trace: [{ t (real ms from the touchdown), ctrl (steer handed to the rider), steer (rider's), mode }] }.
 */
export function ride({ script = null, landRef = null, airN = 1, minAir = 0.5, afterMs = 2200, playerFrom = -Infinity } = {}) {
  const r = createRider({ spawn: SPAWN });
  const ap = createAutopilot({ line: 'main', railPops: true, tricks: false });
  let now = 0;
  const rec = createRecognizer({ inAir: () => r.mode === 'AIR', mode: () => r.mode, kickerRun: () => !!r.kickerRun, crouchZone: () => !!r.crouchZone, wallNear: () => !!r.wallRide || !!r.wallAhead, screen: () => SCREEN });
  const source = { drain: () => rec.drain(), steer: () => rec.steer, holding: () => rec.holding, press: () => rec.press, pressDir: () => rec.pressDir, grab: () => rec.grab, grabDir: () => rec.grabDir, grabPlace: () => rec.grabPlace, screen: () => SCREEN, throwOn: () => true };
  const control = createControl(source);
  const queue = [];
  const ctx = { rec, at: (t, fn) => queue.push([landRef + t, fn]) };
  if (script && landRef != null) script(ctx);
  let airK = 0, seen = 0, airs = 0, landReal = null, land = null, air0 = null;
  const trace = [];
  for (let i = 0; i < 120 * 600; i++) {
    const rate = airClockOn() ? worldRate(airK) : SIM.WORLD_RATE;
    const realDt = (DT / rate) * 1000;
    now += realDt;
    airK = Math.max(0, Math.min(1, airK + (r.mode === 'AIR' ? realDt / 1000 / SIM.AIR_IN : -realDt / 1000 / SIM.AIR_OUT)));
    queue.sort((a, b) => a[0] - b[0]);
    while (queue.length && queue[0][0] <= now) queue.shift()[1](now);
    rec.tick(now);
    const ai = ap.input(r);
    const ci = control.input(r);
    // the player steers from `playerFrom` ms before the reference touchdown on (the autopilot lines up the kicker)
    const player = landRef != null && now >= landRef + playerFrom;
    const inp = r.mode === 'AIR' || player ? ci : { ...ai, ...ci, steer: ai.steer, lean: ai.lean ?? ai.steer, pop: !!(ai.pop || ci.pop) };
    r.step(DT, inp);
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'takeoff' && air0 === null && landReal === null) air0 = r.time;
      if ((e.type === 'land' || e.type === 'bail') && air0 !== null && landReal === null) {
        if (r.time - air0 >= minAir && ++airs === airN) { landReal = now; land = { ...e, air: r.time - air0 }; }
        air0 = null;
      }
    }
    if (landRef != null) trace.push({ t: now - landRef, ctrl: inp.steer || 0, steer: r.steer, mode: r.mode, zone: !!(r.crouchZone || r.kickerRun) });
    if (landReal !== null && now - landReal >= afterMs) return { land, landReal, trace, r };
    if (landRef != null && now - landRef >= afterMs) return { land, landReal, trace, r }; // (a swipe may steer the rider off the line)
  }
  throw new Error('no landing');
}

/** Real ms of the touchdown on the reference ride (no thumbs). */
export function landAt(opts = {}) { return ride(opts).landReal; }

/** A sideways stroke: down at (x, y), `px` to the side over `ms` (smooth), then kept still. Samples every 8 ms. */
export function swipe(ctx, startMs, { id = 1, x = RIGHT_HOME[0], y = RIGHT_HOME[1], px = 70, ms = 90, hold = 1500, down = true } = {}) {
  if (down) ctx.at(startMs, (t) => ctx.rec.down(id, x, y, t));
  for (let k = 8; k <= ms; k += 8) {
    const s = k / ms, e = s * s * (3 - 2 * s);
    ctx.at(startMs + k, (t) => ctx.rec.move(id, x + px * e, y, t));
  }
  ctx.at(startMs + ms, (t) => ctx.rec.move(id, x + px, y, t));
  for (let k = ms + 8; k <= ms + hold; k += 8) ctx.at(startMs + k, (t) => ctx.rec.move(id, x + px + (k % 16 ? 0.4 : -0.4), y, t));
}

/** A thumb put down at `t0` and kept (nearly) still until `t1` (lifted then, unless t1 is null). */
export function rest(ctx, t0, t1, { id = 9, x = LEFT_HOME[0], y = LEFT_HOME[1] } = {}) {
  ctx.at(t0, (t) => ctx.rec.down(id, x, y, t));
  const end = t1 ?? t0 + 4000;
  for (let k = t0 + 8; k < end; k += 8) ctx.at(k, (t) => ctx.rec.move(id, x + (k % 16 ? 0.3 : -0.3), y, t));
  if (t1 != null) ctx.at(t1, (t) => ctx.rec.up(id, x, y, t));
}

/**
 * From a trace and the swipe's start (ms from the touchdown): `steer`, ms from the later of the swipe's start and the
 * touchdown until the rider's steer on the snow reaches `lvl` (null: never within 600 ms); `mean`, the rider's mean
 * steer over the first 300 ms on the snow from then.
 */
export function response(trace, start, lvl = 0.5, sign = 1) {
  const from = Math.max(start, 0);
  let steer = null, mean = 0, n = 0;
  for (const s of trace) {
    if (s.t < from || s.t > from + 600 || s.mode !== 'RIDE') continue;
    if (steer === null && s.steer * sign >= lvl) steer = s.t - from;
    if (s.t <= from + 300) { mean += s.steer * sign; n++; }
  }
  return { steer, mean: n ? mean / n : 0 };
}
