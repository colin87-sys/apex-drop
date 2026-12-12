// A clip of one air move, played with real touches (tools/two-thumb/lib.mjs) on the ?drive=1 clock and rendered frame
// by frame, so headless Chromium's slow software WebGL still gives an even 30 fps clip. Serves dist/ as built (build with
// `node tools/combined-build.mjs --shred` for the Shredders air). Portrait 390x844, the main line's big kicker.
//   node tools/moves-reel.mjs --move backflip --out /tmp/reel/backflip.mp4
// Moves: spin-left spin-right spin-540 backflip frontflip double-back cork rodeo grab-tap grab-drag
import { chromium, serve, hands } from './two-thumb/lib.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const move = arg('--move', 'backflip'), out = path.resolve(arg('--out', `/tmp/reel/${move}.mp4`)), fps = 30;
const W = 390, H = 844, R0 = [270, 560], L0 = [120, 640];
// where the move starts: the main line's big kicker (BFS2), or the last big one (LSK1) for doubles
const SPOTS = { big: { url: 't=19.6', from: 'BFS2' }, huge: { url: 't=136', from: 'LSK1' } };
const DEG = Math.PI / 180;
// screen angles: 0 right, -90 up, 90 down
const DIRS = { right: -8, left: 180 + 8, up: -90 - 6, down: 90 - 6, 'up-left': -135, 'up-right': -45, 'down-left': 135, 'down-right': 45 };

