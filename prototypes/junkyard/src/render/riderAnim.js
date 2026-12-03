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
// The clips are keyed from the video rider's tracked motion (riderAnimClips.js); the pack keeps the grabs and ubers.
//
// Clip table (docs-plan/PLAN.md, "The rider"):
//   riding                 board_ride, blended with board_carve_toe / board_carve_heel by steer
//   over 18 m/s, the tow   board_tuck
//   in a gold zone         board_preload
//   pop                    board_ollie, or board_nollie when switch
//   air, no trick          board_air; board_land_spot over the last 0.3 s before touchdown
//   spin, shifty           board_spin_l / board_spin_r
//   flip, cork, rodeo      board_flip_tuck
//   grabs                  board_grab_indy / method / tail / mute / stalefish (held inside each clip's hold window);
//                          a tweaked mute shows board_grab_japan, a tweaked stalefish board_grab_melon, a grab in a
//                          flip or rodeo board_grab_nose, a method held past 1 s board_uber_rocket
//   wall ride              board_wall_ride
//   rail                   board_rail_enter, then board_rail_5050 / boardslide (mirrored for a lipslide) / nosepress /
//                          tailpress, then board_rail_exit
//   press on snow          board_butter
//   slash                  board_hockey_stop, its first 0.4 s
//   landing                board_land_soft (PERFECT, CLEAN), board_land_sketchy (SKETCHY), board_land_hard (drop > 3 m)
//   spot completed         board_celebrate, upper body only
//   the tow gate           board_gate_hop
//   after a respawn        board_skate_push
//   paused                 board_idle
//   never used             board_bail_faceplant, board_bail_backslam, board_getup (no bail state),
//                          board_uber_superman, board_uber_onefoot (their feet leave the bindings)
import { boardPack } from './animPack.js';
import { videoClips } from './riderAnimClips.js';
import { sampleClip } from '../vendor/apex/library.js';
import { Pose, maskFor } from '../vendor/apex/pose.js';
import { ikFootToMount, ikHandToMount, riderWorld, mountWorld, qmul, qinv, qaxis, qrot, IK_LENGTHS } from '../vendor/apex/ik.js';
import { ANKLE_HEIGHT } from '../vendor/apex/vehicleRigs.js';
import { TOY_REST } from '../vendor/apex/rig.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const approach = (v, t, rate, dt) => v + (t - v) * (1 - Math.exp(-rate * dt));
const smooth01 = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

export const ANIM = {
  BLEND_RATE: 9, // base clip weights ease toward their targets at this rate (1/s)
  TUCK_FROM: 16, TUCK_FULL: 20, // m/s
  CARVE_GAIN: 1.25, // steer -> carve clip weight
  CROUCH_LAND: 0.11, // m of extra crouch per landing (scaled by the drop), springing back
  CROUCH_CARVE: 0.05, // m of crouch at full steer at speed
  LEAN_BODY: 0.22, // rad of upper-body lean into a turn (the view rolls the whole figure too)
  HEAD_LOOK: 0.55, // rad, the most the head turns toward where the rider is going
  ROCKET_AFTER: 1.0, // s of method before it becomes a rocket air
  SPOT_BEFORE: 0.3, // s before touchdown the legs start reaching for the landing
  TWEAK_AFTER: 0.5, // s of mute or stalefish before the tweaked clip (japan, melon) takes over (TRICK.TWEAK_AFTER)
};

const GRAB = {
  indy: { clip: 'board_grab_indy', hand: 'R', mount: 'toeMid' },
  method: { clip: 'board_grab_method', hand: 'L', mount: 'heelMid' },
  tail: { clip: 'board_grab_tail', hand: 'R', mount: 'tailTip' },
  mute: { clip: 'board_grab_mute', hand: 'L', mount: 'toeMid' },
  stalefish: { clip: 'board_grab_stalefish', hand: 'R', mount: 'heelBack' },
  japan: { clip: 'board_grab_japan', hand: 'L', mount: 'toeFront' },
  melon: { clip: 'board_grab_melon', hand: 'L', mount: 'heelMid' },
  nose: { clip: 'board_grab_nose', hand: 'L', mount: 'noseTip' },
  rocket: { clip: 'board_uber_rocket', hand: 'B', mount: 'noseTip' },
};
const RAIL_CLIP = { '5050': 'board_rail_5050', boardslide: 'board_rail_boardslide', lipslide: 'board_rail_boardslide', nosepress: 'board_rail_nosepress', tailpress: 'board_rail_tailpress' };

