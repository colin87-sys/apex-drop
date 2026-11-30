// APEX DROP — skinned vehicle rigs for ?anim=2 (rider animation plan, section 5.3).
//
// Loads public/assets/vehicles/<vehicle>_rig.glb (the same models as the rigid ones, each vertex carrying a
// _SKIN attribute: two bone indices + weights, written by tools/models/lib/glb.mjs), builds one SkinnedMesh per
// material slot (same draw calls as today) sharing one skeleton per vehicle, and poses the bones from the
// animator's Pose: board nose/tail flex, two separate skis, ski poles in the gloves, bike frame, steering fork,
// spinning wheels, cranks with level pedals.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VEHICLE_RIGS, vehicleRestWorld } from './vehicleRigs.js';
import { getColourwayMaterials, resolveMaterialSlot, VEHICLE_COLOURWAY } from '../wearables.js';

export const VEHICLE_RIG_FILES = { board: 'board_rig.glb', ski: 'ski_rig.glb', bike: 'bike_rig.glb' };
const _cache = new Map();
let _loader = null;

/** Load + convert a vehicle rig glb into [{ slot, geometry (with skinIndex/skinWeight) }]. Cached. */
export function loadVehicleRigGeometry(vehicle, base = './assets/vehicles/') {
  if (_cache.has(vehicle)) return _cache.get(vehicle);
  const file = VEHICLE_RIG_FILES[vehicle];
  if (!file) return Promise.resolve(null);
  _loader = _loader || new GLTFLoader();
  const p = _loader.loadAsync(base + file).then((gltf) => {
    const parts = [];
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const src = o.geometry;
      const skin = src.getAttribute('_skin');
      const names = o.userData?.vehicleBones || VEHICLE_RIGS[vehicle].bones.map((b) => b.name);
      const order = VEHICLE_RIGS[vehicle].bones.map((b) => b.name);
      const g = new THREE.BufferGeometry();
      const pos = src.getAttribute('position').clone();
      pos.applyMatrix4(o.matrixWorld);
      g.setAttribute('position', pos);
      const nrm = src.getAttribute('normal');
      if (nrm) {
        const n = new THREE.Float32BufferAttribute(new Float32Array(nrm.count * 3), 3);
        for (let i = 0; i < nrm.count; i++) n.setXYZ(i, nrm.getX(i), nrm.getY(i), nrm.getZ(i));
        g.setAttribute('normal', n);
      } else g.computeVertexNormals();
      const col = src.getAttribute('color');
      if (col) {
        const c = new THREE.Float32BufferAttribute(new Float32Array(col.count * 3), 3);
        for (let i = 0; i < col.count; i++) c.setXYZ(i, col.getX(i), col.getY(i), col.getZ(i));
        g.setAttribute('color', c);
      }
      const n = pos.count;
      const J = new Uint16Array(n * 4), W = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        const j0 = skin ? skin.getX(i) : 0, j1 = skin ? skin.getY(i) : 0;
        const w0 = skin ? skin.getZ(i) / 255 : 1;
        J[i * 4] = Math.max(0, order.indexOf(names[j0]));
        J[i * 4 + 1] = Math.max(0, order.indexOf(names[j1]));
        W[i * 4] = w0;
        W[i * 4 + 1] = 1 - w0;
      }
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(J, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4));
      if (src.index) g.setIndex(src.index.clone());
      g.computeBoundingSphere();
      parts.push({ slot: resolveMaterialSlot(o.material?.name), geometry: g });
    });
    return parts;
  }).catch((e) => { _cache.delete(vehicle); throw e; });
  _cache.set(vehicle, p);
  return p;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);

