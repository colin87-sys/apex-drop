// Trick depth (FABLE-TRICK-DEPTH-PLAN sections 2 and 3): rail stances, switch-ups, ground presses, manuals and
// butter spins, the charged pop, the pre-wind buffer, the wall tap and wall bonk windows, and the line rules that
// go with them (the manual freeze and the ground refresh limit). Pure: no three.js, no DOM, no rider. The rider
// calls in at its own sites (stages 1, 2 and 5); until then nothing in the game uses this file.
//
//   const j = createJib(emit);
//   rails   j.railStart({ wall, steer, pressDir, on }) / j.railStep(dt, input, { left }) / j.railEnd()
//   ground  j.groundStep(dt, input, { speed, surface, flat }) / j.groundEnd(why)
//   pre-wind j.noteFlick(dir, now, { arm }) / j.takePrewind(kind, now)
//   walls   j.tap(now) / j.wallHit(now, { air, solid }) / j.bonk(now)
//   view    j.view()  (section 4.1)
// Times are seconds, angles radians, speeds m/s. `input` is control.js's: steer, pressDir, switchUp, butter, hold,
// pop, popPress, release.
import { JIB, AIR, RAILS2 } from '../config.js';
import { ENTRY_STANCE } from './railEntry.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// ---- rail stances (section 1.4: the 9-cell pad from the lean and the press)

export const STANCES = ['5050', 'boardslide', 'lipslide', 'nosepress', 'tailpress', 'noseslide', 'tailslide', 'noseblunt', 'bluntslide'];
export const STANCE_NAMES = {
  '5050': '50-50', boardslide: 'BOARDSLIDE', lipslide: 'LIPSLIDE', nosepress: 'NOSE PRESS', tailpress: 'TAIL PRESS',
  noseslide: 'NOSE SLIDE', tailslide: 'TAIL SLIDE', noseblunt: 'NOSE BLUNT', bluntslide: 'BLUNT SLIDE',
  // rails 2 (?rails=2): the board lands or turns to face the other way along the rail
  sw5050: 'SW 50-50', swnosepress: 'SW NOSE PRESS', swtailpress: 'SW TAIL PRESS',
};
/** The stance clip a rails 2 stance is drawn with: the switch stances use their forward clip (the rider is turned by r.switch). */
export const BASE_STANCE = { sw5050: '5050', swnosepress: 'nosepress', swtailpress: 'tailpress' };
const PAD = { // [lean][press]
  '-1': { up: 'noseslide', null: 'boardslide', down: 'tailslide' },
  0: { up: 'nosepress', null: '5050', down: 'tailpress' },
  1: { up: 'noseblunt', null: 'lipslide', down: 'bluntslide' },
};
/** The stance for a lean (-1 left, 0, 1 right) and a press ('up' | 'down' | null). */
export const stanceCell = (lean, pressDir) => PAD[lean][pressDir || null];
/**
 * The lean from the steer with hysteresis: in past LEAN_IN, out under LEAN_OUT. With a press on (`pressed`) the
 * diagonal assist lowers both (LEAN_IN_DIAG, LEAN_OUT_DIAG), as the recogniser lowers the press with a lean on.
 */
export function leanOf(steer, prev = 0, pressed = false) {
  const lin = pressed ? JIB.LEAN_IN_DIAG : JIB.LEAN_IN, lout = pressed ? JIB.LEAN_OUT_DIAG : JIB.LEAN_OUT;
  if (prev && Math.sign(steer) === prev && Math.abs(steer) >= lout) return prev;
  return steer < -lin ? -1 : steer > lin ? 1 : 0;
}
/** Which column a stance is in: -1 boardslide side, 0 middle, 1 lipslide side. */
export const columnOf = (stance) => (['boardslide', 'noseslide', 'tailslide'].includes(stance) ? -1 : ['lipslide', 'noseblunt', 'bluntslide'].includes(stance) ? 1 : 0);
/** The board's yaw across the rail for the view: 0, -PI/2 (boardslide column), +PI/2 (lipslide column). */
export const stanceYaw = (stance) => (columnOf(stance) * Math.PI) / 2;

