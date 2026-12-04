// Animation plan A1 (FABLE-ACTIVE-RELOAD-AND-ANIMATION-PLAN 2.6): modelled thumb samples, 8 ms apart, into the real
// recogniser, control.js, the rider on the main line and the displayed rider (createRiderFrame, the code game.frame()
// runs), at 60 frames a second. The game's own wiring is copied: the finger's pull and push to the frame, the touch
// flinch for a first finger on the snow, the PERFECT POP's hit pause at the lip. Steering stays the autopilot's.
import { createRider, popZoneAt } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { SPAWN } from '../src/park/zones.js';
import { createFixedStep } from '../src/sim/loop.js';
import { createRiderFrame, snapRider, hangOf } from '../src/render/riderFrame.js';
import { createRecognizer } from '../src/input/gestures.js';
import { createControl } from '../src/input/control.js';
import { riderWorld } from '../src/vendor/apex/ik.js';
import { SIM, FEEL } from '../src/config.js';

export const DEG = Math.PI / 180;
const flickP = (s) => s * s * (3 - 2 * s) * 0.4 + s * 0.6;
export const minjerk = (s) => s * s * s * (10 - 15 * s + 6 * s * s);
/** Thumb paths: [ms, 'down' | 'move' | 'up', id, x, y] from the gesture's start. */
export const G = {
  tap: ({ ms = 70, at = [610, 215], id = 9 } = {}) => [[0, 'down', id, at[0], at[1]], [ms, 'up', id, at[0], at[1]]],
  /** Segments { deg, len, ms, prof, keep }, then the lift (unless lift is false). */
  path: ({ at = [610, 215], id = 9, segs, lift = true }) => {
    const o = [[0, 'down', id, at[0], at[1]]]; let t = 14, x = at[0], y = at[1];
    for (const sg of segs) {
      const ux = Math.cos(sg.deg * DEG), uy = Math.sin(sg.deg * DEG), prof = sg.prof || flickP, x0 = x, y0 = y;
      for (let k = 8; k < sg.ms + 8; k += 8) { const s = Math.min(1, k / sg.ms), e = prof(s); x = x0 + ux * sg.len * e; y = y0 + uy * sg.len * e; o.push([t + Math.min(k, sg.ms), 'move', id, x, y]); }
      t += sg.ms + (sg.keep || 0);
    }
    if (lift) o.push([t, 'up', id, x, y]);
    return o;
  },
};
/** The main line's first Sister (BFS1): its lip, at the autopilot's line with no pops. */
export const BFS1_LIP = 16.94;

/**
 * Ride the main line with the autopilot steering; at time `at` play gesture `g`. Returns per-frame landmarks
 * (head, hips, hands) in body space, the touch log and the rider's events.
 */
export function ride({ at = Infinity, g = [], until = 18, fps = 60 } = {}) {
  const r = createRider({ spawn: SPAWN });
  const ap = createAutopilot({ line: 'main', railPops: true, tricks: false, pops: null });
  const rec = createRecognizer({ inAir: () => r.mode === 'AIR', mode: () => r.mode, kickerRun: () => !!r.kickerRun, screen: () => ({ w: 844, h: 390 }) });
  const source = { drain: () => rec.drain(), steer: () => rec.steer, holding: () => rec.holding, press: () => rec.press, pressDir: () => rec.pressDir, grab: () => rec.grab, grabDir: () => rec.grabDir, grabPlace: () => rec.grabPlace, grabCell: () => rec.grabCell, screen: () => ({ w: 844, h: 390 }) };
  const control = createControl(source);
  const rf = createRiderFrame(); const pose = rf.anim.pose;
  const q = []; let tms = 0, seen = 0, prev = null, hitPause = 0, hitAtLip = false, fired = false, thumb = false;
  const touches = [], frames = [], events = [], winds = [];
  const loop = createFixedStep({ dt: SIM.DT, maxSteps: SIM.MAX_STEPS_PER_FRAME, step: (dt) => {
    prev = snapRider(r);
    const a = ap.input(r), c = control.input(r);
    r.step(dt, thumb ? { ...c, steer: a.steer, lean: c.lean } : a);
  } });
  const P = [0, 0, 0], Q = [0, 0, 0, 1];
  for (let i = 0; i < until * fps; i++) {
    const dt = 1 / fps;
    if (!fired && r.time >= at) { fired = true; thumb = true; for (const s of g) q.push([tms + s[0], s[1], s[2], s[3], s[4]]); q.sort((x, y) => x[0] - y[0]); }
    const end = tms + 1000 / fps;
    while (q.length && q[0][0] <= end) {
      const s = q.shift();
      if (s[1] === 'down') { rec.down(s[2], s[3], s[4], s[0]); if (r.mode === 'RIDE' && rec.fingers <= 1) rf.event({ type: 'touch' }); }
      else if (s[1] === 'move') rec.move(s[2], s[3], s[4], s[0]); else rec.up(s[2], s[3], s[4], s[0]);
      touches.push({ t: r.time, touch: s[1], ms: s[0] });
    }
    tms = end; rec.tick(tms);
    const hang = hangOf(r);
    let held = false; if (hitPause > 0) { hitPause -= dt; held = true; }
    const alpha = held ? loop.advance(0) : loop.advance(dt * hang);
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen]; rf.event(e); events.push({ t: r.time, ...e });
      if (e.type === 'pop' && e.perfect) hitPause = FEEL.HIT_PAUSE;
      if (e.type === 'pop-armed' && e.perfect) { hitPause = 0; hitAtLip = true; }
      if (e.type === 'takeoff') { if (hitAtLip && e.perfect) hitPause = FEEL.HIT_PAUSE; hitAtLip = false; }
    }
    for (const e of control.actions.splice(0)) if (e.type === 'carve' && r.mode === 'RIDE') { rf.event({ type: 'flick-wind', dir: e.dir.includes('left') ? 'left' : 'right' }); winds.push(tms); }
    const adt = held ? dt * 0.05 : Math.min(dt, 0.1) * hang;
    const ride = r.mode === 'RIDE';
    rf.frame({ dt, adt, alpha, prev, now: snapRider(r), rider: r, zone: !!popZoneAt(r.x, r.z), pull: ride ? rec.pull : 0, push: ride ? rec.push : 0 });
    const lm = {};
    for (const b of ['head', 'hips', 'handL', 'handR', 'chest']) { riderWorld(pose, b, P, Q); lm[b] = [P[0], P[1], P[2]]; }
    frames.push({ t: r.time, tms, mode: r.mode, lm, charge: r.setView().charge, armed: !!r.popAt });
  }
  return { r, frames, touches, events, winds };
}

/** ms from the first touch sample of `kind` to the first frame whose head or a hand differs by `cm` from `base`. */
export function latency(o, base, { cm = 2, from = 'down', part = ['head', 'handL', 'handR'], rideOnly = true } = {}) {
  const t0 = o.touches.find((x) => x.touch === from);
  if (!t0) return null;
  for (const f of o.frames) {
    if (f.tms < t0.ms) continue;
    if (rideOnly && f.mode !== 'RIDE') break;
    const b = base.frames.find((x) => x.tms === f.tms);
    if (!b) break;
    let d = 0;
    for (const k of part) d = Math.max(d, Math.hypot(f.lm[k][0] - b.lm[k][0], f.lm[k][1] - b.lm[k][1], f.lm[k][2] - b.lm[k][2]));
    if (d * 100 >= cm) return f.tms - t0.ms;
  }
  return null;
}
