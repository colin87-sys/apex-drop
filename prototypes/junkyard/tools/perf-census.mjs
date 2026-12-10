// Performance census and ratchet (junkyard-proto/v2-perf2/FABLE-PERF-PLAN.md, stage 0). One autopilot line from
// the summit, as the phone tier (844 x 390 at scale 1: the counts do not depend on the resolution), 60 frames a
// second of game time with the last two of every 6 frames rendered. Per zone it reports draw calls and triangles (median and worst),
// snow triangles, the CPU split per frame (simulation, animation, effects, HUD, camera, streaming, track pass,
// three.js draw), the main thread's tile building, the WebGL uploads of one fully counted frame per sample
// (bufferSubData and bufferData bytes, framebuffer binds), shader compiles after the start, DOM mutation records
// and heap growth per frame.
//
//   node tools/perf-census.mjs --line main [--check] [--out dir] [--port N] [--every 6] [--to pz] [--dt s]
//
// --dt: the game time of each frame (s; default 1/60, as before). --dt 0.033333 rides the line at 30 frames a second
// (animation port B0, PLAN_REV.md 6.10): the counts per frame stay comparable, the CPU split's "anim" share is the one
// to watch.
//
// --check exits 1 when a line of tools/perf-budget.json is over (the ratchet: each perf stage lowers its own line).
// Times here are a software renderer on a shared CPU: read them as relative sizes. Counts are exact.
import { createRequire } from 'node:module';
import { createServer } from 'vite';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
const arg = (n, d) => (process.argv.includes(`--${n}`) ? process.argv[process.argv.indexOf(`--${n}`) + 1] : d);
const line = arg('line', 'main'), port = Number(arg('port', 5196)), every = Number(arg('every', 6)), to = Number(arg('to', 2289));
const dt = Number(arg('dt', 1 / 60));
const outName = Math.abs(dt - 1 / 60) < 1e-6 ? `census-${line}.json` : `census-${line}-dt${+dt.toFixed(6)}.json`;
const out = arg('out', null), check = process.argv.includes('--check'), extra = arg('q', '');
const budgetFile = arg('budget', path.join(here, 'perf-budget.json'));
const { ZONES } = await import('../src/park/layout.js');
const zoneOf = (x, z) => (ZONES.find((q) => x >= q.px[0] && x < q.px[1] && z >= q.pz[0] && z < q.pz[1]) || { name: 'OUTSIDE' }).name;
const GARDEN = ZONES.find((q) => /garden/i.test(q.name));
const inGarden = (x, z) => GARDEN && x >= GARDEN.px[0] && x < GARDEN.px[1] && z >= GARDEN.pz[0] && z < GARDEN.pz[1];

const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);
/** Every wait has its own timeout and names its step, so a slow run and a hung run do not look the same. */
async function step(name, ms, p) {
  let timer;
  const to = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`perf-census: step "${name}" timed out after ${ms / 1000} s`)), ms); });
  try { return await Promise.race([p, to]); } finally { clearTimeout(timer); }
}

const server = await step('vite', 60000, createServer({ configFile: path.join(root, 'vite.config.js'), root, server: { port, strictPort: true, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' }));
await step('vite listen', 60000, server.listen());
const browser = await step('chromium', 60000, chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] }));
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
// WebGL counters, installed before the page loads
await page.addInitScript(() => {
  const C = window.__gl = { n: {}, bytes: {}, compiles: 0, on: true };
  const P = WebGL2RenderingContext.prototype;
  const bl = (v) => (v && v.byteLength) || (typeof v === 'number' ? v : 0);
  const count = (name, sizeOf) => {
    const f = P[name]; if (!f) return;
    P[name] = function (...a) { C.n[name] = (C.n[name] || 0) + 1; if (sizeOf) { const b = sizeOf(a); if (b) C.bytes[name] = (C.bytes[name] || 0) + b; } return f.apply(this, a); };
  };
  count('bufferData', (a) => bl(a[1]));
  count('bufferSubData', (a) => (a.length >= 5 && a[2].BYTES_PER_ELEMENT ? a[4] * a[2].BYTES_PER_ELEMENT : bl(a[2])));
  count('texSubImage2D', (a) => { const s = a[a.length - 1]; return s && s.byteLength ? s.byteLength : 0; });
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'useProgram', 'bindFramebuffer']) count(k);
  const cs = P.compileShader; P.compileShader = function (...a) { C.compiles++; return cs.apply(this, a); };
});
// &tileworker=1: the snow tiles are built in the worker, as for a player (stage 3.2); the samples yield to the event
// loop between them so its results come in
const q = `?start=summit&t=0.01&drive=1&tier=medium&hints=1&tileworker=1&line=${line}${extra}`;
log(`line ${line}: loading http://127.0.0.1:${port}/${q}`);
await step('page load', 60000, page.goto(`http://127.0.0.1:${port}/${q}`));
await step('game ready (window.__shotReady)', 300000, page.waitForFunction(() => window.__shotReady && window.__game && window.__tick, null, { timeout: 0, polling: 500 }));
log('game ready');

