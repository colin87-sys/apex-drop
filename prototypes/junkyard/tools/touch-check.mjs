// Real-touch controls check: drives the BUILT game (dist/) in headless Chromium as an iPhone held landscape,
// with real touch events sent through the DevTools protocol (Input.dispatchTouchEvent: touchStart, a few
// touchMoves along a slightly bowed, imprecise path, touchEnd), exactly as a thumb would, and checks what the
// game does with each gesture in the air: the eight flick directions, a tap, a hold on its own for each grab
// direction, a flick then a hold, three flicks in one big and one medium air, a double tap with a full boost
// meter, a flick off a rail, a finger already down at the take-off, and the landings.
//
//   npm run build && node tools/touch-check.mjs [--out <folder>] [--only name,name] [--shots]
//
// How it stays faithful on software GL: the page runs with ?drive=1, so it draws nothing on its own and this
// tool steps the frames (window.__tick, not rendered) on a virtual clock. The game then times every touch sample
// by that same clock (createGame's `clock`), so a 95 ms flick is 95 ms of game time between touchStart and touchEnd,
// a 400 ms hold is 400 ms of air, and the gesture recogniser and the rider's air see the same seconds as on a
// phone, however slow the software renderer is. The touches themselves are real: Chromium turns them into the
// pointer events (with pointer capture and coalescing) the game listens to. Each scenario loads the page fresh,
// fast-forwards the autopilot on the main line (?line=main&t=…&tricks=0) to the take-off it needs, then hands the
// board over with the game's own start (window.__game.start(), what the first touch does) and plays the gesture.
//
// Writes touch-table.md (gesture -> expected -> actual -> pass/fail) and touch-check.json (every scenario's
// gesture events, game events and a per-frame trace of the trick state) to --out. With --shots it also saves
// stills of a diagonal cork mid-air, a grab with its hint and a three-trick chain with the HUD.
//
// What it cannot cover: real iOS Safari (it is Chromium's touch emulation, so Safari's pointer-event quirks,
// the edge-swipe and the 60/120 Hz sample rate are not exercised), how a real thumb actually moves (the paths
// are modelled), how readable the effects are on a 6-inch screen, and frame-rate dependent feel.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import http from 'node:http';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const dist = path.join(root, 'dist');
const arg = (n, d = null) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : d; };
const out = path.resolve(arg('out', path.join(root, 'shots', 'touch-check')));
const only = arg('only');
const wantShots = process.argv.includes('--shots');
fs.mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DEG = Math.PI / 180;

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.bin': 'application/octet-stream', '.glb': 'model/gltf-binary', '.ttf': 'font/ttf', '.png': 'image/png', '.svg': 'image/svg+xml' };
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

// ---- the take-offs on the main line with the autopilot (tricks off): a fast-forward time a few seconds before
// (the page's ride runs a little ahead of a bare simulation), and the take-off id; staging waits for that take-off
const SPOTS = {
  big: { t: 19.6, off: 20.47, from: 'BFS2', label: 'Sister Two (2.65 s air)' },
  kings: { t: 81, from: 'PLX1', label: 'King One (2.65 s air)' },
  lastSend: { t: 136, from: 'LSK1', label: 'the Last Send (4.0 s air)' },
  medium: { t: 15.0, from: 'BFS1', label: 'Sister One (2.27 s air)' },
  mediumShort: { t: 9.8, from: 'WRC', label: 'WRC (1.88 s air)' },
  short: { t: 116, from: 'K3', label: 'K3 (0.99 s air)' },
  rail: { t: 34.6, rail: 'BTR1', label: 'rail BTR1' },
};

