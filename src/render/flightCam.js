// Flight camera (plans/flight-paths PLAN 7): one camera from the lip to 0.6 s after touchdown.
// Driven by the authored line's slope (smoothed over ~0.5 s) and the rider's position; never by a
// boolean (the deploy is ramped in over 0.8 s). The ground camera's pose is blended in over the
// first 1.2 s and back out over 0.6 s after touchdown; turn rate and view width are rate-limited.
import * as THREE from 'three';
import { FLIGHT_DESIGN, flightCorridor } from '../sim/flight.js';

const _cor = { uc: 0, w: 0 };

const DEG = Math.PI / 180;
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
  blendIn0: 0.3, // s after the lip the reveal starts
  outT: 0.6, // s after touchdown back on the ground camera
  turnRate: 45 * DEG, // rad/s
  revealTurnRate: 110 * DEG, // lip + 0.3 s to the apex
  fovRate: 6, // degrees per second
  fovCap: 86,
  hfovCap: 128,
  rollLook: 0.05,
  roll: 0.16,
  clear: 1.5, // m off the surface, square to it
  far: 5000,
};

const _qG = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _eye = new THREE.Vector3();
const _tgt = new THREE.Vector3();
const _tgtF = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _pos = new THREE.Vector3();
const _qRoll = new THREE.Quaternion();
const _Z = new THREE.Vector3(0, 0, 1);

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
    this.roll = 0;
    this.offX = 0;
    this.yaw = 0; // smoothed canyon heading (du/ds): the view looks down the canyon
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
      this.quat.copy(ground.prevQ || ground.quaternion);
      this.pos.copy(ground.position);
      this.slope = this._worldSlope(game, fl);
      this.offX = 0;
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
    if (s < F.joinS) {
      // lip to apex: ease to the look-down framing; hold it to the deploy; then the dive
      // (PLAN 7 says 3.2 back, 4.5 up: in the real game a standing rider that close fills the
      // top of the frame and hides the drop, portrait worst. Further and higher, rider in the upper third.)
      const port = aspect < 1 ? 1.35 : 1;
      const lb = 6.5 + (FLIGHT_CAM.lookBack * port - 6.5) * apexK;
      const lu = 2.2 + (FLIGHT_CAM.lookUp * port - 2.2) * apexK;
      back = lb + (6.5 - lb) * this.deployK;
      up = lu + (2.2 - lu) * this.deployK;
      fovBase = 68 + 4 * this.deployK;
      pitchT = look + (Math.max(look, pathDown) - look) * this.deployK;
    } else if (s < F.pullS) {
      const j = smooth(F.joinS, F.joinS + 60, s);
      back = 6.5 + 0.3 * j;
      up = 2.2 + 0.2 * j;
      fovBase = 72;
      pitchT = pathDown;
    } else if (s < F.slipS) {
      const p = smooth(F.pullS, F.slipS, s);
      back = 6.8;
      up = 2.4 - 0.2 * smooth(F.pullS, F.pullS + 60, s);
      fovBase = 72 - 2 * p;
      pitchT = pathDown;
    } else {
      const p = smooth(F.slipS, F.slipS + 80, s);
      back = 6.8 + 0.4 * p;
      up = 2.2 - 0.2 * p;
      fovBase = 70;
      pitchT = pathDown;
    }
    const bk = Math.min(1, dt * 3);
    this.back += (back - this.back) * bk;
    this.up += (up - this.up) * bk;
    this.pitch += (pitchT - this.pitch) * Math.min(1, dt * 6);

    // Flight pose: behind and above the rider, square to the smoothed path. Until the deploy the
    // frame stays level (the look-down hangs over the drop); it swings onto the path over 0.8 s.
    const th = this.pitch * this.deployK; // frame angle, down positive (the view's own pitch once deployed)
    const fy = -Math.sin(th), fz = -Math.cos(th); // forward
    const ny = Math.cos(th), nz = -Math.sin(th); // up, square to the path
    const lead = -(game.wingBank || 0) * 1.5;
    this.offX += (lead - this.offX) * Math.min(1, dt * 4);
    // the canyon's heading 0.4 s ahead: the camera swings behind the rider round each bend
    let yawT = 0;
    if (F && F.F && game.s > F.joinS - 40) {
      const x = game.s - F.b0, ahead = Math.max(20, game.speed * 0.4);
      const u0 = flightCorridor(x, F.lap, _cor).uc;
      yawT = Math.max(-0.35, Math.min(0.35, (flightCorridor(x + ahead, F.lap, _cor).uc - u0) / ahead));
    }
    this.yaw += (yawT - this.yaw) * Math.min(1, dt * 2.5);
    const yawX = this.yaw * this.back;
    _eye.set(riderPos.x + this.offX - yawX, riderPos.y - fy * this.back + ny * this.up, riderPos.z - fz * this.back + nz * this.up);
    const dF = _eye.distanceTo(riderPos);
    _tgtF.set(_eye.x - this.offX * 0.5 + this.yaw * dF, _eye.y - Math.sin(this.pitch) * dF, _eye.z - Math.cos(this.pitch) * dF);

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
    // roll follows bank: gentle in the look-down, today's value after
    const rollK = FLIGHT_CAM.rollLook + (FLIGHT_CAM.roll - FLIGHT_CAM.rollLook) * this.deployK;
    const rollT = -(game.wingBank || game.steerSmooth || 0) * rollK;
    this.roll += (rollT - this.roll) * Math.min(1, dt * 7.2);
    if (w <= 1e-4) {
      _qG.copy(ground.quaternion);
    } else {
      _m.lookAt(_pos, _tgt, _up);
      _qG.setFromRotationMatrix(_m);
      _qRoll.setFromAxisAngle(_Z, this.roll * w);
      _qG.multiply(_qRoll);
    }

    // Turn rate limit (110 deg/s in the reveal, 45 elsewhere)
    const reveal = this.outT < 0 && this.t >= FLIGHT_CAM.blendIn0 && s <= F.apexS + 2;
    const rate = reveal ? FLIGHT_CAM.revealTurnRate : FLIGHT_CAM.turnRate;
    if (dt > 0) this.quat.rotateTowards(_qG, rate * dt);
    else this.quat.copy(_qG);
    this.pos.copy(_pos);

    // View width: section base + boost/APEX, capped (86 vertical, 128 horizontal), max 6 deg/s
    let fovT = fovBase + (game.boosting ? 2 : 0) + (game.apexActiveT > 0 ? 1 : 0);
    const hCap = (2 * Math.atan(Math.tan((FLIGHT_CAM.hfovCap * DEG) / 2) / Math.max(0.1, aspect))) / DEG;
    fovT = Math.min(fovT, FLIGHT_CAM.fovCap, hCap);
    fovT = ground.fov + (fovT - ground.fov) * w;
    const df = FLIGHT_CAM.fovRate * dt;
    this.fov += clamp(fovT - this.fov, -df, df);

    out.position.copy(this.pos);
    out.quaternion.copy(this.quat);
    out.fov = this.fov;
    // the look-down sees the valley 1.5 km below and the ranges beyond it
    if (this._baseFar) out.far = Math.max(this._baseFar, FLIGHT_CAM.far);
    out.updateProjectionMatrix();
    return true;
  }

  /** World dy/ds of the authored line at the rider. */
  _worldSlope(game, fl) {
    const line = game.terrain.riftLine(game.s);
    return game.terrain.baseYSlope(game.s) + (fl && line ? line.slope : 0);
  }

  /** Keep the camera 1.5 m off the surface, measured square to it. */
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
