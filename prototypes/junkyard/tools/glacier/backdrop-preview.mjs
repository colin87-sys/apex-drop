// A top-down hillshade of the glacier's backdrop (render/backdrop/generate.js), for composition review. North (uphill) is at the top.
//   node tools/glacier/backdrop-preview.mjs <out.png> [--span 16000] [--px 900]
// The play tile rect is outlined in red; the start is a green dot, the finish a blue one. Contours every 200 m, tinted by height.
process.env.JJ_MAP = 'glacier';
import fs from 'node:fs';
import zlib from 'node:zlib';
const out = process.argv[2] || 'backdrop-hillshade.png';
const arg = (n, d) => (process.argv.includes(`--${n}`) ? Number(process.argv[process.argv.indexOf(`--${n}`) + 1]) : d);
const span = arg('span', 16000), N = arg('px', 900);
const T = await import('../../src/park/terrain.js');
const G = await import('../../src/render/backdrop/generate.js');
const { TILE_RANGE } = await import('../../src/park/layout.js');
const rect = { x0: TILE_RANGE.X0, x1: TILE_RANGE.X0 + TILE_RANGE.COLS * 256, z0: TILE_RANGE.Z0, z1: TILE_RANGE.Z0 + TILE_RANGE.ROWS * 256 };
const B = G.createBackdrop({ groundAt: T.groundAt, rect });
const cx = -128, cz = 3200, cell = span / N;
const H = new Float32Array(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const px = cx + (i - N / 2) * cell, pz = cz + (j - N / 2) * cell; H[j * N + i] = B.outside(px, pz) === 0 ? T.groundAt(px, pz) : B.heightAt(px, pz); }
const sun = [0.16, 0.89], img = Buffer.alloc(N * N * 3);
let lo = 1e9, hi = -1e9; for (const v of H) { if (v < lo) lo = v; if (v > hi) hi = v; }
for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
  const dx = (H[j * N + i + 1] - H[j * N + i - 1]) / (2 * cell), dz = (H[(j + 1) * N + i] - H[(j - 1) * N + i]) / (2 * cell);
  const shade = Math.max(0.15, Math.min(1, 0.55 - (dx * sun[0] + dz * sun[1]) * 2.2));
  const t = (H[j * N + i] - lo) / (hi - lo), k = (j * N + i) * 3;
  const contour = Math.abs(((H[j * N + i] + 1000) % 200) - 100) < 3 ? 0.8 : 1;
  img[k] = 255 * shade * (0.75 + 0.25 * t) * contour; img[k + 1] = 255 * shade * (0.8 + 0.2 * t) * contour; img[k + 2] = 255 * shade * (0.95 - 0.15 * t) * contour;
}
const dot = (px, pz, c, r = 5) => { const i = Math.round((px - cx) / cell + N / 2), j = Math.round((pz - cz) / cell + N / 2); for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const x = i + a, y = j + b; if (x >= 0 && y >= 0 && x < N && y < N) img.set(c, (y * N + x) * 3); } };
for (let x = rect.x0; x <= rect.x1; x += cell) { dot(x, rect.z0, [255, 40, 40], 0); dot(x, rect.z1, [255, 40, 40], 0); }
for (let z = rect.z0; z <= rect.z1; z += cell) { dot(rect.x0, z, [255, 40, 40], 0); dot(rect.x1, z, [255, 40, 40], 0); }
dot(-30, -112, [0, 200, 0]); dot(-100, 1740, [40, 80, 255]);
// PNG (RGB, no filter)
const raw = Buffer.alloc((N * 3 + 1) * N); for (let j = 0; j < N; j++) img.copy(raw, j * (N * 3 + 1) + 1, j * N * 3, (j + 1) * N * 3);
const crc = (b) => { let c, t = crc.t || (crc.t = Array.from({ length: 256 }, (_, n) => { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; })); c = 0xFFFFFFFF; for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
const chunk = (type, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(type, 4); data.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(N, 0); ihdr.writeUInt32BE(N, 4); ihdr[8] = 8; ihdr[9] = 2;
fs.writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
console.log('wrote', out, `heights ${lo.toFixed(0)} to ${hi.toFixed(0)} m, ${cell.toFixed(0)} m per pixel`);
