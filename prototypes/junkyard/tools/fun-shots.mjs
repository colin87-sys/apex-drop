// Fun pass stills: one frame of each effect, staged by driving the game frame by frame (?drive=1) and steering
// its input. Starts its own Vite server and headless Chromium (software WebGL), like tools/shots.mjs.
//
//   node tools/fun-shots.mjs --out /some/folder [--only 1c-perfect-pop] [--portrait]
//
// Each shot loads a fast-forward (?line=…&t=…), then runs its script in the page: `inp(fn)` replaces the
// autopilot's input for the next frames (fn(rider, autopilotInput) -> input), `tick(n)` runs n frames of 1/60 s,
// `until(cond)` ticks until cond(rider). (The page runs a few frames of its own before it is ready, so a shot
// starts a little early and waits for its moment.)
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const arg = (k, d = null) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };

// script: a function body run in the page with `g` (the game), `tick`, `inp`; it may return a note
export const FUN_SHOTS = [
  { name: '1a-streaks-fast', q: '?line=main&t=134', script: "until((r) => r.speedNow > 31); tick(10);" },
  { name: '1a-drop-kick', q: '?line=main&t=16.0', script: "until((r) => r.mode === 'AIR' && r.vy < -12); tick(6);" },
  { name: '1a-carve-spray', q: '?line=main&t=31.5', script: "inp(() => ({ steer: 0.95 })); tick(40);" },
  { name: '1a-landing-shake', q: '?line=main&t=16.5', script: "until((r) => r.mode === 'RIDE' && r.z > 230); tick(6);" },
  { name: '1b-pump', q: '?line=main&t=3.2', script: `
    let k = 0, seen = window.__events.length;
    inp((r) => ({ steer: Math.floor(r.time / 0.38) % 2 ? 0.9 : -0.9 }));
    for (; k < 400; k++) { tick(1); if (window.__events.slice(seen).some((e) => e.type === 'pump')) break; }
    tick(4); return 'frames to a pump: ' + k;` },
  { name: '1c-perfect-pop', q: '?line=main&t=13.5', script: `
    until((r) => r.mode === 'RIDE' && g.popZoneAt(r.x, r.z));
    let once = true; inp((r, a) => { const p = once; once = false; return { ...a, pop: p }; });
    tick(4); return JSON.stringify(window.__events.filter((e) => e.type === 'pop').slice(-1));` },
  { name: '1c-perfect-pop-air', q: '?line=main&t=13.5', script: `
    until((r) => r.mode === 'RIDE' && g.popZoneAt(r.x, r.z));
    let once = true; inp((r, a) => { const p = once; once = false; return { ...a, pop: p }; });
    tick(30);` },
  { name: '1d-boost-ready', q: '?line=main&t=30', script: 'g.rider.meter = 1; tick(10);' },
  { name: '1d-boost-burst', q: '?line=main&t=30', script: `
    g.rider.meter = 1; let once = true; inp((r, a) => { const b = once; once = false; return { ...a, boost: b }; }); tick(40);` },
  { name: '1d-chain', q: '?line=main&t=19.0&tricks=0', script: `
    until((r) => r.mode === 'AIR' && r.landing && r.landing.time > 2);
    const fl = ['left', 'right', 'up']; let i = 0, n = 0;
    inp((r, a) => { n++; const f = r.mode === 'AIR' && n % 30 === 1 && i < 3 ? fl[i++] : null; return { ...a, flick: f }; });
    tick(100);` },
  { name: '1e-line-bar-switch', q: '?line=blockLeft&t=24', script: 'tick(20);' },
  { name: '1f-tag-yard', q: '?line=yard&t=14.0&tagsAuto=1', script: "until((r) => r.z > 214); tick(6);" },
  { name: '1f-tag-rail', q: '?line=main&t=40.0&tagsAuto=1', script: 'tick(20);' },
  { name: '1e-finish-card', q: '?line=main&t=151.0&tagsAuto=1', script: 'tick(30);' },
  { name: '1g-popup-squash', q: '?line=main&t=16.5', script: "until((r) => r.mode === 'RIDE' && r.z > 230); tick(4);" },
];

async function main() {
  const out = path.resolve(arg('out', path.join(root, 'shots', 'fun')));
  const only = arg('only');
  fs.mkdirSync(out, { recursive: true });
  const server = await createServer({ configFile: path.join(root, 'vite.config.js'), server: { port: 5191, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
  await server.listen();
  const base = `http://127.0.0.1:${server.config.server.port}/`;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  const results = [];
  try {
    for (const shot of FUN_SHOTS) {
      if (only && !only.split(',').includes(shot.name)) continue;
      const ctx = await browser.newContext({ viewport: process.argv.includes('--portrait') ? { width: 390, height: 844 } : { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      const page = await ctx.newPage();
      const logs = [];
      page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
      page.on('console', (m) => { if (m.type() === 'error') logs.push(`error: ${m.text()}`); });
      await page.goto(`${base}${shot.q}&drive=1`, { waitUntil: 'load' });
      await page.waitForFunction(() => !!window.__shotReady, null, { timeout: 180000, polling: 250 });
      const note = await page.evaluate((src) => {
        const g = window.__game;
        g.hud.hidePrompt();
        const tick = (n) => window.__tick(n, { dt: 1 / 60, render: false });
        const until = (cond, max = 600) => { let k = 0; while (k < max && !cond(g.rider)) { tick(1); k++; } return k; };
        const inp = (fn) => { const ap = g.autopilot, orig = ap.__orig || ap.input; ap.__orig = orig; ap.input = (r) => fn(r, orig.call(ap, r)); };
        // eslint-disable-next-line no-new-func
        return new Function('g', 'tick', 'inp', 'until', src)(g, tick, inp, until) || '';
      }, shot.script);
      await page.evaluate(() => window.__tick(1, { dt: 1 / 60, render: true }));
      const file = path.join(out, `${shot.name}.png`);
      await page.screenshot({ path: file });
      const jj = await page.evaluate(() => ({ r: window.__jj.rider, calls: window.__jj.calls, tri: window.__jj.triangles }));
      console.log(`${shot.name}: ${(jj.r.speed * 3.6).toFixed(0)} km/h ${jj.r.mode} pz ${jj.r.z.toFixed(0)} ${note} ${logs.join(' | ')}`);
      results.push({ name: shot.name, file, note, logs, speedKmh: jj.r.speed * 3.6, mode: jj.r.mode });
      await ctx.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
  fs.writeFileSync(path.join(out, 'fun-shots.json'), JSON.stringify(results, null, 2));
}
main().catch((e) => { console.error(e); process.exit(1); });
