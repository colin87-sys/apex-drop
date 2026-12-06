// node tools/visual/load.mjs [--gfx next] [--dist dir] [--keep] [--walk 1] [--out file]
// Streaming and load probe (WS11).
//
// 1. Builds the game into a TEMP directory (never docs/: the repo's vite config writes there), or
//    uses --dist <dir> when given.
// 2. Serves it with `vite preview` and opens /?gfx=<gfx> in headless Chromium (SwiftShader).
// 3. First playable: every request started before the backend's 'apex:first-playable' mark (when
//    the backend has one) AND the network being quiet for 1.5 s with the game object up. Sizes
//    are each response body gzipped (-9) here, so binary assets count at what gzip would send.
// 4. Total: then stages the four temporal shots (pack63 riders, every biome) and opens the lobby,
//    and counts everything fetched in the session. Also reports the whole build output gzipped.
// 5. --walk 1: rides the local rider from s = 5 to the end of the 4th biome at 0.75 m per frame
//    (45 m/s at 60 fps) in shot mode, timing on the main thread, per frame, world.update (terrain
//    / course / kit streaming) and updateLighting (sky, light, vista, biome streaming jobs), and
//    rendering every 8th frame at 640 x 360. SwiftShader makes GPU time meaningless, but these
//    JS durations (decode, geometry build, uploads issued from JS) are real.
// Writes JSON to --out (default /tmp/apex-load.json) and prints a summary.

import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import os from 'node:os';
import path from 'node:path';
import { arg, launch, ROOT, VIEWPORT } from './lib/harness.mjs';
import { TRACK } from '../../src/sim/constants.js';

const gfx = arg('gfx', 'next');
const walk = String(arg('walk', '1')) !== '0';
const outFile = arg('out', '/tmp/apex-load.json');
const MB = (b) => (b / 1048576).toFixed(2) + ' MB';

const { build, preview } = await import('vite');
let dist = arg('dist', '');
let tmp = null;
if (!dist) {
  tmp = mkdtempSync(path.join(os.tmpdir(), 'apex-load-'));
  dist = path.join(tmp, 'dist');
  const docs = path.join(ROOT, 'docs');
  if (path.resolve(dist).startsWith(docs)) throw new Error('refusing to build into docs/');
  await build({ root: ROOT, configFile: path.join(ROOT, 'vite.config.js'), logLevel: 'warn', build: { outDir: dist, emptyOutDir: true } });
}

function walkDir(dir) {
  const out = [];
  for (const e of readdirSync(dir)) {
    const p = path.join(dir, e);
    if (statSync(p).isDirectory()) out.push(...walkDir(p));
    else out.push(p);
  }
  return out;
}
const distFiles = walkDir(dist).map((f) => {
  const b = readFileSync(f);
  return { file: path.relative(dist, f), raw: b.length, gz: gzipSync(b, { level: 9 }).length };
});
const distTotal = distFiles.reduce((a, f) => ({ raw: a.raw + f.raw, gz: a.gz + f.gz }), { raw: 0, gz: 0 });

const server = await preview({ root: ROOT, configFile: path.join(ROOT, 'vite.config.js'), logLevel: 'error', build: { outDir: dist }, preview: { port: 0, host: '127.0.0.1', strictPort: false } });
const addr = server.httpServer.address();
const url = `http://127.0.0.1:${addr.port}/`;

