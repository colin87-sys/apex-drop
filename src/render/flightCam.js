// Flight camera (plans/flight-paths PLAN 7): one camera from the lip to 0.6 s after touchdown.
// Driven by the authored line's slope (smoothed over ~0.5 s) and the rider's position; never by a
// boolean (the deploy is ramped in over 0.8 s). The ground camera's pose is blended in over the
// first 1.2 s and back out over 0.6 s after touchdown; turn rate and view width are rate-limited.
import * as THREE from 'three';
import { FLIGHT_BANK, FLIGHT_DESIGN, flightCorridor, overhangCeil } from '../sim/flight.js';
import { RUSH_FX, rushBack, rushFov, rushUp } from './rush.js';

const DEG = Math.PI / 180;
const HEAD_H = 2.2; // m: the top of the rider (helmet, hair) over their feet
const HEAD_NDC = 0.76; // the head at least 12% below the top edge
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (e0, e1, v) => {
  const t = clamp((v - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

export const FLIGHT_CAM = {
  lookDownDeg: 57, // pitch from the apex to the deploy
  lookBack: 6,
  lookUp: 7,
  maxPitchDeg: 77,
  blendIn0: 0.1, // s after the lip the reveal starts (FEEL 2.2: no blank beat over the lip)
  outT: 0.6, // s after touchdown back on the ground camera
  turnRate: 45 * DEG, // rad/s
  revealTurnRate: 110 * DEG, // lip + 0.3 s to the apex
  fovRate: 6, // degrees per second
  rushFovRate: 16, // the rush term's own rate (FEEL 4.2 A)
  fovCap: 86,
  hfovCap: 128,
  clear: 1.5, // m off the surface, square to it
  far: 5000,
  // BOOST RUSH (speed-feel analysis A, D, E): on a boost's start the view kicks wide fast, the
  // camera trails back and the speed blur peaks, together, for about 0.35 s; then the view settles
  // to a held width while the boost lasts and lets go over 0.6 s after. Never rate-limited.
  kick: { peak: 9, peakT: 0.13, hold: 4.5, settleT: 0.35, release: 0.6, capOver: 12 },
  trail: { k: 0.14, outT: 0.5, backT: 0.25 }, // the camera's back and up stretch 14%, then spring in
};

/** The boost kick's view width (deg) `t` s into a boost. */
export function boostKick(t) {
  const K = FLIGHT_CAM.kick;
  if (t < K.peakT) { const u = t / K.peakT; return K.peak * (1 - (1 - u) * (1 - u)); }
  if (t < K.settleT) { const u = (t - K.peakT) / (K.settleT - K.peakT); return K.peak + (K.hold - K.peak) * u * u * (3 - 2 * u); }
  return K.hold;
}

/** The camera's stretch (0..1) `t` s into a boost: out over outT, back in over backT. */
export function boostTrail(t) {
  const T = FLIGHT_CAM.trail;
  if (t < T.outT) { const u = t / T.outT; return u * u * (3 - 2 * u); }
  if (t < T.outT + T.backT) { const u = (t - T.outT) / T.backT; return 1 - u * u * (3 - 2 * u); }
  return 0;
}

const _eul = new THREE.Euler();
const _qL = new THREE.Quaternion();
const _qG = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _eye = new THREE.Vector3();
const _tgt = new THREE.Vector3();
const _tgtF = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _pos = new THREE.Vector3();

export class FlightCam {
  constructor() {
    this.reset();
  }

  reset() {
    this.active = false;
    this.t = 0; // s since the lip
    this.outT = -1; // s since touchdown (-1 while flying)
    this.slope = 0; // smoothed world slope of the authored line (dy/ds)
    this.deployK = 0; // 0 -> 1 over 0.8 s after the deploy
    this.back = 6.5;
    this.up = 2.2;
    this.pitch = 0; // rad, down positive
    this.fov = 68;
    this.fovR = 0; // the rush part of the view width
    this.fovOut = 68;
    this.rush = 0;
    this.boostT = -1; // s into the current boost (-1: none)
    this.fovB = 0; // the boost kick's view width
    this.burst = 0; // 0..1, the boost rush's peak (the speed blur reads it)
    this.roll = 0; // always 0: the flight camera never rolls (FEEL 3.2)
    this.quat = new THREE.Quaternion();
    this.pos = new THREE.Vector3();
    this._fl = null;
    this.lastW = 0;
  }

  /** True while the flight camera owns (part of) the view. */
  get owns() {
    return this.active;
  }

  /**
   * One step. `ground` is the ground camera's pose this frame ({ position, quaternion, fov }),
   * `aspect` the viewport's width / height. Writes the result to `out` (a THREE camera).
   */
  step(dt, game, riderPos, ground, aspect, out) {
    const fl = game.fl;
    if (fl && !this.active) {
      this.reset();
      this.active = true;
      this.pitch = pitchOf(ground.quaternion);
      this.fov = ground.prevFov ?? ground.fov;
      this.fovOut = this.fov;
      this.quat.copy(ground.prevQ || ground.quaternion);
      this.pos.copy(ground.position);
      this.slope = this._worldSlope(game, fl);
      if (this._baseFar === undefined) this._baseFar = out.far;
    }
    if (!this.active) return false;
    if (fl) {
      this._fl = fl;
      this.outT = -1;
    } else if (this.outT < 0) {
      this.outT = 0;
    }
    const F = this._fl;
    if (this.outT >= 0) {
      this.outT += dt;
      if (this.outT >= FLIGHT_CAM.outT) {
        this.active = false;
        if (this._baseFar) {
          out.far = this._baseFar;
          out.updateProjectionMatrix();
        }
        return false;
      }
    }
    this.t += dt;
    const s = game.s;
    const k = Math.min(1, dt / 0.25); // ~0.5 s smoothing window
    this.slope += (this._worldSlope(game, fl) - this.slope) * k;
    const deployed = fl ? fl.phase === 'wing' : true;
    this.deployK = clamp(this.deployK + (deployed ? dt / 0.8 : -dt / 0.8), 0, 1);
    const pathDown = clamp(Math.atan(-this.slope), -20 * DEG, FLIGHT_CAM.maxPitchDeg * DEG);

    // Section targets (PLAN 7)
    const apexK = smooth(F.lipS, F.apexS, s);
    let back, up, fovBase;
    const look = FLIGHT_CAM.lookDownDeg * DEG;
    let pitchT;
    // after the deploy the camera's distance and the view width read RUSH (FEEL 4.2 A), not the section
    if (fl && typeof fl.rush === 'number') this.rush = fl.rush;
    const rush = this.rush || 0;
    const rb = rushBack(rush), ru = rushUp(rush);
    if (s < F.joinS) {
      // lip to apex: ease to the look-down framing; hold it to the deploy; then the dive
      // (PLAN 7 says 3.2 back, 4.5 up: in the real game a standing rider that close fills the
      // top of the frame and hides the drop, portrait worst. Further and higher, rider in the upper third.)
      const port = aspect < 1 ? 1.35 : 1;
      const lb = 6.5 + (FLIGHT_CAM.lookBack * port - 6.5) * apexK;
      const lu = 2.2 + (FLIGHT_CAM.lookUp * port - 2.2) * apexK;
      back = lb + (rb - lb) * this.deployK;
      up = lu + (ru - lu) * this.deployK;
      pitchT = look + (Math.max(look, pathDown) - look) * this.deployK;
    } else {
      back = rb;
      up = ru;
      pitchT = pathDown;
    }
    fovBase = 68 + (RUSH_FX.fov[0] - 68) * this.deployK;
    // down in the landing zone (and the last metres to it): ride height, like the ground camera
    if (s > F.outS) {
      const low = fl && fl.phase === 'landed' ? 1 : clamp(1 - (game.h || 0) / 3, 0, 1);
      up += (Math.max(up, 2.9) - up) * low;
    }
    const bk = Math.min(1, dt * 3);
    this.back += (back - this.back) * bk;
    this.up += (up - this.up) * bk;
    // the boost rush: its clock, and the camera's stretch (back and up together, so the rider holds
    // its place on screen and only shrinks a little)
    const boosting = !!(game.boosting && fl && fl.phase === 'wing');
    if (boosting) this.boostT = this.boostT < 0 ? 0 : this.boostT + dt;
    else this.boostT = -1;
    const stretch = 1 + FLIGHT_CAM.trail.k * (this.boostT >= 0 ? boostTrail(this.boostT) : 0);
    this.pitch += (pitchT - this.pitch) * Math.min(1, dt * 6);

    // Flight pose: behind and above the rider, square to the smoothed path. Until the deploy the
    // frame stays level (the look-down hangs over the drop); it swings onto the path over 0.8 s.
    const th = this.pitch * this.deployK; // frame angle, down positive (the view's own pitch once deployed)
    const fy = -Math.sin(th), fz = -Math.cos(th); // forward
    const ny = Math.cos(th), nz = -Math.sin(th); // up, square to the path
    // One heading (FEEL 3.2): the view looks straight down the fall line (-Z; the run's centre does
    // not bend inside a flight) and sits square behind the rider, one to one sideways. No yaw of its
    // own, no side offset, no roll: the canyon slides and bends round a still frame, and bank shows
    // on the rider's body only.
    _eye.set(riderPos.x, riderPos.y + (-fy * this.back + ny * this.up) * stretch, riderPos.z + (-fz * this.back + nz * this.up) * stretch);
    // down in the landing zone the camera rides at ground-camera height over the snow behind you
    this.landK = clamp((this.landK || 0) + (fl && fl.phase === 'landed' ? dt / 0.6 : -dt / 0.6), 0, 1);
    if (this.landK > 0) {
      const T = game.terrain, cs = Math.max(0, -_eye.z);
      const gy = T.groundY(cs, _eye.x - T.centerX(cs)) + 2.6;
      if (_eye.y < gy) _eye.y += (gy - _eye.y) * smooth(0, 1, this.landK);
    }
    const dF = _eye.distanceTo(riderPos);
    _tgtF.set(_eye.x, _eye.y - Math.sin(this.pitch) * dF, _eye.z - Math.cos(this.pitch) * dF);

    // Blend with the ground camera: in from lip + 0.3 s to the apex, out over 0.6 s after touchdown.
    // Eye and look point blend together, so the rider stays in view through the hand-off.
    const tApex = (F.apexS - F.lipS) / FLIGHT_DESIGN.floatPace;
    const wIn = smooth(FLIGHT_CAM.blendIn0, Math.max(FLIGHT_CAM.blendIn0 + 0.3, tApex), this.t);
    const w = this.outT >= 0 ? 1 - smooth(0, FLIGHT_CAM.outT, this.outT) : wIn;
    this.lastW = w;
    const dG = ground.position.distanceTo(riderPos);
    _fwd.set(0, 0, -1).applyQuaternion(ground.quaternion);
    _tgt.copy(ground.position).addScaledVector(_fwd, dG).lerp(_tgtF, w);
    _pos.copy(ground.position).lerp(_eye, w);
    this._clearSurface(game, _pos);
    if (fl && fl.lap >= 2) this._underShelf(game, fl, _pos, riderPos);
    // Portrait reveal framing (FEEL 2.2 step 8): from the lip to the deploy the rider's head stays
    // at least 12% below the top of the screen (the look never tips down past it)
    let held = false;
    if (fl && fl.phase !== 'wing' && this.outT < 0) held = this._holdHead(_pos, _tgt, riderPos, w <= 1e-4 ? ground.quaternion : null);
    if (w <= 1e-4 && !held) {
      _qG.copy(ground.quaternion);
    } else {
      _m.lookAt(_pos, _tgt, _up);
      _qG.setFromRotationMatrix(_m);
    }

    // Turn rate limit (110 deg/s in the reveal, 45 elsewhere)
    const reveal = this.outT < 0 && this.t >= FLIGHT_CAM.blendIn0 && s <= F.apexS + 2;
    const rate = reveal ? FLIGHT_CAM.revealTurnRate : FLIGHT_CAM.turnRate;
    if (dt > 0) this.quat.rotateTowards(_qG, rate * dt);
    else this.quat.copy(_qG);
    this.pos.copy(_pos);

    // View width: a base (68 in the float, RUSH_FX.fov[0] after the deploy) + boost/APEX at most
    // 6 deg/s, plus the rush term (up to 22 more) at most 16 deg/s; capped 86 vertical, 128 horizontal
    let fovT = fovBase + (game.apexActiveT > 0 ? 1 : 0);
    const hCap = (2 * Math.atan(Math.tan((FLIGHT_CAM.hfovCap * DEG) / 2) / Math.max(0.1, aspect))) / DEG;
    const cap = Math.min(FLIGHT_CAM.fovCap, hCap);
    fovT = Math.min(fovT, cap);
    fovT = ground.fov + (fovT - ground.fov) * w;
    const df = FLIGHT_CAM.fovRate * dt;
    this.fov += clamp(fovT - this.fov, -df, df);
    const frT = (rushFov(rush) - RUSH_FX.fov[0]) * this.deployK * w;
    const dr = FLIGHT_CAM.rushFovRate * dt;
    this.fovR += clamp(frT - this.fovR, -dr, dr);
    // the boost kick: straight onto its curve while boosting, let go over `release` s after
    const K = FLIGHT_CAM.kick;
    if (this.boostT >= 0) this.fovB = boostKick(this.boostT) * w;
    else this.fovB = Math.max(0, this.fovB - (K.hold / K.release) * dt);
    // (the stream's surge widens the view on the kick's channel)
    if (fl && fl.streamK) this.fovB = Math.max(this.fovB, 7 * (fl.streamK / 0.15) * w);
    this.burst = this.boostT >= 0 && this.boostT < K.settleT ? Math.sin((Math.PI * this.boostT) / K.settleT) : 0;
    this.fovOut = Math.min(cap, this.fov + this.fovR) + Math.min(this.fovB, Math.max(0, Math.min(cap + K.capOver, (2 * Math.atan(Math.tan((FLIGHT_CAM.hfovCap * DEG) / 2) / Math.max(0.1, aspect))) / DEG) - Math.min(cap, this.fov + this.fovR)));

    out.position.copy(this.pos);
    out.quaternion.copy(this.quat);
    // BANKED steering (prototype): the view leans with the suit's roll and looks a little into
    // the turn. The classic slide keeps FEEL 3.2's still frame.
    const bankOn = game.wingFeel === 1 && fl && fl.phase === 'wing';
    const lean = bankOn ? -(game.wingBank || 0) * FLIGHT_BANK.camRoll * w : 0;
    const yaw = bankOn ? -Math.atan2(game.vu || 0, Math.max(10, game.speed || 0)) * FLIGHT_BANK.camLead * w : 0;
    this.lean = (this.lean || 0) + (lean - (this.lean || 0)) * Math.min(1, dt * 8);
    this.yawL = (this.yawL || 0) + (yaw - (this.yawL || 0)) * Math.min(1, dt * 6);
    if (Math.abs(this.lean) > 1e-5 || Math.abs(this.yawL) > 1e-5) {
      _eul.set(0, this.yawL, this.lean, 'YXZ');
      _qL.setFromEuler(_eul);
      out.quaternion.multiply(_qL);
    }
    out.fov = this.fovOut;
    // the look-down sees the valley 1.5 km below and the ranges beyond it
    if (this._baseFar) out.far = Math.max(this._baseFar, FLIGHT_CAM.far);
    out.updateProjectionMatrix();
    return true;
  }

  /**
   * Raise the look point `tgt` (seen from `pos`) so a point HEAD_H over the rider sits no higher
   * than HEAD_NDC on screen. With `q` (a pose to keep) the look point is first taken from it.
   * Returns true when it moved the look.
   */
  _holdHead(pos, tgt, rider, q) {
    if (q) {
      _fwd.set(0, 0, -1).applyQuaternion(q);
      tgt.copy(pos).addScaledVector(_fwd, Math.max(1, pos.distanceTo(rider)));
    }
    const hx = rider.x - pos.x, hz = rider.z - pos.z;
    const dh = Math.hypot(hx, hz);
    const pHead = Math.atan2(pos.y - (rider.y + HEAD_H), Math.max(0.5, dh)); // down positive
    const tx = tgt.x - pos.x, tz = tgt.z - pos.z;
    const dt2 = Math.max(0.5, Math.hypot(tx, tz));
    const pLook = Math.atan2(pos.y - tgt.y, dt2);
    const lim = Math.atan(HEAD_NDC * Math.tan((this.fovOut * DEG) / 2)) * 0.97;
    if (pLook - pHead <= lim) return false;
    tgt.y = pos.y - Math.tan(pHead + lim) * dt2;
    return true;
  }

  /** World dy/ds of the authored line at the rider. */
  _worldSlope(game, fl) {
    const line = game.terrain.riftLine(game.s);
    return game.terrain.baseYSlope(game.s) + (fl && line ? line.slope : 0);
  }

  /** Keep the camera 1.5 m off the surface, measured square to it. */
  /**
   * Lap 3's overhang: on its side the camera stays camClear under its underside (never inside the
   * rock, and never over it looking down at its roof), and never below the rider's head.
   */
  _underShelf(game, fl, p, riderPos) {
    const T = game.terrain;
    const cs = Math.max(0, -p.z);
    const cor = flightCorridor(cs - fl.b0, fl.lap, this._shCor || (this._shCor = { uc: 0, w: 0 }));
    const u = p.x - T.centerX(cs);
    const c = overhangCeil(cs - fl.b0, fl.lap, u - cor.uc);
    if (c === Infinity) return;
    const top = Math.max(T.deckY(cs, u) + c, riderPos.y + 0.6);
    if (p.y > top) p.y = top;
  }

  _clearSurface(game, p) {
    const T = game.terrain;
    const cs = Math.max(0, -p.z);
    const u = p.x - T.centerX(cs);
    const gy = T.groundY(cs, u);
    const g = T.baseYSlope(cs);
    const sec = Math.sqrt(1 + g * g);
    const min = gy + FLIGHT_CAM.clear * sec;
    if (p.y < min) p.y = min;
  }
}

/** Downward pitch of a camera quaternion (rad, down positive). */
function pitchOf(q) {
  const v = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
  return Math.asin(clamp(-v.y, -1, 1));
}
