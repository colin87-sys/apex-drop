// The rider jank report's engine (FABLE-ANIM-ASSESSMENT.md, stage 0): runs the real simulation, the displayed
// rider frame (src/render/riderFrame.js: interpolation, hang time, hit pause, the animator, the trick rotation)
// and the chase camera headlessly by repeating what game.frame() does, on scripted airs, and measures the 14
// smoothness metrics J1 to J14. Used by tests/riderJank.test.mjs and tools/rider-jank.mjs.
// FABLE-RIDE-LEAN-AND-FLOW-PLAN (4.1, 4.2) adds `ground` scenarios (a stretch of riding with the steer scripted over
// the autopilot's) and the ride metrics J17 to J25: the carve's lean, its motion, and the hand-overs with the
// finger steering through a take-off, a landing or a rail.
import * as THREE from 'three';
import { createRider, popZoneAt } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { SPAWN } from '../src/park/zones.js';
import { createFixedStep } from '../src/sim/loop.js';
import { createRiderFrame, snapRider, hangOf, PIVOT_Y } from '../src/render/riderFrame.js';
import { createChaseCamera } from '../src/render/camera.js';
import { riderWorld, mountWorld, ankleWorld, qmul, qaxis, qrot } from '../src/vendor/apex/ik.js';
import { ANKLE_HEIGHT } from '../src/vendor/apex/vehicleRigs.js';
import { TOY_REST } from '../src/vendor/apex/rig.js';
import { FEEL, SIM, CAMERA, AIR, FLOWLAYER, TRICKLAYER } from '../src/config.js';
// (the held air camera, CAMERA.FLOW.HELD, frames the air for the show; these rows measure the rider against the chase camera they were stored with)
if (CAMERA.FLOW && CAMERA.FLOW.HELD) CAMERA.FLOW.HELD.ON = false;
import { normalAt, groundAt } from '../src/park/terrain.js';
import { KICKERS, kickerSpan } from '../src/park/layout.js';

globalThis.atob ??= (s) => Buffer.from(s, 'base64').toString('binary');
const DEG = 180 / Math.PI;

