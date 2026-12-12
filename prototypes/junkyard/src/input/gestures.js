// The four gestures: drag, tap, flick and hold. The whole screen is one touch surface; any finger works and a
// second finger can tap while the first steers. Distances are CSS pixels, times milliseconds.
//
// createRecognizer() is pure (no DOM): feed it pointer samples with down/move/up and read `steer`, `press` and
// the event queue. attachGestures() binds it to a canvas with pointer events, pointer capture, the iOS edge
// guard and the desktop keyboard (A/D steer, Space tap, arrows flick, Shift hold, S press, B boost, T the snowmobile, Q/E/Z/C the corner grabs).
import { GESTURE, JIB, CHECK, CONTROLS, LAUNCH, CROUCH, RAILS2, SHRED_AIR } from '../config.js';
import { ilog } from './inputlog.js';

const DIRS = ['right', 'down-right', 'down', 'down-left', 'left', 'up-left', 'up', 'up-right'];
/** Trick depth: the grab each of the eight cells of the hold's drag picks (the four diagonals past JIB.GRAB_DIAG_PX). */
export const GRAB_CELLS = { right: 'stalefish', down: 'tail', left: 'mute', up: 'method', 'up-left': 'nose', 'up-right': 'crail', 'down-left': 'seatbelt', 'down-right': 'roastbeef' };
const CELL_DEG = { right: 0, 'down-right': 45, down: 90, 'down-left': 135, left: 180, 'up-left': 225, up: 270, 'up-right': 315 };
const CELL_DIR = Object.fromEntries(Object.entries(GRAB_CELLS).map(([d, g]) => [g, d]));
/**
 * Control review C2: where a second finger put down in the air touched: { row: 'top' | 'bottom', col: 'left' |
 * 'right' }, split at JIB.GRAB_ROW_SPLIT of the screen height (a thumb reaches about 60% up) and at the middle.
 * `size` { w, h } (CSS px); null without one.
 */
export function placeOf(x, y, size) {
  if (!size || !(size.w > 0) || !(size.h > 0)) return null;
  return { row: y < size.h * JIB.GRAB_ROW_SPLIT ? 'top' : 'bottom', col: x < size.w / 2 ? 'left' : 'right' };
}
const angDiff = (a, b) => { const d = Math.abs(((a - b) % 360 + 360) % 360); return d > 180 ? 360 - d : d; };

/**
 * The 8-way grab pick (trick depth A1) for a hold's drag (gx, gy) from its hold point, given the cell it picked
 * last (or null): indy under GRAB_DEAD_PX; under JIB.GRAB_DIAG_PX only today's four straight grabs; past it eight
 * sectors, the diagonals JIB.GRAB_DIAG_SECTOR degrees wide and the straight ones the rest (50), with JIB.GRAB_HYST
 * degrees of hysteresis at the borders (and half of it in px at GRAB_DIAG_PX) so a grab does not flicker.
 */
export function grabCellOf(gx, gy, prev = null) {
  const d = Math.hypot(gx, gy);
  if (d < GESTURE.GRAB_DEAD_PX) return 'indy';
  const prevDiag = prev && prev !== 'indy' && !['stalefish', 'tail', 'mute', 'method'].includes(prev);
  if (d < JIB.GRAB_DIAG_PX - (prevDiag ? JIB.GRAB_HYST / 2 : 0)) {
    return Math.abs(gy) >= Math.abs(gx) ? (gy < 0 ? 'method' : 'tail') : (gx < 0 ? 'mute' : 'stalefish');
  }
  const deg = ((Math.atan2(gy, gx) * 180) / Math.PI + 360) % 360;
  const half = (dir) => (dir.includes('-') ? JIB.GRAB_DIAG_SECTOR : 90 - JIB.GRAB_DIAG_SECTOR) / 2;
  if (prev && prev !== 'indy') {
    const pd = Object.keys(GRAB_CELLS).find((k) => GRAB_CELLS[k] === prev);
    if (pd && angDiff(deg, CELL_DEG[pd]) <= half(pd) + JIB.GRAB_HYST) return prev;
  }
  for (const dir of Object.keys(CELL_DEG)) if (angDiff(deg, CELL_DEG[dir]) <= half(dir)) return GRAB_CELLS[dir];
  return 'indy'; // not reached: the sectors cover the circle
}

/**
 * One of eight directions (screen axes: y grows downward). The sectors are centred on the ideal angles; a thumb
 * aiming at a diagonal drifts toward the nearer axis, so the diagonals are GESTURE.DIAG_SECTOR degrees wide (55)
 * and the four straight directions share what is left (35 each). `diag`: another width (Throw and Hold: the air throw's
 * CONTROLS.DIAG_SECTOR_AIR 30, so the straight ones get 60).
 */
export function flickDirection(dx, dy, diag = GESTURE.DIAG_SECTOR) {
  const deg = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360; // 0 = right, 90 = down
  if (diag >= 45) {
    // (today's: a diagonal's sector is wider than the nearest-diagonal split, so the straight directions give way to it)
    let i = Math.round(deg / 45) % 8;
    if (i % 2 === 0) {
      // nearest is a straight direction: past the axis half-width, the neighbouring diagonal on that side
      let off = deg - i * 45;
      if (off > 180) off -= 360;
      if (Math.abs(off) > (90 - diag) / 2) i = (i + (off > 0 ? 1 : 7)) % 8;
    }
    return DIRS[i];
  }
  // a narrow diagonal (the air throw's): the nearest diagonal (45, 135, 225, 315) inside half its sector, else the nearest straight one
  const d0 = 45 + 90 * Math.round((deg - 45) / 90);
  if (Math.abs(deg - d0) < diag / 2) return DIRS[(((d0 - 45) / 90) % 4 + 4) % 4 * 2 + 1];
  return DIRS[(Math.round(deg / 90) % 4) * 2];
}

/** CROUCH.SECTORS: plain snow's wider straight directions (up and down +-32 degrees, left and right +-25); the rest are the diagonals. */
/**
 * Rails 2: the right thumb on a rail has three answers, left, right and up. Up is a 60 degree sector (a curved swipe up is a pop, not a spin out); up-left and up-right (the spin outs)
 * run from there to 67.5 degrees off up; the rest to the side are turns (a stroke a little below the horizontal still turns the board).
 */
export function flickDirectionRail(dx, dy) {
  const side = dx < 0 ? 'left' : 'right';
  if (dy < 0) {
    const a = (Math.atan2(Math.abs(dx), -dy) * 180) / Math.PI; // degrees off straight up
    return a < 30 ? 'up' : a < 67.5 ? `up-${side}` : side;
  }
  const b = (Math.atan2(dy, Math.abs(dx)) * 180) / Math.PI; // degrees below the horizontal
  return b < 22.5 ? side : b < 67.5 ? `down-${side}` : 'down';
}

export function flickDirectionSnow(dx, dy, up = 32, down = 26, side = 25) {
  const deg = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
  const near = (c, w) => Math.abs(((deg - c + 540) % 360) - 180) <= w;
  if (near(90, down)) return 'down';
  if (near(270, up)) return 'up';
  if (near(0, side)) return 'right';
  if (near(180, side)) return 'left';
  return flickDirection(dx, dy);
}