/** Every clip the animator can play (tests check the table covers the pack). */
export const USED_CLIPS = [
  'board_ride', 'board_carve_toe', 'board_carve_heel', 'board_tuck', 'board_preload', 'board_ollie', 'board_nollie', 'board_air',
  'board_spin_l', 'board_spin_r', 'board_flip_tuck', ...new Set(Object.values(GRAB).map((g) => g.clip)),
  'board_rail_enter', 'board_rail_5050', 'board_rail_boardslide', 'board_rail_nosepress', 'board_rail_tailpress', 'board_rail_exit',
  'board_butter', 'board_hockey_stop', 'board_land_soft', 'board_land_sketchy', 'board_land_hard', 'board_celebrate',
  'board_gate_hop', 'board_skate_push', 'board_idle', 'board_wall_ride', 'board_land_spot',
];
export const UNUSED_CLIPS = ['board_bail_faceplant', 'board_bail_backslam', 'board_getup', 'board_uber_superman', 'board_uber_onefoot'];

/** The animator's view of the rider: built by the game (and the tests) from the simulation each frame. */
export function riderState(r, { zone = false, paused = false } = {}) {
  return {
    mode: r.mode, speed: r.speedNow ?? r.speed, steer: r.steer, switch: r.switch,
    grind: r.grind ? { kind: r.grind.kind, style: r.grind.style, shape: r.grind.q?.shape } : null,
    zone: zone || r.railZone, press: r.pressT > 0, trick: r.tricks.view(),
    airLeft: r.mode === 'AIR' && r.landing ? Math.max(0, r.landing.time - (r.time - (r.landingAt ?? r.time))) : 0,
    paused,
  };
}

