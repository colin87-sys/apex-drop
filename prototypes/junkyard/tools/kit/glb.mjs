// Vendored copy for the Junkyard Jam prototype.
// Source: tools/models/lib/glb.mjs at commit 17a7216 (apex-drop). Copied, not imported; edits here never flow back.
// Minimal binary glTF 2.0 writer for Model.compile() output.
// One node + mesh per material slot. POSITION float32, NORMAL int8 (KHR_mesh_quantization),
// COLOR_0 uint16 normalized (linear), indices uint16/uint32.

import fs from 'node:fs';
import path from 'node:path';

const MATERIAL_PARAMS = {
  mat_primary: { rough: 0.62, metal: 0.04 },
  mat_secondary: { rough: 0.7, metal: 0.04 },
  mat_accent: { rough: 0.5, metal: 0.08 },
  mat_dark: { rough: 0.72, metal: 0.06 },
  mat_emissive: { rough: 0.3, metal: 0.0, emissive: true },
  mat_metal: { rough: 0.3, metal: 0.85 },
  mat_white: { rough: 0.6, metal: 0.02 },
  mat_detail: { rough: 0.66, metal: 0.04 },
};

function align4(n) {
  return (n + 3) & ~3;
}

export function writeGLB(file, prims, { name = 'model' } = {}) {
  const chunks = [];
  let offset = 0;
  const bufferViews = [];
  const accessors = [];
  const push = (typed, target, byteStride) => {
    const bytes = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
    const pad = align4(bytes.length) - bytes.length;
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, ...(target ? { target } : {}), ...(byteStride ? { byteStride } : {}) });
    chunks.push(bytes);
    if (pad) chunks.push(Buffer.alloc(pad));
    offset += bytes.length + pad;
    return bufferViews.length - 1;
  };

  const nodes = [];
  const meshes = [];
  const materials = [];
  for (const p of prims) {
    const vcount = p.positions.length / 3;
    const pos = new Float32Array(p.positions);
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < vcount; i++) {
      for (let k = 0; k < 3; k++) {
        const v = pos[i * 3 + k];
        if (v < min[k]) min[k] = v;
        if (v > max[k]) max[k] = v;
      }
    }
    const nrm = new Int8Array(vcount * 4);
    for (let i = 0; i < vcount; i++) {
      for (let k = 0; k < 3; k++) nrm[i * 4 + k] = Math.max(-127, Math.min(127, Math.round(p.normals[i * 3 + k] * 127)));
    }
    const colr = new Uint16Array(vcount * 4);
    for (let i = 0; i < vcount; i++) {
      for (let k = 0; k < 3; k++) colr[i * 4 + k] = Math.max(0, Math.min(65535, Math.round(p.colors[i * 3 + k] * 65535)));
      colr[i * 4 + 3] = 65535;
    }
    const big = vcount > 65535;
    const idx = big ? new Uint32Array(p.indices) : new Uint16Array(p.indices);

    const posView = push(pos, 34962, 12);
    accessors.push({ bufferView: posView, componentType: 5126, count: vcount, type: 'VEC3', min, max });
    const posAcc = accessors.length - 1;
    const nView = push(nrm, 34962, 4);
    accessors.push({ bufferView: nView, componentType: 5120, normalized: true, count: vcount, type: 'VEC3' });
    const nAcc = accessors.length - 1;
    const cView = push(colr, 34962, 8);
    accessors.push({ bufferView: cView, componentType: 5123, normalized: true, count: vcount, type: 'VEC3' });
    const cAcc = accessors.length - 1;
    const iView = push(idx, 34963);
    accessors.push({ bufferView: iView, componentType: big ? 5125 : 5123, count: idx.length, type: 'SCALAR' });
    const iAcc = accessors.length - 1;

    // vehicle rigs: per-vertex rigid/two-bone skin (bone index pair + weights), read by src/render/anim/vehicleRig.js
    let skinAcc = -1;
    if (p.skin) {
      const sv = push(new Uint8Array(p.skin), 34962, 4);
      accessors.push({ bufferView: sv, componentType: 5121, count: vcount, type: 'VEC4' });
      skinAcc = accessors.length - 1;
    }

    const mp = MATERIAL_PARAMS[p.slot] || MATERIAL_PARAMS.mat_primary;
    materials.push({
      name: p.slot,
      pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: mp.metal, roughnessFactor: mp.rough },
      ...(mp.emissive ? { emissiveFactor: [1, 1, 1] } : {}),
    });
    meshes.push({
      name: `${name}_${p.slot}`,
      primitives: [{ attributes: { POSITION: posAcc, NORMAL: nAcc, COLOR_0: cAcc, ...(skinAcc >= 0 ? { _SKIN: skinAcc } : {}) }, indices: iAcc, material: materials.length - 1 }],
    });
    nodes.push({ name: `${name}_${p.slot}`, mesh: meshes.length - 1, ...(p.bones ? { extras: { vehicleBones: p.bones } } : {}) });
  }

  const json = {
    asset: { version: '2.0', generator: 'apex-drop tools/models' },
    extensionsUsed: ['KHR_mesh_quantization'],
    extensionsRequired: ['KHR_mesh_quantization'],
    scene: 0,
    scenes: [{ name, nodes: nodes.map((_, i) => i) }],
    nodes,
    meshes,
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength: offset }],
  };
  let jsonBuf = Buffer.from(JSON.stringify(json), 'utf8');
  const jpad = align4(jsonBuf.length) - jsonBuf.length;
  if (jpad) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jpad, 0x20)]);
  const bin = Buffer.concat(chunks);
  const total = 12 + 8 + jsonBuf.length + 8 + bin.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(total, 8);
  const jh = Buffer.alloc(8);
  jh.writeUInt32LE(jsonBuf.length, 0);
  jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8);
  bh.writeUInt32LE(bin.length, 0);
  bh.writeUInt32LE(0x004e4942, 4);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.concat([header, jh, jsonBuf, bh, bin]));
  return total;
}
