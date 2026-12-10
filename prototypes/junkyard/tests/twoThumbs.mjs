// Two simulated thumbs on the real touch path (two-thumb bot test, 9 Dec). The rider rides the main line on the
// autopilot's steering (a player holding a line); every touch is fed as pointer samples into the real recogniser
// (src/input/gestures.js, with a landscape phone screen so Throw and Hold is on) and the real control
// (src/input/control.js), and the rider (src/sim/rider.js) steps on the game's fixed step with the game's world clock
// (the recogniser runs on real milliseconds, the rider on simulation seconds, as in game.js). Nothing is called on
// the rider's trick API directly: a move comes out only if the thumbs' strokes are read as it.
//
// A trial is one air off one kicker. The script is a list of thumb actions timed from the take-off (negative: before
// the lip). Each action is played with human jitter drawn from a seeded generator: the start time, the stroke's angle
// (a diagonal drifts toward the nearer axis), its length and speed, a bowed path, finger wobble, the 120 Hz sample
// clock's jitter, where the thumb lands, how long a tap or a still press lasts, and (sometimes) the left thumb still
// down from steering through the take-off.
//
// This is a model of a thumb, not a phone: no screen latency, no palm, no missed touch, no glare. See
// /mnt/project-files/move-list/TWO-THUMB-BOT-TEST.md.
import { createRider } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { SPAWN } from '../src/park/zones.js';
import { createRecognizer } from '../src/input/gestures.js';
import { createControl } from '../src/input/control.js';
import { SIM, worldRate, airClockOn } from '../src/config.js';

export const SCREEN = { w: 844, h: 390 }; // a landscape phone (CSS px); the left 40% (x < 337) is the hold thumb
const DEG = Math.PI / 180;
const DT = SIM.DT;

export function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const gauss = (rnd) => { let u = 0; while (u === 0) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()); };

// screen angles: 0 right, 90 down (y grows downward)
export const ANG = { right: 0, 'down-right': 45, down: 90, 'down-left': 135, left: 180, 'up-left': 225, up: 270, 'up-right': 315 };

/**
 * The thumb's error model. `typical`: a player who knows the move and is not rushed. `sloppy`: rushed, the worst case
 * touch-check models (a diagonal 21 to 22 degrees toward the nearer axis is inside its spread).
 *   angleSd       straight strokes' angle spread (deg, 1 sd)
 *   diagSd        diagonals' spread
 *   diagDrift     a diagonal's mean pull toward the nearer axis (deg; which axis is random each stroke)
 *   timeSd        the start time's spread around the intended moment (s, 1 sd)
 *   cueSd         the same for a tap timed to a cue on screen (the gold zone, the landing ring)
 *   lenFlick      throw flick length range (px)    msFlick  its duration range (ms)
 *   lenStick      left thumb swipe length range    msStick  its duration range
 *   tapMs         tap duration range               homeJit  where the thumb lands, +- px
 *   overlap       share of trials where the left thumb is still down from steering through the take-off
 */
export const PROFILES = {
  typical: { angleSd: 8, diagSd: 11, diagDrift: 7, timeSd: 0.07, cueSd: 0.045, lenFlick: [34, 85], msFlick: [55, 170], lenStick: [26, 55], msStick: [60, 170], tapMs: [45, 150], homeJit: 45, overlap: 0.3, bow: 6, wobble: 1.0 },
  sloppy: { angleSd: 11, diagSd: 15, diagDrift: 12, timeSd: 0.11, cueSd: 0.065, lenFlick: [28, 95], msFlick: [50, 230], lenStick: [23, 60], msStick: [50, 240], tapMs: [40, 190], homeJit: 70, overlap: 0.5, bow: 10, wobble: 1.6 },
};

const RIGHT_HOME = [640, 225], LEFT_HOME = [170, 255];

/** The first take-off of each kicker on the autopilot's main line, timed (real ms on the game's clock). */
const LIP_CACHE = new Map();
function lipTime(from) {
  if (LIP_CACHE.has(from)) return LIP_CACHE.get(from);
  const o = rideAir({ from, actions: [], rnd: mulberry32(1), prof: PROFILES.typical, overlap: false });
  LIP_CACHE.set(from, { realMs: o.takeoffReal, air: o.air });
  return LIP_CACHE.get(from);
}
export const kickerAir = (from) => lipTime(from).air;

/**
 * One air off `from` with thumb `actions` (built by the helpers below, times in real seconds from the take-off).
 * Returns { r, events (from the take-off on, each with ta in sim s), land, air, takeoff, takeoffReal }.
 */
