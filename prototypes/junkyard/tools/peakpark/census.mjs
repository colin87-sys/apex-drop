// PEAK PARK AAA overhaul (PLAN.md 3.6, 3.7 steps 2-3): the census along the Peak line, as a phone: 390 x 844 at scale 1, 4x CPU throttle (Chrome DevTools),
// the game's own autopilot on `line=peak` from the hub to the Peak Park lift gate, 60 frames a second of game time (?drive=1), `every`th frame and the one
// before it drawn. Also covers what tools/threelines/memory.mjs measured (load time, heap, process RSS) with a GL-level ledger instead of three.js's view.
//   node tools/peakpark/census.mjs --out census.json [--root <game dir>] [--q "look=old"] [--tier medium] [--throttle 4] [--every 6] [--max 12000] [--check]
// Per drawn frame: draw calls and triangles (renderer.info), programs, shader compiles after the start, upload bytes (bufferData, bufferSubData,
// tex(Sub)Image*, texStorage*); per frame: main-thread milliseconds of window.__tick(1) (the whole frame's JavaScript: simulation, logic, streaming,
// three.js submission). The ledger wraps the WebGL2 context: texImage2D / texImage3D / texStorage2D / texStorage3D / compressedTexImage2D /
// generateMipmap / renderbufferStorage(Multisample) / bufferData, minus deletes, so it counts every texture, render target and buffer live on the GPU.
// Compressed formats (KTX2 transcodes: ETC1/ETC2/EAC, S3TC, RGTC, BPTC, ASTC, PVRTC) count at their block size (0.5 or 1 B/texel for 4x4 blocks), not 4 B/texel.
// Headless Chromium renders with SwiftShader (no GPU): times are relative guards only; counts and bytes are exact.
// --check compares with tools/peakpark/perf-budget.json (PLAN.md 3.6 caps for the tier) and exits 1 when a line is over.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => (process.argv.includes(`--${k}`) ? process.argv[process.argv.indexOf(`--${k}`) + 1] : d);
const root = path.resolve(arg('root', path.join(here, '../..'))), outFile = arg('out', null), extra = arg('q', ''), tier = arg('tier', 'medium');
const throttle = Number(arg('throttle', 4)), every = Number(arg('every', 6)), maxFrames = Number(arg('max', 12000)), port = Number(arg('port', 5209));
const worker = arg('tileworker', '1'), check = process.argv.includes('--check');
const { startServer, launch, SEED, blobShim } = await import(path.join(here, 'lib.mjs'));
const t0 = Date.now();
const log = (...a) => console.error(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);
async function step(name, ms, p) { let tm; const to = new Promise((_, rej) => { tm = setTimeout(() => rej(new Error(`census: "${name}" timed out after ${ms / 1000} s`)), ms); }); try { return await Promise.race([p, to]); } finally { clearTimeout(tm); } }
const rssMB = (pid) => { try { const m = /VmRSS:\s+(\d+)/.exec(fs.readFileSync(`/proc/${pid}/status`, 'utf8')); return m ? +(m[1] / 1024).toFixed(1) : 0; } catch { return 0; } };

