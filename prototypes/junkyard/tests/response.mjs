// The gesture-to-pose response harness (FABLE-ACTIVE-RELOAD-AND-ANIMATION-PLAN 2.6, stage R0): modelled thumb samples
// (8 ms apart, the paths of tests/pipethumb.mjs and tools/touch-check.mjs) into the real recogniser
// (src/input/gestures.js) and control (src/input/control.js), the real rider on the `main` line and the displayed
// rider (createRiderFrame, the same code game.frame() runs) at 60 frames a second. A ride with a gesture is compared
// frame by frame with the same ride with no touch: `latency()` gives how many ms after the touch-down the displayed
// pose first differs. Used by tests/response.test.mjs.
import * as THREE from 'three';
import { createRider, popZoneAt } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { SPAWN } from '../src/park/zones.js';
import { createFixedStep } from '../src/sim/loop.js';
import { createRiderFrame, snapRider, hangOf } from '../src/render/riderFrame.js';
import { createChaseCamera } from '../src/render/camera.js';
import { createRecognizer } from '../src/input/gestures.js';
import { createControl } from '../src/input/control.js';
import { riderWorld, mountWorld } from '../src/vendor/apex/ik.js';
import { SIM, CAMERA, FEEL } from '../src/config.js';

globalThis.atob ??= (s) => Buffer.from(s, 'base64').toString('binary');
const RAD = Math.PI / 180;
const flickP = (s) => s * s * (3 - 2 * s) * 0.4 + s * 0.6;
export const minjerk = (s) => s * s * s * (10 - 15 * s + 6 * s * s);
const SCREEN = { w: 844, h: 390 };

/** Thumb sample lists: [ms, 'down' | 'move' | 'up', id, x, y], ms from the gesture's start. */
export const G = {
  tap: ({ ms = 70, at = [610, 215], id = 9 } = {}) => [[0, 'down', id, at[0], at[1]], [ms, 'up', id, at[0], at[1]]],
  /** A path of segments { deg (0 right, 90 down), len px, ms, prof (0..1 easing), keep ms after it }. */
  path: ({ at = [610, 215], id = 9, segs, lift = true }) => {
    const o = [[0, 'down', id, at[0], at[1]]];
    let t = 14, x = at[0], y = at[1];
    for (const sg of segs) {
      const ux = Math.cos(sg.deg * RAD), uy = Math.sin(sg.deg * RAD), prof = sg.prof || flickP, x0 = x, y0 = y;
      for (let k = 8; k < sg.ms + 8; k += 8) {
        const e = prof(Math.min(1, k / sg.ms));
        x = x0 + ux * sg.len * e; y = y0 + uy * sg.len * e;
        o.push([t + Math.min(k, sg.ms), 'move', id, x, y]);
      }
      t += sg.ms + (sg.keep || 0);
    }
    if (lift) o.push([t, 'up', id, x, y]);
    return o;
  },
};
export const flick = (deg) => G.path({ segs: [{ deg, len: 72, ms: 95 }] });

const LM = ['head', 'hips', 'kneeL', 'kneeR', 'footL', 'footR', 'handL', 'handR', 'chest'];

/**
 * One ride on `main` at `fps`. The autopilot steers throughout; from `thumbFrom` s the thumb's control input is used
 * (with the autopilot's steer). plan(r, t, api) is called every displayed frame; api.play(samples) queues a gesture.
 */