export function rideAir({ from, actions, rnd, prof, overlap }) {
  const r = createRider({ spawn: SPAWN });
  const ap = createAutopilot({ line: 'main', railPops: true, tricks: false });
  let now = 0; // real ms
  const rec = createRecognizer({ inAir: () => r.mode === 'AIR', mode: () => r.mode, kickerRun: () => !!r.kickerRun, crouchZone: () => !!r.crouchZone, wallNear: () => !!r.wallRide || !!r.wallAhead, screen: () => SCREEN });
  const source = { drain: () => { const ev = rec.drain(); if (globalThis.__TT_LOG) globalThis.__TT_LOG.push(...ev.map((e) => ({ ...e, now, mode: r.mode }))); return ev; }, steer: () => rec.steer, holding: () => rec.holding, press: () => rec.press, pressDir: () => rec.pressDir, grab: () => rec.grab, grabDir: () => rec.grabDir, grabPlace: () => rec.grabPlace, screen: () => SCREEN, throwOn: () => true };
  const control = createControl(source);
  const queue = []; // [real ms, fn]
  const lip = actions.length || overlap ? lipTime(from).realMs : null;
  const push = (t, fn) => queue.push([t, fn]);
  let ids = 1;
  const watchers = []; // (now, r) => true once done: actions timed to the rider (the landing ring)
  const ctx = { rnd, prof, push, rec, newId: () => ids++, watch: (fn) => watchers.push(fn) };
  // pre-lip actions are scheduled on the reference ride's lip time; air actions when the take-off happens
  const pre = actions.filter((a) => a.at < 0), inAir = actions.filter((a) => a.at >= 0);
  for (const a of pre) a.play(ctx, lip + a.at * 1000);
  let leftRest = null;
  if (overlap) {
    // the left thumb steering down to the lip (still, a little wobble) and lifted some time after the take-off, unless an air action takes it over
    leftRest = { id: ctx.newId(), x: LEFT_HOME[0] + (rnd() - 0.5) * prof.homeJit, y: LEFT_HOME[1] + (rnd() - 0.5) * prof.homeJit };
    const t0 = lip - 600 - rnd() * 600;
    push(t0, () => rec.down(leftRest.id, leftRest.x, leftRest.y, t0));
    for (let t = t0 + 8; t < lip + 2000; t += 8) { const tt = t; push(tt, () => { if (!leftRest.gone) rec.move(leftRest.id, leftRest.x + (rnd() - 0.5) * prof.wobble, leftRest.y + (rnd() - 0.5) * prof.wobble, tt); }); }
  }
  ctx.leftRest = leftRest;
  let airK = 0, seen = 0, t0 = null, takeoffReal = null, takeoff = null, done = null;
  const events = [];
  for (let i = 0; i < 120 * 400; i++) {
    const rate = airClockOn() ? worldRate(airK) : SIM.WORLD_RATE;
    const realDt = (DT / rate) * 1000;
    now += realDt;
    airK = Math.max(0, Math.min(1, airK + (r.mode === 'AIR' ? realDt / 1000 / SIM.AIR_IN : -realDt / 1000 / SIM.AIR_OUT)));
    queue.sort((a, b) => a[0] - b[0]);
    while (queue.length && queue[0][0] <= now) { const [, fn] = queue.shift(); fn(); }
    for (let w = watchers.length - 1; w >= 0; w--) if (watchers[w](now, r)) watchers.splice(w, 1);
    queue.sort((a, b) => a[0] - b[0]);
    while (queue.length && queue[0][0] <= now) { const [, fn] = queue.shift(); fn(); }
    rec.tick(now);
    const ai = ap.input(r);
    const ci = control.input(r);
    let inp;
    if (r.mode === 'AIR') inp = ci;
    else inp = { ...ai, ...ci, steer: ai.steer, lean: ai.lean ?? ai.steer, pop: !!(ai.pop || ci.pop) };
    r.step(DT, inp);
    for (; seen < r.events.length; seen++) {
      const e = { ...r.events[seen] };
      if (t0 === null && e.type === 'takeoff' && e.from === from) {
        t0 = r.time; takeoffReal = now; takeoff = { ...e, switchAt: r.switch };
        if (leftRest) { const lift = now + (0.05 + rnd() * 0.35) * 1000; push(lift, () => { if (!leftRest.taken && !leftRest.gone) { leftRest.gone = true; rec.up(leftRest.id, leftRest.x, leftRest.y, lift); } }); }
        for (const a of inAir) a.play(ctx, now + a.at * 1000, e);
      }
      if (t0 !== null) events.push({ ...e, ta: r.time - t0 });
      if (t0 !== null && (e.type === 'land' || e.type === 'bail') && !done) done = { land: e.type === 'land' ? e : null, bail: e.type === 'bail', T: r.time - t0, at: now };
      if (done && e.type === 'stomp') done.stomp = e.kind; // (a late STOMP comes just after the touchdown)
    }
    // ride on 0.3 s past the touchdown (a landing tap may still come, late), then report
    if (done && now - done.at >= 300) {
      return { r, events, land: done.land, bail: done.bail, stomp: done.stomp || (done.land && done.land.stomp) || null, air: takeoff.air, takeoff, takeoffReal, T: done.T };
    }
  }
  throw new Error(`no air off ${from}`);
}

