// The rigged riders (project-files characters/3d/rigged_game, the texture cut to 1024 here): a Tripo mesh on a 65-bone
// Mixamo skeleton, driven every frame by the game's own toy skeleton (riderView.js), so every procedural pose, carve,
// trick, grab, rail stance and landing keeps working with no clips.
//
// Retargeting, all in the rider's body frame: for each mapped joint the toy bone's rotation away from its bind pose
// (D = Rt * Rt0^-1) is applied to the Mixamo bone's matched rest (Rm = D * C * Rm0). C turns the Mixamo bone's rest
// direction (its line to its child joint) onto the toy bind's direction, which absorbs the T-pose against the toy's
// A-pose (arms 0.62 rad down) and any small leg splay; bones without a child line take their parent's C. Unmapped bones
// (Spine1, shoulders, fingers, toes) keep their rest rotation and follow. The hips follow the toy hips' position.
// The Neck (the toy has none) takes RIGGED.NECK of the toy head's turn on the chest, so the turn is shared between
// the Neck and the Head instead of creasing at the Head alone; the Head's own rotation in the body frame is unchanged.
//
// Draw: the model's texture unlit (its paint is cel shaded already) with fog, and an ink hull (the same skinned mesh,
// back faces pushed out along the normal). The board stays the game's own (a board-only geometry on the toy skeleton).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { BIND } from './riderModel.js';
import { INK } from './skins.js';
import { glbLoad } from './glbFetch.js';

export const RIGGED = { OUTLINE: 0.007 /* m */, NECK: 0.65 /* the Neck's share of the head's turn on the chest (the Head ends at the toy head's rotation) */ };

/** toy bone -> Mixamo bone (without the mixamorig: prefix), and the child joints that give each its direction */
export const JOINT_MAP = [
  ['hips', 'Hips'], ['torso', 'Spine'], ['chest', 'Spine2'], ['head', 'Head'],
  ['armL', 'LeftArm', 'elbowL', 'LeftForeArm'], ['elbowL', 'LeftForeArm', 'handL', 'LeftHand'], ['handL', 'LeftHand'],
  ['armR', 'RightArm', 'elbowR', 'RightForeArm'], ['elbowR', 'RightForeArm', 'handR', 'RightHand'], ['handR', 'RightHand'],
  ['hipL', 'LeftUpLeg', 'kneeL', 'LeftLeg'], ['kneeL', 'LeftLeg', 'footL', 'LeftFoot'], ['footL', 'LeftFoot'],
  ['hipR', 'RightUpLeg', 'kneeR', 'RightLeg'], ['kneeR', 'RightLeg', 'footR', 'RightFoot'], ['footR', 'RightFoot'],
];

const loader = new GLTFLoader();
/** Load a rigged rider GLB (not kept here: a switch disposes the old one; the browser's cache serves a reload). */
export const loadRigged = (url) => glbLoad(loader, url);

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
const rotOf = (m, q) => { m.decompose(_v, q, _s); return q; };
const bindRot = (name) => rotOf(new THREE.Matrix4().fromArray(Array.from(BIND[name].m)), new THREE.Quaternion());
const bindPos = (name) => new THREE.Vector3(...BIND[name].p);

function inkMaterial() {
  const m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide, fog: true });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <skinning_vertex>', `#include <skinning_vertex>\n  transformed += normalize(objectNormal) * ${RIGGED.OUTLINE.toFixed(4)};`);
  };
  return m;
}

/**
 * Put a loaded rigged rider under `body` (riderView's body group, the toy skeleton's frame) and return
 * { root, mesh, ink, tris, retarget(toyBones by name), dispose() }.
 */
