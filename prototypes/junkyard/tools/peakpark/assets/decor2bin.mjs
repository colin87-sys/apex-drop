// PEAK PARK decorations: our own Tripo models (project files peakpark-decor-tripo/models, 14 GLBs, 2K PBR) -> one compact binary + one shared atlas.
//
//   node tools/peakpark/assets/decor2bin.mjs [--src <models dir>] [--out public/assets/peak] [--size 1024]
//
// 1. parse each GLB by hand (POSITION, NORMAL, TEXCOORD_0, indices, the base-colour JPEG; the metal-roughness and normal maps are dropped: the
//    prop shader lights by class, and three 2K maps a model would be ~250 MB of GPU memory for the set)
// 2. LODs: LOD0 the Tripo mesh (or simplified to its LOD0 cap, the fence), LOD1 simplified with meshoptimizer (UV seams kept: they are borders)
// 3. the base colours packed into one atlas (SLOTS below: x, y, size in texels of a --size atlas), each tile shrunk with a 4-texel edge-extended
//    gutter, UVs remapped into the tile; tripo_decor.png (--size) and tripo_decor_md.png (half), then .ktx2 of both (ETC1S colour); the full-size PNG is not written (the image fallback always loads _md)
// 4. tripo_decor.bin (little endian): 'TDEC' | u32 version 1 | u32 models; per model: u8 nameLength, name (ASCII), pad to 4 | f32 min[3] | f32 max[3]
//    | u32 lods; per LOD: u32 vertexCount, u32 indexCount, then vertexCount x { u16 x, y, z (0..65535 over min..max) | i8 nx, ny, nz, pad |
//    u16 u, v (0..65535, v up: three's flipY convention) } (16 bytes), indexCount x u16, pad to 4.
// The runtime side is src/render/peak/decor.js; the placements are src/park/layout/threelines/data/peakDecor.js (tools/peakpark/decor-place.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const game = path.resolve(here, '../../..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };
const SRC = arg('src', '/mnt/project-files/peakpark-decor-tripo/models');
const OUT = path.resolve(arg('out', path.join(game, 'public/assets/peak')));
const SIZE = Number(arg('size', 1024));
const { MeshoptSimplifier } = await import(path.join(game, 'node_modules/three/examples/jsm/libs/meshopt_simplifier.module.js'));
const { decodePNG, encodePNG, encodeKTX2 } = await import(path.join(game, 'tools/peakpark/encode-ktx2.mjs'));
await MeshoptSimplifier.ready;

// the models placed in Peak Park (decor-place.mjs) and their atlas tile, in units of SIZE / 4 (x, y, side): two big tiles for the buildings and the
// eagle, quarter tiles for the rest. lod0: a cap on LOD0 triangles (the fence is drawn hundreds of times); lod1: the far LOD's share of LOD0
export const MODELS = [
  { name: 'lodge', file: '01_lodge.glb', tile: [0, 0, 2], lod1: 0.22 },
  { name: 'eagle', file: '03_eagle.glb', tile: [2, 0, 2], lod1: 0.22 },
  { name: 'car', file: '12_car.glb', tile: [0, 2, 1], lod1: 0.2 },
  { name: 'helipad', file: '10_helipad.glb', tile: [1, 2, 1], lod1: 0.25 },
  { name: 'fence', file: '13_fence.glb', tile: [0, 3, 1], lod0: 360, lod1: 0.3 },
  { name: 'flagpole', file: '05_flagpole.glb', tile: [1, 3, 1], lod1: 0.25 },
  { name: 'pillar', file: '04_pillar.glb', tile: [2, 2, 1], lod1: 0.22 },
  { name: 'gate', file: '07_gate.glb', tile: [3, 2, 1], lod1: 0.25 },
];

function readGlb(file) {
  const glb = fs.readFileSync(file);
  if (glb.readUInt32LE(0) !== 0x46546c67) throw new Error(`${file}: not a GLB`);
  const jl = glb.readUInt32LE(12), J = JSON.parse(glb.toString('utf8', 20, 20 + jl)), BIN = glb.subarray(20 + jl + 8);
  if (J.meshes.length !== 1 || J.meshes[0].primitives.length !== 1) throw new Error(`${file}: expected one mesh with one primitive`);
  const prim = J.meshes[0].primitives[0];
  const acc = (i) => {
    const a = J.accessors[i], v = J.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const C = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array }[a.componentType];
    const stride = v.byteStride || n * C.BYTES_PER_ELEMENT, base = (v.byteOffset || 0) + (a.byteOffset || 0), o = new C(a.count * n);
    const dv = new DataView(BIN.buffer, BIN.byteOffset);
    const get = { 5126: (p) => dv.getFloat32(p, true), 5123: (p) => dv.getUint16(p, true), 5125: (p) => dv.getUint32(p, true), 5121: (p) => dv.getUint8(p) }[a.componentType];
    for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) o[k * n + c] = get(base + k * stride + c * C.BYTES_PER_ELEMENT);
    return o;
  };
  const node = J.nodes.find((n) => n.mesh === 0) || {};
  if (node.rotation || node.scale || node.matrix) throw new Error(`${file}: node transform not supported`);
  const P = acc(prim.attributes.POSITION), N = acc(prim.attributes.NORMAL), UV = acc(prim.attributes.TEXCOORD_0), IDX = Uint32Array.from(acc(prim.indices));
  const tr = node.translation || [0, 0, 0];
  for (let i = 0; i < P.length; i += 3) for (let c = 0; c < 3; c++) P[i + c] += tr[c];
  const tex = J.textures[J.materials[prim.material].pbrMetallicRoughness.baseColorTexture.index];
  const view = J.bufferViews[J.images[tex.source].bufferView];
  const tmp = fs.mkdtempSync('/tmp/decor2bin-');
  fs.writeFileSync(path.join(tmp, 'base.img'), BIN.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength));
  return { P, N, UV, IDX, img: path.join(tmp, 'base.img'), tmp };
}

