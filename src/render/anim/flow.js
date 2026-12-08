// APEX DROP — "flow" layer: the body-weight channels that make a jump read as one continuous motion.
//
// Adapted from a measured study of how a AAA snowboard game moves (see plans/rider-animation/FLOW.md): the rider
// is not blended between clips so much as driven by a handful of smooth channels, each with its own settle time,
// and every phase of a jump (crouch, pop, air, prepare-to-land, absorb, recover) is a target for those channels.
// The numbers below are our own tuning of those ideas, not game data.
//
// Channels (all springs, critically damped unless noted):
//   stretch  how tall the rider stands: 1 neutral, 0.56 deepest absorb, 1.33 the pop "kicker".
//            Drives the hips down/up; the foot IK keeps the boots on the vehicle, so the knees do the bending.
//   pitch    torso lean, radians, forward positive (settles slowly, 0.4 s).
//   arms     how far the arms lift off the body, 0..1 (settles 0.25 s).
// Interpretations were checked against the study's verification pass; see FLOW.md for which numbers are measured and which are ours.
// Phases: ride / crouch / pop / air / prepareLand / absorb / recover. The time to touchdown is predicted from the
// sim's own gravity, so the legs start loading half a second before the ground arrives.
//
// Plain numbers in, plain numbers out: the layer has no three.js dependency and runs in Node tests.
import { qmul, qaxis } from './ik.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth01 = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

export const FLOW = {
  // seconds for a channel to settle (98%) toward its target
  settle: { ground: 0.05, pop: 0.045, air: 0.16, absorb: 0.06, recover: 0.2, pitch: 0.4, arms: 0.25 },
  // 2nd-order damping: 1 = critical (no overshoot). Ground riding is a touch under for a lively release.
  zeta: { ground: 0.62, pop: 0.7, air: 1, absorb: 0.8, recover: 0.75 },
  crouchStretch: 0.66,      // fully charged crouch
  popStretch: 1.14,         // extension through the pop
  popStartStretch: 0.96,    // the ollie runs 0.96 -> 1.14 (measured)
  kickerStretch: 1.33,      // only a turning ollie reaches this (measured); used when steering hard at take-off
  popTime: 0.15,            // seconds of the pop (0.30 for a long one)
  airStretch: 0.9,          // relaxed in the air
  tuckStretch: 0.72,        // flipping
  prepareLandAt: 0.5,       // seconds before touchdown the legs start to load
  prepareLandStretch: 0.8,  // OUR tuning: the study has no prepare-to-land value
  landHoldStretch: 0.755,   // landing recovery is one held pose (measured)
  landDepth: { soft: 0, sketchy: 0.07, hard: 0.13 }, // extra dip on contact, keyed to how bad the landing is (ours)
  absorbTime: 0.15,         // brief dip on contact (ours; the data keys landing poses to angle, not time)
  holdTime: 0.3,            // hold the landing pose, then ease out (ours)
  recoverTime: 0.3,
  carveLow: 0.66,           // carve stretch follows lean: lowest near flat ...
  carveHigh: 0.88,          // ... 0.85-0.91 at full lean (measured)
  windupRise: 0.25,         // wind-up builds 0 -> full over 0.25 s, then decays (measured)
  legTravel: 0.4,           // metres of hip travel per unit of stretch below 1
  legReach: 0.2,            // ... above 1 (the legs are nearly straight already)
};

export class FlowLayer {
  constructor() {
    this.reset();
  }

  reset() {
    this.phase = 'ride';
    this.t = 0;             // time in this phase
    this.airT = 0;
    this.crouchT = 0;
    this.turning = false;
    this.kind = 'soft';
    this.long = false;
    this.stretch = 1; this.stretchV = 0;
    this.pitch = 0; this.pitchV = 0;
    this.arms = 0.3; this.armsV = 0;
    this.out = { rootY: 0, rootZ: 0, torso: 0, chest: 0, arms: 0.3, stretch: 1, phase: 'ride' };
    this._mode = null;
    this._gain = 0;
  }

  _enter(phase) {
    this.phase = phase;
    this.t = 0;
  }

