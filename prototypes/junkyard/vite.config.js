// Junkyard Jam prototype build config. Self-contained: root, public dir and output all live in this folder,
// so it runs from the repo root (npx vite --config prototypes/junkyard/vite.config.js) or from here (npm run dev).
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execSync } from 'node:child_process';

const here = path.dirname(fileURLToPath(import.meta.url));
// the build's commit, shown in the perf overlay's COPY PERF line (perf plan stage 0)
let build = 'dev';
try { build = execSync('git rev-parse --short HEAD', { cwd: here, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() || 'dev'; } catch { /* not a checkout */ }

export default defineConfig({
  root: here,
  base: './',
  define: { __JJ_BUILD__: JSON.stringify(build) },
  publicDir: path.join(here, 'public'),
  server: { host: true, port: 5180, allowedHosts: true, fs: { strict: true, allow: [here] } },
  preview: { host: true, port: 5181, allowedHosts: true },
  // pre-bundle every three.js entry the code uses, so the first page load never triggers a reload
  optimizeDeps: { include: ['three', 'three/examples/jsm/utils/BufferGeometryUtils.js', 'three/examples/jsm/loaders/GLTFLoader.js', 'three/examples/jsm/geometries/RoundedBoxGeometry.js'] },
  worker: { format: 'es' }, // module workers: the tile worker loads its map's data chunk by dynamic import (top-level await in park/layout/index.js)
  build: { outDir: path.join(here, 'dist'), emptyOutDir: true, chunkSizeWarningLimit: 1200 },
});
