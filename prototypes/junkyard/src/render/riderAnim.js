// The rider animator: picks and blends clips from the board pack by the plan's clip table, then applies the
// four code layers (lean, crouch, head look, feet and hand IK). Pure: no three.js, no DOM, so the Node tests
// run it against the simulation. The whole-body trick rotation (spins, flips, corks) is the view's job; the
// clips supply the body pose only.
//
//   const anim = createRiderAnim();
//   anim.event(e)              // every rider event, in order (and { type: 'celebrate' } for a completed spot)
//   anim.update(dt, state)     // state: see riderState() below
//   anim.pose                  // the Pose to show (22 bones in the pack's layout)
//
// The clips are keyed from the video rider's tracked motion (riderAnimClips.js), the grabs by hand in the same form.
//
// Clip table (docs-plan/PLAN.md, "The rider"):
//   riding                 board_ride, blended with board_carve_toe / board_carve_heel by steer
//   over 18 m/s, the tow   board_tuck
//   in a gold zone         board_preload
//   the duck, the pull     board_coil, its own layer over the base, by max(0.5 pull, charge) (animation plan A1)
//   pop                    board_ollie, or board_nollie when switch
//   air, no trick          board_air; board_land_spot over the last 0.3 s before touchdown, board_land_reach over
//                          the last LANDFX.REACH of an air of LANDFX.MIN_AIR or more (air plan LF2)
//   spin, shifty           board_spin_l / board_spin_r
//   flip, cork, rodeo      board_flip_tuck
//   grabs                  board_grab_indy / method / tail / mute / stalefish (their body shape, weighted by the
//                          reach squared; each hand reaches on its own spring along an arc); a grab in a flip or
//                          rodeo board_grab_nose, a method held past 1 s on a calm air board_uber_rocket (ANIM.ROCKET, off); a tweak
//                          turns the board (board_grab_japan and board_grab_melon are baked, no longer taken over to)
//   wall ride              board_wall_ride
//   rail                   board_rail_enter, then board_rail_5050 / boardslide (mirrored for a lipslide) / nosepress /
//                          tailpress, then board_rail_exit
//   press on snow          board_press_tail / board_press_nose (air plan LF2); board_butter while a butter spins
//   slash                  board_hockey_stop, its first 0.4 s
//   landing                board_land_soft (PERFECT, CLEAN), board_land_sketchy (SKETCHY), board_land_hard (drop > 3 m)
//   after a landing        (airs of LANDFX.MIN_AIR or more, LF2) the fold, then board_land_low held by grade
//                          (LAND_LOW), then the stand-up: board_rideout, or a STOMP's flourish board_rideout_a
//                          (after a spin), _b (a flip or a big air), _c (the third STOMP in a row);
//                          board_rideout_sketchy after a SKETCHY. A carve out to one side runs under the stand-up
//   pipe (pipe plan P4)    take-off 'push': board_push_off; at the lip (r.jib.lip) C8 board_lip_stall (or
//                          board_lip_stall_nose), C9 board_handplant (trickPose.js turns the figure over)
//   smack                  board_land_sketchy, its first 0.5 s (the stagger: arms out, check and recover)
//   spot completed         board_celebrate, upper body only
//   the tow gate           board_gate_hop
//   after a respawn        board_skate_push
//   paused                 board_idle
//   never used             board_bail_faceplant, board_bail_backslam, board_getup (no bail state),
//                          board_uber_superman, board_uber_onefoot (their feet leave the bindings)
import { boardPack } from './animPack.js';
import { LANDFX, TRICK, CARVE, FLOWLAYER, TRICKLAYER } from '../config.js';
import { createFlowLayer } from './flowLayer.js';
import { createTrickFlow } from './trickFlow.js';
import { videoClips } from './riderAnimClips.js';
import { sampleClip } from '../vendor/apex/library.js';
import { Pose, maskFor } from '../vendor/apex/pose.js';
import { ikFootToMount, ikHandToMount, riderWorld, mountWorld, qmul, qinv, qaxis, qrot, IK_LENGTHS } from '../vendor/apex/ik.js';
import { ANKLE_HEIGHT } from '../vendor/apex/vehicleRigs.js';
import { TOY_REST } from '../vendor/apex/rig.js';
import { armTo, gripPoint, gripPole, legTo, bakeClips } from './riderAnimKeys.js';
import { VIDEO_MEASURED as M } from './riderAnimVideoData.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const approach = (v, t, rate, dt) => v + (t - v) * (1 - Math.exp(-rate * dt));
const smooth01 = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const DEG = Math.PI / 180;
/** A critically damped spring { x, v } toward `to`, 80% there in about T seconds (w = 3 / T); exact for any dt. */
const spring = (x = 0) => ({ x, v: 0 });
function crit(sp, to, T, dt) {
  if (dt <= 0) return sp.x;
  const w = 3 / T, e = sp.x - to, k = sp.v + w * e, ex = Math.exp(-w * dt);
  sp.x = to + (e + k * dt) * ex;
  sp.v = (sp.v - w * k * dt) * ex;
  return sp.x;
}

export const ANIM = {
  BLEND_RATE: 9, // base clip weights ease toward their targets at this rate (1/s)
  TUCK_FROM: 16, TUCK_FULL: 20, // m/s
  CARVE_GAIN: 1.0, // steer -> carve clip weight, when no carve signal is given (riderFrame gives one: the clips then
  // follow its springed edge, so the clip and the board's roll arrive together)
  CROUCH_LAND: 0.11, // the landing's kick of the crouch (x 6 m/s per m, scaled by the drop), springing back
  // feel plan 3.2: big drops sink deeper and come up slower. The landing's sink is SINK_PER_KICK x the kick
  // (CROUCH_LAND, growing to CROUCH_LAND_BIG from 4 m to CROUCH_BIG_DROP), reached on a critically damped spring
  // over SINK_DOWN (starting at rest, so the first frames move no faster than the old kick, J7), held SINK_HOLD,
  // then risen over SINK_UP: about 0.8 s back to standing. At most CROUCH_MAX (softReach keeps the legs from
  // folding past LEG_MIN, so the deepest drops plateau there)
  CROUCH_LAND_BIG: 0.30, CROUCH_BIG_DROP: 7, SINK_PER_KICK: 0.25, SINK_DOWN: 0.22, SINK_HOLD: 0.1, SINK_UP: 0.5, CROUCH_MAX: 0.40,
  STOMP_KICK: 1.3, // a STOMP's knees absorb this much more
  // control review, the animation stage (r.setView(): { carve, flat, lean, charge, tier, zone })
  WIND_MAX: 25, // deg: in the set zone a carve winds the shoulders against the coming spin, up to this
  WIND_FROM: 0.12, WIND_FULL: 0.5, // the approach's mean lean: no wind-up under WIND_FROM, full at WIND_FULL
  WIND_IN: 0.15, WIND_RELEASE: 0.2, // s: the wind-up's spring, and its release after the take-off
  // animation plan A1 (2.3, 2.4): the body follows the finger. The coil: COIL_PULL m x the pull on a COIL_IN spring
  // (drawn only; the simulation never reads the pull), CHARGE_CROUCH m x the charge on top (the full coil 0.22 m),
  // and board_coil's shape weighted max(0.5 pull, charge) on a COIL_IN spring. A pop kept for the lip snaps to
  // the bottom of the coil over ARMED_IN. Any finger down on the snow dips the rider FLINCH m (in FLINCH_IN, back
  // over FLINCH_OUT). A side flick on the snow winds the chest WIND_FLICK deg for WIND_FLICK_T s
  COIL_PULL: 0.10, COIL_IN: 0.05, CHARGE_CROUCH: 0.12, ARMED_IN: 0.04,
  FLINCH: 0.04, FLINCH_AIR: 0.03, FLINCH_IN: 0.03, FLINCH_HOLD: 0.05, FLINCH_OUT: 0.2,
  WIND_FLICK: 15, WIND_FLICK_OUT: 0.06, WIND_FLICK_T: 0.25, // deg, and s out, and in all
  PUSH_FWD: 0.06, PUSH_IN: 0.03, // m the weight goes toward the nose at a full push, and its spring
  DUCK_IN: 0.12, // s, the charge's crouch spring
  POP_LOADED: 0.07, // s: a charged pop starts at its loaded key (the duck has already loaded the legs)
  CHECK_ARMS: 0.5, CHECK_IN: 0.15, CHECK_OUT: 0.25, // rad and s: a check opens the arms out to the sides
  CROUCH_CARVE: 0.05, // m of crouch at full steer at speed
  LOCK_CROUCH: 0.05, // m: pipe plan P3, the crouch up a locked wall
  HEAD_LOOK: 0.55, // rad, the most the head turns toward where the rider is going
  ROCKET: false, // a long method may become a rocket air. Off: its entry (the second hand crossing to the toe edge
  // while the board pitches 45 deg) turns the upper arm 68 deg in a frame and twists the back thigh 71 deg (J3 126,
  // J9 71 on a plain method air); the method's own tweak shows instead. On again once the rocket's entry is rebuilt
  ROCKET_AFTER: 1.0, // s of method before it becomes a rocket air
  SPOT_BEFORE: 0.3, // s before touchdown the legs start reaching for the landing
  TWEAK_AFTER: 0.5, // s of a grab before it tweaks (TRICK.TWEAK_AFTER)
  // smooth trick animation, stage 2: grabs and IK (FABLE-ANIM-ASSESSMENT.md 2.5, 2.6)
  // animation plan A3 (3.4, 3.5): each hand moves along its reach at a capped speed and acceleration (GRAB_V,
  // GRAB_A below), started on the event clock (the grab's own start, not the first drawn frame after it), so the
  // reach is the same at 30 and 120 frames a second and a long reach takes longer than a short one
  GRAB_VIA: 0.1, // m, the reach arcs through a point this far out and above the grip
  GRAB_MOUNT_GLIDE: 0.2, // s, a hand that changes grip glides along the board (plan 0.12: a 20 cm glide then jerks)
  GRAB_SWITCH_HOLD: 0.12, // s a new grab must be asked for before it is taken
  GRAB_SWITCH_GAP: 0.5, // s, at most one grab change this often
  GRAB_BODY_MIX: 0.5, // s, the body cross-fade between two grabs' shapes (their hips and board differ by up to 0.3 m)
  TWEAK_MAX: 25 * DEG, TWEAK_IN: 0.3, TWEAK_OUT: 0.1, // (A3's staged let-go: the tweak unwinds first, over TWEAK_OUT)
  // the tweak: the board turns up to this, settling over TWEAK_IN
  LEG_MIN: 0.34, LEG_SOFT: 0.04, // m, hip joint to ankle never under LEG_MIN (a soft limit LEG_SOFT wide)
  ROCKET_OMEGA_MAX: 60, // deg/s: a rocket only with the figure not turning
  ROCKET_AIR_MIN: 0.6, // s of air left
  // (animation plan A3: 0.7 to 0.22, the sim's AUTO_LEVEL: a grab is shown as long as it scores)
  GRAB_LET_GO: 0.22, // s of air left: the hands let go (the sim's grab may run on to AUTO_LEVEL; it scores as held)
  GRAB_ARM_BLEND: 1, // the reach below which the pose's own arm blends in (the hand is near it there)
  GRAB_BODY_T: 0.3, // s, the body's shape following the reach
  GRAB_BODY_LEAD: 0.35, // s before the hand's let-go that the shape starts to unwind
  // (rider jank J4: 0.5 to 0.7. The eased weight falls at up to 2.45 / T_OUT of itself a second, and a grab's shape
  // carries the head up to 0.7 m: a method let go moved it 5.8 cm a frame at 0.5, 4.4 at 0.7, with 2% of the shape
  // left at touchdown)
  GRAB_BODY_T_OUT: 0.7, // s, and following the let-go (the plan's staged let-go: the shape is gone by touchdown)
  GRAB_V_IN: 1.5, GRAB_V_IN_MAX: 3.0, GRAB_SHOW: 0.3, // m/s; s at full reach a late grab still gets
  GRAB_V: 2.0, GRAB_A: 20, // m/s, m/s^2: a hand's speed in (V_IN) and out (V), and its acceleration, along its reach
  POP_CUT: 0.1, // s: a trick starting cuts the pop, which fades over this
  // smooth trick animation, stage 3: the body layered over the rotation, and the phases of an air (2.3, 2.4)
  SPIN_FROM: 200, SPIN_FULL: 600, // deg/s: the tuck and the leads grow with the shown turn rate between these
  WIND_SMOOTH: 0.08, // s
  HEAD_LEAD: 25, HEAD_LEAD_WIND: 40, // deg the head leads the turn, steady and winding up
  CHEST_LEAD: 12, CHEST_LEAD_WIND: 28, // deg the chest leads it
  CHEST_OPEN: 15, // deg the chest counter-turns as the turn slows
  BOARD_TRAIL: 14, BOARD_FOLLOW: 10, BOARD_SETTLE: 0.2, // deg the board trails a wind-up and swings past a stop
  SPOT_CONE: 100, HEAD_YAW_MAX: 80, // deg: the head turns to the travel when it is within the cone
  FLOAT_AFTER: 0.45, FLOAT_POKE: 12, FLOAT_PERIOD: 1.6, FLOAT_IN: 0.25, // the float once the trick is done
  SEED_BLEND: 0.15, // s: the knees' fixed pole blends in after the take-off and out after the landing
  // air plan LF2 (5.3): the landing animation, for airs of LANDFX.MIN_AIR or more. The landing clip plays to its
  // deepest fold and fades into the held low ride (board_land_low) for LAND_LOW s from touchdown, so with the fold
  // and the stand-up the rider stays low 0.5 to 1 s, as the video's rider does; then stands up over RIDEOUT s
  LAND_LOW: { STOMPED: 0.6, PERFECT: 0.5, CLEAN: 0.5, SKETCHY: 0.3 },
  RIDEOUT: { STOMPED: LANDFX.RIDEOUT, PERFECT: 0.4, CLEAN: 0.4, SKETCHY: 0.6 },
  FOLD_OUT: 0.25, // s: the landing clip fades from its deepest key into the low ride over this
  BIG_AIR: 2.0, BIG_DROP: 4, // s of air or m of drop: a STOMP's flourish is the fists' drop (board_rideout_b)
  // the ride-out carve: the body carves out to one side under the stand-up (the steer the clips and the lean see,
  // a sine bump from the end of the low ride over CARVE_OUT_T s); drawn only, the path is the simulation's
  CARVE_OUT: 0.45, CARVE_OUT_T: 1.1,
  // pipe plan P4: the handplant turns the figure over the lip (trickPose.js PLANT_*); the knees take the air's pole
  FILTER_W: 45, FILTER_DT: 1 / 240, FILTER_BLEND: 0.05, FILTER_BLEND_OUT: 0.6, // animation plan A3: the air's rate limit (1/s, s, s)
  RAIL_OUT_CAP: 0.6, RAIL_OUT_T: 0.4, // P4: the air's rate caps x RAIL_OUT_CAP just off a rail, back to full over RAIL_OUT_T s
  RAIL_BLEND_T: 0.25, // s: P4, the rail stances' cross-fade (a critically damped spring)
  SWAP_T: 0.22, // s: FABLE-RIDE-LEAN-AND-FLOW-PLAN P4, the legs swing between the bindings when a mirrored stance takes over
  FILTER_TV: 2.0, FILTER_TA: 50, // m/s, m/s^2: the root's and the board's translations
};

