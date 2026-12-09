// The combined build (tools/integration/BRANCHES.txt): vite build, then switch on, in dist/index.html, the features that a
// hosted page would otherwise need a query string for (an artifact link carries none): rails 2 (?rails=2).
// Usage: node tools/combined-build.mjs  (from prototypes/junkyard)
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
execSync('npx vite build --config vite.config.js', { cwd: here, stdio: 'inherit' });
const file = path.join(here, 'dist', 'index.html');
let html = readFileSync(file, 'utf8');
const flags = '<script>window.JJ_RAILS2 = true; /* combined build: rails 2 on without ?rails=2 */</script>';
if (!html.includes('JJ_RAILS2')) html = html.replace('<head>', `<head>\n    ${flags}`);
writeFileSync(file, html);
console.log('combined build ready:', file);