  /**
   * Advance one frame. inp: { mode, speed, steer, carve, crouch, vy, h, flip (|flip rate| deg/s), kind, popped,
   * floated, remaining (optional predicted seconds to touchdown) }. Returns this.out.
   */
  step(inp, dt, remainingFn = null) {
    const F = FLOW;
    const mode = inp.mode;
    const was = this._mode;
    this.t += dt;
    const grounded = mode === 'ground' || mode === 'pipe' || mode === 'lobby';
    const lobby = mode === 'lobby';
    const air = mode === 'air';

    // ---- phase transitions ----
    if (was !== mode) {
      if (air && was !== 'air') {
        this._enter('pop');
        this.turning = Math.abs(inp.steer || 0) > 0.6;
        this.long = Boolean(inp.long);
        this.airT = 0;
      } else if (grounded && was === 'air') {
        this.kind = inp.kind || (inp.vy < -16 ? 'hard' : 'soft');
        // a hard fall digs deeper
        this._depthBoost = clamp((-inp.vy - 8) / 30, 0, 0.12);
        this._enter('absorb');
      } else if (!air && !grounded) {
        this._enter('ride'); // rail / wipeout: other layers own the body
      }
      this._mode = mode;
    }
    if (air) this.airT += dt;

    // ---- targets ----
    let tgt = 1, pTgt = 0, aTgt = 0.3, kind = 'ground';
    let zeta = F.zeta.ground, settle = F.settle.ground;

    if (grounded) {
      if (this.phase === 'absorb') {
        const depth = (F.landDepth[this.kind] ?? 0) + (this._depthBoost || 0);
        if (this.t < F.absorbTime) {
          tgt = F.landHoldStretch - depth; pTgt = 0.3; aTgt = 0.15;
          settle = F.settle.absorb; zeta = F.zeta.absorb; kind = 'absorb';
        } else {
          this._enter('recover');
        }
      }
      if (this.phase === 'recover') {
        // one held pose, then up
        const k = smooth01((this.t - F.holdTime) / F.recoverTime);
        tgt = F.landHoldStretch + (1 - F.landHoldStretch) * k;
        pTgt = 0.18 * (1 - k); aTgt = 0.15 + 0.15 * k;
        settle = F.settle.recover; zeta = F.zeta.recover; kind = 'recover';
        if (this.t >= F.holdTime + F.recoverTime) this._enter('ride');
      }
      if (this.phase === 'ride' || this.phase === 'pop') {
        if (this.phase === 'pop') this._enter('ride');
        // crouch charge (holding jump) loads the legs; carving loads them toward the apex of the turn
        // wind-up: builds 0 -> full over 0.25 s while the charge is held, then decays a little (not a hold)
        if ((inp.crouch || 0) > 0.05) this.crouchT += dt; else this.crouchT = 0;
        const ct = this.crouchT;
        const windup = ct < F.windupRise ? smooth01(ct / F.windupRise) : 1 - 0.25 * smooth01((ct - F.windupRise) / 0.4);
        const crouch = smooth01(inp.crouch || 0) * windup;
        // carve: stretch follows lean (lowest near flat, 0.85-0.91 at full lean), gated so riding straight stays tall
        const lean = lobby ? 0 : clamp(Math.abs(inp.steer || 0), 0, 1);
        const gate = smooth01(lean / 0.2) * smooth01(((inp.speed || 0) - 3) / 10);
        const carveS = F.carveLow + (F.carveHigh - F.carveLow) * lean;
        const carve = 1 - gate * (1 - carveS);
        const edge = gate * lean;
        tgt = Math.min(1 - (1 - F.crouchStretch) * crouch, carve);
        pTgt = 0.28 * crouch + 0.05 * edge;
        aTgt = 0.3 + 0.1 * edge;
        kind = crouch > 0.05 ? 'crouch' : 'ground';
        settle = crouch > 0.05 ? 0.09 : F.settle.ground;
      }
    } else if (air) {
      const left = remainingFn ? remainingFn(inp, this.airT) : inp.remaining;
      const flip = smooth01((inp.flip || 0) / 300);
      if (this.phase === 'pop') {
        const dur = this.long ? F.popTime * 2 : F.popTime;
        const k = clamp(this.t / dur, 0, 1);
        // ollie: 0.96 -> 1.14 through the pop; a turning ollie kicks to 1.33 first
        const top = this.turning ? F.kickerStretch : F.popStretch;
        tgt = k < 0.5 ? F.popStartStretch + (top - F.popStartStretch) * smooth01(k / 0.5) : top + (F.airStretch - top) * smooth01((k - 0.5) / 0.5);
        pTgt = -0.05; aTgt = 0.55 + 0.3 * (1 - k);
        settle = F.settle.pop; zeta = F.zeta.pop; kind = 'pop';
        if (this.t >= dur) this._enter('air');
      }
      if (this.phase === 'air' || this.phase === 'prepareLand') {
        if (left !== undefined && left < F.prepareLandAt && this.airT > 0.2) {
          if (this.phase !== 'prepareLand') this._enter('prepareLand');
        } else if (this.phase === 'prepareLand') this._enter('air');
        if (this.phase === 'prepareLand') {
          const k = smooth01(this.t / 0.3);
          tgt = F.airStretch + (F.prepareLandStretch - F.airStretch) * k;
          pTgt = 0.2 * k; aTgt = 0.3 * (1 - k * 0.5);
          settle = 0.12; zeta = 1; kind = 'prepareLand';
        } else {
          tgt = F.airStretch + (F.tuckStretch - F.airStretch) * flip;
          pTgt = 0.08 + 0.12 * flip; aTgt = 0.7 - 0.3 * flip;
          settle = F.settle.air; zeta = F.zeta.air; kind = 'air';
        }
      }
    } else {
      // rail / wipeout: neutral, the clips drive the body
      tgt = 1; pTgt = 0; aTgt = 0.3; settle = 0.1; zeta = 1;
    }

    // ---- springs (analytic enough for 60 Hz; sub-step for large frames) ----
    const w = 4 / (Math.max(0.01, settle) * Math.max(0.3, zeta));
    const n = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.stretchV += ((tgt - this.stretch) * w * w - 2 * zeta * w * this.stretchV) * h;
      this.stretch += this.stretchV * h;
    }
    this.stretch = clamp(this.stretch, 0.5, 1.4);
    const pw = 4 / F.settle.pitch;
    const aw = 4 / F.settle.arms;
    for (let i = 0; i < n; i++) {
      this.pitchV += ((pTgt - this.pitch) * pw * pw - 2 * pw * this.pitchV) * h;
      this.pitch += this.pitchV * h;
      this.armsV += ((aTgt - this.arms) * aw * aw - 2 * aw * this.armsV) * h;
      this.arms += this.armsV * h;
    }