// ---- the LF2 clips, keyed like the video's (riderAnimKeys.js), baked here so the clip set stays one file's ----
const d = (deg) => deg * DEG;
const breathe = (k, dk, dl = 0, dr = dl) => ({ ...k, kneeFlex: k.kneeFlex + d(dk), aL: [k.aL[0], k.aL[1] + dl, k.aL[2]], aR: [k.aR[0], k.aR[1] + dr, k.aR[2]] });
// the reach for the snow: legs 8 cm longer than the spot's, the board level, the head down the landing
const REACH_KEY = { ...M.spot, kneeFlex: d(18), bend: d(8), lean: d(8), head: [0.72, 0.62], aL: [0.6, -0.4, 0.5], aR: [0.62, -0.42, 0.05] };
// the held low ride after a landing: knees near 90, the spine forward, arms out wide and low (video 5.1)
const LOW_KEY = { ...M.ride, kneeFlex: d(88), elb: d(28), bend: d(26), lean: d(20), twist: d(24), head: [0.72, 0.24], aL: [0.95, -0.3, 0.05], aR: [0.92, -0.32, 0.2] };
// presses on the snow (A1): the board tipped PRESS_PITCH with the low end's tip on the snow, the weight over that
// end's foot, the arms out for balance; the board's centre rises so the low tip stays on the snow (0.64 m out)
const PRESS_PITCH = 14;
const pressKey = (end) => ({ ...M.ride, kneeFlex: d(80), elb: d(30), board: [end * d(PRESS_PITCH), 0, 0], boardP: [0, 0.64 * Math.sin(d(PRESS_PITCH)), 0],
  hip: [0, 0.7, 0.15 * end], bend: d(end > 0 ? 6 : 20), lean: d(end > 0 ? 4 : 16), twist: d(20), head: [0.72, 0.18],
  aL: [0.78, -0.32, end > 0 ? 0.3 : 0.45], aR: [0.72, -0.4, end > 0 ? -0.15 : 0.05] });
const TAIL_PRESS = pressKey(1), NOSE_PRESS = pressKey(-1);
// the lip stall (C8): the tail on the coping, the nose 30 deg up, the hips over the back foot, a hand out to the lip
const stallKey = (end) => ({ ...M.ride, kneeFlex: d(74), elb: d(24), board: [end * d(30), 0, 0], boardP: [0, 0.64 * Math.sin(d(30)), 0],
  hip: [-0.04, 0.7, 0.2 * end], bend: d(14), lean: d(14), twist: d(28), head: [0.6, 0.3], aL: [0.8, -0.2, 0.35], aR: [0.7, -0.6, 0.1] });
// the handplant (C9): legs tucked, the body long, the front arm straight past the head (onto the lip, once
// trickPose.js turns the figure over), the head looking along it, the back arm out for balance
const PLANT_KEY = { ...M.air, kneeFlex: d(100), elb: d(4), bend: d(18), lean: d(6), twist: d(10), head: [0.6, -0.45], aL: [0.08, 1.0, 0.04], aR: [0.85, -0.1, 0.25] };
const RIDE_UP = M.ride;
const KNOCK_IMPACT = { ...M.ride, kneeFlex: d(40), elb: d(18), bend: d(-14), lean: d(-25), twist: d(10), head: [0.72, -0.1], aL: [0.95, 0.02, -0.3], aR: [0.95, 0.02, 0.3] };
const KNOCK_SLIDE = { ...LOW_KEY, kneeFlex: d(86), elb: d(8), bend: d(26), lean: d(22), head: [0.72, 0.3], aL: [0.3, -1.0, -0.1], aR: [0.9, -0.2, 0.35] };
const FL = { // a flourish key: the low ride's legs part risen, the arms as given
  arms: (aL, aR, elb = d(30), more = {}) => ({ ...LOW_KEY, kneeFlex: d(74), bend: d(20), lean: d(14), elb, aL, aR, ...more }),
};
export const LF2_CLIP_DEFS = {
  board_land_reach: { dur: 1.0, loop: true, keys: [[0, REACH_KEY], [0.5, breathe(REACH_KEY, 3, 0.02)]] },
  board_land_low: { dur: 1.2, loop: true, keys: [[0, LOW_KEY], [0.6, breathe(LOW_KEY, 4, 0.03, -0.02)]] },
  // the stand-ups (played at a rate that fits RIDEOUT): low to riding with a small overshoot in the knees
  board_rideout: { dur: 0.5, keys: [[0, LOW_KEY], [0.3, { ...RIDE_UP, kneeFlex: RIDE_UP.kneeFlex * 0.94 }], [0.5, RIDE_UP]] },
  // after a spin: the trailing (back) arm sweeps through from behind to in front, the chest turning with it
  board_rideout_a: { dur: 0.5, keys: [[0, LOW_KEY], [0.12, FL.arms([0.85, -0.3, 0.1], [0.8, -0.35, -0.45], d(24), { twist: d(4) })],
    [0.3, FL.arms([0.8, -0.4, 0.2], [0.6, -0.25, 0.7], d(30), { twist: d(34) })], [0.5, RIDE_UP]] },
  // after a flip or a big air: both fists pulled up and dropped
  board_rideout_b: { dur: 0.5, keys: [[0, LOW_KEY], [0.14, FL.arms([0.35, 0.05, 0.45], [0.35, 0.05, 0.45], d(110))],
    [0.28, FL.arms([0.3, -0.95, 0.12], [0.3, -0.95, 0.16], d(60))], [0.5, RIDE_UP]] },
  // the third STOMP in a row: the back arm goes straight up, held, then down
  board_rideout_c: { dur: 0.5, keys: [[0, LOW_KEY], [0.12, FL.arms([0.85, -0.4, 0.1], [0.35, 0.92, 0.1], d(12))],
    [0.32, FL.arms([0.85, -0.42, 0.1], [0.32, 0.94, 0.12], d(10))], [0.5, RIDE_UP]] },
  // after a SKETCHY: up slower, the head shaking
  board_rideout_sketchy: { dur: 0.6, keys: [[0, { ...LOW_KEY, head: [0.72, 0.24] }], [0.15, { ...LOW_KEY, kneeFlex: d(80), head: [1.05, 0.2] }],
    [0.3, { ...LOW_KEY, kneeFlex: d(72), head: [0.4, 0.2] }], [0.45, { ...RIDE_UP, head: [0.9, 0.16] }], [0.6, RIDE_UP]] },
  // collisions stage C8 (FABLE-OBJECT-COLLISION-PLAN.md 3): the knockback. Impact (the torso thrown back 25 deg, the
  // arms forward, knees at 40), the slide back (a low crouch, the front hand down to the snow), then the low ride the
  // sketchy stand-up starts from (it plays at the knock's exit). Feet in the bindings throughout.
  board_knockback: { dur: 0.7, keys: [[0, KNOCK_IMPACT], [0.1, { ...KNOCK_IMPACT, kneeFlex: d(46), bend: d(-20) }], [0.35, KNOCK_SLIDE], [0.7, LOW_KEY]] },
  board_press_tail: { dur: 1.4, loop: true, keys: [[0, TAIL_PRESS], [0.7, breathe(TAIL_PRESS, 4, 0.03, -0.03)]] },
  board_press_nose: { dur: 1.4, loop: true, keys: [[0, NOSE_PRESS], [0.7, breathe(NOSE_PRESS, 4, -0.03, 0.03)]] },
  // pipe plan P4: the push-off (loaded, the legs drive the board away from the wall, the arms swing up), C8, C9
  board_push_off: { dur: 0.45, keys: [[0, M.preload], [0.12, { ...M.ride, kneeFlex: d(24), elb: d(20), bend: d(4), lean: d(2), twist: d(30), head: [0.8, 0.1], aL: [0.6, 0.1, 0.5], aR: [0.85, 0.05, -0.1] }], [0.45, M.air]] },
  board_lip_stall: { dur: 1.2, loop: true, keys: [[0, stallKey(1)], [0.6, breathe(stallKey(1), 3, 0.02)]] },
  board_lip_stall_nose: { dur: 1.2, loop: true, keys: [[0, stallKey(-1)], [0.6, breathe(stallKey(-1), 3, 0.02)]] },
  board_handplant: { dur: 1.0, loop: true, hold: [0, 1.0], keys: [[0, PLANT_KEY], [0.5, { ...PLANT_KEY, kneeFlex: d(106), aR: [0.85, -0.05, 0.3] }]] },
};
const RIDEOUT_CLIPS = ['board_rideout', 'board_rideout_a', 'board_rideout_b', 'board_rideout_c', 'board_rideout_sketchy'];
let lf2Clips = null;
const lf2 = (layout) => (lf2Clips ||= bakeClips(LF2_CLIP_DEFS, layout));

// tweak: the axis (body space) the board turns about once the grab is held past TWEAK_AFTER, and which way
const GRAB = {
  indy: { clip: 'board_grab_indy', hand: 'R', mount: 'toeMid', tweak: [0, 1, 0, 1] },
  method: { clip: 'board_grab_method', hand: 'L', mount: 'heelMid', tweak: [0, 0, 1, -1] },
  tail: { clip: 'board_grab_tail', hand: 'R', mount: 'toeBack', tweak: [0, 1, 0, -1] },
  mute: { clip: 'board_grab_mute', hand: 'L', mount: 'toeMid', tweak: [0, 1, 0, -1] },
  stalefish: { clip: 'board_grab_stalefish', hand: 'R', mount: 'heelBack', tweak: [0, 0, 1, 1] },
  japan: { clip: 'board_grab_japan', hand: 'L', mount: 'toeFront', tweak: [0, 1, 0, -1] },
  melon: { clip: 'board_grab_melon', hand: 'L', mount: 'heelMid', tweak: [0, 0, 1, -1] },
  nose: { clip: 'board_grab_nose', hand: 'L', mount: 'noseTip', tweak: [0, 1, 0, 1] },
  rocket: { clip: 'board_uber_rocket', hand: 'B', mount: 'toeFront', tweak: null },
};
// the rail stances (src/sim/jib.js STANCES): the lipslide column plays its clip mirrored (the board turned the other
// way across the rail): the lipslide the boardslide's, the blunts their own
const RAIL_CLIP = { '5050': 'board_rail_5050', boardslide: 'board_rail_boardslide', lipslide: 'board_rail_boardslide', nosepress: 'board_rail_nosepress', tailpress: 'board_rail_tailpress',
  noseslide: 'board_rail_noseslide', tailslide: 'board_rail_tailslide', noseblunt: 'board_rail_noseblunt', bluntslide: 'board_rail_bluntslide' };
const RAIL_MIRROR = new Set(['lipslide', 'noseblunt', 'bluntslide']);

/** Every clip the animator can play (tests check the table covers the pack). */
export const USED_CLIPS = [
  'board_ride', 'board_carve_toe', 'board_carve_heel', 'board_tuck', 'board_preload', 'board_coil', 'board_ollie', 'board_nollie', 'board_air',
  'board_spin_l', 'board_spin_r', 'board_flip_tuck', ...new Set(Object.values(GRAB).map((g) => g.clip)),
  'board_rail_enter', 'board_rail_5050', 'board_rail_boardslide', 'board_rail_nosepress', 'board_rail_tailpress', 'board_rail_exit',
  'board_rail_noseslide', 'board_rail_tailslide', 'board_rail_noseblunt', 'board_rail_bluntslide',
  'board_butter', 'board_hockey_stop', 'board_land_soft', 'board_land_sketchy', 'board_land_hard', 'board_celebrate',
  'board_gate_hop', 'board_skate_push', 'board_idle', 'board_wall_ride', 'board_land_spot',
  ...Object.keys(LF2_CLIP_DEFS),
];
export const UNUSED_CLIPS = ['board_bail_faceplant', 'board_bail_backslam', 'board_getup', 'board_uber_superman', 'board_uber_onefoot'];

/** The animator's view of the rider: built by the game (and the tests) from the simulation each frame. */
export function riderState(r, { zone = false, paused = false } = {}) {
  return {
    mode: r.mode, speed: r.speedNow ?? r.speed, steer: r.steer, switch: r.switch,
    grind: r.grind ? { kind: r.grind.kind, style: r.grind.style, shape: r.grind.q?.shape } : null,
    zone: zone || r.railZone || r.wallZone, press: r.pressT > 0, trick: r.tricks.view(),
    // LF2: which end a press is on ('tail' or 'nose'; null while a butter spins: the butter's own clip)
    pressEnd: r.pressT > 0 && r.jib && r.jib.ground && !r.jib.ground.spin ? r.jib.ground.end : null,
    // (P11) the pressed end through a butter too, and the butter's way round (-1 left, 1 right, 0 none)
    pressSide: r.pressT > 0 && r.jib && r.jib.ground ? r.jib.ground.end : null,
    butter: r.pressT > 0 && r.jib && r.jib.ground && r.jib.ground.spin ? r.jib.ground.spin.sign : 0,
    // (P13) how long the press has been held (s): a drag down shows the jump's crouch before it reads as a tail press
    pressT: r.pressT || 0,
    // (plan step 4) the jib's own spin (a butter, a switch-up: rad), for the arms' counter to the turn
    jibYaw: r.jib ? r.jib.spinYaw || 0 : 0,
    // (plan step 10) the speed check: the edge it skids on (-1 heel, 1 toe) while it lasts, else 0; and a thumb-down
    // that is the pop's crouch (never a press)
    speedCheck: r.checkT > 0 ? (r.checkSide || 1) : 0, popPrep: !!r.popPrep,
    // pipe plan P4: a lip stall or handplant in progress, as the pipe thread's jib.lip gives it
    // ({ kind: 'plant' | 'stall', end: 'tail' | 'nose', side: -1 | 1 }), else null
    lip: r.jib && r.jib.lip ? { kind: r.jib.lip.kind, end: r.jib.lip.end || 'tail', side: r.jib.lip.side || 1 } : null,
    airLeft: r.mode === 'AIR' && r.landing ? Math.max(0, r.landing.time - (r.time - (r.landingAt ?? r.time))) : 0,
    // flow layer plan 2.6: the circle's clock (the per-step prediction over the last 0.6 s), the body's one clock for the
    // landing; 0 when there is no window (an air under LANDING.MIN_AIR, so a small hop never pre-loads)
    landLeft: typeof r.landView === 'function' ? (r.landView()?.left ?? 0) : 0,
    paused,
    // control review: the take-off set (read-only), and whether the duck is held
    set: typeof r.setView === 'function' ? r.setView() : null, duck: (r.duckT || 0) > 0,
    // animation plan A1: a pop kept for the kicker's lip (the snap holds the coil to the lip); the finger's pull and
    // push (riderFrame sets them from the recogniser; 0 here)
    armed: !!r.popAt, pull: 0, push: 0,
    // pipe plan P3: riding up a locked wall (the transition crouch)
    wallLock: !!(r.wallRide && r.wallRide.lock && r.wallRide.ws > 0),
  };
}

