#!/usr/bin/env node
// APEX DROP — build all procedural .glb models into public/assets/.
// Usage: node tools/models/build.mjs [filter ...]
//   e.g. node tools/models/build.mjs board ski   (only matching names)

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeGLB } from './lib/glb.mjs';
import { buildBoard, buildSkis, buildBike, buildWingsuit, buildWingsuitPack } from './vehicles.mjs';
import { WEARABLE_BUILDERS } from './wearables/index.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const filters = process.argv.slice(2);

const jobs = [
  ['vehicles/board.glb', buildBoard],
  ['vehicles/ski.glb', buildSkis],
  ['vehicles/bike.glb', buildBike],
  ['vehicles/wingsuit.glb', buildWingsuit],
  ['vehicles/wingsuit_pack.glb', buildWingsuitPack],
  // ?anim=2 vehicle rigs (same models, each part skinned to a bone of src/render/anim/vehicleRigs.js)
  ['vehicles/board_rig.glb', () => buildBoard({ rig: true })],
  ['vehicles/ski_rig.glb', () => buildSkis({ rig: true })],
  ['vehicles/bike_rig.glb', () => buildBike({ rig: true })],
  ...Object.entries(WEARABLE_BUILDERS).map(([id, fn]) => [`wearables/${id}.glb`, fn]),
];

let total = 0;
for (const [rel, fn] of jobs) {
  if (filters.length && !filters.some((f) => rel.includes(f))) continue;
  const t0 = Date.now();
  const model = fn();
  const prims = model.compile();
  const verts = prims.reduce((a, p) => a + p.positions.length / 3, 0);
  const bytes = writeGLB(path.join(root, 'public', 'assets', rel), prims, { name: path.basename(rel, '.glb') });
  total += bytes;
  console.log(`${rel.padEnd(36)} tris ${String(model.triCount).padStart(6)}  verts ${String(verts).padStart(6)}  ${(bytes / 1024).toFixed(0).padStart(4)} KB  ${prims.map((p) => p.slot.replace('mat_', '')).join(',')}  ${Date.now() - t0}ms`);
}
console.log(`total ${(total / 1024).toFixed(0)} KB`);