// CPU timers: exclusive time per wrapped function (as v2-perf2/tools/measure.mjs)
await step('install timers', 30000, page.evaluate(() => {
  const g = window.__game, ud = window.__scene.userData;
  const T = window.__T = {}; const stack = [];
  const now = () => performance.now();
  const wrap = (obj, key, name) => {
    if (!obj || typeof obj[key] !== 'function') return;
    const f = obj[key];
    obj[key] = function (...a) {
      const nm = typeof name === 'function' ? name.call(this) : name;
      const s = now(); stack.push(0);
      try { return f.apply(this, a); } finally {
        const el = now() - s, child = stack.pop();
        const e = T[nm] || (T[nm] = { ms: 0, n: 0 }); e.ms += el - child; e.n++;
        if (stack.length) stack[stack.length - 1] += el;
      }
    };
  };
  const wrapAll = (obj, name, skip = []) => { if (obj) for (const k of Object.keys(obj)) if (typeof obj[k] === 'function' && !skip.includes(k)) wrap(obj, k, name); };
  wrap(g, 'frame', 'other');
  wrap(g.loop, 'advance', 'sim'); wrap(g.rider, 'step', 'sim'); wrap(g.autopilot, 'input', 'sim');
  wrap(g.score, 'event', 'sim'); wrap(g.score, 'step', 'sim');
  wrap(g.rider, 'landView', 'sim'); wrap(g.rider, 'peakOf', 'sim');
  if (g.tracks) { wrap(g.tracks, 'rider', 'sim'); wrap(g.tracks, 'push', 'sim'); wrap(g.tracks, 'flush', 'tracksPass'); }
  if (g.paint) { wrap(g.paint, 'step', 'sim'); wrap(g.paint, 'event', 'sim'); }
  wrap(g.anim, 'update', 'anim'); wrap(g.anim, 'event', 'anim'); if (g.tails) wrap(g.tails, 'update', 'anim'); wrap(g.view, 'applyPose', 'anim'); wrap(g.view, 'update', 'anim');
  wrap(g.chase, 'update', 'camera');
  wrap(g.fx, 'update', 'fx'); wrap(g.fx, 'event', 'fx'); wrap(g.fx, 'mist', 'fx');
  wrap(g.zoneLook, 'update', 'fx'); if (g.tags) wrap(g.tags, 'update', 'fx'); wrap(g.lipMarker, 'update', 'fx');
  wrapAll(g.sfx, 'audio');
  wrapAll(g.hud, 'hud', ['root']); wrapAll(g.shell, 'hud');
  wrap(ud, 'update', 'stream');
  wrap(ud.nearShadow, 'update', 'stream');
  // tile streaming on the main thread: the whole of terrain.update (building, uploads, eviction), summed per sample
  const tu = ud.terrain.update;
  ud.terrain.update = function (...a) { const s = performance.now(); const r = tu.apply(this, a); window.__tileMs = (window.__tileMs || 0) + performance.now() - s; return r; };
  wrap(ud.terrain, 'update', 'stream');
  // the renderer: through fx.update's options (main.js does not expose it)
  const fu = g.fx.update;
  g.fx.update = function (dt, r, o) {
    if (o && o.renderer && !window.__R) {
      window.__R = o.renderer; wrap(o.renderer, 'render', function () { return this.getRenderTarget() ? 'tracksPass' : 'render'; });
      // look plan L0: the ground-map passes (the track map today, the ground map from L1), by the target's texture name
      const rr = o.renderer.render;
      o.renderer.render = function (...a) { const t = this.getRenderTarget(); if (t && /^(Track|Ground)Map/.test(t.texture.name)) window.__groundPasses = (window.__groundPasses || 0) + 1; return rr.apply(this, a); };
    }
    return fu.apply(this, arguments);
  };
  window.__mo = new MutationObserver(() => {});
  window.__mo.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
}));
await step('first frames', 60000, page.evaluate((dt) => window.__tick(3, { dt, render: true }), dt));
const compilesAtStart = await page.evaluate(() => window.__gl.compiles);

