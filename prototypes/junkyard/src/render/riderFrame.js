// One displayed frame of the rider: the part of game.frame() that turns the simulation into what is drawn
// (interpolation between the last two fixed steps, hang time, the landing squash, the slash twist, the animator's
// pose and the whole-figure trick rotation). Pure: no three.js, no DOM, so tools/rider-jank.mjs runs exactly
// what the game runs, in Node.
//
//   const rf = createRiderFrame();
//   rf.event(e)                                   // every rider event, in order
//   const out = rf.frame({ dt, adt, alpha, prev, now, rider, zone, paused, pull, push })  // pull, push: the finger (A1)
//   out.p        interpolated { x, y, z, yaw, lean, steer } (park axes; lean is the simulation's, with the arcs')
//   out.roll     the whole figure's roll (rad, + into a right turn, travel frame): carveLean.js, capped and springed
//   out.carve    the carve signal (carveLean.js: roll, edge, lead, body, rate, load)
//   out.viewYaw  the holder's heading: out.p.yaw plus the slash twist
//   out.q        the pivot's quaternion [x, y, z, w] (trick rotation and switch)
//   out.squash   landing squash 0..1
//   out.flow     the passive motion layer (flowMotion.js): idle S arcs, drawn only, already in out.p and viewYaw
//   out.cam      what the camera follows: the simulation's position and heading plus CAM_SWAY_SHARE of the arcs
//   out.pitch    PEAK PARK AAA deep snow only (LOOK.aaa.deep): the nose-up pitch (rad), on the lean group about PITCH_PIVOT behind the centre
//   out.deep     PEAK PARK AAA deep snow only: peak/deepSnow.js's output { d, sink, pitch, trench } (the same object each frame)
//   rf.anim.pose the Pose to show
//
// The view's transform chain (riderView.js): holder (position, heading, squash scale) -> lean (roll by -out.roll
// about the travel axis, at the feet) -> pivot (PIVOT_Y above the feet: out.q) -> body (back down) -> the skeleton.
// The roll sits outside the trick pivot, so a switch rider (the pivot turned 180 deg) leans into the turn too.
import { SIM, FEEL, TRICK, SET, RIDE, CARVE, HITFX, TRICKLAYER, FLOWLAYER, POSEANIM, paceMul } from '../config.js';
import { createFlowMotion } from './flowMotion.js';
import { createCarveLean } from './carveLean.js';
import { riderState } from './riderAnim.js';
import { createPoseAnim } from './poseAnim/index.js';
import { createTrickPose } from './trickPose.js';
import { qaxis, qmul, qrot, riderWorld } from '../vendor/apex/ik.js';
import { normalAt } from '../park/terrain.js';
import { PARAMS } from '../park/layout.js';
import { LOOK } from './look.js';
import { createDeepSnow, deepWeight } from './peak/deepSnow.js';
import { powderAt } from './peak/powder.js';
import { GRAVITY } from '../park/layout/real/adapt.js';
// (Three Lines' speed factor, the same number as layout/threelines/adapt.js ADAPT.SPEED_FACTOR. That module reads the map's data blobs, so a static
// import of it from here stopped every other map from loading: 'blob tl.features was not preloaded')
const TL_ADAPT = { SPEED_FACTOR: Math.sqrt(GRAVITY.OURS / GRAVITY.REAL) };

export const PIVOT_Y = 0.78; // tricks turn the figure about the hips (riding height)
/** Feel plan 3.3: the share of the drawn arcs' offset and yaw the camera follows (landscape, portrait). */
export const CAM_SWAY_SHARE = { landscape: 0.5, portrait: 0.75 };

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerpAngle = (a, b, t) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; };

