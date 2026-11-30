// Headless frame-log run: plays the game with ?log=1 and writes the same JSON as the in-game
// "Download log" button, then prints a summary (average fps, 1% lows, dropped frames, hitches).
//
//   node tools/visual/perfrun.mjs [--url http://localhost:4173/] [--query "gfx=next&toy=1"]
//        [--seconds 60] [--device "iPhone 15"] [--out perf.json]
//
// Without --url it serves docs/gfx/ itself (vite preview). The local rider is steered by a
// simple bot (carve left/right, jump now and then), so runs exercise turns and airs.
// Headless Chromium renders on the CPU (SwiftShader), so absolute fps here is far below a real
// phone; compare runs on the same machine, and use the phone's own Download log for real numbers.

import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

// playwright is installed globally in this environment (CommonJS), like tools/visual/lib/harness.mjs
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : def;
};
const seconds = Number(arg('seconds', 60));
const query = arg('query', 'gfx=next&toy=1');
const deviceName = arg('device', 'iPhone 15');
const out = arg('out', 'perf-log.json');
let url = arg('url', '');
let server = null;

if (!url) {
  const port = 4300 + Math.floor(Math.random() * 500);
  server = spawn('npx', ['vite', 'preview', '--outDir', 'docs', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
  url = `http://localhost:${port}/gfx/`;
}

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ ...(devices[deviceName] || {}) });
  const page = await ctx.newPage();
  const full = `${url}${url.includes('?') ? '&' : '?'}${query}&log=1`;
  for (let i = 0; ; i++) {
    try {
      await page.goto(full);
      break;
    } catch (e) {
      if (i > 40) throw e;
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  await page.waitForFunction(() => window.__apexDrop && window.__apexPerfLog, null, { timeout: 300000 });
  await page.evaluate(() => window.__apexDrop.startRun());
  // bot: alternate carves, jump every few seconds
  const keys = ['KeyA', 'KeyD'];
  const t0 = Date.now();
  let k = 0;
  while (Date.now() - t0 < seconds * 1000) {
    const key = keys[k++ % 2];
    await page.keyboard.down(key);
    await new Promise((r) => setTimeout(r, 700));
    await page.keyboard.up(key);
    if (k % 4 === 0) await page.keyboard.press('Space');
  }
  const log = await page.evaluate(() => window.__apexPerfLog.snapshot());
  writeFileSync(out, JSON.stringify(log));
  const s = log.summary || {};
  console.log(`device   ${deviceName} | ${log.device.gpu}`);
  console.log(`frames   ${s.frames} over ${s.seconds} s, tier ${log.scaler.tier} x${log.scaler.resScale}`);
  console.log(`fps      avg ${s.avgFps}  1% low ${s.low1Fps}`);
  console.log(`ms       p50 ${s.p50Ms}  p90 ${s.p90Ms}  p99 ${s.p99Ms}  max ${s.maxMs}`);
  console.log(`dropped  ${s.droppedFrames} frames, ${s.hitchesOver50ms} hitches over 50 ms`);
  console.log(`wrote    ${out}`);
} finally {
  await browser.close();
  if (server) server.kill();
}