// ---- in the page, before any script: the GL counters and the ledger ----
function instrument() {
  const C = window.__gl = { n: {}, bytes: {}, compiles: 0 };
  const LG = window.__ledger = { tex: new Map(), rb: new Map(), buf: new Map(), peakTex: 0, peakAll: 0 };
  const P = WebGL2RenderingContext.prototype;
  const E = { TEXTURE_2D: 0x0DE1, CUBE: 0x8513, ARRAY: 0x8C1A, T3D: 0x806F };
  const state = new WeakMap(); // per context: { unit, bound: { 'unit:target': tex }, rb, buf: { target: buffer } }
  const S = (gl) => { let s = state.get(gl); if (!s) state.set(gl, (s = { unit: 0, bound: {}, rb: null, buf: {} })); return s; };
  const bindOf = (t) => (t >= 0x8515 && t <= 0x851A ? E.CUBE : t);
  const UB = 0x1401, US = 0x1403, UI = 0x1405, F = 0x1406, HF = 0x140B, US565 = 0x8363, US4444 = 0x8033, US5551 = 0x8034, UI248 = 0x84FA;
  const SIZED = { 0x8058: 4, 0x8051: 3, 0x8229: 1, 0x822B: 2, 0x881A: 8, 0x8814: 16, 0x822D: 2, 0x822E: 4, 0x822F: 4, 0x8230: 8, 0x881B: 6, 0x8815: 12, 0x81A5: 2, 0x81A6: 4, 0x8CAC: 4,
    0x88F0: 4, 0x8CAD: 8, 0x8C43: 4, 0x8C41: 3, 0x8D62: 2, 0x8056: 2, 0x8057: 2, 0x8059: 4, 0x8C3A: 4, 0x8C3D: 4, 0x8D8E: 4, 0x8D7C: 4, 0x8231: 1, 0x8232: 1, 0x8233: 2, 0x8234: 2, 0x8235: 4, 0x8236: 4,
    0x8237: 2, 0x8238: 2, 0x8239: 4, 0x823A: 4, 0x823B: 8, 0x823C: 8, 0x8D7E: 16, 0x8D70: 16 };
  const CH = { 0x1908: 4, 0x1907: 3, 0x1903: 1, 0x8227: 2, 0x1909: 1, 0x190A: 2, 0x1906: 1, 0x1902: 1, 0x84F9: 1, 0x8D99: 4, 0x8D98: 3, 0x8D94: 1, 0x8228: 2 };
  const TB = { [UB]: 1, 0x1400: 1, [US]: 2, 0x1402: 2, [UI]: 4, 0x1404: 4, [F]: 4, [HF]: 2, 0x8D61: 2 };
  const bpp = (ifmt, format, type) => {
    if (SIZED[ifmt]) return SIZED[ifmt];
    if (type === US565 || type === US4444 || type === US5551) return 2;
    if (type === UI248) return 4;
    return (CH[ifmt] || CH[format] || 4) * (TB[type] || 1);
  };
  // compressed internal formats (KTX2 transcodes, uploaded through texStorage2D + compressedTexSubImage2D): [block w, block h, bytes per block].
  // Without this they fell through to 4 B/texel. S3TC / RGTC / BPTC / ETC1 / ETC2 / EAC / ASTC (both colour spaces) / PVRTC.
  const BLK = {};
  for (const f of [0x83F0, 0x83F1, 0x8C4C, 0x8C4D, 0x8DBB, 0x8DBC, 0x8D64, 0x9274, 0x9275, 0x9276, 0x9277, 0x9270, 0x9271]) BLK[f] = [4, 4, 8];
  for (const f of [0x83F2, 0x83F3, 0x8C4E, 0x8C4F, 0x8DBD, 0x8DBE, 0x8E8C, 0x8E8D, 0x8E8E, 0x8E8F, 0x9278, 0x9279, 0x9272, 0x9273]) BLK[f] = [4, 4, 16];
  [[4, 4], [5, 4], [5, 5], [6, 5], [6, 6], [8, 5], [8, 6], [8, 8], [10, 5], [10, 6], [10, 8], [10, 10], [12, 10], [12, 12]]
    .forEach(([bw, bh], i) => { BLK[0x93B0 + i] = [bw, bh, 16]; BLK[0x93D0 + i] = [bw, bh, 16]; });
  BLK[0x8C00] = [4, 4, 8]; BLK[0x8C02] = [4, 4, 8]; BLK[0x8C01] = [8, 4, 8]; BLK[0x8C03] = [8, 4, 8];
  window.__ledgerCompressed = BLK;
  /** bytes of one w x h x d image in internal format ifmt (block-rounded for compressed formats) */
  const imgBytes = (ifmt, w, h, d = 1, format, type) => {
    const k = BLK[ifmt];
    return k ? Math.ceil(w / k[0]) * Math.ceil(h / k[1]) * k[2] * d : w * h * d * bpp(ifmt, format, type);
  };
  const mipBytes = (ifmt, w, h, d, levels, arrayLayers = false) => {
    let s = 0;
    for (let l = 0; l < levels; l++) s += imgBytes(ifmt, Math.max(1, w >> l), Math.max(1, h >> l), arrayLayers ? d : Math.max(1, d >> l));
    return s;
  };
  const total = (m) => { let s = 0; for (const v of m.values()) s += typeof v === 'number' ? v : v.bytes; return s; };
  const peaks = () => { const t = total(LG.tex) + total(LG.rb); LG.peakTex = Math.max(LG.peakTex, t); LG.peakAll = Math.max(LG.peakAll, t + total(LG.buf)); };
  const texRec = (gl, target) => { const s = S(gl); const tex = s.bound[`${s.unit}:${bindOf(target)}`]; if (!tex) return null; let r = LG.tex.get(tex); if (!r) LG.tex.set(tex, (r = { bytes: 0, levels: {}, w: 0, h: 0, d: 1, fmt: 0, label: '' })); return r; };
  const setLevel = (r, key, bytes, w, h, d, fmt) => { r.levels[key] = bytes; r.bytes = Object.values(r.levels).reduce((a, b) => a + b, 0); if (key.endsWith(':0') || key === 'storage') { r.w = w; r.h = h; r.d = d; r.fmt = fmt; } };
  const wrap = (name, f) => { const o = P[name]; if (!o) return; P[name] = function (...a) { const r = o.apply(this, a); try { f.call(this, a, r); } catch (e) { /* the ledger never breaks the page */ } return r; }; };
  const count = (name, n = 1, bytes = 0) => { C.n[name] = (C.n[name] || 0) + n; if (bytes) C.bytes[name] = (C.bytes[name] || 0) + bytes; };
  wrap('activeTexture', function (a) { S(this).unit = a[0] - 0x84C0; });
  wrap('bindTexture', function (a) { S(this).bound[`${S(this).unit}:${a[0]}`] = a[1]; });
  wrap('deleteTexture', function (a) { LG.tex.delete(a[0]); });
  wrap('texImage2D', function (a) {
    let w, h, ifmt = a[2], format, type, src;
    if (a.length >= 8) { w = a[3]; h = a[4]; format = a[6]; type = a[7]; src = a[8]; } else { format = a[3]; type = a[4]; src = a[5]; w = src?.videoWidth || src?.naturalWidth || src?.width || 0; h = src?.videoHeight || src?.naturalHeight || src?.height || 0; }
    const b = w * h * bpp(ifmt, format, type); count('texImage2D', 1, src ? b : 0);
    const r = texRec(this, a[0]); if (r) { setLevel(r, `${a[0]}:${a[1]}`, b, w, h, 1, ifmt); peaks(); }
  });
  wrap('texImage3D', function (a) { const b = a[3] * a[4] * a[5] * bpp(a[2], a[7], a[8]); count('texImage3D', 1, a[9] ? b : 0); const r = texRec(this, a[0]); if (r) { setLevel(r, `${a[0]}:${a[1]}`, b, a[3], a[4], a[5], a[2]); peaks(); } });
  wrap('texStorage2D', function (a) { const r = texRec(this, a[0]); const b = mipBytes(a[2], a[3], a[4], 1, a[1]) * (a[0] === E.CUBE ? 6 : 1); if (r) { r.levels = {}; setLevel(r, 'storage', b, a[3], a[4], 1, a[2]); peaks(); } });
  wrap('texStorage3D', function (a) { const r = texRec(this, a[0]); const b = mipBytes(a[2], a[3], a[4], a[5], a[1], a[0] !== E.T3D); if (r) { r.levels = {}; setLevel(r, 'storage', b, a[3], a[4], a[5], a[2]); peaks(); } });
  wrap('compressedTexImage2D', function (a) { const d = a[6]; const b = typeof d === 'number' ? d : (d?.byteLength || 0); count('compressedTexImage2D', 1, b); const r = texRec(this, a[0]); if (r) { setLevel(r, `${a[0]}:${a[1]}`, b, a[3], a[4], 1, a[2]); peaks(); } });
  wrap('generateMipmap', function (a) { const r = texRec(this, a[0]); if (r && r.levels && !r.levels.storage) { const l0 = Object.entries(r.levels).filter(([k]) => k.endsWith(':0')).reduce((s, [, v]) => s + v, 0); r.levels['mips'] = Math.round(l0 / 3); r.bytes = Object.values(r.levels).reduce((x, y) => x + y, 0); peaks(); } });
  wrap('texSubImage2D', function (a) { const s = a[a.length - 1]; count('texSubImage2D', 1, s && s.byteLength ? s.byteLength : (a.length >= 9 ? a[4] * a[5] * bpp(0, a[6], a[7]) : 0)); });
  wrap('bindRenderbuffer', function (a) { S(this).rb = a[1]; });
  wrap('deleteRenderbuffer', function (a) { LG.rb.delete(a[0]); });
  wrap('renderbufferStorage', function (a) { const rb = S(this).rb; if (rb) { LG.rb.set(rb, { bytes: a[2] * a[3] * bpp(a[1]), w: a[2], h: a[3], fmt: a[1], samples: 1 }); peaks(); } });
  wrap('renderbufferStorageMultisample', function (a) { const rb = S(this).rb; if (rb) { LG.rb.set(rb, { bytes: a[3] * a[4] * bpp(a[2]) * Math.max(1, a[1]), w: a[3], h: a[4], fmt: a[2], samples: a[1] }); peaks(); } });
  wrap('bindBuffer', function (a) { S(this).buf[a[0]] = a[1]; });
  wrap('deleteBuffer', function (a) { LG.buf.delete(a[0]); });
  wrap('bufferData', function (a) { const b = typeof a[1] === 'number' ? a[1] : (a[1]?.byteLength || 0); count('bufferData', 1, b); const buf = S(this).buf[a[0]]; if (buf) { LG.buf.set(buf, b); peaks(); } });
  wrap('bufferSubData', function (a) { count('bufferSubData', 1, a.length >= 5 && a[2].BYTES_PER_ELEMENT ? a[4] * a[2].BYTES_PER_ELEMENT : (a[2]?.byteLength || 0)); });
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'useProgram', 'bindFramebuffer']) wrap(k, () => count(k));
  wrap('compileShader', () => { C.compiles++; });
  window.__ledgerNow = () => {
    const MB = (b) => +(b / 2 ** 20).toFixed(2);
    const tex = [...LG.tex.values()], rb = [...LG.rb.values()];
    const texB = tex.reduce((s, r) => s + r.bytes, 0), rbB = rb.reduce((s, r) => s + r.bytes, 0), bufB = [...LG.buf.values()].reduce((s, v) => s + v, 0);
    const cv = document.getElementById('game'); const fb = cv ? cv.width * cv.height * 8 * 5 : 0; // the default framebuffer: colour + depth/stencil, 4x MSAA plus the resolve (estimate)
    const top = [...tex.map((r) => ({ kind: 'tex', ...r })), ...rb.map((r) => ({ kind: 'rb', ...r }))].sort((a, b) => b.bytes - a.bytes).slice(0, 20)
      .map((r) => `${r.kind} ${r.w}x${r.h}${r.d > 1 ? 'x' + r.d : ''} fmt 0x${(r.fmt || 0).toString(16)}${r.samples > 1 ? ' msaa' + r.samples : ''}: ${MB(r.bytes)} MB`);
    const cmp = tex.filter((r) => BLK[r.fmt]), cmpB = cmp.reduce((s, r) => s + r.bytes, 0);
    return { texMB: MB(texB), compressedTexMB: MB(cmpB), compressedTextures: cmp.length, rtMB: MB(rbB), texRtMB: MB(texB + rbB), bufMB: MB(bufB), textures: tex.length, renderbuffers: rb.length, buffers: LG.buf.size, peakTexRtMB: MB(LG.peakTex), peakAllMB: MB(LG.peakAll), defaultFbMB: MB(fb), top };
  };
}