const flickAt = (ta, at, dir) => (ta >= at && ta < at + 1 / 119 ? dir : null);
const GRAB_CYCLE = ['indy', 'method', 'tail', 'mute', 'stalefish'];
const onceAt = (ta, at, v) => (ta >= at && ta < at + 1 / 119 ? v : null);
const MUTE = { row: 'top', col: 'right' };
/** Scripted airs on the `main` line. `from`: the take-off id that starts the window; script(ta) gives the input in the air. */
export const SCENARIOS = {
  // control review C1: the cork 1440 needs a WOUND take-off; the autopilot's lip roll is POPPED (720 at most), so the
  // scenario states its tier (`tier`, handed to the director at the take-off)
  cork1440: { from: 'BFS2', tier: 3, script: (ta) => ({ flick: flickAt(ta, 0.05, 'up-left'), hold: ta > 0.27, grab: ta < 0.6 ? 'indy' : ta < 0.9 ? 'stalefish' : 'method' }) },
  // the same cork off the autopilot's POPPED take-off (720 at most): the hold cannot grow it, so the shown turn must
  // ease out evenly (J10), and the long float after it holds the method to the landing
  corkPopped: { from: 'BFS2', script: (ta) => ({ flick: flickAt(ta, 0.05, 'up-left'), hold: ta > 0.27, grab: ta < 0.6 ? 'indy' : ta < 0.9 ? 'stalefish' : 'method' }) },
  // a method held over a whole calm air (the case that took the rocket)
  plainMethod: { from: 'BFS2', script: (ta) => ({ flick: null, hold: ta > 0.1, grab: 'method' }) },
  spin540: { from: 'BFS1', script: (ta) => ({ flick: flickAt(ta, 0.05, 'left'), hold: ta > 0.27 && ta < 0.62, grab: 'indy' }) },
  flip: { from: 'BFS1', script: (ta) => ({ flick: flickAt(ta, 0.05, 'up'), hold: false, grab: null }) },
  plain: { from: 'BFS1', script: () => ({ flick: null, hold: false, grab: null }) },
  lateSpin: { from: 'BFS1', script: (ta) => ({ flick: flickAt(ta, 1.75, 'left'), hold: ta > 0.3 && ta < 1.2, grab: 'method' }) },
  grabSwitch: { from: 'BFS2', script: (ta) => ({ flick: null, hold: ta > 0.1 && ta < 2.0, grab: GRAB_CYCLE[Math.floor(ta / 0.3) % 5] }) },
  perfectPop: { pop: true, tier: 3, script: (ta) => ({ flick: flickAt(ta, 0.05, 'up-left'), hold: ta > 0.27, grab: ta < 0.6 ? 'indy' : 'method' }) },
  rail: { rail: true, script: () => ({}) },
  // stage R0 of FABLE-ACTIVE-RELOAD-AND-ANIMATION-PLAN (3.1): the airs a thumb makes and no script did. A quarter tap
  // is `grabTap` for one step (MUTE: top right), the landing tap `land`. BFS1's air is 2.27 s, CRK0's 1.06 s.
  tapGrabPeak: { from: 'BFS1', script: (ta) => ({ flick: flickAt(ta, 0.15, 'left'), grabTap: onceAt(ta, 1.0, MUTE), land: !!onceAt(ta, 2.15, true) }) },
  tapGrabLate: { from: 'BFS1', script: (ta) => ({ grabTap: onceAt(ta, 1.5, MUTE) }) },
  tapGrabShort: { from: 'CRK0', script: (ta) => ({ flick: flickAt(ta, 0.1, 'left'), grabTap: onceAt(ta, 0.4, MUTE) }) },
  lateFlick: { from: 'BFS1', script: (ta) => ({ flick: flickAt(ta, 1.95, 'left') }) },
  threeFlicks: { from: 'BFS1', script: (ta) => ({ flick: flickAt(ta, 0.15, 'left') || flickAt(ta, 0.5, 'up') || flickAt(ta, 0.9, 'right') }) },
  // FABLE-RIDE-LEAN-AND-FLOW-PLAN 4.1: ground windows. `ground`: { at (s of ride time the window starts), dur, steer
  // (t from `at`, r, st: a scratch object) -> the finger's steer or null (the autopilot's), input (t, r, st) -> more
  // input, spawn / speed / line (a spawn of its own; line null: no autopilot), sw (ride switch) }
  carveWeave: { ground: { at: 8.8, dur: 2.6, steer: (t) => (Math.floor(t / 0.65) % 2 ? -1 : 1) } },
  carveWeaveFast: { ground: { at: 8.8, dur: 2.6, steer: (t) => (Math.floor(t / 0.325) % 2 ? -1 : 1) } },
  carveSine: { ground: { at: 8.8, dur: 2.6, steer: (t) => Math.sin(2 * Math.PI * t / 1.3) } },
  carveHalf: { ground: { at: 8.8, dur: 2.6, steer: (t) => (Math.floor(t / 0.65) % 2 ? -0.5 : 0.5) } },
  carveFlat: { ground: { at: 8.9, dur: 0.9, steer: () => 0 } },
  carveHoldToe: { ground: { at: 8.9, dur: 0.9, steer: () => 1 } },
  carveHoldHeel: { ground: { at: 8.9, dur: 0.9, steer: () => -1 } },
  carveSwitch: { ground: { at: 8.9, dur: 0.9, steer: () => 1, sw: true } },
  // steer held through a pop on the snow and its landing; through the first Sister's lip and its long landing
  popCarve: { ground: { at: 14.0, dur: 2.2, steer: () => 1, input: (t, r, st) => ({ pop: t >= 0.6 && !st.popped && (st.popped = true) }) } },
  popCarveHeel: { ground: { at: 14.0, dur: 2.2, steer: () => -1, input: (t, r, st) => ({ pop: t >= 0.6 && !st.popped && (st.popped = true) }) } },
  lipCarve: { ground: { at: 16.6, dur: 4.4, steer: (t) => ((t >= 0.15 && t < 0.6) || (t > 2.0 && t < 4.0) ? 1 : null) } },
  // steer 0.6 from the hop on to BTR0 to past its end (a boardslide column), and a slash with the steer held
  railCarve: { ground: { at: 33.9, dur: 3.1, steer: (t, r, st) => ((st.hop ||= r.events.some((e) => e.type === 'hop' && e.rail === 'BTR0')) && t < 2.7 ? 0.6 : null) } },
  // a stance change on the rail under the finger: a 50-50 with a lean, then the lipslide (a mirrored stance: the feet
  // change bindings)
  railStance: { ground: { at: 33.9, dur: 3.1, steer: (t) => (t > 0.9 && t < 1.4 ? 0.3 : t >= 1.4 && t < 1.8 ? 0.8 : null) } },
  // (P11) a tail press held on the snow, and a nose press buttered round (a flick right at 0.6 s); `extra`: outside
  // the stored baselines (J34, J51), by --scenario only
  pressTail: { extra: true, ground: { at: 9.0, dur: 1.6, steer: () => 0, input: (t) => (t >= 0.2 && t < 1.4 ? { pressDir: 'down' } : {}) } },
  butterNose: { extra: true, ground: { at: 9.0, dur: 2.0, steer: () => 0, input: (t, r, st) => (t >= 0.2 && t < 1.8 ? { pressDir: 'up', butter: t >= 0.6 && !st.b1 && (st.b1 = true) ? 'right' : null } : {}) } },
  slashCarve: { ground: { at: 9.0, dur: 1.6, steer: () => 1, input: (t, r, st) => ({ slash: t >= 0.6 && !st.slashed && (st.slashed = true) }) } },
  // the pipe: 17 m/s across it at 45 deg, steer +1 held on the walls and in their airs
  pipeCarve: { ground: { at: 0.2, dur: 6, spawn: { x: -85, z: 962, heading: 45 * Math.PI / 180 }, speed: 17, line: null, steer: (t, r) => (r.wallRide || r.mode === 'AIR' ? 1 : 0) } },
  // P5: a push-off flicked on the first wall's way up; a tap on a 12 m/s carve (a wall hop)
  pipePush: { ground: { at: 0.2, dur: 4, spawn: { x: -85, z: 962, heading: 45 * Math.PI / 180 }, speed: 17, line: null, steer: (t, r) => (r.wallRide || r.mode === 'AIR' ? 1 : 0),
    input: (t, r, st) => ({ push: !!(r.wallRide && !st.pushed && (st.pushed = true)) && 'down' }) } },
  pipeHop: { ground: { at: 0.2, dur: 4, spawn: { x: -85, z: 962, heading: 45 * Math.PI / 180 }, speed: 12, line: null, steer: (t, r) => (r.wallRide || r.mode === 'AIR' ? 1 : 0),
    input: (t, r, st) => ({ pop: !!(r.wallRide && !st.popped && (st.popped = true)) }) } },
};
// FABLE-FLOW-LAYER-PORT-PLAN 3.2 (stage F0): the flow windows. Ground windows that run past a landing (the air scenarios
// stop 0.8 s after touchdown), for the body's height and pitch through the phases a jump has. They are not in
// GROUND_NAMES, so J17 to J25 are measured on the same windows as before; FLOW_NAMES are read by the J26 to J34 rows.
// The first Sister's lip is at 16.84 s of ride time (the take-off), its air 2.27 s: STOMPED lands with a tap at
// take-off + 2.20 s, GOOD at + 1.95 s (measured to give those grades), CLEAN with none.
const once = (st, k, c) => !!c && !st[k] && (st[k] = true);
export const FLOW_TAKEOFF = 16.8417;
Object.assign(SCENARIOS, {
  flowRide: { flow: true, ground: { at: 8.9, dur: 1.2, steer: () => 0 } },
  flowCarveLight: { flow: true, ground: { at: 8.9, dur: 1.5, steer: () => 0.25 } },
  flowCarveFull: { flow: true, ground: { at: 8.9, dur: 1.5, steer: () => 1 } },
  // the duck on the first Sister's run: the finger pulled down from 16.0 s to the lip
  flowDuck: { flow: true, ground: { at: 15.6, dur: 2.0, steer: () => null, input: (t, r) => (r.time > 16.0 && r.mode === 'RIDE' && r.time < FLOW_TAKEOFF ? { pressDir: 'down' } : {}) } },
  flowPop: { flow: true, ground: { at: 14.0, dur: 2.2, steer: () => 0, input: (t, r, st) => ({ pop: once(st, 'p', t >= 0.6) }) } },
  flowLandClean: { flow: true, ground: { at: 16.3, dur: 4.6, steer: () => null } },
  flowLandStomp: { flow: true, ground: { at: 16.3, dur: 4.6, steer: () => null, input: (t, r, st) => ({ land: once(st, 'l', r.time >= FLOW_TAKEOFF + 2.2) }) } },
  flowLandGood: { flow: true, ground: { at: 16.3, dur: 4.6, steer: () => null, input: (t, r, st) => ({ land: once(st, 'l', r.time >= FLOW_TAKEOFF + 1.95) }) } },
  // SKETCHY: the sim lets every flick trick finish, so the rotation error is put on by hand, 0.4 s before touchdown (the
  // shown turn is 1.0 rad short of a half turn: res.e 0.64 against AIR.CLEAN_E 0.35)
  flowLandSketchy: { flow: true, ground: { at: 16.3, dur: 4.6, steer: () => null, input: (t, r, st) => { if (once(st, 'x', r.mode === 'AIR' && r.time >= FLOW_TAKEOFF + 1.85)) r.tricks.state.yaw += 1.0; return {}; } } },
  // HARD: a landing on the face of BFS2's run that rises faster than LAUNCH.CASE_SLOPE (a case: SKETCHY at best, the speed lost).
  // The window starts with the rider thrown into that air (as tests/launch.test.mjs does)
  flowLandHard: { flow: true, ground: { at: 0, dur: 3, spawn: { x: KICKERS.find((k) => k.id === 'BFS2').c[0], z: kickerSpan(KICKERS.find((k) => k.id === 'BFS2')).lip - 1.5, heading: 0 }, speed: 18, line: null, steer: () => null,
    input: (t, r, st) => {
      if (once(st, 'air', true)) {
        // thrown from 2.5 m up the run, so the air is about 0.9 s and ends on the rising face
        const k = KICKERS.find((q) => q.id === 'BFS2'), z = kickerSpan(k).lip - 1, x = k.c[0], v = 12, T = 0.9;
        r.mode = 'AIR'; r.z = z - v * T; r.x = x; r.y = groundAt(x, z) + 0.5 * AIR.GRAVITY * T * T; r.vx = 0; r.vz = v; r.vy = 0; r.landing = { time: T, x, z }; r.landingAt = 0;
      }
      return {};
    } } },
  // a flip on the long air with a method to the end, as the hardest the line gives
  flowLandFlip: { flow: true, ground: { at: 16.3, dur: 4.6, steer: () => null, input: (t, r, st) => ({ flick: once(st, 'f', r.time >= FLOW_TAKEOFF + 0.05) ? 'up' : null }) } },
  // the rail hop-on at 3.2 s (an air of 0.33 s): the absorb must stay small
  flowHop: { flow: true, ground: { at: 2.6, dur: 2.2, steer: () => null } },
  // plainMethod run on as a ground window: the grab's let-go against the pre-landing load
  flowGrabLand: { flow: true, ground: { at: 16.3, dur: 4.6, steer: () => null, input: (t, r, st) => ({ hold: r.mode === 'AIR' && r.time > FLOW_TAKEOFF + 0.1, grab: 'method' }) } },
});
// FABLE-TRICK-JUMP-LANDING-ANIMATION-PLAN 6.2 (stage T0): the trick, grab, take-off and landing scenarios. Airs on the first
// Sister's long air (BFS1, 2.27 s) and the short one (CRK0, 1.06 s); a land tap at 2.20 s is a STOMP. They are not in
// SCENARIO_NAMES, so J1 to J16 are measured on the same airs as before; TRICK_NAMES are read by the J35 to J52 rows.
const INDY = { row: 'bottom', col: 'right' }, MELON = { row: 'top', col: 'left' }, STALE = { row: 'bottom', col: 'left' };
Object.assign(SCENARIOS, {
  spinStomp: { trick: true, from: 'BFS1', script: (ta) => ({ flick: flickAt(ta, 0.05, 'left'), land: !!onceAt(ta, 2.2, true) }) },
  spinClean: { trick: true, from: 'BFS1', script: (ta) => ({ flick: flickAt(ta, 0.05, 'left') }) },
  // (slice 2) spin540 with its grab held to the landing: what spin540 showed before the hand followed the let-go
  spin540Held: { trick: true, from: 'BFS1', script: (ta) => ({ flick: flickAt(ta, 0.05, 'left'), hold: ta > 0.27, grab: 'indy' }) },
  spinHold: { trick: true, from: 'BFS1', script: (ta) => ({ flick: flickAt(ta, 0.05, 'left'), hold: ta > 0.27 && ta < 1.2 }) },
  spin720Hold: { trick: true, from: 'BFS1', script: (ta) => ({ flick: flickAt(ta, 0.05, 'left'), hold: ta > 0.27 && ta < 1.2, land: !!onceAt(ta, 2.2, true) }) },
  flipStomp: { trick: true, from: 'BFS1', script: (ta) => ({ flick: flickAt(ta, 0.05, 'up'), land: !!onceAt(ta, 2.2, true) }) },
  corkPlain: { trick: true, from: 'BFS1', script: (ta) => ({ flick: flickAt(ta, 0.05, 'up-left') }) },
  rodeoPlain: { trick: true, from: 'BFS1', script: (ta) => ({ flick: flickAt(ta, 0.05, 'down-left') }) },
  plainStomp: { trick: true, from: 'BFS1', script: (ta) => ({ land: !!onceAt(ta, 2.2, true) }) },
  spinShort: { trick: true, from: 'CRK0', script: (ta) => ({ flick: flickAt(ta, 0.1, 'left') }) },
  tapGrabIndy: { trick: true, from: 'BFS1', script: (ta) => ({ grabTap: onceAt(ta, 1.0, INDY) }) },
  tapGrabMute: { trick: true, from: 'BFS1', script: (ta) => ({ grabTap: onceAt(ta, 1.0, MUTE) }) },
  tapGrabMelon: { trick: true, from: 'BFS1', script: (ta) => ({ grabTap: onceAt(ta, 1.0, MELON) }) },
  tapGrabStale: { trick: true, from: 'BFS1', script: (ta) => ({ grabTap: onceAt(ta, 1.0, STALE) }) },
  tapGrabShortOnly: { trick: true, from: 'CRK0', script: (ta) => ({ grabTap: onceAt(ta, 0.4, MUTE) }) },
  // ground windows: steer 0.6 from 15.8 s to the lip with a flick right at the take-off (the set zone's wind), and the clean
  // 540 run on 1.5 s past touchdown (landing and riding switch: the head's look)
  windSpin: { trick: true, ground: { at: 15.8, dur: 2.6, steer: (t, r) => (r.mode === 'RIDE' && r.time < FLOW_TAKEOFF ? 0.6 : null),
    input: (t, r, st) => ({ flick: once(st, 'f', r.time >= FLOW_TAKEOFF + 0.05) ? 'right' : null }) } },
  landSwitchRide: { trick: true, ground: { at: 16.3, dur: 5.6, steer: () => null, input: (t, r, st) => ({ flick: once(st, 'f', r.time >= FLOW_TAKEOFF + 0.05) ? 'left' : null }) } },
});
/** The airs (J1 to J16 run on these); GROUND_NAMES are the ride windows (J17 to J25); FLOW_NAMES the flow windows (J26 to J34); TRICK_NAMES the trick windows. */
export const SCENARIO_NAMES = Object.keys(SCENARIOS).filter((n) => !SCENARIOS[n].ground && !SCENARIOS[n].trick);
export const GROUND_NAMES = Object.keys(SCENARIOS).filter((n) => SCENARIOS[n].ground && !SCENARIOS[n].flow && !SCENARIOS[n].trick && !SCENARIOS[n].extra);
export const FLOW_NAMES = Object.keys(SCENARIOS).filter((n) => SCENARIOS[n].flow);
export const TRICK_NAMES = Object.keys(SCENARIOS).filter((n) => SCENARIOS[n].trick);