export function run({ fps = 60, thumbFrom = 13.9, plan = () => {}, until = 21 } = {}) {
  const r = createRider({ spawn: SPAWN });
  const ap = createAutopilot({ line: 'main', railPops: true, tricks: false });
  const rec = createRecognizer({ inAir: () => r.mode === 'AIR', mode: () => r.mode, kickerRun: () => !!r.kickerRun, screen: () => SCREEN });
  const source = { drain: () => rec.drain(), steer: () => rec.steer, holding: () => rec.holding, press: () => rec.press, pressDir: () => rec.pressDir, grab: () => rec.grab, grabDir: () => rec.grabDir, grabPlace: () => rec.grabPlace, grabCell: () => rec.grabCell, screen: () => SCREEN };
  const control = createControl(source);
  const rf = createRiderFrame();
  const pose = rf.anim.pose;
  const cam = new THREE.PerspectiveCamera(CAMERA.FOV_LANDSCAPE, SCREEN.w / SCREEN.h, CAMERA.NEAR, CAMERA.FAR);
  const chase = createChaseCamera(cam);
  const q = [], log = [], frames = [], inputs = [];
  let tms = 0, seen = 0, prev = null, hitPause = 0, hitAtLip = false;
  const api = { play(g) { for (const s of g) q.push([tms + s[0], s[1], s[2], s[3], s[4]]); q.sort((a, b) => a[0] - b[0]); }, rec, r };
  const loop = createFixedStep({ dt: SIM.DT, maxSteps: SIM.MAX_STEPS_PER_FRAME, step: (dt) => {
    prev = snapRider(r);
    const a = ap.input(r), c = control.input(r);
    const inp = r.time >= thumbFrom ? { ...c, steer: a.steer, lean: c.lean } : a;
    const sig = ['pop', 'tap', 'pressKick', 'land'].filter((n) => c[n]).concat(['flick', 'preFlick', 'pressDir'].filter((n) => c[n]).map((n) => `${n}:${c[n]}`)).concat(c.grabTap ? ['grabTap'] : []);
    if (sig.length) inputs.push({ t: r.time, sig: sig.join(' ') });
    r.step(dt, inp);
  } });
  chase.reset(r);
  const P = [0, 0, 0], Q = [0, 0, 0, 1];
  for (let i = 0; i < until * fps; i++) {
    const dt = 1 / fps;
    plan(r, r.time, api);
    const end = tms + 1000 / fps;
    while (q.length && q[0][0] <= end) {
      const s = q.shift();
      // (animation plan A1, as game.js: a first finger down flinches the rider; in the air the legs set)
      if (s[1] === 'down') { rec.down(s[2], s[3], s[4], s[0]); if ((r.mode === 'RIDE' || r.mode === 'AIR') && rec.fingers <= 1) rf.event({ type: 'touch' }); }
      else if (s[1] === 'move') rec.move(s[2], s[3], s[4], s[0]); else rec.up(s[2], s[3], s[4], s[0]);
      log.push({ t: r.time, touch: s[1], ms: s[0] });
    }
    tms = end; rec.tick(tms);
    const hang = hangOf(r);
    let held = false; if (hitPause > 0) { hitPause -= dt; held = true; }
    const alpha = held ? loop.advance(0) : loop.advance(dt * hang);
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      rf.event(e); log.push({ t: r.time, ...e });
      if (e.type === 'land') chase.onLand(e.drop || 0);
      if (e.type === 'pop' && e.perfect) hitPause = FEEL.HIT_PAUSE;
      // animation plan A1 (as game.js): a PERFECT POP kept for the lip pauses at the lip, where the body moves
      if (e.type === 'pop-armed' && e.perfect) { hitPause = 0; hitAtLip = true; }
      if (e.type === 'takeoff') { if (hitAtLip && e.perfect) hitPause = FEEL.HIT_PAUSE; hitAtLip = false; }
    }
    // animation plan A1 (as game.js): a side flick on the snow winds the shoulders
    for (const a of control.actions.splice(0)) if (a.type === 'carve' && r.mode === 'RIDE') { rf.event({ type: 'flick-wind', dir: a.dir.includes('left') ? 'left' : 'right' }); log.push({ t: r.time, wind: a.dir }); }
    const adt = held ? dt * 0.05 : Math.min(dt, 0.1) * hang;
    // (animation plan A1, as game.js: the finger's pull and push reach the pose)
    const onSnow = r.mode === 'RIDE' && r.time >= thumbFrom;
    const out = rf.frame({ dt, adt, alpha, prev, now: snapRider(r), rider: r, zone: !!popZoneAt(r.x, r.z), portrait: false, pull: onSnow ? rec.pull : 0, push: onSnow ? rec.push : 0 });
    chase.update({ ...r, ...out.cam, heading: out.cam.yaw, speedNow: r.speedNow }, dt, { portrait: false });
    const lm = {};
    for (const b of LM) { riderWorld(pose, b, P, Q); lm[b] = [P[0], P[1], P[2]]; }
    mountWorld(pose, 'noseTip', P, Q); lm.nose = [...P];
    const tr = out.trick || {};
    frames.push({ t: r.time, tms, mode: r.mode, armed: !!r.popAt, lm, py: out.p.y, yaw: tr.yaw || 0, pitch: tr.pitch || 0, tilt: tr.tilt || 0, reach: rf.anim.grabState ? Math.max(rf.anim.grabState.hands.L.r.x, rf.anim.grabState.hands.R.r.x) : 0 });
  }
  return { r, log, frames, inputs };
}