// ---- gestures (screen axes: x right, y down; angles in degrees, 0 = right, 90 = down)
const IDEAL = { right: 0, 'down-right': 45, down: 90, 'down-left': 135, left: 180, 'up-left': -135, up: -90, 'up-right': -45 };
// realistic imprecision: a thumb on a phone misses the diagonals toward the nearer axis by up to ~22 degrees and
// the straight ones by up to ~12; on top of that every stroke bows 4 px off its line (the thumb's arc), always
// toward the side the error is on (the worst case), so the angle the game reads is a few degrees further off still
const ERR = { right: -12, 'down-right': -21, down: 12, 'down-left': 22, left: 10, 'up-left': 22, up: -12, 'up-right': -22 };
const BOW = 4;
const KIND = { right: 'spin', left: 'spin', up: 'flip', down: 'flip', 'up-left': 'cork', 'up-right': 'cork', 'down-left': 'rodeo', 'down-right': 'rodeo' };

function createHarness(page, cdp) {
  let ids = 1;
  const h = {
    /** Advance the game by `ms` milliseconds of its clock (frames of at most 1/60 s, none of them drawn). */
    async run(ms) {
      const n = Math.floor(ms / (1000 / 60) + 1e-6), rest = ms - n * (1000 / 60);
      await page.evaluate(({ n, rest }) => {
        if (n > 0) window.__tick(n, { dt: 1 / 60, render: false });
        if (rest > 0.05) window.__tick(1, { dt: rest / 1000, render: false });
      }, { n, rest });
    },
    async touch(type, pts) { await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts }); },
    /** A finger down at (x, y); returns a handle with move(x, y), up(). */
    async down(x, y) {
      const id = ids++;
      await h.touch('touchStart', [{ x, y, id }]);
      const f = { x, y, id,
        async move(nx, ny) { f.x = nx; f.y = ny; await h.touch('touchMove', [{ x: nx, y: ny, id }]); },
        async up() { await h.touch('touchEnd', []); },
      };
      return f;
    },
    /** A thumb flick: `deg` screen angle, `len` px over `ms`, in `steps` moves along a bowed path, then lift. */
    async flick(deg, { len = 72, ms = 95, steps = 5, bow = 4, at = [610, 215], hold = 0 } = {}) {
      const ux = Math.cos(deg * DEG), uy = Math.sin(deg * DEG);
      const f = await h.down(at[0], at[1]);
      await h.run(14);
      for (let i = 1; i <= steps; i++) {
        const s = i / steps, e = s * s * (3 - 2 * s) * 0.4 + s * 0.6; // speeds up, then eases
        const b = bow * Math.sin(Math.PI * s);
        await f.move(at[0] + ux * len * e - uy * b, at[1] + uy * len * e + ux * b);
        await h.run(ms / steps);
      }
      if (hold) await h.run(hold);
      await f.up();
    },
    async tap({ at = [600, 220], ms = 70 } = {}) {
      const f = await h.down(at[0], at[1]);
      await h.run(ms / 2);
      await f.move(at[0] + 1.5, at[1] - 1);
      await h.run(ms / 2);
      await f.up();
    },
    /** Touch down, keep still for `wait` ms, drag `len` px toward `deg` (with a little error) over `dragMs`, keep it there for `keep` ms, lift. */
    async holdDrag(deg, { wait = 400, len = 56, dragMs = 220, keep = 450, at = [560, 230], f = null } = {}) {
      f = f || await h.down(at[0], at[1]);
      const x0 = f.x, y0 = f.y;
      await h.run(wait);
      if (deg !== null) {
        const ux = Math.cos((deg + 8) * DEG), uy = Math.sin((deg + 8) * DEG);
        for (let i = 1; i <= 6; i++) { await f.move(x0 + ux * len * i / 6, y0 + uy * len * i / 6); await h.run(dragMs / 6); }
      }
      await h.run(keep);
      await f.up();
    },
  };
  return h;
}