export class VehicleRig {
  /**
   * container: Object3D in body space (the rider's bodyGroup); joints: { handL, handR } for attached bones.
   */
  constructor(vehicle, parts, container, joints) {
    this.vehicle = vehicle;
    this.def = VEHICLE_RIGS[vehicle];
    this.container = container;
    this.joints = joints;
    this.group = new THREE.Group();
    this.group.name = `VehicleRig_${vehicle}`;
    container.add(this.group);
    this.bones = {};
    for (const b of this.def.bones) {
      const bone = new THREE.Bone();
      bone.name = `veh_${b.name}`;
      this.bones[b.name] = bone;
    }
    for (const b of this.def.bones) {
      const bone = this.bones[b.name];
      (b.parent ? this.bones[b.parent] : this.group).add(bone);
      bone.position.fromArray(b.parent ? b.rest : vehicleRestWorld(vehicle, b.name));
    }
    this.group.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(this.def.bones.map((b) => this.bones[b.name]));
    const mats = getColourwayMaterials(VEHICLE_COLOURWAY);
    this.meshes = parts.map(({ slot, geometry }) => {
      const mesh = new THREE.SkinnedMesh(geometry, mats[slot] || mats.mat_primary);
      mesh.name = `${this.group.name}_${slot}`;
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return mesh;
    });
    this.group.updateMatrixWorld(true);
    for (const mesh of this.meshes) mesh.bind(this.skeleton, mesh.matrixWorld);
    this.attached = this.def.bones.filter((b) => b.attach);
    this.wheelSpin = 0;
    this.crank = 0;
  }

  set visible(v) { this.group.visible = v; }
  get visible() { return this.group.visible; }

  /**
   * Pose the vehicle from an animator Pose (its layout carries this vehicle's bones and roots).
   * extra: { wheelSpin, crank, steer } procedural channels added on top (bike).
   */
  apply(pose, extra = null) {
    const L = pose.L;
    for (const b of this.def.bones) {
      const bone = this.bones[b.name];
      const i = L.index[b.name];
      if (i === undefined) continue;
      bone.quaternion.fromArray(pose.q, i * 4);
      const ti = L.tindex[b.name];
      if (ti !== undefined) bone.position.fromArray(pose.t, ti * 3);
    }
    if (extra && this.vehicle === 'bike') {
      const ax = this.def.steerAxis;
      if (extra.steer) bone_mulAxis(this.bones.fork, ax, extra.steer);
      this.bones.wheelF.quaternion.setFromAxisAngle(_v.set(1, 0, 0), extra.wheelSpin || 0);
      this.bones.wheelR.quaternion.setFromAxisAngle(_v.set(1, 0, 0), extra.wheelSpin || 0);
      if (extra.crank !== undefined) {
        this.bones.crank.quaternion.setFromAxisAngle(_v.set(1, 0, 0), extra.crank);
        this.bones.pedalL.quaternion.setFromAxisAngle(_v.set(1, 0, 0), -extra.crank);
        this.bones.pedalR.quaternion.setFromAxisAngle(_v.set(1, 0, 0), -extra.crank);
      }
    }
  }

  /** Attached bones (ski poles) ride their rider joint: call after the rider's joints are posed. */
  updateAttached(pose) {
    if (!this.attached.length) return;
    this.group.updateWorldMatrix(true, false);
    const inv = _m.copy(this.group.matrixWorld).invert();
    for (const b of this.attached) {
      const bone = this.bones[b.name];
      const j = this.joints[b.attach.bone];
      if (!j) continue;
      j.updateWorldMatrix(true, false);
      const w = new THREE.Matrix4().copy(j.matrixWorld)
        .multiply(new THREE.Matrix4().makeTranslation(b.attach.offset[0], b.attach.offset[1], b.attach.offset[2]));
      const i = pose.L.index[b.name];
      _q.fromArray(pose.q, i * 4);
      w.multiply(new THREE.Matrix4().compose(_v.set(0, 0, 0), _q, _s));
      w.premultiply(inv);
      w.decompose(bone.position, bone.quaternion, _v);
    }
  }

  dispose() {
    this.container.remove(this.group);
    this.skeleton.dispose();
  }
}

const _qa = new THREE.Quaternion();
function bone_mulAxis(bone, axis, angle) {
  _qa.setFromAxisAngle(_v.set(axis[0], axis[1], axis[2]), angle);
  bone.quaternion.premultiply(_qa);
}
