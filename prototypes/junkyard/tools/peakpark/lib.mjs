// Shared plumbing of the Peak Park measurement tools (shots.mjs, census.mjs): a Vite dev server on any checkout (a baseline worktree with a symlinked
// node_modules too), headless Chromium on SwiftShader, a seeded Math.random, and the blob-list shim below.
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
export const { chromium } = require('playwright');

export async function startServer(root, port) {
  const { createServer } = await import(path.join(root, 'node_modules/vite/dist/node/index.js'));
  // (a worktree's node_modules is a symlink: its real folder is allowed too; each root keeps its own dependency cache)
  const server = await createServer({ configFile: path.join(root, 'vite.config.js'), root, cacheDir: path.join('/tmp', 'vite-peakpark-' + root.replace(/[^a-z0-9]+/gi, '_')),
    server: { port, strictPort: true, host: '127.0.0.1', hmr: false, watch: null, fs: { allow: [root, fs.realpathSync(path.join(root, 'node_modules'))] } }, logLevel: 'error' });
  await server.listen();
  return server;
}
export const launch = (extra = []) => chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', ...extra] });
/** A seeded Math.random with one stream per calling module (by the caller's path, without the origin: the port differs between runs), so the effects' spawns do not shift with
 *  how many UUIDs three.js drew while textures and streamed scenery loaded (their order depends on timing). */
export const SEED = () => {
  const streams = new Map();
  const mk = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const hash = (str) => { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 0x01000193); return h >>> 0; };
  Math.random = function random() {
    const st = new Error().stack || '', lines = st.split('\n'), at = lines[2] || '', m = /(?:https?:\/\/[^/]+)?(\/[^?:)\s]*)/.exec(at), key = m ? m[1] : 'other';
    let f = streams.get(key); if (!f) streams.set(key, (f = mk(hash(key) ^ 0x9e3779b9)));
    return f();
  };
};

/** The measurement browser's copy of src/park/blobFiles.js gets the Three Lines surface map ('tl.surface') in the PEAK PARK and MAPLE & PETROV lists when
 *  they lack it. At the baseline commit (5b10b998) they do: data/surface.js then throws "blob tl.surface was not preloaded" and neither map starts in a
 *  browser (Node reads the file from disk, so the tests pass). The tools patch the served module, never the source; tell the owner of src/park. */
export async function blobShim(ctx) {
  let patched = 0;
  await ctx.route(/\/src\/park\/blobFiles\.js(\?.*)?$/, async (route) => {
    const res = await route.fetch(); let body = await res.text();
    const m = /['"]tl\.surface['"]\s*:\s*(new URL\([^)]*\))/.exec(body);
    if (m) for (const id of ['peakpark', 'maplepetrov']) {
      const i = body.indexOf(`${id}: {`), j = i < 0 ? -1 : body.indexOf('}', i);
      if (i >= 0 && !body.slice(i, j).includes('tl.surface')) { body = body.slice(0, i + id.length + 3) + ` 'tl.surface': ${m[1]},` + body.slice(i + id.length + 3); patched++; }
    }
    await route.fulfill({ response: res, body, headers: { ...res.headers(), 'content-length': String(Buffer.byteLength(body)) } });
  });
  return () => patched;
}

/** Stills only: a virtual clock. performance.now() and Date.now() advance 0.05 ms per call and requestAnimationFrame passes that clock, so every
 *  time-sliced builder (snow tiles, scenery cells, the near shadow) and the first real-time frames do the same work in every run. (Not for census.) */
export const VCLOCK = () => {
  let t = 1000; const d0 = 1.7e12;
  performance.now = () => (t += 0.05);
  Date.now = () => Math.floor(d0 + t);
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf(() => cb(performance.now()));
};
