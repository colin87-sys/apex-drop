// PEAK PARK AAA: a one-off probe. Opens the game (headless Chromium, SwiftShader) with a query, runs an expression in the page, prints its JSON.
//   node tools/peakpark/probe.mjs --q "line=peak&t=0.01&tier=medium" --eval "window.__peakTextures.status()" [--port 5403] [--root dir] [--shot file.png] [--view portrait] [--dist]
// --dist serves <root>/dist with a static server whose missing files answer index.html (how a single-page host behaves), not Vite.
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import http from 'node:http';
const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => (process.argv.includes(`--${k}`) ? process.argv[process.argv.indexOf(`--${k}`) + 1] : d);
const root = path.resolve(arg('root', path.join(here, '../..'))), port = Number(arg('port', 5403));
process.env.JJ_MAP = 'peakpark';
const { startServer, launch, SEED, VCLOCK, blobShim } = await import(path.join(here, 'lib.mjs'));
const VIEW = { portrait: { width: 390, height: 844 }, landscape: { width: 844, height: 390 } };
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.wasm': 'application/wasm', '.json': 'application/json', '.bin': 'application/octet-stream', '.ktx2': 'image/ktx2' };
let server;
if (process.argv.includes('--dist')) {
  const dist = path.join(root, 'dist');
  const s = http.createServer((req, res) => {
    let f = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dist, 'index.html'); // the single-page fallback
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => s.listen(port, '127.0.0.1', r));
  server = { close: () => new Promise((r) => s.close(r)) };
} else server = await startServer(root, port);
const browser = await launch();
const ctx = await browser.newContext({ viewport: VIEW[arg('view', 'portrait')], deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await blobShim(ctx);
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' || (process.argv.includes('--warn') && m.type() === 'warning')) errors.push(m.text().slice(0, 400)); });
page.on('pageerror', (e) => errors.push('PAGEERR ' + e.message));
await page.addInitScript(SEED);
if (!process.argv.includes('--realclock')) await page.addInitScript(VCLOCK);
const t0 = Date.now();
await page.goto(`http://127.0.0.1:${port}/?map=${arg('map', 'peakpark')}&hud=0&adapt=0&drive=1&freeze=1&tricks=0&${arg('q', 'line=peak&t=0.01&tier=medium')}`);
await page.waitForFunction(() => window.__shotReady && window.__tick, null, { timeout: 300000, polling: 250 });
const ready = Date.now() - t0;
await page.waitForLoadState('networkidle').catch(() => {});
await page.waitForTimeout(Number(arg('wait', 1500)));
await page.evaluate(() => { for (let i = 0; i < 300; i += 10) window.__tick(10, { render: false }); window.__tick(1, { render: true }); });
const out = await page.evaluate(`(async () => (${arg('eval', 'null')}))()`);
if (arg('shot')) { await page.addStyleTag({ content: 'body > *:not(#game) { display: none !important; }' }); await page.locator('#game').screenshot({ path: arg('shot') }); }
console.log(JSON.stringify({ readyMs: ready, out, errors }, null, 1));
await browser.close(); await server.close();