/** A stance's effective seconds for points: 50-50 (and a wall ride) as ridden, the rest full, then half, then nothing. */
export function effTime(stance, t) {
  if (stance === '5050' || stance === 'wall') return t;
  return Math.min(t, JIB.FULL_TIME) + 0.5 * clamp(t - JIB.FULL_TIME, 0, JIB.HALF_TIME);
}
/** The rail multiplier (x1 to x1.75) of a grind summary. */
export function railMultiplier({ counted = [], switchUps = 0, on = null }) {
  const steps = Math.max(0, counted.length - 1) + Math.min(switchUps, JIB.SWITCH_UP_COUNTED) + (on ? 1 : 0);
  return 1 + JIB.RAIL_MUL_STEP * Math.min(JIB.RAIL_MUL_STEPS, steps);
}
/**
 * A grind's base points (section 3.1). A no-input grind (50-50 only) is exactly today's 100 + 300 t. A wall ride is
 * one stance with weight 1.3 (REDIRECT adds 100).
 */
export function railPoints(sum) {
  let sec = 0;
  for (const [st, t] of Object.entries(sum.held)) sec += (sum.wall ? 1.3 : JIB.STANCE_W[st]) * effTime(sum.wall ? 'wall' : st, t);
  const extra = 150 * Math.max(0, sum.counted.length - 1) + 200 * Math.min(sum.switchUps, JIB.SWITCH_UP_COUNTED);
  return (100 + 300 * sec + extra) * railMultiplier(sum) + (sum.redirect ? JIB.REDIRECT : 0);
}

/**
 * Spin on and spin out naming (sections 2.3, 3.1). `base` is the air director's name ('FS 180'); `side` is the
 * flick's side ('left' | 'right'); the quarter is credited when the stance is in a slide column on the same side
 * (a spin on: the stance locked into; a spin out: the stance popped from). A spin out the other way from the spin
 * on is a PRETZEL. Returns { name, quarter, pretzel, add } (add: points on top of the spin's own, before ON_OUT_MUL).
 */
export function spinName(base, { on = false, out = false, side = null, stance = '5050', onSide = null } = {}) {
  const col = columnOf(stance), s = side === 'left' ? -1 : side === 'right' ? 1 : 0;
  const quarter = !!(s && col === s);
  let name = base;
  if (quarter) name = name.replace(/(\d+)/, (d) => String(Number(d) + 90));
  const pretzel = !!(out && onSide && side && onSide !== side);
  name = `${pretzel ? 'PRETZEL ' : ''}${name}${on ? ' ON' : out ? ' OUT' : ''}`;
  return { name, quarter, pretzel, add: (quarter ? JIB.QUARTER : 0) + (pretzel ? JIB.PRETZEL : 0) };
}

// ---- the jib state

