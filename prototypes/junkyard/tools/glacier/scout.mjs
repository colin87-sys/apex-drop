// Scout free cameras on the glacier: one PNG per camera, so a fixed viewpoint can be chosen by eye.
//   node tools/glacier/scout.mjs <out dir> "name=at:px,h,pz,lookPx,lookH,lookPz[,fov]" ...   [--view portrait]
// h and lookH are metres above the snow (groundAt) at that point; pz grows down the hill.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const vi = args.indexOf('--view'); const view = vi >= 0 ? args.splice(vi, 2)[1] : 'landscape';
const out = args.shift(); fs.mkdirSync(out, { recursive: true });
const size = view === 'portrait' ? { width: 390, height: 844 } : { width: 844, height: 390 };
const server = await createServer({ configFile: path.join(root, 'vite.config.js'), server: { port: 5191, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
try {
  for (const a of args) {
    const [name, cam] = [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)];
    const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto(`http://127.0.0.1:5191/?map=glacier&cam=${encodeURIComponent(cam)}&hud=0&tier=medium&freeze=1&tricks=0`);
    await page.waitForFunction(() => window.__ready, null, { timeout: 180000, polling: 250 });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: path.join(out, `${name}.png`) });
    console.log(name, cam);
    await ctx.close();
  }
} finally { await browser.close(); await server.close(); }