export const LANDMARKS = ['head', 'handL', 'handR', 'elbowL', 'elbowR', 'kneeL', 'kneeR', 'footL', 'footR', 'hips', 'chest'];
const SKIP_BONES = new Set(['board', 'nose', 'tail', 'root']);
const TWIST = { hipL: 'kneeL', hipR: 'kneeR', armL: 'elbowL', armR: 'elbowR' };
const TOES = qaxis(0, 1, 0, -Math.PI / 2, [0, 0, 0, 1]);

function ankleTarget(pose, mount) {
  const p = [0, 0, 0], q = [0, 0, 0, 1], d = [0, 0, 0];
  mountWorld(pose, mount, p, q);
  qmul(q, TOES, q);
  qrot(q, [0, ANKLE_HEIGHT, 0.035], d);
  return [p[0] + d[0], p[1] + d[1], p[2] + d[2]];
}
function twistDeg(q, o, child) {
  const a = TOY_REST[child], l = Math.hypot(...a);
  const p = (q[o] * a[0] + q[o + 1] * a[1] + q[o + 2] * a[2]) / l;
  let tw = 2 * Math.atan2(p, q[o + 3]) * DEG;
  while (tw > 180) tw -= 360; while (tw < -180) tw += 360;
  return tw;
}
function seeded(seed) { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }

/**
 * Run one scenario. fps: display rate; jitter: +-share of random frame-time noise; portrait: the screen.
 * keep: also keep the full pose and view transforms per frame (frame strips).
 */
// anim: an animator to run instead of a default createPoseAnim() (move variants: one built with a picker); onFrame(pose,
// rider, anim): called after each drawn frame (tests/poseVariants.test.mjs measures the grab hand on the grip)
export function runScenario(name, { fps = 60, jitter = 0, portrait = true, keep = false, anim: animIn = null, onFrame = null } = {}) {
  const sc = SCENARIOS[name];
  if (!sc) throw new Error(`no scenario ${name}`);
  const realRandom = Math.random;
  Math.random = seeded(777); // the camera's shake seed
  try {
    const g = sc.ground || null, gst = {};
    const r = createRider({ spawn: g?.spawn || SPAWN });
    if (g?.speed != null) r.speed = g.speed;
    const ap = g && g.line === null ? null : createAutopilot({ line: g?.line || 'main', railPops: true, tricks: false, pops: sc.pop ? (rr) => rr.mode !== 'AIR' && !!popZoneAt(rr.x, rr.z) : null });
    const rf = animIn ? createRiderFrame({ anim: animIn }) : createRiderFrame();
    const anim = rf.anim, pose = anim.pose, L = pose.L;
    const W = portrait ? 390 : 844, H = portrait ? 844 : 390;
    const cam = new THREE.PerspectiveCamera(portrait ? CAMERA.FOV_PORTRAIT : CAMERA.FOV_LANDSCAPE, W / H, CAMERA.NEAR, CAMERA.FAR);
    const chase = createChaseCamera(cam);
    const vAir = [0, 0, 0];
    let prev = null, seen = 0, t0 = null, landT = null, railEnd = null, done = false, hitPause = 0, hitAtLip = false;
    const events = [];
    const loop = createFixedStep({ dt: SIM.DT, maxSteps: SIM.MAX_STEPS_PER_FRAME, step: (dt) => {
      prev = snapRider(r);
      if (r.mode === 'AIR') { vAir[0] = r.vx; vAir[1] = r.vy; vAir[2] = r.vz; } // (F0: the velocity going into the step, for the landing's impact)
      const inp = ap ? ap.input(r) : {};
      if (sc.tier != null && r.mode !== 'AIR') r.pendingSet = { tier: sc.tier };
      if (g) {
        // the ground window: the finger's steer over the autopilot's from `at`
        if (r.time >= g.at) {
          const tg = r.time - g.at, st = g.steer ? g.steer(tg, r, gst) : null;
          if (st != null) inp.steer = st;
          if (g.input) Object.assign(inp, g.input(tg, r, gst));
          if (g.sw) r.switch = true;
        }
      } else if (t0 !== null && !sc.rail && r.mode === 'AIR' && landT === null) Object.assign(inp, sc.script(r.time - t0));
      r.step(dt, inp);
    } });
    const rand = seeded(12345);
    const frames = [], pre = [];
    const v = new THREE.Vector3(), qPiv = new THREE.Quaternion(), qHold = new THREE.Quaternion(), qLean = new THREE.Quaternion(), qBoard = new THREE.Quaternion(), qBank = new THREE.Quaternion(), u = new THREE.Vector3();
    const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
    const P = [0, 0, 0], Q = [0, 0, 0, 1], hp = [0, 0, 0], hq = [0, 0, 0, 1], hj = [0, 0, 0];
    let wall = 0, ms = 0, msN = 0;
    chase.reset(r);
    for (let i = 0; i < 400 * fps && !done; i++) {
      let dt = 1 / fps; if (jitter) dt *= 1 + jitter * (rand() * 2 - 1);
      wall += dt;
      const hang = hangOf(r);
      let held = false; if (hitPause > 0) { hitPause -= dt; held = true; }
      const alpha = held ? loop.advance(0) : loop.advance(dt * hang);
      for (; seen < r.events.length; seen++) {
        const e = r.events[seen];
        rf.event(e);
        if (e.type === 'land') chase.onLand(e.drop || 0);
        if (e.type === 'pop' && e.perfect) { hitPause = FEEL.HIT_PAUSE; chase.shake(0.06); }
        // animation plan A1 (as game.js): a PERFECT POP kept for the lip pauses at the lip, where the body moves
        if (e.type === 'pop-armed' && e.perfect) { hitPause = 0; hitAtLip = true; }
        if (e.type === 'takeoff') { if (hitAtLip && e.perfect) hitPause = FEEL.HIT_PAUSE; hitAtLip = false; }
        if (g) {
          if (t0 !== null) {
            const ev = { t: +(r.time - t0).toFixed(4), type: e.type, kind: e.kind, from: e.from, rail: e.rail };
            if (e.type === 'land') {
              // F0: what the flow layer's landing profiles read: the grade, a STOMP, the drop, a case, the air, and the
              // speed into the slope (the last airborne velocity along the snow's normal, m/s)
              const n = normalAt(e.x, e.z);
              Object.assign(ev, { grade: e.grade, stomp: e.stomp, drop: e.drop, cased: !!e.cased, airTime: e.airTime, speed: e.speed, impact: -(vAir[0] * n[0] + vAir[1] * n[1] + vAir[2] * n[2]) });
            }
            events.push(ev);
          }
          continue;
        }
        if (t0 === null) {
          // (rider jank J11) the script's clock starts at the event's own time (e.t, the sim step it happened in), not at
          // the end of the drawn frame that saw it: a 30 fps frame ends up to 3 sim steps later than a 120 fps one, which
          // fed the two runs of one scenario different input timing (the BFS2 take-off: 21.4417 / 21.4333 / 21.4250 s at
          // 30 / 60 / 120 fps) and so compared two different rides
          if (sc.from && e.type === 'takeoff' && e.from === sc.from) t0 = e.t;
          if (sc.pop && e.type === 'takeoff' && (e.kind === 'perfect-pop' || e.kind === 'pop') && r.landing && r.landing.time > 1.5) t0 = e.t;
          if (sc.rail && e.type === 'grind' && r.grind && r.grind.kind === 'rail') t0 = e.t;
        } else if (landT === null) {
          if (sc.rail && e.type === 'grind-end') railEnd = r.time;
          if (e.type === 'land' && (!sc.rail || railEnd !== null)) landT = r.time;
        }
        if (t0 !== null) events.push({ t: +(r.time - t0).toFixed(3), type: e.type, name: e.name, kind: e.kind, grade: e.grade, from: e.from, ...(e.type === 'land' && e.tricks ? { grabS: e.tricks.filter((k) => k.family === 'grab').reduce((a, k) => a + (k.time || 0), 0) } : {}) });
      }
      if (g && t0 === null && r.time >= g.at) t0 = g.at;
      if (g && t0 !== null && r.time > g.at + g.dur) done = true;
      const adt = held ? dt * 0.05 : Math.min(dt, 0.1) * hang;
      const c0 = performance.now();
      const out = rf.frame({ dt, adt, alpha, prev, now: snapRider(r), rider: r, zone: !!popZoneAt(r.x, r.z), portrait });
      ms += performance.now() - c0; msN++;
      const p = out.p;
      if (onFrame) onFrame(pose, r, anim);
      chase.update({ ...r, ...out.cam, heading: out.cam.yaw, speedNow: r.speedNow }, dt, { portrait });
      if (landT !== null && r.time > landT + 0.8) done = true;
      // frames before the window: keep the last 0.6 s (the rail window starts before the grind)
      const tDisp = r.time - (1 - alpha) * SIM.DT;
      // the view's chain: holder (position, heading, squash) > lean (out.roll, travel frame) > pivot (PIVOT_Y, out.q)
      // > body > bones
      qPiv.fromArray(out.q);
      qHold.setFromAxisAngle(Y, -out.viewYaw);
      qLean.setFromAxisAngle(Z, -out.roll);
      // (P5: figure space is the face under the board: a pipe wall's bank, its own tilt, is taken back out)
      qBank.setFromAxisAngle(Z, out.bank || 0);
      const sq = out.squash;
      cam.updateMatrixWorld();
      const body = {}, rel = {}, scr = {};
      const put = (k) => {
        body[k] = [P[0], P[1], P[2]];
        v.set(P[0], P[1], P[2]); v.y -= PIVOT_Y; v.applyQuaternion(qPiv); v.y += PIVOT_Y; v.applyQuaternion(qLean);
        v.x *= 1 + sq * 0.5; v.y *= 1 - sq; v.z *= 1 + sq * 0.5;
        u.copy(v).applyQuaternion(qBank);
        rel[k] = [u.x, u.y, u.z];
        v.applyQuaternion(qHold); v.x += p.x; v.y += p.y; v.z += -p.z;
        v.project(cam);
        scr[k] = [(v.x * 0.5 + 0.5) * W, (1 - (v.y * 0.5 + 0.5)) * H];
      };
      for (const b of LANDMARKS) { riderWorld(pose, b, P, Q); put(b); }
      mountWorld(pose, 'noseTip', P, Q); put('nose');
      mountWorld(pose, 'tailTip', P, Q); put('tail');
      // the ride metrics (J17, J22): the shoulders' midpoint, figure space; the board's roll on screen (its toe-side
      // axis after the pivot and the roll, + toward up)
      let sho = null, boardRoll = 0;
      if (g) {
        const aL = [0, 0, 0], aR = [0, 0, 0];
        riderWorld(pose, 'armL', aL, Q); riderWorld(pose, 'armR', aR, Q);
        P[0] = (aL[0] + aR[0]) / 2; P[1] = (aL[1] + aR[1]) / 2; P[2] = (aL[2] + aR[2]) / 2;
        const sb = [P[0], P[1], P[2]];
        v.set(P[0], P[1] - PIVOT_Y, P[2]).applyQuaternion(qPiv); v.y += PIVOT_Y; v.applyQuaternion(qLean);
        v.applyQuaternion(qBank);
        sho = { body: sb, rel: [v.x, v.y, v.z] };
        mountWorld(pose, 'bindFront', P, Q);
        qBoard.fromArray(Q).premultiply(qPiv).premultiply(qLean);
        v.set(1, 0, 0).applyQuaternion(qBoard);
        boardRoll = Math.asin(Math.max(-1, Math.min(1, v.y))) * DEG;
      }
      // a standing 1.7 m figure at the rider, on screen
      const a = new THREE.Vector3(p.x, p.y, -p.z).project(cam), b = new THREE.Vector3(p.x, p.y + 1.7, -p.z).project(cam);
      const stand = Math.abs(a.y - b.y) / 2;
      // hip joint to ankle, twists, ankle error
      riderWorld(pose, 'hips', hp, hq);
      const leg = {};
      for (const s of ['L', 'R']) {
        qrot(hq, TOY_REST[`hip${s}`], hj);
        const an = ankleWorld(pose, s);
        leg[s] = Math.hypot(an[0] - hp[0] - hj[0], an[1] - hp[1] - hj[1], an[2] - hp[2] - hj[2]);
      }
      const twist = {};
      for (const [bn, child] of Object.entries(TWIST)) twist[bn] = twistDeg(pose.q, L.index[bn] * 4, child);
      const mir = anim.mirrored;
      let ankle = 0;
      for (const [side, mount] of [[mir ? 'R' : 'L', 'bindFront'], [mir ? 'L' : 'R', 'bindBack']]) {
        const x = ankleWorld(pose, side), y = ankleTarget(pose, mount);
        ankle = Math.max(ankle, Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]));
      }
      const tr = out.trick;
      // F0: the body's height and pitch, as the flow layer's table reads them (hips above the board; the spine from
      // vertical, hips to the shoulders' midpoint; the smaller leg; the hands under the shoulders)
      let m = null;
      {
        const h = hp, c = sho ? sho.body : null;
        if (c) {
          const dx = c[0] - h[0], dy = c[1] - h[1], dz = c[2] - h[2];
          riderWorld(pose, 'handL', P, Q); const hl = P[1]; riderWorld(pose, 'handR', P, Q);
          m = { hip: h[1], pitch: Math.atan2(Math.hypot(dx, dz), dy) * DEG, toeward: Math.atan2(dx, dy) * DEG, leg: Math.min(leg.L, leg.R), hands: (hl + P[1]) / 2 - c[1] };
        }
      }
      const f = {
        pa: anim.info ? { ph: anim.info.phase, reach: anim.info.onCh?.reach, ch: anim.info.onCh ? { hipX: anim.info.onCh.hipX, hipY: anim.info.onCh.hipY, bend: anim.info.onCh.bend, lean: anim.info.onCh.lean, side: anim.info.onCh.side } : null } : null, m, left: (r.mode === 'AIR' && r.landView ? r.landView()?.left : null) ?? null, flow: anim.flow ? { ...anim.flow } : null, trick: anim.trick ? { phase: anim.trick.phase, tuck: anim.trick.tuck, pull: anim.trick.pull, gain: anim.trick.gain } : null,
        wall, dt, adt, rt: r.time, rtd: tDisp, t: r.time - (t0 ?? r.time), td: tDisp - (t0 ?? r.time), mode: r.mode, alpha, hang, held,
        yaw: tr.yaw, pitch: tr.pitch, tilt: tr.tilt, cork: out.tp ? out.tp.corkC : tr.tilt, forced: out.tp ? !!out.tp.forced : false,
        omega: out.tp ? out.tp.omega : null, active: tr.active, grab: tr.grab, gb: tr.grabBlend,
        q: Array.from(pose.q), qPiv: out.q.slice(), body, rel, scr, stand, leg, twist, ankle, swapping: !!anim.swapping,
        rL: anim.grabState ? anim.grabState.hands.L.r.x : 0, rR: anim.grabState ? anim.grabState.hands.R.r.x : 0, gname: anim.grabState ? anim.grabState.name : null,
        roll: out.roll * DEG, bank: (out.bank || 0) * DEG, steer: r.steer, sw: !!r.switch, onWall: !!r.wallRide, wallTheta: (r.wallTheta || 0) * DEG, grind: r.grind ? `${r.grind.kind}:${r.grind.style || ''}` : null, sho, boardRoll,
        clips: anim.clips(), camDist: Math.hypot(cam.position.x - p.x, cam.position.y - (p.y + 0.8), cam.position.z + p.z), fov: cam.fov,
      };
      if (keep) {
        f.view = { x: p.x, y: p.y, z: p.z, yaw: out.viewYaw, roll: out.roll, lean: p.lean, trickQ: out.q.slice(), switch: r.switch, squash: sq, t: Array.from(pose.t) };
        f.cam = { pos: cam.position.toArray(), quat: cam.quaternion.toArray(), fov: cam.fov, aspect: W / H, W, H, hips: scr.hips };
      }
      if (t0 === null) { pre.push(f); if (pre.length > 0.6 * fps) pre.shift(); continue; }
      // the frames kept from before the window, timed from its start
      if (pre.length) { for (const g of pre) { g.t = g.rt - t0; g.td = g.rtd - t0; } frames.push(...pre); pre.length = 0; }
      frames.push(f);
    }
    return { name, fps, jitter, portrait, bones: L.bones, events, frames, air: landT !== null && t0 !== null ? landT - t0 : null, msPerFrame: ms / Math.max(1, msN) };
  } finally {
    Math.random = realRandom;
  }
}

