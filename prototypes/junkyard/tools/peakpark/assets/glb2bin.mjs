// PEAK PARK AAA look, WP7 (PLAN_REV2.md R2.5): the generated fir (Tripo image-to-3D GLB) -> two LODs in a flat binary + one baked atlas.
//
//   node tools/peakpark/assets/glb2bin.mjs [src.glb] [--out public/assets/peak] [--lod0 600] [--lod1 90] [--size 1024]
//
// 1. parse the GLB by hand (no loader shipped or used: POSITION + TEXCOORD_0 + indices, the node's translation, the embedded base-colour JPEG)
// 2. normalise: base at y = 0, height 1, centred in x/z; weld by position only (the source's UV islands would pin the simplifier: ~200 islands)
// 3. simplify with three's SimplifyModifier (meshoptimizer) to LOD0 <= --lod0 and LOD1 <= --lod1 triangles; when the modifier stalls above the
//    target (the source is many loose shells), meshoptimizer's sloppy simplifier from the same bundled library takes the rest
// 4. bake: every simplified triangle gets a half cell of a square atlas grid (two triangles per cell, LOD0 then LOD1); each texel's 3-D point
//    on the simplified triangle samples the source texture at the closest point of the source surface (2 x 2 supersampled), gutters dilated
// 5. write gen_fir.bin (format below), gen_fir.png (--size) and gen_fir_md.png (half), then gen_fir(.ktx2|_md.ktx2) (ETC1S colour)
//
// gen_fir.bin (little endian): 'GFIR' | u32 version 1 | u32 lods | f32 min[3] | f32 max[3]; per LOD: u32 vertexCount (non-indexed triangles),
// then vertexCount x { u16 x, y, z (0..65535 over min..max) | i8 nx, ny, nz, pad | u16 u, v (0..65535, v up: three's flipY convention) }.
// The runtime side is src/render/peak/firModel.js loadGenFir().
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const game = path.resolve(here, '../../..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };
const src = argv.find((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--'))) || '/mnt/project-files/aaa-peakpark/assets/src/fir.glb';
const out = path.resolve(arg('out', path.join(game, 'public/assets/peak')));
const T0 = Number(arg('lod0', 600)), T1 = Number(arg('lod1', 90)), SIZE = Number(arg('size', 1024));

const THREE = await import(path.join(game, 'node_modules/three/build/three.module.js'));
const { SimplifyModifier } = await import(path.join(game, 'node_modules/three/examples/jsm/modifiers/SimplifyModifier.js'));
const { MeshoptSimplifier } = await import(path.join(game, 'node_modules/three/examples/jsm/libs/meshopt_simplifier.module.js'));
const { mergeVertices } = await import(path.join(game, 'node_modules/three/examples/jsm/utils/BufferGeometryUtils.js'));
const { decodePNG, encodePNG, encodeKTX2 } = await import(path.join(game, 'tools/peakpark/encode-ktx2.mjs'));

// ---------- 1. GLB ----------
const glb = fs.readFileSync(src);
if (glb.readUInt32LE(0) !== 0x46546c67) throw new Error('not a GLB');
const jl = glb.readUInt32LE(12), J = JSON.parse(glb.toString('utf8', 20, 20 + jl)), BIN = glb.subarray(20 + jl + 8);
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
const P = acc(prim.attributes.POSITION), UV = acc(prim.attributes.TEXCOORD_0), IDX = Uint32Array.from(acc(prim.indices));
const node = J.nodes.find((n) => n.mesh === 0) || {};
const tr = node.translation || [0, 0, 0];
for (let i = 0; i < P.length; i += 3) { P[i] += tr[0]; P[i + 1] += tr[1]; P[i + 2] += tr[2]; }
// the base-colour JPEG -> PNG (Pillow; no JPEG decoder in Node) -> RGBA
const imgView = J.bufferViews[J.images[J.materials[prim.material].pbrMetallicRoughness.baseColorTexture.index === undefined ? 0 : J.textures[J.materials[prim.material].pbrMetallicRoughness.baseColorTexture.index].source].bufferView];
const tmp = fs.mkdtempSync('/tmp/glb2bin-');
fs.writeFileSync(path.join(tmp, 'base.jpg'), BIN.subarray(imgView.byteOffset || 0, (imgView.byteOffset || 0) + imgView.byteLength));
execFileSync('python3', ['-I', '-c', 'import sys; from PIL import Image; Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2])', path.join(tmp, 'base.jpg'), path.join(tmp, 'base.png')]);
const TEX = decodePNG(fs.readFileSync(path.join(tmp, 'base.png')));
console.log(`source: ${P.length / 3} vertices, ${IDX.length / 3} triangles, texture ${TEX.width}x${TEX.height}`);

// ---------- 2. normalise + weld ----------
let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
for (let i = 0; i < P.length; i += 3) for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], P[i + c]); mx[c] = Math.max(mx[c], P[i + c]); }
const s = 1 / (mx[1] - mn[1]), cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2;
for (let i = 0; i < P.length; i += 3) { P[i] = (P[i] - cx) * s; P[i + 1] = (P[i + 1] - mn[1]) * s; P[i + 2] = (P[i + 2] - cz) * s; }
const srcGeo = new THREE.BufferGeometry();
srcGeo.setAttribute('position', new THREE.BufferAttribute(P, 3));
srcGeo.setIndex(new THREE.BufferAttribute(IDX, 1));
const welded = mergeVertices(srcGeo, 1e-5);
console.log(`welded: ${welded.attributes.position.count} vertices`);

