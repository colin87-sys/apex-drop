// Real-touch take-offs on every kicker and rail: drives the BUILT game (dist/) in headless Chromium as a phone held
// landscape, places the rider on each feature's approach (tests/rideall.mjs `setup`: the line, the start point and the
// line's speed there), and plays a real tap through the DevTools protocol (Input.dispatchTouchEvent, as
// tools/touch-check.mjs does) in the feature's gold zone: just before a kicker's lip, in a rail's gold end. The tap
// goes through the game's own gesture recogniser and controls; the steering is the autopilot's line (a thumb's
// carving is not what is tested here). Each feature reports whether the tap was read as a PERFECT POP, the take-off,
// the air and the landing.
//
//   npm run build && node tools/ride-touch.mjs [--out <folder>] [--only id,id] [--kinds kicker,rail]
//
// Writes ride-touch.md and ride-touch.json to --out. Virtual clock as in touch-check (?drive=1, window.__tick).
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import http from 'node:http';
import * as L from '../src/park/layout.js';
import { POP_ZONES } from '../src/park/zones.js';
import { features, setup } from '../tests/rideall.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const dist = path.join(root, 'dist');
const arg = (n, d = null) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : d; };
const out = path.resolve(arg('out', path.join(root, 'shots', 'ride-touch')));
const only = arg('only') ? arg('only').split(',') : null;
const kinds = (arg('kinds') || 'kicker,rail').split(',');
// when the tap starts, in seconds before a kicker's lip: 0.08 lifts the finger at the lip (the ideal tap), 0.25 a
// beat early (still inside the gold zone on every kicker)
const lead = +arg('lead', '0.08');
fs.mkdirSync(out, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.bin': 'application/octet-stream', '.ttf': 'font/ttf', '.png': 'image/png', '.svg': 'image/svg+xml' };
function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let file = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname));
      if (!file.startsWith(dist)) { res.writeHead(403); res.end(); return; }
      if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
      if (!fs.existsSync(file)) { res.writeHead(404); res.end('missing'); return; }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

// ---- the plan for each feature, worked out in Node (the same starts as tests/rideall.mjs)
const DEG = Math.PI / 180;
function plan(feat) {
  const su = setup(feat);
  if (!su.spawn) return { id: feat.id, kind: feat.kind, skip: su.why };
  const pts = su.lineName ? L.LINES[su.lineName].map((p) => [p[0], p[1]]) : [[su.spawn.x, su.spawn.z], ...su.a.pts.map((p) => [p[0], p[1]])];
  const p = { id: feat.id, kind: feat.kind, alt: feat.alt, spawn: su.spawn, speed: su.lineSpeed, pts, line: su.lineFrom };
  if (feat.kind === 'kicker') {
    const k = feat.f, s = L.kickerSpan(k);
    const zone = POP_ZONES.find((z) => z.id === k.id);
    if (!zone) return { ...p, skip: 'no gold zone' };
    p.zone = { px0: zone.px0, px1: zone.px1, pz0: zone.pz0, pz1: zone.pz1 };
    p.kick = { cx: k.c[0], cz: k.c[1], lip: s.lip, rot: (k.rot || 0) * DEG, W: k.W };
  }
  return p;
}

// ---- in the page: place the rider, steer along the points, step until the gesture is due
const PAGE_SETUP = () => {
  const g = window.__game;
  window.__rt = { pts: null };
  // the steering of the plan's line (pure pursuit, the autopilot's look-ahead); every other input is the touches'
  const ci = g.control.input.bind(g.control);
  g.control.input = (r) => {
    const inp = ci(r);
    const P = window.__rt.pts;
    if (!P || r.mode === 'GRIND') return { ...inp, steer: 0 };
    let bi = 0, bt = 0, bd = Infinity;
    for (let i = 0; i + 1 < P.length; i++) {
      const [ax, az] = P[i], [bx, bz] = P[i + 1], vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz || 1;
      const t = Math.max(0, Math.min(i + 2 === P.length ? 1e9 : 1, ((r.x - ax) * vx + (r.z - az) * vz) / l2));
      const d = Math.hypot(ax + vx * t - r.x, az + vz * t - r.z);
      if (d < bd) { bd = d; bi = i; bt = t; }
    }
    let look = Math.max(10, 0.6 * (r.speedNow ?? r.speed)), i = bi, t = bt, tx = 0, tz = 0;
    for (;;) {
      const [ax, az] = P[i], [bx, bz] = P[i + 1], L = Math.hypot(bx - ax, bz - az) || 1, rest = (1 - t) * L;
      if (look <= rest || i + 2 >= P.length) { const u = t + look / L; tx = ax + (bx - ax) * u; tz = az + (bz - az) * u; break; }
      look -= rest; i++; t = 0;
    }
    let err = Math.atan2(tx - r.x, tz - r.z) - r.heading;
    while (err > Math.PI) err -= 2 * Math.PI;
    while (err < -Math.PI) err += 2 * Math.PI;
    const k = r.mode === 'AIR' ? 1 : 2;
    return { ...inp, steer: Math.max(-1, Math.min(1, err * k)) };
  };
  g.start();
};