/** meshoptimizer simplify to at most `target` triangles (UV seams are split vertices, so they stay as borders); returns a compacted geometry. */
function simplify(g, target, sloppy = false) {
  const nt = g.IDX.length / 3;
  if (nt <= target) return g;
  let err = 0.01, ix = null;
  for (let k = 0; k < 12; k++) { // widen the allowed error until the target is met
    [ix] = MeshoptSimplifier.simplify(g.IDX, g.P, 3, target * 3, err, []);
    if (ix.length / 3 <= target * 1.05) break;
    err *= 2;
  }
  // stalled on UV seams (each seam vertex is split, so it is a border): the far LOD takes meshoptimizer's sloppy simplifier instead, which keeps the
  // original vertices (and so their UVs) but may join across a seam; a smeared texel at 100 m does not show
  if (sloppy && ix.length / 3 > target * 1.3) {
    let lo = 0, hi = target * 3, best = null;
    for (let k = 0; k < 24; k++) {
      const ask = Math.round((lo + hi) / 2) || 3;
      const [s] = MeshoptSimplifier.simplifySloppy(g.IDX, g.P, 3, null, ask * 3, 1);
      if (s.length / 3 <= target) { best = s; lo = ask; } else hi = ask;
      if (hi - lo <= 1) break;
    }
    if (best && best.length) ix = best;
  }
  // compact: only the vertices still used
  const map = new Int32Array(g.P.length / 3).fill(-1); let nv = 0;
  for (const i of ix) if (map[i] < 0) map[i] = nv++;
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), UV = new Float32Array(nv * 2);
  for (let i = 0; i < map.length; i++) if (map[i] >= 0) {
    const j = map[i];
    P.set(g.P.subarray(i * 3, i * 3 + 3), j * 3); N.set(g.N.subarray(i * 3, i * 3 + 3), j * 3); UV.set(g.UV.subarray(i * 2, i * 2 + 2), j * 2);
  }
  return { P, N, UV, IDX: Uint32Array.from(ix, (i) => map[i]) };
}

// ---------- atlas ----------
const atlas = new Uint8Array(SIZE * SIZE * 4).fill(255);
const unit = SIZE / 4, GUT = 4;
function blitTile(imgPath, tile, tmp) {
  const [tx, ty, ts] = tile, side = ts * unit, inner = side - 2 * GUT;
  // resize with Pillow (Lanczos) to the tile's inner size; no JPEG decoder in Node
  const png = path.join(tmp, 'tile.png');
  execFileSync('python3', ['-I', '-c', 'import sys; from PIL import Image; Image.open(sys.argv[1]).convert("RGB").resize((int(sys.argv[3]), int(sys.argv[3])), Image.LANCZOS).save(sys.argv[2])', imgPath, png, String(inner)]);
  const T = decodePNG(fs.readFileSync(png));
  const x0 = tx * unit, y0 = ty * unit;
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const sx = Math.min(inner - 1, Math.max(0, x - GUT)), sy = Math.min(inner - 1, Math.max(0, y - GUT)); // edge-extended gutter
    const s = (sy * T.width + sx) * 4, d = ((y0 + y) * SIZE + x0 + x) * 4;
    atlas[d] = T.data[s]; atlas[d + 1] = T.data[s + 1]; atlas[d + 2] = T.data[s + 2]; atlas[d + 3] = 255;
  }
  // glTF uv (0..1, v down from the image top) -> atlas uv in three's flipY convention (v up)
  return (u, v) => [(x0 + GUT + u * inner) / SIZE, 1 - (y0 + GUT + v * inner) / SIZE];
}

