// PEAK PARK AAA overhaul (PLAN.md 3.1; owner WP5a): PNG -> KTX2 (Basis Universal), for src/render/peak/textures.js.
//
//   node tools/peakpark/encode-ktx2.mjs <in.png> [more.png ...] --kind colour|data|normal [--out dir] [--no-mips] [--q 1..255] [--quiet]
//   node tools/peakpark/encode-ktx2.mjs --selftest [--port 5340] [--out dir]
//   node tools/peakpark/encode-ktx2.mjs --selftest --dist [--out dir]      (after `npm run build`)
//
// Kinds (pick per texture, not per file name):
//   colour  ETC1S, sRGB transfer, perceptual, mips (albedo, sky wisps, wood grain: anything shown as a colour). ~0.5-1 bit/texel on disk,
//           transcoded to ETC2 / BC7 / ASTC / BC1 on the GPU (4-8 bit/texel instead of 32).
//   data    UASTC, linear, zstd supercompressed (RDO), mips (masks, heights, packed channels: snow_macro, cloud_sea, rock height in A).
//   normal  UASTC in normal-map mode, linear, zstd (RG normals; the shader rebuilds Z).
// Orientation: the encoder flips Y, so a .ktx2 samples exactly like the same PNG loaded with three's default flipY = true (image top at v = 1).
// Output: <out or the input's folder>/<name>.ktx2 next to the PNG; the PNG stays (it is the fallback). The table printed at the end gives
// PNG bytes, KTX2 bytes and GPU bytes (RGBA8 + mips vs the 8 bit/texel worst transcode target).
//
// Encoder: the `ktx2-encoder` npm package (Basis Universal compiled to wasm, runs in Node; devDependency). PNGs are decoded here (8/16-bit,
// grey/RGB/palette/alpha, non-interlaced), so no image library is needed.
//
// --selftest --dist: the built page (dist/) from a nested sub-path on a plain static server, top level and inside an iframe, on Peak Park with
// ?peaktex=probe (a test texture served beside the build): KTX2 on, ?ktx2=0, and the transcoder files missing. Reports console errors, failed
// requests, the texture's path and state, and the bytes the page downloaded (BUDGET.DOWNLOAD_MB).
// --selftest: makes a 512^2 procedural texture, encodes it both ways, then loads it through peak/textures.js in headless Chromium (the Vite
// dev server, SwiftShader): what KTX2Loader.detectSupport reports, the GPU format it picked, a texture arriving late with no shader compile,
// the PNG fallback (?ktx2=0, the transcoder files missing, workers refused as a CSP would), and the GL memory of the KTX2 vs the PNG upload.
import path from 'node:path';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const argv = process.argv.slice(2);
const flag = (k) => argv.includes(`--${k}`);
const arg = (k, d = null) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };

// ---- PNG decode (zlib only) ----
export function decodePNG(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');
  let off = 8, w = 0, h = 0, depth = 0, ctype = 0, interlace = 0, pal = null, trns = null; const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off), type = buf.toString('latin1', off + 4, off + 8), d = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); depth = d[8]; ctype = d[9]; interlace = d[12]; }
    else if (type === 'PLTE') pal = d;
    else if (type === 'tRNS') trns = d;
    else if (type === 'IDAT') idat.push(d);
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  if (interlace) throw new Error('interlaced PNG not supported (re-save without interlace)');
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ctype];
  if (!ch || ![1, 2, 4, 8, 16].includes(depth)) throw new Error(`PNG colour type ${ctype} / depth ${depth} not supported`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const bpp = Math.max(1, (ch * depth) >> 3), stride = (w * ch * depth + 7) >> 3;
  const px = Buffer.alloc(stride * h); let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), cur = px.subarray(y * stride, (y + 1) * stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      let v = line[i];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      cur[i] = v & 255;
    }
    prev = cur;
  }
  const out = new Uint8Array(w * h * 4);
  const sample = (y, x, c) => { // one channel value scaled to 8 bits
    const row = y * stride;
    if (depth === 16) return px[row + (x * ch + c) * 2];
    if (depth === 8) return px[row + x * ch + c];
    const bit = x * depth, v = (px[row + (bit >> 3)] >> (8 - depth - (bit & 7))) & ((1 << depth) - 1);
    return ctype === 3 ? v : Math.round(v * 255 / ((1 << depth) - 1));
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4;
    if (ctype === 3) { const i = sample(y, x, 0); out[o] = pal[i * 3]; out[o + 1] = pal[i * 3 + 1]; out[o + 2] = pal[i * 3 + 2]; out[o + 3] = trns && i < trns.length ? trns[i] : 255; }
    else if (ctype === 0 || ctype === 4) { const g = sample(y, x, 0); out[o] = out[o + 1] = out[o + 2] = g; out[o + 3] = ctype === 4 ? sample(y, x, 1) : 255; }
    else { out[o] = sample(y, x, 0); out[o + 1] = sample(y, x, 1); out[o + 2] = sample(y, x, 2); out[o + 3] = ctype === 6 ? sample(y, x, 3) : 255; }
  }
  return { width: w, height: h, data: out };
}