const samples = [];
let frames = 0, nextLog = 600;
for (;;) {
  const part = await step(`frames ${frames} to ${frames + every * 10}`, 180000, page.evaluate(async ({ every, dt }) => {
    const T = window.__T, C = window.__gl, g = window.__game, R = window.__R, outS = [];
    for (let i = 0; i < 10; i++) {
      for (const k in T) { T[k].ms = 0; T[k].n = 0; }
      window.__tileMs = 0;
      const h0 = performance.memory.usedJSHeapSize, sh0 = window.__jj.shadow?.renders || 0;
      // the frame before the counted one is rendered too, so the counted frame's uploads are one frame's, not the
      // dynamic buffers that piled up over the frames that were not drawn
      window.__tick(every - 2, { dt, render: false });
      window.__tick(1, { dt, render: true });
      window.__mo.takeRecords();
      C.n = {}; C.bytes = {}; window.__groundPasses = 0;
      const j = window.__tick(1, { dt, render: true });
      const ground = window.__groundPasses;
      // look plan L0: draw calls of the effects (visible objects named fx:*)
      let fxCalls = 0;
      window.__scene.traverseVisible((o) => { if (o.name && o.name.startsWith('fx:') && (o.isMesh || o.isPoints || o.isLine)) fxCalls++; });
      const dom = window.__mo.takeRecords().length;
      const t = {}; for (const k in T) if (T[k].n) t[k] = T[k].ms;
      const r = g.rider;
      outS.push({ ground, fxCalls, t, tile: window.__tileMs, heap: performance.memory.usedJSHeapSize - h0, n: { ...C.n }, bytes: { ...C.bytes }, dom, calls: j.calls, tris: j.triangles, snow: j.snow?.tris || 0,
        shadowed: (j.shadow?.renders || 0) !== sh0, x: r.x, z: r.z, mode: r.mode, parts: g.fx.count(), prog: R ? R.info.programs.length : 0, geo: R ? R.info.memory.geometries : 0,
        nodes: document.getElementsByTagName('*').length, compiles: C.compiles });
      await new Promise((res) => setTimeout(res, 0));
    }
    return outS;
  }, { every, dt }));
  samples.push(...part);
  frames += every * part.length;
  const last = part[part.length - 1];
  if (frames >= nextLog) { nextLog += 600; log(`${frames} frames, pz ${last.z.toFixed(0)} (${zoneOf(last.x, last.z)}), ${last.calls} dc, ${(last.tris / 1000).toFixed(0)}k tri`); }
  if (last.z >= to || frames > 15000) break;
}
// look plan L0: the rider's triangles (rider:* and tails meshes, visible, as drawn)
const riderTris = await page.evaluate(() => {
  let n = 0;
  window.__scene.traverseVisible((o) => {
    if (!o.isMesh || !o.name || !/^(rider:|tails)/.test(o.name)) return;
    const g = o.geometry, c = g.index ? g.index.count : g.attributes.position.count;
    n += Math.min(c, g.drawRange.count) / 3;
  });
  return Math.round(n);
});
await browser.close(); await server.close();

// ---- the tables ----
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const G = ['sim', 'anim', 'fx', 'hud', 'camera', 'audio', 'stream', 'tracksPass', 'other', 'render'];
const perFrame = (s, g) => (s.t[g] || 0) / (g === 'render' ? 2 : every); // the main pass ran twice per sample
const zones = {};
for (const s of samples) for (const k of [zoneOf(s.x, s.z), '*ALL']) (zones[k] ||= []).push(s);
const rows = {};
for (const [k, ss] of Object.entries(zones)) {
  const cpu = Object.fromEntries(G.map((g) => [g, +med(ss.map((s) => perFrame(s, g))).toFixed(3)]));
  rows[k] = { samples: ss.length, calls: [med(ss.map((s) => s.calls)), Math.max(...ss.map((s) => s.calls))], tris: [med(ss.map((s) => s.tris)), Math.max(...ss.map((s) => s.tris))],
    snowWorst: Math.max(...ss.map((s) => s.snow)), cpu, cpuSum: +Object.values(cpu).reduce((a, b) => a + b, 0).toFixed(3), tileMsMean: +mean(ss.map((s) => s.tile / every)).toFixed(3),
    subKB: +(med(ss.map((s) => s.bytes.bufferSubData || 0)) / 1024).toFixed(1), dataKBmax: +(Math.max(...ss.map((s) => s.bytes.bufferData || 0)) / 1024).toFixed(0),
    fb: med(ss.map((s) => s.n.bindFramebuffer || 0)), dom: med(ss.map((s) => s.dom)), heapKB: +(med(ss.map((s) => s.heap / every)) / 1024).toFixed(0), parts: Math.max(...ss.map((s) => s.parts)) };
}
console.log(`\nline ${line}: ${samples.length} samples (${frames} frames, every ${every}th rendered, dt ${+dt.toFixed(6)} s), errors ${errors.length}`);
console.log('zone'.padEnd(26) + 'n'.padStart(4) + '  dc med/max  ktri med/max  snow k  cpu ms (sim anim fx hud cam stream tracks other draw = sum)          tile  subKB  dataKB  fb  dom  heapKB parts');
for (const [k, r] of Object.entries(rows)) {
  console.log(k.slice(0, 25).padEnd(26) + String(r.samples).padStart(4) + `  ${r.calls[0]}/${r.calls[1]}`.padStart(11) + `  ${(r.tris[0] / 1e3).toFixed(0)}/${(r.tris[1] / 1e3).toFixed(0)}`.padStart(12)
    + String((r.snowWorst / 1e3).toFixed(0)).padStart(8) + '  ' + G.filter((g) => g !== 'audio').map((g) => r.cpu[g].toFixed(2)).join(' ') + ` = ${r.cpuSum.toFixed(2)}`
    + r.tileMsMean.toFixed(2).padStart(7) + String(r.subKB).padStart(7) + String(r.dataKBmax).padStart(8) + String(r.fb).padStart(4) + String(r.dom).padStart(5) + String(r.heapKB).padStart(8) + String(r.parts).padStart(6));
}