const browser = await launch();
const report = { gfx, dist, distTotal, firstPlayable: null, total: null, walk: null, errors: [] };
try {
  const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  const reqs = new Map(); // url -> { t0, raw, gz, phase }
  let phase = 'boot';
  const bodies = [];
  page.on('request', (r) => {
    const u = r.url();
    if (u.startsWith('data:') || reqs.has(u)) return;
    reqs.set(u, { url: u.replace(url, '/'), t0: Date.now(), raw: 0, gz: 0, phase, done: false });
  });
  page.on('requestfinished', (r) => {
    const e = reqs.get(r.url());
    if (!e || e.done) return;
    bodies.push(
      r.response().then((resp) => (resp ? resp.body() : null)).then((b) => {
        if (b) {
          e.raw = b.length;
          e.gz = gzipSync(b, { level: 9 }).length;
        }
        e.done = true;
      }).catch(() => {})
    );
  });
  page.on('pageerror', (e) => report.errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    const t = m.text();
    if (/fonts\.(googleapis|gstatic)|ERR_TUNNEL|ERR_NAME_NOT_RESOLVED|KHR_parallel/.test(t)) return;
    if (m.type() === 'error') report.errors.push(`console: ${t.slice(0, 300)}`);
  });

  const t0 = Date.now();
  await page.goto(`${url}?gfx=${gfx}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__apexDrop && window.__apexDrop.gfx, null, { timeout: 180000 });
  const hasMark = await page.evaluate(() => typeof window.__apexDrop.gfx.streamStats === 'function');
  if (hasMark) {
    await page.waitForFunction(() => performance.getEntriesByName('apex:first-playable').length > 0, null, { timeout: 600000, polling: 250 });
  }
  // network quiet for 1.5 s
  for (let last = reqs.size, quiet = 0; quiet < 1500; ) {
    await page.waitForTimeout(250);
    if (reqs.size !== last) {
      last = reqs.size;
      quiet = 0;
    } else quiet += 250;
  }
  phase = 'later';
  await Promise.all(bodies);
  const markMs = await page.evaluate(() => {
    const m = performance.getEntriesByName('apex:first-playable')[0];
    return m ? m.startTime : null;
  });
  const sum = (filter) => {
    let raw = 0;
    let gz = 0;
    let n = 0;
    for (const e of reqs.values()) if (filter(e)) {
      raw += e.raw;
      gz += e.gz;
      n++;
    }
    return { requests: n, raw, gz };
  };
  report.firstPlayable = { ...sum((e) => e.phase === 'boot'), markMs, wallMs: Date.now() - t0 };
  report.firstPlayable.byType = {};
  for (const e of reqs.values()) {
    if (e.phase !== 'boot') continue;
    const ext = (e.url.split('?')[0].match(/\.([a-z0-9]+)$/i) || [, 'other'])[1];
    const b = (report.firstPlayable.byType[ext] = report.firstPlayable.byType[ext] || { n: 0, gz: 0 });
    b.n++;
    b.gz += e.gz;
  }
  report.firstPlayable.files = [...reqs.values()].filter((e) => e.phase === 'boot').map((e) => ({ url: e.url, gz: e.gz })).sort((a, b) => b.gz - a.gz);
  report.firstPlayableStream = hasMark ? await page.evaluate(() => window.__apexDrop.gfx.streamStats()) : null;
  console.log(`first playable: ${report.firstPlayable.requests} requests, ${MB(report.firstPlayable.gz)} gzipped (${MB(report.firstPlayable.raw)} raw), mark at ${markMs == null ? 'n/a' : (markMs / 1000).toFixed(1) + ' s'}`);

  // Session total: every biome with a pack of 63, then the lobby.
  for (const id of ['T-alpine', 'T-canyon', 'T-chasm', 'T-sunset']) await page.evaluate((id) => window.__apexDrop.shot(id), id);
  await page.evaluate(() => {
    window.__apexDrop.releaseShot();
    window.__apexDrop.openLobby();
  });
  await page.waitForTimeout(3000);
  await Promise.all(bodies);
  report.total = sum(() => true);
  report.total.later = [...reqs.values()].filter((e) => e.phase !== 'boot').map((e) => ({ url: e.url, gz: e.gz })).sort((a, b) => b.gz - a.gz).slice(0, 40);
  console.log(`session total: ${report.total.requests} requests, ${MB(report.total.gz)} gzipped (${MB(report.total.raw)} raw); whole build ${MB(distTotal.gz)} gzipped`);

  if (walk) {
    await page.evaluate(() => window.__apexDrop.closeLobby());
    await page.evaluate(() => window.__apexDrop.shot('X-alpine-canyon', { s: 5, riders: 'none' }));
    await page.setViewportSize({ width: 640, height: 360 });
    await page.waitForTimeout(300);
    const frames = [];
    const end = 4 * TRACK.biomeLength + 20;
    let s = 5;
    while (s < end) {
      const chunk = await page.evaluate(([s0, end]) => {
        const d = window.__apexDrop;
        const game = d.game;
        const gfx = d.gfx;
        const cam = gfx.camera;
        const out = [];
        let s = s0;
        for (let i = 0; i < 96 && s < end; i++) {
          s += 0.75;
          game.s = s;
          game.time += 1 / 60;
          game.course.update(s);
          const a = performance.now();
          gfx.world.update(game, 1 / 60);
          const b = performance.now();
          d.rider.update(game, 1 / 60);
          const rp = d.rider.root.position;
          cam.position.set(rp.x, rp.y + 2.6, rp.z + 5.5);
          cam.lookAt(rp.x, rp.y + 1.0, rp.z - 14);
          cam.updateMatrixWorld();
          const c = performance.now();
          gfx.updateLighting(cam.position, game.getBiomeInfo(), rp);
          const e = performance.now();
          let r = 0;
          if (i % 8 === 0) {
            gfx.render();
            r = performance.now() - e;
          }
          out.push([+s.toFixed(2), +(b - a).toFixed(2), +(e - c).toFixed(2), +r.toFixed(2)]);
        }
        return { s, out };
      }, [s, end]);
      s = chunk.s;
      frames.push(...chunk.out);
      await page.waitForTimeout(40); // let fetches land between frame batches
    }
    const top = (k) => frames.slice().sort((a, b) => b[k] - a[k]).slice(0, 8).map((f) => ({ s: f[0], ms: f[k] }));
    const pct = (k, p) => {
      const v = frames.map((f) => f[k]).sort((a, b) => a - b);
      return v[Math.min(v.length - 1, Math.floor(v.length * p))];
    };
    report.walk = {
      frames: frames.length,
      worldUpdate: { p50: pct(1, 0.5), p99: pct(1, 0.99), max: top(1)[0].ms, top: top(1) },
      updateLighting: { p50: pct(2, 0.5), p99: pct(2, 0.99), max: top(2)[0].ms, top: top(2) },
      streamPath: { top: frames.map((f) => [f[0], +(f[1] + f[2]).toFixed(2)]).sort((a, b) => b[1] - a[1]).slice(0, 10) },
      renderJs: { p50: pct(3, 0.5), note: 'every 8th frame, SwiftShader: indicative only', top: top(3) },
      over8ms: frames.filter((f) => f[1] + f[2] > 8).map((f) => f[0]),
      stream: hasMark ? await page.evaluate(() => window.__apexDrop.gfx.streamStats()) : null,
    };
    console.log(`walk ${frames.length} frames: world.update p50 ${report.walk.worldUpdate.p50} ms max ${report.walk.worldUpdate.max} ms; updateLighting p50 ${report.walk.updateLighting.p50} ms max ${report.walk.updateLighting.max} ms; frames over 8 ms (stream path): ${report.walk.over8ms.length}`);
    if (report.walk.stream) {
      const j = report.walk.stream.jobStats;
      console.log(`sliced jobs: ${j.steps} steps, worst step ${j.maxStepMs.toFixed(2)} ms (${j.maxStepName}), worst frame ${j.maxFrameMs.toFixed(2)} ms`);
    }
  }
} finally {
  await browser.close();
  await new Promise((r) => server.httpServer.close(r));
  if (tmp && !arg('keep', false)) rmSync(tmp, { recursive: true, force: true });
}
writeFileSync(outFile, JSON.stringify(report, null, 2));
if (report.errors.length) console.error(`${report.errors.length} errors:\n${report.errors.slice(0, 5).join('\n')}`);
console.log(`report: ${outFile}`);