// ---- page instrumentation: the gesture events the game reads, and a trace of the trick state each frame
const INSTRUMENT = () => {
  const g = window.__game;
  window.__gest = [];
  const d = g.gestures.drain.bind(g.gestures);
  g.gestures.drain = () => { const ev = d(); for (const e of ev) window.__gest.push({ type: e.type, dir: e.dir, deg: e.dx !== undefined ? Math.round(Math.atan2(e.dy, e.dx) * 180 / Math.PI) : undefined, ms: e.t !== undefined ? Math.round(e.t) : undefined, t: +g.rider.time.toFixed(3), mode: g.rider.mode }); return ev; };
  window.__trace = [];
  const fr = g.frame;
  g.frame = (dt, portrait) => {
    fr(dt, portrait);
    const r = g.rider, st = r.tricks.state, a = st.active;
    const hud = [...document.querySelectorAll('#hud .show, #hud .pop, #hud .trickname.on, #hud .grabhint.on')].map((e) => e.textContent.trim()).filter(Boolean);
    const cur = document.querySelector('#hud .grabhint.on .cur');
    window.__trace.push({ t: +r.time.toFixed(3), mode: r.mode, air: +(r.airTime || 0).toFixed(2), active: a ? `${a.kind}${a.done ? '(done)' : ''}` : null, prog: a && a.target ? +(a.progress / a.target).toFixed(2) : null,
      grab: st.grab, blend: +st.grabBlend.toFixed(2), shifty: +st.shifty.toFixed(2), yaw: +st.yaw.toFixed(2), pitch: +st.pitch.toFixed(2), tilt: +st.tilt.toFixed(2), chain: st.chain, hold: g.gestures.holding(), place: g.gestures.grabPlace && g.gestures.grabPlace(), dir: g.gestures.grabDir && g.gestures.grabDir(), hud, grabCur: cur ? cur.textContent : null });
  };
};

async function stage(page, spot, { takeover = 'air', airTime = 0.12, meter = null } = {}) {
  await page.evaluate(INSTRUMENT);
  const ok = await page.evaluate(({ spot, takeover, airTime, meter }) => {
    const g = window.__game, r = g.rider;
    g.hud.hidePrompt();
    const tick = () => window.__tick(1, { dt: 1 / 60, render: false });
    for (let k = 0; k < 2400; k++) {
      if (spot.rail ? r.mode === 'GRIND' && r.grind && r.grind.q && r.grind.q.id === spot.rail && r.grind.t > 0.12
        : takeover === 'ground' ? r.time >= spot.off - 0.6 // on the run-in, 0.6 s before the take-off
          : r.mode === 'AIR' && r.takeoffFrom === spot.from && r.airTime >= airTime) break;
      tick();
    }
    if (meter !== null) r.meter = meter;
    g.start();
    window.__ev0 = window.__events.length;
    window.__trace.length = 0; window.__gest.length = 0;
    return { mode: r.mode, from: r.takeoffFrom, air: r.airTime, left: r.landing ? r.landing.time - (r.time - r.landingAt) : null, rail: r.grind && r.grind.q ? r.grind.q.id : null };
  }, { spot, takeover, airTime, meter });
  return ok;
}

async function collect(page) {
  return page.evaluate(() => ({
    events: window.__events.slice(window.__ev0).map((e) => {
      const o = { type: e.type };
      for (const k of ['kind', 'dir', 'name', 'grade', 'steps', 'mult', 'from', 'air', 'airTime', 'perfect', 'rail', 'how', 'left']) if (e[k] !== undefined) o[k] = typeof e[k] === 'number' ? +e[k].toFixed(2) : e[k];
      if (e.tricks) o.tricks = e.tricks.map((t) => t.name);
      return o;
    }),
    gestures: window.__gest.slice(),
    trace: window.__trace.slice(),
  }));
}

// helpers for the checks
const starts = (ev) => ev.filter((e) => e.type === 'trick-start');
const landOf = (ev) => ev.find((e) => e.type === 'land');
const airTrace = (tr) => tr.filter((s) => s.mode === 'AIR');
const hudSaw = (tr, re) => airTrace(tr).some((s) => s.hud.some((x) => re.test(x)));
const flicksSeen = (g) => g.filter((e) => e.type === 'flick').map((e) => `${e.dir} (${e.deg}°)`);
const flickDirs = (g) => g.filter((e) => e.type === 'flick').map((e) => e.dir);
const fmtStarts = (ev) => starts(ev).map((e) => e.name).join(' → ') || 'no trick';
const gradeOf = (ev) => (landOf(ev) ? landOf(ev).grade : 'no landing');