// ---- PNG encode (for the self-test's procedural texture) ----
export function encodePNG(w, h, rgba) {
  const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = (b) => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t, 'latin1'), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// ---- KTX2 encode ----
const OPTS = {
  colour: { isUASTC: false, isPerceptual: true, isSetKTX2SRGBTransferFunc: true, qualityLevel: 192, compressionLevel: 2 },
  data: { isUASTC: true, isPerceptual: false, isSetKTX2SRGBTransferFunc: false, needSupercompression: true, uastcLDRQualityLevel: 2, enableRDO: true, rdoQualityLevel: 1.0 },
  normal: { isUASTC: true, isPerceptual: false, isSetKTX2SRGBTransferFunc: false, needSupercompression: true, uastcLDRQualityLevel: 2, isNormalMap: true, enableRDO: true, rdoQualityLevel: 0.75 },
};
/** PNG bytes -> KTX2 bytes. kind: 'colour' | 'data' | 'normal'. */
export async function encodeKTX2(pngBytes, { kind = 'colour', mips = true, quality = null } = {}) {
  if (!OPTS[kind]) throw new Error(`--kind must be colour, data or normal (got ${kind})`);
  const { encodeToKTX2 } = await import('ktx2-encoder');
  const o = { ...OPTS[kind], isKTX2File: true, generateMipmap: mips, isYFlip: true, imageDecoder: async (b) => decodePNG(Buffer.from(b)) };
  if (quality && !o.isUASTC) o.qualityLevel = Number(quality);
  // (the wasm prints its slice table through console.log: kept off stdout so a pipeline's output stays the table)
  const log = console.log; console.log = () => {};
  try { return Buffer.from(await encodeToKTX2(new Uint8Array(pngBytes), o)); } finally { console.log = log; }
}
/** A KTX2 header summary (no library): vkFormat 0 = Basis; supercompression 1 = BasisLZ (ETC1S), 2 = zstd; levels. */
export function ktx2Info(b) {
  const id = b.subarray(0, 12).toString('latin1');
  if (!id.startsWith('\xABKTX 20\xBB')) throw new Error('not a KTX2 file');
  return { vkFormat: b.readUInt32LE(12), width: b.readUInt32LE(20), height: b.readUInt32LE(24), levels: b.readUInt32LE(40), supercompression: ['none', 'BasisLZ', 'zstd', 'zlib'][b.readUInt32LE(44)] || b.readUInt32LE(44) };
}
const mipTexels = (w, h) => { let s = 0; for (;;) { s += w * h; if (w === 1 && h === 1) return s; w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); } };
const KB = (n) => (n / 1024).toFixed(1);