    const s = this.stretch;
    const o = this.out;
    o.stretch = s;
    o.phase = this.phase === 'ride' ? kind : this.phase;
    o.rootY = (s < 1 ? (s - 1) * F.legTravel : (s - 1) * F.legReach);
    o.rootZ = 0;
    o.torso = this.pitch * 0.6;                    // forward positive
    o.chest = this.pitch * 0.4;
    o.arms = clamp(this.arms, 0, 1);
    return o;
  }

  /** Adds this frame's channels onto the animator's output pose (rider space, before the foot IK). */
  apply(P, gain = 1) {
    const o = this.out;
    const ro = P.L.tindex.root * 3;
    P.t[ro + 1] += o.rootY * gain;
    P.t[ro + 2] += o.rootZ * gain;
    const q = [0, 0, 0, 1], r = [0, 0, 0, 1];
    const rot = (bone, ax, ay, az, ang) => {
      if (!ang || P.L.index[bone] === undefined) return;
      P.getQ(bone, q);
      qmul(q, qaxis(ax, ay, az, ang, r), q);
      P.setQ(bone, q[0], q[1], q[2], q[3]);
    };
    // rider faces -Z: rotating about +X leans the torso back, so forward lean is negative
    rot('torso', 1, 0, 0, -o.torso * gain);
    rot('chest', 1, 0, 0, -o.chest * gain);
    rot('head', 1, 0, 0, (o.torso + o.chest) * 0.7 * gain); // the head stays level, eyes on the landing
    // arms lift outward from the body: left is negative Z, right positive; neutral (0.3) adds nothing
    const lift = (o.arms - 0.3) * 0.9 * gain;
    rot('armL', 0, 0, 1, -lift);
    rot('armR', 0, 0, 1, lift);
  }
}
