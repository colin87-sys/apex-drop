// APEX DROP — polish layer for the ?anim=2 rider animator: small context animations on top of the clips.
//
//  * reactions: short clips from the 'react' pack (tools/models/blender/anim/clips_react.py), played ADDITIVELY
//    (each frame's difference from the clip's first frame), so a flinch or a wave rides on the riding pose of any
//    vehicle. Authored for a source on the rider's left; mirrored for the right. 'free:L|R|LR' tags say which
//    hands may leave the bike grips (the other stays locked).
//  * look-at: the head (and a little of the chest) turns toward what matters: the rail or kicker coming up, a rival
//    alongside, or a lazy look around when stopped. Only things ahead or beside, at most ~50 degrees off the clip.
//  * emote (T key / emote dock): the character's taunt, on demand.
//  * life: breathing (faster after a boost), knees soaking up terrain bumps, wind buffet at speed, weight shifts
//    when idle.
// Plain arrays, no allocation per frame. Runs between the action layers and the IK, in the authored (regular
// stance) space, so a goofy rider's final mirror applies to it as well.
import * as THREE from 'three';
import { Pose, layoutFor } from './pose.js';
import { packIfReady, sampleClip } from './library.js';
import { riderWorld, qmul, qinv, qrot, qaxis, qnlerp } from './ik.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const damp = (cur, target, k, dt) => cur + (target - cur) * (1 - Math.exp(-k * dt));

const SPINE = ['torso', 'chest', 'head'];
const ARM = { L: ['armL', 'elbowL', 'handL'], R: ['armR', 'elbowR', 'handR'] };

/** Overtake taunt per character (react pack). */
export const TAUNTS = {
  super_shred: 'react_salute', samurai: 'react_bow', rawr: 'react_claw', shark: 'react_chomp', bass_drop: 'react_raise_roof',
  unicorn: 'react_wave', pirate_captain: 'react_point', yeti: 'react_beat_chest', retro_tv: 'react_peace', flame_puffer: 'react_fistpump',
};

// event -> reaction (side: where the source is; null = centred)
const COLLECT = new Set(['starCollect', 'shardCollect', 'slalomGate', 'needleThread', 'skyTargetPop', 'liveCallComplete']);

const _v3 = new THREE.Vector3();
const _q = [0, 0, 0, 1], _q2 = [0, 0, 0, 1], _q3 = [0, 0, 0, 1], _p = [0, 0, 0], _a = [0, 0, 0], _b = [0, 0, 0], _c = [0, 0, 0];
const MAX_TURN = 0.9; // rad (~50 deg) the gaze may move off the clip's own head direction
const NECK_MAX = 80 / 57.3; // head vs chest, all layers summed (authored clips peak at 65)
const CHEST_MAX = 45 / 57.3; // chest vs torso

function slerpId(q, w, o) {
  // identity -> q by w (q in the positive hemisphere)
  let x = q[0], y = q[1], z = q[2], qw = q[3];
  if (qw < 0) { x = -x; y = -y; z = -z; qw = -qw; }
  const ang = Math.acos(clamp(qw, -1, 1)) * w;
  const s = Math.sin(Math.acos(clamp(qw, -1, 1)));
  if (s < 1e-5) { o[0] = 0; o[1] = 0; o[2] = 0; o[3] = 1; return o; }
  const k = Math.sin(ang) / s;
  o[0] = x * k; o[1] = y * k; o[2] = z * k; o[3] = Math.cos(ang);
  return o;
}

/** Shortest rotation taking unit a to unit b, its angle clamped to maxA, into o. */
function fromTo(a, b, maxA, o) {
  const cx = a[1] * b[2] - a[2] * b[1], cy = a[2] * b[0] - a[0] * b[2], cz = a[0] * b[1] - a[1] * b[0];
  const sn = Math.hypot(cx, cy, cz), cs = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  if (sn < 1e-6) { o[0] = 0; o[1] = 0; o[2] = 0; o[3] = 1; return o; }
  const ang = Math.min(Math.atan2(sn, cs), maxA);
  return qaxis(cx / sn, cy / sn, cz / sn, ang, o);
}