const SCENARIOS = [];
for (const dir of Object.keys(IDEAL)) {
  SCENARIOS.push({
    name: `flick-${dir}`, spot: 'big', gesture: `flick ${dir} (${IDEAL[dir] + ERR[dir]}°, ${ERR[dir] > 0 ? '+' : ''}${ERR[dir]}° off), 72 px in 95 ms, ${SPOTS.big.label}`,
    expected: `${dir} read; a ${KIND[dir]}${dir === 'up' ? ' (backflip)' : dir === 'down' ? ' (frontflip)' : ''}, named on screen in the air; clean landing`,
    play: (h) => h.flick(IDEAL[dir] + ERR[dir], { bow: Math.sign(ERR[dir]) * BOW }).then(() => h.run(3200)),
    check: (r) => {
      const st = starts(r.events)[0];
      const ok = flickDirs(r.gestures)[0] === dir && st && st.kind === KIND[dir] && (dir !== 'up' || /BACKFLIP/.test(st.name)) && (dir !== 'down' || /FRONTFLIP/.test(st.name));
      const named = st && hudSaw(r.trace, new RegExp(st.name.replace(/[^A-Z0-9 ]/g, '.')));
      return { pass: !!(ok && named && gradeOf(r.events) !== 'SKETCHY'), actual: `read ${flicksSeen(r.gestures).join(',') || 'nothing'}; ${fmtStarts(r.events)}; ${named ? 'named in the air' : 'no name in the air'}; ${gradeOf(r.events)}` };
    },
  });
}
SCENARIOS.push({
  name: 'tap', spot: 'big', gesture: `tap (70 ms) in the air, ${SPOTS.big.label}`, expected: 'a shifty you can see: the board kicks out (> 30°), SHIFTY named on screen',
  play: (h) => h.tap().then(() => h.run(3000)),
  check: (r) => {
    const st = starts(r.events)[0];
    const amp = Math.max(0, ...airTrace(r.trace).map((s) => Math.abs(s.shifty)));
    const named = hudSaw(r.trace, /SHIFTY/);
    return { pass: !!(st && st.kind === 'shifty' && amp * 0.9 > 30 * DEG && named), actual: `${r.gestures.map((e) => e.type).join(',')}; ${fmtStarts(r.events)}; twist ${Math.round(amp * 0.9 / DEG)}°; ${named ? 'named' : 'no name on screen'}` };
  },
});
// control review C2: grabs by place on an 844 x 390 screen (the row split at 55%: 214 px), riding forward (toe edge
// right). Each row: where the second finger touches, the drag from there (null: still), the grab named.
const GRAB_ROWS = [
  ['place-mute', [640, 120], null, 'MUTE'], ['place-melon', [200, 120], null, '(MELON|METHOD)'],
  ['place-indy', [640, 300], null, 'INDY'], ['place-stalefish', [200, 300], null, 'STALEFISH'],
  ['drag-nose', [200, 150], -90, 'NOSE GRAB'], ['drag-tail', [640, 260], 90, 'TAIL GRAB'],
  ['drag-crail', [640, 330], -90, 'CRAIL'], ['drag-seatbelt', [200, 80], 90, 'SEATBELT'], ['drag-roastbeef', [200, 300], 0, 'ROAST BEEF'],
];
for (const [name, at, deg, grab] of GRAB_ROWS) {
  SCENARIOS.push({
    name: `hold-${name}`, spot: 'big', gesture: `touch down in the air at (${at}), still 400 ms${deg === null ? '' : `, drag ${({ '-90': 'up', 90: 'down', 0: 'right' })[deg]} 56 px over 220 ms`}, keep 450 ms, lift`,
    expected: `a grab within ~150 ms of the touch, ${grab} named with a hint of the four drags; scored on landing`,
    play: (h) => h.holdDrag(deg, { at }).then(() => h.run(2400)),
    check: (r) => {
      const gr = r.events.filter((e) => e.type === 'grab').map((e) => e.name);
      const blend = Math.max(0, ...airTrace(r.trace).map((s) => s.blend));
      const hint = airTrace(r.trace).some((s) => s.hud.some((x) => /(NOSE|CRAIL)(TAIL|SEATBELT)/.test(x)));
      const named = airTrace(r.trace).some((s) => s.grabCur && new RegExp(grab).test(s.grabCur));
      const firstGrab = r.trace.find((s) => s.blend > 0.5);
      const flick = flicksSeen(r.gestures);
      const want = new RegExp(`^(TWEAKED )?${grab}$`);
      return { pass: gr.some((n) => want.test(n)) && blend > 0.9 && named && hint && !flick.length && !starts(r.events).length,
        actual: `${gr.join(',') || 'no grab'} (blend ${blend.toFixed(2)}${firstGrab ? `, held from ${(firstGrab.t - r.trace[0].t).toFixed(2)} s` : ''}); ${flick.length ? `flicks ${flick}` : 'no flick'}; ${named ? 'named' : 'not named'}, ${hint ? 'hint shown' : 'no hint'}; ${gradeOf(r.events)}` };
    },
  });
}
SCENARIOS.push({
  name: 'hold-still', spot: 'big', gesture: 'touch down in the air and keep still 900 ms, lift', expected: 'an INDY grab (no drag)',
  play: (h) => h.holdDrag(null, { wait: 900, keep: 0 }).then(() => h.run(2400)),
  check: (r) => { const gr = r.events.filter((e) => e.type === 'grab').map((e) => e.name); return { pass: gr.some((n) => /INDY/.test(n)), actual: gr.join(',') || 'no grab' }; },
});
SCENARIOS.push({
  name: 'flick-then-hold', spot: 'big', gesture: 'flick right, keep the finger down 700 ms, lift', expected: 'a BS spin that goes bigger while held, with a grab',
  play: (h) => h.flick(IDEAL.right - 8, { hold: 700 }).then(() => h.run(2600)),
  check: (r) => {
    const l = landOf(r.events); const names = l ? l.tricks : [];
    const ext = r.events.some((e) => e.type === 'trick-extend');
    const gr = r.events.some((e) => e.type === 'grab');
    return { pass: !!(starts(r.events)[0] && starts(r.events)[0].kind === 'spin' && ext && gr && gradeOf(r.events) !== 'SKETCHY'), actual: `${fmtStarts(r.events)}${ext ? ', went bigger' : ', not bigger'}${gr ? ', grabbed' : ', no grab'}; landed ${names.join(' + ')} ${gradeOf(r.events)}` };
  },
});
const threeFlicks = (spot, gap, want) => ({
  name: `three-flicks-${spot}-${gap}ms`, spot, gesture: `three flicks (left, up, right) ${gap} ms apart early in ${SPOTS[spot].label}`,
  expected: want === 3 ? 'three distinct tricks, each named as it starts, chain x1.5 → x2 → x2.5, all landed clean' : `${want} distinct tricks landed clean (the third a flourish or buffered if it does not fit)`,
  play: async (h) => { await h.flick(IDEAL.left + 9); await h.run(gap); await h.flick(IDEAL.up - 12); await h.run(gap); await h.flick(IDEAL.right + 11); await h.run(4400); },
  check: (r) => {
    const l = landOf(r.events); const turned = (l ? l.tricks : []).filter((n) => n !== 'SHIFTY' && !/INDY|METHOD|MELON|MUTE|TAIL|STALE|NOSE GRAB|CRAIL|SEATBELT|ROAST/.test(n));
    const chain = r.events.filter((e) => e.type === 'chain').map((e) => `x${e.mult}`);
    return { pass: new Set(turned).size >= want && gradeOf(r.events) !== 'SKETCHY',
      actual: `read ${flicksSeen(r.gestures).join(',')}; started ${fmtStarts(r.events)}; chain ${chain.join(' ') || '-'}; landed ${l ? l.tricks.join(' + ') : '-'} ${gradeOf(r.events)}` };
  },
});
SCENARIOS.push(threeFlicks('kings', 350, 3), threeFlicks('lastSend', 350, 3), threeFlicks('big', 600, 3), threeFlicks('medium', 350, 2), threeFlicks('mediumShort', 300, 2));
SCENARIOS.push({
  name: 'chain-then-grab', spot: 'lastSend', gesture: `three flicks 350 ms apart, then touch down and hold 700 ms, ${SPOTS.lastSend.label}`,
  expected: 'three tricks plus a grab in one air',
  play: async (h) => { await h.flick(IDEAL.left + 9); await h.run(350); await h.flick(IDEAL.up - 12); await h.run(350); await h.flick(IDEAL.right + 11); await h.run(700); await h.holdDrag(null, { wait: 700, keep: 0 }); await h.run(3200); },
  check: (r) => {
    const l = landOf(r.events); const names = l ? l.tricks : [];
    const turned = names.filter((n) => n !== 'SHIFTY' && !/INDY|METHOD|MELON|MUTE|TAIL|STALE|NOSE GRAB|CRAIL|SEATBELT|ROAST/.test(n));
    const gr = names.some((n) => /INDY|METHOD|MUTE|TAIL|STALE/.test(n));
    return { pass: new Set(turned).size >= 3 && gr && gradeOf(r.events) !== 'SKETCHY', actual: `landed ${names.join(' + ') || '-'} ${gradeOf(r.events)}` };
  },
});
SCENARIOS.push({
  name: 'short-air-flick', spot: 'short', gesture: `flick left in ${SPOTS.short.label}`, expected: 'one trick (a 180 or 360), landed clean',
  play: (h) => h.flick(IDEAL.left + 10).then(() => h.run(1600)),
  check: (r) => ({ pass: starts(r.events).length === 1 && gradeOf(r.events) !== 'SKETCHY', actual: `${fmtStarts(r.events)}; landed ${(landOf(r.events) || { tricks: [] }).tricks.join(' + ')} ${gradeOf(r.events)}` }),
});
SCENARIOS.push({
  name: 'short-air-three-flicks', spot: 'short', gesture: `three flicks (left, up, right) 250 ms apart in ${SPOTS.short.label}`,
  expected: 'one trick, or two if a 180 still fits (the rest a shifty or a flourish), landed clean',
  play: async (h) => { await h.flick(IDEAL.left + 9); await h.run(250); await h.flick(IDEAL.up - 12); await h.run(250); await h.flick(IDEAL.right + 11); await h.run(1400); },
  check: (r) => {
    const l = landOf(r.events); const turned = (l ? l.tricks : []).filter((n) => n !== 'SHIFTY');
    return { pass: turned.length >= 1 && turned.length <= 2 && gradeOf(r.events) !== 'SKETCHY', actual: `started ${fmtStarts(r.events)}; landed ${l ? l.tricks.join(' + ') : '-'} ${gradeOf(r.events)}` };
  },
});
SCENARIOS.push({
  name: 'short-air-tap', spot: 'short', gesture: `tap in ${SPOTS.short.label}`, expected: 'a shifty, visible and named',
  play: (h) => h.tap().then(() => h.run(1500)),
  check: (r) => { const named = hudSaw(r.trace, /SHIFTY/); const st = starts(r.events)[0]; return { pass: !!(st && st.kind === 'shifty' && named), actual: `${fmtStarts(r.events)}; ${named ? 'named' : 'no name'}; ${gradeOf(r.events)}` }; },
});
SCENARIOS.push({
  name: 'double-tap-boost-air', spot: 'big', opts: { meter: 1 }, gesture: 'double tap (two 60 ms taps, 140 ms apart) in the air with a full meter',
  expected: 'BOOST (one event); the first tap may be a shifty, the second is not',
  play: async (h) => { await h.tap({ ms: 60 }); await h.run(140); await h.tap({ ms: 60 }); await h.run(2600); },
  check: (r) => { const b = r.events.filter((e) => e.type === 'boost').length; return { pass: b === 1 && starts(r.events).length <= 1, actual: `${b} boost; ${fmtStarts(r.events)}; ${gradeOf(r.events)}` }; },
});
SCENARIOS.push({
  name: 'double-tap-no-meter', spot: 'big', opts: { meter: 0.3 }, gesture: 'double tap in the air with the meter at 30%',
  expected: 'no boost; two taps read as shifties (each visible)',
  play: async (h) => { await h.tap({ ms: 60 }); await h.run(140); await h.tap({ ms: 60 }); await h.run(2600); },
  check: (r) => { const b = r.events.filter((e) => e.type === 'boost').length; return { pass: b === 0 && starts(r.events).length >= 1, actual: `${b} boost; ${fmtStarts(r.events)}; flourish ${r.events.filter((e) => e.type === 'trick-flourish').length}` }; },
});
SCENARIOS.push({
  name: 'double-tap-boost-ground', spot: 'big', opts: { takeover: 'ground', meter: 1 }, gesture: 'double tap on the run-in with a full meter (two 60 ms taps, 140 ms apart)',
  expected: 'BOOST (one event); the first tap may pop, the second does not',
  play: async (h) => { await h.tap({ ms: 60 }); await h.run(140); await h.tap({ ms: 60 }); await h.run(400); },
  check: (r) => { const b = r.events.filter((e) => e.type === 'boost').length; const pops = r.events.filter((e) => e.type === 'pop').length; return { pass: b === 1 && pops <= 1, actual: `${b} boost; ${pops} pop` }; },
});
SCENARIOS.push({
  name: 'rail-pop-flick', spot: 'rail', gesture: 'on a round rail: flick right (8° off)', expected: 'pop off with a spin, named; clean landing',
  play: (h) => h.flick(IDEAL.right + 8).then(() => h.run(2400)),
  check: (r) => {
    const pop = r.events.find((e) => e.type === 'pop'); const st = starts(r.events)[0];
    return { pass: !!(pop && st && st.kind === 'spin' && gradeOf(r.events) !== 'SKETCHY'), actual: `${pop ? 'popped' : 'no pop'}; ${fmtStarts(r.events)}; ${gradeOf(r.events)}` };
  },
});
SCENARIOS.push({
  name: 'rail-pop-diagonal', spot: 'rail', gesture: 'on a round rail: flick up-left (20° off)', expected: 'pop off with a trick (spin or cork)',
  play: (h) => h.flick(IDEAL['up-left'] + 20).then(() => h.run(2400)),
  check: (r) => { const pop = r.events.find((e) => e.type === 'pop'); const st = starts(r.events)[0]; return { pass: !!(pop && st), actual: `${pop ? 'popped' : 'no pop'}; read ${flicksSeen(r.gestures).join(',')}; ${fmtStarts(r.events)}; ${gradeOf(r.events)}` }; },
});
SCENARIOS.push({
  name: 'finger-down-from-ride', spot: 'big', opts: { takeover: 'ground' }, gesture: 'finger already down and still on the run-in, kept down through the take-off for 900 ms of air, lift',
  expected: 'a grab starts soon after the take-off (indy)',
  play: async (h) => {
    const f = await h.down(560, 230);
    for (let k = 0; k < 400; k++) { await h.run(20); if (await h.page.evaluate(() => window.__game.rider.mode === 'AIR')) break; }
    await h.holdDrag(null, { f, wait: 900, keep: 0 });
    await h.run(2400);
  },
  check: (r) => { const gr = r.events.filter((e) => e.type === 'grab').map((e) => e.name); return { pass: gr.length > 0, actual: gr.join(',') || 'no grab' }; },
});

