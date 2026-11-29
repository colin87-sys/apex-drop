// APEX DROP — the ?anim=2 rider animator (rider animation plan, section 5).
//
// Runs at the end of RiderRig.update() and owns the pose of the toy rider's 19 joints, the body placement
// and the vehicle placement. Phase 1 (this file's first job): the wingsuit, with the skinned membrane,
// the jet pack on the chest bone and a real flight pose (glide / dive / flare / bank).
import * as THREE from 'three';
import { attachWingMembrane } from '../toy/wingMembrane.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const damp = (cur, target, k, dt) => cur + (target - cur) * (1 - Math.exp(-k * dt));

const _m = new THREE.Matrix4();
const _inv = new THREE.Matrix4();

/** Toy jet pack nozzles in chest space (tools/models/vehicles/wingsuit.mjs buildWingsuitPack). */
const PACK_NOZZLES = [[-0.086, -0.17, 0.252], [0.086, -0.17, 0.252]];

export class RiderAnimator {
  constructor(rig) {
    this.rig = rig;
    this.membrane = null;
    this._membraneRider = null;
    this.wing = { pitch: 0, bank: 0, open: 0, flare: 0 };
    this.events = [];
  }

  /** Sim events for this rider (main.js handleEvents), consumed on the next update. */
  pushEvents(events) {
    for (const e of events) this.events.push(e);
  }

  _ensureMembrane() {
    const rider = this.rig.toy?.ready ? this.rig.toy.rider : null;
    if (rider === this._membraneRider) return;
    this.membrane?.dispose();
    this.membrane = rider ? attachWingMembrane(rider) : null;
    this._membraneRider = rider;
  }

  update(game, dt) {
    const rig = this.rig;
    if (!rig.toy?.ready) return;
    this._ensureMembrane();
    const flying = game.vehicle === 'wing' && game.mode === 'air' && !rig.lobbyMode;
    if (game.vehicle === 'wing') this._wing(game, dt, flying);
    else this._relaxV2(dt);
    this.membrane?.update({
      visible: flying && this.wing.open > 0.15,
      time: game.time || 0,
      speed: game.speed || 50,
      flare: this.wing.flare,
    });
    this.events.length = 0;
  }

  /** Wingsuit flight pose on the toy rig (plan section 6.4) + the jet pack on the chest. */
  _wing(game, dt, flying) {
    const rig = this.rig;
    const w = this.wing;
    const steer = game.steerSmooth || 0;
    w.pitch = damp(w.pitch, clamp(game.wingPitch || 0, -1, 1), 9, dt);
    w.bank = damp(w.bank, steer, 10, dt);
    // the suit opens over ~0.4 s after launch and folds on landing
    w.open = damp(w.open, flying ? 1 : 0, flying ? 6 : 12, dt);
    w.flare = damp(w.flare, Math.min(1, (game.wingFlareBurstT || 0) / 0.7), 14, dt);
    const dive = Math.max(0, -w.pitch);
    const flare = Math.max(0, w.pitch) * 0.8 + w.flare * 0.6;
    const o = w.open;
    const t = game.time || 0;

    if (flying || o > 0.02) {
      // Glide: arms ~83 degrees out and a touch back, elbows straight; legs spread ~17 degrees each.
      // Dive: arms swept back toward the hips, legs together. Flare: arms forward and wide, knees bent.
      const bank = w.bank;
      const armOut = 1.45 - dive * 0.62 + flare * 0.16;
      const armFwd = -0.05 - dive * 0.08 + flare * 0.22;
      const legOut = 0.3 - dive * 0.22 + flare * 0.08;
      const knee = -0.04 - flare * 0.55 - dive * 0.02;
      const flutter = Math.sin(t * 17) * 0.015;
      const mix = (j, x, y, z) => {
        j.rotation.x += (x - j.rotation.x) * o;
        j.rotation.y += (y - j.rotation.y) * o;
        j.rotation.z += (z - j.rotation.z) * o;
      };
      // bank: inside shoulder dips (handled by the body roll) + outside arm lifts, inside arm sweeps back
      mix(rig.leftArm, armFwd + bank * 0.12, 0.1, -(armOut + Math.max(0, -bank) * 0.18 - Math.max(0, bank) * 0.22) + flutter);
      mix(rig.rightArm, armFwd - bank * 0.12, -0.1, armOut + Math.max(0, bank) * 0.18 - Math.max(0, -bank) * 0.22 - flutter);
      mix(rig.leftElbow, 0.05 + flare * 0.2, 0, -0.02);
      mix(rig.rightElbow, 0.05 + flare * 0.2, 0, 0.02);
      mix(rig.leftHand, 0, 0, -0.1 - flare * 0.15);
      mix(rig.rightHand, 0, 0, 0.1 + flare * 0.15);
      mix(rig.leftHip, 0.02 - flare * 0.15 + Math.max(0, bank) * 0.1, 0, -legOut);
      mix(rig.rightHip, 0.02 - flare * 0.15 + Math.max(0, -bank) * 0.1, 0, legOut);
      mix(rig.leftKnee, knee - Math.max(0, bank) * 0.12, 0, 0);
      mix(rig.rightKnee, knee - Math.max(0, -bank) * 0.12, 0, 0);
      // toes pointed (feet in line with the shins) so the tail wing stays flat
      mix(rig.leftFoot, 0.5, 0, 0);
      mix(rig.rightFoot, 0.5, 0, 0);
      // chest arch in a flare, head up looking ahead; head drops in line with the spine in a dive
      mix(rig.torso, 0.02 + flare * 0.1 - dive * 0.08, -bank * 0.12, -bank * 0.16);
      mix(rig.chest, 0.04 + flare * 0.12 - dive * 0.06, -bank * 0.1, -bank * 0.08);
      mix(rig.head, 0.58 + flare * 0.2 - dive * 0.3, -bank * 0.3, 0);
    }

    // Jet pack: rides the chest bone (rigid), flames at its nozzles
    const slot = rig.modular.vehicleSlot;
    if (slot.parent) {
      rig.chest.updateWorldMatrix(true, false);
      slot.parent.updateWorldMatrix(true, false);
      _m.multiplyMatrices(_inv.copy(slot.parent.matrixWorld).invert(), rig.chest.matrixWorld);
      _m.decompose(slot.position, slot.quaternion, slot.scale);
    }
    const plumes = rig.jetFlames.children;
    for (let i = 0; i < plumes.length && i < PACK_NOZZLES.length; i++) plumes[i].position.fromArray(PACK_NOZZLES[i]);
  }

  /** Joints today's poses don't drive (chest, wrists, ankles, accessories) ease back to rest. */
  _relaxV2(dt) {
    const r = this.rig;
    const k = 1 - Math.exp(-12 * dt);
    for (const j of [r.chest, r.leftHand, r.rightHand, r.leftFoot, r.rightFoot, r.acc0, r.acc1]) {
      j.rotation.x -= j.rotation.x * k; j.rotation.y -= j.rotation.y * k; j.rotation.z -= j.rotation.z * k;
    }
    this.wing.open = 0;
  }

  dispose() {
    this.membrane?.dispose();
    this.membrane = null;
    this._membraneRider = null;
  }
}