/** Fun pass 1a: hang time. Near the top of a big air the world runs up to FEEL.HANG_SLOW slower. */
const DEEP_SINK = PARAMS?.surfaces?.deep?.sink || 0, DEEP_LIFT = 0.7, DEEP_PRESS = 1.2;
export function hangOf(r) {
  if (r.mode === 'AIR' && r.landing && r.landing.time + r.airTime >= FEEL.HANG_AIR) return 1 - FEEL.HANG_SLOW * Math.max(0, 1 - Math.abs(r.vy) / FEEL.HANG_VY);
  return 1;
}

/** The state interpolated between two fixed steps (taken before and after each step). */
export function snapRider(r) {
  const st = r.tricks.state;
  return { x: r.x, y: r.y, z: r.z, yaw: r.mode === 'AIR' ? Math.atan2(r.vx, r.vz) : r.heading, lean: r.lean, steer: r.steer || 0, mode: r.mode, ty: st.yaw, tp: st.pitch };
}

/**
 * True while the hold after a flick may still add a half turn (or a flip) to the active trick: the same caps the
 * director's extend() applies (the tier's half turns and flips, the hold's rate cap; a checked trick or a queued
 * flick never grows). Read-only. While it may grow, the shown turn brakes late; once it cannot, it eases out.
 */
export function canGrow(rider, tr, airLeft) {
  const st = rider.tricks.state, a = st.active;
  if (!st.flickHold || !a || a.done || a.checked || st.queue?.length || !tr.active || tr.active === 'shifty') return false;
  const tier = a.tier || SET.TIERS[SET.TIERS.length - 1];
  if (TRICK.FILL) {
    // active-reload A2: a held finger adds every half turn that fits by the trick's end at the hold pace, at once;
    // another can only come if the next one fits too
    const desc = st.air0 && st.air0 < TRICK.DESCENT_SHORT_BELOW ? TRICK.DESCENT_SHORT : TRICK.DESCENT;
    const flip = tr.active === 'flip', rem = Math.max(0, tr.target - tr.progress), unit = flip ? 2 * Math.PI : Math.PI;
    const u = flip ? airLeft - desc : Math.min((a.endAt ?? rider.time) - rider.time, airLeft - desc);
    const most = flip ? tier.flips * 2 * Math.PI : Math.min(TRICK.SPIN_MAX_HALVES, tier.halves) * Math.PI;
    // (throw mode: the same pace multipliers the director sizes the trick with, so the tuck only shows what fits)
    const pm = paceMul(st.throw);
    const pace = flip ? ((2 * Math.PI) / TRICK.HOLD_FLIP_TIME) * pm.flip : tier.hold * pm.spin;
    return u > 0.05 && tr.target + unit <= most + 1e-6 && (rem + unit) / u <= pace;
  }
  const until = airLeft - TRICK.SPIN_END_EARLY, rem = Math.max(0, tr.target - tr.progress);
  if (until <= 0) return false;
  if (tr.active === 'flip') return tr.target < Math.min(3, tier.flips) * 2 * Math.PI - 1e-6 && until >= rem / Math.max(a.rate || 1, 1e-3) + TRICK.FLIP_MIN;
  return tr.target < Math.min(TRICK.SPIN_MAX_HALVES, tier.halves) * Math.PI - 1e-6 && (rem + Math.PI) / until <= Math.min(TRICK.SPIN_RATE_HOLD_MAX, tier.holdMax);
}

const _a = [0, 0, 0, 1], _b = [0, 0, 0, 1];
/** Euler 'YXZ' (x, y, z) as a quaternion: Ry(y) * Rx(x) * Rz(z). */
export function qEulerYXZ(x, y, z, out = [0, 0, 0, 1]) {
  qaxis(0, 1, 0, y, out);
  qmul(out, qaxis(1, 0, 0, x, _a), out);
  return qmul(out, qaxis(0, 0, 1, z, _b), out);
}

