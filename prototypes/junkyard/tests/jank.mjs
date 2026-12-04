// The rider jank report's engine (FABLE-ANIM-ASSESSMENT.md, stage 0): runs the real simulation, the displayed
// rider frame (src/render/riderFrame.js: interpolation, hang time, hit pause, the animator, the trick rotation)
// and the chase camera headlessly by repeating what game.frame() does, on scripted airs, and measures the 14
// smoothness metrics J1 to J14. Used by tests/riderJank.test.mjs and tools/rider-jank.mjs.
import * as THREE from 'three';
import { createRider, popZoneAt } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { SPAWN } from '../src/park/zones.js';
import { createFixedStep } from '../src/sim/loop.js';
import { createRiderFrame, snapRider, hangOf, PIVOT_Y, LEAN_ROLL } from '../src/render/riderFrame.js';
import { createChaseCamera } from '../src/render/camera.js';
import { riderWorld, mountWorld, ankleWorld, qmul, qaxis, qrot } from '../src/vendor/apex/ik.js';
import { ANKLE_HEIGHT } from '../src/vendor/apex/vehicleRigs.js';
import { TOY_REST } from '../src/vendor/apex/rig.js';
import { FEEL, SIM, CAMERA } from '../src/config.js';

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
};
export const SCENARIO_NAMES = Object.keys(SCENARIOS);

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
export function runScenario(name, { fps = 60, jitter = 0, portrait = true, keep = false } = {}) {
  const sc = SCENARIOS[name];
  if (!sc) throw new Error(`no scenario ${name}`);
  const realRandom = Math.random;
  Math.random = seeded(777); // the camera's shake seed
  try {
    const r = createRider({ spawn: SPAWN });
    const ap = createAutopilot({ line: 'main', railPops: true, tricks: false, pops: sc.pop ? (rr) => rr.mode !== 'AIR' && !!popZoneAt(rr.x, rr.z) : null });
    const rf = createRiderFrame();
    const anim = rf.anim, pose = anim.pose, L = pose.L;
    const W = portrait ? 390 : 844, H = portrait ? 844 : 390;
    const cam = new THREE.PerspectiveCamera(portrait ? CAMERA.FOV_PORTRAIT : CAMERA.FOV_LANDSCAPE, W / H, CAMERA.NEAR, CAMERA.FAR);
    const chase = createChaseCamera(cam);
    let prev = null, seen = 0, t0 = null, landT = null, railEnd = null, done = false, hitPause = 0, hitAtLip = false;
    const events = [];
    const loop = createFixedStep({ dt: SIM.DT, maxSteps: SIM.MAX_STEPS_PER_FRAME, step: (dt) => {
      prev = snapRider(r);
      const inp = ap.input(r);
      if (sc.tier != null && r.mode !== 'AIR') r.pendingSet = { tier: sc.tier };
      if (t0 !== null && !sc.rail && r.mode === 'AIR' && landT === null) Object.assign(inp, sc.script(r.time - t0));
      r.step(dt, inp);
    } });
    const rand = seeded(12345);
    const frames = [], pre = [];
    const v = new THREE.Vector3(), qPiv = new THREE.Quaternion(), qHold = new THREE.Quaternion(), qLean = new THREE.Quaternion();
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
        if (t0 === null) {
          if (sc.from && e.type === 'takeoff' && e.from === sc.from) t0 = r.time;
          if (sc.pop && e.type === 'takeoff' && (e.kind === 'perfect-pop' || e.kind === 'pop') && r.landing && r.landing.time > 1.5) t0 = r.time;
          if (sc.rail && e.type === 'grind' && r.grind && r.grind.kind === 'rail') t0 = r.time;
        } else if (landT === null) {
          if (sc.rail && e.type === 'grind-end') railEnd = r.time;
          if (e.type === 'land' && (!sc.rail || railEnd !== null)) landT = r.time;
        }
        if (t0 !== null) events.push({ t: +(r.time - t0).toFixed(3), type: e.type, name: e.name, kind: e.kind, grade: e.grade, from: e.from, ...(e.type === 'land' && e.tricks ? { grabS: e.tricks.filter((k) => k.family === 'grab').reduce((a, k) => a + (k.time || 0), 0) } : {}) });
      }
      const adt = held ? dt * 0.05 : Math.min(dt, 0.1) * hang;
      const c0 = performance.now();
      const out = rf.frame({ dt, adt, alpha, prev, now: snapRider(r), rider: r, zone: !!popZoneAt(r.x, r.z), portrait });
      ms += performance.now() - c0; msN++;
      const p = out.p;
      chase.update({ ...r, ...out.cam, heading: out.cam.yaw, speedNow: r.speedNow }, dt, { portrait });
      if (landT !== null && r.time > landT + 0.8) done = true;
      // frames before the window: keep the last 0.6 s (the rail window starts before the grind)
      const tDisp = r.time - (1 - alpha) * SIM.DT;
      // the view's chain: holder (position, heading, squash) > pivot (PIVOT_Y, out.q) > body > lean > bones
      qPiv.fromArray(out.q);
      qHold.setFromAxisAngle(Y, -out.viewYaw);
      qLean.setFromAxisAngle(Z, -p.lean * (LEAN_ROLL + FEEL.EDGE_ROLL));
      const sq = out.squash;
      cam.updateMatrixWorld();
      const body = {}, rel = {}, scr = {};
      const put = (k) => {
        body[k] = [P[0], P[1], P[2]];
        v.set(P[0], P[1], P[2]).applyQuaternion(qLean); v.y -= PIVOT_Y; v.applyQuaternion(qPiv); v.y += PIVOT_Y;
        v.x *= 1 + sq * 0.5; v.y *= 1 - sq; v.z *= 1 + sq * 0.5;
        rel[k] = [v.x, v.y, v.z];
        v.applyQuaternion(qHold); v.x += p.x; v.y += p.y; v.z += -p.z;
        v.project(cam);
        scr[k] = [(v.x * 0.5 + 0.5) * W, (1 - (v.y * 0.5 + 0.5)) * H];
      };
      for (const b of LANDMARKS) { riderWorld(pose, b, P, Q); put(b); }
      mountWorld(pose, 'noseTip', P, Q); put('nose');
      mountWorld(pose, 'tailTip', P, Q); put('tail');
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
      const f = {
        wall, dt, adt, rt: r.time, rtd: tDisp, t: r.time - (t0 ?? r.time), td: tDisp - (t0 ?? r.time), mode: r.mode, alpha, hang, held,
        yaw: tr.yaw, pitch: tr.pitch, tilt: tr.tilt, cork: out.tp ? out.tp.corkC : tr.tilt, forced: out.tp ? !!out.tp.forced : false,
        omega: out.tp ? out.tp.omega : null, active: tr.active, grab: tr.grab, gb: tr.grabBlend,
        q: Array.from(pose.q), qPiv: out.q.slice(), body, rel, scr, stand, leg, twist, ankle,
        rL: anim.grabState ? anim.grabState.hands.L.r.x : 0, rR: anim.grabState ? anim.grabState.hands.R.r.x : 0, gname: anim.grabState ? anim.grabState.name : null,
        clips: anim.clips(), camDist: Math.hypot(cam.position.x - p.x, cam.position.y - (p.y + 0.8), cam.position.z + p.z), fov: cam.fov,
      };
      if (keep) {
        f.view = { x: p.x, y: p.y, z: p.z, yaw: out.viewYaw, lean: p.lean, trickQ: out.q.slice(), switch: r.switch, squash: sq, t: Array.from(pose.t) };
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
    up('J14', f.ankle * 100, f);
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

/** The metric table: id, what, before (the assessment's numbers), pass test, and which scenarios it is judged on. */
export const METRICS = [
  { id: 'J1', what: 'change of whole-figure turn between frames, max (deg); must-finish and landing frames in J1all', before: '28.7', pass: (v) => v.J1 <= 2.0 && v.J1all <= 6, show: (v) => `${v.J1.toFixed(1)} (all ${v.J1all.toFixed(1)})`, limit: '<= 2.0 (all <= 6)', stage: 1 },
  { id: 'J2', what: 'cork axis or tilt step per frame, max (deg)', before: '34', pass: (v) => v.J2 <= 2.5, show: (v) => v.J2.toFixed(1), limit: '<= 2.5', stage: 1 },
  { id: 'J3', what: 'largest local bone turn per frame, in air (deg)', before: '176.8 cork, 113.5 540', pass: (v) => v.J3 <= 12, show: (v) => v.J3.toFixed(1), limit: '<= 12', stage: 2 },
  { id: 'J4', what: 'landmark move per frame, body space, in air (cm)', before: '86.5', pass: (v) => v.J4 <= 6, show: (v) => v.J4.toFixed(1), limit: '<= 6', stage: 2 },
  { id: 'J5', what: 'landmark second difference, body space, in air (cm)', before: '86.4', pass: (v) => v.J5 <= 3, show: (v) => v.J5.toFixed(1), limit: '<= 3', stage: 2 },
  { id: 'J6', what: 'landmark second difference, figure space, in air (cm)', before: '89.7', pass: (v) => v.J6 <= 5, show: (v) => v.J6.toFixed(1), limit: '<= 5', stage: 2 },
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
    const bad = judged.filter((s) => !M.pass(rep.per[s]));
    out[M.id] = { ok: bad.length === 0, text: judged.map((s) => `${s} ${M.show(rep.per[s])}`).join(', '), bad };
  }
  const j10 = Object.values(rep.j10);
  out.J10 = { ok: j10.every((v) => v !== null && v <= J10_PASS), text: `60 ${rep.j10['60']?.toFixed(1)}%, 60 jitter ${rep.j10['60j']?.toFixed(1)}%, 120 ${rep.j10['120']?.toFixed(1)}%, popped ${rep.j10.popped?.toFixed(1)}%` };
  const j11 = Object.entries(rep.j11);
  out.J11 = { ok: j11.every(([, v]) => v.mean <= J11_PASS.mean && v.max <= J11_PASS.max), meanOk: j11.every(([, v]) => v.mean <= J11_PASS.mean), text: j11.map(([s, v]) => `${s} ${v.mean.toFixed(2)} / ${v.max.toFixed(1)} cm`).join(', ') };
  return out;
}