// ---- the thumb's strokes (each returns an action { at, play(ctx, startMs, takeoff) })
const U = (rnd, [a, b]) => a + (b - a) * rnd();
const flickProfile = (s) => s * s * (3 - 2 * s) * 0.4 + s * 0.6;
const minjerk = (s) => s * s * s * (10 - 15 * s + 6 * s * s);

/** The angle a thumb actually strokes when it aims at `dir`. */
export function aimAngle(dir, rnd, prof) {
  const ideal = ANG[dir];
  const diag = dir.includes('-');
  if (!diag) return ideal + gauss(rnd) * prof.angleSd;
  return ideal + (rnd() < 0.5 ? -1 : 1) * prof.diagDrift + gauss(rnd) * prof.diagSd;
}

function home(ctx, side) {
  const h = side === 'left' ? LEFT_HOME : RIGHT_HOME;
  return [h[0] + (ctx.rnd() - 0.5) * ctx.prof.homeJit, h[1] + (ctx.rnd() - 0.5) * ctx.prof.homeJit];
}
/** Queue a stroke of finger f from (x0, y0) by (dx, dy) over ms (samples every ~8 ms), bowed; returns the end. */
function stroke(ctx, f, t0, x0, y0, deg, len, ms, profile) {
  const { rnd, prof, push, rec } = ctx;
  const dx = Math.cos(deg * DEG) * len, dy = Math.sin(deg * DEG) * len, nx = -Math.sin(deg * DEG), ny = Math.cos(deg * DEG);
  const bow = (rnd() * 2 - 1) * prof.bow;
  for (let k = 8; k < ms + 8; k += 8) {
    const tt = Math.min(ms, k + (k < ms ? (rnd() * 2 - 1) * 1.5 : 0)), s = tt / ms, e = profile(s), b = bow * Math.sin(Math.PI * s);
    const px = x0 + dx * e + nx * b + (s < 1 ? (rnd() - 0.5) * prof.wobble : 0), py = y0 + dy * e + ny * b + (s < 1 ? (rnd() - 0.5) * prof.wobble : 0);
    push(t0 + tt, () => rec.move(f, px, py, t0 + tt));
  }
  return [x0 + dx, y0 + dy, t0 + ms];
}
/** Keep finger f near (x, y) from t0 to t1 (wobble only). */
function rest(ctx, f, x, y, t0, t1) {
  for (let t = t0 + 8; t < t1; t += 8) { const tt = t; ctx.push(tt, () => ctx.rec.move(f, x + (ctx.rnd() - 0.5) * ctx.prof.wobble, y + (ctx.rnd() - 0.5) * ctx.prof.wobble, tt)); }
}
const jitT = (ctx, at) => at + gauss(ctx.rnd) * ctx.prof.timeSd;

/**
 * Right thumb: a flick toward `dir` at `at` s (jittered). Options: `wind` extra degrees of circling after the flick
 * (keep circling: 180 more per half circle for a spin, 360 per circle for a flip), `keep` ms the thumb stays down after.
 */
