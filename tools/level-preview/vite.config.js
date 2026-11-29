// APEX DROP level previewer: its own page next to the game, built to docs/preview/ for GitHub Pages.
//   npm run preview:dev     dev server at http://localhost:4175/
//   npm run preview:build   writes docs/preview/ (the live game in docs/ is untouched)
// The preview turns the toy riders and the rider animator on, like the /toy/ and /anim/ builds.
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../..');
process.env.VITE_TOY_RIDERS ??= '1';
process.env.VITE_ANIM ??= '2';

export default defineConfig({
  root: here,
  base: './',
  publicDir: path.join(repo, 'public'),
  server: { host: true, port: 4175, allowedHosts: true, fs: { allow: [repo] } },
  preview: { host: true, port: 4175, allowedHosts: true },
  build: {
    outDir: path.join(repo, 'docs/preview'),
    emptyOutDir: true,
    chunkSizeWarningLimit: 2000,
  },
});
