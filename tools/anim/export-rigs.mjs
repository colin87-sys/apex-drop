// Write the rider rig (skeleton v2) and the vehicle rigs as JSON for the Blender clip authoring scripts.
//   node tools/anim/export-rigs.mjs   ->  tools/models/blender/anim/rigs.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOY_BONES, TOY_BONES_FK, TOY_PARENT, TOY_REST, TOY_BIND_ROT } from '../../src/render/toy/rig.js';
import { VEHICLE_RIGS, ANKLE_HEIGHT } from '../../src/render/anim/vehicleRigs.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = {
  rider: { bones: TOY_BONES, fk: TOY_BONES_FK, parent: TOY_PARENT, rest: TOY_REST, bind: TOY_BIND_ROT },
  vehicles: VEHICLE_RIGS,
  ankleHeight: ANKLE_HEIGHT,
};
const file = path.join(here, '../models/blender/anim/rigs.json');
fs.writeFileSync(file, JSON.stringify(out, null, 1));
console.log('wrote', path.relative(process.cwd(), file));