async function cli() {
  const files = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && ['kind', 'out', 'q', 'port'].includes(argv[i - 1].slice(2))));
  if (!files.length) { console.error('usage: node tools/peakpark/encode-ktx2.mjs <in.png ...> --kind colour|data|normal [--out dir] [--no-mips] [--q 1..255]\n       node tools/peakpark/encode-ktx2.mjs --selftest'); process.exit(2); }
  const kind = arg('kind', null);
  if (!kind) { console.error('--kind colour|data|normal is required (colour: albedo, ETC1S sRGB; data: masks/heights, UASTC linear; normal: RG normals)'); process.exit(2); }
  const rows = [];
  for (const f of files) {
    const t0 = Date.now(), png = fs.readFileSync(f), img = decodePNG(png);
    if ((img.width & 3) || (img.height & 3)) console.error(`warning: ${f} is ${img.width}x${img.height}; Basis blocks are 4x4, a multiple of 4 (a power of two for mips on every GPU) is best`);
    const ktx = await encodeKTX2(png, { kind, mips: !flag('no-mips'), quality: arg('q') });
    const dst = path.join(arg('out', path.dirname(f)), path.basename(f).replace(/\.png$/i, '') + '.ktx2');
    fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.writeFileSync(dst, ktx);
    const info = ktx2Info(ktx), tex = mipTexels(img.width, img.height);
    rows.push({ file: dst, size: `${img.width}x${img.height}`, levels: info.levels, sc: info.supercompression, png: png.length, ktx2: ktx.length, gpuRGBA8: tex * 4, gpuCompressed: tex, ms: Date.now() - t0 });
  }
  if (!flag('quiet')) {
    console.log('file'.padEnd(48) + 'size'.padStart(11) + 'mips'.padStart(5) + '  sc'.padEnd(10) + 'PNG KB'.padStart(9) + 'KTX2 KB'.padStart(9) + 'GPU RGBA8 KB'.padStart(14) + 'GPU KTX2 KB'.padStart(13) + 'ms'.padStart(7));
    for (const r of rows) console.log(path.relative(process.cwd(), r.file).padEnd(48) + r.size.padStart(11) + String(r.levels).padStart(5) + `  ${r.sc}`.padEnd(10) + KB(r.png).padStart(9) + KB(r.ktx2).padStart(9) + KB(r.gpuRGBA8).padStart(14) + KB(r.gpuCompressed).padStart(13) + String(r.ms).padStart(7));
    console.log('(GPU KTX2: 8 bit/texel, the worst common target (ETC2 RGBA / BC7 / ASTC 4x4); ETC1S colour without alpha may land at 4 bit/texel (ETC2 RGB / BC1).)');
  }
}

