// C3b: the download of a map. Serves dist/, loads ?map=<id> in Playwright (as dist-check does), sums the on-disk bytes of every file requested until the page has run
// 8 s (the rider can move well before that), writes shots/size-<id>.json = { map, files: [{file, bytes}], total, other_map_chunks }.
//   npm run build && node tools/realmap/size-check.mjs --map frozenwood [--baseline write|check]
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import http from 'node:http';
import zlib from 'node:zlib';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'), dist = path.join(root, 'dist');
const arg = (n, d = null) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : d; };
const MAP = arg('map', 'junkyard'), BASE = arg('baseline'), BUDGET_MB = +arg('budget', 8);
const MAPS = ['junkyard', 'glacier', 'indy540', 'frozenwood'];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const srv = await new Promise((res) => { const s = http.createServer((req, rs) => {
  let f = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname)); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!f.startsWith(dist) || !fs.existsSync(f)) { rs.writeHead(404); rs.end(); return; }
  rs.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(rs);
}); s.listen(0, '127.0.0.1', () => res(s)); });
const origin = `http://127.0.0.1:${srv.address().port}`;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const seen = new Map();
page.on('response', (r) => { const u = new URL(r.url()); if (u.origin !== origin) return; const f = path.join(dist, decodeURIComponent(u.pathname)); if (fs.existsSync(f) && fs.statSync(f).isFile()) seen.set(path.relative(dist, f), { raw: fs.statSync(f).size, gz: zlib.gzipSync(fs.readFileSync(f), { level: 6 }).length }); });
await page.goto(`${origin}/${MAP === 'junkyard' ? '' : `?map=${MAP}`}`);
await page.waitForTimeout(8000);
await browser.close(); srv.close();
const files = [...seen].map(([file, v]) => ({ file, bytes: v.raw, gzip: v.gz })).sort((a, b) => b.bytes - a.bytes);
const total = files.reduce((s, f) => s + f.bytes, 0), totalGz = files.reduce((s, f) => s + f.gzip, 0);
// a data chunk of another map: a requested file that holds another real map's heightfield (its raster SHA-256 is in the chunk) or its Frozen Wood tree blob
const sigOf = (m) => { // the first 96 characters of the map's raster samples (base64): in its data chunk (glacier, 540 INDY) or in its own text file (Frozen Wood)
  const d = path.join(root, `src/park/layout/${m}/data`), f = path.join(d, 'heightfield.b64.txt');
  return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').slice(0, 96) : /HF_B64 = "([^"]{96})/.exec(fs.readFileSync(path.join(d, 'heightfield.js'), 'utf8'))[1];
};
const OTHER = MAPS.filter((m) => m !== MAP && m !== 'junkyard').map((m) => [m, sigOf(m)]);
const others = files.filter((f) => { const t = fs.readFileSync(path.join(dist, f.file), 'utf8'); return OTHER.some(([, h]) => t.includes(h)); });
const out = { map: MAP, total, totalGzip: totalGz, files, other_map_chunks: others.map((f) => f.file) };
fs.mkdirSync(path.join(root, 'shots'), { recursive: true });
fs.writeFileSync(path.join(root, 'shots', `size-${MAP}.json`), JSON.stringify(out, null, 1));
console.log(MAP, 'total', (total / 1e6).toFixed(2), 'MB raw,', (totalGz / 1e6).toFixed(2), 'MB gzip, in', files.length, 'files', others.length ? 'OTHER MAP CHUNKS ' + others.map((f) => f.file) : '');
const bl = path.join(root, 'tests/fixtures/size-baseline.json');
if (BASE === 'write') { const b = fs.existsSync(bl) ? JSON.parse(fs.readFileSync(bl)) : {}; b[MAP] = { raw: total, gzip: totalGz }; fs.writeFileSync(bl, JSON.stringify(b, null, 1)); }
if (BASE === 'check') {
  const b = JSON.parse(fs.readFileSync(bl)); let ok = true;
  if (b[MAP] !== undefined && total > b[MAP].raw) { console.log('FAIL: over the raw baseline', b[MAP].raw); ok = false; }
  if (b[MAP] !== undefined && totalGz > b[MAP].gzip) { console.log('FAIL: over the gzip baseline', b[MAP].gzip); ok = false; }
  if (MAP === 'frozenwood' && total > BUDGET_MB * 1e6 && totalGz > BUDGET_MB * 1e6) { console.log('FAIL: over the download budget', BUDGET_MB, 'MB'); ok = false; }
  if (others.length) { console.log('FAIL: another map\'s data chunk was requested'); ok = false; }
  process.exit(ok ? 0 : 1);
}