const server = await step('vite', 90000, startServer(root, port));
const browser = await step('chromium', 60000, launch());
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const shimmed = await blobShim(ctx);
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error' && !/vibrate|AudioContext/i.test(m.text())) errors.push(m.text().slice(0, 300)); });
await page.addInitScript(SEED);
await page.addInitScript(instrument);
const cdp = await ctx.newCDPSession(page);
await cdp.send('Performance.enable');
if (throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
const q = `?map=peakpark&line=peak&t=0.01&drive=1&tier=${tier}&hud=0&adapt=0&tileworker=${worker}${extra ? '&' + extra : ''}`;
log(`loading ${q} (throttle ${throttle}x)`);
const tLoad = Date.now();
await step('page load', 120000, page.goto(`http://127.0.0.1:${port}/${q}`));
await step('game ready', 900000, page.waitForFunction(() => window.__shotReady && window.__game && window.__tick, null, { timeout: 0, polling: 250 }));
const loadMs = Date.now() - tLoad;
const bcdp = await browser.newBrowserCDPSession();
const procs = async () => { const { processInfo } = await bcdp.send('SystemInfo.getProcessInfo'); const r = {}; for (const p of processInfo) if (p.type === 'renderer' || p.type === 'GPU') r[p.type] = (r[p.type] || 0) + rssMB(p.id); return { rendererRssMB: +(r.renderer || 0).toFixed(1), gpuRssMB: +(r.GPU || 0).toFixed(1) }; };
const heap = async () => { await cdp.send('HeapProfiler.collectGarbage'); const u = await cdp.send('Runtime.getHeapUsage'); return { heapMB: +(u.usedSize / 2 ** 20).toFixed(1) }; };
// the renderer, through fx.update's options (main.js does not expose it)
await page.evaluate(() => { const g = window.__game, fu = g.fx.update; g.fx.update = function (dt, r, o) { if (o && o.renderer) window.__R = o.renderer; return fu.apply(this, arguments); }; });
await page.evaluate(() => window.__tick(3, { render: true }));
const start = { loadMs, warmMs: await page.evaluate(() => Math.round(window.__warmMs || 0)), ...(await heap()), ...(await procs()), ledger: await page.evaluate(() => window.__ledgerNow()), compiles: await page.evaluate(() => window.__gl.compiles) };
log(`ready in ${loadMs} ms; tex+rt ${start.ledger.texRtMB} MB, buffers ${start.ledger.bufMB} MB, heap ${start.heapMB} MB`);

const GATE = [-530.55, -1287.26];
const samples = [], frameMs = [], drawnMs = [];
let frames = 0, done = false, nextLog = 1200;
while (!done) {
  const part = await step(`frames ${frames}`, 600000, page.evaluate(({ every, GATE }) => {
    const C = window.__gl, g = window.__game, out = [], ms = [];
    for (let k = 0; k < 10; k++) {
      for (let i = 0; i < every; i++) {
        const last = i === every - 1;
        if (last) { C.n = {}; C.bytes = {}; }
        const s = performance.now(); const j = window.__tick(1, { render: i >= every - 2 }); const el = performance.now() - s;
        ms.push([+el.toFixed(2), i >= every - 2 ? 1 : 0]);
        if (last) {
          const r = g.rider, R = window.__R;
          out.push({ x: +r.x.toFixed(1), z: +r.z.toFixed(1), mode: r.mode, calls: j.calls, tris: j.triangles, snow: j.snow?.tris || 0, prog: R ? R.info.programs.length : 0, compiles: C.compiles,
            up: (C.bytes.bufferData || 0) + (C.bytes.bufferSubData || 0) + (C.bytes.texImage2D || 0) + (C.bytes.texSubImage2D || 0) + (C.bytes.texImage3D || 0) + (C.bytes.compressedTexImage2D || 0),
            parts: g.fx.count(), finished: !!r.run?.finished });
        }
      }
      const r = g.rider; if (Math.hypot(r.x - GATE[0], r.z - GATE[1]) < 40 || r.run?.finished) return { out, ms, done: true };
    }
    return { out, ms, done: false };
  }, { every, GATE }));
  samples.push(...part.out); for (const [m, d] of part.ms) { frameMs.push(m); if (d) drawnMs.push(m); }
  frames += part.ms.length; done = part.done || frames >= maxFrames;
  if (frames >= nextLog) { nextLog += 1200; const l = samples[samples.length - 1]; log(`${frames} frames: (${l.x}, ${l.z}) ${l.mode}, ${l.calls} dc, ${(l.tris / 1000).toFixed(0)}k tri, ${l.prog} programs`); }
}
const end = { ...(await heap()), ...(await procs()), ledger: await page.evaluate(() => window.__ledgerNow()) };
const glCounts = await page.evaluate(() => window.__gl.compiles);
await browser.close(); await server.close();

const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0; };
const lastS = samples[samples.length - 1] || {};
const measured = {
  callsMedian: pct(samples.map((s) => s.calls), 0.5), callsWorst: Math.max(...samples.map((s) => s.calls)),
  trisMedian: pct(samples.map((s) => s.tris), 0.5), trisWorst: Math.max(...samples.map((s) => s.tris)), snowTrisWorst: Math.max(...samples.map((s) => s.snow)),
  programsEnd: lastS.prog, compilesAfterStart: glCounts - start.compiles,
  uploadKBMedian: +(pct(samples.map((s) => s.up), 0.5) / 1024).toFixed(1), uploadKBp95: +(pct(samples.map((s) => s.up), 0.95) / 1024).toFixed(1), uploadKBMax: +(Math.max(...samples.map((s) => s.up)) / 1024).toFixed(1),
  cpuMs: { p50: pct(frameMs, 0.5), p95: pct(frameMs, 0.95), max: Math.max(...frameMs) }, cpuDrawnMs: { p50: pct(drawnMs, 0.5), p95: pct(drawnMs, 0.95), max: Math.max(...drawnMs) },
  texRtMB: end.ledger.texRtMB, texMB: end.ledger.texMB, compressedTexMB: end.ledger.compressedTexMB, peakTexRtMB: end.ledger.peakTexRtMB, bufMB: end.ledger.bufMB, peakAllMB: end.ledger.peakAllMB,
  loadMs, heapStartMB: start.heapMB, heapEndMB: end.heapMB, rendererRssMB: end.rendererRssMB, gpuRssMB: end.gpuRssMB,
  maxParticles: Math.max(...samples.map((s) => s.parts)),
};
const result = { root, query: q, throttle, every, frames, reachedGate: done && frames < maxFrames, blobShimPatched: shimmed(), measured, start, end, errors: errors.slice(0, 20),
  samples: samples.map((s) => [s.x, s.z, s.mode, s.calls, s.tris, s.prog, s.up]) };
let fails = 0;
if (check) {
  const B = JSON.parse(fs.readFileSync(arg('budget', path.join(here, 'perf-budget.json')), 'utf8')).tiers[tier] || {};
  console.log('budget line'.padEnd(24) + 'measured'.padStart(12) + 'cap'.padStart(10));
  for (const [k, cap] of Object.entries(B)) { const v = measured[k]; if (v === undefined) continue; const over = v > cap; if (over) fails++; console.log(`${over ? 'OVER ' : '     '}${k.padEnd(19)}${String(v).padStart(12)}${String(cap).padStart(10)}`); }
  result.check = { tier, fails };
}
if (outFile) { fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true }); fs.writeFileSync(outFile, JSON.stringify(result, null, 1)); log('wrote', outFile); }
console.log(JSON.stringify({ frames, reachedGate: result.reachedGate, ...measured, errors: errors.length }, null, 1));
process.exit(check && fails ? 1 : 0);
