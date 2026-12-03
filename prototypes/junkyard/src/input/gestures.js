// The four gestures: drag, tap, flick and hold. The whole screen is one touch surface; any finger works and a
// second finger can tap while the first steers. Distances are CSS pixels, times milliseconds.
//
// createRecognizer() is pure (no DOM): feed it pointer samples with down/move/up and read `steer`, `press` and
// the event queue. attachGestures() binds it to a canvas with pointer events, pointer capture, the iOS edge
// guard and the desktop keyboard (A/D steer, Space tap, arrows flick, Shift hold, S press, B boost).
import { GESTURE } from '../config.js';

const DIRS = ['right', 'down-right', 'down', 'down-left', 'left', 'up-left', 'up', 'up-right'];

/** One of eight directions, each 45 degrees wide (screen axes: y grows downward). */
export function flickDirection(dx, dy) {
  const a = Math.atan2(dy, dx); // 0 = right, +90 = down
  const i = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
  return DIRS[i];
}

/**
 * createRecognizer({ inAir }) -> recognizer
 *   down(id, x, y, t) / move(id, x, y, t) / up(id, x, y, t) / cancel(id)
 *   tick(t)               advances holds (call every frame)
 *   steer                 -1..1 from the steering finger (the oldest one down)
 *   press                 true while the steering finger is dragged down and kept there
 *   holding               true while a hold is active
 *   grab                  while holding: indy, method (up), tail (down), mute (left) or stalefish (right)
 *   drain()               returns and clears the events: tap, flick { dir }, hold-start, hold-end, down, up
 * `inAir()` tells it whether the rider is in the air (a touch-down in the air becomes a hold).
 */
export function createRecognizer({ inAir = () => false } = {}) {
  const fingers = new Map(); // id -> finger
  const events = [];
  const R = {
    steer: 0, press: false, holding: false, grab: null,
    get fingers() { return fingers.size; },
    drain() { return events.splice(0, events.length); },
  };
  const emit = (e) => events.push(e);
  const primary = () => { let best = null; for (const f of fingers.values()) if (!best || f.t0 < best.t0) best = f; return best; };

  function update() {
    const f = primary();
    if (!f) { R.steer = 0; R.press = false; return; }
    const dx = f.x - f.ax;
    const m = Math.max(0, Math.abs(dx) - GESTURE.DEAD_ZONE_PX);
    R.steer = m > 0 ? Math.max(-1, Math.min(1, (Math.sign(dx) * m) / GESTURE.STEER_PX)) : 0;
    // press: dragged down from the anchor and kept there
    R.press = f.y - f.ay > GESTURE.PRESS_PX && !f.flicked;
    R.holding = [...fingers.values()].some((g) => g.holding);
    // the grab: where the holding finger sits relative to where the hold began
    R.grab = null;
    for (const g of fingers.values()) {
      if (!g.holding) continue;
      const gx = g.x - g.hx, gy = g.y - g.hy;
      R.grab = Math.hypot(gx, gy) < GESTURE.GRAB_DEAD_PX ? 'indy'
        : Math.abs(gy) >= Math.abs(gx) ? (gy < 0 ? 'method' : 'tail') : (gx < 0 ? 'mute' : 'stalefish');
      break;
    }
  }

  R.down = (id, x, y, t) => {
    const f = { id, x, y, t0: t, ax: x, ay: y, sx: x, sy: y, samples: [[t, x, y]], moved: 0, flicked: false, armed: true, flickT: -1, holding: false, airDown: inAir() };
    fingers.set(id, f);
    emit({ type: 'down', id, x, y, t });
    update();
  };

  R.move = (id, x, y, t) => {
    const f = fingers.get(id);
    if (!f) return;
    f.x = x; f.y = y;
    f.moved = Math.max(f.moved, Math.hypot(x - f.sx, y - f.sy));
    f.samples.push([t, x, y]);
    while (f.samples.length > 2 && t - f.samples[0][0] > GESTURE.FLICK_MS) f.samples.shift();
    // speed over the last ~40 ms, for re-arming the flick
    let ref = f.samples[0];
    for (const s of f.samples) if (t - s[0] <= 40) { ref = s; break; }
    const dtv = Math.max(1, t - ref[0]);
    const speed = Math.hypot(x - ref[1], y - ref[2]) / dtv;
    if (!f.armed && speed < GESTURE.FLICK_REARM_SPEED) { f.armed = true; f.samples = [[t, x, y]]; }
    // flick: FLICK_PX of travel inside FLICK_MS, counted while the finger is still down
    if (f.armed) {
      const o = f.samples[0];
      const dx = x - o[1], dy = y - o[2];
      if (t - o[0] <= GESTURE.FLICK_MS + 1e-6 && Math.hypot(dx, dy) >= GESTURE.FLICK_PX) {
        emit({ type: 'flick', id, dir: flickDirection(dx, dy), dx, dy, t });
        f.flicked = true; f.armed = false; f.flickT = t;
        f.ax = x; f.ay = y; // the anchor resets to the finger
        f.samples = [[t, x, y]];
      }
    }
    // the anchor follows a finger that strays more than ANCHOR_FOLLOW_PX
    const ddx = f.x - f.ax, ddy = f.y - f.ay, d = Math.hypot(ddx, ddy);
    if (d > GESTURE.ANCHOR_FOLLOW_PX) { const k = (d - GESTURE.ANCHOR_FOLLOW_PX) / d; f.ax += ddx * k; f.ay += ddy * k; }
    update();
  };

  R.tick = (t) => {
    for (const f of fingers.values()) {
      if (f.holding) continue;
      const since = f.flicked ? t - f.flickT : f.airDown ? t - f.t0 : -1;
      if (since >= GESTURE.HOLD_MS) { f.holding = true; f.hx = f.x; f.hy = f.y; emit({ type: 'hold-start', id: f.id, x: f.x, y: f.y, t }); }
    }
    update();
  };

  R.up = (id, x, y, t) => {
    const f = fingers.get(id);
    if (!f) return;
    if (x !== undefined) { f.x = x; f.y = y; f.moved = Math.max(f.moved, Math.hypot(x - f.sx, y - f.sy)); }
    if (!f.flicked && t - f.t0 <= GESTURE.TAP_MS && f.moved < GESTURE.TAP_MOVE_PX) emit({ type: 'tap', id, x: f.x, y: f.y, t });
    if (f.holding) emit({ type: 'hold-end', id, t });
    fingers.delete(id);
    emit({ type: 'up', id, t });
    update();
  };

  R.cancel = (id) => {
    const f = fingers.get(id);
    if (!f) return;
    if (f.holding) emit({ type: 'hold-end', id });
    fingers.delete(id);
    update();
  };
  return R;
}