/** Rotate a bone by a body-space rotation r (its parents unchanged): local' = inv(parentWorld) * r * world. */
const _rp = [0, 0, 0], _rpq = [0, 0, 0, 1], _rbq = [0, 0, 0, 1], _rr = [0, 0, 0, 1];
function rotateWorld(P, bone, parent, r) {
  _rr[0] = r[0]; _rr[1] = r[1]; _rr[2] = r[2]; _rr[3] = r[3]; // r may be a shared scratch the reads below reuse
  riderWorld(P, parent, _rp, _rpq);
  riderWorld(P, bone, _rp, _rbq);
  qmul(_rr, _rbq, _rbq);
  qinv(_rpq, _rpq);
  qmul(_rpq, _rbq, _rbq);
  P.setQ(bone, _rbq[0], _rbq[1], _rbq[2], _rbq[3]);
}

class React {
  constructor(clip, mirror, gain) {
    this.clip = clip; this.mirror = mirror; this.gain = gain; this.t = 0;
    const tags = clip.tags || [];
    const free = (tags.find((x) => x.startsWith('free:')) || 'free:').slice(5);
    // a mirrored clip frees the other hand
    this.free = { L: free.includes(mirror ? 'R' : 'L'), R: free.includes(mirror ? 'L' : 'R') };
  }
  get w() {
    const d = this.clip.duration;
    return this.gain * clamp(this.t / 0.06, 0, 1) * clamp((d - this.t) / 0.12, 0, 1);
  }
}

export class RiderPolish {
  constructor(animator) {
    this.an = animator;
    this.reacts = [];
    this.queue = [];          // [{name, at, mirror, gain}] delayed reactions (taunt after the look back)
    this.cool = {};           // per-kind cooldowns (s)
    this.look = { dir: [0, 0, -1], w: 0, target: null, kind: '', t: 0, attn: 0, idleT: 0, idle: [0, 0, -1] };
    this.exert = 0;
    this.breath = Math.random() * 6;
    this.bump = { x: 0, v: 0, lastY: null, lastVy: 0, calm: 0 };
    this.ph = Math.random() * 10;
    this.refs = new Map();    // clip name + mirror -> first-frame pose
    this.rp = null;
    this.r0 = null;
  }

  reset() {
    this.reacts.length = 0; this.queue.length = 0;
    this.look.w = 0; this.look.target = null;
    this.bump.lastY = null;
  }

  /** Hand-lock reduction for one side (bike grips) while a reaction uses that hand. */
  freeW(side) {
    let w = 0;
    for (const r of this.reacts) if (r.free[side]) w = Math.max(w, r.w);
    return w;
  }

  play(name, { mirror = false, gain = 1, delay = 0 } = {}) {
    if (delay > 0) { this.queue.push({ name, at: delay, mirror, gain }); return; }
    const pack = packIfReady('react');
    const clip = pack?.clips.get(name);
    if (!clip) return;
    // a new reaction of the same kind restarts; keep at most 2 layered
    this.reacts = this.reacts.filter((r) => r.clip !== clip);
    if (this.reacts.length >= 2) this.reacts.shift();
    this.reacts.push(new React(clip, mirror, gain));
  }

  _ready(kind, cd) {
    if ((this.cool[kind] || 0) > 0) return false;
    this.cool[kind] = cd;
    return true;
  }

  /** Which side of the rider (authored space, after the stance turn) a world point is on: true = right (mirror). */
  _isRight(world) {
    if (!world) return false;
    this._toAuthored(world, _a);
    // into the root bone's frame (on the board the body faces the toe edge)
    this.an.out.getQ('root', _q);
    qinv(_q, _q);
    qrot(_q, _a, _a);
    return _a[0] > 0;
  }