export function createRiderAnim() {
  const pack = boardPack();
  const L = pack.layout;
  const video = videoClips(L);
  // the clips keyed from the video take the place of the pack's clips of the same name
  const lf = lf2(L);
  const clip = (n) => { const c = video.get(n) || lf.get(n) || pack.clips.get(n); if (!c) throw new Error(`no clip ${n}`); return c; };
  const pose = new Pose(L);
  const tmp = new Pose(L);
  const upper = maskFor(L, 'upper');
  // P4: the rider without the board's turn (a hop on a rail must not turn back a board held across it)
  const noBoard = new Uint8Array(L.nb).fill(255);
  for (const b of ['board', 'nose', 'tail']) if (L.index[b] != null) noBoard[L.index[b]] = 0;

  // looping base clips: { w (eased weight), t (own clock) }
  const base = new Map();
  const baseOf = (n) => { let b = base.get(n); if (!b) { b = { w: 0, t: 0, target: 0, mirror: false }; base.set(n, b); } return b; };
  // one-shots on top: { name, t, end, w, fadeIn, fadeOut, mask, rate }
  const shots = [];
  // the grab layer (stage 2): the grab's body shape cross-fades by GRAB_BODY_MIX, weighted by the reach squared
  // (the board comes to the hand after the hand starts); each hand reaches on its own spring, along an arc, to a
  // grip that glides along the board when the same hand changes grab
  const tmp2 = new Pose(L);
  const grab = { name: null, req: null, reqT: 0, lastSwitch: -9, prevBlend: 0, hold: 0, mix: new Map(), wanted: false, body: spring(),
    hands: { L: { r: spring(), mount: null, from: null, glide: spring(1) }, R: { r: spring(), mount: null, from: null, glide: spring(1) } } };
  const seedW = spring(), sinkSp = spring(), windSp = spring(), duckSp = spring(), checkSp = spring();
  // animation plan A1: the coil's depth (pull, armed) and shape weight, the flinch, the side flick's wind
  const coilSp = spring(), coilW = spring(), flinchSp = spring(), flickSp = spring(), pushSp = spring();
  let slashT = 9, carveOut = 0;
  let windSign = 1, lastCharge = 0, checkT = 9, flinchT = 9, flickT = 9, flickDir = 1, coilAt = 0;
  const rideW = spring(), armSp = spring();
  let crouch = 0, crouchV = 0, sinkDepth = 0, sinkT = 9, sinkHold = ANIM.SINK_HOLD, lastYaw = 0, spinning = 0, look = 0, time = 0, pushT = 0;
  let mirrored = false;
  // P4: the feet's swap between bindings (the legs shown last frame, the legs at the swap, its clock)
  let legFrom = null, swapT = 9, railStyled = false, railOutT = 9;
  const legFromSet = new Float64Array(24), _sa = [0, 0, 0, 1], _sb = [0, 0, 0, 1];
  // LF2: the landing after an air of LANDFX.MIN_AIR or more ({ t since touchdown, low, out (s), clip, side }), the
  // air's predicted length (from the take-off), the STOMPs in a row, and the press's own settle
  let land = null, airTotal = 0, stompRow = 0;
  let lastSide = 1;
  // ---- the flow layer (FABLE-FLOW-LAYER-PORT-PLAN 2.3, 2.4): see applyFlow() ----
  const tflow = createTrickFlow(), trickInfo = tflow.out;
  let lastTrickSign = 1;
  const flow = createFlowLayer(), ownSp = spring(), stageSp = spring(), armSp2 = spring();
  const flowInfo = { phase: 'ground', stretch: 1, own: 0, apply: 0, refH: 0, refP: 0, hipNow: 0, hipWant: 0, pitchNow: 0, pitchWant: 0 };
  const refMix = spring(1), yieldSp = spring(1); let refFrozen = false, frozenH = 0, frozenP = 0;
  let hitUntil = -1; // s of animator time: a knockback or a smack's stagger keeps the layer off
  const REFS = new Map(), refTmp = new Pose(L), mNow = { hip: 0, phi: 0, fx: 0, fz: 1 };
  const _fp0 = [0, 0, 0], _fq0 = [0, 0, 0, 1], _fa = [0, 0, 0], _fb = [0, 0, 0], _ff = [0, 0, 0], _fzero = [0, 0, -1];
  /** The pose's hips height above the board and the spine's forward pitch (hips to the shoulders' midpoint, in the figure's own front). */
  function measureBody(p, o) {
    riderWorld(p, 'hips', _fp0, _fq0);
    const hx = _fp0[0], hy = _fp0[1], hz = _fp0[2];
    o.hip = hy - p.t[L.tindex.board * 3 + 1];
    qrot(_fq0, _fzero, _ff);
    const fl = Math.hypot(_ff[0], _ff[2]) || 1;
    o.fx = _ff[0] / fl; o.fz = _ff[2] / fl;
    riderWorld(p, 'armL', _fa, _fq0); riderWorld(p, 'armR', _fb, _fq0);
    const sx = (_fa[0] + _fb[0]) / 2 - hx, sy = (_fa[1] + _fb[1]) / 2 - hy, sz = (_fa[2] + _fb[2]) / 2 - hz;
    o.phi = Math.atan2(sx * o.fx + sz * o.fz, sy);
    return o;
  }
  /** A clip's own height and pitch at its first key (cached): the stance reference table of plan 2.3. */
  function refOf(n) {
    let r = REFS.get(n);
    if (!r) { sampleClip(clip(n), 0, refTmp); r = measureBody(refTmp, { hip: 0, phi: 0, fx: 0, fz: 1 }); REFS.set(n, r); }
    return r;
  }
  // which base clips the flow layer owns the height of (the ride's own is the reference), which keep a share of their own
  // drop (the speed tuck, the gold zone's preload: FLOWLAYER.TUCK_KEEP), and which keep the ride's / the air's pitch
  const OWN_H = new Set(['board_ride', 'board_carve_toe', 'board_carve_heel', 'board_land_low', 'board_air', 'board_land_spot', 'board_land_reach', 'board_flip_tuck', 'board_spin_l', 'board_spin_r']);
  const TRIM_H = new Set(['board_tuck', 'board_preload']);
  // the stage each phase's output is applied from (FLOWLAYER.STAGE: 1 nothing, 2 the landing, 3 the crouch and pop, 4 the
  // carve, 5 the air): the ground phase is the neutral's (and, from stage 4, the carve's: until then the old knee load stays)
  const PHASE_STAGE = { prepare: 2, absorb: 2, hold: 2, recover: 2, crouch: 3, pop: 3, ground: 3, air: 3, off: 5 };
  /** The stage-by-stage flow layer: step it, set the body's height and pitch by ownership, add the arms. */
  // (a hand on the board is not a hand held out: with a grab on, the flow layer keeps its own air and its pre-landing load,
  // which brings the board up to the hand; the grab's own arms and reach stay as they were, T5 builds the rest)
  const airTarget = () => (grab.wanted ? null : trickInfo.air);
  function applyFlow(pose, s, dt, tr, bodyW) {
    const F = FLOWLAYER;
    const ride = s.mode === 'RIDE' && !s.press && !s.paused && !s.lip && pushT <= 0 && time >= hitUntil;
    const air = s.mode === 'AIR';
    const cv = s.carve, stg = F.STAGE;
    const ch = ride && s.duck && s.set ? clamp(s.set.charge, 0, 1) : 0;
    const spinK = s.tp ? smooth01((Math.abs(s.tp.omega) - ANIM.SPIN_FROM) / (ANIM.SPIN_FULL - ANIM.SPIN_FROM)) : 0;
    const o = flow.step(dt, {
      mode: ride ? 'ride' : air && time >= hitUntil ? 'air' : 'off', speed: s.speed,
      edge: stg >= 4 && !land ? (cv ? Math.min(cv.load, s.fingerSteer != null ? Math.abs(s.fingerSteer) : 1) : Math.abs(s.steer)) : 0,
      crouch: stg >= 3 ? ch : 0, pull: stg >= 3 ? clamp(s.pull || 0, 0, 1) : 0, armed: stg >= 3 && ride && s.armed,
      turn: cv ? Math.abs(cv.edge) : Math.abs(s.steer), tuck: stg >= 5 ? spinK : 0, airLeft: s.landLeft || 0, airSince: s.airSince,
      // the trick layer's air (4.2): the reach, the tuck, the open; the pre-landing load is then its reach's
      air: TRICKLAYER.ON ? airTarget() : null, noPrepare: TRICKLAYER.ON && trickInfo.reachMode && !grab.wanted
    });
    // ownership (2.4): the layer's share of the body now
    const trick = air && tr.active && tr.active !== 'shifty';
    const to = time < hitUntil ? 0 : ride ? (slashT < 0.4 ? 0.5 : 1) : air ? (trick && !(TRICKLAYER.ON && TRICKLAYER.STAGE >= 4) ? 0 : 1) * (1 - bodyW) : 0; // (T4: the layer's air targets own the body through a trick)
    crit(ownSp, to, air ? FLOWLAYER.OWN_T_AIR : FLOWLAYER.OWN_T, dt);
    // the stage's share: a phase not yet taken over by the layer is the old body's, eased over OWN_T so a stage's edge never snaps
    // (and the whole landing sequence, the ride-out carve included, is the layer's from stage 2: a second squat as the
    // old law takes over at the end of it would undo the absorb; the hand back eases over STAGE_OUT_T)
    const stageOn = stg >= (PHASE_STAGE[o.phase] ?? 99) || (stg >= 2 && !!land) || (stg >= 3 && o.crouch > 0.02);
    // (the crouch and the pop answer the finger and the take-off: their share comes in fast)
    crit(stageSp, stageOn ? 1 : 0, stageOn ? (o.crouch > 0.02 || o.phase === 'pop' ? FLOWLAYER.OWN_T_FAST : FLOWLAYER.OWN_T) : FLOWLAYER.STAGE_OUT_T, dt);
    const own = clamp(ownSp.x, 0, 1), apply = own * clamp(stageSp.x, 0, 1);
    flowInfo.phase = o.phase; flowInfo.stretch = o.stretch; flowInfo.own = own; flowInfo.apply = apply;
    if (apply < 1e-4) return;
    // the stance's reference: the ride's own, the tuck's and the preload's trimmed to TUCK_KEEP of their drop
    const R = refOf('board_ride'), A = refOf('board_air');
    let refH = 0, refP = 0, wsum = 0;
    for (const [n, b] of base) {
      if (b.w <= 0) continue;
      const r0 = refOf(n);
      wsum += b.w;
      refH += b.w * (OWN_H.has(n) ? R.hip : TRIM_H.has(n) ? R.hip + (r0.hip - R.hip) * F.TUCK_KEEP : r0.hip);
      refP += b.w * (n === 'board_land_low' ? R.phi : n === 'board_land_spot' || n === 'board_land_reach' ? A.phi : r0.phi);
    }
    if (wsum > 0) { refH /= wsum; refP /= wsum; } else { refH = R.hip; refP = R.phi; }
    // the reference is frozen from touchdown to the end of the recover (the clips cross-fade under the held pose, and the
    // height must not follow them), then eased to the live one over REF_EASE_T
    const landing = o.phase === 'absorb' || o.phase === 'hold' || o.phase === 'recover';
    if (landing && !refFrozen) { refFrozen = true; frozenH = refH; frozenP = refP; }
    if (!landing) refFrozen = false;
    crit(refMix, landing ? 0 : 1, FLOWLAYER.REF_EASE_T, dt);
    if (landing || refMix.x < 0.999) { const k = clamp(refMix.x, 0, 1); refH = frozenH + (refH - frozenH) * k; refP = frozenP + (refP - frozenP) * k; }
    const FLOOR = R.hip - (1 - F.STRETCH_MIN) * F.LEG_TRAVEL;
    const m = measureBody(pose, mNow);
    let wantH = refH + o.hip;
    { const sw = 0.03; if (wantH < FLOOR + sw) wantH = FLOOR + sw * Math.exp((wantH - FLOOR - sw) / sw); }
    const wantP = refP + o.pitch;
    flowInfo.refH = refH; flowInfo.refP = refP; flowInfo.hipNow = m.hip; flowInfo.hipWant = wantH; flowInfo.pitchNow = m.phi; flowInfo.pitchWant = wantP;
    if (stg < 2) return; // stage F1: stepped and measured, owning nothing
    pose.t[L.tindex.root * 3 + 1] += apply * (wantH - m.hip);
    const dphi = apply * (wantP - m.phi);
    if (Math.abs(dphi) > 1e-5) {
      // tilt the spine toward the figure's own front: about (up x front)
      rotateBody(pose, 'torso', m.fz, 0, -m.fx, dphi * 0.6);
      rotateBody(pose, 'chest', m.fz, 0, -m.fx, dphi * 0.4);
      rotateBody(pose, 'head', m.fz, 0, -m.fx, -dphi * 0.5);
    }
    if (stg >= 5) {
      let shotW = 0;
      for (const sh of shots) shotW = Math.max(shotW, sh.w * smooth01(Math.min(clamp(sh.t / sh.fadeIn, 0, 1), clamp((sh.end + sh.fadeOut - sh.t) / sh.fadeOut, 0, 1))));
      crit(armSp2, apply * (1 - shotW) * F.ARMS_GAIN, 0.12, dt);
      const lift = o.arms * F.ARM_LIFT * F.GAIN * clamp(armSp2.x, 0, 1);
      if (Math.abs(lift) > 1e-4) {
        pose.getQ('armL', _fq0); qmul(_fq0, qaxis(0, 0, 1, -lift, _sa), _fq0); pose.setQ('armL', _fq0[0], _fq0[1], _fq0[2], _fq0[3]);
        pose.getQ('armR', _fq0); qmul(_fq0, qaxis(0, 0, 1, lift, _sa), _fq0); pose.setQ('armR', _fq0[0], _fq0[1], _fq0[2], _fq0[3]);
      }
    }
  }
  /** The stand-up after a landing: a STOMP's flourish by what the air was, else the grade's own. */
  function rideoutClip(grade, e) {
    if (grade === 'SKETCHY') return 'board_rideout_sketchy';
    if (grade !== 'STOMPED') return 'board_rideout';
    const tr = e.tricks || [];
    if (stompRow >= LANDFX.IN_A_ROW) return 'board_rideout_c';
    if (tr.some((t) => t.family === 'flip') || (e.airTime || 0) >= ANIM.BIG_AIR || (e.drop || 0) >= ANIM.BIG_DROP) return 'board_rideout_b';
    if (tr.some((t) => t.family === 'spin')) return 'board_rideout_a';
    return 'board_rideout';
  }
  /** The side of the air's last spin (-1 left, 1 right), or 0. */
  function spinSide(e) {
    const sp = (e.tricks || []).filter((t) => t.family === 'spin' && t.side);
    return sp.length ? (sp[sp.length - 1].side === 'left' ? -1 : 1) : 0;
  }
  /** The landing animation ends early (a pop, a rail, a press, a respawn): the stand-up fades over `f` s. */
  function endLand(f) {
    land = null;
    for (const o of shots) if (RIDEOUT_CLIPS.includes(o.name) && o.t < o.end) { o.end = o.t; o.fadeOut = f; }
  }

  function play(name, { w = 1, fadeIn = 0.06, fadeOut = 0.12, mask = null, end = null, rate = 1 } = {}) {
    const c = clip(name);
    // one of each at a time
    for (let i = shots.length - 1; i >= 0; i--) if (shots[i].name === name) shots.splice(i, 1);
    shots.push({ name, t: 0, end: end ?? c.duration, w, fadeIn, fadeOut, mask, rate });
  }

  const api = {
    pose,
    clips: () => [...base.entries()].filter(([, b]) => b.w > 0.01).map(([n]) => n).concat(shots.map((s) => s.name), [...grab.mix.entries()].filter(([, m]) => m.w > 0.01).map(([n]) => GRAB[n].clip)),
    event(e) {
      switch (e.type) {
        case 'takeoff':
          if (FLOWLAYER.ON) flow.takeoff(e.kind);
          if (TRICKLAYER.ON) tflow.takeoff({ kind: e.kind, air: e.air || 0, tier: e.tier ? ['LATE', 'POPPED', 'SET', 'WOUND'].indexOf(String(e.tier).toUpperCase()) : 2, wind: e.set && e.set.wind ? e.set.wind : 0 });
          airTotal = e.air || 0;
          endLand(0.12);
          if (e.kind === 'push') { play('board_push_off', { fadeIn: 0.04, fadeOut: 0.15 }); break; }
          if (e.kind === 'pop' || e.kind === 'perfect-pop' || e.kind === 'rail-end') {
            // (P4: off a styled stance, the board held across the rail, the pop fades in over 0.1 s)
            play(api.switch ? 'board_nollie' : 'board_ollie', { w: 1, fadeIn: e.kind === 'rail-end' && railStyled ? 0.1 : 0.06 });
            // out of a duck (or a coil, animation plan A1) the legs are already loaded: start at the loaded key, so
            // the body does not rise and dip
            if (lastCharge > 0.3 || coilAt > 0.04) { const o = shots[shots.length - 1]; o.t = ANIM.POP_LOADED; o.fadeIn = 0.02; }
          }
          // (FABLE-RIDE-LEAN-AND-FLOW-PLAN P3: a lip's or a terrain take-off's half-weight pop fades in over 0.1 s, was 0.06:
          // with the finger steering through the lip the body moved 9 cm in the first frame)
          else if (e.kind === 'quarter' || e.kind === 'lip') play('board_ollie', { w: 0.6, fadeIn: 0.1 });
          else play('board_ollie', { w: 0.4, fadeIn: 0.1 });
          break;
        case 'land': {
          if (e.rail) break; // the grind's own enter clip
          const tl3 = TRICKLAYER.ON && FLOWLAYER.ON && TRICKLAYER.STAGE >= 3;
          // (T3: board_land_hard is the HARD grade's alone, a high drop that was not cased lands on the soft clip)
          const hard = tl3 ? !!e.cased : (e.drop || 0) > 3;
          const name = hard ? 'board_land_hard' : e.grade === 'SKETCHY' ? 'board_land_sketchy' : 'board_land_soft';
          const drop = e.drop || 0;
          const grade = e.stomp === 'STOMPED' ? 'STOMPED' : e.grade;
          if (e.stomp === 'STOMPED') stompRow++; else stompRow = 0;
          const long = LANDFX.ON && (e.airTime ?? airTotal) >= LANDFX.MIN_AIR && !e.wall;
          if (long) {
            // LF2: the clip plays to its deepest fold and fades into the held low ride
            const depth = hard ? 1.6 : grade === 'SKETCHY' ? 1.2 : 1;
            play(name, { fadeIn: 0.05, end: 0.07 + 0.04 * depth, fadeOut: ANIM.FOLD_OUT });
            land = { t: 0, low: ANIM.LAND_LOW[grade] ?? ANIM.LAND_LOW.CLEAN, out: ANIM.RIDEOUT[grade] ?? ANIM.RIDEOUT.CLEAN, grade, side: 0, standing: false,
              clip: rideoutClip(grade, e), spin: spinSide(e), ev: e };
          } else { land = null; play(name, { fadeIn: 0.05, fadeOut: 0.2 }); }
          if (FLOWLAYER.ON) {
            const kind = e.cased ? 'HARD' : e.stomp === 'STOMPED' ? 'STOMPED' : e.stomp === 'GOOD' ? 'GOOD' : e.grade;
            const prof = tl3 ? TRICKLAYER.LAND[kind] || TRICKLAYER.LAND.CLEAN : null, ta = e.airTime ?? airTotal;
            const big = 1 + (TRICKLAYER.BIG_K - 1) * smooth01((ta - 0.8) / (TRICKLAYER.BIG_AIR - 0.8));
            const rot = tl3 ? TRICKLAYER.ROT_DEPTH * Math.min(1, Math.abs(e.turned || 0) / TRICKLAYER.ROT_FULL) : 0;
            flow.land({ kind, impact: e.impact || 0, air: ta, prof, big, rot });
            if (TRICKLAYER.ON) tflow.land({ kind, air: e.airTime ?? airTotal, turned: e.turned || 0, impact: e.impact || 0 });
            // 2.6: the held low ride and the stand-up take their times from the layer (absorb + hold, then the recover); a
            // STOMP's flourish keeps its own time for the arms
            if (land && FLOWLAYER.STAGE >= 2) {
              const K = FLOWLAYER.LAND_DEPTH[kind] !== undefined ? kind : 'CLEAN', hop = flow.state.hop;
              land.low = (FLOWLAYER.ABSORB_TIME[K] + FLOWLAYER.HOLD_TIME[K]) * hop;
              land.out = Math.max(FLOWLAYER.RECOVER_TIME[K], land.grade === 'STOMPED' ? ANIM.RIDEOUT.STOMPED : 0);
              if (prof) { land.low = (prof.down + prof.hold) * hop; land.out = prof.up; }
            }
          }
          const k = drop > 4 ? ANIM.CROUCH_LAND + (ANIM.CROUCH_LAND_BIG - ANIM.CROUCH_LAND) * smooth01((drop - 4) / (ANIM.CROUCH_BIG_DROP - 4)) : ANIM.CROUCH_LAND;
          sinkDepth = Math.min(ANIM.CROUCH_MAX, ANIM.SINK_PER_KICK * k * clamp(0.5 + drop / 4, 0.5, 1.6) * (e.stomp === 'STOMPED' ? ANIM.STOMP_KICK : 1)); sinkT = 0;
          // air plan LF1: the crouch holds by grade (the video's held crouch after a STOMP)
          sinkHold = LANDFX.ON ? (LANDFX.HOLD[e.stomp === 'STOMPED' ? 'STOMPED' : e.grade] ?? ANIM.SINK_HOLD) : ANIM.SINK_HOLD;
          break;
        }
        // control review L1: a STOMP touched late (after the land event) still gets its knees-absorb
        case 'stomp': if (FLOWLAYER.ON && e.late && e.kind === 'STOMPED') flow.stomp(TRICKLAYER.ON && TRICKLAYER.STAGE >= 3 ? TRICKLAYER.LAND.STOMPED : null);
          if (TRICKLAYER.ON && e.late && e.kind === 'STOMPED') tflow.stomp(); if (e.late && e.kind === 'STOMPED' && sinkT < 0.5) {
          sinkDepth *= ANIM.STOMP_KICK; sinkT = Math.min(sinkT, ANIM.SINK_HOLD * 0.5); if (LANDFX.ON) sinkHold = LANDFX.HOLD.STOMPED;
          // LF2: a late STOMP still holds low and stands up with its flourish
          if (land && !land.standing && land.grade !== 'STOMPED') { stompRow++; land.grade = 'STOMPED'; land.low = FLOWLAYER.ON && FLOWLAYER.STAGE >= 2 ? land.low : ANIM.LAND_LOW.STOMPED; land.out = ANIM.RIDEOUT.STOMPED; land.clip = rideoutClip('STOMPED', land.ev); }
        } break;
        case 'grind-style': railStyled = e.style !== '5050'; break;
        case 'grind': railStyled = false; play('board_rail_enter', { fadeIn: 0.03, fadeOut: 0.3, mask: noBoard }); crouchV -= 0.4; break;
        // (P4: out of a rail the air's rate limit starts fully on, seeded from the pose shown, so the board held across
        // the rail turns back at the air's pace, not in the first frame; the exit fades in over 0.14 s, was 0.06)
        case 'grind-end':
          filt.on.x = 1; filt.on.v = 0; railOutT = 0;
          railStyled = !!(e.style && e.style !== '5050') || railStyled;
          if (e.how === 'end') play('board_rail_exit', { fadeIn: 0.14, fadeOut: 0.15 });
          break;
        // (FABLE-RIDE-LEAN-AND-FLOW-PLAN P3: in over 0.12 s and out over 0.22, was 0.06 and 0.12: the head moved 26 cm
        // in a frame; the ride layer goes to half while it plays)
        case 'slash': play('board_hockey_stop', { w: 0.8, rate: 0.5, end: 0.2, fadeIn: 0.12, fadeOut: 0.22 }); slashT = 0; break;
        // physics audit C4: a smack staggers the rider (the sketchy landing's arms-out check and recover, about the
        // sim's 0.45 s r.stagger) and jolts the crouch; a beam tap or wire tap gives a small kick of the legs
        // collisions stage C8: a knockback plays its own clip and stands up sketchy at the knock's exit; a BUMP is the
        // sketchy landing's first 0.3 s at 0.6 weight; a CLIP is the flinch (the arms pulled in for a moment)
        case 'smack':
          hitUntil = time + (e.knockback ? 0.7 : 0.2); // flow layer 2.4: off while the knockback plays, 0.2 s for a stagger
          if (e.knockback) { play('board_knockback', { fadeIn: 0.03, fadeOut: 0.15 }); crouchV -= 0.8; break; }
          play('board_land_sketchy', { fadeIn: 0.04, fadeOut: 0.2, end: 0.5 }); crouchV -= 0.5; break;
        case 'knock-exit': play('board_rideout_sketchy', { fadeIn: 0.12, fadeOut: 0.2 }); break;
        case 'wall': case 'air-hit':
          if (e.smack) break;
          if (e.sev === 'bump') { hitUntil = time + 0.2; play('board_land_sketchy', { w: 0.6, fadeIn: 0.04, fadeOut: 0.15, end: 0.3 }); crouchV -= 0.25; }
          else if (e.sev === 'clip') flinchT = 0;
          break;
        case 'pop-held': crouchV -= 0.3; break; // pipe plan P3: a pop taken on a wall compresses the rider
        case 'graze': if (e.how === 'tap' || e.how === 'wire' || e.how === 'roof') crouchV -= 0.25; break;
        case 'tow': if (e.phase === 'on') play('board_gate_hop', { fadeOut: 0.2 }); break;
        case 'respawn': flow.reset(); tflow.reset(); hitUntil = -1; pushT = 1.0; stompRow = 0; endLand(0.05); break;
        case 'celebrate': play('board_celebrate', { mask: upper, fadeIn: 0.1, fadeOut: 0.2 }); break;
        case 'trick-check': checkT = 0; break;
        // active-reload A2: a flourish is the arms' check gesture, off the board
        case 'trick-flourish': if (TRICK.FILL) checkT = 0; break;
        // animation plan A1: a first finger down (the game sends it; on the snow a flinch, in the air the legs set),
        // a side flick on the snow
        case 'touch': flinchT = 0; break;
        case 'flick-wind': flickT = 0; flickDir = e.dir === 'left' ? 1 : -1; break;
        case 'grab-jam': case 'land-jam': checkT = 0; break; // active-reload plan R2: a jam opens the arms (animation only)
        case 'trick-start':
          // the pop gives way to the trick: it fades out over POP_CUT from where it is
          if (e.kind !== 'shifty') for (const o of shots) if (o.name === 'board_ollie' || o.name === 'board_nollie') { if (o.t < o.end) { o.end = o.t; o.fadeOut = ANIM.POP_CUT; } }
          if (TRICKLAYER.ON && e.kind !== 'shifty') tflow.trickStart({ kind: e.kind, sign: lastTrickSign });
          break;
        case 'grab': if (TRICKLAYER.ON) tflow.grabStart({ peaked: !!e.peaked, lead: 0 }); break;
        default: break;
      }
    },
    switch: false,
    /** The grab layer's state (tools). */
    get grabState() { return grab; },
    /** True while a mirrored clip (the lipslide) leads: the right foot is then on the front binding. */
    get mirrored() { return mirrored; },
    /** The flow layer's state for the tests, the strips and ?flowdebug=1 (read-only; the same object every call). */
    get flow() { return flowInfo; },
    /** The trick layer's outputs (FABLE-TRICK-JUMP-LANDING-ANIMATION-PLAN 4.1): read-only; stage T1 steps it and owns nothing. */
    get trick() { return trickInfo; },
    /** P4: true while the legs swing between the bindings (the feet are off them on purpose). */
    get swapping() { return swapT < ANIM.SWAP_T; },
    /** P3: the ride-out carve's bump on the steer (LF2), for the carve signal (riderFrame reads it, a frame late). */
    get carveOut() { return carveOut; },
    update(dt, s) {
      time += dt;
      api.switch = s.switch;
      const tr = s.trick;
      // ---- the trick layer (FABLE-TRICK-JUMP-LANDING-ANIMATION-PLAN 4.2): stepped first, everything below may read it; stage T1 owns nothing ----
      if (tr && tr.sign) lastTrickSign = tr.sign < 0 ? -1 : 1;
      if (TRICKLAYER.ON) {
        const tg = s.trick, off = s.mode === 'GRIND' || !!s.press || !!s.paused || !!s.lip || time < hitUntil;
        tflow.step(dt, {
          mode: off ? 'off' : s.mode === 'AIR' ? 'air' : s.mode === 'RIDE' ? 'ride' : 'off',
          active: tg ? tg.active : null, sign: tg ? tg.sign : 0, progress: tg ? tg.progress : 0, target: tg ? tg.target : 0, omega: s.tp ? s.tp.omega : 0,
          canGrow: !!s.canGrow, airT: 0, airLeft: s.airLeft || 0, landLeft: s.landLeft || 0, peak: s.peak || null,
          grab: !!(tg && tg.grab), grabReach: grab ? Math.max(grab.hands.L.r.x, grab.hands.R.r.x) : 0, switch: !!s.switch, speed: s.speed || 0,
        });
      }
      // ---- LF2: the landing's low ride, the stand-up and the carve out ----
      if (land && (s.mode !== 'RIDE' || s.press || s.paused || s.lip)) endLand(0.12);
      let steer = s.steer;
      carveOut = 0;
      slashT += dt;
      if (land) {
        if (!land.side) { land.side = Math.abs(s.steer) > 0.05 ? Math.sign(s.steer) : land.spin || (lastSide = -lastSide); }
        land.t += dt;
        if (!land.standing && land.t >= land.low) {
          land.standing = true;
          const c = clip(land.clip);
          play(land.clip, { fadeIn: 0.1, fadeOut: 0.15, rate: c.duration / land.out });
        }
        const u = (land.t - land.low) / ANIM.CARVE_OUT_T;
        carveOut = u > 0 && u < 1 ? land.side * ANIM.CARVE_OUT * Math.sin(Math.PI * u) : 0;
        steer = clamp(steer + carveOut, -1, 1);
        if (land.t >= land.low + Math.max(land.out, ANIM.CARVE_OUT_T)) land = null;
      }
      // ---- base targets ----
      for (const b of base.values()) b.target = 0;
      const set = (n, w, mirror = false) => { const b = baseOf(n); b.target += w; b.mirror = mirror; };
      if (s.paused) set('board_idle', 1);
      else if (pushT > 0) set('board_skate_push', 1);
      else if (s.mode === 'AIR') {
        // stage 3: the body follows the shown turn rate. The tuck deepens with it for every kind of rotation, the
        // spin clips give the arms' shape at half weight, and the last SPOT_BEFORE always reaches for the landing
        const dy = s.tp ? Math.abs(s.tp.omega) * DEG : Math.abs(tr.yaw - lastYaw) / Math.max(dt, 1e-4);
        spinning = approach(spinning, dy > 1 || Math.abs(tr.shifty) > 0.05 ? 1 : 0, 12, dt);
        const spin = s.tp ? smooth01((Math.abs(s.tp.omega) - ANIM.SPIN_FROM) / (ANIM.SPIN_FULL - ANIM.SPIN_FROM)) : spinning;
        const spot = s.airLeft > 0 ? smooth01(1 - s.airLeft / ANIM.SPOT_BEFORE) : 0;
        // LF2: the last LANDFX.REACH of a long air reaches for the snow
        const reach = LANDFX.ON && airTotal >= LANDFX.MIN_AIR && s.airLeft > 0 ? smooth01(1 - s.airLeft / LANDFX.REACH) : 0;
        const tuck = spin * (1 - spot), arms = 0.5 * spin * (1 - spot);
        set('board_flip_tuck', tuck);
        if (arms > 0) set((s.tp ? s.tp.omega > 0 : tr.sign < 0) ? 'board_spin_l' : 'board_spin_r', arms);
        if (spot > 0) set('board_land_spot', spot * (1 - reach));
        if (spot * reach > 0) set('board_land_reach', spot * reach);
        set('board_air', Math.max(0, 1 - tuck - arms - spot));
      } else if (s.lip) {
        // pipe plan P4: C9 the handplant, C8 the lip stall on the end that is on the coping (the board's own end:
        // the sim's ends are the travel's, so switch swaps them)
        const nose = (s.lip.end === 'nose') !== !!s.switch;
        set(s.lip.kind === 'plant' ? 'board_handplant' : nose ? 'board_lip_stall_nose' : 'board_lip_stall', 1);
      } else if (s.mode === 'GRIND' && s.grind && s.grind.kind === 'rail' && s.grind.shape === 'wall') {
        set('board_wall_ride', 1);
      } else if (s.mode === 'GRIND' && s.grind && s.grind.kind === 'rail') {
        set(RAIL_CLIP[s.grind.style] || 'board_rail_5050', 1, RAIL_MIRROR.has(s.grind.style));
      } else if (s.mode === 'GRIND') {
        set('board_tuck', 1); // the tow
      } else {
        // (FABLE-RIDE-LEAN-AND-FLOW-PLAN 2.3: by the carve's springed edge, plus the ride-out carve's bump)
        // (P3: riderFrame adds the ride-out carve to the steer the carve signal sees, so the board rolls with it too)
        const st = s.carve ? clamp(s.carve.edge, -1, 1) : clamp(steer * ANIM.CARVE_GAIN, -1, 1);
        // regular stance: the toes face the rider's right, so a right turn is a toeside carve (flipped when switch)
        const toe = s.switch ? -st : st;
        const tuck = smooth01((s.speed - ANIM.TUCK_FROM) / (ANIM.TUCK_FULL - ANIM.TUCK_FROM));
        // LF2: a press on one end tips the board (the sim's ends are the travel's: switch swaps them); a butter spin
        // keeps the butter
        const pressClip = s.pressEnd ? ((s.pressEnd === 'nose') !== !!s.switch ? 'board_press_nose' : 'board_press_tail') : 'board_butter';
        const special = s.press ? pressClip : s.zone && !land ? 'board_preload' : null;
        // the held low ride after a long landing
        const low = land && !land.standing ? 1 : 0;
        if (special) set(special, 1);
        else if (low) set('board_land_low', 1);
        else {
          // (the duck's shape is the coil layer below, animation plan A1)
          const carve = Math.abs(toe);
          set(toe > 0 ? 'board_carve_toe' : 'board_carve_heel', carve);
          set('board_tuck', (1 - carve) * tuck);
          set('board_ride', (1 - carve) * (1 - tuck));
        }
      }
      lastYaw = tr.yaw;
      if (pushT > 0) pushT -= dt;
      // ---- ease the weights, run the clocks, blend ----
      let acc = 0;
      // (P4: on a rail the stances cross-fade on a critically damped spring, RAIL_BLEND_T, not the exponential ease:
      // its first frames turned the board 90 deg at the full rate, the nose 12 cm a frame)
      const railBlend = s.mode === 'GRIND' && s.grind && s.grind.kind === 'rail';
      for (const [n, b] of base) {
        if (railBlend) { const sp = { x: b.w, v: b.v || 0 }; crit(sp, b.target, ANIM.RAIL_BLEND_T, dt); b.w = clamp(sp.x, 0, 1); b.v = sp.v; }
        else { b.w = approach(b.w, b.target, ANIM.BLEND_RATE, dt); b.v = 0; }
        if (b.w < 0.002 && b.target === 0) { b.w = 0; b.t = 0; continue; }
        b.t += dt;
        sampleClip(clip(n), b.t, tmp);
        if (b.mirror) tmp.mirror();
        acc += b.w;
        if (acc === b.w) pose.copy(tmp);
        else pose.blend(tmp, b.w / acc);
      }
      if (acc === 0) sampleClip(clip('board_ride'), time, pose);
      // ---- animation plan A1: the coil's shape, on its own fast spring (the base weights ease too slowly to follow
      // a finger), over the ride, the tuck or the gold zone's preload ----
      {
        const ride = s.mode === 'RIDE' && !s.press && !s.paused && !s.lip;
        const ch = ride && s.duck && s.set ? clamp(s.set.charge, 0, 1) : 0;
        const want = ride ? Math.max(0.5 * clamp(s.pull || 0, 0, 1), ch, s.armed ? 1 : 0) : 0;
        crit(coilW, want, s.armed ? ANIM.ARMED_IN : ANIM.COIL_IN, dt);
        const cw = clamp(coilW.x, 0, 1);
        if (cw > 1e-3) { sampleClip(clip('board_coil'), time, tmp); pose.blend(tmp, smooth01(cw)); }
      }
      // ---- grab layer ----
      const gb = s.mode === 'AIR' ? tr.grabBlend : 0;
      // the sim's blend only says wanted (rising or full) or not; the reach is the animator's own
      // (and let go GRAB_LET_GO before touchdown, so the body has opened to spot the landing by SPOT_BEFORE)
      const letGo = ANIM.GRAB_LET_GO;
      const wanted = s.mode === 'AIR' && !!tr.grab && gb > 0 && gb >= grab.prevBlend - 1e-6 && !(s.airLeft > 0 && s.airLeft < letGo);
      grab.prevBlend = gb;
      grab.wanted = wanted;
      const req = wanted ? grabName(tr, s) : null;
      if (req && req !== grab.name) {
        // a change is taken once asked for GRAB_SWITCH_HOLD, and at most once per GRAB_SWITCH_GAP
        // (a request seen this frame began on average half a frame ago)
        if (req !== grab.req) { grab.req = req; grab.reqT = -dt / 2; }
        grab.reqT += dt;
        const anyReach = grab.hands.L.r.x + grab.hands.R.r.x > 0.02;
        if (!grab.name || !anyReach || (grab.reqT >= ANIM.GRAB_SWITCH_HOLD && time - grab.lastSwitch >= ANIM.GRAB_SWITCH_GAP)) {
          const was = grab.name;
          // the event clock: a fresh grab began when the sim's blend started rising, up to a frame ago
          // (a change: as long ago as its hold and its gap were both met, within this frame)
          grab.lead = was ? clamp(Math.min(grab.reqT - ANIM.GRAB_SWITCH_HOLD, time - grab.lastSwitch - ANIM.GRAB_SWITCH_GAP), 0, dt) : clamp(gb * TRICK.GRAB_BLEND, 0, 0.05);
          grab.name = req; grab.lastSwitch = time - (was ? grab.lead : 0);
          const g = GRAB[req];
          for (const side of ['L', 'R']) {
            const h = grab.hands[side];
            if (g.hand !== side && g.hand !== 'B') continue;
            // the same hand changing grip glides along the board; a hand starting fresh goes straight to it
            if (h.mount && h.mount !== g.mount && h.r.x > 0.05) { h.from = h.mount; h.glide = spring(0); } else { h.glide = spring(1); h.from = null; }
            h.mount = g.mount;
          }
          if (!was) grab.hold = 0;
        }
      } else grab.req = null;
      const G = grab.name ? GRAB[grab.name] : null;
      let rMax = 0;
      for (const side of ['L', 'R']) {
        const h = grab.hands[side];
        const on = wanted && G && (G.hand === side || G.hand === 'B') && h.mount === G.mount;
        const len = Math.max(0.1, h.len || 0.5);
        // (A3) the reach's pace: GRAB_V_IN when there is time, quicker when the let-go is near, so the grab is still
        // seen at full reach for GRAB_SHOW s (the score counts it to the let-go)
        const avail = s.mode === 'AIR' && s.airLeft > 0 ? s.airLeft - letGo - ANIM.GRAB_SHOW : Infinity;
        h.vIn = avail > 0 ? clamp(len / avail, ANIM.GRAB_V_IN, ANIM.GRAB_V_IN_MAX) : ANIM.GRAB_V_IN_MAX;
        // the event clock: a fresh grab starts when the sim's blend says it began (up to a frame ago), and a let-go
        // when the air left crossed the let-go point, between two frames; so 30 and 120 fps show the same reach
        if (on && !h.on && grab.lead) reachStep(h, 1, len, grab.lead);
        else if (!on && h.on) { const o = s.airLeft > 0 && s.airLeft < letGo ? Math.min(dt, letGo - s.airLeft) : grab.lead || dt; reachStep(h, 1, len, dt - o); reachStep(h, 0, len, o); }
        else reachStep(h, on ? 1 : 0, len, dt);
        h.on = !!on;
        h.r.x = clamp(h.p, 0, 1);
        crit(h.glide, 1, ANIM.GRAB_MOUNT_GLIDE, dt);
        rMax = Math.max(rMax, h.r.x);
      }
      grab.lead = 0;
      if (rMax < 1e-3 && !wanted) { grab.name = null; grab.hands.L.mount = grab.hands.R.mount = null; }
      // the body shapes: one weight per grab, cross-faded, all times the reach squared
      let mixSum = 0;
      for (const n of Object.keys(GRAB)) {
        let m = grab.mix.get(n);
        const want = grab.name === n ? 1 : 0;
        if (!m) { if (!want) continue; m = spring(); m.tweak = spring(); grab.mix.set(n, m); }
        crit(m, want, ANIM.GRAB_BODY_MIX, dt);
        // each grab its own tweak, so a change of grab never swaps the board's turn at once
        { const tw = want && wanted && tr.grabT >= ANIM.TWEAK_AFTER && GRAB[n].tweak ? 1 : 0; crit(m.tweak, tw, tw ? ANIM.TWEAK_IN : ANIM.TWEAK_OUT, dt); }
        m.w = clamp(m.x, 0, 1);
        if (m.w < 1e-3 && !want) { grab.mix.delete(n); continue; }
        mixSum += m.w;
      }
      // (A3) the body's shape follows the reach on its own clock, so the hand's rest point never runs off with it
      // (A3's staged let-go: from the let-go the shape unwinds on its own clock, GRAB_BODY_T_OUT, not after the hand)
      const letting = s.mode === 'AIR' && s.airLeft > 0 && s.airLeft < letGo + ANIM.GRAB_BODY_LEAD;
      // (rider jank J4: every unwind is on that clock, a grab let go early too: following the hand out at GRAB_BODY_T
      // took the shape off at up to 4.9 of its weight a second, the head 6.6 cm a frame out of a stalefish)
      const out = letting || (!wanted && rMax < grab.body.x);
      crit(grab.body, letting ? 0 : rMax, out ? ANIM.GRAB_BODY_T_OUT : ANIM.GRAB_BODY_T, dt);
      const bodyW = clamp(grab.body.x, 0, 1) ** 2;
      if (mixSum > 0 && bodyW > 1e-4) {
        // breathe inside the hold window
        grab.hold += dt;
        let acc = 0, first = true;
        for (const [n, m] of grab.mix) {
          const c = clip(GRAB[n].clip);
          const [h0, h1] = c.hold || [c.duration * 0.3, c.duration * 0.7];
          sampleClip(c, h0 + (h1 - h0) * 0.5 * (1 - Math.cos(grab.hold * 2.2)), tmp);
          acc += m.w;
          if (first) { tmp2.copy(tmp); first = false; } else tmp2.blend(tmp, m.w / acc);
        }
        pose.blend(tmp2, smooth01(bodyW));
      }
      // ---- one-shots ----
      for (let i = shots.length - 1; i >= 0; i--) {
        const o = shots[i];
        o.t += dt * o.rate;
        if (o.t >= o.end + o.fadeOut) { shots.splice(i, 1); continue; }
        const w = o.w * smooth01(Math.min(clamp(o.t / o.fadeIn, 0, 1), clamp((o.end + o.fadeOut - o.t) / o.fadeOut, 0, 1)));
        sampleClip(clip(o.name), Math.min(o.t, o.end), tmp);
        if (o.mask === noBoard) { const bt = L.tindex.board * 3; for (let k = 0; k < 3; k++) tmp.t[bt + k] = pose.t[bt + k]; } // (P4: nor its slide)
        pose.blend(tmp, w, o.mask);
      }
      // the feet swap bindings while mirrored clips carry more than half the base weight (summed, so a cross-fade
      // between two mirrored stances never swaps them for a frame)
      let mw = 0;
      for (const b of base.values()) if (b.mirror) mw += b.w;
      const wasMirrored = mirrored;
      mirrored = acc > 0 && mw > 0.5 * acc;
      // FABLE-RIDE-LEAN-AND-FLOW-PLAN P4: the feet swap bindings when a mirrored stance takes over (or lets go). That
      // was a teleport (a foot 29 cm in a frame); now each leg swings from where it was to its new binding over
      // SWAP_T, so it reads as a switch of the feet (a hop one-shot on top was tried: its fade over a stance held
      // across the rail moved a hand 22 cm in a frame)
      if (mirrored !== wasMirrored && legFrom) { swapT = 0; legFromSet.set(legFrom); }
      if (FLOWLAYER.ON) applyFlow(pose, s, dt, tr, clamp(grab.body.x, 0, 1) ** 2);
      // ---- code layers ----
      // 1. crouch: a spring the landings kick, plus a little through hard carves at speed
      // (pipe plan P3: and the transition crouch while a locked wall carries the rider up)
      // (FABLE-RIDE-LEAN-AND-FLOW-PLAN P2: with a carve signal the knees load with the springed edge and rise a little
      // through each edge change, the unweight, weighted by the ride layer)
      const cv = s.carve;
      // P3: the ride layer's weight by what else plays: none off the snow, in presses, stalls and pauses; the held low
      // ride after a long landing owns the spine (1 - low); half while a slash plays and on the tow
      const lowRide = land && !land.standing ? 1 : 0;
      const tow = s.mode === 'GRIND' && !(s.grind && s.grind.kind === 'rail');
      const rideTo = s.lip || s.press || s.paused ? 0 : s.mode === 'RIDE' ? (1 - lowRide) * (slashT < 0.4 ? 0.5 : 1) : tow ? 0.5 : 0;
      crit(rideW, rideTo, CARVE.RIDE_W_T, dt);
      const rw = clamp(rideW.x, 0, 1);
      // (the knees' load at most half during the ride-out carve: the stand-up should read as standing up)
      const load = cv ? (land && land.standing ? Math.min(cv.load, 0.5) : cv.load) : 0;
      const carveCrouch = cv
        ? rw * (-CARVE.CROUCH_LOAD * load * (cv.k ?? 1) + CARVE.UNWEIGHT * Math.min(1, Math.abs(cv.rate) / CARVE.RATE_REF) * (1 - cv.load))
        : s.mode === 'RIDE' ? -ANIM.CROUCH_CARVE * Math.abs(steer) * clamp(s.speed / 16, 0, 1) : 0;
      const want = carveCrouch - (s.mode === 'RIDE' && s.wallLock ? ANIM.LOCK_CROUCH : 0);
      // (in fixed sub-steps, so 30 and 120 frames a second crouch alike: J23)
      for (let i = 0, n = Math.max(1, Math.ceil(dt / (1 / 240) - 1e-9)), h = dt / n; i < n; i++) {
        crouchV += ((want - crouch) * 90 - crouchV * 14) * h;
        crouch = clamp(crouch + crouchV * h, -0.16, 0.02);
      }
      // the landing sink: stiff on the way down, soft on the way up (feel plan 3.2)
      sinkT += dt;
      const sinking = sinkT < ANIM.SINK_DOWN + sinkHold;
      crit(sinkSp, sinking ? -sinkDepth : 0, sinking ? ANIM.SINK_DOWN : ANIM.SINK_UP, dt);
      // (flow layer 2.3: where the layer owns the height the landing sink is off)
      const yieldK = FLOWLAYER.ON ? 1 - flowInfo.apply : 1;
      // (the carve's knee load and unweight, this spring, yield from stage 4, or while a landing, a crouch or a pop owns the height)
      const yieldTo = FLOWLAYER.ON && (FLOWLAYER.STAGE >= 4 || flowInfo.phase !== 'ground' || land) ? yieldK : 1;
      crit(yieldSp, yieldTo, yieldTo < yieldSp.x ? FLOWLAYER.OWN_T : FLOWLAYER.STAGE_OUT_T, dt); // (the knee load comes back eased, not in a frame)
      const yieldC = FLOWLAYER.ON ? clamp(yieldSp.x, 0, 1) : 1;
      pose.t[L.tindex.root * 3 + 1] += Math.max(-ANIM.CROUCH_MAX, Math.min(0, crouch) * yieldC + Math.min(0, sinkSp.x) * yieldK);
      // 2. counter-lean (FABLE-RIDE-LEAN-AND-FLOW-PLAN P1): the view rolls the whole figure by the carve's roll
      // (carveLean.js, in the travel frame); the spine (turned at the torso joint, so the hips-to-shoulders line
      // carries it: the chest's own joint sits by the shoulders) leans back by CARVE.ANGULATE of it on its own spring
      // (T_BODY), and the head by HEAD_LEVEL of what is left, so the legs show the edge and the upper body stays
      // quiet. Body space: the pivot turns switch riders 180 deg, so the travel axis is body -z there. In every
      // mode, through the spring (the roll's own target goes to 0 in tricks, lip stalls and styled rails)
      if (s.carve) {
        // (P3: half in the gold zone, where board_preload's own spine leads)
        const side = s.carve.body * (s.switch ? -1 : 1), back = side * (s.zone && !land ? 0.5 : 1);
        if (Math.abs(back) > 1e-4) {
          // (flow layer 2.2: the rider stands taller at full lean, so the head swings further out: more counter-lean while the
          // layer owns the height keeps J17b)
          const ang = FLOWLAYER.ON ? CARVE.ANGULATE + (FLOWLAYER.ANGULATE - CARVE.ANGULATE) * flowInfo.apply : CARVE.ANGULATE;
          // (rider jank J17b: and more again deep in a toe turn. The stance's own spine leans 16 deg over the toes, so
          // a toe turn threw the head 65 cm out and a heel turn 35. ANGULATE_TOE of the roll at the cap, eased in from
          // TOE_FROM of the cap: none in light steering or through an edge change. Of the roll before the gold zone
          // halves it, so it never steps; part of the riding posture, so by the ride layer's weight)
          const toeK = FLOWLAYER.ON ? smooth01((side / CARVE.ROLL_MAX - FLOWLAYER.TOE_FROM) / (1 - FLOWLAYER.TOE_FROM)) : 0;
          const toe = toeK > 0 ? FLOWLAYER.ANGULATE_TOE * rw * toeK * side : 0;
          rotateBody(pose, 'torso', 0, 0, 1, back * ang + toe);
          rotateBody(pose, 'head', 0, 0, 1, (back * (1 - ang) - toe) * CARVE.HEAD_LEVEL);
        }
      }
      // 3. head look: toward the turn on snow (in the air the rotation layer below owns the head). P2: on the carve's
      // lead spring, so the head looks down the line first, then the board rolls, then the shoulders follow
      if (cv) look = -clamp(cv.lead, -1, 1) * CARVE.HEAD_LOOK * rw;
      else look = approach(look, (s.mode === 'RIDE' ? clamp(-steer, -1, 1) : 0) * ANIM.HEAD_LOOK, 6, dt);
      if (Math.abs(look) > 1e-3) rotateBody(pose, 'head', 0, 1, 0, look);
      // P2, the rest of the ride layer: the hips slide toward the inside edge on the lead spring (ahead of the roll;
      // the feet stay on the bindings, the IK below), the chest turns into the new turn while the edge changes, and
      // both arms trail the roll's rate on an under-damped spring (one small overshoot as the roll settles)
      if (cv) {
        const sg = s.switch ? -1 : 1, rr = clamp(cv.rate / CARVE.RATE_REF, -1, 1);
        if (rw > 1e-3) {
          pose.t[L.tindex.root * 3] += CARVE.HIP_IN * clamp(cv.lead, -1, 1) * sg * rw;
          if (Math.abs(rr) > 1e-3) rotateBody(pose, 'chest', 0, 1, 0, -rr * (1 - cv.load) * CARVE.CHEST_LEAD * DEG * rw);
        }
        const n = Math.max(1, Math.ceil(dt / (1 / 240) - 1e-9)), h = dt / n, W = CARVE.ARM_W, to = CARVE.ARM_LAG * rr * sg * rw;
        for (let i = 0; i < n; i++) { armSp.v += (W * W * (to - armSp.x) - 2 * CARVE.ARM_DAMP * W * armSp.v) * h; armSp.x += armSp.v * h; }
        if (Math.abs(armSp.x) > 1e-4) { rotateBody(pose, 'armL', 0, 0, 1, armSp.x); rotateBody(pose, 'armR', 0, 0, 1, armSp.x); }
      }
      layerAir(pose, s, tr, dt);
      // shifty: the board turns under the rider (the hips follow a little, the feet stay locked by the IK)
      // (T3: while the body is reaching for the snow the board's own offsets fade out, the level board is the reach's)
      const lvl = TRICKLAYER.ON && FLOWLAYER.ON && TRICKLAYER.STAGE >= 3 ? 1 - clamp(trickInfo.level, 0, 1) : 1;
      if (s.mode === 'AIR' && Math.abs(tr.shifty) > 1e-3) {
        qaxis(0, 1, 0, tr.shifty * 0.9 * lvl, _r);
        pose.getQ('board', _c); qmul(_r, _c, _c); pose.setQ('board', _c[0], _c[1], _c[2], _c[3]);
        rotateBody(pose, 'torso', 0, 1, 0, -tr.shifty * 0.35);
      }
      // T3: the landed rotation's settle, the chest carries on and the arms answer (the layer's land.twist / pitch)
      if (TRICKLAYER.ON && FLOWLAYER.ON && TRICKLAYER.STAGE >= 3) {
        const L = trickInfo.land;
        if (Math.abs(L.twist) > 1e-4) { rotateBody(pose, 'chest', 0, 1, 0, L.twist); rotateBody(pose, 'armL', 0, 1, 0, -0.5 * L.twist); rotateBody(pose, 'armR', 0, 1, 0, -0.5 * L.twist); }
        if (Math.abs(L.pitch) > 1e-4) rotateBody(pose, 'chest', 1, 0, 0, L.pitch);
      }
      // the grab's tweak: the board turns about its axis (the feet and the hand follow it below)
      if (rMax > 1e-3 && mixSum > 0) for (const [n, m] of grab.mix) {
        const tw = GRAB[n].tweak;
        if (!tw || m.tweak.x < 1e-4) continue;
        qaxis(tw[0], tw[1], tw[2], tw[3] * ANIM.TWEAK_MAX * m.tweak.x * (m.w / mixSum) * bodyW * lvl, _r);
        pose.getQ('board', _c); qmul(_r, _c, _c); pose.setQ('board', _c[0], _c[1], _c[2], _c[3]);
      }
      // animation plan A3 (3.5 rule 1): in the air no bone the IK does not own turns faster than its budget
      limitPose(pose, s, dt);
      // the set, the coil, the flinch (stage A1): answers to a touch, after the rate limit, so they show at once
      layerSet(pose, s, dt);
      // 4. feet on the bindings (always: no clip the animator plays lifts them), hands on the board in grabs. In the
      // air the knees' pole is fixed (over the toes and up), so the knee's side never comes from a blend of poses;
      // it blends in after the take-off and out after the landing over SEED_BLEND
      crit(seedW, s.mode === 'AIR' || (s.lip && s.lip.kind === 'plant') ? 1 : 0, ANIM.SEED_BLEND, dt);
      const front = mirrored ? 'R' : 'L', back = mirrored ? 'L' : 'R';
      softReach(pose, front, 'bindFront');
      softReach(pose, back, 'bindBack');
      const sw = clamp(seedW.x, 0, 1);
      if (sw > 1e-3) { legTo(pose, front, 'bindFront', AIR_KNEE, sw); legTo(pose, back, 'bindBack', AIR_KNEE, sw); }
      else { ikFootToMount(pose, front, 'bindFront', 1, 'board'); ikFootToMount(pose, back, 'bindBack', 1, 'board'); }
      // (P4) the legs' swing between bindings, from the legs shown before the swap toward the solved ones
      swapT += dt;
      if (swapT < ANIM.SWAP_T) {
        const u = smooth01(swapT / ANIM.SWAP_T);
        for (let b = 0; b < LEG_BONES.length; b++) {
          const i = L.index[LEG_BONES[b]];
          for (let k = 0; k < 4; k++) { _sa[k] = legFromSet[b * 4 + k]; _sb[k] = pose.q[i * 4 + k]; }
          qnlerpTo(_sa, _sb, u);
          pose.setQ(LEG_BONES[b], _sa[0], _sa[1], _sa[2], _sa[3]);
        }
      }
      if (!legFrom) legFrom = new Float64Array(LEG_BONES.length * 4);
      for (let b = 0; b < LEG_BONES.length; b++) { const i = L.index[LEG_BONES[b]]; for (let k = 0; k < 4; k++) legFrom[b * 4 + k] = pose.q[i * 4 + k]; }
      for (const side of ['L', 'R']) {
        const h = grab.hands[side];
        if (h.r.x >= 1e-3 && h.mount) reachHand(pose, side, h);
      }
    },
  };

  // ---- animation plan A3 (3.5): the pose's rate limit in the air ----
  // Every bone the IK does not solve (the legs and the gripping hands are solved after it) follows the blended pose
  // through a critically damped follower (FILTER_W) whose angular speed and acceleration are capped per bone
  // (FILTER_V, FILTER_A): a cross-fade, a head snapping between its owners, a shifty or a tweak all ease, whatever
  // asked for them. Run in fixed sub-steps, so it is the same at 30 and 120 frames a second. It blends in at the
  // take-off (FILTER_BLEND) and out after the landing (FILTER_BLEND_OUT, so the absorb's start is eased too).
  const filt = { on: spring(), st: null };
  const FB = FILTER_BONES.map((n) => L.index[n]);
  const _ft = [0, 0, 0, 1], _fx = [0, 0, 0, 1], _fe = [0, 0, 0, 1], _fi = [0, 0, 0, 1], _fr = [0, 0, 0, 1];
  function limitPose(pose, s, dt) {
    const air = s.mode === 'AIR';
    crit(filt.on, air ? 1 : 0, air ? ANIM.FILTER_BLEND : ANIM.FILTER_BLEND_OUT, dt);
    const on = clamp(filt.on.x, 0, 1);
    if (!filt.st) filt.st = FB.map((i) => ({ q: pose.q.slice(i * 4, i * 4 + 4), w: [0, 0, 0] }));
    const n = Math.max(1, Math.ceil(dt / ANIM.FILTER_DT - 1e-9)), h = dt / n, W = ANIM.FILTER_W;
    // (P4: just off a rail the pose crosses from a stance held across the rail to the air's; the caps are lower for
    // RAIL_OUT_T, eased back, so it turns back at an even pace)
    railOutT += dt;
    const capK = 1 - (1 - ANIM.RAIL_OUT_CAP) * (1 - smooth01(railOutT / ANIM.RAIL_OUT_T));
    for (let b = 0; b < FB.length; b++) {
      const i = FB[b], st = filt.st[b], name = FILTER_BONES[b];
      for (let k = 0; k < 4; k++) _ft[k] = pose.q[i * 4 + k];
      if (!st.pt) st.pt = _ft.slice();
      if (on < 1e-3) { for (let k = 0; k < 4; k++) st.q[k] = st.pt[k] = _ft[k]; st.w[0] = st.w[1] = st.w[2] = 0; continue; }
      const vmax = (FILTER_V[name] ?? FILTER_V.default) * DEG * capK, amax = (FILTER_A[name] ?? FILTER_A.default) * DEG * capK;
      for (let j = 0; j < n; j++) {
        // the target moves through the frame (last frame's to this one's), so 30 and 120 fps lag alike
        for (let k = 0; k < 4; k++) _fx[k] = st.pt[k];
        qnlerpTo(_fx, _ft, (j + 1) / n);
        // the error as a rotation vector: target * current^-1
        qmul(_fx, qinv(st.q, _fi), _fe);
        if (_fe[3] < 0) for (let k = 0; k < 4; k++) _fe[k] = -_fe[k];
        const sn = Math.hypot(_fe[0], _fe[1], _fe[2]), ang = 2 * Math.atan2(sn, _fe[3]), f = sn > 1e-9 ? ang / sn : 2;
        let ax = W * W * _fe[0] * f - 2 * W * st.w[0], ay = W * W * _fe[1] * f - 2 * W * st.w[1], az = W * W * _fe[2] * f - 2 * W * st.w[2];
        const al = Math.hypot(ax, ay, az);
        if (al > amax) { ax *= amax / al; ay *= amax / al; az *= amax / al; }
        st.w[0] += ax * h; st.w[1] += ay * h; st.w[2] += az * h;
        const wl = Math.hypot(st.w[0], st.w[1], st.w[2]);
        if (wl > vmax) for (let k = 0; k < 3; k++) st.w[k] *= vmax / wl;
        const wm = Math.hypot(st.w[0], st.w[1], st.w[2]);
        if (wm > 1e-9) { qaxis(st.w[0] / wm, st.w[1] / wm, st.w[2] / wm, wm * h, _fr); qmul(_fr, st.q, st.q); }
        const ql = Math.hypot(st.q[0], st.q[1], st.q[2], st.q[3]);
        for (let k = 0; k < 4; k++) st.q[k] /= ql;
      }
      for (let k = 0; k < 4; k++) { _fe[k] = st.q[k]; st.pt[k] = _ft[k]; }
      if (on < 1) { qnlerpTo(_ft, _fe, on); pose.setQ(name, _ft[0], _ft[1], _ft[2], _ft[3]); }
      else pose.setQ(name, _fe[0], _fe[1], _fe[2], _fe[3]);
    }
    // the root's and the board's translations (the grab shapes move the hips and the board up to 0.3 m)
    if (!filt.tr) filt.tr = ['root', 'board'].map((n) => ({ o: L.tindex[n] * 3, x: [0, 0, 0], v: [0, 0, 0], init: false }));
    for (const st of filt.tr) {
      const tgt = [pose.t[st.o], pose.t[st.o + 1], pose.t[st.o + 2]];
      if (on < 1e-3 || !st.init) { st.x = tgt.slice(); st.v = [0, 0, 0]; st.pt = tgt.slice(); st.init = true; continue; }
      follow3(st, tgt, ANIM.FILTER_TV * capK, ANIM.FILTER_TA * capK, dt, st.pt);
      st.pt = tgt;
      for (let k = 0; k < 3; k++) pose.t[st.o + k] = tgt[k] + (st.x[k] - tgt[k]) * on;
    }
  }
  /** A hand's progress along its reach (h.p, h.pv, 0..1) toward tgt: path speed at most GRAB_V, acceleration GRAB_A. */
  function reachStep(h, tgt, len, dt) {
    const n = Math.max(1, Math.ceil(dt / ANIM.FILTER_DT - 1e-9)), st = dt / n, vmax = (tgt > 0 ? h.vIn || ANIM.GRAB_V_IN : ANIM.GRAB_V) / len, amax = ANIM.GRAB_A / len;
    let p = h.p || 0, v = h.pv || 0;
    for (let j = 0; j < n; j++) {
      // the speed that still stops at the target with amax, capped
      const e = tgt - p, vw = Math.sign(e) * Math.min(vmax, Math.sqrt(2 * amax * Math.abs(e)));
      const dv = clamp(vw - v, -amax * st, amax * st);
      v += dv; p += v * st;
      if ((tgt - p) * e <= 0) { p = tgt; v = 0; }
    }
    h.p = clamp(p, 0, 1); h.pv = v;
  }
  /** A critically damped follower of a point (st.x, st.v) toward tgt, speed and acceleration capped, sub-stepped. */
  function follow3(st, tgt, vmax, amax, dt, from = tgt) {
    const n = Math.max(1, Math.ceil(dt / ANIM.FILTER_DT - 1e-9)), h = dt / n, W = ANIM.FILTER_W;
    for (let j = 0; j < n; j++) {
      const a = [0, 0, 0], u = (j + 1) / n;
      for (let k = 0; k < 3; k++) a[k] = W * W * (from[k] + (tgt[k] - from[k]) * u - st.x[k]) - 2 * W * st.v[k];
      const al = Math.hypot(a[0], a[1], a[2]);
      if (al > amax) for (let k = 0; k < 3; k++) a[k] *= amax / al;
      for (let k = 0; k < 3; k++) st.v[k] += a[k] * h;
      const vl = Math.hypot(st.v[0], st.v[1], st.v[2]);
      if (vl > vmax) for (let k = 0; k < 3; k++) st.v[k] *= vmax / vl;
      for (let k = 0; k < 3; k++) st.x[k] += st.v[k] * h;
    }
  }
  /** One hand's reach: along an arc from where the pose has it, through a point out and above, to the grip. */
  const _p0 = [0, 0, 0], _m = [0, 0, 0], _m2 = [0, 0, 0], _via = [0, 0, 0], _tg = [0, 0, 0], _hp2 = [0, 0, 0], _hq2 = [0, 0, 0, 1];
  const _qa = [0, 0, 0, 1], _qe = [0, 0, 0, 1], _pole = [0, 0, 0], _sh = [0, 0, 0];
  const ARM = IK_LENGTHS.UPPER + IK_LENGTHS.FORE;
  function reachHand(pose, side, h) {
    const r = clamp(h.r.x, 0, 1);
    riderWorld(pose, `hand${side}`, _p0, _hq2);
    gripPoint(pose, h.mount, _m);
    if (h.from && h.glide.x < 0.999) {
      gripPoint(pose, h.from, _m2);
      const g = smooth01(h.glide.x);
      for (let i = 0; i < 3; i++) _m[i] = _m2[i] + (_m[i] - _m2[i]) * g;
    }
    riderWorld(pose, 'hips', _hp2, _hq2);
    const ox = _m[0] - _hp2[0], oz = _m[2] - _hp2[2], ol = Math.hypot(ox, oz) || 1;
    _via[0] = _m[0] + (ox / ol) * ANIM.GRAB_VIA * 0.7; _via[1] = _m[1] + ANIM.GRAB_VIA * 0.7; _via[2] = _m[2] + (oz / ol) * ANIM.GRAB_VIA * 0.7;
    // (animation plan A3: r already moves at a capped speed along the path; easing it again doubled the hand's peak)
    const u = r, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
    h.len = Math.hypot(_via[0] - _p0[0], _via[1] - _p0[1], _via[2] - _p0[2]) + Math.hypot(_m[0] - _via[0], _m[1] - _via[1], _m[2] - _via[2]);
    for (let i = 0; i < 3; i++) _tg[i] = a * _p0[i] + b * _via[i] + c * _m[i];
    // a soft limit on the reach: near full stretch the elbow's bend changes fastest, so never quite get there
    riderWorld(pose, 'chest', _hp2, _hq2);
    qrot(_hq2, TOY_REST[`arm${side}`], _sh);
    for (let i = 0; i < 3; i++) _sh[i] += _hp2[i];
    const dx = _tg[0] - _sh[0], dy = _tg[1] - _sh[1], dz = _tg[2] - _sh[2], dl = Math.hypot(dx, dy, dz);
    const A = ARM * 0.88, W = ARM * 0.1;
    if (dl > A) { const nl = A + W * (1 - Math.exp(-(dl - A) / W)); for (let i = 0; i < 3; i++) _tg[i] = _sh[i] + [dx, dy, dz][i] * (nl / dl); }
    const k = smooth01(r / ANIM.GRAB_ARM_BLEND);
    // keep the pose's arm, solve, then blend in the solve as the reach starts
    pose.getQ(`arm${side}`, _qa); pose.getQ(`elbow${side}`, _qe);
    armTo(pose, side, _tg, gripPole(pose, side, u, _pole));
    if (k < 1) {
      const n = [0, 0, 0, 1];
      pose.getQ(`arm${side}`, n); qnlerpTo(_qa, n, k); pose.setQ(`arm${side}`, _qa[0], _qa[1], _qa[2], _qa[3]);
      pose.getQ(`elbow${side}`, n); qnlerpTo(_qe, n, k); pose.setQ(`elbow${side}`, _qe[0], _qe[1], _qe[2], _qe[3]);
    }
  }

  // ---- stage 3: the rotation spread over the body, the float, the head spotting the landing ----
  const lay = { wind: spring(), chest: spring(), head: spring(), board: spring(), flip: spring(), spotW: spring(), open: spring(), float: spring(), floatT: 0, lastDir: 1, groundT: 99 };
  const _f = [0, 0, 0], _fq = [0, 0, 0, 1], _fp = [0, 0, 0], _dir = [0, 0, 0], _iq = [0, 0, 0, 1];
  function layerAir(pose, s, tr, dt) {
    const air = s.mode === 'AIR', tp = s.tp;
    const om = air && tp ? tp.omega : 0; // deg/s, signed
    const flipAxis = air && tp && Math.abs(tp.phiPitch) > 1e-6 && tr.active === 'flip';
    const spin = smooth01((Math.abs(om) - ANIM.SPIN_FROM) / (ANIM.SPIN_FULL - ANIM.SPIN_FROM));
    crit(lay.wind, air && tp ? clamp(tp.alpha / 5000, -1, 1) : 0, ANIM.WIND_SMOOTH, dt);
    const wind = clamp(lay.wind.x, -1, 1), up = Math.max(0, wind), down = Math.max(0, -wind);
    if (Math.abs(om) > 30) lay.lastDir = om > 0 ? 1 : -1;
    const dir = lay.lastDir; // the figure turns by -phi about Y: the lead is toward -sign(omega)
    // chest and head lead the turn (counter-turn as it slows); the board trails a wind-up and swings past a stop
    const chestT = (spin * ANIM.CHEST_LEAD + up * (ANIM.CHEST_LEAD_WIND - ANIM.CHEST_LEAD) * Math.max(spin, up) - down * ANIM.CHEST_OPEN) * DEG;
    const headT = (spin * ANIM.HEAD_LEAD + up * (ANIM.HEAD_LEAD_WIND - ANIM.HEAD_LEAD) * Math.max(spin, up)) * DEG;
    const boardT = (-up * ANIM.BOARD_TRAIL + down * ANIM.BOARD_FOLLOW) * DEG;
    crit(lay.chest, flipAxis ? 0 : chestT, 0.12, dt);
    crit(lay.head, flipAxis ? 0 : headT, 0.12, dt);
    crit(lay.board, flipAxis ? 0 : boardT, ANIM.BOARD_SETTLE, dt);
    crit(lay.flip, flipAxis ? spin * 15 * DEG : 0, 0.12, dt);
    const sgn = -dir;
    if (Math.abs(lay.chest.x) > 1e-4) { rotateBody(pose, 'torso', 0, 1, 0, sgn * lay.chest.x * 0.45); rotateBody(pose, 'chest', 0, 1, 0, sgn * lay.chest.x * 0.55); }
    if (Math.abs(lay.board.x) > 1e-4) { qaxis(0, 1, 0, sgn * lay.board.x, _r); pose.getQ('board', _c); qmul(_r, _c, _c); pose.setQ('board', _c[0], _c[1], _c[2], _c[3]); }
    // flips: chin and chest lead the pitch (about the body's X, the flip's axis)
    if (Math.abs(lay.flip.x) > 1e-4) { const fs = tp && tp.omega > 0 ? 1 : -1; rotateBody(pose, 'chest', 1, 0, 0, fs * lay.flip.x); rotateBody(pose, 'head', 1, 0, 0, fs * lay.flip.x * 0.6); }
    // the float: the trick done with air to spare, the board pokes and the arms drift (out of phase, so something
    // always moves), easing in over FLOAT_IN
    const calm = air && !tr.active && Math.abs(om) < 60;
    crit(lay.float, calm && s.airLeft > ANIM.FLOAT_AFTER ? 1 : 0, ANIM.FLOAT_IN, dt);
    if (lay.float.x > 1e-3) {
      lay.floatT += dt;
      const ph = (2 * Math.PI * lay.floatT) / ANIM.FLOAT_PERIOD, a = clamp(lay.float.x, 0, 1);
      qaxis(0, 1, 0, a * ANIM.FLOAT_POKE * DEG * Math.sin(ph), _r); pose.getQ('board', _c); qmul(_r, _c, _c); pose.setQ('board', _c[0], _c[1], _c[2], _c[3]);
      rotateBody(pose, 'armL', 0, 0, 1, a * 0.3 * Math.cos(ph));
      rotateBody(pose, 'armR', 0, 0, 1, -a * 0.3 * Math.cos(ph + 0.6));
      rotateBody(pose, 'torso', 0, 1, 0, a * 0.08 * Math.cos(ph));
    } else lay.floatT = 0;
    // the head: spots the travel direction when it is within SPOT_CONE of the chest, else leads the turn
    // (trick layer 4.5, T2: the spot aims the head's own yaw on the chest onto the travel, not past it (the clips already turn it 50
    // deg toward the nose); it spots while the travel is inside the cone and the turn is under SPOT_OMEGA_MAX, leads by HEAD_LEAD
    // otherwise, always spots in the last SPOT_LAST s and for HEAD_AFTER s on the snow, and on a switch ride the chest opens and the head turns the rest)
    const tl = TRICKLAYER.ON && FLOWLAYER.ON && TRICKLAYER.STAGE >= 2; // (4.8: the trick layer needs the flow layer's height channel)
    const TL = TRICKLAYER;
    lay.groundT = air ? 0 : (lay.groundT ?? 99) + dt;
    let headYaw = sgn * lay.head.x;
    if (tl && air && !(tr.active === 'flip')) headYaw = sgn * TL.HEAD_LEAD * smooth01((Math.abs(om) - 150) / 200);
    if (tl && flipAxis) headYaw = 0; // a flip's head stays on the travel's axis (today it sits 175 deg off for half the flip)
    let spotW = 0;
    const track = air || (tl && (s.switch || lay.groundT < TL.HEAD_AFTER));
    if (track && tp) {
      riderWorld(pose, 'chest', _fp, _fq);
      qrot(_fq, [0, 0, -1], _f); // the chest faces its -Z
      // the travel in body space: the pivot's rotation undone from the holder's forward (nose, -Z)
      qinv(tp.q, _iq); qrot(_iq, [0, 0, -1], _dir);
      const chestYaw = Math.atan2(-_f[2], _f[0]), travelYaw = Math.atan2(-_dir[2], _dir[0]);
      let dy = travelYaw - chestYaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
      const horiz = Math.hypot(_dir[0], _dir[2]);
      let own = 0;
      if (tl) {
        // the switch ride: the chest opens toward the travel (on the ride layer's weight), the head turns the rest
        const lastN = air && s.airLeft > 0 && s.airLeft < TL.SPOT_LAST;
        const opn = (s.switch || lastN || !air) && !flipAxis && !(air && tr.grab) && Math.abs(dy) > 1.2 ? Math.sign(dy) * TL.SWITCH_OPEN : 0;
        crit(lay.open, opn, 0.25, dt);
        const o = lay.open.x * (air || lay.groundT < TL.HEAD_AFTER ? 1 : clamp(rideW.x, 0, 1));
        if (Math.abs(o) > 1e-4) { rotateBody(pose, 'torso', 0, 1, 0, o * 0.45); rotateBody(pose, 'chest', 0, 1, 0, o * 0.55); dy -= o; }
        // the head's own yaw on the chest (its clip), read after the chest is placed
        riderWorld(pose, 'chest', _fp, _fq); qrot(_fq, [0, 0, -1], _f); const cy = Math.atan2(-_f[2], _f[0]);
        riderWorld(pose, 'head', _fp, _fq); qrot(_fq, [0, 0, -1], _f); own = Math.atan2(-_f[2], _f[0]) - cy; while (own > Math.PI) own -= 2 * Math.PI; while (own < -Math.PI) own += 2 * Math.PI;
      }
      const last = air && s.airLeft > 0 && s.airLeft < TL.SPOT_LAST;
      const want = tl
        ? ((Math.abs(dy) < TL.SPOT_CONE && Math.abs(om) < TL.SPOT_OMEGA_MAX && horiz > 0.5) || last || !air) && !flipAxis ? 1 : (flipAxis && last ? 1 : 0)
        : Math.abs(dy) < ANIM.SPOT_CONE * DEG && horiz > 0.5 && (spin < 0.5 || s.airLeft < ANIM.SPOT_BEFORE) ? 1 : 0;
      crit(lay.spotW, want, tl && !air ? 0.25 : 0.1, dt);
      spotW = clamp(lay.spotW.x, 0, 1);
      const yawMax = tl && Math.abs(dy) > 1.2 ? TL.HEAD_YAW_SWITCH : ANIM.HEAD_YAW_MAX * DEG; // (a switch look turns further)
      const spotYaw = clamp(dy, -yawMax, yawMax) - (tl ? own : 0);
      lay.spotYaw = lay.spotYaw === undefined ? spotYaw : lay.spotYaw + clamp(spotYaw - lay.spotYaw, -6 * dt, 6 * dt);
      headYaw = headYaw * (1 - spotW) + lay.spotYaw * spotW;
    } else {
      // on the ground the spot lets go smoothly (the landing clips own the head)
      crit(lay.spotW, 0, 0.15, dt);
      crit(lay.open, 0, 0.25, dt);
      spotW = clamp(lay.spotW.x, 0, 1);
      if (lay.spotYaw !== undefined) headYaw = headYaw * (1 - spotW) + lay.spotYaw * spotW;
    }
    if (Math.abs(headYaw) > 1e-4) rotateBody(pose, 'head', 0, 1, 0, headYaw);
  }

  // ---- the take-off set (control review, animation stage): the wind-up, the duck, the check ----
  function layerSet(pose, s, dt) {
    const ride = s.mode === 'RIDE', sv = s.set;
    // the wind-up: on a kicker's run (the set zone) a carve turns the shoulders against the spin it powers, by
    // the approach's mean lean; released over WIND_RELEASE once off the snow (the air layer's lead takes over)
    let w = 0;
    if (ride && sv && sv.zone && !s.press) {
      w = ANIM.WIND_MAX * DEG * smooth01((Math.abs(sv.lean) - ANIM.WIND_FROM) / (ANIM.WIND_FULL - ANIM.WIND_FROM));
      if (Math.abs(sv.lean) > 1e-3) windSign = Math.sign(sv.lean);
    }
    crit(windSp, w, ride ? ANIM.WIND_IN : ANIM.WIND_RELEASE, dt);
    if (Math.abs(windSp.x) > 1e-4) { rotateBody(pose, 'torso', 0, 1, 0, windSign * windSp.x * 0.45); rotateBody(pose, 'chest', 0, 1, 0, windSign * windSp.x * 0.55); }
    // animation plan A1: the coil follows the finger (the pull, at once), then deepens with the charge; a pop kept
    // for the lip snaps to the bottom of it and holds there (a butter or a press is the press's own clip)
    const charge = ride && s.duck && !s.press && sv ? clamp(sv.charge, 0, 1) : 0;
    lastCharge = ride ? charge : lastCharge;
    const coilOn = ride && !s.press && !s.lip;
    const pull = coilOn ? clamp(s.pull || 0, 0, 1) : 0;
    crit(coilSp, coilOn ? ANIM.COIL_PULL * (s.armed ? 1 : pull) : 0, s.armed ? ANIM.ARMED_IN : ANIM.COIL_IN, dt);
    crit(duckSp, coilOn ? ANIM.CHARGE_CROUCH * charge : 0, ANIM.DUCK_IN, dt);
    coilAt = ride ? Math.max(0, coilSp.x) + Math.max(0, duckSp.x) : coilAt;
    // the flinch: every finger down on the snow moves the rider within two frames
    flinchT += dt;
    // (in the air the same dip is the legs setting: the feet stay on the bindings, so the knees bend)
    const air = s.mode === 'AIR', fl = (ride || air) && flinchT < ANIM.FLINCH_HOLD;
    crit(flinchSp, fl ? (air ? ANIM.FLINCH_AIR : ANIM.FLINCH) : 0, fl ? ANIM.FLINCH_IN : ANIM.FLINCH_OUT, dt);
    // (flow layer 2.5: where the layer owns the height the coil's and the duck's drops are off; the flinch stays)
    const yieldK = FLOWLAYER.ON ? 1 - flowInfo.apply : 1;
    const drop = Math.max((Math.max(0, coilSp.x) + Math.max(0, duckSp.x)) * yieldK, ride || air ? Math.max(0, flinchSp.x) : 0);
    if (drop > 1e-4) pose.t[L.tindex.root * 3 + 1] -= Math.min(drop, ANIM.CROUCH_MAX);
    // the push (the pull's mirror, a drag up): the weight goes toward the nose (-Z) with the finger
    crit(pushSp, coilOn ? ANIM.PUSH_FWD * clamp(s.push || 0, 0, 1) : 0, ANIM.PUSH_IN, dt);
    if (pushSp.x > 1e-4) pose.t[L.tindex.root * 3 + 2] -= pushSp.x;
    // a side flick on the snow: the shoulders wind that way, out and back over WIND_FLICK_T
    flickT += dt;
    // (out at once, so it answers on the next frame, then eased back)
    const fo = ANIM.WIND_FLICK_OUT, fw = !ride || flickT >= ANIM.WIND_FLICK_T ? 0
      : flickT < fo ? Math.sin((Math.PI / 2) * flickT / fo) : Math.cos((Math.PI / 2) * (flickT - fo) / (ANIM.WIND_FLICK_T - fo));
    crit(flickSp, fw * ANIM.WIND_FLICK * DEG, 0.015, dt);
    if (Math.abs(flickSp.x) > 1e-4) { rotateBody(pose, 'torso', 0, 1, 0, flickDir * flickSp.x * 0.4); rotateBody(pose, 'chest', 0, 1, 0, flickDir * flickSp.x * 0.6); }
    // feel plan 3.3: the idle arcs' unweight (riderFrame passes it; 0 when the finger steers)
    if (s.flowCrouch) pose.t[L.tindex.root * 3 + 1] += Math.min(0, s.flowCrouch);
    // the check: the arms open out to the sides, CHECK_IN, then back over CHECK_OUT
    checkT += dt;
    crit(checkSp, checkT < ANIM.CHECK_IN ? 1 : 0, checkT < ANIM.CHECK_IN ? ANIM.CHECK_IN * 0.7 : ANIM.CHECK_OUT, dt);
    const ck = clamp(checkSp.x, 0, 1);
    if (ck > 1e-3) { rotateBody(pose, 'armL', 1, 0, 0, ANIM.CHECK_ARMS * ck); rotateBody(pose, 'armR', 1, 0, 0, -ANIM.CHECK_ARMS * ck); }
  }

  function grabName(tr, s) {
    const g = tr.grab;
    if (tr.active === 'flip' || tr.active === 'rodeo') return 'nose';
    // a rocket only on a calm air: nothing turning, and time to show it
    const calm = !tr.active && (!s.tp || Math.abs(s.tp.omega) < ANIM.ROCKET_OMEGA_MAX) && s.airLeft > ANIM.GRAB_LET_GO + ANIM.ROCKET_AIR_MIN; // shown at least ROCKET_AIR_MIN before the let-go
    if (ANIM.ROCKET && g === 'method' && tr.grabT > ANIM.ROCKET_AFTER && calm) return 'rocket';
    return GRAB[g] ? g : 'indy';
  }

  return api;
}