// ---------- 3. simplify ----------
async function lod(target) {
  const g = welded;
  const nv = g.attributes.position.count, nt = g.index.count / 3;
  // SimplifyModifier takes "vertices to remove"; triangles ~ 2 x vertices on a closed surface: aim the vertex count at target / 2, then check
  let res = await new SimplifyModifier().modify(g, Math.max(0, nv - Math.round(target / 2)));
  let how = 'SimplifyModifier';
  if (res.index.count / 3 > target) {
    // stalled (loose shells, borders): meshoptimizer's sloppy simplifier, same bundled library
    await MeshoptSimplifier.ready;
    const pos = new Float32Array(g.attributes.position.array);
    let lo = 0, hi = target * 3, best = null;
    for (let k = 0; k < 24; k++) { // the sloppy target is approximate: bisect the request for the largest result <= target
      const ask = Math.round((lo + hi) / 2) || 3;
      const [ix] = MeshoptSimplifier.simplifySloppy(new Uint32Array(g.index.array), pos, 3, null, ask * 3, 1);
      if (ix.length / 3 <= target) { best = ix; lo = ask; } else hi = ask;
      if (hi - lo <= 1) break;
    }
    const [remap, unique] = MeshoptSimplifier.compactMesh(best);
    const p = new Float32Array(unique * 3);
    for (let i = 0; i < remap.length; i++) if (remap[i] !== 0xffffffff) for (let c = 0; c < 3; c++) p[remap[i] * 3 + c] = pos[i * 3 + c];
    res = new THREE.BufferGeometry();
    res.setAttribute('position', new THREE.BufferAttribute(p, 3));
    res.setIndex(new THREE.BufferAttribute(best, 1));
    how = `SimplifyModifier stalled at ${(await new SimplifyModifier().modify(g, Math.max(0, nv - Math.round(target / 2)))).index.count / 3}; sloppy`;
  }
  res.computeVertexNormals();
  console.log(`LOD target ${target}: ${res.index.count / 3} triangles, ${res.attributes.position.count} vertices (${how}; from ${nt})`);
  return res;
}
const L0 = await lod(T0), L1 = await lod(T1);

