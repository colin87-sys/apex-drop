// Vendored copy for the Junkyard Jam prototype.
// Source: src/render/anim/vehicleRigs.js at commit 17a7216 (apex-drop). Copied, not imported; edits here never flow back.
// APEX DROP — vehicle rigs (rider animation plan, section 5.3). Pure data: shared by the runtime
// (vehicleRig.js), the vehicle model builders (tools/models/vehicles/*.mjs skin each part to a bone) and the
// Blender authoring rig (tools/models/blender/anim, via rigs.json written by tools/anim/export-rigs.mjs).
//
// Space: the rider's body space (RiderRig.bodyGroup), y up, travel toward -Z, +X = the rider's right when
// facing forward. Rest positions are where each bone sits in that space with the vehicle at rest; a bone
// with a parent is placed relative to its parent's rest (no rest rotation: every bone is axis aligned at rest).

/** Ankle height above the boot sole (toy rig: knee y 0.46 - 0.30 = 0.16; the sole sits at y 0). */
export const ANKLE_HEIGHT = 0.161;

import { POSEANIM } from '../../config.js';

const STANCE = { front: [0.0, 0.044, -0.22], back: [0.0, 0.044, 0.22], oldFront: [0.0, 0.044, -0.15], oldBack: [0.0, 0.044, 0.15] };
const HEAD_ANGLE = (63 * Math.PI) / 180;
const fp = (t) => [0, 0.36 + Math.sin(HEAD_ANGLE) * t, -0.64 + Math.cos(HEAD_ANGLE) * t];