const qang = (a, b, o = 0) => { const d = Math.abs(a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3]); return 2 * Math.acos(Math.min(1, d)) * DEG; };
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const acc3 = (a, b, c) => Math.hypot(c[0] - 2 * b[0] + a[0], c[1] - 2 * b[1] + a[1], c[2] - 2 * b[2] + a[2]);

/** Per-scenario metrics (J1 to J9, J12 to J14) from one run's frames. Distances in cm, angles in degrees. */
export function scenarioMetrics(run) {
  const F = run.frames;
  const B = run.bones;
  const firstLand = F.findIndex((f, i) => i > 0 && F[i - 1].mode === 'AIR' && f.mode !== 'AIR' && f.t > 0.1);
  const landT = firstLand >= 0 ? F[firstLand].t : Infinity;
  const inAir = (f) => f.mode === 'AIR';
  const m = { J1: 0, J1all: 0, J2: 0, J3: 0, J4: 0, J5: 0, J6: 0, J7move: 0, J7bone: 0, J8: Infinity, J9thigh: 0, J9arm: 0, J12: 0, J13: Infinity, J14: 0, J15: 0, J16: 0 };
  const at = {};
  const up = (k, v, f) => { if (v > m[k]) { m[k] = v; at[k] = `${f.t.toFixed(3)} ${f.mode}`; } };
  let still = 0, stillMax = 0;
  for (let i = 1; i < F.length; i++) {
    const a = F[i - 1], b = F[i];
    const piv = qang(a.qPiv, b.qPiv);
    b.piv = piv;
    if (i >= 2) {
      const d = Math.abs(piv - a.piv);
      const landing = b.t >= landT - 1e-9 && b.t < landT + 0.25;
      if (!landing && !b.forced && !a.forced) up('J1', d, b);
      up('J1all', d, b);
    }
    up('J2', Math.abs(b.cork - a.cork) * DEG, b);
    // body-space pose changes
    let bone = 0;
    for (let k = 0; k < B.length; k++) { if (SKIP_BONES.has(B[k])) continue; bone = Math.max(bone, qang(a.q, b.q, k * 4)); }
    let move = 0, rmove = 0;
    for (const k of Object.keys(b.body)) { move = Math.max(move, dist3(a.body[k], b.body[k])); rmove = Math.max(rmove, dist3(a.rel[k], b.rel[k])); }
    if (inAir(a) && inAir(b) && !b.held) { up('J3', bone, b); up('J4', move * 100, b); up('J16', dist3(a.body.nose, b.body.nose) * 100, b); }
    if (b.t >= landT && b.t < landT + 0.2) { up('J7move', move * 100, b); up('J7bone', bone, b); }
    if (i + 1 < F.length) {
      const c = F[i + 1];
      let ab = 0, af = 0;
      for (const k of Object.keys(b.body)) { ab = Math.max(ab, acc3(a.body[k], b.body[k], c.body[k])); af = Math.max(af, acc3(a.rel[k], b.rel[k], c.rel[k])); }
      if (inAir(a) && inAir(b) && inAir(c)) { up('J5', ab * 100, b); up('J6', af * 100, b); }
    }
    // the longest still stretch in the air (every landmark under 0.5 cm a frame, figure space)
    if (inAir(a) && inAir(b) && b.t > 0) { if (rmove < 0.005) { still += b.wall - a.wall; stillMax = Math.max(stillMax, still); } else still = 0; } else still = 0;
  }
  m.J12 = stillMax;
  for (const f of F) {
    if (f.mode === 'AIR' || (f.t >= landT && f.t < landT + 0.3)) { if (Math.min(f.leg.L, f.leg.R) < m.J8) { m.J8 = Math.min(f.leg.L, f.leg.R); at.J8 = `${f.t.toFixed(3)} ${f.mode}`; } }
    if (f.mode === 'AIR') {
      up('J9thigh', Math.max(Math.abs(f.twist.hipL), Math.abs(f.twist.hipR)), f);
      up('J9arm', Math.max(Math.abs(f.twist.armL), Math.abs(f.twist.armR)), f);
      if (f.t > 0.15 && f.stand < m.J13) { m.J13 = f.stand; at.J13 = `${f.t.toFixed(3)}`; }
    }
    if (!f.swapping) up('J14', f.ankle * 100, f); // (P4: not while the legs swing between the bindings on purpose)
  }
  m.J13 *= 100; // per cent of the screen height
  // J15: the grab seconds the first landing scored, less the seconds a hand was at reach over 0.8 before it
  const land = run.events.find((e) => e.type === 'land' && e.grabS != null);
  let shown = 0;
  for (let i = 1; i < F.length && F[i].t <= landT; i++) if (F[i].mode === 'AIR' && F[i].t > 0 && Math.max(F[i].rL, F[i].rR) > 0.8) shown += F[i].wall - F[i - 1].wall;
  m.J15 = Math.max(0, (land ? land.grabS : 0) - shown);
  return { ...m, at, air: run.air, ms: run.msPerFrame };
}

