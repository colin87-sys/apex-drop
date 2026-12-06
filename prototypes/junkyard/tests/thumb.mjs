// Trick depth stage 0: thumb paths as tools/touch-check.mjs models them (a bowed, imprecise stroke; the angle error a
// thumb makes on a phone), played into the pure recogniser and control.js on a 60 fps frame clock, with the rider's
// mode set by the scenario. Used by tests/touchjib.test.mjs; no browser, so it runs in `npm test`.
import { createRecognizer } from '../src/input/gestures.js';
import { createControl } from '../src/input/control.js';

const DEG = Math.PI / 180;
export const ERR = { right: 12, 'down-right': 21, down: 12, 'down-left': 22, left: 10, 'up-left': 22, up: 12, 'up-right': 22 };
export const IDEAL = { right: 0, 'down-right': 45, down: 90, 'down-left': 135, left: 180, 'up-left': -135, up: -90, 'up-right': -45 };

export function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// speed profiles of a stroke over s in 0..1: touch-check's flick (eased), a minimum-jerk slide (peak 1.875x the
// mean: a deliberate drag that starts and stops smoothly) and an ease-out (peak 2x at the start: the worst case)
export const PROFILE = {
  flick: (s) => s * s * (3 - 2 * s) * 0.4 + s * 0.6,
  minjerk: (s) => s * s * s * (10 - 15 * s + 6 * s * s),
  easeout: (s) => 1 - (1 - s) * (1 - s),
};

/**
 * A scripted thumb. `mode` is the rider's mode ('RIDE' | 'GRIND' | 'AIR') and can change mid-script (h.mode = ...).
 * Every 1/60 s frame: the touch samples up to that time, tick, then control.input(rider) once; `onFrame(input, h)`
 * sees each frame's input. Samples every `sampleMs` (8: a 120 Hz screen) with up to `jitter` ms of timing jitter
 * and `wobble` px of finger wobble.
 */
export function createThumb({ mode = 'RIDE', rnd = Math.random, sampleMs = 8, jitter = 1.5, wobble = 0.8, onFrame = () => {}, gate = true } = {}) {
  const h = { mode, t: 0, frames: [], events: [] };
  const rider = { get mode() { return h.mode; }, get time() { return h.t / 1000; }, get grind() { return h.mode === 'GRIND' ? { kind: 'rail' } : null; }, meter: 0 };
  const rec = createRecognizer({ inAir: () => h.mode === 'AIR', mode: gate ? () => h.mode : null, crouchZone: () => !!h.zone }); // (controls plan v3: tests set h.zone for the crouch zone)
  const source = { drain: () => { const ev = rec.drain(); h.events.push(...ev); return ev; }, steer: () => rec.steer, holding: () => rec.holding, press: () => rec.press, pressDir: () => rec.pressDir, grab: () => rec.grab, grabCell: () => rec.grabCell };
  const control = createControl(source);
  const queue = []; // [t, fn]
  let nextFrame = 1000 / 60, ids = 1;
  h.rec = rec; h.control = control; h.rider = rider; // (control review C1: tests set rider.kickerRun, rider.setZone)
  /** Advance the clock by ms: samples in order, a frame every 1/60 s. */
  h.run = (ms) => {
    const end = h.t + ms;
    for (;;) {
      queue.sort((a, b) => a[0] - b[0]);
      const nq = queue.length ? queue[0][0] : Infinity;
      const nt = Math.min(nq, nextFrame);
      if (nt > end) break;
      h.t = nt;
      if (nq <= nextFrame) { queue.shift()[1](); continue; }
      rec.tick(h.t);
      const input = control.input(rider);
      h.frames.push({ t: h.t, mode: h.mode, input });
      onFrame(input, h);
      nextFrame += 1000 / 60;
    }
    h.t = end;
  };
  const J = () => (rnd() * 2 - 1) * jitter, W = () => (rnd() * 2 - 1) * wobble;
  h.down = (x, y) => { const id = ids++; rec.down(id, x, y, h.t); const f = { id, x, y }; return f; };
  h.up = (f) => rec.up(f.id, f.x, f.y, h.t);
  /** Move finger f from where it is by (dx, dy) over ms along `profile`, bowed `bow` px; samples are queued, then run. */
  h.stroke = (f, dx, dy, ms, { profile = PROFILE.minjerk, bow = 0 } = {}) => {
    const x0 = f.x, y0 = f.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, t0 = h.t;
    for (let k = sampleMs; k < ms + sampleMs; k += sampleMs) {
      const tt = Math.min(ms, k + (k < ms ? J() : 0)), s = tt / ms, e = profile(s), b = bow * Math.sin(Math.PI * s);
      const px = x0 + dx * e + nx * b + (s < 1 ? W() : 0), py = y0 + dy * e + ny * b + (s < 1 ? W() : 0);
      queue.push([t0 + tt, () => { f.x = px; f.y = py; rec.move(f.id, px, py, t0 + tt); }]);
    }
    h.run(ms);
  };
  /** A flick as touch-check makes it: down, 14 ms, `len` px toward `deg` in `ms`, bowed, then `keep` ms, then lift. */
  h.flick = (deg, { len = 72, ms = 95, bow = 4, at = [610, 215], keep = 0, lift = true, f = null } = {}) => {
    f = f || h.down(at[0], at[1]);
    if (!f.started) { h.run(14); f.started = true; }
    h.stroke(f, Math.cos(deg * DEG) * len, Math.sin(deg * DEG) * len, ms, { profile: PROFILE.flick, bow });
    if (keep) h.run(keep);
    if (lift) h.up(f);
    return f;
  };
  /** A slide (stance or press drag): down, `wait`, `len` px toward `deg` in `ms` along `profile`, keep `keep` ms. */
  h.slide = (deg, { len = 40, ms = 220, keep = 500, bow = 4, profile = PROFILE.minjerk, at = [560, 230], wait = 60, lift = false, f = null } = {}) => {
    if (!f) { f = h.down(at[0], at[1]); h.run(wait); }
    h.stroke(f, Math.cos(deg * DEG) * len, Math.sin(deg * DEG) * len, ms, { profile, bow });
    if (keep) h.run(keep);
    if (lift) h.up(f);
    return f;
  };
  h.tap = ({ at = [600, 220], ms = 70 } = {}) => {
    const f = h.down(at[0], at[1]);
    h.run(ms / 2); f.x += 1.5; f.y -= 1; rec.move(f.id, f.x, f.y, h.t); h.run(ms / 2); h.up(f);
  };
  /** One-step input fields seen over all frames so far (or since frame index `from`). */
  h.seen = (key, from = 0) => h.frames.slice(from).map((fr) => fr.input[key]).filter((v) => v);
  return h;
}