// ---- self-test (Chromium + the dev server) ----
async function selftest() {
  const port = Number(arg('port', 5340));
  const outDir = path.resolve(arg('out', '/tmp/peak-ktx2-selftest')); fs.mkdirSync(outDir, { recursive: true });
  // a 512^2 procedural texture: tileable value noise + stripes, R/G/B differ so channel mix-ups show
  const N = 512, img = new Uint8Array(N * N * 4);
  const hsh = (x, y) => { let h = Math.imul(x * 374761393 + y * 668265263, 1274126177); h ^= h >>> 13; return ((Math.imul(h, 1274126177) ^ (h >>> 16)) >>> 0) / 4294967296; };
  const vn = (x, y, p) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, s = (t) => t * t * (3 - 2 * t); const g = (a, b) => hsh(((a % p) + p) % p, ((b % p) + p) % p);
    return g(xi, yi) * (1 - s(fx)) * (1 - s(fy)) + g(xi + 1, yi) * s(fx) * (1 - s(fy)) + g(xi, yi + 1) * (1 - s(fx)) * s(fy) + g(xi + 1, yi + 1) * s(fx) * s(fy); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const n = 0.55 * vn(x / 32, y / 32, 16) + 0.3 * vn(x / 8, y / 8, 64) + 0.15 * vn(x / 2, y / 2, 256);
    const o = (y * N + x) * 4;
    img[o] = Math.round(150 + 90 * n); img[o + 1] = Math.round(140 + 80 * n + 20 * Math.sin(x / N * 2 * Math.PI * 8)); img[o + 2] = Math.round(200 + 50 * n); img[o + 3] = 255;
  }
  const png = encodePNG(N, N, img);
  const files = { 'selftest_colour.png': png, 'selftest_data.png': png };
  files['selftest_colour.ktx2'] = await encodeKTX2(png, { kind: 'colour' });
  files['selftest_data.ktx2'] = await encodeKTX2(png, { kind: 'data' });
  for (const [k, v] of Object.entries(files)) fs.writeFileSync(path.join(outDir, k), v);
  const sizes = Object.fromEntries(Object.entries(files).map(([k, v]) => [k, v.length]));
  console.error('encoded:', JSON.stringify(sizes), ktx2Info(files['selftest_colour.ktx2']), ktx2Info(files['selftest_data.ktx2']));

  if (flag('dist')) return distCheck(files, outDir);
  const { startServer, launch } = await import(path.join(here, 'lib.mjs'));
  const server = await startServer(root, port);
  const browser = await launch();
  const results = {};
  const run = async (label, { query = '', breakTranscoder = false, blockWorker = false, kind = 'colour', late = true } = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 256, height: 256 } });
    if (blockWorker) await ctx.addInitScript(() => { window.Worker = function () { throw new Error('blocked by CSP (test)'); }; });
    const reqs = [];
    await ctx.route(/\/assets\/peak\/selftest_/, (r) => { const f = path.basename(new URL(r.request().url()).pathname); const b = files[f]; return b ? r.fulfill({ body: b, contentType: f.endsWith('.png') ? 'image/png' : 'application/octet-stream' }) : r.fulfill({ status: 404, body: 'missing' }); });
    if (breakTranscoder) await ctx.route(/\/assets\/basis\//, (r) => r.fulfill({ status: 404, body: 'blocked' }));
    await ctx.route(/\/__selftest\.html/, (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><canvas id=c width=256 height=256></canvas>' }));
    const page = await ctx.newPage();
    page.on('request', (r) => reqs.push(r.url().replace(/^https?:\/\/[^/]+/, '')));
    const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text().slice(0, 200)); });
    await page.goto(`http://127.0.0.1:${port}/__selftest.html${query}`);
    const r = await page.evaluate(async ({ kind, late }) => {
      // three as the game's modules import it (the optimised dep URL), so the renderer and textures.js share one copy
      const src = await (await fetch('/src/render/peak/textures.js')).text();
      const threeUrl = /from\s+["']([^"']*three[^"']*)["']/.exec(src)[1];
      const THREE = await import(threeUrl);
      const T = await import('/src/render/peak/textures.js');
      const gl = document.getElementById('c').getContext('webgl2');
      // GL counters: shader compiles and the bytes each texture upload allocates (compressed sizes counted as compressed)
      const C = { compiles: 0, tex: [] }; const P = WebGL2RenderingContext.prototype;
      const wrap = (n, f) => { const o = P[n]; P[n] = function (...a) { f.call(this, a); return o.apply(this, a); }; };
      wrap('compileShader', () => C.compiles++);
      wrap('texStorage2D', (a) => C.tex.push({ call: 'texStorage2D', levels: a[1], fmt: '0x' + a[2].toString(16), w: a[3], h: a[4] }));
      wrap('compressedTexSubImage2D', (a) => { const d = a[a.length - 1]; C.tex.push({ call: 'compressedTexSubImage2D', level: a[1], bytes: d.byteLength }); });
      wrap('compressedTexImage2D', (a) => { const d = a[a.length - 1]; C.tex.push({ call: 'compressedTexImage2D', level: a[1], bytes: d.byteLength }); });
      wrap('texImage2D', (a) => C.tex.push({ call: 'texImage2D', level: a[1], fmt: '0x' + a[2].toString(16) }));
      wrap('generateMipmap', () => C.tex.push({ call: 'generateMipmap' }));
      const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), context: gl });
      const tex = T.loadPeakTexture(kind === 'colour' ? 'selftest_colour' : 'selftest_data', { colour: kind === 'colour', repeat: true, anisotropy: 2, fallback: [128, 128, 128, 255] });
      const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: tex } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }',
        fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main(){ gl_FragColor = texture2D(map, vUv); }' });
      const scene = new THREE.Scene(); const cam = new THREE.Camera(); scene.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat));
      const t0 = performance.now();
      await T.preloadPeakTextures(renderer, late ? { wait: false } : {});
      renderer.render(scene, cam); // the first frame: the program compiles here, on the placeholder
      const compilesAtStart = C.compiles, uploadsAtStart = C.tex.length;
      const st = await T.peakTexturesSettled();
      for (let i = 0; i < 3; i++) { renderer.render(scene, cam); await new Promise((r) => requestAnimationFrame(r)); }
      renderer.render(scene, cam); const probe = []; for (const [x, y] of [[32, 32], [32, 224], [224, 32], [128, 128], [200, 150]]) { const p = new Uint8Array(4); gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); probe.push([...p.slice(0, 3)]); }
      const s = T.peakTextureStatus();
      return { ms: Math.round(performance.now() - t0), status: s, settled: st, support: s.support, compilesAtStart, compilesAfterArrival: C.compiles - compilesAtStart, programs: renderer.info.programs.length,
        uploadsAfterStart: C.tex.slice(uploadsAtStart), probe, uploads: C.tex, texture: { isCompressed: !!tex.isCompressedTexture, format: tex.format, w: tex.image?.width, h: tex.image?.height, mips: tex.mipmaps?.length || 0, colorSpace: tex.colorSpace, anisotropy: tex.anisotropy, flipY: tex.flipY } };
    }, { kind, late });
    r.requests = reqs.filter((u) => /assets\/(peak|basis)\//.test(u));
    r.errors = errs.filter((e) => !/GL Driver Message|GPU stall/.test(e));
    // GPU bytes from the uploads: compressed level bytes, else levels x texels x 4 (RGBA8) with a full chain after generateMipmap
    const up = r.uploads.filter((u, i, a) => i >= a.findLastIndex((v) => v.call === 'texStorage2D' && v.w > 1)); const comp = up.filter((u) => u.call.startsWith('compressed')).reduce((a, u) => a + u.bytes, 0);
    const storage = up.find((u) => u.call === 'texStorage2D' && u.w > 1);
    r.gpuBytes = comp || (storage ? mipTexels(storage.w, storage.h) * 4 : null);
    results[label] = r; await ctx.close();
    console.error(label, JSON.stringify({ path: r.status.entries?.[0]?.path, fmt: storage?.fmt, gpuKB: r.gpuBytes && KB(r.gpuBytes), compilesAfterArrival: r.compilesAfterArrival, ms: r.ms, errors: r.errors.length }));
  };
  try {
    await run('ktx2 colour (late)', { kind: 'colour' });
    await run('ktx2 data (late)', { kind: 'data' });
    await run('ktx2 colour (awaited)', { kind: 'colour', late: false });
    await run('?ktx2=0', { kind: 'colour', query: '?ktx2=0' });
    await run('transcoder blocked', { kind: 'colour', breakTranscoder: true });
    await run('worker blocked', { kind: 'colour', blockWorker: true });
  } finally { await browser.close(); await server.close(); }
  // the same texels through both paths (orientation and channels): mean absolute difference per channel, KTX2 vs PNG, at 5 probes
  const pr = (k) => results[k].probe.flat(), a = pr('ktx2 colour (late)'), b = pr('?ktx2=0');
  const probeDiff = +(a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length).toFixed(1);
  console.error('probe ktx2', JSON.stringify(results['ktx2 colour (late)'].probe), 'png', JSON.stringify(results['?ktx2=0'].probe), 'mean |diff|', probeDiff);
  const report = { sizes, probeDiff, results };
  fs.writeFileSync(path.join(outDir, 'selftest.json'), JSON.stringify(report, null, 1));
  const ok = probeDiff < 12 && Object.values(results).every((r) => r.compilesAfterArrival === 0 && r.status.entries.every((e) => e.state === 'ktx2' || e.state === 'image'));
  console.log(JSON.stringify({ ok, probeDiff, support: results['ktx2 colour (late)'].support, rows: Object.fromEntries(Object.entries(results).map(([k, r]) => [k, { state: r.status.entries[0].state, path: r.status.entries[0].path, gpuKB: r.gpuBytes && +KB(r.gpuBytes), compilesAfterArrival: r.compilesAfterArrival, requests: r.requests, errors: r.errors }])) }, null, 1));
  console.log(`wrote ${path.join(outDir, 'selftest.json')}`);
  process.exit(ok ? 0 : 1);
}