async function main() {
  const srv = await serve();
  const origin = `http://127.0.0.1:${srv.address().port}`;
  const browser = await chromium.launch();
  const results = [];
  try {
    for (const sc of SCENARIOS) {
      if (only && !only.split(',').some((n) => sc.name.startsWith(n))) continue;
      const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      try { await page.addInitScript(() => { try { localStorage.setItem('junkyard-jam-guide-seen', '1'); } catch { /* none */ } }); } catch { /* none */ }
      const spot = SPOTS[sc.spot];
      await page.goto(`${origin}/?line=main&t=${spot.t}&tricks=0&drive=1`, { waitUntil: 'load' });
      await page.waitForFunction(() => !!window.__shotReady && !!window.__game, null, { timeout: 180000, polling: 100 });
      const cdp = await ctx.newCDPSession(page);
      const h = createHarness(page, cdp);
      h.page = page;
      const staged = await stage(page, spot, sc.opts || {});
      await sc.play(h);
      const r = await collect(page);
      let verdict;
      try { verdict = sc.check(r); } catch (e) { verdict = { pass: false, actual: `check failed: ${e.message}` }; }
      if (errors.length) { verdict.pass = false; verdict.actual += `; page errors: ${errors.join(' | ')}`; }
      console.log(`${verdict.pass ? 'PASS' : 'FAIL'}  ${sc.name}: ${verdict.actual}`);
      results.push({ name: sc.name, gesture: sc.gesture, expected: sc.expected, ...verdict, staged, gestures: r.gestures, events: r.events, trace: r.trace });
      await ctx.close();
    }
    if (wantShots) await shots(browser, origin);
  } finally {
    await browser.close();
    srv.close();
  }
  const rows = results.map((x) => `| ${x.name} | ${x.gesture} | ${x.expected} | ${x.actual.replace(/\|/g, '/')} | ${x.pass ? 'PASS' : '**FAIL**'} |`);
  const md = [`# Touch check (${new Date().toISOString().slice(0, 16)}Z)`, '', `${results.filter((x) => x.pass).length} of ${results.length} pass.`, '',
    '| Scenario | Gesture | Expected | Actual | Result |', '| --- | --- | --- | --- | --- |', ...rows, ''].join('\n');
  fs.writeFileSync(path.join(out, 'touch-table.md'), md);
  fs.writeFileSync(path.join(out, 'touch-check.json'), JSON.stringify(results, null, 1));
  console.log(`\n${results.filter((x) => x.pass).length} of ${results.length} pass; table: ${path.join(out, 'touch-table.md')}`);
}