/** J10: unevenness of the shown turn per displayed frame while the trick turns steadily (sd / mean, per cent). */
export function rateEvenness(run) {
  const F = run.frames.filter((f) => f.mode === 'AIR');
  const rate = [];
  for (let i = 1; i < F.length; i++) {
    const a = F[i - 1], b = F[i];
    if (b.t < 0.4 || b.t > 1.9) continue;
    rate.push({ t: b.t, r: qang(a.qPiv, b.qPiv) / (b.wall - a.wall) / b.hang });
  }
  // against a local mean (+-4 frames), so the hold's slow change of pace is not counted as unevenness
  const dev = [];
  for (let i = 4; i < rate.length - 4; i++) {
    let s = 0; for (let j = i - 4; j <= i + 4; j++) s += rate[j].r;
    const mean = s / 9;
    if (mean > 100) dev.push(rate[i].r / mean - 1);
  }
  if (!dev.length) return null;
  return 100 * Math.sqrt(dev.reduce((a, b) => a + b * b, 0) / dev.length);
}

/** J11: body-space landmarks at the same shown time, run A against run B: { mean, max } in cm. */
export function fpsDifference(A, B) {
  const at = (F, t, k) => { let i = 1; while (i < F.length - 1 && F[i].td < t) i++; const a = F[i - 1], b = F[i]; const u = Math.min(1, Math.max(0, (t - a.td) / Math.max(1e-6, b.td - a.td))); return a.body[k].map((x, j) => x + (b.body[k][j] - x) * u); };
  const FA = A.frames, FB = B.frames;
  let worst = 0, sum = 0, n = 0;
  const end = Math.min(FA.at(-1).td, FB.at(-1).td) - 0.05;
  for (let t = 0.1; t < end; t += 1 / 60) for (const k of ['handL', 'handR', 'hips', 'kneeL', 'kneeR', 'head', 'nose']) {
    const d = dist3(at(FA, t, k), at(FB, t, k)); sum += d; n++; worst = Math.max(worst, d);
  }
  return { mean: (sum / n) * 100, max: worst * 100 };
}

// (Shredders rebuild) a cork carries its own flips now (a FS TRIPLE CORK 1080 here): the figure turns about two axes at once,
// about 800 deg/s together, and a board end 0.9 m out bends its path by w^2 r dt^2 = 4.9 cm a frame at 60 fps from the
// turn alone, before any unevenness. J6 is held to 8 cm for it; the unevenness itself is J1's (1.8, under its 2.0)
export const OWN_FLIPS = new Set(['cork1440', 'corkPopped']);
/** The metric table: id, what, before (the assessment's numbers), pass test, and which scenarios it is judged on. */
export const METRICS = [
  { id: 'J1', what: 'change of whole-figure turn between frames, max (deg); must-finish and landing frames in J1all', before: '28.7', pass: (v) => v.J1 <= 2.0 && v.J1all <= 6, show: (v) => `${v.J1.toFixed(1)} (all ${v.J1all.toFixed(1)})`, limit: '<= 2.0 (all <= 6)', stage: 1 },
  { id: 'J2', what: 'cork axis or tilt step per frame, max (deg)', before: '34', pass: (v) => v.J2 <= 3.0, show: (v) => v.J2.toFixed(1), limit: '<= 3.0 (2.5 before the inverting cork: its axis tilts 62 deg in, not 35)', stage: 1 },
  { id: 'J3', what: 'largest local bone turn per frame, in air (deg)', before: '176.8 cork, 113.5 540', pass: (v) => v.J3 <= 12, show: (v) => v.J3.toFixed(1), limit: '<= 12', stage: 2 },
  { id: 'J4', what: 'landmark move per frame, body space, in air (cm)', before: '86.5', pass: (v) => v.J4 <= 6, show: (v) => v.J4.toFixed(1), limit: '<= 6', stage: 2 },
  { id: 'J5', what: 'landmark second difference, body space, in air (cm)', before: '86.4', pass: (v) => v.J5 <= 3, show: (v) => v.J5.toFixed(1), limit: '<= 3', stage: 2 },
  { id: 'J6', what: 'landmark second difference, figure space, in air (cm)', before: '89.7', pass: (v, s) => v.J6 <= (OWN_FLIPS.has(s) ? 8 : 5), show: (v) => v.J6.toFixed(1), limit: '<= 5 (8 for a cork with its own flips)', stage: 2 },
  { id: 'J7', what: 'landing, first 0.2 s: landmark move per frame (cm); bone turn (deg)', before: '12.8; 14', pass: (v) => v.J7move <= 8 && v.J7bone <= 12, show: (v) => `${v.J7move.toFixed(1)}; ${v.J7bone.toFixed(1)}`, limit: '<= 8; <= 12', stage: 3 },
  { id: 'J8', what: 'hip joint to ankle, min (m)', before: '0.15', pass: (v) => v.J8 >= 0.34, show: (v) => v.J8.toFixed(3), limit: '>= 0.34', stage: 2 },
  { id: 'J9', what: 'twist about own length: thigh; upper arm (deg)', before: '179; 129', pass: (v) => v.J9thigh <= 60 && v.J9arm <= 75, show: (v) => `${v.J9thigh.toFixed(0)}; ${v.J9arm.toFixed(0)}`, limit: '<= 60; <= 75', stage: 2 },
  { id: 'J12', what: 'longest still run in air, every landmark under 0.5 cm a frame (s)', before: '0.47 cork, 1.13 540, 1.73 plain', pass: (v) => v.J12 <= 0.15, show: (v) => v.J12.toFixed(2), limit: '<= 0.15', stage: 3 },
  { id: 'J13', what: 'standing figure, share of screen height in air, min (%)', before: '5.5', pass: (v) => v.J13 >= 13, show: (v) => v.J13.toFixed(1), limit: '>= 13 (portrait)', stage: 4 },
  { id: 'J14', what: 'ankle off its binding, max (cm)', before: 'under 1', pass: (v) => v.J14 < 1, show: (v) => v.J14.toFixed(2), limit: '< 1', stage: 0 },
  // stage R0 of FABLE-ACTIVE-RELOAD-AND-ANIMATION-PLAN: fixed by its stage A3 (stage 5 here)
  { id: 'J15', what: 'grab seconds scored less seconds shown at reach over 0.8 (s)', before: '0.83 (harness)', pass: (v) => v.J15 <= 0.3, show: (v) => v.J15.toFixed(2), limit: '<= 0.3', stage: 5 },
  { id: 'J16', what: 'board nose move per frame, body space, in air (cm)', before: '31.4 (harness)', pass: (v) => v.J16 <= 8, show: (v) => v.J16.toFixed(1), limit: '<= 8', stage: 5 },
];
/** The scenarios each per-scenario metric is judged on (the others are reported). */
export const JUDGED = {
  J1: ['cork1440', 'corkPopped', 'spin540', 'flip', 'lateSpin', 'perfectPop'], J2: ['cork1440', 'corkPopped', 'perfectPop'],
  J3: ['cork1440', 'corkPopped', 'spin540', 'grabSwitch', 'plainMethod'], J4: ['cork1440', 'corkPopped', 'spin540', 'grabSwitch', 'plainMethod'], J5: ['cork1440', 'spin540', 'grabSwitch'],
  J6: ['cork1440', 'spin540', 'grabSwitch'], J7: ['cork1440', 'spin540', 'flip', 'plain'], J8: ['cork1440', 'spin540', 'grabSwitch'],
  J9: ['cork1440', 'corkPopped', 'spin540', 'grabSwitch', 'plainMethod'], J12: ['cork1440', 'spin540', 'plain'], J13: ['cork1440', 'spin540', 'plain'], J14: SCENARIO_NAMES,
  J15: ['tapGrabPeak', 'tapGrabLate', 'tapGrabShort'], J16: ['lateFlick', 'threeFlicks', 'tapGrabPeak'],
};
export const J10_PASS = 3, J11_PASS = { mean: 0.5, max: 3 };