// If a binding is out of the leg's reach (a grab pulling the board up hard while a landing clip crouches, a deep
// press), move the body by the difference, so the IK never leaves a foot hanging or folds a knee flat. The near
// limit is soft: hip joint to ankle eases toward LEG_MIN over its last LEG_SOFT and never reaches it, so the body
// never jumps when it lets go (stage 2; it was a hard 0.2 m).
const LEG = IK_LENGTHS.THIGH + IK_LENGTHS.SHIN - 0.003;
const TOES = qaxis(0, 1, 0, -Math.PI / 2, [0, 0, 0, 1]);
const _mp = [0, 0, 0], _mq = [0, 0, 0, 1], _hp = [0, 0, 0], _hq = [0, 0, 0, 1], _d = [0, 0, 0], _h = [0, 0, 0];
function softReach(pose, side, mount) {
  mountWorld(pose, mount, _mp, _mq);
  qmul(_mq, TOES, _mq);
  qrot(_mq, [0, ANKLE_HEIGHT, 0.035], _d);
  const tx = _mp[0] + _d[0], ty = _mp[1] + _d[1], tz = _mp[2] + _d[2];
  riderWorld(pose, 'hips', _hp, _hq);
  qrot(_hq, TOY_REST[side === 'L' ? 'hipL' : 'hipR'], _h);
  const hx = _hp[0] + _h[0], hy = _hp[1] + _h[1], hz = _hp[2] + _h[2];
  const dx = tx - hx, dy = ty - hy, dz = tz - hz, dist = Math.hypot(dx, dy, dz);
  const lo = ANIM.LEG_MIN, sw = ANIM.LEG_SOFT;
  let want = dist;
  if (dist > LEG) want = LEG;
  else if (dist < lo + sw) want = lo + sw * Math.exp((dist - lo - sw) / sw);
  if (want === dist) return;
  const k = (dist - want) / Math.max(dist, 1e-4), o = pose.L.tindex.root * 3;
  pose.t[o] += dx * k; pose.t[o + 1] += dy * k; pose.t[o + 2] += dz * k;
}