const frames = fs.mkdtempSync(path.join(os.tmpdir(), `reel-${move}-`));
let n = 0, acc = 0;
const srv = await serve(); const origin = `http://127.0.0.1:${srv.address().port}`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
const logGap = (p) => p.on('console', (m) => { if (m.text().startsWith('GAP')) console.log(m.text()); });
await page.addInitScript(() => { try { localStorage.setItem('junkyard-jam-guide-seen', '1'); } catch {} });
const MOVES = {
  'spin-left': { spot: 'big', play: (h) => h.flick(DIRS.left, { at: R0 }) },
  'spin-right': { spot: 'big', play: (h) => h.flick(DIRS.right, { at: R0 }) },
  'spin-540': { spot: 'big', play: async (h) => { const f = await h.down(...R0); await h.run(14); await f.flick(DIRS.left, 72, 95); await circle(h, f, 180, -1); await f.up(); } },
  backflip: { spot: 'big', play: (h) => h.flick(DIRS.up, { at: R0 }) },
  frontflip: { spot: 'big', play: (h) => h.flick(DIRS.down, { at: R0 }) },
  'double-back': { spot: 'huge', play: async (h) => { const f = await h.down(...R0); await h.run(14); await f.flick(DIRS.up, 72, 95); await circle(h, f, 360, 1); await f.up(); } },
  cork: { spot: 'big', play: (h) => h.flick(DIRS['up-left'], { at: R0 }) },
  rodeo: { spot: 'big', play: (h) => h.flick(DIRS['down-right'], { at: R0 }) },
  'spin-grab': { spot: 'big', play: async (h) => { await h.flick(DIRS.left, { at: R0 }); await h.run(120); await h.tap(W - 40, 120); } },
  'flip-grab': { spot: 'big', play: async (h) => { await h.flick(DIRS.up, { at: R0 }); await h.run(120); await h.tap(W - 40, 120); } },
  'cork-grab': { spot: 'big', play: async (h) => { await h.flick(DIRS['up-left'], { at: R0 }); await h.run(120); await h.tap(W - 40, 120); } },
  'flip-hold': { spot: 'big', play: async (h) => { const f = await h.down(...R0); await h.run(14); await f.flick(DIRS.up, 72, 95); await h.run(700); await f.up(); } },
  'spin-hold': { spot: 'big', play: async (h) => { const f = await h.down(...R0); await h.run(14); await f.flick(DIRS.left, 72, 95); await h.run(700); await f.up(); } },
  'cork-hold': { spot: 'big', play: async (h) => { const f = await h.down(...R0); await h.run(14); await f.flick(DIRS['up-left'], 72, 95); await h.run(700); await f.up(); } },
  'double-front': { spot: 'huge', play: async (h) => { const f = await h.down(...R0); await h.run(14); await f.flick(DIRS.down, 72, 95); await circle(h, f, 360, 1); await f.up(); } },
  'frontflip-grab': { spot: 'big', play: async (h) => { await h.flick(DIRS.down, { at: R0 }); await h.run(120); await h.tap(W - 40, 120); } },
  'rodeo-grab': { spot: 'big', play: async (h) => { await h.flick(DIRS['down-right'], { at: R0 }); await h.run(120); await h.tap(W - 40, 120); } },
  // (air moves rebuild, the Shredders air) swipe up is the Frontflip, down the Backflip; the thumb kept down tucks;
  // the left thumb's sideways swipe off the lip is the somersault; the grab chart on the left thumb
  'n-frontflip': { spot: 'big', play: (h) => h.flick(DIRS.up, { at: R0 }) },
  'n-backflip': { spot: 'big', play: (h) => h.flick(DIRS.down, { at: R0 }) },
  'n-frontflip-hold': { spot: 'big', play: (h) => h.flick(DIRS.up, { at: R0, hold: 1500 }) },
  'n-double-front': { spot: 'huge', play: (h) => h.flick(DIRS.up, { at: R0, hold: 2600 }) },
  'n-double-back': { spot: 'huge', play: (h) => h.flick(DIRS.down, { at: R0, hold: 2600 }) },
  'n-spin-left': { spot: 'big', play: (h) => h.flick(DIRS.left, { at: R0 }) },
  'n-spin-hold': { spot: 'big', play: (h) => h.flick(DIRS.right, { at: R0, hold: 1500 }) },
  'n-cork': { spot: 'big', play: (h) => h.flick(DIRS['up-left'], { at: R0 }) },
  'n-double-cork': { spot: 'huge', play: (h) => h.flick(DIRS['up-left'], { at: R0 }) },
  'n-tamedog': { spot: 'big', play: async (h) => { const b = await h.down(...L0); await h.run(30); await b.glide(L0[0] + 70, L0[1], 110, 5); await h.run(60); await b.up(); } },
  'n-wildcat': { spot: 'big', play: async (h) => { const b = await h.down(...L0); await h.run(30); await b.glide(L0[0] - 70, L0[1], 110, 5); await h.run(60); await b.up(); } },
  'n-double-tamedog': { spot: 'huge', play: async (h) => { const b = await h.down(...L0); await h.run(30); await b.glide(L0[0] + 70, L0[1], 110, 5); await h.run(60); await b.up(); } },
  'n-tail-front': { spot: 'big', play: async (h) => { await h.flick(DIRS.up, { at: R0 }); await h.run(150); const b = await h.down(...L0); await h.run(30); await b.glide(L0[0], L0[1] - 60, 110, 5); await h.run(900); await b.up(); } },
  // (the cork + Bloody Dracula slice) a cork thrown off the lip, the tail grabbed with the hold thumb, then the second hand
  'n-cork-bloody': { spot: 'big', play: async (h) => { await h.flick(DIRS['up-left'], { at: R0 }); await h.run(150); const b = await h.down(...L0); await h.run(30); await b.glide(L0[0], L0[1] - 60, 110, 5); await h.run(200); await h.tap(W - 60, 300); await h.run(1100); await b.up(); } },
  'n-bloody-front': { spot: 'big', play: async (h) => { await h.flick(DIRS.up, { at: R0 }); await h.run(150); const b = await h.down(...L0); await h.run(30); await b.glide(L0[0], L0[1] - 60, 110, 5); await h.run(200); await h.tap(W - 60, 300); await h.run(800); await b.up(); } },
  'n-nose-spin': { spot: 'big', play: async (h) => { await h.flick(DIRS.left, { at: R0 }); await h.run(100); const b = await h.down(...L0); await h.run(260); await b.glide(L0[0], L0[1] + 60, 110, 5); await h.run(800); await b.up(); } },
  'n-indy-tweak': { spot: 'big', play: async (h) => { await h.run(400); const b = await h.down(...L0); await h.run(30); await b.glide(L0[0] + 60, L0[1], 110, 5); await h.run(250); await b.glide(L0[0] + 120, L0[1] + 10, 200, 5); await h.run(600); await b.up(); } },
  'grab-tap': { spot: 'big', play: async (h) => { await h.run(250); await h.tap(W - 40, 120); } },
  'grab-drag': { spot: 'big', play: async (h) => { await h.run(250); const b = await h.down(...L0); await h.run(100); await b.glide(L0[0], L0[1] - 60, 200); await h.run(700); await b.up(); } },
};
// keep the finger circling round its start after a flick (the cheat sheet's "keep circling")
async function circle(h, f, deg, sense) {
  const cx = f.x - 36 * Math.cos(Math.atan2(f.y - R0[1], f.x - R0[0])), cy = f.y - 36 * Math.sin(Math.atan2(f.y - R0[1], f.x - R0[0]));
  let a = Math.atan2(f.y - cy, f.x - cx); const steps = Math.ceil(deg / 20);
  for (let i = 0; i < steps; i++) { a += sense * 20 * DEG; await f.move(cx + 36 * Math.cos(a), cy + 36 * Math.sin(a)); await h.run(30); }
}

