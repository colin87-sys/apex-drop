// The combined build (tools/integration/BRANCHES.txt): vite build, then switch on, in dist/index.html, the features that a
// hosted page would otherwise need a query string for (an artifact link carries none): rails 2 (?rails=2).
// Usage: node tools/combined-build.mjs  (from prototypes/junkyard)
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, readdirSync, statSync, unlinkSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
execSync('npx vite build --config vite.config.js', { cwd: here, stdio: 'inherit' });
const file = path.join(here, 'dist', 'index.html');
let html = readFileSync(file, 'utf8');
const flags = '<script>window.JJ_RAILS2 = true; /* combined build: rails 2 on without ?rails=2 */</script>';
if (!html.includes('JJ_RAILS2')) html = html.replace('<head>', `<head>\n    ${flags}`);
// --shred: Shredders' air movement on (?air=shred, src/sim/shred), for a phone test link
if (process.argv.includes('--shred') && !html.includes('JJ_AIR_SHRED')) html = html.replace('<head>', '<head>\n    <script>window.JJ_AIR_SHRED = true; /* ?air=shred without a query string */</script>');
// --tier low|medium: start on that quality tier (quality.js reads it as a remembered ?tier=), for phones that run out of memory
{ const i = process.argv.indexOf('--tier'), t = i > 0 ? process.argv[i + 1] : null; if (t && !html.includes('junkyard-jam-tier')) html = html.replace('<head>', `<head>\n    <script>try { localStorage.setItem('junkyard-jam-tier', '${t}'); } catch (e) {} /* --tier: start on the ${t} tier */</script>`); }
// the artifact page's title and search line (claude.ai artifact rules)
html = html.replace(/<title>[^<]*<\/title>/, '<title>Peak Park AAA overhaul build</title>\n  <meta name="claude:search" content="A one-thumb arcade snowboard game played in the browser. Tap to ride, pick from six snow park maps in the map menu (Peak Park and Maple &amp; Petrov among them), carve, pop off kickers, grind rails and throw spins and grabs in the air. Bright stylised mountains, parks and rails.">');
// the artifact host serves no .ktx2 or .bin: each becomes <file>.b64.txt (same bytes as base64; src/render/peak/textures.js fetchBinary reads it)
const walk = (d) => readdirSync(d).flatMap((n) => { const f = path.join(d, n); return statSync(f).isDirectory() ? walk(f) : [f]; });
let nb = 0;
for (const f of walk(path.join(here, 'dist'))) if (/\.(ktx2|bin)$/.test(f)) { writeFileSync(f + '.b64.txt', readFileSync(f).toString('base64')); unlinkSync(f); nb++; }
if (nb && !html.includes('JJ_B64_BIN')) html = html.replace('<head>', '<head>\n    <script>window.JJ_B64_BIN = true; /* artifact host: .ktx2/.bin as .b64.txt */</script>');
console.log('binary assets as base64 text:', nb);
// the rider models: the artifact host serves no .glb, so each ships as base64 text (src/render/glbFetch.js reads it)
const riders = path.join(here, 'dist', 'assets', 'riders');
if (existsSync(riders)) for (const f of readdirSync(riders).filter((n) => n.endsWith('.glb'))) {
  writeFileSync(path.join(riders, `${f}.b64.txt`), readFileSync(path.join(riders, f)).toString('base64'));
  unlinkSync(path.join(riders, f));
}
if (!html.includes('JJ_GLB_B64')) html = html.replace('<head>', '<head>\n    <script>window.JJ_GLB_B64 = true; /* rider models as .glb.b64.txt */</script>');
writeFileSync(file, html);
console.log('combined build ready:', file);