/**
 * createRecognizer({ inAir }) -> recognizer
 *   down(id, x, y, t) / move(id, x, y, t) / up(id, x, y, t) / cancel(id)
 *   tick(t)               advances holds (call every frame)
 *   steer                 -1..1 from the steering finger (the oldest one down)
 *   press                 true while the steering finger is dragged down and kept there
 *   holding               true while a hold is active
 *   grab                  while holding: indy, method (up), tail (down), mute (left) or stalefish (right)
 *   holdAt                while holding: { x, y } where the hold's drag is measured from (the grab hint sits there)
 *   drain()               returns and clears the events: tap, flick { dir }, hold-start, hold-end, down, up
 *   pressDir              trick depth: 'down' (GESTURE.PRESS_PX) or 'up' (JIB.PRESS_UP_PX) once the steering finger
 *                         has been dragged that far from its anchor for JIB.PRESS_DWELL_MS, until it is back inside
 *                         JIB.PRESS_RELEASE_PX; null otherwise. A flick carries the press it came from (`press`), and
 *                         the pressing finger lifting emits `release { dir, ms }` (ms: how long the press was on)
 *   grabCell              trick depth: while holding, the 8-way grab (grabCellOf); `grab` stays the 4-way one
 * `inAir()` tells it whether the rider is in the air: a finger that goes down in the air (or is still down from
 * the ride when the rider takes off) becomes a hold after GESTURE.AIR_HOLD_MS unless it flicks; in the air a flick
 * needs only FLICK_PX_AIR in FLICK_MS_AIR; while a hold is on, only a fast stroke (FLICK_PX within HOLD_FLICK_MS)
 * is a flick (it ends the hold), so a slower drag picks the grab.
 *
 * `mode()` (trick depth, optional) returns the rider's mode, 'RIDE' | 'AIR' | 'GRIND'. Without it every threshold is
 * today's. With it, on a rail ('GRIND') a flick needs JIB.FLICK_PX_RAIL inside JIB.FLICK_MS_RAIL, and on a rail and
 * for up and down strokes on the snow ('RIDE') the confirm gate applies (JIB.FLICK_GATE): a stroke that qualifies
 * fast (inside FLICK_FAST_MS_*) fires at once, a slower one only if the finger lifts or carries on to
 * JIB.FLICK_CONFIRM_PX within JIB.FLICK_CONFIRM_MS; a finger that stops short is a stance or press drag, not a flick.
 */