/**
 * Bind a recognizer to the page. Returns { recognizer, keys, detach }.
 * Keyboard: A/D (or left/right while Shift is up) steer, Space taps, arrow keys flick, Shift holds, S presses.
 */
export function attachGestures(canvas, { inAir, now = () => performance.now(), eventTime = true } = {}) {
  const rec = createRecognizer({ inAir });
  // time each sample by when the touch happened, not when a busy main thread got round to it (tools that drive the
  // frames pass their own clock and eventTime: false, so every sample is timed by that clock)
  const stamp = (e) => (eventTime && e.timeStamp > 0 && Math.abs(e.timeStamp - now()) < 5000 ? e.timeStamp : now());
  const keys = { left: false, right: false, shift: false };
  const opts = { passive: false };

  const onDown = (e) => {
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch { /* capture can fail on synthetic events */ }
    rec.down(e.pointerId, e.clientX, e.clientY, stamp(e));
  };
  const onMove = (e) => {
    // coalesced samples give the flick timing at the device's full rate where available
    const list = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
    if (list && list.length) for (const c of list) rec.move(e.pointerId, c.clientX, c.clientY, stamp(c));
    else rec.move(e.pointerId, e.clientX, e.clientY, stamp(e));
  };
  const onUp = (e) => { rec.up(e.pointerId, e.clientX, e.clientY, stamp(e)); };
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

  const KEY_FLICK = { ArrowUp: [0, -60], ArrowDown: [0, 60], ArrowLeft: [-60, 0], ArrowRight: [60, 0] };
  const onKey = (e, down) => {
    if (e.repeat) return;
    const k = e.key;
    if (k === 'a' || k === 'A') keys.left = down;
    else if (k === 'd' || k === 'D') keys.right = down;
    else if (k === 'Shift') keys.shift = down;
    else if (k === 's' || k === 'S') keys.press = down;
    else if (k === ' ' && down) rec.keyEvents.push({ type: 'tap', key: true, t: now() });
    else if ((k === 'b' || k === 'B') && down) rec.keyEvents.push({ type: 'boost', key: true, t: now() });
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
    /** Steer from the finger, or from the keys when no finger is down. */
    steer() { return rec.fingers ? rec.steer : (keys.right ? 1 : 0) - (keys.left ? 1 : 0); },
    holding() { return rec.holding || keys.shift; },
    /** The grab the hold picks (the keyboard hold is an indy, or a direction from the A/D keys). */
    grab() { return rec.grab || (keys.shift ? (keys.left ? 'mute' : keys.right ? 'stalefish' : 'indy') : null); },
    /** A press (drag down and keep it there; S on the keyboard). */
    press() { return rec.press || !!keys.press; },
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