const baseCache = new Map();
function baseline(thumbFrom, until) {
  const k = `${thumbFrom}:${until}`;
  if (!baseCache.has(k)) baseCache.set(k, run({ thumbFrom, until }));
  return baseCache.get(k);
}

/**
 * Play `gesture` at `at` s of the ride and compare the displayed rider with the no-touch ride. All times in ms after
 * the touch-down; null = never inside `window` s. { recognised, input, moved (first sample that moves), pose
 * (first frame a landmark differs by `cm` or the figure turns `deg`; `body` leaves out the height), poseCm: { [cm]: ms }, maxCm, headDrop (cm, the head below the
 * no-touch ride's, at most), maxReach (the grab layer's hand reach, 0..1), events }.
 */
export function latency({ at, gesture, window = 1.2, thumbFrom = 13.9, cms = [1, 2, 5, 10], deg = 5, body = false }) {
  const until = Math.ceil(at + window + 0.5);
  const base = baseline(thumbFrom, until);
  let fired = false;
  const o = run({ thumbFrom, until, plan: (r, t, api) => { if (!fired && t >= at) { fired = true; api.play(gesture); } } });
  const down = o.log.find((e) => e.touch === 'down');
  const mv = o.log.find((e) => e.touch === 'move');
  const ms = (t) => (t == null ? null : Math.round((t - down.t) * 1000));
  const inp = o.inputs.find((i) => i.t >= down.t - 1e-6 && i.sig !== 'land' && !/^pressDir/.test(i.sig)) || o.inputs.find((i) => i.t >= down.t - 1e-6);
  const poseCm = Object.fromEntries(cms.map((c) => [c, null]));
  let rot = null, maxCm = 0, maxReach = 0, headDrop = 0;
  for (let i = 0; i < o.frames.length; i++) {
    const f = o.frames[i], b = base.frames[i];
    if (!b || f.t < down.t - 1e-9) continue;
    if (f.t > down.t + window) break;
    let d = 0;
    for (const k of Object.keys(f.lm)) d = Math.max(d, Math.hypot(f.lm[k][0] - b.lm[k][0], f.lm[k][1] - b.lm[k][1], f.lm[k][2] - b.lm[k][2]));
    if (!body) d = Math.max(d, Math.abs(f.py - b.py)); // body: the pose alone (a hit pause's freeze is not a response)
    maxCm = Math.max(maxCm, d * 100);
    headDrop = Math.max(headDrop, (b.lm.head[1] - f.lm.head[1]) * 100);
    for (const c of cms) if (poseCm[c] === null && d * 100 >= c) poseCm[c] = ms(f.t);
    const r = Math.max(Math.abs(f.yaw - b.yaw), Math.abs(f.pitch - b.pitch), Math.abs(f.tilt - b.tilt)) / RAD;
    if (rot === null && r >= deg) rot = ms(f.t);
    maxReach = Math.max(maxReach, f.reach);
  }
  const events = o.log.filter((e) => e.type && e.t >= down.t && e.t < down.t + window).map((e) => ({ ms: ms(e.t), type: e.type, kind: e.kind, name: e.name }));
  return { recognised: inp ? ms(inp.t) : null, input: inp ? inp.sig : null, moved: mv ? ms(mv.t) : null, poseCm, rot, maxCm, headDrop, maxReach, events, run: o };
}