/** Stills: a diagonal cork mid-air, a grab with its hint, a three-trick chain with the HUD. */
async function shots(browser, origin) {
  const take = async (name, spot, play, until) => {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    await page.addInitScript(() => { try { localStorage.setItem('junkyard-jam-guide-seen', '1'); } catch { /* none */ } });
    await page.goto(`${origin}/?line=main&t=${SPOTS[spot].t}&tricks=0&drive=1`, { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.__shotReady && !!window.__game, null, { timeout: 180000, polling: 100 });
    const cdp = await ctx.newCDPSession(page);
    const h = createHarness(page, cdp); h.page = page;
    await stage(page, SPOTS[spot]);
    await play(h);
    for (let k = 0; k < 400 && !(await page.evaluate(until)); k++) await h.run(10);
    await page.evaluate(() => window.__tick(1, { dt: 1 / 60, render: true }));
    await page.screenshot({ path: path.join(out, `${name}.png`) });
    console.log(`shot ${name}.png`);
    await ctx.close();
  };
  await take('cork-mid-air', 'big', (h) => h.flick(IDEAL['up-right'] + ERR['up-right']), () => { const a = window.__game.rider.tricks.state.active; return a && a.kind === 'cork' && a.progress / a.target > 0.4; });
  await take('grab-with-hint', 'big', async (h) => { const f = await h.down(560, 230); await h.run(300); await f.move(560, 200); await h.run(120); await f.move(560, 176); await h.run(250); h.keep = f; },
    () => window.__game.rider.tricks.state.grabBlend > 0.95);
  await take('three-trick-chain', 'lastSend', async (h) => { await h.flick(IDEAL.left + 9); await h.run(350); await h.flick(IDEAL.up - 12); await h.run(350); await h.flick(IDEAL.right + 11); },
    () => { const st = window.__game.rider.tricks.state; return st.list.filter((t) => t.kind !== 'grab' && t.kind !== 'shifty').length >= 3 && st.active && st.active.progress / st.active.target > 0.35; });
}

main().catch((e) => { console.error(e); process.exit(1); });