// ---------- 4. bake ----------
// closest point on the source surface: a uniform grid of source triangles
const ST = IDX.length / 3, CELL = 0.04, G = [Math.ceil(1 / CELL) + 2, Math.ceil(1 / CELL) + 2, Math.ceil(1 / CELL) + 2], OFF = [-0.5 - CELL, -CELL, -0.5 - CELL];
const grid = new Map();
const key = (x, y, z) => (x * G[1] + y) * G[2] + z;
const cellOf = (v, c) => Math.max(0, Math.min(G[c] - 1, Math.floor((v - OFF[c]) / CELL)));
for (let t = 0; t < ST; t++) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) { const v = P[IDX[t * 3 + k] * 3 + c]; lo[c] = Math.min(lo[c], v); hi[c] = Math.max(hi[c], v); }
  for (let x = cellOf(lo[0], 0); x <= cellOf(hi[0], 0); x++) for (let y = cellOf(lo[1], 1); y <= cellOf(hi[1], 1); y++) for (let z = cellOf(lo[2], 2); z <= cellOf(hi[2], 2); z++) {
    const k = key(x, y, z); let l = grid.get(k); if (!l) grid.set(k, (l = [])); l.push(t);
  }
}
// closest point on triangle (Ericson 5.1.5) -> barycentrics
function closestBary(p, a, b, c, out) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const d1 = dot(ab, ap), d2 = dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) return set(out, 1, 0, 0);
  const bp = [p[0] - b[0], p[1] - b[1], p[2] - b[2]], d3 = dot(ab, bp), d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return set(out, 0, 1, 0);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return set(out, 1 - v, v, 0); }
  const cp = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], d5 = dot(ab, cp), d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return set(out, 0, 0, 1);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return set(out, 1 - w, 0, w); }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); return set(out, 0, 1 - w, w); }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den;
  return set(out, 1 - v - w, v, w);
}
function set(o, a, b, c) { o[0] = a; o[1] = b; o[2] = c; return o; }
const vtx = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
const bary = [0, 0, 0];
function sampleAt(p, rgb) {
  const cx0 = cellOf(p[0], 0), cy0 = cellOf(p[1], 1), cz0 = cellOf(p[2], 2);
  let best = 1e9, bt = -1, bb = [0, 0, 0];
  for (let r = 0; r < 8; r++) {
    for (let x = cx0 - r; x <= cx0 + r; x++) for (let y = cy0 - r; y <= cy0 + r; y++) for (let z = cz0 - r; z <= cz0 + r; z++) {
      if (Math.max(Math.abs(x - cx0), Math.abs(y - cy0), Math.abs(z - cz0)) !== r) continue;
      const l = grid.get(key(x, y, z)); if (!l) continue;
      for (const t of l) {
        const a = vtx(IDX[t * 3]), b = vtx(IDX[t * 3 + 1]), c = vtx(IDX[t * 3 + 2]);
        closestBary(p, a, b, c, bary);
        const q0 = a[0] * bary[0] + b[0] * bary[1] + c[0] * bary[2], q1 = a[1] * bary[0] + b[1] * bary[1] + c[1] * bary[2], q2 = a[2] * bary[0] + b[2] * bary[1] + c[2] * bary[2];
        const d = (q0 - p[0]) ** 2 + (q1 - p[1]) ** 2 + (q2 - p[2]) ** 2;
        if (d < best) { best = d; bt = t; bb = [...bary]; }
      }
    }
    if (bt >= 0 && Math.sqrt(best) < r * CELL) break; // nothing in a farther ring can be closer
  }
  const ia = IDX[bt * 3], ib = IDX[bt * 3 + 1], ic = IDX[bt * 3 + 2];
  const u = UV[ia * 2] * bb[0] + UV[ib * 2] * bb[1] + UV[ic * 2] * bb[2], v = UV[ia * 2 + 1] * bb[0] + UV[ib * 2 + 1] * bb[1] + UV[ic * 2 + 1] * bb[2];
  // glTF UV: v down from the image top; bilinear, wrapping (the sampler is REPEAT)
  const W = TEX.width, H = TEX.height, fx = (u - Math.floor(u)) * W - 0.5, fy = (v - Math.floor(v)) * H - 0.5;
  const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
  for (let c = 0; c < 3; c++) {
    const g = (x, y) => TEX.data[((((y % H) + H) % H) * W + (((x % W) + W) % W)) * 4 + c];
    rgb[c] += (g(x0, y0) * (1 - tx) + g(x0 + 1, y0) * tx) * (1 - ty) + (g(x0, y0 + 1) * (1 - tx) + g(x0 + 1, y0 + 1) * tx) * ty;
  }
  return Math.sqrt(best);
}