async function distCheck(files, outDir) {
  const http = await import('node:http');
  const dist = path.join(root, 'dist'), SUB = '/some/sub/path/';
  if (!fs.existsSync(path.join(dist, 'index.html'))) throw new Error('no dist/: run npm run build first');
  const probe = { 'probe.ktx2': files['selftest_colour.ktx2'], 'probe.png': files['selftest_colour.png'] };
  let hideBasis = false;
  const srv = http.createServer((req, res) => {
    const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (u === '/frame.html') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(`<!doctype html><style>html,body{margin:0;height:100%}iframe{border:0;width:100%;height:100%}</style><iframe src="${SUB}${req.url.split('?')[1] ? '?' + req.url.split('?')[1] : ''}"></iframe>`); return; }
    if (!u.startsWith(SUB)) { res.writeHead(404); res.end(); return; }
    const rel = u.slice(SUB.length) || 'index.html';
    if (rel.startsWith('assets/peak/') && probe[path.basename(rel)]) { res.writeHead(200, { 'content-type': 'application/octet-stream' }); res.end(probe[path.basename(rel)]); return; }
    if (hideBasis && rel.startsWith('assets/basis/')) { res.writeHead(404); res.end(); return; }
    const file = path.join(dist, rel);
    if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.wasm': 'application/wasm' };
    res.writeHead(200, { 'content-type': T[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${srv.address().port}`;
  const { launch } = await import(path.join(here, 'lib.mjs'));
  const browser = await launch();
  const rows = {};
  const run = async (label, q, { frame = false, noBasis = false } = {}) => {
    hideBasis = noBasis;
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    const r = { consoleErrors: [], failed: [], requests: [], bytes: 0 };
    page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver Message/.test(m.text())) r.consoleErrors.push(m.text().slice(0, 200)); });
    page.on('pageerror', (e) => r.consoleErrors.push(String(e).slice(0, 200)));
    page.on('requestfailed', (q2) => r.failed.push(q2.url()));
    page.on('response', (res) => { if (res.status() >= 400) r.failed.push(`${res.url()} ${res.status()}`); });
    const all = new Set(); let lastReq = Date.now();
    page.on('request', (q2) => { lastReq = Date.now(); all.add(q2.url()); if (/assets\/(peak|basis)\/|KTX2Loader/.test(q2.url())) r.requests.push(q2.url().replace(origin + SUB, '')); });
    await page.goto(frame ? `${origin}/frame.html${q}` : `${origin}${SUB}${q}`);
    const f = frame ? await (await page.waitForSelector('iframe')).contentFrame() : page;
    await f.waitForFunction(() => window.__shotReady && window.__game, null, { timeout: 300000, polling: 500 });
    r.status = await f.evaluate(async () => { const P = window.__peakTextures; if (!P) return null; return await Promise.race([P.settled(), new Promise((res) => setTimeout(() => res(P.status()), 20000))]); });
    // the download: every distinct file the page asked for (frames included) once requests have stopped for 3 s, sized from disk
    for (let t = Date.now(); Date.now() - lastReq < 3000 && Date.now() - t < 60000;) await new Promise((res) => setTimeout(res, 500));
    for (const u of all) { const p = new URL(u).pathname; if (!p.startsWith(SUB)) continue; const rel = p.slice(SUB.length) || 'index.html';
      const body = probe[path.basename(rel)] && rel.startsWith('assets/peak/') ? probe[path.basename(rel)] : (fs.existsSync(path.join(dist, rel)) && !(noBasis && rel.startsWith('assets/basis/')) ? fs.readFileSync(path.join(dist, rel)) : null);
      if (body) { r.bytes += body.length; r.gz = (r.gz || 0) + (/\.(png|ktx2|jpe?g|webp)$/.test(rel) ? body.length : zlib.gzipSync(body, { level: 6 }).length); } }
    r.files = all.size; r.downloadMB = +(r.bytes / 2 ** 20).toFixed(2); r.gzipMB = +((r.gz || 0) / 2 ** 20).toFixed(2);
    rows[label] = r; await ctx.close();
    console.error(label, JSON.stringify({ entry: r.status?.entries?.[0], transcoder: r.status?.transcoder, support: r.status?.support, errors: r.consoleErrors.length, failed: r.failed.length, downloadMB: r.downloadMB }));
  };
  try {
    await run('peakpark, no probe', '?map=peakpark');
    await run('probe ktx2', '?map=peakpark&peaktex=probe');
    await run('probe ktx2 late, iframe', '?map=peakpark&peaktex=probe,late', { frame: true });
    await run('probe ?ktx2=0', '?map=peakpark&peaktex=probe&ktx2=0');
    await run('probe, transcoder missing', '?map=peakpark&peaktex=probe', { noBasis: true });
  } finally { await browser.close(); srv.close(); }
  fs.writeFileSync(path.join(outDir, 'dist-selftest.json'), JSON.stringify(rows, null, 1));
  const want = { 'peakpark, no probe': null, 'probe ktx2': 'ktx2', 'probe ktx2 late, iframe': 'ktx2', 'probe ?ktx2=0': 'image', 'probe, transcoder missing': 'image' };
  const ok = Object.entries(want).every(([k, st]) => { const r = rows[k]; const e = r.status?.entries?.[0]; const fails = r.failed.filter((u) => !(k.includes('missing') && /assets\/basis\//.test(u)));
    return (st ? e?.state === st : !e) && !fails.length && !r.consoleErrors.filter((c) => !(k.includes('missing') && /404/.test(c))).length; });
  console.log(JSON.stringify({ ok, rows: Object.fromEntries(Object.entries(rows).map(([k, r]) => [k, { state: r.status?.entries?.[0]?.state || null, path: r.status?.entries?.[0]?.path || null, transcoder: r.status?.transcoder, requests: r.requests, files: r.files, downloadMB: r.downloadMB, gzipMB: r.gzipMB, consoleErrors: r.consoleErrors, failed: r.failed }])) }, null, 1));
  process.exit(ok ? 0 : 1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  (flag('selftest') ? selftest() : cli()).catch((e) => { console.error(e); process.exit(1); });
}
