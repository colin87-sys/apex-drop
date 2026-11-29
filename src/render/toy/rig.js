// APEX DROP — shared toy-rider rig.
//
// The game already animates a procedural joint hierarchy in src/render/rider.js
// (bodyGroup > hipsGroup > {leftHip > leftKnee, rightHip > rightKnee, torso > {head, leftArm > leftElbow,
// rightArm > rightElbow}}). Toy rider parts are skinned to bones that ride on those joints, so every
// outfit reuses the existing poses for board, skis, bike and wingsuit with no extra animation work.
//
// Conventions: rider faces -Z, +X is the rider's RIGHT (so "L" joints sit at -X), ground at y = 0.
// Parts are authored in the BIND pose below: an A-pose (arms ~35 degrees out, legs slightly apart).

/** Bone order = skin joint index used in JOINTS_0. Never reorder (GLBs store these indices). */
export const TOY_BONES = ['hips', 'torso', 'head', 'hipL', 'kneeL', 'hipR', 'kneeR', 'armL', 'elbowL', 'armR', 'elbowR'];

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
};

/** Parent of each joint (null = the body root). */
export const TOY_PARENT = {
  hips: null,
  torso: 'hips',
  head: 'torso',
  hipL: 'hips',
  kneeL: 'hipL',
  hipR: 'hips',
  kneeR: 'hipR',
  armL: 'torso',
  elbowL: 'armL',
  armR: 'torso',
  elbowR: 'armR',
};

/**
 * Toy proportions: joint positions relative to the parent at rest (rotation 0 = limbs hang straight down).
 * Hips height and leg lengths match the procedural rig so the existing poses keep feet on the vehicles.
 */
export const TOY_REST = {
  hips: [0, 0.84, 0],
  torso: [0, 0.08, 0],
  head: [0, 0.45, 0],
  hipL: [-0.105, -0.03, 0],
  kneeL: [0, -0.35, 0],
  hipR: [0.105, -0.03, 0],
  kneeR: [0, -0.35, 0],
  armL: [-0.19, 0.37, 0],
  elbowL: [0, -0.235, 0],
  armR: [0.19, 0.37, 0],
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
  helmetCentreUp: 0.24, // head joint (neck pivot) -> helmet centre
  helmetR: 0.25,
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
