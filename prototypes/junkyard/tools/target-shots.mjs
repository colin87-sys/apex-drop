// The target layer in the browser (fun-research/TARGET_LAYER_PLAN.md v2): a census of what each map builds (the
// diamond frames, the token arcs, the gap marks and guides, the hidden figures) with its page errors, and stills of
// token arcs and a gap guide. Starts its own Vite server and headless Chromium (software WebGL), like
// tools/fun-shots.mjs.
//
//   node tools/target-shots.mjs [--root <prototypes/junkyard of another worktree>] [--out <folder>] [--census-only]
//
// A still respawns the rider `back` m before a kicker's lip on its own heading, rides it square with no input
// (the arc's own flight, `fit: 'square'`) and shoots `at` s before or after the take-off.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d = null) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const root = path.resolve(arg('root', path.resolve(here, '..')));

// map, kicker, metres back, and when to shoot: { lip: s before the lip } or { air: s into the air }
export const TARGET_SHOTS = [
  { name: 'glacier-arc-GL-A2-second-wind', map: 'glacier', via: 'LK18', back: 70, lip: 0.5 },
  { name: 'glacier-arc-GL-A10-easy-street', map: 'glacier', via: 'LJ11', back: 70, lip: 0.5 },
  { name: 'glacier-arc-GL-A8-hard-left', map: 'glacier', via: 'MJ19', back: 70, lip: 0.5 },
  { name: 'glacier-arc-GL-A6-gate-crasher', map: 'glacier', via: 'MJ8', back: 70, air: 0.15 },
  { name: 'glacier-gap-GL-G2-peak-freight', map: 'glacier', via: 'MK7', back: 120, lip: 1.0 },
  { name: 'glacier-gap-GL-G4-clear-nine', map: 'glacier', via: 'MJ9', back: 120, lip: 1.0 },
  { name: 'yard-gap-HAUL_ROAD', map: 'junkyard', via: 'BFS3', back: 70, lip: 1.2 },
];

const CENSUS = `
  const s = window.__scene, names = {};
  s.traverse((o) => { const n = (o.name || '').split(':').slice(0, 2).join(':'); if (/^(diamond|targets|objects)/.test(n)) names[n] = (names[n] || 0) + 1; });
  return names;`;

async function main() {
  const out = path.resolve(arg('out', path.join(root, 'shots', 'targets')));
  fs.mkdirSync(out, { recursive: true });
  const server = await createServer({ root, configFile: path.join(root, 'vite.config.js'), server: { port: 5193, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
  await server.listen();
  const base = `http://127.0.0.1:${server.config.server.port}/`;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  const report = { census: {}, shots: [] };
  const open = async (q) => {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    const logs = [];
    page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') logs.push(`error: ${m.text()}`); });
    await page.goto(`${base}${q}`, { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.__shotReady, null, { timeout: 240000, polling: 250 });
    return { ctx, page, logs };
  };
  try {
    for (const map of arg('only') ? [] : ['junkyard', 'glacier']) {
      const { ctx, page, logs } = await open(`?map=${map}&drive=1&line=main`);
      await page.evaluate(() => window.__tick(30, { dt: 1 / 60, render: true }));
      // eslint-disable-next-line no-new-func
      const names = await page.evaluate((src) => new Function(src)(), CENSUS);
      report.census[map] = { names, errors: logs.filter((l) => l.startsWith('pageerror')), console: logs.filter((l) => !l.startsWith('pageerror')) };
      console.log(map, JSON.stringify(names), `page errors ${report.census[map].errors.length}`, logs.slice(0, 3).join(' | '));
      await ctx.close();
    }
    if (!process.argv.includes('--census-only')) {
      for (const shot of TARGET_SHOTS) {
        if (arg('only') && !arg('only').split(',').includes(shot.name)) continue;
        const { ctx, page, logs } = await open(`?map=${shot.map}&drive=1&line=main&t=0.1`);
        const note = await page.evaluate(async (sh) => {
          const g = window.__game, r = g.rider;
          g.hud.hidePrompt();
          const L = await import('/src/park/layout.js');
          const k = L.KICKERS.find((q) => q.id === sh.via), rot = ((k.rot || 0) * Math.PI) / 180, sx = Math.sin(rot), sz = Math.cos(rot);
          const x = k.c[0] - sx * (k.L + sh.back), z = k.c[1] - sz * (k.L + sh.back);
          // steer onto the kicker's axis 12 m before its foot, then square over the lip (tools route.mjs's law)
          const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
          const aim = (d) => [k.c[0] - sx * d, k.c[1] - sz * d];
          const ap = g.autopilot;
          ap.input = (rr) => {
            if (rr.mode === 'AIR') return { steer: 0 };
            const along = (rr.x - k.c[0]) * sx + (rr.z - k.c[1]) * sz, [wx, wz] = aim(Math.max(-3, -along - 12));
            return { steer: Math.max(-1, Math.min(1, wrap(Math.atan2(wx - rr.x, wz - rr.z) - rr.heading) * 2.5)) };
          };
          r.respawn('restart', { x, z, heading: rot });
          const tick = (n, render = false) => window.__tick(n, { dt: 1 / 60, render });
          let took = null, t = 0;
          for (let i = 0; i < 60 * 30 && !took; i++) {
            tick(1);
            t += 1 / 60;
            const lipT = (k.c[0] - r.x) * sx + (k.c[1] - r.z) * sz;
            if (sh.lip && r.mode !== 'AIR' && lipT / Math.max(1, r.speed) <= sh.lip) { took = 'lip'; break; }
            if (r.mode === 'AIR' && r.takeoffFrom === k.id) took = 'air';
          }
          if (sh.air) tick(Math.round(sh.air * 60));
          g.hud.hidePrompt();
          // (the stills are of the world: the HUD's zone card and prompt would stand where a guide arcs)
          for (const el of document.querySelectorAll('#hud > *')) el.style.visibility = 'hidden';
          tick(1, true);
          const side = (r.x - k.c[0]) * sz - (r.z - k.c[1]) * sx;
          return `${took} at pz ${r.z.toFixed(1)}, ${side.toFixed(1)} m off the axis, heading ${((r.heading - rot) * 180 / Math.PI).toFixed(0)} deg off, ${r.mode}, ${(r.speedNow * 3.6).toFixed(0)} km/h`;
        }, shot);
        const file = path.join(out, `${shot.name}.png`);
        await page.screenshot({ path: file });
        const errors = logs.filter((l) => l.startsWith('pageerror'));
        console.log(`${shot.name}: ${note}; page errors ${errors.length} ${logs.slice(0, 2).join(' | ')}`);
        report.shots.push({ ...shot, file, note, errors });
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
    await server.close();
  }
  fs.writeFileSync(path.join(out, 'target-shots.json'), JSON.stringify(report, null, 2));
}
main().catch((e) => { console.error(e); process.exit(1); });