  /** World point -> authored body space (bodyGroup local, mirrored for a goofy rider on the board). */
  _toAuthored(world, out) {
    const bg = this.an.rig.bodyGroup;
    _v3.set(world.x, world.y, world.z);
    bg.worldToLocal(_v3);
    out[0] = this.an.goofyMirror ? -_v3.x : _v3.x; out[1] = _v3.y; out[2] = _v3.z;
    return out;
  }

  _rivalWorld(game, r) {
    if (!r || !game.terrain) return null;
    return game.terrain.toDeckWorld(r.s, r.u, r.h || 0);
  }

  /** Player emote (T key / emote dock): the character's taunt. Returns true if it played. */
  emote(inp) {
    if (!inp || inp.mode === 'wipeout' || !this._ready('emote', 1.2)) return false;
    const taunt = TAUNTS[this.an.personality.theme] || 'react_wave';
    this.play(taunt, { gain: inp.mode === 'air' ? 0.75 : 1 });
    return this.reacts.length > 0;
  }

  /** Sim events (the player): reactions and look targets. */
  events(ev, evData, inp, game) {
    if (inp.mode === 'wipeout' || inp.mode === 'lobby') return;
    const air = inp.mode === 'air';
    const g = air ? 0.7 : 1;
    if (ev.has('nearMiss') && this._ready('flinch', 0.8)) {
      const o = evData('nearMiss')?.obstacle;
      const w = o && game.terrain ? game.terrain.toDeckWorld(o.s, o.u, 0) : null;
      this.play('react_flinch', { mirror: this._isRight(w), gain: g });
    }
    for (const k of ['rivalBump', 'networkShoved']) {
      const e = evData(k);
      if (e && this._ready('stumble', 0.6)) {
        // the hit comes from the rival, or from the side opposite the push
        const w = e.rival ? this._rivalWorld(game, e.rival) : game.terrain?.toDeckWorld(game.s, game.u - (e.dir || 1) * 2, game.h || 0);
        this.play('react_stumble', { mirror: this._isRight(w), gain: g });
      }
    }
    const td = evData('rivalTakedown');
    if (td && this._ready('shove', 0.5)) this.play('react_shove', { mirror: this._isRight(this._rivalWorld(game, td.rival)), gain: g });
    if (ev.has('crateSmash') && this._ready('brace', 0.5)) this.play('react_brace', { gain: g });
    if ((ev.has('turboPad') || ev.has('slipstreamBurst')) && this._ready('boost', 1.2)) { this.play('react_boost', { gain: g }); this.exert = 1; }
    if (ev.has('apexIgnite') && this._ready('flex', 3)) { this.play('react_flex', { gain: g }); this.exert = 1; }
    if (ev.has('comboBank') && this._ready('nod', 3)) this.play('react_nod');
    for (const k of COLLECT) if (ev.has(k) && this._ready('pump', 2.5)) { this.play('react_fistpump', { gain: g }); break; }
  }

  /** The layer itself: reactions (additive), look-at and life, on the animator's output pose. */
  apply(inp, game, dt) {
    const an = this.an, P = an.out, L = P.L;
    for (const k in this.cool) this.cool[k] -= dt;
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const q = this.queue[i];
      q.at -= dt;
      if (q.at <= 0) { this.queue.splice(i, 1); if (inp.mode !== 'wipeout') this.play(q.name, q); }
    }
    if (inp.mode === 'wipeout') { this.reacts.length = 0; }