// ---- the budget lines ----
const ride = samples.filter((s) => s.mode === 'RIDE'), air = samples.filter((s) => s.mode === 'AIR');
const outsideNoShadow = ride.filter((s) => !inGarden(s.x, s.z) && !s.shadowed);
const lastS = samples[samples.length - 1];
const measured = {
  callsWorst: Math.max(...samples.map((s) => s.calls)),
  trisWorst: Math.max(...samples.map((s) => s.tris)),
  snowTrisWorst: Math.max(...samples.map((s) => s.snow)),
  programsEnd: lastS.prog,
  compilesAfterStart: lastS.compiles - compilesAtStart,
  subDataSnowKB: +(med(ride.map((s) => s.bytes.bufferSubData || 0)) / 1024).toFixed(1),
  subDataAirKB: +(med(air.map((s) => s.bytes.bufferSubData || 0)) / 1024).toFixed(1),
  fbBindsOutsideGarden: med(outsideNoShadow.map((s) => s.n.bindFramebuffer || 0)),
  // look plan L0: ground-map passes in a frame on snow (shadow frames left out), everywhere and outside the garden
  groundPassPerFrame: med(ride.filter((s) => !s.shadowed).map((s) => s.ground)),
  groundPassWorst: Math.max(0, ...ride.filter((s) => !s.shadowed).map((s) => s.ground)),
  groundPassOutsideGarden: med(outsideNoShadow.map((s) => s.ground)),
  riderTris,
  fxCalls: Math.max(...samples.map((s) => s.fxCalls)),
  domMutationsMedian: med(samples.map((s) => s.dom)),
  tileMsMean: +mean(samples.map((s) => s.tile / every)).toFixed(3),
  heapKBPerFrame: +(med(samples.filter((s) => s.heap > 0).map((s) => s.heap / every)) / 1024).toFixed(0),
  domNodes: Math.max(...samples.map((s) => s.nodes)),
};
const budget = JSON.parse(fs.readFileSync(budgetFile, 'utf8')).budgets;
let fails = 0;
console.log('\nbudget line'.padEnd(26) + 'measured'.padStart(12) + 'budget'.padStart(10));
for (const [k, v] of Object.entries(measured)) {
  const b = budget[k];
  const over = b !== undefined && v > b;
  if (over) fails++;
  console.log(`${over ? 'OVER ' : '     '}${k.padEnd(22)}${String(v).padStart(10)}${String(b ?? '-').padStart(10)}`);
}
if (errors.length) { fails++; console.log('page errors:', errors.slice(0, 3).join(' | ')); }
if (out) {
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, outName), JSON.stringify({ line, every, dt, frames, measured, budget, rows, errors,
    samples: samples.map((s) => ({ ground: s.ground, fx: s.fxCalls, x: +s.x.toFixed(1), z: +s.z.toFixed(1), mode: s.mode, calls: s.calls, tris: s.tris, snow: s.snow, sub: s.bytes.bufferSubData || 0, data: s.bytes.bufferData || 0, fb: s.n.bindFramebuffer || 0, dom: s.dom, heap: s.heap, tile: +s.tile.toFixed(2), shadowed: s.shadowed })) }));
  log(`wrote ${path.join(out, outName)}`);
}
log(check ? (fails ? `FAIL: ${fails} line(s) over` : 'PASS') : 'done');
process.exit(check && fails ? 1 : 0);