export function createRecognizer({ inAir = () => false, mode = null, screen = null, kickerRun = null, crouchZone = null, wallNear = null } = {}) {
  const zoneNow = () => !!(crouchZone ? crouchZone() : kickerRun && kickerRun());
  // CROUCH.SECTORS: plain snow only: not a kicker's run, not on or just before a locking wall (where a diagonal up pops into a spin)
  // M: on a kicker's run only the sideways directions widen (a steering sway that rises a little is a carve, not a
  // diagonal pop); up and down keep their narrow sectors, so the diagonal spin pops keep theirs
  const kickWide = () => CROUCH.KICK_SIDE_WIDE && !inAir() && mode && mode() === 'RIDE' && zoneNow();
  const dirOf = (f, dx, dy) => (snowWide(f) ? flickDirectionSnow(dx, dy, CROUCH.SNOW_UP_DEG, CROUCH.SNOW_DOWN_DEG) : kickWide() ? flickDirectionSnow(dx, dy, 17.5, CROUCH.KICK_DOWN_DEG, CROUCH.KICK_SIDE_DEG) : flickDirection(dx, dy));
  const snowWide = (f) => CROUCH.SECTORS && !inAir() && mode && mode() === 'RIDE' && !zoneNow() && !(wallNear && wallNear()) && f.pressDir !== 'down';
  const fingers = new Map(); // id -> finger
  let airStart = inAir() ? -Infinity : null; // when the rider left the snow (ms), null on the snow
  const events = [];
  // Throw and Hold (PLAN-popular-tricks C): with CONTROLS.THROW and a screen the right 60% throws and the left 40% holds
  // (mirrored by CONTROLS.LEFTY); every event carries its finger's `side`. Without a screen it is today's recogniser.
  const throwOn = () => CONTROLS.THROW && !!screen;
  const sides = new Map(); // finger id -> 'throw' | 'hold'
  const holdSide = (x) => { const w = (screen && screen().w) || 0; return CONTROLS.LEFTY ? x > (1 - CONTROLS.SPLIT) * w : x < CONTROLS.SPLIT * w; };
  const R = {
    steer: 0, press: false, holding: false, grab: null, holdAt: null, pressDir: null, grabCell: null, grabDir: null, grabPlace: null,
    // animation plan A1: how far the steering finger sits below (pull) or above (push) its anchor, 0..1, from the
    // first move sample, no dwell. Drawn only (the rider's coil follows it); the simulation never reads it
    pull: 0, push: 0,
    get fingers() { return fingers.size; },
    drain() { return events.splice(0, events.length); },
    /** (air moves rebuild) a throw-thumb finger that flicked in the air is still down: the stick held after the flick */
    throwHeld() { for (const f of fingers.values()) if (f.side === 'throw' && f.flicked && f.flickT >= 0 && f.airFlick) return true; return false; },
    /** Throw and Hold: where an unpicked hold-side finger in the air began (the stick's origin), else null. */
    stickAt() { for (const f of fingers.values()) if (throwOn() && f.side === 'hold' && !(f.sk && f.sk.picked) && inAir()) return f.sk ? { x: f.sk.ox, y: f.sk.oy } : { x: f.sx, y: f.sy }; return null; },
    /** Throw and Hold: the winding finger, { x, y, axis, n }, else null. */
    windAt() { for (const f of fingers.values()) if (f.wind && inAir()) return { x: f.x, y: f.y, axis: f.wind.axis, n: f.wind.n }; return null; },
  };
  const emit = (e) => events.push(sides.has(e.id) ? { ...e, side: sides.get(e.id) } : e);
  const primary = () => { let best = null; for (const f of fingers.values()) if (!best || f.t0 < best.t0) best = f; return best; };

  /** Review pass: on the snow (RIDE, on the ground) */
  const onSnow = () => !inAir() && !!mode && mode() === 'RIDE';

  /** The dwell-and-release state machine behind pressDir, for finger f at time t. */
  function pressState(f, t, downOnly = false) {
    const dy = f.y - f.ay;
    if (f.holding) {
      // rule E: a thumb that turned into a hold on the snow (a side flick, then still) and then strokes down wants the crouch: the hold ends
      if (CROUCH.NO_RIDE_HOLD && mode && mode() === 'RIDE' && !inAir() && dy > GESTURE.PRESS_PX) { f.holding = false; f.flicked = false; emit({ type: 'hold-end', id: f.id, t }); } // (flicked off: the hold must not start again next tick)
      else { f.pressDir = null; f.pdWant = null; return; }
    }
    // the diagonal assist on a rail: a finger already a lean to the side presses at PRESS_DIAG_PX
    const diag = mode && mode() === 'GRIND' && Math.abs(f.x - f.ax) - GESTURE.DEAD_ZONE_PX >= JIB.LEAN_IN * GESTURE.STEER_PX;
    if (f.pressDir) {
      const moving = t - f.lastMoveT < 40 && f.speed >= GESTURE.FLICK_REARM_SPEED;
      const inZone = (f.pressDir === 'down' ? dy : -dy) < (diag ? JIB.PRESS_DIAG_RELEASE_PX : JIB.PRESS_RELEASE_PX);
      // make duck and pop never miss, rule C: a crouch the player saw stays on until the thumb lifts (that pops) or slides
      // slowly back to its start (that stands the rider up, quietly). A fast roll back up that stops near the start is not
      // that slide: it stays latched, so the lift after it pops
      if (CROUCH.LATCH && f.pressDir === 'down' && mode && mode() === 'RIDE') {
        if (!inZone) f.zoneSlow = null;
        else if (f.zoneSlow == null) f.zoneSlow = t - f.upFastT > CROUCH.SLOW_RETURN_MS;
        if (inZone && !moving && f.zoneSlow) { ilog.lift('stood', t, f.id); f.crouchEnd = t; f.pressDir = null; f.pdWant = null; }
        return;
      }
      if (inZone && !moving) { if (f.pressDir === 'down') ilog.lift('silent', t, f.id); f.pressDir = null; f.pdWant = null; }
      return;
    }
    const want = dy > (diag ? JIB.PRESS_DIAG_PX : GESTURE.PRESS_PX) ? 'down' : -dy > (diag ? JIB.PRESS_DIAG_PX : JIB.PRESS_UP_PX) ? 'up' : null;
    if (!want || (downOnly && want === 'up')) { f.pdWant = null; f.pdBlock = null; return; }
    // rule D: a thumb held up after a crouch ended (the stroke up that popped) is not the swipe-up brake for BRAKE_GRACE ms
    if (want === 'up' && CROUCH.STROKE_UP && t - f.crouchEnd < CROUCH.BRAKE_GRACE) { f.pdWant = null; return; }
    if (f.pdWant !== want) { f.pdWant = want; f.pdSince = t; }
    // air plan A1: a steering thumb that drifted low is not a press. While it steers past the press distance, no
    // press starts, and once it has it takes a fresh push of GUARD_PUSH_PX the press's way (or a return to centre)
    const vert = CROUCH.GUARD_VERT && Math.abs(f.y - f.ay) >= 20 && Math.abs(f.y - f.ay) >= 1.5 * Math.abs(f.x - f.ax); // K: a mostly vertical stroke is not steering
    if (!diag && !vert && steerGuard(f, t)) { if (want === 'down' && f === primary()) ilog.attempt(f.id, t, 'steer-guard'); f.pdBlock = f.y; f.pdSince = t; return; }
    if (f.pdBlock != null) {
      if ((f.y - f.pdBlock) * (want === 'down' ? 1 : -1) < JIB.GUARD_PUSH_PX) { f.pdSince = t; return; }
      f.pdBlock = null; f.pdSince = t;
    }
    // animation plan A1: on a kicker's run a duck starts sooner (no manual there to be confused with it)
    const dwell = want === 'down' && zoneNow() ? JIB.PRESS_DWELL_MS_KICKER : JIB.PRESS_DWELL_MS;
    if (t - f.pdSince >= dwell - 1e-6) { f.pressDir = want; f.pressT0 = t; if (want === 'down') ilog.crouch(f.id, t); }
  }

  /** Air plan A1: the finger is steering (sideways speed, or steer changing), on the snow only. */
  function steerGuard(f, t) {
    if (!JIB.PRESS_STEER_GUARD || !mode || mode() === 'GRIND') return false; // (rails keep their stance drags)
    let lo = Infinity, hi = -Infinity, o = null;
    for (const h of f.steerHist) {
      if (t - h[0] > JIB.GUARD_MS) continue;
      lo = Math.min(lo, h[1]); hi = Math.max(hi, h[1]);
      if (!o && t - h[0] <= 60) o = h;
    }
    // sideways speed over the last 30 to 60 ms (shorter spans are wobble)
    const last = f.steerHist[f.steerHist.length - 1];
    if (o && last && last[0] - o[0] >= 30 && t - last[0] < 40 && Math.abs(last[2] - o[2]) / (last[0] - o[0]) > JIB.GUARD_VX) return true;
    return hi - lo > JIB.GUARD_STEER;
  }
  const steerOf = (f) => { const dx = f.x - f.ax, m = Math.max(0, Math.abs(dx) - GESTURE.DEAD_ZONE_PX); return m > 0 ? Math.max(-1, Math.min(1, (Math.sign(dx) * m) / GESTURE.STEER_PX)) : 0; };
  /** Air plan A1: a stroke down by the steering finger on plain snow, not steering hard, is a tail press. */
  // controls plan v3 (CHECK.ON): in the crouch zone a fast stroke down is the crouch at any steer; outside it, a SLASH
  const downPress = (f, dir) => JIB.DOWN_FLICK_PRESS && dir === 'down' && (!f.holding || CROUCH.NO_RIDE_HOLD) && !inAir() && mode && mode() === 'RIDE'
    && (f === primary() || (CROUCH.ANY_THUMB && !crouchedOther(f))) && (CROUCH.ANYWHERE || (CHECK.ON ? zoneNow() : Math.abs(steerOf(f)) <= JIB.SLASH_STEER));
  // (coin, 7 Dec: with CROUCH.ANYWHERE a stroke down is the crouch everywhere, at once; a flick down that lifts straight
  // off is the SLASH, read by the rider from the quick release)

  /** Rule E: another finger is crouched (pressDir 'down'): it owns the crouch. */
  const crouchedOther = (f) => { for (const g of fingers.values()) if (g !== f && g.pressDir === 'down') return g; return null; };
  /** Rule E: the finger whose crouch counts: the first to duck, any thumb. */
  function crouchOwner() { let best = null; for (const g of fingers.values()) if (g.pressDir === 'down' && (!best || g.pressT0 < best.pressT0)) best = g; return best; }

  /**
   * GESTURE.STEER_ANY: the finger that steers. The oldest finger, but on the snow another finger that swipes sideways
   * (STEER_ANY_FROM) while the steering one is still (under STEER_ANY_IDLE) takes over until it lifts.
   */
  let steerId = null;
  function steerer(f) {
    if (!GESTURE.STEER_ANY || !onSnow()) { steerId = null; return f; }
    let s = steerId !== null ? fingers.get(steerId) : null;
    if (!s) { steerId = null; s = f; }
    if (Math.abs(steerOf(s)) < GESTURE.STEER_ANY_IDLE) {
      for (const g of fingers.values()) {
        if (g !== s && !g.holding && g.pressDir !== 'down' && Math.abs(steerOf(g)) >= GESTURE.STEER_ANY_FROM) { s = g; steerId = g === f ? null : g.id; break; }
      }
    }
    return s;
  }

  function update(t) {
    const f = primary();
    if (!f) {
      // no finger down: nothing held (before C2 `holding` and `grab` kept their last values until the next touch)
      R.steer = 0; R.press = false; R.pressDir = null; R.holding = false; R.grab = null; R.holdAt = null; R.ax = NaN; R.ay = NaN;
      R.grabCell = null; R.grabDir = null; R.grabPlace = null; R.pull = 0; R.push = 0;
      return;
    }
    if (Number.isFinite(t)) f.lastT = t;
    pressState(f, f.lastT);
    // rule E: any other finger can start the crouch too (a stroke down or a slow drag down; never the swipe-up brake), while
    // no other finger owns one. The crouch is read from its owner; steering stays with the oldest finger
    if (CROUCH.ANY_THUMB) for (const g of fingers.values()) if (g !== f && !g.holding && !crouchedOther(g)) pressState(g, t, true);
    const owner = CROUCH.ANY_THUMB ? crouchOwner() : null;
    R.pressDir = owner ? owner.pressDir : f.pressDir;
    R.ax = f.ax; R.ay = f.ay; // (controls plan v3: the thumb's anchor, where the rail pad sits)
    const sf = steerer(f);
    const dx = sf.x - sf.ax;
    const m = Math.max(0, Math.abs(dx) - GESTURE.DEAD_ZONE_PX);
    R.steer = m > 0 ? Math.max(-1, Math.min(1, (Math.sign(dx) * m) / GESTURE.STEER_PX)) : 0;
    // animation plan A1: the pull and the push (on the snow, not while steering hard or while the guard holds a
    // press back)
    { const dy = f.y - f.ay, snow = !inAir() && !f.holding && (!mode || mode() !== 'GRIND');
      const ok = snow && Math.abs(R.steer) <= GESTURE.PULL_STEER_MAX && f.pdBlock == null && !(f.pdWant && !f.pressDir && steerGuard(f, f.lastT));
      R.pull = ok ? Math.max(0, Math.min(1, (dy - GESTURE.PULL_FROM_PX) / GESTURE.PULL_SPAN_PX)) : 0;
      R.push = ok ? Math.max(0, Math.min(1, (-dy - GESTURE.PULL_FROM_PX) / GESTURE.PULL_SPAN_PX)) : 0; }
    // press: dragged down from the anchor and kept there
    // (with `mode`, the trick-depth press: pressDir 'down', so the dwell and the steering guard apply to it too)
    R.press = mode ? (owner || f).pressDir === 'down' : f.y - f.ay > GESTURE.PRESS_PX && !f.flicked;
    R.holding = [...fingers.values()].some((g) => g.holding);
    // the grab: where the holding finger sits relative to where the hold began
    R.grab = null; R.holdAt = null; R.grabCell = null; R.grabDir = null; R.grabPlace = null;
    // control review C2: a second finger put down in the air (it chose a place) wins over a thumb held from the ride
    let hand = null;
    for (const g of fingers.values()) if (g.holding && (!hand || (g.place && !hand.place))) hand = g;
    for (const g of hand ? [hand] : []) {
      R.holdAt = { x: g.hx, y: g.hy };
      const gx = g.x - g.hx, gy = g.y - g.hy;
      R.grab = Math.hypot(gx, gy) < GESTURE.GRAB_DEAD_PX ? 'indy'
        : Math.abs(gy) >= Math.abs(gx) ? (gy < 0 ? 'method' : 'tail') : (gx < 0 ? 'mute' : 'stalefish');
      // hysteresis only against a cell picked in the outer ring (the inner ring's 4-way pick would bias a diagonal)
      // and only once the finger has slowed (so the bowed path of the drag itself does not lock in a neighbour)
      g.cell = grabCellOf(gx, gy, g.cellOuter && g.speed < GESTURE.FLICK_REARM_SPEED ? g.cell : null);
      g.cellOuter = Math.hypot(gx, gy) >= JIB.GRAB_DIAG_PX;
      R.grabCell = g.cell;
      // control review C2: the drag as a direction (null while still), and where a finger put down in the air
      // touched (a finger that flicked, or was down through the take-off, did not choose its place)
      // (from a chosen place the drag must reach GRAB_DIAG_PX before it changes the grab, so a settling thumb does not)
      R.grabDir = g.place && !g.cellOuter ? null : CELL_DIR[g.cell] || null;
      R.grabPlace = g.place || null;
      break;
    }
  }

  /** Emit the pending flick of finger f (direction from where the stroke started to the finger now). */
  function fire(f, t) {
    const dx = f.x - f.pend.x, dy = f.y - f.pend.y;
    f.pend0 = f.pend.t0; f.pend = null;
    // quiet: this finger made no other fast stroke in the PREWIND_QUIET before this one began (the pre-wind rule)
    const quiet = f.runStart >= f.pend0 - 40 && f.runStart - f.prevRunEnd >= JIB.PREWIND_QUIET * 1000;
    const airThrow = throwOn() && f.side === 'throw' && inAir();
    const railThrow = RAILS2.ON && !inAir() && f.side !== 'hold' && throwOn() && mode && mode() === 'GRIND';
    let dir = railThrow ? flickDirectionRail(dx, dy) : airThrow ? flickDirection(dx, dy, CONTROLS.DIAG_SECTOR_AIR) : dirOf(f, dx, dy);
    // the pop on a kicker's run (or out of a duck): a thumb's swipe up drifts 20 degrees or more off the vertical, and
    // a diagonal there pops into a spin. Only a clear diagonal (the air throw's narrow sector) does (coin, 8 Dec: a plain
    // pop kept starting a spin, a 180 on a small air, and the rider landed switch). Not on a rail (rails 2 reads its own swipes).
    if (!railThrow && throwOn() && !inAir() && dir.startsWith('up') && (zoneNow() || f.pressDir === 'down')) dir = flickDirection(dx, dy, CONTROLS.DIAG_SECTOR_POP ?? CONTROLS.DIAG_SECTOR_AIR);
    // rule E: one crouch at a time: a second finger's stroke down while another is crouched is ignored (it is no slash)
    if (CROUCH.ANY_THUMB && dir === 'down' && !inAir() && mode && mode() === 'RIDE' && crouchedOther(f)) { f.armed = false; f.samples = [[t, f.x, f.y]]; return; }
    if (downPress(f, dir)) {
      // air plan A1: the press starts now and the anchor stays where the stroke began, so keeping the finger low
      // holds it (a flick would reset the anchor and leave the finger dead)
      // (its own event, not a flick: nothing that reads flicks should see a press as one)
      emit({ type: 'press-kick', id: f.id, dir, dx, dy, t, press: f.pressDir || null, toPress: true });
      ilog.crouch(f.id, t);
      if (f.holding) { f.holding = false; f.flicked = false; emit({ type: 'hold-end', id: f.id, t }); } // (rule E: a hold on the snow gives way to the crouch)
      if (f.pressDir !== 'down') { f.pressDir = 'down'; f.pressT0 = t; }
      f.pdWant = 'down'; f.pdSince = t;
      f.armed = false; f.head = Math.atan2(dy, dx);
      f.samples = [[t, f.x, f.y]];
      return;
    }
    if (!inAir() && mode && mode() === 'RIDE') {
      // (the missed-input log: a stroke down that did not become the crouch, and why)
      const downish = dy >= JIB.PRESS_RELEASE_PX && Math.abs(dx) < dy * 1.2;
      if (dir === 'down' && f !== primary() && !CROUCH.ANY_THUMB) ilog.attempt(f.id, t, 'not-oldest-finger');
      else if (dir === 'down' && f.holding) ilog.attempt(f.id, t, 'holding-finger');
      else if (downish && (dir === 'down-left' || dir === 'down-right')) ilog.attempt(f.id, t, 'diagonal');
    }
    if (f.pressDir === 'down') { ilog.lift('lift', t, f.id); f.crouchEnd = t; } // a flick out of the crouch ends it (the pop, if any, comes from control)
    const press0 = f.pressDir || null;
    if (f.still) { f.still = false; emit({ type: 'still-up', id: f.id, t }); } // (slice 2) a still thumb that flicks: the stretch ends first
    emit({ type: 'flick', id: f.id, dir, dx, dy, t, press: f.pressDir || null, quiet });
    f.pressDir = null; f.pdWant = null;
    // a flick ends a hold that was on (the hold after it then goes bigger, as a flick then hold does)
    if (f.holding) { f.holding = false; emit({ type: 'hold-end', id: f.id, t }); }
    f.flicked = true; f.armed = false; f.flickT = t; f.flickDir = dir; f.flickPress = press0; f.head = Math.atan2(dy, dx); f.airFlick = inAir();
    // the anchor resets to the finger (GESTURE.CARVE_KEEP: on the snow a carve flick keeps its horizontal anchor, so the
    // swipe keeps steering; only the vertical one resets, so a carve that dips down is no press)
    // (not on a kicker's run, where a side flick is the spin's pre-wind and must not bend the line into the lip, unless
    // the rider has just landed on it: LAND_CARVE_MS after a touchdown a swipe is the carve out of the landing)
    const carve = GESTURE.CARVE_KEEP && dir !== 'up' && dir !== 'down' && onSnow() && !railThrow && (!zoneNow() || t - landT <= GESTURE.LAND_CARVE_MS)
      && (!dir.startsWith('up') || (!(wallNear && wallNear()) && press0 !== 'down'));
    if (!carve) f.ax = f.x;
    f.ay = f.y;
    f.samples = [[t, f.x, f.y]];
    // the throw thumb that keeps circling winds the trick up: each half circle (a spin) or circle (a flip) adds one.
    // On the snow only a diagonal pop (a pop into a spin) winds: a straight pop, a slash or a carve starts no trick, and
    // a winding thumb cannot flick, so a thumb kept down from the pop could never throw a spin (coin, 8 Dec: down, up,
    // then right was a straight air)
    // (nor does a straight swipe up in the first LAUNCH.LATE_POP s of the air: that is the late pop, not a flip)
    if (inAir() && airStart === null) airStart = t;
    const latePop = dir === 'up' && inAir() && t - airStart <= LAUNCH.LATE_POP * 1000;
    if (throwOn() && f.side === 'throw' && ((inAir() && !latePop) || dir === 'up-left' || dir === 'up-right')) {
      f.wind = { axis: dir.includes('up') || dir.includes('down') ? 'pitch' : 'yaw', head: (Math.atan2(dy, dx) * 180) / Math.PI, hx: f.x, hy: f.y, turn: 0, n: 0, air: inAir() };
    }
  }

  /** Throw and Hold C3: follow the winding finger's heading; emit `wind` each time the turn counts one more. */
  function windStep(f) {
    const w = f.wind, air = inAir();
    if (air && !w.air) { w.air = true; w.turn = 0; w.n = 0; w.head = null; w.hx = f.x; w.hy = f.y; } // the turn counts from the take-off
    if (!air) { w.air = false; return; }
    const dx = f.x - w.hx, dy = f.y - w.hy;
    if (Math.hypot(dx, dy) < CONTROLS.WIND_STEP_PX) return;
    const head = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (w.head !== null) { let d = head - w.head; d -= 360 * Math.round(d / 360); w.turn += d; }
    w.head = head; w.hx = f.x; w.hy = f.y;
    const n = Math.floor((Math.abs(w.turn) + CONTROLS.WIND_EARLY_DEG) / (w.axis === 'yaw' ? 180 : 360));
    if (n > w.n) { w.n = n; emit({ type: 'wind', id: f.id, axis: w.axis, n }); }
  }

  /**
   * Throw and Hold C4: the left thumb in the air is a stick. A finger put down in the air measures from where it landed;
   * one already down at the take-off lets its origin follow it for STICK_REST_MS, then only a swipe that covers STICK_PX
   * inside STICK_REST_SWIPE_MS counts (a thumb relaxing out of the crouch never grabs), and it never presses.
   */
  function stickStep(f, t) {
    if (!f.sk) f.sk = { ox: f.x, oy: f.y, t0: t, ground: !f.airDown, picked: false, leftAt: -1 };
    const k = f.sk;
    if (k.picked) {
      // (air moves rebuild, Shredders air) the thumb dragged on past its grab's swipe is the tweak [ours]
      if (SHRED_AIR.ON && !k.tweaked && k.dirAt0 != null && Math.hypot(f.x - k.px, f.y - k.py) >= CONTROLS.STICK_PX * 1.6) { k.tweaked = true; emit({ type: 'stick-tweak', id: f.id, t }); }
      return;
    }
    const dx = f.x - k.ox, dy = f.y - k.oy, d = Math.hypot(dx, dy);
    if (k.ground) {
      if (t - k.t0 < CONTROLS.STICK_REST_MS) { k.ox = f.x; k.oy = f.y; k.leftAt = -1; return; }
      if (d < 3) { k.leftAt = -1; return; }
      if (k.leftAt < 0) k.leftAt = t;
      if (d >= CONTROLS.STICK_PX && !k.dirAt && t - k.leftAt > CONTROLS.STICK_REST_SWIPE_MS) { k.ox = f.x; k.oy = f.y; k.leftAt = -1; return; } // a drift
    } else if (!k.picked && !k.lb && t - f.t0 >= CONTROLS.STICK_PRESS_MS && f.moved < GESTURE.TAP_MOVE_PX) {
      emit({ type: 'stick', id: f.id, dir: 'press', t });
      // (air moves rebuild, Shredders air) a press then a drag is the other hand's grab set (their LB) [ours]
      if (SHRED_AIR.ON) { k.lb = true; k.ox = f.x; k.oy = f.y; return; }
      k.picked = true;
      return;
    }
    if (d >= CONTROLS.STICK_PX) {
      // (two-thumb bot test, 9 Dec) the direction is read a little later in the stroke: at STICK_DIR_PX, or STICK_DIR_MS after it
      // passed STICK_PX, or when the thumb stops. A thumb's swipe bows, and read at 22 px the bow alone turned it 15 to 20
      // degrees (a NOSE GRAB read as a JAPAN, a TAIL GRAB as a CRAIL). 0: at STICK_PX, as before
      if (CONTROLS.STICK_DIR_PX > 0 && !k.dirAt) k.dirAt = t;
      if (CONTROLS.STICK_DIR_PX > 0 && d < CONTROLS.STICK_DIR_PX && t - k.dirAt < CONTROLS.STICK_DIR_MS && t - f.lastMoveT < 24 && f.speed >= GESTURE.FLICK_REARM_SPEED) return;
      k.picked = true;
      // (move list check) with CONTROLS.STICK_DIAG_SECTOR the four diagonals pick JAPAN, METHOD, CRAIL and SEATBELT
      const dir = CONTROLS.STICK_DIAG_SECTOR > 0 ? flickDirection(dx, dy, CONTROLS.STICK_DIAG_SECTOR) : Math.abs(dy) >= Math.abs(dx) ? (dy < 0 ? 'up' : 'down') : (dx < 0 ? 'left' : 'right');
      emit({ type: 'stick', id: f.id, dir, t, ...(k.lb ? { lb: true } : {}) });
      k.dirAt0 = t; k.px = f.x; k.py = f.y;
      f.ax = f.x; f.ay = f.y; // the steering anchor goes to the finger
    }
  }

  R.down = (id, x, y, t) => {
    const f = { id, x, y, t0: t, ax: x, ay: y, sx: x, sy: y, samples: [[t, x, y]], moved: 0, flicked: false, armed: true, flickT: -1, holding: false, holdT: -1, airDown: inAir(), airAt: inAir() ? t : -1, pend: null, pressDir: null, pdWant: null, pdSince: t, pressT0: t, lastT: t, cell: null, cellOuter: false, speed: 0, lastMoveT: t, busy: -Infinity, runStart: -Infinity, prevRunEnd: -Infinity, steerHist: [], upFastT: -Infinity, crouchEnd: -Infinity, zoneSlow: null, dropUpT: -Infinity, head: null, flickDir: null, restX: x, restY: y, restT: t, strokeX: x, strokeY: y, fastT: -Infinity };
    if (throwOn()) { f.side = holdSide(x) ? 'hold' : 'throw'; sides.set(id, f.side); }
    fingers.set(id, f);
    emit({ type: 'down', id, x, y, t });
    update(t);
  };

  R.move = (id, x, y, t) => {
    const f = fingers.get(id);
    if (!f) return;
    f.x = x; f.y = y;
    f.moved = Math.max(f.moved, Math.hypot(x - f.sx, y - f.sy));
    f.samples.push([t, x, y]);
    while (f.samples.length > 2 && t - f.samples[0][0] > Math.max(GESTURE.FLICK_MS, GESTURE.FLICK_MS_AIR)) f.samples.shift();
    // speed over the last ~40 ms, for re-arming the flick
    let ref = f.samples[0];
    for (const s of f.samples) if (t - s[0] <= 40) { ref = s; break; }
    const dtv = Math.max(1, t - ref[0]);
    const speed = Math.hypot(x - ref[1], y - ref[2]) / dtv;
    f.speed = speed; f.lastMoveT = t;
    // (GESTURE.LAND_STROKE: where the thumb last sat, and the stroke it is making or just made from there)
    if (speed >= GESTURE.FLICK_REARM_SPEED) { if (f.fastT < f.restT) { f.strokeX = f.restX; f.strokeY = f.restY; } f.fastT = t; }
    else { f.restX = x; f.restY = y; f.restT = t; }
    if (speed >= GESTURE.FLICK_REARM_SPEED && y < ref[2] - 1) f.upFastT = t; // (a fast stroke up: rule C reads how the thumb came back)
    // runs of fast movement (steering swipes, pumps, flicks), for the flick's `quiet`
    if (speed >= JIB.QUIET_SPEED) {
      if (t - f.busy > 40) { f.prevRunEnd = f.busy; f.runStart = t; }
      f.busy = t;
    }
    if (!f.armed && speed < GESTURE.FLICK_REARM_SPEED) { f.armed = true; f.samples = [[t, x, y]]; }
    // L: on the snow a thumb that turns sharply into a stroke up or down (out of a steering stroke) is a new stroke at once
    else if (!f.armed && CROUCH.REARM_TURN && !f.pend && f.head != null && onSnow() && t - ref[0] >= 15 && speed >= GESTURE.FLICK_REARM_SPEED) {
      const h = Math.atan2(y - ref[2], x - ref[1]);
      const turn = Math.abs(((h - f.head) * 180 / Math.PI + 540) % 360 - 180);
      const d = flickDirectionSnow(x - ref[1], y - ref[2]);
      if (turn >= CROUCH.REARM_TURN && (d === 'up' || d === 'down')) { f.armed = true; f.samples = f.samples.filter((sm) => sm[0] >= ref[0]); }
    }
    // flick: FLICK_PX of travel inside FLICK_MS, counted while the finger is still down. Its direction is read over
    // a little more of the stroke (to FLICK_DIR_PX, or FLICK_DIR_MS later, or the lift), so the bow of a thumb's
    // arc at the start does not tip a diagonal into a straight direction
    if (f.pend && f.pend.recheck && CROUCH.GATE_RECHECK && onSnow()) {
      // I: the gate was judged while the stroke was still speeding up: judge it again as it carries on
      let q = null;
      for (const sm of f.samples) if (t - sm[0] <= JIB.FLICK_FAST_MS_SNOW + 1e-6) { q = sm; break; }
      if (q && Math.hypot(x - q[1], y - q[2]) >= f.pend.qpx) { f.pend = { ...f.pend, gated: false, recheck: false, px: GESTURE.FLICK_DIR_PX, ms: GESTURE.FLICK_DIR_MS, t }; }
    }
    if (f.pend) {
      if (Math.hypot(x - f.pend.x, y - f.pend.y) >= f.pend.px || (f.pend.cross && (y - f.ay) * f.pend.cross >= JIB.PRESS_RELEASE_PX)) fire(f, t);
      else if (t - f.pend.t >= f.pend.ms) { if (f.pend.gated) dropPend(f); else fire(f, t); }
    } else if (throwOn() && f.side === 'hold' && inAir()) {
      stickStep(f, t); // (the left thumb in the air never flicks: it is the stick)
    } else if (f.wind && throwOn() && inAir()) {
      windStep(f); // (a winding thumb cannot flick again until it lifts)
    } else if (f.armed) {
      const air = inAir();
      const m = !air && !f.holding && mode ? mode() : null;
      const rail = m === 'GRIND';
      // rails 2: the right thumb on a rail reads a swipe like the air does: the air's distance and time, no confirm wait (it never drags there)
      const rail2 = RAILS2.ON && rail && !f.holding && f.side !== 'hold' && throwOn();
      const win = f.holding ? GESTURE.HOLD_FLICK_MS : air || rail2 ? GESTURE.FLICK_MS_AIR : rail ? JIB.FLICK_MS_RAIL : GESTURE.FLICK_MS;
      // rule D: out of a crouch on the snow a mostly-upward stroke of STROKE_UP_PX is enough (steering strokes keep FLICK_PX)
      const crouched = CROUCH.STROKE_UP && m === 'RIDE' && f.pressDir === 'down';
      const px = f.holding ? GESTURE.FLICK_PX : air || rail2 ? GESTURE.FLICK_PX_AIR : rail ? JIB.FLICK_PX_RAIL : GESTURE.FLICK_PX;
      let o = null;
      for (const sm of f.samples) if (t - sm[0] <= win + 1e-6) { o = sm; break; }
      const upOut = crouched && y < o?.[2] && Math.abs(x - o[1]) < o[2] - y; // (o: the oldest sample inside the window)
      // J: on the snow a straight stroke up or down qualifies sooner (the gate below still wants FLICK_PX at speed, or a lift)
      const sd = o && CROUCH.SHORT_PX && m === 'RIDE' && !f.holding && !(wallNear && wallNear()) ? dirOf(f, x - o[1], y - o[2]) : null; // (not toward a wall: the pipe's diagonal pops keep their distance)
      const short = sd === 'up' || sd === 'down';
      const qpx = upOut ? Math.min(px, CROUCH.STROKE_UP_PX) : short ? Math.min(px, CROUCH.SHORT_PX) : px;
      if (o && Math.hypot(x - o[1], y - o[2]) >= qpx) {
        // trick depth: the confirm gate (a slower stroke that stops short is a stance or press drag)
        let gated = false, cross = 0;
        const pdir = !air && m === 'RIDE' ? dirOf(f, x - o[1], y - o[2]) : flickDirection(x - o[1], y - o[2]);
        // Throw and Hold C6: the hold thumb on a rail or wall ride flicks only straight up (pop) or down (switch up); a
        // sideways stroke is a lean, it never fires and never resets the anchor
        if (rail && throwOn() && f.side === 'hold' && pdir !== 'up' && pdir !== 'down') { /* a lean, not a flick */ } else {
        // from a press, a stroke back toward the anchor is a flick only once it crosses the anchor by
        // PRESS_RELEASE_PX (a flick up from a tail press goes on past it; a quick return to centre stops at it)
        if (m && f.pressDir && pdir === (f.pressDir === 'down' ? 'up' : 'down')) cross = f.pressDir === 'down' ? -1 : 1;
        if (upOut && cross) cross = 0; // rule D: a quick stroke up out of a crouch is a flick, gate or no gate
        if (cross) gated = true;
        else if (JIB.FLICK_GATE && !upOut && !rail2 && (rail || (m === 'RIDE' && ((pdir === 'up' && !(CROUCH.KICK_UP_UNGATED && zoneNow())) || (pdir === 'down' && !downPress(f, pdir)))))) {
          const fast = rail ? JIB.FLICK_FAST_MS_RAIL : JIB.FLICK_FAST_MS_SNOW;
          let q = null;
          for (const sm of f.samples) if (t - sm[0] <= fast + 1e-6) { q = sm; break; }
          gated = !(q && Math.hypot(x - q[1], y - q[2]) >= px);
        }
        f.pend = gated
          ? { x: o[1], y: o[2], t, t0: o[0], px: JIB.FLICK_CONFIRM_PX, ms: JIB.FLICK_CONFIRM_MS, gated: true, cross, pdir, qpx: px, recheck: m === 'RIDE' && !cross }
          : { x: o[1], y: o[2], t, t0: o[0], px: air ? GESTURE.FLICK_DIR_PX_AIR : rail2 && flickDirectionRail(x - o[1], y - o[2]) !== 'up' ? 0 : GESTURE.FLICK_DIR_PX, ms: air ? GESTURE.FLICK_DIR_MS_AIR : GESTURE.FLICK_DIR_MS }; // (rails 2: a side swipe is read the moment it qualifies, only an upward one waits to tell up from up-left)
        if (Math.hypot(x - o[1], y - o[2]) >= f.pend.px || (cross && (y - f.ay) * cross >= JIB.PRESS_RELEASE_PX)) fire(f, t);
        }
      }
    }
    // the anchor follows a finger that strays more than ANCHOR_FOLLOW_PX
    const ddx = f.x - f.ax, ddy = f.y - f.ay, d = Math.hypot(ddx, ddy);
    if (d > GESTURE.ANCHOR_FOLLOW_PX) { const k = (d - GESTURE.ANCHOR_FOLLOW_PX) / d; f.ax += ddx * k; f.ay += ddy * k; }
    f.steerHist.push([t, steerOf(f), f.x]);
    while (f.steerHist.length > 2 && t - f.steerHist[0][0] > JIB.GUARD_MS) f.steerHist.shift();
    update(t);
  };

  /** A gated stroke that stopped short: not a flick. It must slow down before another stroke can qualify. */
  function dropPend(f) {
    if (f.pressDir === 'down' && f.pend && f.pend.cross === -1) ilog.note('stroke-up-dropped');
    if (f.pend && f.pend.pdir === 'up' && !f.pend.cross) f.dropUpT = f.pend.t; // I: a lift soon after still pops
    f.pend = null; f.armed = false;
  }

  let wasAir = false, landT = -Infinity; // (the last touchdown, on the gesture clock)
  R.tick = (t) => {
    const air = inAir();
    if (!air) airStart = null; else if (airStart === null) airStart = t;
    // rule E: at touchdown a finger kept down from the air starts over: no hold, no wind, no stick, its anchor at the thumb
    if (wasAir && !air) landT = t;
    if (CROUCH.ANY_THUMB && wasAir && !air) {
      for (const f of fingers.values()) {
        if (f.holding) { f.holding = false; emit({ type: 'hold-end', id: f.id, t }); }
        f.wind = null; f.sk = null; f.airAt = -1; f.flicked = false; f.pend = null; f.still = false;
        // (two-thumb bot test) a thumb put down in the air and kept through the landing is a thumb from the ride now: in the
        // next air it was a fresh air touch, and being down 220 ms already it pressed a STALEFISH on that take-off
        f.airDown = false;
        f.ax = f.x; f.ay = f.y; f.pressDir = null; f.pdWant = null; f.pdBlock = null; f.samples = [[t, f.x, f.y]];
        // GESTURE.LAND_STROKE: a sideways stroke still moving at the touchdown steers from where it began (at most a full steer away)
        const sx = f.x - f.strokeX;
        if (GESTURE.LAND_STROKE && t - f.fastT <= GESTURE.LAND_STROKE_MS
          && Math.abs(sx) > GESTURE.DEAD_ZONE_PX && Math.abs(sx) >= 1.5 * Math.abs(f.y - f.strokeY)) {
          f.ax = f.x - Math.sign(sx) * Math.min(Math.abs(sx), GESTURE.STEER_PX + GESTURE.DEAD_ZONE_PX);
        }
      }
    }
    wasAir = air;
    for (const f of fingers.values()) {
      if (f.pend && t - f.pend.t >= f.pend.ms) { if (f.pend.gated) dropPend(f); else fire(f, t); }
      if (air && !f.pend && throwOn() && f.side === 'hold') stickStep(f, t); // Throw and Hold C4: the press comes with time
      // (slice 2) the throw thumb put down in the air and kept still for STILL_MS: `still` (the second hand, or the lawn
      // dart's stretch); `still-up` when it lifts or flicks. A touch that fired it gives no tap at its lift
      if (air && throwOn() && f.side === 'throw' && f.airDown && !f.still && !f.flicked && !f.wind && !f.pend && t - f.t0 >= CONTROLS.STILL_MS && f.moved < GESTURE.TAP_MOVE_PX) { f.still = true; emit({ type: 'still', id: f.id, t }); }
      if (f.holding || f.pend) continue;
      // a finger still down from the ride counts from the take-off
      if (air && f.airAt < 0) { f.airAt = t; f.hx0 = f.x; f.hy0 = f.y; }
      if (!air) f.airAt = -1;
      let start = false;
      if (f.flicked) start = t - f.flickT >= GESTURE.HOLD_MS;
      else if (air && f.airAt >= 0) start = t - f.airAt >= GESTURE.AIR_HOLD_MS;
      if (start && air && throwOn()) start = false; // Throw and Hold C5: no hold in the air (the left thumb is the stick)
      // H: on the snow a kept thumb is not a hold (it blocked the next duck and the brake): only a SLASH or a butter kept down is
      if (start && !air && CROUCH.RIDE_HOLD_OFF && mode && mode() === 'RIDE' && f.flickDir !== 'down' && !f.flickPress) start = false; // (a butter's flick, from a press, still holds: the bigger butter)
      if (start) {
        f.holding = true; f.holdT = t;
        // the drag that picks the grab counts from where the finger went down in the air (or was at the take-off)
        if (f.flicked) { f.hx = f.x; f.hy = f.y; } else if (f.airDown) { f.hx = f.sx; f.hy = f.sy; } else { f.hx = f.hx0; f.hy = f.hy0; }
        f.cell = null; f.cellOuter = false;
        f.place = !f.flicked && f.airDown ? placeOf(f.hx, f.hy, screen && screen()) : null;
        emit({ type: 'hold-start', id: f.id, x: f.x, y: f.y, t });
      }
    }
    update(t);
  };

  R.up = (id, x, y, t) => {
    const f = fingers.get(id);
    if (!f) return;
    if (x !== undefined) { f.x = x; f.y = y; f.moved = Math.max(f.moved, Math.hypot(x - f.sx, y - f.sy)); }
    if (f.pend) fire(f, t);
    if (f === primary() || CROUCH.ANY_THUMB) pressState(f, t);
    // I: a stroke up the gate dropped, then lifted at once (before the brake had really started), is the hop
    if (CROUCH.GATE_RECHECK && onSnow() && t - f.dropUpT <= CROUCH.LIFT_POP_MS && !(f.pressDir === 'up' && t - f.pressT0 >= CROUCH.BRAKE_ON_MS) && f.pressDir !== 'down') {
      emit({ type: 'flick', id, dir: 'up', dx: f.x - f.sx, dy: f.y - f.sy, t, press: null, quiet: false });
      f.pressDir = null; f.flicked = true;
    }
    if (f.pressDir) emit({ type: 'release', id, dir: f.pressDir, ms: t - f.pressT0, t });
    ilog.lift('lift', t, id);
    // a quick still touch is a tap, even when the in-air hold had just begun (its grab never shows)
    if (f.still) emit({ type: 'still-up', id, t }); // (slice 2)
    else if (!f.flicked && t - f.t0 <= GESTURE.TAP_MS && f.moved < GESTURE.TAP_MOVE_PX) emit({ type: 'tap', id, x: f.x, y: f.y, t });
    if (f.holding) emit({ type: 'hold-end', id, t });
    if (f.sk && f.sk.picked) emit({ type: 'stick-up', id, t });
    fingers.delete(id);
    emit({ type: 'up', id, t });
    sides.delete(id);
    update(t);
  };

  R.cancel = (id) => {
    const f = fingers.get(id);
    if (!f) return;
    if (f.holding) emit({ type: 'hold-end', id });
    if (f.still) emit({ type: 'still-up', id }); // (slice 2)
    if (CROUCH.CANCEL_LIFT && f.pressDir === 'down') { emit({ type: 'release', id, dir: 'down', ms: f.lastT - f.pressT0, t: f.lastT }); ilog.lift('lift', f.lastT, id); }
    else ilog.lift('cancel', f.lastT, id);
    fingers.delete(id);
    sides.delete(id);
    update();
  };
  return R;
}