// animation plan A3: the bones the air's rate limit follows (the IK owns the legs, and the hands while they grip),
// and their caps: deg/s and deg/s^2 (the jank budget is 12 deg a frame for a bone and 6 cm a frame for a hand)
const FILTER_BONES = ['hips', 'torso', 'chest', 'head', 'armL', 'elbowL', 'armR', 'elbowR', 'handL', 'handR', 'board'];
const FILTER_V = { default: 480, head: 420, board: 330, armL: 270, armR: 270, elbowL: 360, elbowR: 360, hips: 240, torso: 240, chest: 240 };
const FILTER_A = { default: 9000, head: 4000, board: 6000, armL: 6000, armR: 6000, hips: 5000, torso: 5000, chest: 5000 };
// the knees' pole in the air (body space): over the toes and up, whatever pose the clips blend to
const AIR_KNEE = [1, 0.5, 0];
// P4: the bones the feet's swap between bindings swings
const LEG_BONES = ['hipL', 'kneeL', 'footL', 'hipR', 'kneeR', 'footR'];

/** nlerp a toward b by w, into a (shortest way). */
function qnlerpTo(a, b, w) {
  const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -w : w, k = 1 - w;
  for (let i = 0; i < 4; i++) a[i] = a[i] * k + b[i] * s;
  const l = 1 / (Math.hypot(a[0], a[1], a[2], a[3]) || 1);
  for (let i = 0; i < 4; i++) a[i] *= l;
  return a;
}

// rotate a bone about a body-space axis (by angle), keeping its children attached
const _pw = [0, 0, 0], _pq = [0, 0, 0, 1], _r = [0, 0, 0, 1], _a = [0, 0, 0, 1], _b = [0, 0, 0, 1], _c = [0, 0, 0, 1];
const PARENT = { torso: 'hips', head: 'chest', chest: 'torso', hips: 'root', armL: 'chest', armR: 'chest' };
function rotateBody(pose, bone, ax, ay, az, angle) {
  riderWorld(pose, PARENT[bone], _pw, _pq);
  qaxis(ax, ay, az, angle, _r);
  // local' = parent^-1 * R * parent * local
  qmul(qinv(_pq, _a), _r, _b);
  qmul(_b, _pq, _b);
  pose.getQ(bone, _c);
  qmul(_b, _c, _c);
  pose.setQ(bone, _c[0], _c[1], _c[2], _c[3]);
}