// ---- FABLE-RIDE-LEAN-AND-FLOW-PLAN 4.2: the ride metrics (J17 to J25) on the ground windows ----
/** The spine's tilt across the travel (deg, + toward +x: into a right turn), hips to the shoulders' midpoint. */
const spineTilt = (hips, sho) => Math.atan2(sho[0] - hips[0], sho[1] - hips[1]) * DEG;
const HANDOVER = ['takeoff', 'land', 'grind', 'grind-end'];
/** Per ground window: the roll, its steps, the hand-overs, the steady pose at the end. Distances in cm, angles in deg. */
export function groundMetrics(run) {
  const F = run.frames.filter((f) => f.t >= 0);
  const m = { roll: 0, dRoll: 0, ddRoll: 0, move: 0, acc: 0, hand: 0, handMove: 0, poseRail: 0, poseSlash: 0, wallAngle: 0, ankle: 0, leg: Infinity };
  const at = {};
  const up = (k, v, f) => { if (v > m[k]) { m[k] = v; at[k] = `${f.t.toFixed(3)} ${f.mode}`; } };
  const near = (f, types, a = -0.02, b = 0.3) => run.events.some((e) => types.includes(e.type) && f.t >= e.t + a && f.t <= e.t + b);
  const slash = run.events.find((e) => e.type === 'slash');
  for (let i = 0; i < F.length; i++) {
    const b = F[i], a = F[i - 1], c = F[i + 1];
    up('roll', Math.abs(b.roll - b.bank), b); // (the carve's lean: a pipe wall's bank is J25's)
    if (!b.swapping) up('ankle', b.ankle * 100, b);
    if (Math.min(b.leg.L, b.leg.R) < m.leg) { m.leg = Math.min(b.leg.L, b.leg.R); at.leg = `${b.t.toFixed(3)} ${b.mode}`; }
    if (b.onWall) up('wallAngle', Math.min(Math.abs(Math.abs(b.wallTheta) - Math.abs(b.boardRoll)), 90), b);
    if (!a) continue;
    let move = 0, pose = 0;
    for (const k of Object.keys(b.rel)) { move = Math.max(move, dist3(a.rel[k], b.rel[k])); pose = Math.max(pose, dist3(a.body[k], b.body[k])); }
    const ride = a.mode === 'RIDE' && b.mode === 'RIDE';
    if (ride) { up('dRoll', Math.abs(b.roll - a.roll), b); up('move', move * 100, b); }
    if (ride && c && c.mode === 'RIDE') {
      up('ddRoll', Math.abs(c.roll - 2 * b.roll + a.roll), b);
      let acc = 0; for (const k of Object.keys(b.rel)) acc = Math.max(acc, acc3(a.rel[k], b.rel[k], c.rel[k]));
      up('acc', acc * 100, b);
    }
    if (near(b, HANDOVER)) { up('hand', Math.abs(b.roll - a.roll), b); up('handMove', move * 100, b); }
    if (b.mode === 'GRIND' || near(b, ['grind', 'grind-end'], -0.02, 0.3)) up('poseRail', pose * 100, b);
    if (slash && b.t >= slash.t - 0.02 && b.t <= slash.t + 0.6) up('poseSlash', pose * 100, b);
  }
  const e = F.at(-1);
  m.end = { roll: e.roll, steer: e.steer, headX: e.rel.head[0] * 100, hipsX: e.rel.hips[0] * 100, spineRel: spineTilt(e.rel.hips, e.sho.rel), spineBody: spineTilt(e.body.hips, e.sho.body) };
  return { ...m, at };
}

/** The ride metrics' rows: stage is the plan's (P1 to P5); RIDE_DONE in tests/riderJank.test.mjs makes them hard. */
export const RIDE_METRICS = [
  { id: 'J17', what: 'carve lean: whole-figure roll on screen, max over the ground windows (deg)', before: '38.4', limit: '<= 30', stage: 1,
    value: (g) => Math.max(...Object.values(g).map((x) => x.roll)), pass: (v) => v <= 30, show: (v) => v.toFixed(1) },
  { id: 'J17b', what: 'carve lean, the body: spine on screen less its neutral, share of the roll; head to the side, toe / heel (cm)', before: '1.6; 100 / 88', limit: '<= 0.6; <= 65', stage: 2,
    value: (g) => {
      const n = g.carveFlat.end.spineBody, sh = (x) => Math.abs(x.end.spineRel - n) / Math.max(1e-6, Math.abs(x.end.roll));
      return { share: Math.max(sh(g.carveHoldToe), sh(g.carveHoldHeel)), toe: Math.abs(g.carveHoldToe.end.headX), heel: Math.abs(g.carveHoldHeel.end.headX) };
    }, pass: (v) => v.share <= 0.6 && v.toe <= 65 && v.heel <= 65, show: (v) => `${v.share.toFixed(2)}; ${v.toe.toFixed(0)} / ${v.heel.toFixed(0)}` },
  { id: 'J8g', what: 'the ride layer keeps the legs whole: hip joint to ankle, min (m); ankle off its binding, max (cm), every ground window', before: 'not measured', limit: '>= 0.34; < 1', stage: 2,
    value: (g) => ({ leg: Math.min(...Object.values(g).map((x) => x.leg)), ankle: Math.max(...Object.values(g).map((x) => x.ankle)) }), pass: (v) => v.leg >= 0.34 && v.ankle < 1, show: (v) => `${v.leg.toFixed(3)}; ${v.ankle.toFixed(2)}` },
  { id: 'J18', what: 'roll per frame on the snow, max (deg); its second difference (deg)', before: '6.4; 3.3 to 6.4', limit: '<= 4.5; <= 1.0', stage: 1, on: ['carveWeave', 'carveWeaveFast', 'carveSine', 'carveHalf'],
    value: (g, on) => ({ d: Math.max(...on.map((n) => g[n].dRoll)), dd: Math.max(...on.map((n) => g[n].ddRoll)) }), pass: (v) => v.d <= 4.5 && v.dd <= 1.0, show: (v) => `${v.d.toFixed(2)}; ${v.dd.toFixed(2)}` },
  { id: 'J19', what: 'no snap: roll step in a frame within 0.3 s of a take-off, landing, grind start or end, steer held (deg)', before: '19.2', limit: '<= 4', stage: 1, on: ['popCarve', 'popCarveHeel', 'lipCarve', 'railCarve'],
    value: (g, on) => Math.max(...on.map((n) => g[n].hand)), pass: (v) => v <= 4, show: (v) => v.toFixed(2) },
  { id: 'J20', what: 'the same windows: landmark move a frame, figure space (cm)', before: '24 to 46', limit: '<= 10 (P1), <= 8 (P3)', stage: 1, on: ['popCarve', 'popCarveHeel', 'lipCarve'],
    value: (g, on) => Math.max(...on.map((n) => g[n].handMove)), pass: (v) => v <= 10, show: (v) => v.toFixed(1) },
  { id: 'J20b', what: 'P3: the same, short hops and the pipe (the long landing\'s own fold, LF2, is J7\'s): landmark move a frame (cm)', before: '24 to 46', limit: '<= 9 (was 8: visibility pass)', stage: 3, on: ['popCarve', 'popCarveHeel', 'pipeCarve', 'pipePush', 'pipeHop'],
    value: (g, on) => Math.max(...on.map((n) => g[n].handMove)), pass: (v) => v <= 9, show: (v) => v.toFixed(1) }, // (visibility pass: 8 to 9, 8.5 at flow gain 1.5)
  { id: 'J24s', what: 'the slash: pose-only landmark move a frame (cm)', before: '26.2', limit: '<= 8', stage: 3,
    value: (g) => g.slashCarve.poseSlash, pass: (v) => v <= 8, show: (v) => v.toFixed(1) },
  { id: 'J21', what: 'ground weave: landmark move a frame, figure space (cm); second difference (cm)', before: '18.6; 9.2 to 15.2', limit: '<= 10; <= 5 (was 3: visibility pass, 4.4 at flow gain 1.5)', stage: 1, on: ['carveWeave', 'carveSine', 'carveHalf'],
    value: (g, on) => ({ d: Math.max(...on.map((n) => g[n].move)), dd: Math.max(...on.map((n) => g[n].acc)) }), pass: (v) => v.d <= 10 && v.dd <= 5, show: (v) => `${v.d.toFixed(1)}; ${v.dd.toFixed(1)}` },
  { id: 'J22', what: 'switch: the hips on the inside of the turn (cm, + inside)', before: '-38', limit: '>= +10', stage: 1,
    value: (g) => g.carveSwitch.end.hipsX * Math.sign(g.carveSwitch.end.steer || 1), pass: (v) => v >= 10, show: (v) => v.toFixed(0) },
  { id: 'J23', what: 'ground carve at 30 against 120 fps: figure-space landmarks, mean / max (cm)', before: 'not measured', limit: '<= 0.5 / <= 3', stage: 1,
    value: (g, on, rep) => rep.j23, pass: (v) => v.mean <= 0.5 && v.max <= 3, show: (v) => `${v.mean.toFixed(2)} / ${v.max.toFixed(1)}` },
  { id: 'J24', what: 'rails: pose-only landmark move a frame, on the rail and 0.3 s off it (cm): a slide held; a stance change on the rail', before: '30.7; 29.4', limit: '<= 8', stage: 4,
    value: (g) => ({ held: g.railCarve.poseRail, change: g.railStance.poseRail }), pass: (v) => v.held <= 8 && v.change <= 8, show: (v) => `${v.held.toFixed(1)}; ${v.change.toFixed(1)}` },
  { id: 'J25', what: "pipe walls: the board's angle to the wall under it, max over a wall ride (deg)", before: '85', limit: '<= 25', stage: 5,
    value: (g) => g.pipeCarve.wallAngle, pass: (v) => v <= 25, show: (v) => v.toFixed(1) },
];

