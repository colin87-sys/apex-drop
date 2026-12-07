// FROZEN WOOD dressing pass probe: node tools/realmap/dress-shots.mjs <out dir> <label> [--port 5301] [--spawns start,big-park,village-park,hotels]
// Serves dist/ (npm run build first), rides each spawn for ~3.5 s in headless Chromium (SwiftShader) and writes <out>/<label>_<spawn>.png plus <out>/<label>_stats.json
// (the page's own "fps / draw calls / k triangles" read-out). Needs playwright (the repo's node_modules).
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(new URL('../x.mjs', import.meta.url));
const { chromium } = require('playwright');
const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const out = process.argv[2] || 'shots', label = process.argv[3] || 'shot', port = Number(arg('--port', 5301));
const spawns = arg('--spawns', 'start,big-park,village-park,hotels').split(',');
fs.mkdirSync(out, { recursive: true });
const root = path.resolve(arg('--dist', new URL('../../dist', import.meta.url).pathname));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(port);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const stats = {}, errs = [];
if (arg('--cams', '')) { // fixed cameras: --cams file.json = [{ name, at: 'x,h,z,lx,lh,lz,fov' }] in the map frame (frozen-shots.mjs style), no ride
  const cams = JSON.parse(fs.readFileSync(arg('--cams', ''), 'utf8'));
  for (const c of cams) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
    await ctx.addInitScript(() => { try { localStorage.setItem('junkyard-jam-guide-seen', '1'); } catch (e) { /* */ } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(`${c.name}: PAGEERR ${e.message}`));
    await p.goto(`http://127.0.0.1:${port}/?map=frozenwood&hud=0&cam=${encodeURIComponent('at:' + c.at)}`);
    await p.waitForFunction(() => window.__shotReady || window.__ready, null, { timeout: 150000 }).catch(() => errs.push(c.name + ' not ready'));
    await p.waitForTimeout(5000);
    const reads = [];
    for (let i = 0; i < 5; i++) { reads.push(await p.evaluate(() => (document.getElementById('fps')?.textContent || '').trim())); await p.waitForTimeout(600); }
    stats[c.name] = reads.map((t) => { const m = /(\d+) fps\s+(\d+) dc\s+(\d+)k tri/.exec(t); return m ? { fps: +m[1], dc: +m[2], ktri: +m[3] } : { raw: t }; });
    await p.evaluate(() => { const e = document.getElementById('fps'); if (e) e.style.display = 'none'; });
    await p.screenshot({ path: `${out}/${label}_${c.name}.png` }); console.log(c.name, JSON.stringify(stats[c.name].slice(-1)));
    await ctx.close();
  }
  fs.writeFileSync(`${out}/${label}_stats.json`, JSON.stringify({ stats, errs }, null, 1));
  await b.close(); srv.close(); if (errs.length) console.log('ERRORS', errs.slice(0, 6)); process.exit(0);
}
for (const sp of spawns) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('junkyard-jam-guide-seen', '1'); } catch (e) { /* */ } });
  const p = await ctx.newPage();
  p.on('console', (m) => { if (m.type() === 'error' && !/vibrate|favicon/.test(m.text())) errs.push(`${sp}: ${m.text().slice(0, 200)}`); });
  p.on('pageerror', (e) => errs.push(`${sp}: PAGEERR ${e.message}`));
  await p.goto(`http://127.0.0.1:${port}/?map=frozenwood&spawn=${sp}`);
  await p.waitForTimeout(9000);
  await p.mouse.click(640, 360);
  await p.waitForTimeout(3500);
  const reads = [];
  for (let i = 0; i < 6; i++) { reads.push(await p.evaluate(() => (document.getElementById('fps')?.textContent || '').trim())); await p.waitForTimeout(700); }
  await p.screenshot({ path: `${out}/${label}_${sp}.png` });
  stats[sp] = reads.map((s) => { const m = /(\d+) fps\s+(\d+) dc\s+(\d+)k tri/.exec(s); return m ? { fps: +m[1], dc: +m[2], ktri: +m[3] } : { raw: s }; });
  console.log(sp, JSON.stringify(stats[sp].slice(-2)));
  await ctx.close();
}
fs.writeFileSync(`${out}/${label}_stats.json`, JSON.stringify({ stats, errs }, null, 1));
await b.close(); srv.close();
if (errs.length) console.log('ERRORS', errs.slice(0, 6));
