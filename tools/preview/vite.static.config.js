// Dev server for automated model renders (tools/models/compare.mjs): no HMR and no file
// watching, so several model builds can rewrite public/assets without reloading open pages.
import { defineConfig } from 'vite';

export default defineConfig({
  server: { host: '127.0.0.1', port: 4174, strictPort: true, hmr: false, watch: null },
});