/**
 * Bind a recognizer to the page. Returns { recognizer, keys, detach }.
 * Keyboard: A/D (or left/right while Shift is up) steer, Space taps, arrow keys flick, Shift holds, S presses.
 */
export function attachGestures(canvas, { inAir, mode = null, kickerRun = null, crouchZone = null, wallNear = null, now = () => performance.now(), eventTime = true } = {}) {
  const rec = createRecognizer({ inAir, mode, kickerRun, crouchZone, wallNear, screen: () => ({ w: canvas.clientWidth || innerWidth, h: canvas.clientHeight || innerHeight }) });
  // time each sample by when the touch happened, not when a busy main thread got round to it (tools that drive the
  // frames pass their own clock and eventTime: false, so every sample is timed by that clock)
  const stamp = (e) => (eventTime && e.timeStamp > 0 && Math.abs(e.timeStamp - now()) < 5000 ? e.timeStamp : now());
  const keys = { left: false, right: false, shift: false };
  const opts = { passive: false };

  const onDown = (e) => {
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch { /* capture can fail on synthetic events */ }
    const ts = stamp(e);
    ilog.sample(e.pointerId, ts, e.clientX, e.clientY);
    rec.down(e.pointerId, e.clientX, e.clientY, ts);
  };
  const onMove = (e) => {
    // coalesced samples give the flick timing at the device's full rate where available
    const list = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
    if (list && list.length) for (const c of list) { const ts = stamp(c); ilog.sample(e.pointerId, ts, c.clientX, c.clientY); rec.move(e.pointerId, c.clientX, c.clientY, ts); }
    else { const ts = stamp(e); ilog.sample(e.pointerId, ts, e.clientX, e.clientY); rec.move(e.pointerId, e.clientX, e.clientY, ts); }
  };
  const onUp = (e) => { const ts = stamp(e); ilog.sample(e.pointerId, ts, e.clientX, e.clientY); rec.up(e.pointerId, e.clientX, e.clientY, ts); };
  const onCancel = (e) => { rec.cancel(e.pointerId); };
  canvas.addEventListener('pointerdown', onDown, opts);
  canvas.addEventListener('pointermove', onMove, opts);
  canvas.addEventListener('pointerup', onUp, opts);
  canvas.addEventListener('pointercancel', onCancel, opts);
  canvas.addEventListener('lostpointercapture', onCancel, opts);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // iOS: a touch starting within EDGE_GUARD_PX of the left or right edge would start the back swipe
  const edgeGuard = (e) => {
    for (const t of e.changedTouches) {
      if (t.clientX < GESTURE.EDGE_GUARD_PX || t.clientX > window.innerWidth - GESTURE.EDGE_GUARD_PX) { e.preventDefault(); return; }
    }
  };
  document.addEventListener('touchstart', edgeGuard, opts);
  // no pinch zoom, no double-tap zoom, no scroll
  const stop = (e) => e.preventDefault();
  document.addEventListener('gesturestart', stop, opts);
  document.addEventListener('touchmove', stop, opts);
  document.addEventListener('dblclick', stop, opts);

  const KEY_CORNER = { q: [0.2, 0.2], e: [0.8, 0.2], z: [0.2, 0.85], c: [0.8, 0.85] };
  const KEY_STICK = { i: 'up', k: 'down', j: 'left', l: 'right', h: 'press', y: 'up-left', o: 'up-right', n: 'down-left', ',': 'down-right' };
  const KEY_FLICK = { ArrowUp: [0, -60], ArrowDown: [0, 60], ArrowLeft: [-60, 0], ArrowRight: [60, 0] };
  const onKey = (e, down) => {
    if (e.repeat) return;
    const k = e.key;
    if (k === 'a' || k === 'A') keys.left = down;
    else if (k === 'd' || k === 'D') keys.right = down;
    else if (k === 'Shift') keys.shift = down;
    else if (k === 's' || k === 'S') keys.press = down;
    else if (k === 'w' || k === 'W') keys.pressUp = down; // trick depth: nose press (pressDir 'up')
    else if (k === ' ' && down) rec.keyEvents.push({ type: 'tap', key: true, t: now() });
    // Throw and Hold: I, K, J, L are the left thumb's stick (up, down, left, right), Y, O, N and the comma its diagonals, H its press; letting go lifts it
    // (slice 2) G is the throw thumb's still press (down: still, up: still-up), U a tap of the hold thumb
    else if (CONTROLS.THROW && (k === 'g' || k === 'G')) rec.keyEvents.push({ type: down ? 'still' : 'still-up', key: true, t: now() });
    else if (CONTROLS.THROW && (k === 'u' || k === 'U') && down) rec.keyEvents.push({ type: 'tap', key: true, side: 'hold', t: now() });
    else if (CONTROLS.THROW && KEY_STICK[k.toLowerCase()]) { rec.keyEvents.push(down ? { type: 'stick', dir: KEY_STICK[k.toLowerCase()], key: true, t: now() } : { type: 'stick-up', key: true, t: now() }); }
    // the corner grabs on the keyboard: Q top left, E top right, Z bottom left, C bottom right (a tap in that corner)
    else if (!CONTROLS.THROW && KEY_CORNER[k.toLowerCase()] && down) { const [u, v] = KEY_CORNER[k.toLowerCase()]; rec.keyEvents.push({ type: 'tap', key: true, x: innerWidth * u, y: innerHeight * v, t: now() }); }
    else if ((k === 'b' || k === 'B') && down) rec.keyEvents.push({ type: 'boost', key: true, t: now() });
    else if ((k === 't' || k === 'T') && down) rec.keyEvents.push({ type: 'sled', key: true, t: now() }); // S3: call or let go of the snowmobile tow (Glacier)
    else if (KEY_FLICK[k] && down) {
      // arrow keys combine: up + left pressed together within 60 ms read as a diagonal
      const [dx, dy] = KEY_FLICK[k];
      keys.pending = keys.pending && now() - keys.pending.t < 60 ? { dx: keys.pending.dx + dx, dy: keys.pending.dy + dy, t: keys.pending.t } : { dx, dy, t: now() };
      clearTimeout(keys.timer);
      keys.timer = setTimeout(() => { rec.keyEvents.push({ type: 'flick', dir: flickDirection(keys.pending.dx, keys.pending.dy), key: true, t: now() }); keys.pending = null; }, 60);
    } else return;
    e.preventDefault();
  };
  rec.keyEvents = [];
  const kd = (e) => onKey(e, true), ku = (e) => onKey(e, false);
  window.addEventListener('keydown', kd);
  window.addEventListener('keyup', ku);

  return {
    recognizer: rec,
    keys,
    /** Events from fingers and keys since the last call. */
    drain() {
      const ev = rec.drain();
      if (rec.keyEvents.length) ev.push(...rec.keyEvents.splice(0));
      return ev;
    },
    /** Advance holds on the gesture clock (every frame). */
    tick() { rec.tick(now()); ilog.flush(now()); },
    /** Steer from the finger, or from the keys when no finger is down. */
    steer() { return rec.fingers ? rec.steer : (keys.right ? 1 : 0) - (keys.left ? 1 : 0); },
    holding() { return rec.holding || keys.shift; },
    /** The grab the hold picks (the keyboard hold is an indy, or a direction from the A/D keys). */
    grab() { return rec.grab || (keys.shift ? (keys.left ? 'mute' : keys.right ? 'stalefish' : 'indy') : null); },
    /** A press (drag down and keep it there; S on the keyboard). */
    press() { return rec.press || !!keys.press; },
    /** Animation plan A1: the steering finger's pull below its anchor, 0..1 (S on the keyboard: 1). */
    pull() { return rec.fingers ? rec.pull : keys.press ? 1 : 0; },
    /** Animation plan A1: the steering finger's push above its anchor, 0..1. */
    push() { return rec.fingers ? rec.push : 0; },
    /** Controls plan v3: where the steering thumb's anchor is (CSS px), or null with no finger down. */
    anchorAt() { return Number.isFinite(rec.ax) ? { x: rec.ax, y: rec.ay } : null; },
    /** Trick depth: 'up' (nose) or 'down' (tail) while a press is on (W and S on the keyboard), else null. */
    pressDir() { return rec.pressDir || (keys.press ? 'down' : keys.pressUp ? 'up' : null); },
    /** Trick depth: the 8-way grab while holding (the keyboard's hold gives the 4-way one). */
    grabCell() { return rec.grabCell || (keys.shift ? (keys.left ? 'mute' : keys.right ? 'stalefish' : 'indy') : null); },
    /** Throw and Hold: where the left thumb's stick began (the grab hint sits there), or null. */
    stickAt() { return rec.stickAt(); },
    throwHeld() { return rec.throwHeld(); },
    /** Throw and Hold: the winding thumb { x, y, axis, n }, or null. */
    windAt() { return rec.windAt(); },
    /** Air plan G1: the screen's size (CSS px), for the place of a tap in the air. */
    screen() { return { w: canvas.clientWidth || innerWidth, h: canvas.clientHeight || innerHeight }; },
    /** Control review C2: the hold's drag direction (null while still; A/D on the keyboard: left, right). */
    grabDir() { return rec.holding ? rec.grabDir : keys.shift ? (keys.left ? 'left' : keys.right ? 'right' : null) : null; },
    /** Control review C2: where a finger put down in the air touched ({ row, col }), or null. */
    grabPlace() { return rec.grabPlace; },
    detach() {
      canvas.removeEventListener('pointerdown', onDown, opts);
      canvas.removeEventListener('pointermove', onMove, opts);
      canvas.removeEventListener('pointerup', onUp, opts);
      canvas.removeEventListener('pointercancel', onCancel, opts);
      document.removeEventListener('touchstart', edgeGuard, opts);
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
    },
  };
}