/**
 * Look plan 4.4: a point on a rider bone in world space (three.js axes), in plain JS, as riderView.js draws it:
 * holder (position, heading, squash scale) -> lean (roll by -f.roll) -> pivot (PIVOT_Y up: the trick quaternion)
 * -> body (back down) -> the skeleton. `f` is a frame's output (p, viewYaw, q, squash, roll);
 * `local` is an offset in the bone's own frame. Writes the point to outP and the bone's world rotation (no scale) to
 * outQ. No allocation.
 */
const _bp = [0, 0, 0], _bq = [0, 0, 0, 1], _r = [0, 0, 0, 1], _v = [0, 0, 0];
export function bonePointWorld(pose, f, bone, local, outP, outQ = _r) {
  riderWorld(pose, bone, _bp, _bq);
  qrot(_bq, local, _v);
  _v[0] += _bp[0]; _v[1] += _bp[1]; _v[2] += _bp[2];
  // body (down) -> pivot (the trick) -> back up
  _v[1] -= PIVOT_Y;
  qrot(f.q, _v, _v);
  _v[1] += PIVOT_Y;
  qmul(f.q, _bq, _bq);
  // lean: a roll about the travel axis (z), outside the pivot
  qaxis(0, 0, 1, -(f.roll || 0), outQ);
  qrot(outQ, _v, _v);
  qmul(outQ, _bq, _bq);
  // PEAK PARK AAA deep snow: then the nose-up pitch about x (three.js 'XYZ': Rx after Rz), about a point PITCH_PIVOT m behind the centre
  const th = f.pitch || 0;
  if (th) {
    qaxis(1, 0, 0, th, outQ);
    qrot(outQ, _v, _v);
    qmul(outQ, _bq, _bq);
    _v[1] += PITCH_PIVOT * Math.sin(th); _v[2] += PITCH_PIVOT * (1 - Math.cos(th));
  }
  // the holder's squash scale, then its heading and position
  const sq = f.squash || 0;
  _v[0] *= 1 + sq * 0.5; _v[1] *= 1 - sq; _v[2] *= 1 + sq * 0.5;
  qaxis(0, 1, 0, -f.viewYaw, outQ);
  qrot(outQ, _v, _v);
  qmul(outQ, _bq, outQ);
  outP[0] = f.p.x + _v[0]; outP[1] = f.p.y + _v[1]; outP[2] = -f.p.z + _v[2];
  return outP;
}

/** PEAK PARK AAA deep snow (tables/deep.js tilt.pivot): the nose-up pitch turns about this point behind the board's centre (m, travel frame). */
export const PITCH_PIVOT = LOOK?.aaa?.deep?.tilt?.pivot ?? 0.25;