    // ---- reactions (additive) ----
    if (this.reacts.length) {
      if (!this.rp) { this.rp = new Pose(layoutFor('wing')); this.r0 = new Pose(layoutFor('wing')); }
      for (let i = this.reacts.length - 1; i >= 0; i--) {
        const r = this.reacts[i];
        r.t += dt;
        if (r.t >= r.clip.duration) { this.reacts.splice(i, 1); continue; }
        const w = r.w;
        if (w <= 0.001) continue;
        const ref = this._ref(r.clip, r.mirror);
        sampleClip(r.clip, r.t, this.rp);
        if (r.mirror) this.rp.mirror();
        // spine and head: additive (the riding posture stays, the reaction rides on it)
        for (const b of SPINE) {
          if (L.index[b] === undefined) continue;
          ref.getQ(b, _q2); qinv(_q2, _q2);
          this.rp.getQ(b, _q3);
          qmul(_q2, _q3, _q); // delta = inv(ref) * now (local)
          slerpId(_q, w, _q);
          P.getQ(b, _q2);
          qmul(_q2, _q, _q3);
          P.setQ(b, _q3[0], _q3[1], _q3[2], _q3[3]);
        }
        // arms: the gesture is posed relative to the chest as authored (an additive arm swing points somewhere
        // else on every vehicle), faded in by how far the arm has left its rest so it never snaps. Not in
        // wingsuit flight: the arms carry the membrane.
        if (inp.vehicle === 'wing' && inp.mode === 'air') continue;
        for (const side of ['L', 'R']) {
          const arm = ARM[side];
          let dev = 0;
          for (const b of arm) {
            ref.getQ(b, _q2); this.rp.getQ(b, _q3);
            const dt4 = Math.abs(_q2[0] * _q3[0] + _q2[1] * _q3[1] + _q2[2] * _q3[2] + _q2[3] * _q3[3]);
            dev = Math.max(dev, 2 * Math.acos(clamp(dt4, -1, 1)));
          }
          const e = w * clamp(dev / 0.6, 0, 1);
          if (e < 0.002) continue;
          for (const b of arm) {
            this.rp.getQ(b, _q3);
            P.getQ(b, _q2);
            qnlerp(_q2, _q3, e);
            P.setQ(b, _q2[0], _q2[1], _q2[2], _q2[3]);
          }
        }
      }
    }

    // ---- life ----
    this._life(inp, game, dt);

    // ---- look-at ----
    this._lookAt(inp, game, dt);