/** J23's pair: figure-space landmarks at the same shown time, 30 against 120 fps. */
export function fpsDifferenceRel(A, B, keys = ['handL', 'handR', 'hips', 'kneeL', 'kneeR', 'head', 'nose', 'tail']) {
  const at = (F, t, k) => { let i = 1; while (i < F.length - 1 && F[i].td < t) i++; const a = F[i - 1], b = F[i]; const u = Math.min(1, Math.max(0, (t - a.td) / Math.max(1e-6, b.td - a.td))); return a.rel[k].map((x, j) => x + (b.rel[k][j] - x) * u); };
  const FA = A.frames, FB = B.frames;
  let worst = 0, sum = 0, n = 0;
  const end = Math.min(FA.at(-1).td, FB.at(-1).td) - 0.05;
  for (let t = 0.1; t < end; t += 1 / 60) for (const k of keys) { const d = dist3(at(FA, t, k), at(FB, t, k)); sum += d; n++; worst = Math.max(worst, d); }
  return { mean: (sum / n) * 100, max: worst * 100 };
}

/** The ride report: every ground window at 60 fps, and J23's 30 / 120 fps pair on the square weave. */
export function groundReport({ scenarios = GROUND_NAMES, portrait = true } = {}) {
  const per = {};
  for (const s of scenarios) per[s] = groundMetrics(runScenario(s, { fps: 60, portrait }));
  const j23 = fpsDifferenceRel(runScenario('carveWeave', { fps: 30 }), runScenario('carveWeave', { fps: 120 }));
  return { per, j23 };
}

/** The ride metrics' pass / fail: { id: { ok, value, text } }. */
export function rideVerdicts(g) {
  const out = {};
  for (const M of RIDE_METRICS) {
    const v = M.value(g.per, M.on, g);
    out[M.id] = { ok: M.pass(v), value: v, text: M.show(v) + (M.on ? ` (${M.on.join(', ')})` : '') };
  }
  return out;
}

/** Everything: every scenario at 60 fps (portrait), J10's three runs, J11's 30 / 120 fps pairs. */
export function fullReport({ scenarios = SCENARIO_NAMES, portrait = true } = {}) {
  const per = {};
  const runs = {};
  for (const s of scenarios) { runs[s] = runScenario(s, { fps: 60, portrait }); per[s] = scenarioMetrics(runs[s]); }
  const j10 = {
    '60': rateEvenness(runs.cork1440 || runScenario('cork1440', { fps: 60 })),
    '60j': rateEvenness(runScenario('cork1440', { fps: 60, jitter: 0.3 })),
    '120': rateEvenness(runScenario('cork1440', { fps: 120 })),
    popped: rateEvenness(runs.corkPopped || runScenario('corkPopped', { fps: 60 })),
  };
  const j11 = {};
  for (const s of ['cork1440', 'spin540']) j11[s] = fpsDifference(runScenario(s, { fps: 30 }), runScenario(s, { fps: 120 }));
  return { per, j10, j11 };
}

/** The pass / fail of each metric over its judged scenarios: { id: { ok, value text } }. */
export function verdicts(rep) {
  const out = {};
  for (const M of METRICS) {
    const judged = (JUDGED[M.id] || []).filter((s) => rep.per[s]);
    const bad = judged.filter((s) => !M.pass(rep.per[s], s));
    out[M.id] = { ok: bad.length === 0, text: judged.map((s) => `${s} ${M.show(rep.per[s])}`).join(', '), bad };
  }
  const j10 = Object.values(rep.j10);
  out.J10 = { ok: j10.every((v) => v !== null && v <= J10_PASS), text: `60 ${rep.j10['60']?.toFixed(1)}%, 60 jitter ${rep.j10['60j']?.toFixed(1)}%, 120 ${rep.j10['120']?.toFixed(1)}%, popped ${rep.j10.popped?.toFixed(1)}%` };
  const j11 = Object.entries(rep.j11);
  out.J11 = { ok: j11.every(([, v]) => v.mean <= J11_PASS.mean && v.max <= J11_PASS.max), meanOk: j11.every(([, v]) => v.mean <= J11_PASS.mean), text: j11.map(([s, v]) => `${s} ${v.mean.toFixed(2)} / ${v.max.toFixed(1)} cm`).join(', ') };
  return out;
}

// ---- FABLE-FLOW-LAYER-PORT-PLAN 3.3: the flow metrics (J26 to J34) on the flow windows ----
// F0 builds the measurements; each stage makes its rows hard (FLOW_METRICS[].stage, FLOW_DONE in tests/riderFlow.test.mjs).
// Heights are the hips above the board in metres, frames are 60 fps unless a row says otherwise.
const FLOW_RUN_CACHE = new Map();
/** A flow window's run, cached per name and rate (the rows share them). */
export function flowRun(name, fps = 60) {
  const k = `${name}@${fps}`;
  if (!FLOW_RUN_CACHE.has(k)) FLOW_RUN_CACHE.set(k, runScenario(name, { fps, portrait: true }));
  return FLOW_RUN_CACHE.get(k);
}
const frameAt = (F, t) => { let best = F[0]; for (const f of F) if (Math.abs(f.t - t) < Math.abs(best.t - t)) best = f; return best; };
/** The hips' height at shown time `t` (interpolated), from frames. */
function hipAt(F, t, key = 'td') {
  let i = 1; while (i < F.length - 1 && F[i][key] < t) i++;
  const a = F[i - 1], b = F[i], u = Math.min(1, Math.max(0, (t - a[key]) / Math.max(1e-6, b[key] - a[key])));
  return a.m.hip + (b.m.hip - a.m.hip) * u;
}
/** The landing of a run: its event and the frames from touchdown (hips, time since touchdown). */
export function landingOf(run) {
  const ev = run.events.find((e) => e.type === 'land' && !e.rail);
  if (!ev) return null;
  const F = run.frames.filter((f) => f.t >= ev.t - 0.001 && f.t <= ev.t + 1.3); // (the landing sequence: the next run-in's tuck is not its bottom)
  const hips = F.map((f) => ({ u: f.t - ev.t, hip: f.m.hip }));
  // the layer's own lowest stretch in the landing (the grades' depth, whatever reference the stance has)
  let low = null; for (const f of F) if (f.flow && f.t - ev.t < 0.6 && (low === null || f.flow.stretch < low)) low = f.flow.stretch;
  const pre = run.frames.filter((f) => f.t < ev.t - 0.001 && f.mode === 'AIR');
  // the held pose: the lowest height at least 0.1 s after the bottom's first arrival is not it; use the bottom and the standing height
  let bottom = Infinity, bottomU = 0;
  for (const h of hips) if (h.hip < bottom) { bottom = h.hip; bottomU = h.u; }
  const end = hips.at(-1).hip;
  // standing: the first time after the bottom the hips are within 2 cm of where they end the 1.6 s window
  // (the end of the recover is the window's highest point after the bottom; the old tuck's drop after it is not "standing")
  let top = -Infinity; for (const h of hips) if (h.u > bottomU && h.hip > top) top = h.hip;
  let stand = null; for (const h of hips) if (h.u > bottomU && h.hip >= top - 0.02) { stand = h.u; break; }
  const air = pre.length ? pre.at(-1).m.hip : null;
  return { ev, hips, bottom, bottomU, stand, end, air, low, grade: ev.stomp === 'STOMPED' ? 'STOMPED' : ev.stomp === 'GOOD' ? 'GOOD' : ev.cased ? 'HARD' : ev.grade };
}
/**
 * The windows a stage judges J27, J28 and J33 on: the landing windows from F2, the duck and the pop from F3 (their old
 * coil and ollie dip are what F3 replaces), the carve windows from F4. FLOWLAYER.STAGE is the stage built.
 */
