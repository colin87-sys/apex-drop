// THREE LINES filmstrip: the title ride (the engine's autopilot) down one line in the game's own chase camera, a frame every --every s.
//   node tools/threelines/film.mjs <line> <out dir> [--port 5199] [--every 1.5] [--max 80]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(new URL('../x.mjs', import.meta.url));
const { chromium } = require('playwright');
const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const line = process.argv[2], out = process.argv[3], port = arg('--port', '5199'), every = +arg('--every', '1.5'), max = +arg('--max', '80');
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } });
await p.goto(`http://127.0.0.1:${port}/?map=threelines&line=${line}&hud=0&drive=1&pops=0`);
await p.waitForFunction(() => window.__shotReady, null, { timeout: 200000 });
const log = [];
for (let t = 0, i = 0; t < max; t += every, i++) {
  const jj = await p.evaluate((n) => { const j = window.__tick(n, { dt: 1 / 60, render: true }); return j && j.rider; }, Math.round(every * 60));
  await p.screenshot({ path: `${out}/f${String(i).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 70 });
  log.push({ i, t: +(t + every).toFixed(1), ...(jj || {}) });
}
fs.writeFileSync(`${out}/log.json`, JSON.stringify(log));
await b.close();
