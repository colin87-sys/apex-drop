// Vendored copy for the Junkyard Jam prototype.
// Source: src/render/toy/rig.js at commit 17a7216 (apex-drop). Copied, not imported; edits here never flow back.
// APEX DROP — shared toy-rider rig.
//
// The game already animates a procedural joint hierarchy in src/render/rider.js
// (bodyGroup > hipsGroup > {leftHip > leftKnee, rightHip > rightKnee, torso > {head, leftArm > leftElbow,
// rightArm > rightElbow}}). Toy rider parts are skinned to bones that ride on those joints, so every
// outfit reuses the existing poses for board, skis, bike and wingsuit with no extra animation work.
//
// Conventions: rider faces -Z, +X is the rider's RIGHT (so "L" joints sit at -X), ground at y = 0.
// Parts are authored in the BIND pose below: an A-pose (arms ~35 degrees out, legs slightly apart).
//
// Skeleton v2 (rider animation plan, section 5.3) appends 8 bones: chest (shoulders turn apart from the
// waist), wrists, ankles, two accessory bones (acc0 on the chest: capes, coat tails; acc1 on the hips:
// tails) and a root above the hips for whole-body clip motion. Head and arms now hang off the chest;
// their bind world positions are unchanged, so v1 parts still skin correctly.

/** Bone order = skin joint index used in JOINTS_0. Never reorder (GLBs store these indices); only append. */
export const TOY_BONES = [
  'hips', 'torso', 'head', 'hipL', 'kneeL', 'hipR', 'kneeR', 'armL', 'elbowL', 'armR', 'elbowR',
  'chest', 'handL', 'handR', 'footL', 'footR', 'acc0', 'acc1', 'root',
];

/** The v1 skeleton size (parts exported before skeleton v2 only reference these). */
export const TOY_BONES_V1 = 11;

/** Bones in parent-first order (for forward kinematics). */
export const TOY_BONES_FK = ['root', 'hips', 'torso', 'chest', 'head', 'hipL', 'kneeL', 'footL', 'hipR', 'kneeR', 'footR',
  'armL', 'elbowL', 'handL', 'armR', 'elbowR', 'handR', 'acc0', 'acc1'];

/** rider.js joint property names for each bone. */
export const TOY_JOINT_PROPS = {
  hips: 'hipsGroup',
  torso: 'torso',
  head: 'head',
  hipL: 'leftHip',
  kneeL: 'leftKnee',
  hipR: 'rightHip',
  kneeR: 'rightKnee',
  armL: 'leftArm',
  elbowL: 'leftElbow',
  armR: 'rightArm',
  elbowR: 'rightElbow',
  chest: 'chest',
  handL: 'leftHand',
  handR: 'rightHand',
  footL: 'leftFoot',
  footR: 'rightFoot',
  acc0: 'acc0',
  acc1: 'acc1',
  root: 'animRoot',
};

/** Parent of each joint (null = the body root). */
export const TOY_PARENT = {
  root: null,
  hips: 'root',
  torso: 'hips',
  chest: 'torso',
  head: 'chest',
  hipL: 'hips',
  kneeL: 'hipL',
  hipR: 'hips',
  kneeR: 'hipR',
  armL: 'chest',
  elbowL: 'armL',
  armR: 'chest',
  elbowR: 'armR',
  handL: 'elbowL',
  handR: 'elbowR',
  footL: 'kneeL',
  footR: 'kneeR',
  acc0: 'chest',
  acc1: 'hips',
};

/**
 * Toy proportions: joint positions relative to the parent at rest (rotation 0 = limbs hang straight down).
 * Hips height and leg lengths match the procedural rig so the existing poses keep feet on the vehicles.
 */
export const TOY_REST = {
  root: [0, 0, 0],
  hips: [0, 0.84, 0],
  torso: [0, 0.08, 0],
  chest: [0, 0.2, 0], // ~60% up the torso block
  head: [0, 0.25, 0], // chest + head = 0.45 above the torso joint, as in v1
  handL: [0, -0.2, 0], // wrist (TOY_DIMS.forearm)
  handR: [0, -0.2, 0],
  footL: [0, -0.3, 0], // ankle
  footR: [0, -0.3, 0],
  acc0: [0, 0.07, 0.13], // back of the collar (capes and coat tails hang from here)
  acc1: [0, -0.04, 0.15], // the seat (tails)
  hipL: [-0.13, -0.03, 0],
  kneeL: [0, -0.35, 0],
  hipR: [0.13, -0.03, 0],
  kneeR: [0, -0.35, 0],
  armL: [-0.24, 0.08, 0], // chest + arm = 0.28 above the torso joint, as in v1
  elbowL: [0, -0.235, 0],
  armR: [0.24, 0.08, 0],
  elbowR: [0, -0.235, 0],
};

/** Extra Euler rotation (x, y, z) applied to the rest pose to get the authored bind pose. */
export const TOY_BIND_ROT = {
  armL: [0, 0, -0.62],
  armR: [0, 0, 0.62],
  elbowL: [0, 0, -0.08],
  elbowR: [0, 0, 0.08],
  hipL: [0, 0, -0.045],
  hipR: [0, 0, 0.045],
};

/** Useful lengths for authoring parts. */
export const TOY_DIMS = {
  forearm: 0.2, // elbow -> wrist
  hand: 0.1, // wrist -> fingertips
  shin: 0.36, // knee -> sole (approx.)
  helmetCentreUp: 0.27, // head joint (neck pivot) -> helmet centre
  helmetR: 0.31,
};

/**
 * World-space bind matrices for each bone, computed with plain 4x4 maths so the Node model tools and
 * the browser agree exactly. Returns { name: { m: Float64Array(16) column-major, p: [x,y,z] } }.
 */
export function toyBindWorld() {
  const out = {};
  const mul = (a, b) => {
    const r = new Float64Array(16);
    for (let c = 0; c < 4; c++) for (let rr = 0; rr < 4; rr++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + rr] * b[c * 4 + k];
      r[c * 4 + rr] = s;
    }
    return r;
  };
  const local = (name) => {
    const [x, y, z] = TOY_REST[name];
    const [ax, ay, az] = TOY_BIND_ROT[name] || [0, 0, 0];
    // Euler XYZ (three.js default order): R = Rx * Ry * Rz
    const cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay), cz = Math.cos(az), sz = Math.sin(az);
    const m = new Float64Array(16);
    m[0] = cy * cz; m[4] = -cy * sz; m[8] = sy;
    m[1] = cx * sz + sx * sy * cz; m[5] = cx * cz - sx * sy * sz; m[9] = -sx * cy;
    m[2] = sx * sz - cx * sy * cz; m[6] = sx * cz + cx * sy * sz; m[10] = cx * cy;
    m[12] = x; m[13] = y; m[14] = z; m[15] = 1;
    return m;
  };
  const world = (name) => {
    if (out[name]) return out[name].m;
    const parent = TOY_PARENT[name];
    const m = parent ? mul(world(parent), local(name)) : local(name);
    out[name] = { m, p: [m[12], m[13], m[14]] };
    return m;
  };
  for (const b of TOY_BONES) world(b);
  return out;
}

/** Transform a local point by a bone's world bind matrix. */
export function toyBonePoint(bind, bone, x, y, z) {
  const m = bind[bone].m;
  return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
}