const m = MOVES[move]; if (!m) throw new Error(`no move ${move}`);
const spot = SPOTS[m.spot];
await page.goto(`${origin}/?line=main&${spot.url}&tricks=0&drive=1&air=${process.env.AIR||"shred"}`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__shotReady && !!window.__game, null, { timeout: 240000, polling: 200 });
const cdp = await ctx.newCDPSession(page); const h = hands(page, cdp);
// ride (no frames) to 1.2 s before the take-off, then record
const t0 = await page.evaluate((from) => {
  const g = window.__game, r = g.rider; g.hud.hidePrompt(); g.start();
  for (let k = 0; k < 6000 && !(r.mode === 'AIR' && r.takeoffFrom === from); k++) window.__tick(1, { dt: 1 / 60, render: false });
  return r.time;
}, spot.from);
await page.close();
// second pass: reload and stop 1.2 s before the lip, so the clip shows the run-in
const p2 = await ctx.newPage(); p2.on('pageerror', (e) => errs.push(e.message)); logGap(p2);
await p2.goto(`${origin}/?line=main&${spot.url}&tricks=0&drive=1&air=${process.env.AIR||"shred"}`, { waitUntil: 'load' });
await p2.waitForFunction(() => !!window.__shotReady && !!window.__game, null, { timeout: 240000, polling: 200 });
const cdp2 = await ctx.newCDPSession(p2); const h2 = hands(p2, cdp2);
await p2.evaluate((t) => { const g = window.__game, r = g.rider; g.hud.hidePrompt(); g.start(); while (r.time < t - 1.2) window.__tick(1, { dt: 1 / 60, render: false }); }, t0);
// recording clock: every 1/60 s step, a frame each 1/30 s
// CLOSE=1: a fixed-distance side camera on the rider (3.5 m off, square to the travel), to see the hands and arms
const CLOSE = +(process.env.CLOSE || 0);
const shoot = async () => { await p2.evaluate((close) => {
  if (close) { const r = window.__game.rider, hd = Math.atan2(r.vx, r.vz), x = r.x, y = r.y + 1.0, z = -r.z;
    window.__game.camHold = { pos: [x + Math.cos(hd) * 3.5 * close, y + 0.6, z + Math.sin(hd) * 3.5 * close], at: [x, y, z] }; }
  window.__tick(1, { dt: 1 / 60, render: true }); const a = window.__game.anim; if (a && a.info && a.info.lockGap) console.log('GAP', JSON.stringify(a.info.lockGap)); }, CLOSE); await p2.screenshot({ path: path.join(frames, `f${String(n++).padStart(5, '0')}.png`) }); };
h2.run = async (ms) => {
  acc += ms;
  while (acc >= 1000 / 60 - 1e-6) { acc -= 1000 / 60; if (n % 1 === 0 && stepN++ % 2 === 1) await shoot(); else await p2.evaluate(() => window.__tick(1, { dt: 1 / 60, render: false })); }
};
let stepN = 0;
// run-in until airborne a moment, then the move, then until 1 s after landing
const air = async () => p2.evaluate(() => { const r = window.__game.rider; return r.mode === 'AIR' ? r.airTime : -1; });
for (let k = 0; k < 400 && (await air()) < 0.12; k++) await h2.run(1000 / 60);
await m.play(h2);
await h2.liftAll();
for (let k = 0; k < 600 && (await air()) >= 0; k++) await h2.run(1000 / 60);
await h2.run(1100);
const named = await p2.evaluate(() => (window.__events || []).filter((e) => e.type === 'land').slice(-1).map((e) => ({ grade: e.grade, tricks: (e.tricks || []).map((t) => t.name) }))[0] || null);
await browser.close(); srv.close();
fs.mkdirSync(path.dirname(out), { recursive: true });
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(frames, 'f%05d.png'), '-vf', 'scale=540:-2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', out]);
fs.rmSync(frames, { recursive: true, force: true });
console.log(JSON.stringify({ move, out, frames: n, landed: named, errs }));