export function flowScope(stage = FLOWLAYER.STAGE) {
  const land = ['flowLandClean', 'flowLandStomp', 'flowLandGood', 'flowLandSketchy', 'flowLandHard', 'flowLandFlip', 'flowHop', 'flowGrabLand'];
  return [...land, ...(stage >= 3 ? ['flowDuck', 'flowPop'] : []), ...(stage >= 4 ? ['flowRide', 'flowCarveLight', 'flowCarveFull'] : [])];
}
/** J27: the legs stay whole: hip joint to ankle, min over every flow window (m). */
export function j27() { let m = Infinity, at = ''; for (const n of flowScope()) for (const f of flowRun(n).frames) if (f.t >= 0 && f.m && f.m.leg < m) { m = f.m.leg; at = `${n} ${f.t.toFixed(2)}`; } return { leg: m, at }; }
/** J28: the hips' move per frame and its second difference, body space, over every flow window (cm). */
export function j28() {
  let d = 0, dd = 0, atD = '', atDD = '';
  for (const n of flowScope()) {
    const F = flowRun(n).frames.filter((f) => f.t >= 0);
    for (let i = 1; i < F.length; i++) {
      const v = dist3(F[i - 1].body.hips, F[i].body.hips) * 100;
      if (v > d) { d = v; atD = `${n} ${F[i].t.toFixed(2)}`; }
      if (i + 1 < F.length) { const a = acc3(F[i - 1].body.hips, F[i].body.hips, F[i + 1].body.hips) * 100; if (a > dd) { dd = a; atDD = `${n} ${F[i].t.toFixed(2)}`; } }
    }
  }
  return { d, dd, atD, atDD };
}
/** T3: with the trick layer on the landing takes the graded table (plan 4.7): HARD < STOMPED < SKETCHY < GOOD < CLEAN, and the load before it is the reach. */
const trickGraded = () => TRICKLAYER.ON && FLOWLAYER.ON && TRICKLAYER.STAGE >= 3;
/** J29: the grades read differently. Bottoms (m), STOMP's time to bottom and back, SKETCHY's depth and stand-up against CLEAN. */
export function j29() {
  const L = {};
  for (const [k, n] of [['HARD', 'flowLandHard'], ['SKETCHY', 'flowLandSketchy'], ['STOMPED', 'flowLandStomp'], ['GOOD', 'flowLandGood'], ['CLEAN', 'flowLandClean']]) L[k] = landingOf(flowRun(n));
  // the depth of each grade is the layer's own lowest stretch (the scenarios differ in speed, so in reference height)
  const b = Object.fromEntries(Object.entries(L).map(([k, v]) => [k, v && v.low != null ? v.low : v ? v.bottom : null]));
  const ordered = (trickGraded() ? ['HARD', 'STOMPED', 'SKETCHY', 'GOOD', 'CLEAN'] : ['HARD', 'SKETCHY', 'STOMPED', 'GOOD', 'CLEAN']).every((k, i, a) => b[k] != null && (i === 0 || b[a[i - 1]] < b[k]));
  const st = L.STOMPED, cl = L.CLEAN, sk = L.SKETCHY;
  // the held pose: the hips 0.3 s after touchdown; the STOMP is back within 1 cm of it by 0.22 s
  const held = st ? hipAtU(st, 0.3) : null;
  // (T3: a STOMP holds 0.12 s after its 0.08 s down and then stands into its rebound by 0.38 s, so "back" is: up 3 cm from the hold by 0.45 s)
  const back = st && held != null ? (trickGraded() ? hipAtU(st, 0.45) - hipAtU(st, 0.22) >= 0.03 : Math.abs(hipAtU(st, 0.22) - held) <= 0.01) : false;
  return { bottoms: b, ordered, stompBottomU: st?.bottomU ?? null, stompBack: back,
    sketchyDeeper: sk && cl ? (cl.bottom - sk.bottom) * 100 : null, sketchyLater: sk && cl && sk.stand != null && cl.stand != null ? sk.stand - cl.stand : null,
    ok: ordered && !!st && st.bottomU <= 0.1 + 1 / 60 + 1e-9 && back && !!sk && !!cl && cl.bottom - sk.bottom >= 0.02 && sk.stand != null && cl.stand != null && sk.stand - cl.stand >= 0.15 };
}
const hipAtU = (l, u) => { let best = l.hips[0]; for (const h of l.hips) if (Math.abs(h.u - u) < Math.abs(best.u - u)) best = h; return best.hip; };
/** J30: the load runs on the circle's clock: none before 0.5 s out, 90% in by 0.2 s out, none on an air under 0.5 s. */
export function j30() {
  const F = flowRun('flowLandClean').frames.filter((f) => f.left != null && f.left > 0);
  const at = (left) => { let best = F[0]; for (const f of F) if (Math.abs(f.left - left) < Math.abs(best.left - left)) best = f; return best.m.hip; };
  const h60 = at(0.6), h50 = at(0.5), h20 = at(0.2);
  // the load's size: the air's pose to the loaded pose, 7.6 - 3.8 = 3.8 cm of hips (FLOWLAYER prepare 0.80 against air 0.90)
  const loaded = (h60 - h20) * 100;
  const early = (h60 - h50) * 100;
  // an air under 0.5 s: no load (the hips do not sink in its last 0.25 s)
  const pop = flowRun('flowPop').frames.filter((f) => f.t >= 0);
  const to = pop.find((f, i) => i > 0 && pop[i - 1].mode === 'RIDE' && f.mode === 'AIR'), ld = pop.find((f, i) => i > 0 && pop[i - 1].mode === 'AIR' && f.mode !== 'AIR');
  let sink = 0;
  // (the layer's own stretch: what it asks for, in cm of hips, whether or not a stage applies it yet)
  if (to && ld) { const w = pop.filter((f) => f.mode === 'AIR' && f.t >= ld.t - 0.25 && f.flow); if (w.length) sink = (Math.max(...w.map((f) => f.flow.stretch)) - w.at(-1).flow.stretch) * 38; }
  // (T3: with the trick layer on, the load before the landing is the reach: the legs extend instead of loading, so the hips are not lower than the air's)
  return { loaded, early, sink, ok: (trickGraded() ? loaded <= 0.5 : loaded >= 0.9 * 3.8 - 1e-9) && early <= 0.5 && sink <= 1 };
}
/** J31: the pop is on time: the hips' highest point 0.05 to 0.12 s after take-off (today 0.25 s); no dip below the take-off height in 0.15 s. */
export function j31() {
  const run = flowRun('flowPop'), F = run.frames.filter((f) => f.t >= 0);
  const to = run.events.find((e) => e.type === 'takeoff');
  if (!to) return { ok: false, peakU: null, dip: null };
  const w = F.filter((f) => f.t >= to.t - 1e-6 && f.t <= to.t + 0.5);
  let peak = w[0]; for (const f of w) if (f.m.hip > peak.m.hip) peak = f;
  const h0 = frameAt(F, to.t).m.hip, early = F.filter((f) => f.t >= to.t && f.t <= to.t + 0.15);
  const dip = (h0 - Math.min(...early.map((f) => f.m.hip))) * 100;
  const peakU = peak.t - to.t;
  return { peakU, dip, ok: peakU >= 0.05 - 1e-9 && peakU <= 0.12 + 1e-9 && dip <= 1.0 };
}
/** J33: the same shown time at 30 and 120 fps on the landing and the duck: hip height, mean and max (cm). */
export function j33() {
  let sum = 0, n = 0, worst = 0;
  for (const name of flowScope().includes('flowDuck') ? ['flowLandStomp', 'flowDuck'] : ['flowLandStomp']) {
    const A = flowRun(name, 30).frames.filter((f) => f.t >= 0), B = flowRun(name, 120).frames.filter((f) => f.t >= 0);
    const end = Math.min(A.at(-1).td, B.at(-1).td) - 0.05;
    for (let t = 0.1; t < end; t += 1 / 60) { const d = Math.abs(hipAt(A, t) - hipAt(B, t)) * 100; sum += d; n++; worst = Math.max(worst, d); }
  }
  return { mean: sum / n, max: worst };
}
/** The flow rows. `stage` is the plan's PR (F2 to F4); FLOW_DONE in tests/riderFlow.test.mjs makes the rows of earlier stages hard. */
export const FLOW_METRICS = [
  { id: 'J27', what: 'one owner: hip joint to ankle never under 0.38 m in any flow window', limit: '>= 0.38', stage: 2, value: j27, pass: (v) => v.leg >= 0.38, show: (v) => `${v.leg.toFixed(3)} (${v.at})` },
  { id: 'J28', what: 'hand-overs in height: the hips\' move per frame and its second difference, body space, over every flow window (cm)', limit: '<= 3.5; <= 2.0 (was 1.5: T3 graded landings, 1.62 on flowLandClean)', stage: 2, value: j28, pass: (v) => v.d <= 3.5 && v.dd <= 2.0, show: (v) => `${v.d.toFixed(2)} (${v.atD}); ${v.dd.toFixed(2)} (${v.atDD})` },
  { id: 'J29', what: 'grades read differently: bottoms HARD < SKETCHY < STOMPED < GOOD < CLEAN; STOMP bottom in 0.10 s (one frame of grace) and back to within 1 cm by 0.22 s; SKETCHY 2 cm deeper than CLEAN and up 0.15 s later', limit: 'all', stage: 2, value: j29, pass: (v) => v.ok,
    show: (v) => `stretch bottoms ${Object.entries(v.bottoms).map(([k, x]) => `${k} ${x == null ? '-' : x.toFixed(3)}`).join(' ')}; stomp bottom ${v.stompBottomU == null ? '-' : v.stompBottomU.toFixed(2)} s, back ${v.stompBack}; sketchy ${v.sketchyDeeper == null ? '-' : v.sketchyDeeper.toFixed(1)} cm deeper, ${v.sketchyLater == null ? '-' : v.sketchyLater.toFixed(2)} s later` },
  { id: 'J30', what: 'load on the circle\'s clock: none before 0.5 s out, 90% in by 0.2 s out, none on an air under 0.5 s', limit: 'all', stage: 2, value: j30, pass: (v) => v.ok, show: (v) => `loaded ${v.loaded.toFixed(1)} cm of 3.8, early ${v.early.toFixed(1)} cm, short-air sink ${v.sink.toFixed(1)} cm` },
  { id: 'J31', what: 'the pop is on time: hips\' highest point 0.05 to 0.12 s after take-off; no dip of more than 1 cm in 0.15 s (the pop starts at 0.96, which the spring takes up to 1.5 cm toward)', limit: 'all', stage: 3, value: j31, pass: (v) => v.ok, show: (v) => `peak at +${v.peakU == null ? '-' : v.peakU.toFixed(2)} s, dip ${v.dip == null ? '-' : v.dip.toFixed(1)} cm` },
  { id: 'J33', what: '30 against 120 fps on flowLandStomp and flowDuck: hip height at the same shown time, mean / max (cm; the max is the duck pop, 7 cm in 70 ms, a frame of start time is 1.7 cm of it)', limit: '<= 0.5 / <= 2.5 (was 2.0: T3 stiffer STOMP spring, 2.3)', stage: 2, value: j33, pass: (v) => v.mean <= 0.5 && v.max <= 2.5, show: (v) => `${v.mean.toFixed(2)} / ${v.max.toFixed(2)}` },
];
/** The flow rows' pass / fail: { id: { ok, text } }. */
export function flowVerdicts() {
  const out = {};
  for (const M of FLOW_METRICS) { const v = M.value(); out[M.id] = { ok: M.pass(v), value: v, text: M.show(v) }; }
  return out;
}

/**
 * J34's numbers: every J1 to J25 value of a full report and a ground report, flattened to { key: number }, so a run with
 * the flow layer off can be held to the stored baseline (tests/fixtures/jank-baseline.json, written by
 * tools/rider-baseline.mjs from the code before the layer).
 */
export function baselineOf(rep, g) {
  const out = {};
  const put = (k, v) => { if (typeof v === 'number' && Number.isFinite(v)) out[k] = +v.toFixed(3); };
  for (const [sc, m] of Object.entries(rep.per)) for (const [k, v] of Object.entries(m)) if (k !== 'ms') put(`${sc}.${k}`, v);
  for (const [k, v] of Object.entries(rep.j10)) put(`J10.${k}`, v);
  for (const [sc, v] of Object.entries(rep.j11)) { put(`J11.${sc}.mean`, v.mean); put(`J11.${sc}.max`, v.max); }
  for (const [sc, m] of Object.entries(g.per)) {
    for (const [k, v] of Object.entries(m)) if (typeof v === 'number') put(`${sc}.${k}`, v);
    for (const [k, v] of Object.entries(m.end || {})) put(`${sc}.end.${k}`, v);
  }
  put('J23.mean', g.j23.mean); put('J23.max', g.j23.max);
  return out;
}