const PAGE_PLACE = (p) => {
  const g = window.__game, r = g.rider;
  r.respawn('ride-touch', { x: p.spawn.x, z: p.spawn.z, heading: p.spawn.heading });
  r.speed = p.speed;
  // nothing carried over from the feature before: no meter (a double tap would boost), no tap to pair with
  r.meter = 0;
  window.__game.control.lastTapAt = -Infinity;
  window.__rt = { pts: p.pts };
  // the game keeps its last 200 events and drops 100 when it fills: start each feature on an empty log
  window.__events.length = 0;
  window.__ev0 = 0;
};

// step until the tap is due (returns { due, mode, z }) or give up after `maxS` seconds of game time
const PAGE_UNTIL = ({ p, maxS, lead }) => {
  const r = window.__game.rider;
  const t0 = r.time;
  const tick = () => window.__tick(1, { dt: 1 / 60, render: false });
  let inZone = null;
  while (r.time - t0 < maxS) {
    if (p.kind === 'kicker' && inZone && r.mode === 'AIR') return { due: false, mode: r.mode, z: r.z, x: r.x, early: inZone };
    if (p.kind === 'kicker' && r.mode === 'RIDE') {
      const z = p.zone;
      if (r.x >= z.px0 && r.x <= z.px1 && r.z >= z.pz0 && r.z <= z.pz1) {
        const k = p.kick, dx = r.x - k.cx, dz = r.z - k.cz;
        const along = dx * Math.sin(k.rot) + dz * Math.cos(k.rot);
        const toLip = (k.lip - k.cz) - along;
        inZone = { toLip: +toLip.toFixed(2) };
        // a tap takes ~70 ms from touch to lift (the pop is on the lift): start it `lead` s before the lip
        if (toLip / Math.max(r.speed, 1) < lead) return { due: true, mode: r.mode, z: r.z, toLip };
      }
    }
    if (p.kind === 'rail' && r.mode === 'GRIND' && r.grind && r.grind.q && r.grind.q.id === p.id && r.railZone) return { due: true, mode: r.mode, z: r.z };
    tick();
  }
  return { due: false, mode: r.mode, z: r.z, x: r.x };
};

const PAGE_AFTER = ({ maxS }) => {
  const r = window.__game.rider;
  const t0 = r.time;
  let wasAir = false;
  const tick = () => window.__tick(1, { dt: 1 / 60, render: false });
  while (r.time - t0 < maxS) {
    tick();
    if (r.mode === 'AIR' || r.mode === 'GRIND') wasAir = true;
    if (wasAir && r.mode === 'RIDE' && r.time - t0 > 0.3) { for (let k = 0; k < 20; k++) tick(); break; }
  }
  return window.__events.slice(window.__ev0).map((e) => {
    const o = { type: e.type };
    for (const k of ['kind', 'from', 'perfect', 'zone', 'rail', 'how', 'grade', 'airTime', 'reason', 'solid', 'surface', 'speed']) if (e[k] !== undefined) o[k] = typeof e[k] === 'number' ? +e[k].toFixed(2) : e[k];
    return o;
  });
};

function verdict(p, due, ev, gest) {
  const taps = gest.filter((e) => e.type === 'tap').length;
  const pop = ev.find((e) => e.type === 'pop');
  const resp = ev.find((e) => e.type === 'respawn' && e.reason !== 'ride-touch');
  const crash = ev.find((e) => e.type === 'wall');
  if (!due.due && due.early) return { pass: false, why: `left the ground ${due.early.toLip} m before the lip, before the tap was due` };
  if (!due.due) return { pass: false, why: `never in the gold zone (rider ${due.mode} at pz ${due.z.toFixed(0)})` };
  if (!taps) return { pass: false, why: 'the touch was not read as a tap' };
  if (!pop) return { pass: false, why: 'the tap did not pop' };
  if (p.kind === 'kicker') {
    const tk = ev.find((e) => e.type === 'takeoff' && e.from === p.id);
    const land = ev.find((e) => e.type === 'land');
    if (!pop.perfect) return { pass: false, why: 'a pop, not a PERFECT POP', pop, tk, land };
    if (!tk) return { pass: false, why: 'PERFECT POP but no take-off from it', pop, land };
    if (!land) return { pass: false, why: 'never landed', pop, tk };
    const again = ev.filter((e) => e.type === 'takeoff' && e.from === p.id).length > 1;
    if (again) return { pass: false, why: `PERFECT POP came down on its own run-up after ${land.airTime} s, then rolled off the lip`, pop, tk, land };
    if (resp) return { pass: false, why: `respawned (${resp.reason})`, pop, tk, land };
    if (land.grade === 'SKETCHY') return { pass: false, why: `sketchy landing after ${land.airTime} s`, pop, tk, land };
    return { pass: true, why: `PERFECT POP, ${land.airTime} s air, ${land.grade}${crash ? `, then hit ${crash.solid}` : ''}`, pop, tk, land };
  }
  const end = ev.find((e) => e.type === 'grind-end' && e.rail === p.id);
  const land = ev.find((e) => e.type === 'land' && e.from !== undefined);
  if (!end) return { pass: false, why: 'tapped on the rail but no exit', pop };
  if (end.how !== 'perfect') return { pass: false, why: `left the rail by ${end.how}, not a PERFECT POP`, pop, end };
  if (resp) return { pass: false, why: `respawned (${resp.reason})`, pop, end };
  return { pass: true, why: `PERFECT POP off the rail${land ? `, ${land.airTime} s air onto ${land.surface}${land.grade ? ` (${land.grade})` : ''}` : ''}`, pop, end, land };
}

