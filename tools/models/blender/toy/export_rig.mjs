// Write the shared toy rig (src/render/toy/rig.js) + palette part list as JSON for the Blender scripts.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOY_BONES, TOY_PARENT, toyBindWorld, toyBonePoint, TOY_DIMS } from '../../../../src/render/toy/rig.js';
import { TOY_PARTS, TOY_SHADES, GRID_W, GRID_H } from '../../../../src/render/toy/palette.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const bind = toyBindWorld();
const tailOf = {
  hips: ['hips', 0, 0.08, 0], torso: ['torso', 0, 0.36, 0], head: ['head', 0, 0.3, 0],
  hipL: ['kneeL', 0, 0, 0], kneeL: ['kneeL', 0, -0.32, 0], hipR: ['kneeR', 0, 0, 0], kneeR: ['kneeR', 0, -0.32, 0],
  armL: ['elbowL', 0, 0, 0], elbowL: ['handL', 0, 0, 0], armR: ['elbowR', 0, 0, 0], elbowR: ['handR', 0, 0, 0],
  // skeleton v2
  chest: ['chest', 0, 0.16, 0], handL: ['handL', 0, -0.1, 0], handR: ['handR', 0, -0.1, 0],
  footL: ['footL', 0, -0.06, -0.12], footR: ['footR', 0, -0.06, -0.12],
  acc0: ['acc0', 0, -0.3, 0.04], acc1: ['acc1', 0, -0.2, 0.2], root: ['root', 0, 0.2, 0],
};
const bones = TOY_BONES.map((b) => ({
  name: b,
  parent: TOY_PARENT[b],
  head: bind[b].p,
  tail: toyBonePoint(bind, tailOf[b][0], ...tailOf[b].slice(1)),
  matrix: Array.from(bind[b].m),
}));
const out = { bones, dims: TOY_DIMS, parts: TOY_PARTS, shades: TOY_SHADES, grid: [GRID_W, GRID_H] };
fs.writeFileSync(path.join(here, 'rig.json'), JSON.stringify(out, null, 1));
console.log('wrote rig.json');