export function createRiderAnim() {
  const pack = boardPack();
  const L = pack.layout;
  const video = videoClips(L);
  // the clips keyed from the video take the place of the pack's clips of the same name
  const clip = (n) => { const c = video.get(n) || pack.clips.get(n); if (!c) throw new Error(`no clip ${n}`); return c; };
  const pose = new Pose(L);
  const tmp = new Pose(L);
  const upper = maskFor(L, 'upper');

  // looping base clips: { w (eased weight), t (own clock) }
  const base = new Map();
  const baseOf = (n) => { let b = base.get(n); if (!b) { b = { w: 0, t: 0, target: 0, mirror: false }; base.set(n, b); } return b; };
  // one-shots on top: { name, t, end, w, fadeIn, fadeOut, mask, rate }
  const shots = [];
  // the grab layer: the clip runs up to its hold window, holds while the grab does, then plays out
  const grab = { name: null, t: 0, w: 0, hold: 0, prevBlend: 0, prev: null };
  let crouch = 0, crouchV = 0, lastYaw = 0, spinning = 0, look = 0, time = 0, pushT = 0;
  let mirrored = false;

  function play(name, { w = 1, fadeIn = 0.06, fadeOut = 0.12, mask = null, end = null, rate = 1 } = {}) {
    const c = clip(name);
    // one of each at a time
    for (let i = shots.length - 1; i >= 0; i--) if (shots[i].name === name) shots.splice(i, 1);
    shots.push({ name, t: 0, end: end ?? c.duration, w, fadeIn, fadeOut, mask, rate });
  }

  const api = {
    pose,
    clips: () => [...base.entries()].filter(([, b]) => b.w > 0.01).map(([n]) => n).concat(shots.map((s) => s.name), grab.w > 0.01 ? [GRAB[grab.name].clip] : []),
    event(e) {
      switch (e.type) {
        case 'takeoff':
          if (e.kind === 'pop' || e.kind === 'perfect-pop' || e.kind === 'rail-end') play(api.switch ? 'board_nollie' : 'board_ollie', { w: 1 });
          else if (e.kind === 'quarter' || e.kind === 'lip') play('board_ollie', { w: 0.6 });
          else play('board_ollie', { w: 0.4 });
          break;
        case 'land': {
          if (e.rail) break; // the grind's own enter clip
          const hard = (e.drop || 0) > 3;
          const name = hard ? 'board_land_hard' : e.grade === 'SKETCHY' ? 'board_land_sketchy' : 'board_land_soft';
          play(name, { fadeIn: 0.03, fadeOut: 0.2 });
          crouchV -= ANIM.CROUCH_LAND * clamp(0.5 + (e.drop || 0) / 4, 0.5, 1.6) * 6;
          break;
        }
        case 'grind': play('board_rail_enter', { fadeIn: 0.03, fadeOut: 0.12 }); crouchV -= 0.4; break;
        case 'grind-end': if (e.how === 'end') play('board_rail_exit', { fadeOut: 0.15 }); break;
        case 'slash': play('board_hockey_stop', { end: 0.4, fadeOut: 0.12 }); break;
        case 'tow': if (e.phase === 'on') play('board_gate_hop', { fadeOut: 0.2 }); break;
        case 'respawn': pushT = 1.0; break;
        case 'celebrate': play('board_celebrate', { mask: upper, fadeIn: 0.1, fadeOut: 0.2 }); break;
        default: break;
      }
    },
    switch: false,
    /** True while a mirrored clip (the lipslide) leads: the right foot is then on the front binding. */
    get mirrored() { return mirrored; },
    update(dt, s) {
      time += dt;
      api.switch = s.switch;
      const tr = s.trick;
      // ---- base targets ----
      for (const b of base.values()) b.target = 0;
      const set = (n, w, mirror = false) => { const b = baseOf(n); b.target += w; b.mirror = mirror; };
      if (s.paused) set('board_idle', 1);
      else if (pushT > 0) set('board_skate_push', 1);
      else if (s.mode === 'AIR') {
        // the body pose of the trick turning now: spins (and shifties) wind up, flips tuck
        const dy = Math.abs(tr.yaw - lastYaw) / Math.max(dt, 1e-4);
        spinning = approach(spinning, dy > 1 || Math.abs(tr.shifty) > 0.05 ? 1 : 0, 12, dt);
        const flipping = tr.active === 'flip' || tr.active === 'cork' || tr.active === 'rodeo' ? 1 : 0;
        const sp = spinning * (1 - flipping);
        // the last quarter second before touchdown (no trick turning): the legs reach for the snow and the eyes
        // spot the landing, as the video rider does on every air
        const spot = s.airLeft > 0 && s.airLeft < ANIM.SPOT_BEFORE && !tr.grab ? (1 - flipping) * (1 - sp) * smooth01(1 - s.airLeft / ANIM.SPOT_BEFORE) : 0;
        set('board_flip_tuck', flipping);
        if (sp > 0) set(tr.sign > 0 ? 'board_spin_r' : 'board_spin_l', sp);
        if (spot > 0) set('board_land_spot', spot);
        set('board_air', Math.max(0, 1 - flipping - sp - spot));
      } else if (s.mode === 'GRIND' && s.grind && s.grind.kind === 'rail' && s.grind.shape === 'wall') {
        set('board_wall_ride', 1);
      } else if (s.mode === 'GRIND' && s.grind && s.grind.kind === 'rail') {
        set(RAIL_CLIP[s.grind.style] || 'board_rail_5050', 1, s.grind.style === 'lipslide');
      } else if (s.mode === 'GRIND') {
        set('board_tuck', 1); // the tow
      } else {
        const st = clamp(s.steer * ANIM.CARVE_GAIN, -1, 1);
        // regular stance: the toes face the rider's right, so a right turn is a toeside carve (flipped when switch)
        const toe = s.switch ? -st : st;
        const tuck = smooth01((s.speed - ANIM.TUCK_FROM) / (ANIM.TUCK_FULL - ANIM.TUCK_FROM));
        const special = s.press ? 'board_butter' : s.zone ? 'board_preload' : null;
        if (special) set(special, 1);
        else {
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
      for (const [n, b] of base) {
        b.w = approach(b.w, b.target, ANIM.BLEND_RATE, dt);
        if (b.w < 0.002 && b.target === 0) { b.w = 0; b.t = 0; continue; }
        b.t += dt;
        sampleClip(clip(n), b.t, tmp);
        if (b.mirror) tmp.mirror();
        acc += b.w;
        if (acc === b.w) pose.copy(tmp);
        else pose.blend(tmp, b.w / acc);
      }
      if (acc === 0) sampleClip(clip('board_ride'), time, pose);
      // ---- grab layer ----
      const gw = s.mode === 'AIR' ? tr.grabBlend : 0;
      const holding = gw > 0.5 && gw >= grab.prevBlend;
      grab.prevBlend = gw;
      const gname = s.mode === 'AIR' && tr.grab ? grabName(tr) : null;
      if (gname && gname !== grab.name) {
        if (grab.name && grab.w > 0.2) {
          // a tweak or an uber takes over a held grab: cross-fade from where it is to the new clip's hold
          grab.prev = { name: grab.name, t: grab.t, w: 1 };
          grab.name = gname; grab.hold = 0; grab.t = (clip(GRAB[gname].clip).hold || [0])[0];
        } else if (!grab.name || grab.w < 0.2) { grab.name = gname; grab.t = 0; grab.hold = 0; }
      }
      if (grab.prev) {
        grab.prev.w -= dt / 0.2;
        if (grab.prev.w <= 0 || gw < 0.05) grab.prev = null;
      }
      if (grab.name) {
        const c = clip(GRAB[grab.name].clip);
        const [h0, h1] = c.hold || [c.duration * 0.3, c.duration * 0.7];
        if (holding) {
          // reach quickly, then hold with a slow breath inside the hold window
          if (grab.t < h0) grab.t = Math.min(h0, grab.t + dt * 1.8);
          else { grab.hold += dt; grab.t = h0 + (h1 - h0) * 0.5 * (1 - Math.cos(grab.hold * 2.2)); }
        } else grab.t = Math.max(grab.t, h1) + dt; // let go: the clip plays out as the blend falls
        grab.w = gw;
        if (grab.w > 0.002) {
          if (grab.prev) {
            sampleClip(clip(GRAB[grab.prev.name].clip), grab.prev.t, tmp);
            pose.blend(tmp, smooth01(grab.w) * grab.prev.w);
          }
          sampleClip(c, Math.min(grab.t, c.duration), tmp);
          pose.blend(tmp, smooth01(grab.w) * (grab.prev ? 1 - grab.prev.w : 1));
        } else { grab.name = null; grab.prev = null; }
      }
      // ---- one-shots ----
      for (let i = shots.length - 1; i >= 0; i--) {
        const o = shots[i];
        o.t += dt * o.rate;
        if (o.t >= o.end + o.fadeOut) { shots.splice(i, 1); continue; }
        const w = o.w * Math.min(clamp(o.t / o.fadeIn, 0, 1), clamp((o.end + o.fadeOut - o.t) / o.fadeOut, 0, 1));
        sampleClip(clip(o.name), Math.min(o.t, o.end), tmp);
        pose.blend(tmp, w, o.mask);
      }
      mirrored = base.get(RAIL_CLIP.lipslide)?.mirror && base.get(RAIL_CLIP.lipslide).w > 0.5;
      // ---- code layers ----
      // 1. crouch: a spring the landings kick, plus a little through hard carves at speed
      const want = s.mode === 'RIDE' ? -ANIM.CROUCH_CARVE * Math.abs(s.steer) * clamp(s.speed / 16, 0, 1) : 0;
      crouchV += ((want - crouch) * 90 - crouchV * 14) * dt;
      crouch = clamp(crouch + crouchV * dt, -0.16, 0.02);
      pose.t[L.tindex.root * 3 + 1] += Math.min(0, crouch);
      // 2. lean: the upper body leans into the turn (body space roll about the travel axis)
      const lean = s.mode === 'RIDE' ? -s.steer * ANIM.LEAN_BODY * (s.switch ? -1 : 1) : 0;
      if (Math.abs(lean) > 1e-3) rotateBody(pose, 'torso', 0, 0, 1, lean);
      // 3. head look: toward the turn on snow; over the leading shoulder into the landing in a spin
      const lookT = s.mode === 'AIR' ? clamp(-tr.sign * spinning * 0.9, -1, 1) : s.mode === 'RIDE' ? clamp(-s.steer, -1, 1) : 0;
      look = approach(look, lookT * ANIM.HEAD_LOOK, 6, dt);
      if (Math.abs(look) > 1e-3) rotateBody(pose, 'head', 0, 1, 0, look);
      // shifty: the board turns under the rider (the hips follow a little, the feet stay locked by the IK)
      if (s.mode === 'AIR' && Math.abs(tr.shifty) > 1e-3) {
        qaxis(0, 1, 0, tr.shifty * 0.9, _r);
        pose.getQ('board', _c); qmul(_r, _c, _c); pose.setQ('board', _c[0], _c[1], _c[2], _c[3]);
        rotateBody(pose, 'torso', 0, 1, 0, -tr.shifty * 0.35);
      }
      // 4. feet on the bindings (always: no clip the animator plays lifts them), hands on the board in grabs
      const front = mirrored ? 'R' : 'L', back = mirrored ? 'L' : 'R';
      reach(pose, front, 'bindFront');
      reach(pose, back, 'bindBack');
      ikFootToMount(pose, front, 'bindFront', 1, 'board');
      ikFootToMount(pose, back, 'bindBack', 1, 'board');
      if (grab.name && grab.w > 0.05) {
        const g = GRAB[grab.name];
        const w = smooth01((grab.w - 0.05) / 0.6);
        if (g.hand === 'B') { ikHandToMount(pose, 'L', g.mount, w); ikHandToMount(pose, 'R', g.mount, w); }
        else ikHandToMount(pose, g.hand, g.mount, w);
      }
    },
  };

  function grabName(tr) {
    const g = tr.grab;
    if (tr.active === 'flip' || tr.active === 'rodeo') return 'nose';
    if (g === 'method' && tr.grabT > ANIM.ROCKET_AFTER) return 'rocket';
    if (g === 'mute' && tr.grabT > ANIM.TWEAK_AFTER) return 'japan';
    if (g === 'stalefish' && tr.grabT > ANIM.TWEAK_AFTER) return 'melon';
    return GRAB[g] ? g : 'indy';
  }

  return api;
}

// If a binding is out of the leg's reach (a grab pulling the board up hard while a landing clip crouches, a deep
// press), move the body by the difference, so the IK never leaves a foot hanging or folds a knee flat.
const LEG = IK_LENGTHS.THIGH + IK_LENGTHS.SHIN - 0.003;
const LEG_MIN = 0.2;
const TOES = qaxis(0, 1, 0, -Math.PI / 2, [0, 0, 0, 1]);
const _mp = [0, 0, 0], _mq = [0, 0, 0, 1], _hp = [0, 0, 0], _hq = [0, 0, 0, 1], _d = [0, 0, 0], _h = [0, 0, 0];
function reach(pose, side, mount) {
  mountWorld(pose, mount, _mp, _mq);
  qmul(_mq, TOES, _mq);
  qrot(_mq, [0, ANKLE_HEIGHT, 0.035], _d);
  const tx = _mp[0] + _d[0], ty = _mp[1] + _d[1], tz = _mp[2] + _d[2];
  riderWorld(pose, 'hips', _hp, _hq);
  qrot(_hq, TOY_REST[side === 'L' ? 'hipL' : 'hipR'], _h);
  const hx = _hp[0] + _h[0], hy = _hp[1] + _h[1], hz = _hp[2] + _h[2];
  const dx = tx - hx, dy = ty - hy, dz = tz - hz, dist = Math.hypot(dx, dy, dz);
  if (dist <= LEG && dist >= LEG_MIN) return;
  const k = (dist - (dist > LEG ? LEG : LEG_MIN)) / Math.max(dist, 1e-4), o = pose.L.tindex.root * 3;
  pose.t[o] += dx * k; pose.t[o + 1] += dy * k; pose.t[o + 2] += dz * k;
}

// rotate a bone about a body-space axis (by angle), keeping its children attached
const _pw = [0, 0, 0], _pq = [0, 0, 0, 1], _r = [0, 0, 0, 1], _a = [0, 0, 0, 1], _b = [0, 0, 0, 1], _c = [0, 0, 0, 1];
const PARENT = { torso: 'hips', head: 'chest', chest: 'torso', hips: 'root' };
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