export function flick(dir, at, { wind = 0, keep = null, jitter = true } = {}) {
  return {
    at,
    play(ctx, start) {
      const { rnd, prof, push, rec } = ctx;
      const t0 = jitter ? start + gauss(rnd) * prof.timeSd * 1000 : start;
      const id = ctx.newId();
      let [x, y] = home(ctx, 'right');
      const x0 = x, y0 = y;
      push(t0, () => rec.down(id, x0, y0, t0));
      const deg = aimAngle(dir, rnd, prof);
      const len = U(rnd, prof.lenFlick), ms = U(rnd, prof.msFlick);
      let t1;
      [x, y, t1] = stroke(ctx, id, t0 + 10 + rnd() * 25, x, y, deg, len, ms, flickProfile);
      if (wind > 0) {
        // keep circling: a circle of radius 28 to 45 px, turning the way the stroke curls (either way counts), at
        // 0.8 to 1.6 turns a second, overshooting or falling short of the intended turn by up to +-25 degrees
        const R = 28 + rnd() * 17, turns = (wind + (rnd() * 2 - 1) * 25) / 360, rate = 0.8 + rnd() * 0.8, dur = (turns / rate) * 1000, sgn = rnd() < 0.5 ? -1 : 1;
        const h0 = deg * DEG; // heading now: the stroke's; the circle carries on along it, curling to one side
        const cx = x + Math.cos(h0 + sgn * Math.PI / 2) * R, cy = y + Math.sin(h0 + sgn * Math.PI / 2) * R;
        const a0 = Math.atan2(y - cy, x - cx);
        for (let k = 8; k <= dur; k += 8) {
          const a = a0 + sgn * 2 * Math.PI * turns * (k / dur), px = cx + Math.cos(a) * R, py = cy + Math.sin(a) * R, tt = t1 + k;
          push(tt, () => rec.move(id, px, py, tt));
          x = px; y = py;
        }
        t1 += dur;
      }
      const k = keep == null ? rnd() * 60 : keep;
      const fx = x, fy = y, tu = t1 + k;
      if (k > 8) rest(ctx, id, fx, fy, t1, tu);
      push(tu, () => rec.up(id, fx, fy, tu));
    },
  };
}

/**
 * A tap of `side` ('right' | 'left') at `at`. `cued`: timed to something on screen (the gold zone, the landing ring),
 * so the spread is the profile's cueSd, not its timeSd.
 */
export function tap(side, at, { jitter = true, cued = false, beforeLand = null } = {}) {
  return {
    at: beforeLand != null ? 0 : at,
    play(ctx, start, takeoff) {
      const { rnd, prof, push, rec } = ctx;
      // beforeLand: timed to this air's own landing ring (it follows the prediction, a late pop included): the thumb
      // goes down when the landing is `beforeLand` s away, give or take the cue spread
      if (beforeLand != null) {
        const aim = beforeLand - (jitter ? gauss(rnd) * (cued ? prof.cueSd : prof.timeSd) : 0);
        let td = null; // the predicted touchdown (real ms), followed while in the air
        ctx.watch((now, r) => {
          const lv = r.mode === 'AIR' && r.landView ? r.landView() : null;
          if (lv) { td = now + lv.left * 1000; if (lv.left > aim) return false; tapAt(ctx, side, now + 0.01); return true; }
          if (td == null || r.mode === 'AIR') return false;
          tapAt(ctx, side, Math.max(now + 0.01, td - aim * 1000)); return true; // a late tap, after the touchdown
        });
        return;
      }
      const t0 = jitter ? start + gauss(rnd) * (cued ? prof.cueSd : prof.timeSd) * 1000 : start;
      tapAt(ctx, side, t0);
    },
  };
}
function tapAt(ctx, side, t0) {
  const { rnd, prof, push, rec } = ctx;
  if (side === 'left' && ctx.leftRest && !ctx.leftRest.gone) { // the resting thumb lifts first, then taps
    const lr = ctx.leftRest, tl = t0 - 40;
    push(tl, () => { if (!lr.gone) { lr.gone = true; rec.up(lr.id, lr.x, lr.y, tl); } });
  }
  const id = ctx.newId(), [x, y] = home(ctx, side), ms = U(rnd, prof.tapMs), mv = rnd() * 6, a = rnd() * 2 * Math.PI;
  push(t0, () => rec.down(id, x, y, t0));
  push(t0 + ms / 2, () => rec.move(id, x + Math.cos(a) * mv / 2, y + Math.sin(a) * mv / 2, t0 + ms / 2));
  push(t0 + ms, () => rec.up(id, x + Math.cos(a) * mv, y + Math.sin(a) * mv, t0 + ms));
}