const lods = [L0, L1];
const tris = lods.reduce((n, g) => n + g.index.count / 3, 0);
const N = Math.ceil(Math.sqrt(Math.ceil(tris / 2))), CS = SIZE / N; // N x N cells, two triangles each
const atlas = new Float32Array(SIZE * SIZE * 3), filled = new Uint8Array(SIZE * SIZE);
const GUT = 1.5; // texels between a triangle's chart and the cell edge / its partner
let slot = 0, maxDist = 0, sumDist = 0, nDist = 0;
const outLods = [];
for (const g of lods) {
  const pos = g.attributes.position.array, nor = g.attributes.normal.array, ix = g.index.array, nt = ix.length / 3;
  const V = { p: new Float32Array(nt * 9), n: new Float32Array(nt * 9), uv: new Float32Array(nt * 6) };
  for (let t = 0; t < nt; t++, slot++) {
    const cell = slot >> 1, upper = slot & 1, ox = (cell % N) * CS, oy = Math.floor(cell / N) * CS;
    // chart corners in texels (x right, y down): lower triangle (0,0)-(1,0)-(0,1); upper (1,1)-(0,1)-(1,0); inset by the gutter
    const e = CS - 2 * GUT - GUT * Math.SQRT2;
    const corners = upper
      ? [[ox + CS - GUT, oy + CS - GUT], [ox + CS - GUT - e, oy + CS - GUT], [ox + CS - GUT, oy + CS - GUT - e]]
      : [[ox + GUT, oy + GUT], [ox + GUT + e, oy + GUT], [ox + GUT, oy + GUT + e]];
    const A = [0, 1, 2].map((k) => [pos[ix[t * 3 + k] * 3], pos[ix[t * 3 + k] * 3 + 1], pos[ix[t * 3 + k] * 3 + 2]]);
    for (let k = 0; k < 3; k++) {
      const vi = ix[t * 3 + k];
      for (let c = 0; c < 3; c++) { V.p[t * 9 + k * 3 + c] = pos[vi * 3 + c]; V.n[t * 9 + k * 3 + c] = nor[vi * 3 + c]; }
      V.uv[t * 6 + k * 2] = corners[k][0] / SIZE; V.uv[t * 6 + k * 2 + 1] = 1 - corners[k][1] / SIZE; // v up (flipY)
    }
    // rasterise the chart (plus a texel of overdraw into the gutter so bilinear never reads background)
    const [c0, c1, c2] = corners;
    const x0 = Math.floor(Math.min(c0[0], c1[0], c2[0]) - 1), x1 = Math.ceil(Math.max(c0[0], c1[0], c2[0]) + 1);
    const y0 = Math.floor(Math.min(c0[1], c1[1], c2[1]) - 1), y1 = Math.ceil(Math.max(c0[1], c1[1], c2[1]) + 1);
    const den = (c1[1] - c2[1]) * (c0[0] - c2[0]) + (c2[0] - c1[0]) * (c0[1] - c2[1]);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) continue;
      const rgb = [0, 0, 0]; let inside = false;
      for (const [sx, sy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
        const px = x + sx, py = y + sy;
        let a = ((c1[1] - c2[1]) * (px - c2[0]) + (c2[0] - c1[0]) * (py - c2[1])) / den;
        let b = ((c2[1] - c0[1]) * (px - c2[0]) + (c0[0] - c2[0]) * (py - c2[1])) / den;
        let c = 1 - a - b;
        const pad = 1.2 / e; // within ~1 texel outside the edge: clamp onto the triangle
        if (a < -pad || b < -pad || c < -pad) continue;
        inside = true;
        a = Math.max(0, a); b = Math.max(0, b); c = Math.max(0, c); const sN = a + b + c; a /= sN; b /= sN; c /= sN;
        const p3 = [0, 1, 2].map((q) => A[0][q] * a + A[1][q] * b + A[2][q] * c);
        const d = sampleAt(p3, rgb); maxDist = Math.max(maxDist, d); sumDist += d; nDist++;
      }
      if (!inside) continue;
      // count the supersamples actually taken
      let taken = 0; for (const [sx, sy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
        const px = x + sx, py = y + sy;
        const a = ((c1[1] - c2[1]) * (px - c2[0]) + (c2[0] - c1[0]) * (py - c2[1])) / den, b = ((c2[1] - c0[1]) * (px - c2[0]) + (c0[0] - c2[0]) * (py - c2[1])) / den, pad = 1.2 / e;
        if (!(a < -pad || b < -pad || 1 - a - b < -pad)) taken++;
      }
      const o = y * SIZE + x;
      if (filled[o]) continue; // the first chart owns a shared texel
      for (let c = 0; c < 3; c++) atlas[o * 3 + c] = rgb[c] / taken;
      filled[o] = 1;
    }
  }
  outLods.push({ nt, V });
}
console.log(`bake: ${N}x${N} cells of ${CS.toFixed(1)} texels; source-surface distance mean ${(sumDist / nDist * 100).toFixed(2)} cm, max ${(maxDist * 100).toFixed(1)} cm (tree height 100 cm)`);
// dilate the gutters (and the empty tail cells) so mips never pull in black
for (let it = 0; it < 24; it++) {
  const add = [];
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const o = y * SIZE + x; if (filled[o]) continue;
    let r = 0, g = 0, b = 0, n = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= SIZE || Y >= SIZE) continue; const q = Y * SIZE + X; if (filled[q]) { r += atlas[q * 3]; g += atlas[q * 3 + 1]; b += atlas[q * 3 + 2]; n++; } }
    if (n) add.push([o, r / n, g / n, b / n]);
  }
  if (!add.length) break;
  for (const [o, r, g, b] of add) { atlas[o * 3] = r; atlas[o * 3 + 1] = g; atlas[o * 3 + 2] = b; filled[o] = 1; }
}
let mean = [0, 0, 0], nf = 0; for (let o = 0; o < SIZE * SIZE; o++) if (filled[o]) { for (let c = 0; c < 3; c++) mean[c] += atlas[o * 3 + c]; nf++; }
for (let o = 0; o < SIZE * SIZE; o++) if (!filled[o]) for (let c = 0; c < 3; c++) atlas[o * 3 + c] = mean[c] / nf;