// ---------- write ----------
const chunks = [];
const u32 = (v) => { const b = Buffer.alloc(4); b.writeUInt32LE(v); chunks.push(b); };
const f32s = (a) => { const b = Buffer.alloc(a.length * 4); a.forEach((v, i) => b.writeFloatLE(v, i * 4)); chunks.push(b); };
const pad4 = () => { const n = chunks.reduce((s, b) => s + b.length, 0) % 4; if (n) chunks.push(Buffer.alloc(4 - n)); };
chunks.push(Buffer.from('TDEC', 'ascii')); u32(1); u32(MODELS.length);
const report = [];
for (const M of MODELS) {
  const src = readGlb(path.join(SRC, M.file));
  const toAtlas = blitTile(src.img, M.tile, src.tmp);
  fs.rmSync(src.tmp, { recursive: true, force: true });
  const L0 = M.lod0 ? simplify(src, M.lod0) : src;
  const L1 = simplify(src, Math.round((L0.IDX.length / 3) * M.lod1), true);
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (const g of [L0, L1]) for (let i = 0; i < g.P.length; i += 3) for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], g.P[i + c]); mx[c] = Math.max(mx[c], g.P[i + c]); }
  const nm = Buffer.from(M.name, 'ascii'); chunks.push(Buffer.from([nm.length]), nm); pad4();
  f32s(mn); f32s(mx); u32(2);
  for (const g of [L0, L1]) {
    const nv = g.P.length / 3;
    if (nv > 65535) throw new Error(`${M.name}: ${nv} vertices do not fit u16 indices`);
    u32(nv); u32(g.IDX.length);
    const b = Buffer.alloc(nv * 16);
    for (let i = 0; i < nv; i++) {
      const o = i * 16;
      for (let c = 0; c < 3; c++) b.writeUInt16LE(Math.round(((g.P[i * 3 + c] - mn[c]) / ((mx[c] - mn[c]) || 1)) * 65535), o + c * 2);
      const l = Math.hypot(g.N[i * 3], g.N[i * 3 + 1], g.N[i * 3 + 2]) || 1;
      for (let c = 0; c < 3; c++) b.writeInt8(Math.round((g.N[i * 3 + c] / l) * 127), o + 6 + c);
      const [u, v] = toAtlas(Math.min(1, Math.max(0, g.UV[i * 2])), Math.min(1, Math.max(0, g.UV[i * 2 + 1])));
      b.writeUInt16LE(Math.round(u * 65535), o + 10); b.writeUInt16LE(Math.round(v * 65535), o + 12);
    }
    chunks.push(b);
    const ib = Buffer.alloc(g.IDX.length * 2); g.IDX.forEach((v, i) => ib.writeUInt16LE(v, i * 2)); chunks.push(ib); pad4();
  }
  report.push(`${M.name.padEnd(9)} size ${mx.map((v, c) => (v - mn[c]).toFixed(2)).join(' x ')}  LOD0 ${L0.IDX.length / 3} tris / ${L0.P.length / 3} verts  LOD1 ${L1.IDX.length / 3} tris  tile ${M.tile[2] * unit}px`);
}
fs.mkdirSync(OUT, { recursive: true });
const bin = Buffer.concat(chunks);
fs.writeFileSync(path.join(OUT, 'tripo_decor.bin'), bin);
const fullPng = encodePNG(SIZE, SIZE, atlas); // (encoded to KTX2 only: the image fallback always loads _md, PERF.mdOnImage covers every tier)
// the _md half-size atlas: a 2 x 2 box filter
const H = SIZE / 2, md = new Uint8Array(H * H * 4);
for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) for (let c = 0; c < 4; c++) {
  const s = (yy, xx) => atlas[((2 * y + yy) * SIZE + 2 * x + xx) * 4 + c];
  md[(y * H + x) * 4 + c] = Math.round((s(0, 0) + s(0, 1) + s(1, 0) + s(1, 1)) / 4);
}
fs.writeFileSync(path.join(OUT, 'tripo_decor_md.png'), encodePNG(H, H, md));
fs.writeFileSync(path.join(OUT, 'tripo_decor.ktx2'), await encodeKTX2(fullPng, { kind: 'colour' }));
fs.writeFileSync(path.join(OUT, 'tripo_decor_md.ktx2'), await encodeKTX2(fs.readFileSync(path.join(OUT, 'tripo_decor_md.png')), { kind: 'colour' }));
if (argv.includes('--preview')) fs.writeFileSync('/tmp/tripo_decor_full.png', fullPng);
console.log(report.join('\n'));
console.log(`tripo_decor.bin ${(bin.length / 1024).toFixed(0)} KB; atlas ${SIZE}^2 md png ${(fs.statSync(path.join(OUT, 'tripo_decor_md.png')).size / 1024).toFixed(0)} KB, ktx2 ${(fs.statSync(path.join(OUT, 'tripo_decor.ktx2')).size / 1024).toFixed(0)} KB, md ktx2 ${(fs.statSync(path.join(OUT, 'tripo_decor_md.ktx2')).size / 1024).toFixed(0)} KB`);