async function main() {
  const list = features().filter((f) => kinds.includes(f.kind) && (!only || only.includes(f.id))).map(plan);
  const srv = await serve();
  const origin = `http://127.0.0.1:${srv.address().port}`;
  const browser = await chromium.launch();
  const results = [];
  const t0 = Date.now();
  try {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => { try { localStorage.setItem('junkyard-jam-guide-seen', '1'); } catch { /* none */ } });
    await page.goto(`${origin}/?line=main&tricks=0&pops=0&drive=1&play=1`, { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.__shotReady && !!window.__game, null, { timeout: 180000, polling: 100 });
    await page.evaluate(PAGE_SETUP);
    // the gesture events the game reads
    await page.evaluate(() => { const g = window.__game; window.__gest = []; const d = g.gestures.drain.bind(g.gestures); g.gestures.drain = () => { const ev = d(); for (const e of ev) window.__gest.push({ type: e.type, dir: e.dir }); return ev; }; });
    const cdp = await ctx.newCDPSession(page);
    const run = (ms) => page.evaluate((n) => window.__tick(n, { dt: 1 / 60, render: false }), Math.max(1, Math.round(ms / (1000 / 60))));
    for (const p of list) {
      if (p.skip) { results.push({ id: p.id, kind: p.kind, pass: null, why: `skipped: ${p.skip}` }); continue; }
      await page.evaluate(PAGE_PLACE, p);
      await page.evaluate(() => { window.__gest.length = 0; });
      const due = await page.evaluate(PAGE_UNTIL, { p, maxS: 30, lead });
      if (due.due) {
        // a real tap: down, a 1.5 px wobble, up, 70 ms in all, in the right half of the screen
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 600, y: 220, id: 1 }] });
        await run(35);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 601.5, y: 219, id: 1 }] });
        await run(35);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      }
      const ev = await page.evaluate(PAGE_AFTER, { maxS: 10 });
      const gest = await page.evaluate(() => window.__gest.slice());
      const v = verdict(p, due, ev, gest);
      if (!v.pass) v.events = ev.slice(0, 12).map((e) => `${e.type}${e.from ? `:${e.from}` : ''}${e.rail ? `:${e.rail}` : ''}${e.how ? `:${e.how}` : ''}${e.kind ? `(${e.kind})` : ''}`).join(' ');
      v.gestures = gest.map((e) => e.type).join(' ');
      v.due = due;
      results.push({ id: p.id, kind: p.kind, alt: p.alt, line: p.line, ...v });
      process.stdout.write(v.pass ? '.' : 'x');
    }
    if (errors.length) console.log(`\npage errors: ${errors.join(' | ')}`);
    await ctx.close();
  } finally {
    await browser.close();
    srv.close();
  }
  const n = results.filter((r) => r.pass !== null);
  const md = [`# Ride-touch: a real tap in the gold zone of every kicker and rail`, '',
    `${n.filter((r) => r.pass).length} of ${n.length} pass (${results.length - n.length} skipped). ${((Date.now() - t0) / 1000).toFixed(0)} s.`, '',
    '| Feature | Kind | Result | What happened |', '| --- | --- | --- | --- |',
    ...results.map((r) => `| ${r.id} | ${r.kind}${r.alt ? ' alt' : ''} | ${r.pass === null ? 'skip' : r.pass ? 'PASS' : '**FAIL**'} | ${r.why} |`), ''].join('\n');
  fs.writeFileSync(path.join(out, 'ride-touch.md'), md);
  fs.writeFileSync(path.join(out, 'ride-touch.json'), JSON.stringify(results, null, 1));
  console.log(`\n${n.filter((r) => r.pass).length} of ${n.length} pass -> ${out}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
