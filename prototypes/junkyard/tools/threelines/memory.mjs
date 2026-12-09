// Memory and load of a map at iPhone size (Map split and streaming plan, step 0). Serves the production build (dist/, `npx vite build` first) and opens
// each map in headless Chromium as an iPhone 13 (390 x 844, scale 3, touch). Per map: the time from navigation to the first playable frame
// (window.__shotReady), the JavaScript heap after a forced garbage collection, and the GPU memory the scene holds (every geometry's buffers and every
// texture, counted from three.js; the snow tiles drop their arrays once uploaded, so their bytes are counted from the attribute's count and type).
// With --ride the rider is moved along the map's guide lines and the same numbers are taken every 100 m (to see what streaming loads and unloads).
// Headless Chromium renders on the CPU (SwiftShader) and runs on a desktop CPU: the load times compare maps and builds, they are not an iPhone's.
//   node tools/threelines/memory.mjs --maps threelines,peakpark,mapleprtrov [--throttle 4] [--ride] [--runs 2] [--out file.json]
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url)), dist = path.join(here, '../../dist');
const arg = (n, d) => (process.argv.includes(`--${n}`) ? process.argv[process.argv.indexOf(`--${n}`) + 1] : d);
const maps = arg('maps', 'threelines').split(','), throttle = Number(arg('throttle', 1)), runs = Number(arg('runs', 1)), ride = process.argv.includes('--ride');
const extra = arg('query', '');
const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.txt': 'text/plain', '.png': 'image/png', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
let bytesServed = 0;
const server = http.createServer((q, s) => {
  const f = path.join(dist, decodeURIComponent(q.url.split('?')[0].split('#')[0]).replace(/^\/$/, '/index.html'));
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  const b = fs.readFileSync(f); bytesServed += b.length;
  s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); s.end(b);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;
const launch = () => chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
// the resident memory of the page's renderer process and of the GPU process (SwiftShader keeps the GPU buffers there), from /proc (Linux)
const rssMB = (pid) => { try { const m = /VmRSS:\s+(\d+)/.exec(fs.readFileSync(`/proc/${pid}/status`, 'utf8')); return m ? +(m[1] / 1024).toFixed(1) : 0; } catch { return 0; } };

// in the page: the GPU bytes the scene holds (geometries, textures), counted once per object
const gpuBytes = () => {
  const geos = new Set(), texs = new Set(); let geo = 0, tex = 0, meshes = 0, visible = 0;
  const attrBytes = (a) => (a ? (a.count * a.itemSize * (a.array ? a.array.BYTES_PER_ELEMENT : 4)) : 0);
  window.__scene.traverse((o) => {
    if (o.isMesh || o.isLine || o.isPoints) {
      meshes++; if (o.visible) visible++;
      const g = o.geometry;
      if (g && !geos.has(g)) { geos.add(g); for (const a of Object.values(g.attributes)) geo += attrBytes(a); if (g.index) geo += g.index.count * (g.index.array ? g.index.array.BYTES_PER_ELEMENT : 4); }
      if (o.isInstancedMesh) geo += o.count * 64;
      for (const m of [].concat(o.material || [])) for (const v of Object.values(m)) if (v && v.isTexture && !texs.has(v)) {
        texs.add(v); const im = v.image; const w = im?.width || 0, h = im?.height || 0;
        tex += w * h * 4 * (v.generateMipmaps !== false ? 1.33 : 1);
      }
    }
  });
  // by group: the scene's top-level children (and a mesh's name prefix up to ':'), the biggest first
  const by = {};
  for (const top of window.__scene.children) top.traverse((o) => { if (!o.geometry) return; const k = `${top.name || top.type}/${String(o.name || '').split(':')[0]}`; let b = 0; for (const a of Object.values(o.geometry.attributes)) b += attrBytes(a); if (o.geometry.index) b += o.geometry.index.count * 4; const e = by[k] ||= { mb: 0, n: 0, cpu: 0 }; e.mb += b / 2 ** 20; e.n++; if (Object.values(o.geometry.attributes).some((a) => a.array)) e.cpu += b / 2 ** 20; });
  const groups = Object.entries(by).sort((a, b) => b[1].mb - a[1].mb).slice(0, 200).map(([k, v]) => `${k}: ${v.mb.toFixed(1)} MB (${v.n}, ${v.cpu.toFixed(1)} on the CPU too)`);
  return { groups, geoMB: +(geo / 2 ** 20).toFixed(1), texMB: +(tex / 2 ** 20).toFixed(1), geometries: geos.size, textures: texs.size, meshes, visible };
};

async function measure(map) {
  const browser = await launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('crash', () => console.error('PAGE CRASHED')); page.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text().slice(0, 200)); });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Performance.enable');
  if (throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  bytesServed = 0;
  const t0 = Date.now();
  await page.goto(`${base}?map=${map}&stats=1${ride ? '&drive=1&t=0.01' : ''}${extra ? '&' + extra : ''}#map-${map}`);
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 600000, polling: 100 });
  const loadMs = Date.now() - t0;
  if (throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const bcdp = await browser.newBrowserCDPSession();
  const procs = async () => { const { processInfo } = await bcdp.send('SystemInfo.getProcessInfo'); const r = {}; for (const p of processInfo) if (p.type === 'renderer' || p.type === 'GPU') r[p.type] = (r[p.type] || 0) + rssMB(p.id); return { rendererRssMB: +(r.renderer || 0).toFixed(1), gpuRssMB: +(r.GPU || 0).toFixed(1) }; };
  const heap = async () => { await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage'); const u = await cdp.send('Runtime.getHeapUsage'); return { heapMB: +(u.usedSize / 2 ** 20).toFixed(1), buffersMB: +((u.backingStorageSize || 0) / 2 ** 20).toFixed(1) }; };
  const snap = async () => ({ ...(await heap()), ...(await procs()), ...(await page.evaluate(gpuBytes)), stream: await page.evaluate(() => { const p = window.__scene.userData.propStream?.stats; return p ? { cells: p.cells, main: p.main, ink: p.ink, pieces: p.pieces, mb: +p.mb.toFixed(1) } : null; }) });
  if (arg('shots')) { fs.mkdirSync(arg('shots'), { recursive: true }); await page.screenshot({ path: path.join(arg('shots'), `${map}.png`) }); }
  const at = await snap();
  const out = { map, loadMs, downloadedMB: +(bytesServed / 2 ** 20).toFixed(1), warmMs: await page.evaluate(() => Math.round(window.__warmMs || 0)), ...at, errors };
  if (ride) {
    // the autopilot rides the map's main line (?drive=1: the tool runs the frames, 60 a second of game time); a snapshot every 5 s of riding, with the
    // longest frame's JavaScript time and the longest scenery build slice in between
    out.ride = [];
    for (let k = 0; k < Number(arg('snaps', 40)); k++) {
      const part = await page.evaluate(() => { let work = 0, slice = 0; for (let i = 0; i < 300; i++) { const j = window.__tick(1); work = Math.max(work, j.workMs || 0); slice = Math.max(slice, window.__scene.userData.propStream?.stats.sliceLast || 0); } const r = window.__jj.rider; const ps = window.__scene.userData.propStream?.stats; return { x: Math.round(r.x), z: Math.round(r.z), workMax: +work.toFixed(1), sliceMax: +slice.toFixed(1), stream: ps ? { main: ps.main, ink: ps.ink, pieces: ps.pieces, mb: +ps.mb.toFixed(1), built: ps.built, dropped: ps.dropped } : null }; });
      const sn = await snap(); delete sn.groups;
      out.ride.push({ t: (k + 1) * 5, ...part, ...sn });
      console.error(JSON.stringify(out.ride[out.ride.length - 1]));
    }
  }
  await browser.close();
  return out;
}
const results = [];
for (const m of maps) for (let r = 0; r < runs; r++) { const x = await measure(m); results.push(x); console.log(JSON.stringify({ ...x, ride: x.ride ? `${x.ride.length} points` : undefined })); }
if (arg('out')) fs.writeFileSync(arg('out'), JSON.stringify(results, null, 1));
server.close();