    // ---- human limits: whatever stacked up (clip + reactions + look), no owl necks ----
    if (inp.mode !== 'wipeout') { this._limit('head', NECK_MAX); this._limit('chest', CHEST_MAX); }
  }

  /** Scale a bone's local rotation back to at most maxA radians. */
  _limit(bone, maxA) {
    const P = this.an.out;
    if (P.L.index[bone] === undefined) return;
    P.getQ(bone, _q);
    const a = 2 * Math.acos(clamp(Math.abs(_q[3]), 0, 1));
    if (a <= maxA) return;
    slerpId(_q, maxA / a, _q);
    P.setQ(bone, _q[0], _q[1], _q[2], _q[3]);
  }

  _ref(clip, mirror) {
    const key = clip.name + (mirror ? '|m' : '');
    let p = this.refs.get(key);
    if (!p) {
      p = new Pose(clip.layout);
      sampleClip(clip, 0, p);
      if (mirror) p.mirror();
      this.refs.set(key, p);
    }
    return p;
  }

  _rot(bone, ax, ay, az, angle) {
    const P = this.an.out;
    if (P.L.index[bone] === undefined || !angle) return;
    P.getQ(bone, _q2);
    qmul(_q2, qaxis(ax, ay, az, angle, _q3), _q2);
    P.setQ(bone, _q2[0], _q2[1], _q2[2], _q2[3]);
  }

  _life(inp, game, dt) {
    const P = this.an.out, t = inp.time + this.ph;
    const ground = inp.mode === 'ground' || inp.mode === 'pipe' || inp.mode === 'rail';
    const still = inp.speed < 1.5 && (ground || inp.mode === 'lobby');
    // breathing: faster and deeper after a boost / at speed in a tuck
    if (inp.tuck) this.exert = Math.max(this.exert, 0.6);
    this.exert = Math.max(0, this.exert - dt / 4.5);
    const rate = 0.27 + 0.4 * this.exert;
    this.breath += dt * Math.PI * 2 * rate;
    const br = Math.sin(this.breath) * (0.022 + 0.035 * this.exert);
    this._rot('chest', 1, 0, 0, br);
    this._rot('head', 1, 0, 0, -br * 0.6);
    this._rot('armL', 0, 0, 1, -br * 0.25);
    this._rot('armR', 0, 0, 1, br * 0.25);

    // bumps: the deck's vertical acceleration drives a damped dip of the rider root (feet IK bends the knees)
    const y = this.an.rig.root.position.y, B = this.bump;
    if (B.lastY === null || !ground || dt <= 0) { B.lastY = y; B.lastVy = 0; B.calm = 0.3; }
    else {
      const vy = (y - B.lastY) / dt;
      const acc = clamp((vy - B.lastVy) / dt, -45, 45);
      B.lastY = y; B.lastVy = vy;
      B.calm = Math.max(0, B.calm - dt);
      const drive = B.calm > 0 ? 0 : acc;
      // static sink ~2 cm per 10 m/s^2 of upward push, critically-ish damped
      B.v += (-B.x * 110 - B.v * 15 - drive * 0.22 * (this.an.personality.absorb || 1)) * dt;
      B.x = clamp(B.x + B.v * dt, -0.09, 0.03);
    }
    if (!ground) { B.x = damp(B.x, 0, 10, dt); B.v = 0; }
    if (B.x) { const o = P.L.tindex.root * 3; P.t[o + 1] += B.x; }

    // wind buffet at speed
    const ws = clamp((inp.speed - 22) / 40, 0, 1) * (inp.mode === 'lobby' ? 0 : 1);
    if (ws > 0) {
      const n1 = Math.sin(t * 17.3) * 0.6 + Math.sin(t * 29.1 + 1.3) * 0.4;
      const n2 = Math.sin(t * 13.7 + 2.1) * 0.6 + Math.sin(t * 23.9) * 0.4;
      this._rot('head', 1, 0, 0, n1 * 0.035 * ws);
      this._rot('head', 0, 1, 0, n2 * 0.03 * ws);
      this._rot('elbowL', 1, 0, 0, n2 * 0.05 * ws);
      this._rot('elbowR', 1, 0, 0, n1 * 0.05 * ws);
      this._rot('chest', 0, 0, 1, n1 * 0.012 * ws);
    }

    // idle: slow weight shifts
    this._idleW = damp(this._idleW || 0, still ? 1 : 0, 3, dt);
    if (this._idleW > 0.01) {
      const s = Math.sin(t * 0.55) * this._idleW;
      const o = P.L.tindex.root * 3;
      P.t[o] += s * 0.018;
      P.t[o + 1] -= (0.5 + 0.5 * Math.sin(t * 1.1)) * 0.012 * this._idleW;
      this._rot('torso', 0, 0, 1, -s * 0.03);
    }
  }

  _pickTarget(inp, game, dt) {
    const look = this.look;
    look.attn -= dt;
    const glance = () => {
      if (look.attn < -2.6) look.attn = 1.4 + Math.random() * 1.2; // look for a while, then away
      return look.attn > 0;
    };
    // explicit (bots: the player when close), glanced at like a rival
    if (game.lookAt) return glance() ? { kind: 'rival', p: game.lookAt } : null;
    if (inp.mode === 'wipeout' || inp.mode === 'air' || inp.mode === 'lobby') return null;
    const terr = game.terrain;
    if (!terr) return null;
    // the feature coming up (rails, kickers, pipes): anticipation from 30 m out
    const course = game.course;
    if (course && inp.speed > 5) {
      let best = null, bestD = 30;
      const scan = (list) => {
        if (!list) return;
        for (let i = 0; i < list.length; i++) {
          const f = list[i];
          const ds = f.s - game.s;
          if (ds < 6 || ds > bestD || Math.abs(f.u - game.u) > 9) continue;
          best = f; bestD = ds;
        }
      };
      scan(course.features); scan(course.miniKickers);
      if (best) {
        const p = terr.toDeckWorld(best.s, best.u, 0);
        p.y += Math.min(1.5, best.height || 0.8);
        return { kind: 'feature', p };
      }
    }
    // a rival alongside: glance at them now and then
    const rivals = game.rivals;
    if (rivals && rivals.length) {
      let best = null, bestD = 64;
      for (let i = 0; i < rivals.length; i++) {
        const r = rivals[i];
        if (!r || r.downedT > 0) continue;
        const ds = r.s - game.s, du = r.u - game.u;
        const d2 = ds * ds * 0.6 + du * du;
        if (d2 < bestD && ds > -6 && ds < 9) { best = r; bestD = d2; }
      }
      if (best && glance()) return { kind: 'rival', p: this._rivalWorld(game, best) };
    }
    return null;
  }

  _lookAt(inp, game, dt) {
    const an = this.an, P = an.out, look = this.look;
    const tgt = this._pickTarget(inp, game, dt);
    let want = 0;
    riderWorld(P, 'head', _p, _q);
    if (tgt && tgt.p) {
      this._toAuthored(tgt.p, _a);
      _a[0] -= _p[0]; _a[1] -= _p[1]; _a[2] -= _p[2];
      const l = Math.hypot(_a[0], _a[1], _a[2]);
      // only things ahead or beside: nobody looks back over their shoulder at speed
      if (l > 0.5 && _a[2] / l < 0.1) { _a[0] /= l; _a[1] /= l; _a[2] /= l; want = tgt.kind === 'feature' ? 0.7 : 1; }
    } else if (inp.mode === 'ground' || inp.mode === 'lobby') {
      // idle: look around now and then
      if (this._idleW > 0.5) {
        look.idleT -= dt;
        if (look.idleT <= 0) {
          look.idleT = 1.5 + Math.random() * 2.5;
          const yaw = (Math.random() - 0.5) * 1.6, pitch = (Math.random() - 0.35) * 0.4;
          qrot(_q, [Math.sin(-yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)], look.idle);
        }
        _a[0] = look.idle[0]; _a[1] = look.idle[1]; _a[2] = look.idle[2];
        want = 0.8 * this._idleW;
      }
    }
    // busy clips (grabs, übers, bails, celebrations) own the head
    if (inp.mode === 'wipeout' || inp.grabbing || inp.uber || (an.upper && an.upper.w > 0.3)) want = 0;
    look.w = damp(look.w, want, want > look.w ? 5 : 3, dt);
    if (want > 0) {
      // ease the gaze direction (no snapping between targets)
      const k = 1 - Math.exp(-7 * dt);
      for (let i = 0; i < 3; i++) look.dir[i] += (_a[i] - look.dir[i]) * k;
      const l = Math.hypot(...look.dir) || 1;
      look.dir[0] /= l; look.dir[1] /= l; look.dir[2] /= l;
    }
    if (look.w < 0.01) return;
    // a human range: at most MAX_TURN away from where the clip already points the head (the clip's own pose is
    // natural, so the sum stays natural); the chest takes a third of it, the head the rest
    qrot(_q, [0, 0, -1], _b);
    fromTo(_b, look.dir, MAX_TURN, _q2);
    qrot(_q2, _b, _c); // the clamped gaze
    slerpId(_q2, look.w * 0.35, _q2);
    rotateWorld(P, 'chest', 'torso', _q2);
    riderWorld(P, 'head', _p, _q);
    qrot(_q, [0, 0, -1], _b);
    fromTo(_b, _c, MAX_TURN, _q2);
    slerpId(_q2, look.w, _q2);
    rotateWorld(P, 'head', 'chest', _q2);
  }
}