/** Right thumb put down and kept still from `at` for `hold` s (lawn dart, or the second hand). */
export function still(at, hold, { jitter = true } = {}) {
  // hold: a number (s) or a [min, max] range the player's press lasts
  return {
    at,
    play(ctx, start) {
      const { rnd, prof, push, rec } = ctx;
      const t0 = jitter ? start + gauss(rnd) * prof.timeSd * 1000 : start;
      const id = ctx.newId(), [x, y] = home(ctx, 'right');
      const h = Array.isArray(hold) ? U(rnd, hold) : hold + gauss(rnd) * prof.timeSd;
      const t1 = t0 + Math.max(60, h * 1000);
      push(t0, () => rec.down(id, x, y, t0));
      rest(ctx, id, x, y, t0, t1);
      push(t1, () => rec.up(id, x, y, t1));
    },
  };
}

/**
 * Left thumb (the grab stick): put down (or, if it is still down from steering, taken over) and swiped toward `dir`
 * ('press': kept still) at `at`, kept until `hold` s later (or `until` s from the take-off, never past `lastBefore`
 * s before the predicted landing), then lifted. Options: `jitter`.
 */
export function stick(dir, at, { hold = 0.6, lastBefore = null, jitter = true } = {}) {
  return {
    at,
    play(ctx, start, takeoff) {
      const { rnd, prof, push, rec } = ctx;
      const t0 = jitter ? start + gauss(rnd) * prof.timeSd * 1000 : start;
      let id, x, y;
      const lr = ctx.leftRest;
      // a thumb still resting from the ride swipes from where it is (the stick's rules for a ground thumb apply)
      // (a press is asked with a fresh touch: the cheat sheet's "put the left thumb down", so a resting thumb lifts first)
      if (lr && !lr.gone && !lr.taken && dir === 'press') { lr.taken = true; lr.gone = true; const tl = t0 - 60 - rnd() * 60; push(tl, () => rec.up(lr.id, lr.x, lr.y, tl)); }
      if (lr && !lr.gone && !lr.taken) { lr.taken = true; id = lr.id; x = lr.x; y = lr.y; }
      else { id = ctx.newId(); [x, y] = home(ctx, 'left'); const x0 = x, y0 = y; push(t0, () => rec.down(id, x0, y0, t0)); }
      if (lr && id === lr.id) lr.gone = true; // the wobble loop stops; this action owns the finger now
      const tEnd = t0 + (hold + gauss(rnd) * prof.timeSd) * 1000;
      // the thumb lifts after `hold`, or as the landing comes (`lastBefore` s before it, give or take), whichever is first
      const liftNear = lastBefore != null ? lastBefore + (rnd() - 0.5) * 0.1 : null;
      let lifted = false;
      const lift = (tu, ex, ey) => { if (lifted) return; lifted = true; push(tu, () => rec.up(id, ex, ey, tu)); };
      let ex = x, ey = y, t1 = t0;
      if (dir === 'press') rest(ctx, id, x, y, t0, Math.max(t0 + 60, tEnd));
      else {
        const wait = 15 + rnd() * 50;
        const deg = aimAngle(dir, rnd, prof), len = U(rnd, prof.lenStick), ms = U(rnd, prof.msStick);
        [ex, ey, t1] = stroke(ctx, id, t0 + wait, x, y, deg, len, ms, minjerk);
        rest(ctx, id, ex, ey, t1, Math.max(t1 + 20, tEnd));
      }
      const tu = Math.max(dir === 'press' ? t0 + 60 : t1 + 20, tEnd);
      push(tu, () => { if (!lifted) { lifted = true; rec.up(id, ex, ey, tu); } });
      if (liftNear != null) ctx.watch((now, r) => {
        if (lifted || now >= tu) return true;
        const lv = r.mode === 'AIR' && r.landView ? r.landView() : null;
        if (now < t1 + 20 || !lv || lv.left > liftNear) return r.mode !== 'AIR' && now > t0;
        lift(now + 1, ex, ey); return true;
      });
    },
  };
}

// ---- reading what came out
export const trickNames = (o) => (o.land ? o.land.tricks.map((t) => t.name) : []);
/** The grabs that latched this air (ids; a two-hand grab by its two-hand id), if the landing scored a grab. */
export const grabIds = (o) => (o.land && o.land.tricks.some((t) => t.family === 'grab') ? o.events.filter((e) => e.type === 'grab-latch' || e.type === 'grab-two').map((e) => e.grab) : []);
export const grabNames = (o) => (o.land ? o.land.tricks.filter((t) => t.family === 'grab').map((t) => t.name.replace(/^TWEAKED /, '')) : []);
export function summary(o) {
  if (!o.land) return 'BAIL';
  const n = o.land.tricks.map((t) => t.name).filter((x) => x);
  return n.length ? n.join(' + ') : '(nothing)';
}