export const VEHICLE_RIGS = {
  board: {
    bones: [
      { name: 'board', parent: null, rest: [0, 0, 0] },
      { name: 'nose', parent: 'board', rest: [0, 0.03, -0.34] },
      { name: 'tail', parent: 'board', rest: [0, 0.03, 0.34] },
    ],
    // translation channels in clips (the board moves to the hand in grabs)
    roots: ['board'],
    mounts: {
      // bindings, toes toward +X (the toe edge). Regular stance: left foot on the front (-Z) binding.
      // (stance fix) Shredders' stance: their feet 0.56 m apart on 0.75 m legs, ours 0.44 on 0.65 (wider and the back leg locks straight at the pop); their front foot
      // turned 13 deg toward the nose and the back 2 deg (was 0.30 m apart, 8 deg duck each way)
      // (the pose animator's; the old clip animator, kept as the fallback and measured by the old gates, keeps its own)
      bindFront: { bone: 'board', get p() { return POSEANIM.ON ? STANCE.front : STANCE.oldFront; }, get yaw() { return POSEANIM.ON ? 0.22 : 0.14; } },
      bindBack: { bone: 'board', get p() { return POSEANIM.ON ? STANCE.back : STANCE.oldBack; }, get yaw() { return POSEANIM.ON ? 0.04 : -0.14; } },
      // grab points on the deck edges (board local)
      toeMid: { bone: 'board', p: [0.13, 0.03, 0.0] },
      heelMid: { bone: 'board', p: [-0.13, 0.03, 0.0] },
      toeFront: { bone: 'board', p: [0.13, 0.03, -0.12] },
      heelFront: { bone: 'board', p: [-0.13, 0.03, -0.12] },
      toeBack: { bone: 'board', p: [0.13, 0.03, 0.12] },
      heelBack: { bone: 'board', p: [-0.13, 0.03, 0.12] },
      noseTip: { bone: 'nose', p: [0, 0.0, -0.3] },
      tailTip: { bone: 'tail', p: [0, 0.0, 0.3] },
    },
  },
  ski: {
    bones: [
      { name: 'skiL', parent: null, rest: [-0.135, 0, 0] },
      { name: 'skiR', parent: null, rest: [0.135, 0, 0] },
      // poles hang straight down from the grip at rest (where the model is built); when posed they ride the
      // glove: world = hand joint x T(attach.offset) x R(clip rotation)
      { name: 'poleL', parent: null, rest: [-0.42, 0.95, -0.1], attach: { bone: 'handL', offset: [0, -0.07, 0] } },
      { name: 'poleR', parent: null, rest: [0.42, 0.95, -0.1], attach: { bone: 'handR', offset: [0, -0.07, 0] } },
    ],
    roots: ['skiL', 'skiR'],
    mounts: {
      bindL: { bone: 'skiL', p: [0, 0.036, -0.035], yaw: 0 },
      bindR: { bone: 'skiR', p: [0, 0.036, -0.035], yaw: 0 },
      skiLTip: { bone: 'skiL', p: [0, 0.03, -0.72] },
      skiLTail: { bone: 'skiL', p: [0, 0.03, 0.72] },
      skiROuter: { bone: 'skiR', p: [0.05, 0.03, -0.05] },
      skiLOuter: { bone: 'skiL', p: [-0.05, 0.03, -0.05] },
      skiRTail: { bone: 'skiR', p: [0, 0.03, 0.62] },
      skiLTailG: { bone: 'skiL', p: [0, 0.03, 0.62] },
    },
    poleLength: 1.08, // grip to tip
  },
  bike: {
    bones: [
      { name: 'bike', parent: null, rest: [0, 0, 0] },
      { name: 'fork', parent: 'bike', rest: fp(0.55) },
      { name: 'wheelF', parent: 'fork', rest: [0, 0.36 - fp(0.55)[1], -0.64 - fp(0.55)[2]] },
      { name: 'wheelR', parent: 'bike', rest: [0, 0.36, 0.6] },
      { name: 'crank', parent: 'bike', rest: [0, 0.34, 0.05] },
      { name: 'pedalL', parent: 'crank', rest: [-0.135, -0.05, -0.08] },
      { name: 'pedalR', parent: 'crank', rest: [0.135, -0.05, 0.08] },
    ],
    roots: ['bike'],
    steerAxis: [0, Math.sin(HEAD_ANGLE), Math.cos(HEAD_ANGLE)],
    wheelRadius: 0.36,
    mounts: {
      gripL: { bone: 'fork', p: [-0.38, 1.032 - fp(0.55)[1], -0.269 - fp(0.55)[2]] },
      gripR: { bone: 'fork', p: [0.38, 1.032 - fp(0.55)[1], -0.269 - fp(0.55)[2]] },
      pedalL: { bone: 'pedalL', p: [0, 0.0, 0], yaw: 0 },
      pedalR: { bone: 'pedalR', p: [0, 0.0, 0], yaw: 0 },
      saddle: { bone: 'bike', p: [0, 0.94, 0.26] },
      frontAxle: { bone: 'wheelF', p: [0, 0, 0] },
      rearAxle: { bone: 'wheelR', p: [0, 0, 0] },
    },
  },
  wing: {
    // the membrane is skinned to the rider (src/render/toy/wingMembrane.js); the pack rides the chest
    bones: [],
    roots: [],
    mounts: {},
  },
};

/** Rest world position of a vehicle bone (sum of rests up the parent chain). */
export function vehicleRestWorld(vehicle, bone) {
  const rig = VEHICLE_RIGS[vehicle];
  const by = Object.fromEntries(rig.bones.map((b) => [b.name, b]));
  const p = [0, 0, 0];
  for (let b = by[bone]; b; b = b.parent ? by[b.parent] : null) {
    p[0] += b.rest[0]; p[1] += b.rest[1]; p[2] += b.rest[2];
  }
  return p;
}

/** Mount point in vehicle rest space. */
export function mountRestWorld(vehicle, name) {
  const m = VEHICLE_RIGS[vehicle].mounts[name];
  const o = vehicleRestWorld(vehicle, m.bone);
  return [o[0] + m.p[0], o[1] + m.p[1], o[2] + m.p[2]];
}