export function attachRigged(gltf, body) {
  const root = gltf.scene; // (one copy per page: the run has one local rider)
  root.name = 'rider:rigged';
  body.add(root);
  let skinned = null;
  root.traverse((o) => { if (o.isSkinnedMesh && !skinned) skinned = o; });
  if (!skinned) throw new Error('rigged rider: no skinned mesh');
  const map = skinned.material.map;
  if (map) { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; }
  skinned.material.dispose();
  skinned.material = new THREE.MeshBasicMaterial({ map: map || null, fog: true });
  skinned.frustumCulled = false;
  if (!skinned.geometry.attributes.normal) skinned.geometry.computeVertexNormals();
  const ink = new THREE.SkinnedMesh(skinned.geometry, inkMaterial());
  ink.name = 'rider:rigged-ink';
  ink.frustumCulled = false;
  skinned.parent.add(ink);
  ink.bind(skinned.skeleton, skinned.bindMatrix);

  const bone = {};
  for (const b of skinned.skeleton.bones) bone[b.name.replace(/^mixamorig:?/, '')] = b;
  body.updateMatrixWorld(true);
  const invBody = new THREE.Matrix4().copy(body.matrixWorld).invert();
  const inBody = (o, out = new THREE.Matrix4()) => out.multiplyMatrices(invBody, o.matrixWorld);
  const joints = [];
  const cOf = {};
  for (const [toy, mx, toyChild, mxChild] of JOINT_MAP) {
    const b = bone[mx];
    if (!b) continue;
    const qm0 = rotOf(inBody(b), new THREE.Quaternion());
    let c = null;
    if (toyChild && mxChild && bone[mxChild]) {
      const dm = _v.setFromMatrixPosition(inBody(bone[mxChild])).sub(new THREE.Vector3().setFromMatrixPosition(inBody(b))).normalize().clone();
      const dt = bindPos(toyChild).sub(bindPos(toy)).normalize();
      c = new THREE.Quaternion().setFromUnitVectors(dm, dt);
    } else {
      // no child line: the parent's correction (hands, feet), or none (hips, spine, head)
      const parentToy = { handL: 'elbowL', handR: 'elbowR', footL: 'kneeL', footR: 'kneeR' }[toy];
      c = parentToy && cOf[parentToy] ? cOf[parentToy].clone() : new THREE.Quaternion();
    }
    cOf[toy] = c;
    joints.push({ toy, b, target0: c.clone().multiply(qm0), qt0inv: bindRot(toy).invert() });
  }
  // the Neck: between the chest's and the head's turn (before the Head in the list: the Head is its child)
  if (bone.Neck && bone.Head && bone.Spine2) {
    const at = joints.findIndex((j) => j.toy === 'head');
    joints.splice(at, 0, { toy: 'chest', to: 'head', b: bone.Neck, target0: rotOf(inBody(bone.Neck), new THREE.Quaternion()), qt0inv: bindRot('chest').invert(), qt1inv: bindRot('head').invert() });
  }
  const hipsBone = bone.Hips, hipsY0 = new THREE.Vector3().setFromMatrixPosition(inBody(hipsBone)).y, toyHipsY0 = BIND.hips.p[1];
  const D = new THREE.Quaternion(), D2 = new THREE.Quaternion(), T = new THREE.Quaternion(), P = new THREE.Quaternion(), pm = new THREE.Matrix4(), hp = new THREE.Vector3();
  let tris = 0;
  { const g = skinned.geometry; tris = (g.index ? g.index.count : g.attributes.position.count) / 3; }

  return {
    root, mesh: skinned, ink, tris,
    /** Copy the toy skeleton's current pose onto the Mixamo bones (toy bones by name; call after the toy pose is set). */
    retarget(toy) {
      body.updateMatrixWorld(true);
      invBody.copy(body.matrixWorld).invert();
      // the hips: the toy hips' position in the body frame (the model's own hips height kept)
      const th = toy.hips;
      hp.setFromMatrixPosition(inBody(th, pm));
      hp.y += hipsY0 - toyHipsY0;
      pm.multiplyMatrices(invBody, hipsBone.parent.matrixWorld).invert();
      hipsBone.position.copy(hp.applyMatrix4(pm));
      for (const j of joints) {
        rotOf(inBody(toy[j.toy], pm), D).multiply(j.qt0inv); // D = Rt * Rt0^-1 (body frame)
        if (j.to) D.slerp(rotOf(inBody(toy[j.to], pm), D2).multiply(j.qt1inv), RIGGED.NECK); // (the Neck: part of the way from the chest's turn to the head's)
        T.copy(D).multiply(j.target0); // the Mixamo bone's wanted rotation in the body frame
        j.b.parent.updateWorldMatrix(true, false);
        rotOf(_m.multiplyMatrices(invBody, j.b.parent.matrixWorld), P);
        j.b.quaternion.copy(P.invert().multiply(T));
      }
    },
    dispose() {
      body.remove(root);
      skinned.geometry.dispose(); skinned.material.dispose(); ink.material.dispose();
      if (map) map.dispose();
    },
  };
}