/** deep: LOOK.aaa.deep (Peak Park's AAA look) runs the deep-snow filter (peak/deepSnow.js): out.pitch and out.deep; null keeps the old binary sink. */
export function createRiderFrame({ anim = createPoseAnim(), trickPose = createTrickPose(), flow = createFlowMotion(), carve = createCarveLean(), deep = LOOK?.aaa?.deep || null } = {}) {
  const vAir = [0, 0, 0]; // the rider's velocity in its last airborne frame
  const deepSnow = deep ? createDeepSnow(deep) : null, pw = { powder: 0, groomed: 1, rock: 0 }, deepIn = { dt: 0, d: 0, vReal: 0, mode: 'RIDE', airTime: 0, impact: 0 };
  let landImpact = 0; // the last landing's impact (m/s), for the deep-snow plunge on the next frame
  let lastShare = 1, squashT = 9, squashK = 1, twistT = 1, twistAmp = 0, twistDur = 0.3, slashT = 9;
  let sink = 0; // deep snow: how far the board is drawn under the snow now (m)
  // collisions stage C7 (plan 3): a hit's squash (weight and time by severity) and roll kick away from the object
  let squashDur = FEEL.SQUASH_TIME, kickT = 9, kickDeg = 0, kickNx = 0, kickNz = 0;
  const out = { p: null, q: [0, 0, 0, 1], squash: 0, roll: 0, carve: carve.out, trick: null, flow: flow.out, cam: null };
  return {
    anim, trickPose, flow, carve,
    event(e) {
      // flow layer 2.6: a landing's impact is the last airborne velocity along the snow's normal (m/s, + into the slope);
      // render side only, the event and the simulation are not changed
      if (e.type === 'land' && !e.rail) {
        const n = normalAt(e.x, e.z);
        // trick layer 4.2: and the rotation landed this air (rad, summed from the event's tricks), render side only
        let turned = 0; if (e.tricks) for (const k of e.tricks) turned += Math.abs(k.turned ?? k.target ?? 0);
        e = { ...e, impact: Math.max(0, -(vAir[0] * n[0] + vAir[1] * n[1] + vAir[2] * n[2])), turned };
      }
      anim.event(e);
      if (e.type === 'respawn') { carve.reset(); deepSnow?.reset(); }
      if (deepSnow && e.type === 'land' && !e.rail) landImpact = Math.max(landImpact, e.impact || 0);
      // the pose animator (POSEANIM) squashes the figure itself on a landing (anim.figureSquash)
      if (e.type === 'land' && !(POSEANIM.ON && anim.figureSquash !== undefined)) {
        squashT = 0; squashK = Math.min(1, 0.35 + Math.max(0, e.drop || 0) / FEEL.SQUASH_DROP_FULL); squashDur = FEEL.SQUASH_TIME;
        // trick layer T3: the squash by grade, a STOMP the whole of it and a CLEAN landing half
        if (TRICKLAYER.ON && FLOWLAYER.ON && TRICKLAYER.STAGE >= 3) { const g = e.cased ? 'HARD' : e.stomp === 'STOMPED' ? 'STOMPED' : e.stomp === 'GOOD' ? 'GOOD' : e.grade; lastShare = (TRICKLAYER.LAND[g] || TRICKLAYER.LAND.CLEAN).squash; squashK *= lastShare; }
      }
      // a late STOMP raises the landing's squash to the STOMP's, without restarting it
      if (e.type === 'stomp' && e.late && e.kind === 'STOMPED' && TRICKLAYER.ON && FLOWLAYER.ON && TRICKLAYER.STAGE >= 3 && squashT < squashDur) squashK = Math.min(1, Math.max(squashK, squashK / Math.max(0.01, lastShare) * TRICKLAYER.LAND.STOMPED.squash));
      const sev = e.type === 'smack' ? (e.knockback ? 'knockback' : 'smack') : (e.type === 'wall' || e.type === 'air-hit') && !e.smack ? e.sev : null;
      if (sev && HITFX.SQUASH[sev] !== undefined) {
        if (HITFX.SQUASH[sev] > 0) { squashT = 0; squashK = HITFX.SQUASH[sev]; squashDur = HITFX.SQUASH_T[sev] || FEEL.SQUASH_TIME; }
        if (HITFX.ROLL[sev] > 0 && (e.nx || e.nz)) { kickT = 0; kickDeg = HITFX.ROLL[sev]; kickNx = e.nx || 0; kickNz = e.nz || 0; }
      }
      if (e.type === 'slash') { twistAmp = -0.55; twistDur = 0.38; twistT = 0; slashT = 0; }
    },
    /**
     * dt: real frame time; adt: the animation's time (dt with hang time and the hit pause); alpha: the fixed
     * step's interpolation factor; prev, now: snapRider() before and after the last step (prev may be null).
     */
    frame({ dt, adt, alpha, prev, now, rider, zone = false, paused = false, portrait = false, pull = 0, push = 0 }) {
      const p = prev ? {
        x: lerp(prev.x, now.x, alpha), y: lerp(prev.y, now.y, alpha), z: lerp(prev.z, now.z, alpha),
        yaw: lerpAngle(prev.yaw, now.yaw, alpha), lean: lerp(prev.lean, now.lean, alpha), steer: lerp(prev.steer ?? now.steer, now.steer, alpha),
      } : { x: now.x, y: now.y, z: now.z, yaw: now.yaw, lean: now.lean, steer: now.steer };
      if (rider.mode === 'AIR') { vAir[0] = rider.vx; vAir[1] = rider.vy; vAir[2] = rider.vz; }
      // Shredders' deep snow (RidePosePhysics: DeepSnowOffset 0.1 m, DeepSnowLiftSpeed 0.7 m/s): riding off the groomed snow the board sits `sink` m in it;
      // it goes down quickly and comes up at the lift speed. Drawn only (the camera keeps the snow's height); the surface's friction is the sim's
      if (deepSnow) {
        // PEAK PARK AAA (PLAN.md 2.8): the powder under the drawn rider, its speed in real m/s and a landing's impact into the filter
        const I = deepIn;
        I.dt = dt; I.d = deep.filter === 'peak' ? deepWeight(deep, powderAt(p.x, p.z, pw).powder) : powderAt(p.x, p.z, pw).powder; I.vReal = (rider.speedNow ?? rider.speed ?? 0) / TL_ADAPT.SPEED_FACTOR;
        I.mode = rider.mode; I.airTime = rider.airTime || 0; I.impact = landImpact; landImpact = 0;
        const o = deepSnow.step(I);
        sink = o.sink;
        p.y -= sink;
        out.pitch = o.pitch; out.deep = o;
      } else if (DEEP_SINK) {
        const want = rider.mode === 'RIDE' && rider.surface === 'deep' ? DEEP_SINK : 0;
        sink += Math.max(-DEEP_LIFT * dt, Math.min(DEEP_PRESS * dt, want - sink));
        if (rider.mode === 'AIR' && rider.airTime > 0.05) sink = 0;
        p.y -= sink;
      }
      twistT += dt;
      const tw = twistT < twistDur ? twistAmp * Math.sin(Math.PI * twistT / twistDur) : 0;
      const state = riderState(rider, { zone, paused });
      // animation plan A1: the steering finger's pull and push (drawn only: the coil follows the finger)
      state.pull = pull; state.push = push;
      // feel plan 3.3: the idle arcs, drawn only (the simulation is untouched)
      const fm = flow.update(paused ? 0 : adt, rider, { portrait });
      if (fm.e > 0) {
        p.x += fm.dx; p.z += fm.dz; p.lean += fm.lean;
        // the body leans and carves with the drawn arc as it would with the finger's steer
        state.steer = clamp((rider.steer || 0) + fm.lean / RIDE.LEAN_MAX, -1, 1);
      }
      state.flowCrouch = fm.crouch;
      // the finger's own steer (the idle arcs are not it): the flow layer's carve gate reads this (flow layer F4)
      state.fingerSteer = p.steer;
      // FABLE-RIDE-LEAN-AND-FLOW-PLAN P1: the drawn carve. The steer shown (interpolated like the position) and the
      // arcs' own lean, capped, speed-scaled and springed; the mode changes the target, never the value, so a
      // take-off, a landing or a rail never snaps the roll. The animator's counter-lean reads it (state.carve)
      const gs = anim.grabState;
      const grabbing = !!(state.trick.grab || (gs && Math.max(gs.hands.L.r.x, gs.hands.R.r.x) > 0.02));
      // P3: the ride-out carve (the animator's LF2 bump) rolls the board too; a slash leans CARVE.SLASH_LEAN further
      // toward its side for its 0.4 s (inside the cap)
      slashT += adt;
      const slashLean = slashT < 0.4 ? Math.sign(p.steer || 1) * CARVE.SLASH_LEAN * Math.sin(Math.PI * slashT / 0.4) : 0;
      const cv = carve.update(adt, {
        steer: clamp(p.steer + (rider.mode === 'RIDE' ? anim.carveOut : 0), -1, 1), speed: state.speed, mode: rider.mode,
        flowLean: (fm.e > 0 ? fm.lean : 0) + slashLean, trick: state.trick, grab: grabbing,
        grind: state.grind, press: state.press, lip: state.lip, wall: !!rider.wallRide, wallTheta: rider.wallTheta || 0, paused,
      });
      state.carve = cv;
      // the trick rotation, interpolated like the position (not across a take-off or a landing), then filtered
      const same = prev && prev.mode === now.mode;
      const tr = state.trick;
      // trick layer 4.2: what the animator's trick layer reads, read-only: may the hold still grow the trick, and the PEAK circle's window
      state.canGrow = canGrow(rider, tr, state.airLeft);
      state.peak = typeof rider.peakOf === 'function' ? rider.peakOf() : null;
      const tp = trickPose.update(adt, {
        yaw: same ? lerp(prev.ty, now.ty, alpha) : now.ty, pitch: same ? lerp(prev.tp, now.tp, alpha) : now.tp,
        active: tr.active, sign: tr.sign, target: tr.target, progress: tr.progress, hold: state.canGrow, queued: tr.queued || 0, airLeft: state.airLeft,
        mode: rider.mode, switch: rider.switch, snap: rider.tricks.state.snap, lip: state.lip,
      });
      state.tp = tp;
      // the air shown so far: the sim's time in the air less the part of a step the drawn frame is behind it
      state.airSince = rider.mode === 'AIR' ? Math.max(0, (rider.airTime || 0) - (1 - alpha) * SIM.DT) : 0;
      state.rdt = dt; // the real frame time (the pose animator's balance drift runs on it through hang time)
      anim.update(adt, state);
      // fun pass 1g: landing squash, down fast and back over FEEL.SQUASH_TIME
      squashT += adt;
      const sqk = squashT / squashDur;
      // (none while the landing still unwinds a turn: the holder's scale would shear the turning figure)
      out.squash = sqk < 1 ? FEEL.SQUASH * squashK * (sqk < 0.25 ? sqk / 0.25 : 1 - (sqk - 0.25) / 0.75) : 0;
      // visibility pass: arcade squash and stretch on the figure from the flow layer's own stretch (a crouch squashes it, a pop and the
      // reach stretch it), FLOWLAYER.FIGURE_SQ of the stretch's distance from 1; ?look=big raises it
      const poseOn = POSEANIM.ON && anim.figureSquash !== undefined;
      if (poseOn) out.squash += anim.figureSquash;
      if (!poseOn && FLOWLAYER.ON && FLOWLAYER.FIGURE_SQ > 0) { const fi = anim.flow; out.squash += FLOWLAYER.FIGURE_SQ * (1 - fi.stretch) * fi.apply; }
      out.squash *= Math.min(1, Math.max(0, (10 - tp.residual) / 5));
      for (let i = 0; i < 4; i++) out.q[i] = tp.q[i];
      out.trick = tr;
      out.tp = tp;
      out.p = p;
      out.roll = cv.roll;
      // the hit's roll kick: toward the object's normal (a positive roll leans to where a positive steer turns:
      // (cos h, -sin h) in park axes), up and back over HITFX.ROLL_T
      kickT += adt;
      if (kickT < HITFX.ROLL_T) {
        const h = rider.heading || 0, side = Math.sign(kickNx * Math.cos(h) - kickNz * Math.sin(h)) || 0;
        out.roll += side * kickDeg * (Math.PI / 180) * Math.sin(Math.PI * kickT / HITFX.ROLL_T);
      }
      out.bank = cv.bank; // P5: the pipe wall's part of the roll (the face's own tilt; the ride metrics leave it out)
      out.viewYaw = p.yaw + tw + fm.yaw;
      const share = portrait ? CAM_SWAY_SHARE.portrait : CAM_SWAY_SHARE.landscape;
      out.cam = { x: p.x - fm.dx * (1 - share), y: p.y + sink, z: p.z - fm.dz * (1 - share), yaw: p.yaw + fm.yaw * share, lean: p.lean };
      return out;
    },
  };
}