// ---------- 5. write ----------
fs.mkdirSync(out, { recursive: true });
const rgba = (img, n) => { const a = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { for (let c = 0; c < 3; c++) a[i * 4 + c] = Math.max(0, Math.min(255, Math.round(img[i * 3 + c]))); a[i * 4 + 3] = 255; } return a; };
const half = new Float32Array((SIZE / 2) ** 2 * 3);
for (let y = 0; y < SIZE / 2; y++) for (let x = 0; x < SIZE / 2; x++) for (let c = 0; c < 3; c++) half[(y * SIZE / 2 + x) * 3 + c] = (atlas[((2 * y) * SIZE + 2 * x) * 3 + c] + atlas[((2 * y) * SIZE + 2 * x + 1) * 3 + c] + atlas[((2 * y + 1) * SIZE + 2 * x) * 3 + c] + atlas[((2 * y + 1) * SIZE + 2 * x + 1) * 3 + c]) / 4;
const png = encodePNG(SIZE, SIZE, rgba(atlas, SIZE)), pngMd = encodePNG(SIZE / 2, SIZE / 2, rgba(half, SIZE / 2));
fs.writeFileSync(path.join(out, 'gen_fir.png'), png);
fs.writeFileSync(path.join(out, 'gen_fir_md.png'), pngMd);
fs.writeFileSync(path.join(out, 'gen_fir.ktx2'), await encodeKTX2(png, { kind: 'colour' }));
fs.writeFileSync(path.join(out, 'gen_fir_md.ktx2'), await encodeKTX2(pngMd, { kind: 'colour' }));

let bmin = [1e9, 1e9, 1e9], bmax = [-1e9, -1e9, -1e9];
for (const { V } of outLods) for (let i = 0; i < V.p.length; i += 3) for (let c = 0; c < 3; c++) { bmin[c] = Math.min(bmin[c], V.p[i + c]); bmax[c] = Math.max(bmax[c], V.p[i + c]); }
const VB = 14; // bytes per vertex
const size = 4 + 4 + 4 + 24 + outLods.reduce((n, l) => n + 4 + l.nt * 3 * VB, 0);
const buf = Buffer.alloc(size); let o = 0;
buf.write('GFIR', 0, 'latin1'); o = 4; buf.writeUInt32LE(1, o); o += 4; buf.writeUInt32LE(outLods.length, o); o += 4;
for (const v of [...bmin, ...bmax]) { buf.writeFloatLE(v, o); o += 4; }
const q16 = (v, a, b) => Math.max(0, Math.min(65535, Math.round((v - a) / (b - a) * 65535)));
const s8 = (v) => Math.max(-127, Math.min(127, Math.round(v * 127)));
for (const { nt, V } of outLods) {
  buf.writeUInt32LE(nt * 3, o); o += 4;
  for (let i = 0; i < nt * 3; i++) {
    for (let c = 0; c < 3; c++) { buf.writeUInt16LE(q16(V.p[i * 3 + c], bmin[c], bmax[c]), o); o += 2; }
    for (let c = 0; c < 3; c++) { buf.writeInt8(s8(V.n[i * 3 + c]), o); o += 1; }
    o += 1;
    buf.writeUInt16LE(q16(V.uv[i * 2], 0, 1), o); o += 2; buf.writeUInt16LE(q16(V.uv[i * 2 + 1], 0, 1), o); o += 2;
  }
}
fs.writeFileSync(path.join(out, 'gen_fir.bin'), buf);
const kb = (f) => (fs.statSync(path.join(out, f)).size / 1024).toFixed(1);
console.log(`wrote gen_fir.bin ${kb('gen_fir.bin')} KB (LOD0 ${outLods[0].nt} tris, LOD1 ${outLods[1].nt} tris), gen_fir.png ${kb('gen_fir.png')} KB, gen_fir_md.png ${kb('gen_fir_md.png')} KB, gen_fir.ktx2 ${kb('gen_fir.ktx2')} KB, gen_fir_md.ktx2 ${kb('gen_fir_md.ktx2')} KB`);
fs.rmSync(tmp, { recursive: true, force: true });
