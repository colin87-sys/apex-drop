// A smooth video of the chase camera, rendered frame by frame (not real time), so headless Chromium's slow software
// WebGL still gives an even 30 fps clip to set beside the reference video. Starts its own Vite server, opens the
// page with ?drive=1 (the page's own loop stops; each frame is window.__tick of 1/fps s), screenshots every frame and
// joins them with ffmpeg.
//
//   node tools/camera-clip.mjs --out /tmp/clip.mp4                       # portrait, main line, 0..20 s of the ride
//   node tools/camera-clip.mjs --from 30 --secs 15 --landscape --out a.mp4
//   node tools/camera-clip.mjs --q '&feel=arcade' --out arcade.mp4       # extra query: the camera from before the feel plan
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const out = path.resolve(arg('--out', '/tmp/camera-clip.mp4'));
const from = +arg('--from', 2), secs = +arg('--secs', 20), fps = +arg('--fps', 30);
const portrait = !process.argv.includes('--landscape');
const extra = arg('--q', '');
const port = +arg('--port', 5197); // (two clips at once need two ports)
const size = portrait ? { width: 390, height: 844 } : { width: 844, height: 390 };

const server = await createServer({ configFile: path.join(root, 'vite.config.js'), root, server: { port, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'camclip-'));
try {
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1, hasTouch: true, isMobile: portrait });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${port}/?drive=1&line=main&t=${from}&adapt=0${extra}`);
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 180000 });
  const n = Math.round(secs * fps);
  for (let i = 0; i < n; i++) {
    await page.evaluate((dt) => window.__tick(1, { dt }), 1 / fps);
    await page.screenshot({ path: path.join(tmp, `f${String(i).padStart(5, '0')}.png`) });
    if (i % fps === 0) process.stdout.write(`\r${(i / fps).toFixed(0)} / ${secs} s`);
  }
  process.stdout.write('\n');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(tmp, 'f%05d.png'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '23', out]);
  console.log(`${out} (${n} frames${errors.length ? `, page errors: ${errors.join(' | ')}` : ''})`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
  await browser.close();
  await server.close();
}
