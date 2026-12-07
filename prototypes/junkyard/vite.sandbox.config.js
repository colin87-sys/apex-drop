// The Throw and Hold sandbox (sandbox.html) on its own: npx vite build --config vite.sandbox.config.js -> dist-sandbox/.
// The sandbox rides flat snow, so the rider view's terrain lookups are swapped for a flat stub and the look's map id
// for the Junkyard's; that keeps the park's data (several MB) out of the page. The game's own build (vite.config.js) is unchanged.
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const PIVOT_Y = 0.78; // keep equal to src/render/riderFrame.js PIVOT_Y
const FLAT = '\0sandbox-flat-terrain', MAP = '\0sandbox-map', PIVOT = '\0sandbox-pivot';

export default defineConfig({
  root: here,
  base: './',
  publicDir: false,
  plugins: [{
    name: 'sandbox-flat-terrain',
    enforce: 'pre',
    resolveId(source, importer) {
      const from = importer ? importer.replace(/\\/g, '/') : '';
      if (source === '../park/terrain.js' && from.endsWith('src/render/riderView.js')) return FLAT;
      // riderView only needs riderFrame's PIVOT_Y (riderFrame itself pulls in the park and the sim)
      if (source === './riderFrame.js' && from.endsWith('src/render/riderView.js')) return PIVOT;
      // the look profile only asks which map: the Junkyard's (no profile), without loading every map's data
      if (source === '../park/map.js' && from.endsWith('src/render/look.js')) return MAP;
      return null;
    },
    load(id) {
      if (id === FLAT) return 'export const groundAt = () => 0;\nexport const normalAt = () => [0, 1, 0];\n';
      if (id === PIVOT) return `export const PIVOT_Y = ${PIVOT_Y};\n`;
      if (id === MAP) return "export const MAP_ID = 'junkyard';\n";
      return null;
    },
  }],
  server: { host: true, port: 5182, allowedHosts: true },
  build: {
    outDir: path.join(here, 'dist-sandbox'), emptyOutDir: true, chunkSizeWarningLimit: 1200,
    rollupOptions: { input: { sandbox: path.join(here, 'sandbox.html') } },
  },
});