export function createJib(emit = () => {}) {
  const j = {
    rail: null, // { wall, t, lean, stance, want, wantT, held, counted, switchUps, on, pivot, redirect, flip }
    ground: null, // { end, t, halves, spin, surface, flat }
    prewind: null, // { dir, at }
    lastFlickAt: -Infinity,
    lastTapAt: -Infinity,
    wallPending: null, // { at, solid }: a box side met on the snow, for WALL_TAP_AFTER
    bonkPending: -Infinity,
    spinYaw: 0,
    stall: null, stallT: 0, // stage 5
    wallTapAt: -Infinity,
    now: 0,
  };

  // -- rails

  /** A lock onto a rail (`wall`: a wall ride, which has no stance pad). `on`: the spin that locked, { side, halves } or null. */
  j.railStart = ({ wall = false, steer = 0, pressDir = null, on = null, entry = null } = {}) => {
    if (entry && !wall) {
      // rails 2: the flight picked the stance (railEntry); the board's yaw is the one value from here, off square by entry.off until it settles
      const yaw = entry.quarter * Math.PI / 2 + entry.off + (entry.lag || 0); // (lag: the board is still turning toward the swipes it was given in the air)
      j.rail = { wall: false, rails2: true, t: 0, lean: 0, stance: entry.stance, want: entry.stance, wantT: 0, held: {}, counted: new Set(), switchUps: 0, on, pivot: null, redirect: false, lastSign: 1, mul: on ? 1 + JIB.RAIL_MUL_STEP : 1,
        contact: entry.contact, yaw, goal: entry.quarter * Math.PI / 2, w: 0, qi: Math.round(yaw / (Math.PI / 2)), turns: 0, buf: null };
      j.spinYaw = yaw - j.rail.qi * Math.PI / 2;
      if (entry.stance !== '5050') emit({ type: 'grind-style', style: entry.stance });
      return entry.stance;
    }
    const lean = leanOf(steer, 0, !!pressDir);
    const stance = wall ? '5050' : stanceCell(lean, pressDir);
    j.rail = { wall, t: 0, lean, stance, want: stance, wantT: 0, held: {}, counted: new Set(), switchUps: 0, on, pivot: null, redirect: false, lastSign: 1, mul: on ? 1 + JIB.RAIL_MUL_STEP : 1 };
    j.spinYaw = 0;
    if (stance !== '5050') emit({ type: 'grind-style', style: stance });
    return stance;
  };

  /**
   * One step on a rail. Returns null, or what the rider must do: { pop: true, side } (a switch-up with too little
   * rail left becomes a pop off with a 180 that way), { redirect: true } (a flick down on a wall ride),
   * { switched: true } (a switch-up finished: flip r.switch).
   */
  j.railStep = (dt, input = {}, { left = Infinity } = {}) => {
    const g = j.rail;
    if (!g) return null;
    g.t += dt;
    g.lean = leanOf(input.steer || 0, g.lean, !!input.pressDir);
    if (g.wall) {
      g.held['5050'] = (g.held['5050'] || 0) + dt;
      if (g.held['5050'] >= JIB.COUNT_AFTER) g.counted.add('5050');
      if (input.switchUp) { g.redirect = true; return { redirect: true }; }
      return null;
    }
    if (g.rails2) return railStep2(g, dt, input, left);
    if (g.pivot) {
      g.pivot.t += dt;
      j.spinYaw = g.pivot.y0 + g.pivot.sign * Math.PI * Math.min(1, g.pivot.t / JIB.SWITCH_UP_TIME);
      // (a rail spin: a flick on the same side while turning queues the next half turn: two flicks a 360 on the rail)
      if (input.railSpin && g.pivot.spin && (input.railSpin === 'left' ? -1 : 1) === g.pivot.sign && g.pivot.more < 3) g.pivot.more++;
      if (g.pivot.t >= JIB.SWITCH_UP_TIME) {
        const pv = g.pivot;
        g.pivot = null; g.switchUps++;
        if (pv.spin) { pv.halves++; emit({ type: 'rail-spin', dir: pv.sign < 0 ? 'left' : 'right', halves: pv.halves, count: g.switchUps }); }
        else emit({ type: 'switch-up', count: g.switchUps });
        mulCheck(g);
        if (pv.more > 0) {
          if (left < JIB.SWITCH_UP_MIN_LEFT) return { switched: true };
          g.pivot = { t: 0, sign: pv.sign, y0: j.spinYaw, spin: true, more: pv.more - 1, halves: pv.halves };
        }
        return { switched: true };
      }
      return null; // stance time does not run in a pivot, a second switch-up is ignored
    }
    if (input.switchUp || input.railSpin) {
      // Throw and Hold: a throw-thumb side flick (railSpin) turns half a turn its own way, on the rail
      const spin = !input.switchUp && input.railSpin;
      const sign = spin ? (input.railSpin === 'left' ? -1 : 1) : g.lean || (g.lastSign = -g.lastSign);
      if (left < JIB.SWITCH_UP_MIN_LEFT) return { pop: true, side: sign < 0 ? 'left' : 'right' };
      g.pivot = { t: 0, sign, y0: j.spinYaw, ...(spin ? { spin: true, more: 0, halves: 0 } : {}) };
      return null;
    }
    const want = stanceCell(g.lean, input.pressDir || null);
    if (g.t <= JIB.LOCK_GRACE + 1e-9) {
      g.want = want; g.wantT = 0;
      if (want !== g.stance) { g.stance = want; emit({ type: 'grind-style', style: want }); }
    } else if (want !== g.stance) {
      if (want !== g.want) { g.want = want; g.wantT = 0; }
      g.wantT += dt;
      if (g.wantT >= JIB.SETTLE - 1e-9) { g.stance = want; g.wantT = 0; emit({ type: 'grind-style', style: want }); }
    } else { g.want = want; g.wantT = 0; }
    g.held[g.stance] = (g.held[g.stance] || 0) + dt;
    if (g.held[g.stance] >= JIB.COUNT_AFTER - 1e-9 && !g.counted.has(g.stance)) { g.counted.add(g.stance); mulCheck(g); }
    return null;
  };

  /** The quarter (-1, 0, 1, 2) of an unwrapped board yaw index. */
  const qOfIndex = (qi) => { const m = ((qi % 4) + 4) % 4; return m === 3 ? -1 : m; };
  /**
   * Rails 2: one step on a rail. A right-thumb swipe (`railSpin`, or a flick down: two quarters) moves the goal a quarter, and the board's one yaw value eases to it
   * (continuous speed when turns chain, a swipe the other way turns back from where it is). The stance follows the yaw's nearest quarter; the contact stays what the entry set.
   * Returns { pop, side } (a swipe with too little rail left is a spin out) or { switched } (the board came round to or from facing switch).
   */
  function railStep2(g, dt, input, left) {
    const Q = Math.PI / 2, rate = Q / RAILS2.TURN_TIME, accel = RAILS2.TURN_ACCEL;
    let act = null;
    let swipe = input.railSpin ? (input.railSpin === 'left' ? -1 : 1) : 0;
    const twice = !swipe && input.switchUp;
    if (twice) swipe = (g.lastSign = -g.lastSign);
    if (swipe) {
      if (left < RAILS2.TURN_TIME + 0.07) return { pop: true, side: swipe < 0 ? 'left' : 'right' }; // (no room for a quarter: it is a spin out)
      g.goal += swipe * Q * (twice ? 2 : 1);
      g.lastSign = swipe;
    }
    const d = g.goal - g.yaw;
    const wT = Math.sign(d) * Math.min(rate, Math.sqrt(2 * accel * Math.abs(d)));
    g.w += clamp(wT - g.w, -accel * dt, accel * dt);
    if (Math.abs(d) < 1e-4 && Math.abs(g.w) < 0.05) { g.yaw = g.goal; g.w = 0; } else g.yaw += g.w * dt;
    const qi = Math.round(g.yaw / Q);
    if (qi !== g.qi) {
      const from = qOfIndex(g.qi), to = qOfIndex(qi), dir = qi > g.qi ? 'right' : 'left';
      g.qi = qi; g.turns++;
      const stance = ENTRY_STANCE[to][g.contact];
      g.stance = stance; g.want = stance; g.wantT = 0;
      emit({ type: 'grind-style', style: stance });
      emit({ type: 'rail-turn', from, to, dir, count: g.turns });
      if (g.turns <= RAILS2.TURNS_COUNTED) { g.switchUps = g.turns; mulCheck(g); }
      if ((from === 2) !== (to === 2)) act = { switched: true };
    }
    j.spinYaw = g.yaw - g.qi * Q;
    g.held[g.stance] = (g.held[g.stance] || 0) + dt;
    if (g.held[g.stance] >= JIB.COUNT_AFTER - 1e-9 && !g.counted.has(g.stance)) { g.counted.add(g.stance); mulCheck(g); }
    return act;
  }

  /** Emit `rail-mul { mul, mulUp }` when the rail multiplier rises (for the HUD's "RAIL x1.5"). */
  function mulCheck(g) {
    const mul = railMultiplier({ counted: [...g.counted], switchUps: g.switchUps, on: g.on });
    if (mul > g.mul + 1e-9) { g.mul = mul; emit({ type: 'rail-mul', mul, mulUp: true }); }
  }

  /** Leave the rail: the grind's summary, named by the stance held longest (section 3.1), with its points. */
  j.railEnd = () => {
    const g = j.rail;
    if (!g) return null;
    j.rail = null;
    let top = g.stance, best = -1;
    for (const [st, t] of Object.entries(g.held)) if (t > best + 1e-9) { best = t; top = st; }
    const sum = { yaw: g.rails2 ? g.yaw : null, stance: top, name: g.wall ? (g.redirect ? 'WALLRIDE REDIRECT' : 'WALLRIDE') : STANCE_NAMES[top], held: { ...g.held }, counted: [...g.counted], switchUps: g.switchUps, on: g.on, wall: g.wall, redirect: g.redirect, time: g.t, last: g.stance, lean: g.lean, pivoting: !!g.pivot };
    sum.multiplier = railMultiplier(sum);
    sum.points = railPoints(sum);
    return sum;
  };

  // -- ground presses, manuals and butter spins (section 2.4) and the charged pop (2.5)

  const maxHalves = (g) => (g.flat && g.surface !== 'snow' ? JIB.BUTTER_MAX_HALVES_FLAT : JIB.BUTTER_MAX_HALVES);
  const charge = (g) => (g && !g.spin ? clamp((g.t - JIB.CHARGE_FROM) / (JIB.CHARGE_FULL - JIB.CHARGE_FROM), 0, 1) : 0);
  j.charge = () => charge(j.ground);

  /**
   * One step riding (RIDE mode). Returns { turnMul, drag, pop } for the rider: the turn rate multiplier and extra
   * drag (m/s^2) while pressing, and, when this step pops from a press, { k, gain, name, end, release } (the rider
   * takes off with POP_UP * (1 + gain) outside a gold zone; `name` is OLLIE or NOLLIE when k >= CHARGE_NAMED).
   * ctx: { speed, surface: 'snow' | 'solid' | 'pad', flat }.
   */
  j.groundStep = (dt, input = {}, ctx = {}) => {
    let g = j.ground;
    const out = { turnMul: 1, drag: 0, pop: null };
    // a pop from a press: a flick up from it, a tap while it is on, or (decision 3) the finger lifting
    const releasePop = input.release && JIB.RELEASE_POPS && g && !g.spin && charge(g) >= JIB.CHARGE_NAMED;
    if (g && !g.spin && (input.pop || releasePop)) {
      const k = charge(g);
      out.pop = { k, gain: JIB.CHARGE_GAIN * k, end: g.end, release: !input.pop, name: k >= JIB.CHARGE_NAMED ? (g.end === 'nose' ? 'NOLLIE' : 'OLLIE') : null };
      j.groundEnd('pop');
      return out;
    }
    if (!g && (input.pressDir || input.pressKick)) {
      g = j.ground = { quick: !!input.pressKick, end: input.pressDir === 'up' ? 'nose' : 'tail', t: 0, halves: 0, spin: null, surface: ctx.surface || 'snow', flat: !!ctx.flat, on: { snow: 0, solid: 0, pad: 0 }, flatT: 0 };
      j.spinYaw = 0;
    }
    if (!g) return out;
    if (input.pressKick) g.quick = true;
    g.t += dt;
    // named by where most of it was ridden: snow (a manual), a box top or roof ('solid') or a pad (a press)
    const surf = ctx.surface || g.surface;
    g.on[surf] = (g.on[surf] || 0) + dt;
    if (ctx.flat && surf !== 'snow') g.flatT += dt;
    g.surface = g.on.snow >= g.on.solid + g.on.pad ? 'snow' : g.on.pad > g.on.solid ? 'pad' : 'solid';
    g.flat = g.surface !== 'snow' && g.flatT * 2 >= g.on.solid + g.on.pad;
    if (g.spin) {
      const sp = g.spin;
      if (input.butter && sp.target / Math.PI < maxHalves(g) - g.halves) sp.target += Math.PI;
      // the finger kept down after the flick: the recogniser's hold (GESTURE.HOLD_MS after the flick) adds one half
      if (input.hold && !sp.held && sp.target / Math.PI < maxHalves(g) - g.halves) { sp.target += Math.PI; sp.held = true; }
      sp.progress = Math.min(sp.target, sp.progress + JIB.BUTTER_RATE * dt);
      j.spinYaw = sp.y0 + sp.sign * sp.progress;
      if (sp.progress >= sp.target - 1e-9) {
        g.halves += Math.round(sp.target / Math.PI);
        g.spin = null;
        if (!input.pressDir) { j.groundEnd('done'); return out; }
      }
    } else if (input.butter && g.halves < maxHalves(g)) {
      g.spin = { sign: input.butter === 'left' ? -1 : 1, target: Math.PI, progress: 0, held: false, y0: j.spinYaw };
    } else if (!input.pressDir) { j.groundEnd('released'); return out; }
    out.turnMul = JIB.PRESS_TURN;
    out.drag = (ctx.speed ?? 0) > JIB.PRESS_DRAG_ABOVE ? JIB.PRESS_DRAG : 0;
    return out;
  };

  /**
   * Air plan A1: the press as it stands, for the live label: { name, end, t, halves, points, charge } or null.
   * Named and scored as groundEnd would name and score it now (a spin under way counts the halves it has done).
   */
  j.groundView = () => {
    const g = j.ground;
    if (!g) return null;
    const halves = g.halves + (g.spin ? Math.floor(g.spin.progress / Math.PI + 1e-6) : 0);
    const END = g.end === 'nose' ? 'NOSE' : 'TAIL';
    const name = halves > 0 ? `${END} BUTTER ${halves * 180}` : g.surface === 'snow' ? `${END} MANUAL` : `${END} PRESS`;
    const flatMul = g.flat && g.surface !== 'snow' ? JIB.FLAT_MUL : 1;
    const points = (JIB.PRESS_PER_S * Math.min(g.t, JIB.PRESS_SCORE_MAX) + JIB.BUTTER_HALF * halves * (g.end === 'nose' ? JIB.NOSE_MUL : 1)) * flatMul;
    return { name, end: g.end, t: g.t, halves, points, charge: charge(g), spinning: !!g.spin };
  };

  /**
   * End the press (why: 'released' | 'done' | 'pop' | 'takeoff' | 'rail' | 'wall' | 'respawn'). Emits and returns
   * { type: 'press', end, time, halves, surface, flat, name, points, switch, prewind } when it scores (0.25 s or a
   * spin), else null. A spin cut short counts the halves it reached (rounded); its side goes to the air as a pre-wind.
   */
  j.groundEnd = (why = 'released') => {
    const g = j.ground;
    if (!g) return null;
    j.ground = null;
    let halves = g.halves, prewind = null;
    if (g.spin) {
      halves += Math.round(g.spin.progress / Math.PI);
      if (why === 'takeoff' || why === 'pop') prewind = g.spin.sign < 0 ? 'left' : 'right';
    }
    // air plan A1: a slide down lifted at once is a short tail press that still scores
    if (g.quick && JIB.PRESS_QUICK && why === 'released' && halves === 0 && g.t < JIB.PRESS_MIN) g.t = JIB.PRESS_MIN;
    if (g.t < JIB.PRESS_MIN && halves === 0) return null;
    const END = g.end === 'nose' ? 'NOSE' : 'TAIL';
    const name = halves > 0 ? `${END} BUTTER ${halves * 180}` : g.surface === 'snow' ? `${END} MANUAL` : `${END} PRESS`;
    const flatMul = g.flat && g.surface !== 'snow' ? JIB.FLAT_MUL : 1;
    const points = (JIB.PRESS_PER_S * Math.min(g.t, JIB.PRESS_SCORE_MAX) + JIB.BUTTER_HALF * halves * (g.end === 'nose' ? JIB.NOSE_MUL : 1)) * flatMul;
    const e = { type: 'press', end: g.end, time: g.t, halves, surface: g.surface, flat: g.flat, name, points, switch: halves % 2 === 1, prewind, why };
    emit(e);
    return e;
  };

  // -- the pre-wind buffer (section 2.3, G5)

  /** Every flick on the snow goes through here; `arm` (a preFlick: side or diagonal, no press) may buffer it. */
  j.noteFlick = (dir, now, { arm = true } = {}) => {
    const quiet = now - j.lastFlickAt >= JIB.PREWIND_QUIET;
    j.lastFlickAt = now;
    j.prewind = arm && quiet ? { dir, at: now } : null;
  };
  /** At a take-off: the buffered direction when the kind takes one ('pop', 'perfect-pop', 'hop-on', 'lip') in time. */
  j.takePrewind = (kind, now) => {
    const p = j.prewind;
    j.prewind = null;
    if (!p || !['pop', 'perfect-pop', 'hop-on', 'lip'].includes(kind)) return null;
    return now - p.at <= JIB.PREWIND + 1e-9 ? p.dir : null;
  };
  j.hasPrewind = (now) => !!(j.prewind && now - j.prewind.at <= JIB.PREWIND + 1e-9);
  /** The auto hop-on's vertical speed with a pre-wind pending: enough for HOP_SPIN_AIR of air on the flat. */
  j.hopOnVy = (vy) => Math.max(vy, (JIB.HOP_SPIN_AIR * AIR.GRAVITY) / 2);

  // -- wall tap, wall bonk and the tapped bonk (sections 2.6, 2.9)

  /**
   * A tap (a pop on the snow, a shifty in the air). Returns { type: 'wall-tap', ... } when it lands in the window
   * after a box side met on the snow (the rider gets the speed back and takes off WALL_TAP_UP along the wall), or
   * { type: 'bonk-tap' } when it follows a bonk inside BONK_TAP; else null (and it is remembered for the next hit).
   */
  j.tap = (now) => {
    j.lastTapAt = now;
    const w = j.wallPending;
    if (w && now - w.at <= JIB.WALL_TAP_AFTER + 1e-9) {
      j.wallPending = null; j.wallTapAt = now;
      // (collisions stage C6: after a BUMP or SMACK under the law, `save` carries what the tap undoes)
      return { type: 'wall-tap', solid: w.solid, speedMul: 1 / 0.85, up: JIB.WALL_TAP_UP, points: JIB.WALL_TAP, save: w.save || null };
    }
    if (now - j.bonkPending <= JIB.BONK_TAP + 1e-9) { j.bonkPending = -Infinity; return { type: 'bonk-tap', points: JIB.BONK_TAPPED }; }
    return null;
  };
  /** A box side met (`air`: in the air). In the air a tap just before it is a WALL BONK; on the snow a tap may follow. */
  j.wallHit = (now, { air = false, solid = null, save = null } = {}) => {
    if (air) {
      if (now - j.lastTapAt <= JIB.WALL_BONK_BEFORE + 1e-9) {
        j.lastTapAt = -Infinity; j.wallTapAt = now;
        return { type: 'wall-tap', air: true, solid, speedMul: 1, vy: JIB.WALL_BONK_UP, points: JIB.WALL_BONK };
      }
      return null;
    }
    j.wallPending = { at: now, solid, save };
    return null;
  };
  /** A bonk in the air: tapped when a tap came inside BONK_TAP before it (or comes inside it after: j.tap). */
  j.bonk = (now) => {
    if (now - j.lastTapAt <= JIB.BONK_TAP + 1e-9) { j.lastTapAt = -Infinity; return { tapped: true, points: JIB.BONK_TAPPED }; }
    j.bonkPending = now;
    return { tapped: false };
  };

  /** Take-off or rail lock: the spin channel starts again from 0. */
  j.resetYaw = () => { j.spinYaw = 0; };

  /** Section 4.1: what the view reads. `now` (s) for wallTapT. */
  j.view = (now = j.now) => {
    const g = j.ground, rl = j.rail;
    const sp = g && g.spin, pv = rl && rl.pivot;
    return {
      stance: rl ? rl.stance : null,
      stanceYaw: rl ? stanceYaw(rl.stance) : 0,
      spinYaw: j.spinYaw,
      active: sp ? 'butter' : pv ? 'switchup' : null,
      sign: sp ? sp.sign : pv ? pv.sign : 0,
      target: sp ? sp.target : pv ? Math.PI : 0,
      progress: sp ? sp.progress : pv ? Math.PI * Math.min(1, pv.t / JIB.SWITCH_UP_TIME) : 0,
      press: g ? g.end : null,
      pressK: g ? Math.min(1, g.t / JIB.SETTLE) : 0,
      charge: charge(g),
      stall: j.stall, stallT: j.stallT,
      wallTapT: Number.isFinite(j.wallTapAt) ? now - j.wallTapAt : -1,
    };
  };
  return j;
}

// ---- the line rules (section 3.3)

/**
 * The manual freeze and the ground refresh limit, for score.js (stage 2).
 *   feature()          a take-off with an id, a grind, a gap, a tag, a wall tap on a new solid
 *   groundEntry()      a ground entry scored: true when it may reset the line clock (the first GROUND_REFRESH_MAX)
 *   frozen(dt, on)     each RIDE step, `on` while a press or butter is held: true when the clocks stop this step
 *   pressEnded()       a press ended: a freeze it used is spent until the next feature
 */
export function createLineGuard() {
  const L = { budget: JIB.MANUAL_FREEZE, used: 0, ground: 0 };
  L.feature = () => { L.budget = JIB.MANUAL_FREEZE; L.used = 0; L.ground = 0; };
  L.groundEntry = () => ++L.ground <= JIB.GROUND_REFRESH_MAX;
  L.frozen = (dt, on) => {
    if (!on || L.budget <= 0) return false;
    L.budget -= dt; L.used += dt;
    return true;
  };
  L.pressEnded = () => { if (L.used > 0) L.budget = 0; };
  return L;
}
