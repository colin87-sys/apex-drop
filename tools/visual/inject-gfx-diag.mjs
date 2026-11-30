// Inline tools/visual/gfx-diag.inline.js at the top of <head> in a built test page.
// Usage: node tools/visual/inject-gfx-diag.mjs docs/gfx/index.html
import { readFileSync, writeFileSync } from 'node:fs';
const file = process.argv[2];
const diag = readFileSync(new URL('./gfx-diag.inline.js', import.meta.url), 'utf8');
let html = readFileSync(file, 'utf8').replace(/<script data-apex-diag>[\s\S]*?<\/script>\n?/, '');
html = html.replace('<head>', `<head>\n    <script data-apex-diag>${diag}</script>`);
writeFileSync(file, html);
console.log('diag injected into', file);
