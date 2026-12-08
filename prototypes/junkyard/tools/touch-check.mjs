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
import { JIB, TRICK } from '../src/config.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const dist = path.join(root, 'dist');
const arg = (n, d = null) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : d; };
const out = path.resolve(arg('out', path.join(root, 'shots', 'touch-check')));
const only = arg('only');
const wantShots = process.argv.includes('--shots');
const shotOnly = arg('shot'); // --shot name,name: only these stills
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
  hop: { t: 0.2, from: 'WRD0', label: 'the first drop (0.55 s air)' },
  rail: { t: 34.6, rail: 'BTR1', label: 'rail BTR1' },
  // the half pipe (pipe plan P0): the yard line from its start, handed over at the pipe's top (pz 962), staged by
  // stagePipe to a wall visit and a moment on it
  pipe: { line: 'yard', label: 'The Trough' },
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
    /** Air plan G1/L2: run until the landing prediction says `left` s or less to the touchdown (or `maxMs` passes). */
    async untilLeft(left, maxMs = 4000) {
      return page.evaluate(({ left, maxMs }) => {
        const r = window.__game.rider;
        for (let n = 0; n < maxMs / (1000 / 120); n++) {
          const lv = r.mode === 'AIR' && r.landView ? r.landView() : null;
          if (lv && lv.left <= left) return lv.left;
          window.__tick(1, { dt: 1 / 120, render: false });
        }
        return null;
      }, { left, maxMs });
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
      grab: st.grab, blend: +st.grabBlend.toFixed(2), shifty: +st.shifty.toFixed(2), yaw: +st.yaw.toFixed(2), pitch: +st.pitch.toFixed(2), tilt: +st.tilt.toFixed(2), chain: st.chain, hold: g.gestures.holding(), place: g.gestures.grabPlace && g.gestures.grabPlace(), dir: g.gestures.grabDir && g.gestures.grabDir(), hud, grabCur: cur ? cur.textContent : null, 
      // active-reload plan R1: the timing bar (up, its length, a grab block, the landing hit)
      rings: document.querySelectorAll('#hud .landring, #hud .grabring').length, bar: !!g.barUp, barL: g.bar ? Math.round(g.bar.L) : 0, barGrab: !!(g.bar && g.bar.grab), barHit: g.bar ? g.bar.landHit : null, barGrabbed: g.bar ? g.bar.grabbed : null,
      // the timing circles (coin's feedback): the PEAK circle drawn, where, its state, its inner radius; the bar drawn
      ...(() => { const pc = document.querySelector('#hud .pcirc.pk.on'), pk = g.bar && g.bar.circles && g.bar.circles.peak; const m = pc && /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(pc.style.transform);
        return { peakOn: !!pc, peakXY: m ? [Math.round(+m[1]), Math.round(+m[2])] : null, peakU: pk ? +pk.u.toFixed(3) : null, peakIn: !!(pk && pk.in), peakState: pk ? pk.state : null, tbarOn: !!document.querySelector('#hud .tbar.on'),
          landOn: !!g.landUp, landSnow: !!g.landOnSnow, landU: g.bar && g.bar.circles && g.bar.circles.land ? +g.bar.circles.land.u.toFixed(3) : null, landState: g.bar && g.bar.circles && g.bar.circles.land ? g.bar.circles.land.state : null,
          peakHead: g.peakSweep ? +g.peakSweep.head.toFixed(1) : null, peakWin: g.peakSweep ? g.peakSweep.win.map((v) => +v.toFixed(1)) : null, landPhase: g.landPhase || null, jamChip: (document.querySelector('#hud .jamchip.show') || {}).textContent || null,
          cues: (g.cueFrame || []).map((x) => x.cue), voices: (g.cueFrame || []).map((x) => x.voice).filter(Boolean) }; })(),
      // pipe plan P3: the lip marker drawn, and whether the rider rides up a locked wall
      lip: !!(g.lipMarker && g.lipMarker.state.on), lock: !!(r.wallRide && r.wallRide.lock && r.wallRide.ws > 0) });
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

// pipe plan P0: the moments on a wall a gesture is played at (r the rider, w its wall ride)
const PIPE_WHEN = {
  halfway: 'w && w.ws > 0 && w.d >= w.g.xr * 0.845',
  top: 'w && w.ws > 0 && w.g.xr - w.d < 0.3', // (the last 0.3 m across before the lip)
  gold: 'w && r.wallZone',
  air: 'r.mode === "AIR" && r.airTime > 0.15 && /TRQ/.test(r.takeoffFrom || "")',
};
/** Hand over at the pipe's top, then ride hands-off to the visit-th wall ridden up (1 = the first) and the moment
 * `when`. `slow` (m/s) holds the entry speed and a 46 degree heading on the floor (a hand-steered line). */
async function stagePipe(page, { visit = 1, when = 'gold', slow = 0 } = {}) {
  await page.evaluate(INSTRUMENT);
  return page.evaluate(({ visit, cond, slow }) => {
    const g = window.__game, r = g.rider;
    g.hud.hidePrompt();
    const tick = () => window.__tick(1, { dt: 1 / 60, render: false });
    for (let k = 0; k < 9000 && r.z < 962; k++) tick();
    g.start();
    window.__inp = [];
    const ci = g.control.input.bind(g.control);
    g.control.input = (rr) => { const i = ci(rr); const sig = ['pop', 'tap', 'slash'].filter((n) => i[n]).concat(['flick', 'popDir', 'preFlick', 'release', 'push'].filter((n) => i[n]).map((n) => `${n}:${i[n]}`)); if (sig.length) window.__inp.push({ sig: sig.join(' '), mode: rr.mode, wall: !!rr.wallRide, zone: !!rr.wallZone }); return i; };
    if (slow) {
      const fr = g.frame; let held = 0;
      g.frame = (dt, p) => { if (!r.wallRide && r.mode === 'RIDE' && held < 200 && r.z < 1000) { r.speed = Math.min(r.speed, slow); r.heading = Math.sign(Math.sin(r.heading) || 1) * 0.8; held++; } fr(dt, p); };
    }
    const test = new Function('r', 'w', `return ${cond}`);
    let n = 0, prev = false;
    for (let k = 0; k < 3000; k++) {
      const w = r.wallRide;
      if (w && w.g.q.pipe && w.ws > 0 && !prev) n++;
      prev = !!(w && w.g.q.pipe) || (prev && r.mode === 'AIR');
      if (n >= visit && test(r, w)) break;
      if (r.z > 1150) return { fail: 'left the pipe' };
      tick();
    }
    window.__ev0 = window.__events.length;
    window.__trace.length = 0; window.__gest.length = 0; window.__inp.length = 0;
    const w = r.wallRide;
    return { z: +r.z.toFixed(0), wall: w ? w.g.q.id : null, side: w ? w.g.side : (Math.sin(r.heading) < 0 ? -1 : 1), share: w ? +(w.d / w.g.xr).toFixed(2) : null, ws: w ? +w.ws.toFixed(1) : null, zone: !!r.wallZone, kmh: Math.round(r.speed * 3.6), mode: r.mode };
  }, { visit, cond: PIPE_WHEN[when], slow });
}

async function collect(page) {
  return page.evaluate(() => ({
    events: window.__events.slice(window.__ev0).map((e) => {
      const o = { type: e.type };
      for (const k of ['kind', 'dir', 'name', 'grade', 'steps', 'mult', 'from', 'air', 'airTime', 'perfect', 'rail', 'how', 'left', 'id', 'wall', 'pop', 'time', 'peaked', 'tier', 'set', 'when']) if (e[k] !== undefined) o[k] = typeof e[k] === 'number' ? +e[k].toFixed(2) : e[k];
      if (Number.isFinite(e.t)) o.t = +e.t.toFixed(3); // (pipe plan P2: the sim time, for trick-start after the take-off)
      if (e.tricks) o.tricks = e.tricks.map((t) => t.name);
      return o;
    }),
    gestures: window.__gest.slice(),
    trace: window.__trace.slice(),
    inputs: (window.__inp || []).slice(),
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
// air plan G1: a tap in the air grabs by its quarter (top right MUTE, top left MELON, bottom right INDY, bottom left
// STALEFISH riding forward) and the grab stays on with no finger down until the landing (AUTO_LEVEL)
const latchesOf = (ev) => ev.filter((e) => e.type === 'grab-latch');
const grabsLanded = (ev) => (ev.find((e) => e.type === 'land') ? ev.filter((e) => e.type === 'grab') : []);
for (const [name, at, want] of [['air-tap-top-right', [700, 90], 'MUTE'], ['air-tap-top-left', [150, 90], '(MELON|METHOD)'], ['air-tap-bottom-right', [700, 320], 'INDY'], ['air-tap-bottom-left', [150, 320], 'STALEFISH']]) {
  SCENARIOS.push({
    name, spot: 'big', gesture: `tap (70 ms) at (${at}) 1.0 s into ${SPOTS.big.label}`, expected: `${want.replace(/[()]/g, '').replace('|', ' or ')} latched and held to the landing with no finger down; no shifty`,
    play: (h) => h.run(1000).then(() => h.tap({ at })).then(() => h.run(2600)),
    check: (r) => {
      const l = latchesOf(r.events), g = grabsLanded(r.events), sh = starts(r.events).some((s) => s.kind === 'shifty');
      const ok = l.length === 1 && new RegExp(want).test(l[0].name) && g.length === 1 && new RegExp(`${want}$`).test(g[0].name) && g[0].time > 0.8 && !sh;
      return { pass: ok, actual: `latched ${l.map((e) => e.name).join(',') || '-'}; landed ${g.map((t) => `${t.name} ${t.time.toFixed(2)} s`).join(',') || 'no grab'}; ${sh ? 'SHIFTY' : 'no shifty'}; ${gradeOf(r.events)}` };
    },
  });
}
// control review C2: grabs by place on an 844 x 390 screen (the row split at 55%: 214 px), riding forward (toe edge
// right). Each row: where the second finger touches, the drag from there (null: still), the grab named.
// (the fifth field: the grab with JIB.GRAB_DRAG off, coin's "corner taps only": the drag changes nothing, the place
// picks it, and the hold shows no drag labels)
const GRAB_ROWS = [
  ['place-mute', [640, 120], null, 'MUTE', 'MUTE'], ['place-melon', [200, 120], null, '(MELON|METHOD)', '(MELON|METHOD)'],
  ['place-indy', [640, 300], null, 'INDY', 'INDY'], ['place-stalefish', [200, 300], null, 'STALEFISH', 'STALEFISH'],
  ['drag-nose', [200, 150], -90, 'NOSE GRAB', '(MELON|METHOD)'], ['drag-tail', [640, 260], 90, 'TAIL GRAB', 'INDY'],
  ['drag-crail', [640, 330], -90, 'CRAIL', 'INDY'], ['drag-seatbelt', [200, 80], 90, 'SEATBELT', '(MELON|METHOD)'], ['drag-roastbeef', [200, 300], 0, 'ROAST BEEF', 'STALEFISH'],
];
for (const [name, at, deg, dragGrab, placeGrab] of GRAB_ROWS) {
  const grab = JIB.GRAB_DRAG ? dragGrab : placeGrab;
  SCENARIOS.push({
    name: `hold-${name}`, spot: 'big', gesture: `touch down in the air at (${at}), still 400 ms${deg === null ? '' : `, drag ${({ '-90': 'up', 90: 'down', 0: 'right' })[deg]} 56 px over 220 ms`}, keep 450 ms, lift`,
    expected: JIB.GRAB_DRAG ? `a grab within ~150 ms of the touch, ${grab} named with a hint of the four drags; scored on landing` : `a grab within ~150 ms of the touch, ${grab} picked by where the finger went down (drags off); scored on landing`,
    play: (h) => h.holdDrag(deg, { at }).then(() => h.run(2400)),
    check: (r) => {
      const gr = r.events.filter((e) => e.type === 'grab').map((e) => e.name);
      const blend = Math.max(0, ...airTrace(r.trace).map((s) => s.blend));
      const hint = airTrace(r.trace).some((s) => s.hud.some((x) => /(NOSE|CRAIL)(TAIL|SEATBELT)/.test(x)));
      const named = airTrace(r.trace).some((s) => s.grabCur && new RegExp(grab).test(s.grabCur));
      const firstGrab = r.trace.find((s) => s.blend > 0.5);
      const flick = flicksSeen(r.gestures);
      const want = new RegExp(`^(TWEAKED )?${grab}$`);
      const shown = JIB.GRAB_DRAG ? named && hint : true; // (no drag labels with the drags off)
      return { pass: gr.some((n) => want.test(n)) && blend > 0.9 && shown && !flick.length && !starts(r.events).length,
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
// what the game answered to each flick in the air (A2's lifecycle: start, queue, bigger, check, or a refusal tick)
const ANSWERS = { 'trick-start': 'start', 'trick-queued': 'queued', 'trick-extend': 'bigger', 'trick-check': 'check', 'trick-refused': 'refused', 'trick-flourish': 'flourish', 'trick-counter': 'counter' };
const answersOf = (ev) => ev.filter((e) => ANSWERS[e.type]).map((e) => ANSWERS[e.type] + (e.type === 'trick-refused' && e.why ? `(${e.why})` : ''));
// A2 (FILL): left starts a spin sized to the air; up is another axis, so it queues a flip; right turns the other way,
// so while the spin still turns it checks it (and drops the queue), and once the flip has started it is a flourish or a
// refusal tick. The rows ask that every flick gets an answer and the air lands clean, not for three tricks.
const threeFlicks = (spot, gap) => ({
  name: `three-flicks-${spot}-${gap}ms`, spot, gesture: `three flicks (left, up, right) ${gap} ms apart early in ${SPOTS[spot].label}`,
  expected: TRICK.ONE_AXIS ? 'left starts a FS spin, up is refused (one rotation at a time) or queued, right checks the spin; every flick answered, landed clean' : 'left starts a FS spin, up queues a flip, right checks the spin (or, once the flip has started, flourishes or ticks refused); every flick answered, landed clean',
  play: async (h) => { await h.flick(IDEAL.left + 9); await h.run(gap); await h.flick(IDEAL.up - 12); await h.run(gap); await h.flick(IDEAL.right + 11); await h.run(4400); },
  check: (r) => {
    const l = landOf(r.events); const turned = (l ? l.tricks : []).filter((n) => n !== 'SHIFTY' && !/INDY|METHOD|MELON|MUTE|TAIL|STALE|NOSE GRAB|CRAIL|SEATBELT|ROAST/.test(n));
    const ans = answersOf(r.events); const chain = r.events.filter((e) => e.type === 'chain').map((e) => `x${e.mult}`);
    const first = starts(r.events)[0];
    // (one rotation at a time, TRICK.ONE_AXIS: the up flick on the other axis is refused while the spin turns)
    const second = TRICK.ONE_AXIS ? /^(queued|refused(\(axis\))?)$/ : /^queued$/;
    return { pass: ans.length >= 3 && ans[0] === 'start' && second.test(ans[1]) && !!first && first.kind === 'spin' && turned.length >= 1 && gradeOf(r.events) !== 'SKETCHY',
      actual: `read ${flicksSeen(r.gestures).join(',')}; answered ${ans.join(',')}; started ${fmtStarts(r.events)}; chain ${chain.join(' ') || '-'}; landed ${l ? l.tricks.join(' + ') : '-'} ${gradeOf(r.events)}` };
  },
});
SCENARIOS.push(threeFlicks('kings', 350), threeFlicks('lastSend', 350), threeFlicks('big', 600), threeFlicks('medium', 350), threeFlicks('mediumShort', 300));
SCENARIOS.push({
  name: 'chain-then-grab', spot: 'lastSend', gesture: `three flicks 350 ms apart, then touch down and hold 700 ms, ${SPOTS.lastSend.label}`,
  expected: 'the spin starts, the flip queues, the right flick checks the spin; then the hold grabs: a spin plus a grab, landed clean',
  play: async (h) => { await h.flick(IDEAL.left + 9); await h.run(350); await h.flick(IDEAL.up - 12); await h.run(350); await h.flick(IDEAL.right + 11); await h.run(700); await h.holdDrag(null, { wait: 700, keep: 0 }); await h.run(3200); },
  check: (r) => {
    const l = landOf(r.events); const names = l ? l.tricks : [];
    const turned = names.filter((n) => n !== 'SHIFTY' && !/INDY|METHOD|MELON|MUTE|TAIL|STALE|NOSE GRAB|CRAIL|SEATBELT|ROAST/.test(n));
    const gr = names.some((n) => /INDY|METHOD|MUTE|TAIL|STALE/.test(n));
    const ans = answersOf(r.events);
    return { pass: ans.length >= 3 && ans[0] === 'start' && turned.length >= 1 && gr && gradeOf(r.events) !== 'SKETCHY', actual: `answered ${ans.join(',')}; landed ${names.join(' + ') || '-'} ${gradeOf(r.events)}` };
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
  name: 'air-tap-then-land-tap', spot: 'big', gesture: `tap top right 1.0 s into ${SPOTS.big.label}, tap again as the ring fills`,
  expected: 'MUTE latched; the second tap lets it go and STOMPS; the grab scored',
  play: async (h) => { await h.run(1000); await h.tap({ at: [700, 90] }); await h.untilLeft(0.12); await h.tap({ at: [420, 200], ms: 60 }); await h.run(1500); },
  check: (r) => {
    const l = latchesOf(r.events), g = grabsLanded(r.events), st = r.events.find((e) => e.type === 'stomp');
    return { pass: l.length === 1 && g.length === 1 && !!st && st.kind === 'STOMPED', actual: `latched ${l.map((e) => e.name).join(',') || '-'}; ${st ? st.kind : 'no stomp'}; landed ${g.map((t) => t.name).join(',') || 'no grab'}` };
  },
});
SCENARIOS.push({
  // (the plan's row tapped at 1.2 s; the flick's 360 is done by then on this air, so the tap comes while it turns)
  name: 'air-flick-then-tap', spot: 'big', gesture: `flick left at 0.3 s, tap bottom right while it turns (0.6 s) in ${SPOTS.big.label}`,
  expected: TRICK.FILL ? 'the FS spin keeps its flick size (decision 7: only a held finger goes bigger); INDY scored' : 'the FS spin grows past its flick size (the latch is the hold); INDY scored',
  // (feel pass G1: the world clock makes the big air 22% longer in real time, so the wait to its landing is 3.0 s, was 2.4)
  play: async (h) => { await h.run(300); await h.flick(IDEAL.left + 9); await h.run(200); await h.tap({ at: [700, 320] }); await h.run(3000); },
  check: (r) => {
    const g = grabsLanded(r.events), ext = r.events.filter((e) => e.type === 'trick-extend').length, l = landOf(r.events);
    const line = hudSaw(r.trace, /^FS \d+ · (TWEAKED )?INDY$/); // air plan H1: the grab joins the name line
    return { pass: (TRICK.FILL ? ext === 0 : ext >= 1) && g.length === 1 && /INDY/.test(g[0].name) && line, actual: `${fmtStarts(r.events)}; ${ext} bigger; landed ${l ? l.tricks.join(' + ') : '-'} ${gradeOf(r.events)}; name line ${line ? 'FS · INDY' : 'not seen'}` };
  },
});
SCENARIOS.push({
  // air plan LF1: one landing beat: the stamp at +0.25 s with the air's points, no grade chip or note beside it
  name: 'land-stamp', spot: 'medium', gesture: `flick left at 0.3 s, tap as the ring fills in ${SPOTS.medium.label}`,
  expected: '"STOMPED" stamp 0.2 to 0.35 s after the touchdown with a number; no separate grade chip or STOMPED note',
  play: async (h) => { await h.run(300); await h.flick(IDEAL.left + 9); await h.untilLeft(0.08); await h.tap({ at: [420, 200], ms: 60 }); await h.run(1600); },
  check: (r) => {
    const st = r.events.find((e) => e.type === 'stomp');
    const i = r.trace.findIndex((s, k) => k > 0 && r.trace[k - 1].mode === 'AIR' && s.mode !== 'AIR'), land = i > 0 ? r.trace[i] : null;
    const after = land ? r.trace.slice(i) : [];
    const first = after.find((s) => s.hud.some((x) => /^STOMPED.*\+[1-9][\d,]*$/.test(x)));
    const dt = first ? first.t - land.t : null;
    const chip = after.some((s) => s.hud.some((x) => /^(PERFECT|CLEAN|SKETCHY|GOOD|STOMPED)$/.test(x)));
    return { pass: !!st && st.kind === 'STOMPED' && dt !== null && dt >= 0.2 && dt <= 0.35 && !chip,
      actual: `${st ? st.kind : 'no stomp'}; stamp ${first ? `"${first.hud.find((x) => /^STOMPED/.test(x))}" at +${dt.toFixed(2)} s` : 'not seen'}; ${chip ? 'a separate chip or note' : 'nothing beside it'}` };
  },
});
SCENARIOS.push({
  // air plan S2 + LF1: a plain air pays, and says so
  name: 'land-plain-clean', spot: 'medium', gesture: `no input in ${SPOTS.medium.label}`,
  expected: '"CLEAN · AIR" (or PERFECT · AIR) stamped with its points; an AIR entry scored',
  play: (h) => h.run(3200),
  check: (r) => {
    const stamp = hudAll(r.trace).find((x) => /^(CLEAN|PERFECT) · AIR\+[1-9]/.test(x));
    return { pass: !!stamp, actual: `${stamp ? `"${stamp}"` : 'no AIR stamp'}; HUD ${hudAll(r.trace).filter((x) => /AIR/.test(x)).slice(0, 4).join(' / ') || '-'}` };
  },
});
// ---- active-reload plan R1: the timing bar (the rings are gone since A4)
SCENARIOS.push({
  name: 'bar-shows', spot: 'medium', gesture: `no input in ${SPOTS.medium.label}`,
  expected: 'the bar appears about 0.5 s into the air, with a lime grab block, and is gone 0.2 s after the touchdown; no ring',
  play: (h) => h.run(3000),
  check: (r) => {
    const a = airTrace(r.trace), b = a.filter((s) => s.bar), rings = r.trace.filter((s) => s.rings).length;
    const i = r.trace.findIndex((s, k) => k > 0 && r.trace[k - 1].mode === 'AIR' && s.mode !== 'AIR'), land = i > 0 ? r.trace[i] : null;
    const lastOn = r.trace.filter((s) => s.bar).at(-1);
    const off = land && lastOn ? lastOn.t - land.t : null;
    return { pass: b.length > 0 && b[0].air >= 0.4 && b[0].air <= 0.6 && b.some((s) => s.barGrab) && off !== null && off <= 0.2 && !rings,
      actual: `bar from ${b.length ? b[0].air : '-'} s, length ${b.length ? b[0].barL : '-'} px, grab block ${b.some((s) => s.barGrab) ? 'yes' : 'no'}; last shown ${off === null ? '-' : `${off.toFixed(2)} s after the touchdown`}; ${rings} ring frames` };
  },
});
SCENARIOS.push({
  name: 'bar-none-short', spot: 'hop', gesture: `no input in ${SPOTS.hop.label}`, expected: 'no bar on a hop under 0.8 s',
  play: (h) => h.run(900),
  check: (r) => { const a = airTrace(r.trace); return { pass: a.length > 10 && !a.some((s) => s.bar), actual: `${a.length} air frames, ${a.filter((s) => s.bar).length} with the bar` }; },
});
SCENARIOS.push({
  name: 'bar-stomp', spot: 'medium', gesture: `tap 0.08 s before the touchdown in ${SPOTS.medium.label}`,
  expected: 'the marker in the gold block: the bar flashes STOMPED and the landing is STOMPED',
  play: async (h) => { await h.untilLeft(0.08); await h.tap({ at: [420, 200], ms: 60 }); await h.run(1200); },
  check: (r) => {
    const st = r.events.find((e) => e.type === 'stomp'), hit = r.trace.find((s) => s.barHit);
    return { pass: !!st && st.kind === 'STOMPED' && !!hit && hit.barHit === 'STOMPED', actual: `${st ? st.kind : 'no stomp'}; bar ${hit ? hit.barHit : 'no hit'}` };
  },
});
// ---- active-reload plan R2: the bar's rules (the lime block, the grab cut-off, the jams, two taps an air)
async function untilRider(h, fn, maxMs = 4000) { for (let t = 0; t < maxMs; t += 10) { if (await h.page.evaluate(fn)) return true; await h.run(10); } return false; }
const IN_LIME = () => { const r = window.__game.rider, p = r.peakOf && r.peakOf(); return !!(p && p.block && r.airTime >= (p.block[0] + p.block[1]) / 2); };
// (with ARM 3 W and a fast fall's wider W the pale block starts only a few hundredths after the cut-off: tap just after it)
const AFTER_CUT = () => { const r = window.__game.rider, p = r.peakOf && r.peakOf(); return !!(p && r.airTime >= p.cut + 0.005); };
const jams = (ev) => ev.filter((e) => e.type === 'grab-jam' || e.type === 'land-jam').map((e) => (e.type === 'grab-jam' ? 'grab' : `land ${e.when}`));
// ---- coin's feedback: the PEAK timing circle by the rider instead of the bar at the top
SCENARIOS.push({
  name: 'peak-circle-shows', spot: 'medium', gesture: `no input in ${SPOTS.medium.label}`,
  expected: 'a PEAK circle above the rider, in view and out of the top centre, its inner circle on the border in the lime band; no bar while it is up',
  play: (h) => h.run(3000),
  check: (r) => {
    const a = airTrace(r.trace), on = a.filter((s) => s.peakOn), W = 844, H = 390;
    const top = on.filter((s) => s.peakXY && s.peakXY[1] < 0.22 * H - 1 && Math.abs(s.peakXY[0] - W / 2) < 0.14 * W - 2).length;
    const out = on.filter((s) => !s.peakXY || s.peakXY[0] < 20 || s.peakXY[0] > W - 20 || s.peakXY[1] < 20 || s.peakXY[1] > H - 20).length;
    const both = on.filter((s) => s.tbarOn).length, inBand = on.filter((s) => s.peakIn), border = inBand.some((s) => Math.abs(s.peakU - 1) < 0.08);
    // the restyle (v2-circles2 3.3): the sweep's head reaches 12 o'clock in the window (within 4 degrees on some frame),
    // and is inside the window arc exactly while the marker is in the lime block
    const noon = inBand.some((s) => s.peakHead !== null && Math.abs(s.peakHead) <= 4);
    const arcOk = on.filter((s) => s.peakWin && !s.peakState).every((s) => (s.peakHead >= s.peakWin[0] - 0.5 && s.peakHead <= s.peakWin[1] + 0.5) === s.peakIn || Math.min(Math.abs(s.peakHead - s.peakWin[0]), Math.abs(s.peakHead - s.peakWin[1])) < 3);
    return { pass: on.length > 20 && !top && !out && !both && border && noon && arcOk,
      actual: `${on.length} frames up from ${on.length ? on[0].air : '-'} s at ${on.length ? on[0].peakXY : '-'}; ${top} top-centre, ${out} off screen, ${both} with the bar; ${inBand.length} in the band, border reached ${border ? 'yes' : 'no'}; head at 12 o'clock ${noon ? 'yes' : 'no'}, head in the arc with the block ${arcOk ? 'yes' : 'no'}` };
  },
});
SCENARIOS.push({
  name: 'peak-circle-perfect', spot: 'medium', gesture: `tap top right with the inner circle on the border (the lime block's middle), ${SPOTS.medium.label}`,
  expected: 'PERFECT GRAB, the PEAK circle flashes gold and goes',
  play: async (h) => { await untilRider(h, IN_LIME); await h.tap({ at: [700, 90] }); await h.run(1500); },
  check: (r) => { const l = latchesOf(r.events), p = r.trace.find((s) => s.peakState === 'perfect'), i = r.trace.findIndex((s) => s.peakState === 'perfect'), after = i >= 0 ? r.trace.slice(i + 30).filter((s) => s.peakOn).length : -1;
    const cue = cuesOf(r).find((x) => x.c === 'hit:peak:perfect'), pf = r.trace.find((s) => s.peakState === 'perfect'), near = !!cue && !!pf && Math.abs(cue.t - pf.t) <= 1 / 30 + 1e-6;
    return { pass: l.length === 1 && !!l[0].peaked && !!p && after === 0 && near, actual: `latched ${l.map((e) => `${e.name}${e.peaked ? ' PEAKED' : ''}`).join(',') || '-'}; circle ${p ? 'gold' : '-'}; ${after} frames up 0.5 s later; cue ${cue ? `hit:peak:perfect at ${cue.t}` : '-'} (circle gold at ${pf ? pf.t : '-'})` }; },
});
SCENARIOS.push({
  name: 'peak-circle-none-short', spot: 'short', gesture: `no input in ${SPOTS.short.label}`, expected: 'no PEAK circle on a 1.0 s air (under 1.2 s)',
  play: (h) => h.run(1500),
  check: (r) => { const a = airTrace(r.trace); return { pass: a.length > 10 && !a.some((s) => s.peakOn), actual: `${a.length} air frames, ${a.filter((s) => s.peakOn).length} with the PEAK circle` }; },
});
SCENARIOS.push({
  name: 'land-circle-shows', spot: 'medium', gesture: `no input in ${SPOTS.medium.label}`,
  expected: 'the LAND circle on the snow for at most the last 0.6 s, its inner circle on the border at the touchdown; never with the PEAK circle; no bar',
  play: (h) => h.run(3000),
  check: (r) => {
    const a = airTrace(r.trace), on = a.filter((s) => s.landOn), T = a.length ? a.at(-1).air : 0;
    const both = a.filter((s) => s.landOn && s.peakOn).length, bar = r.trace.filter((s) => s.tbarOn).length, snow = on.filter((s) => s.landSnow).length;
    const lastU = on.length ? on.at(-1).landU : null;
    // the restyle (v2-circles2 3.3): the phases in order early, good, gold, never a step back
    const order = { early: 0, good: 1, gold: 2 }, ph = on.map((s) => s.landPhase).filter(Boolean);
    const back = ph.some((x, i) => i && order[x] < order[ph[i - 1]]), seq = [...new Set(ph)].join('>');
    return { pass: on.length > 10 && on[0].air >= T - 0.62 && !both && !bar && snow > on.length / 2 && lastU !== null && Math.abs(lastU - 1) < 0.08 && !back && ph.at(-1) === 'gold',
      actual: `up ${on.length} frames from ${on.length ? on[0].air : '-'} s of ${T} s, ${snow} on the snow; inner ${lastU} at the last frame; ${both} with the PEAK circle; ${bar} bar frames; phases ${seq}${back ? ' (stepped back)' : ''}` };
  },
});
SCENARIOS.push({
  name: 'land-circle-stomp', spot: 'medium', gesture: `tap 0.08 s before the touchdown in ${SPOTS.medium.label}`,
  expected: 'the inner circle in the gold band: STOMPED, the circle flashes gold',
  play: async (h) => { await h.untilLeft(0.08); await h.tap({ at: [420, 200], ms: 60 }); await h.run(1200); },
  check: (r) => { const st = r.events.find((e) => e.type === 'stomp'), f = r.trace.find((s) => s.landState === 'STOMPED'), cue = cuesOf(r).find((x) => x.c === 'hit:land:perfect'), ld = r.events.find((e) => e.type === 'land');
    const before = !!cue && !!ld && cue.t <= ld.t + 1e-6, n = cueNames(r).filter((c) => c.startsWith('hit:land')).length;
    return { pass: !!st && st.kind === 'STOMPED' && !!f && before && n === 1, actual: `${st ? st.kind : 'no stomp'}; circle ${f ? f.landState : '-'}; cue ${cue ? `at ${cue.t}` : '-'} (touchdown ${ld ? ld.t : '-'}), ${n} landing cue(s)` }; },
});
// v2-circles2 A1: the cues heard on each frame
const cuesOf = (r) => r.trace.flatMap((s) => (s.cues || []).map((c) => ({ c, t: s.t })));
const cueNames = (r) => cuesOf(r).map((x) => x.c);
// the restyle (v2-circles2 3.3): a GOOD tap, a STOMP just after the touchdown (D1), no tap at all
const IN_GOOD = () => { const r = window.__game.rider, lv = r.mode === 'AIR' && r.landView ? r.landView() : null; return !!(lv && lv.left <= 2 * lv.W); };
SCENARIOS.push({
  name: 'land-circle-good', spot: 'medium', gesture: `tap 2 W before the touchdown (the pale block) in ${SPOTS.medium.label}`,
  expected: 'GOOD: the LAND circle shows GOOD, no STOMP',
  play: async (h) => { await untilRider(h, IN_GOOD); await h.tap({ at: [420, 200], ms: 60 }); await h.run(1200); },
  check: (r) => { const st = r.events.find((e) => e.type === 'stomp'), f = r.trace.find((s) => s.landState), c = cueNames(r);
    return { pass: (!st || st.kind !== 'STOMPED') && !!f && f.landState === 'GOOD' && c.includes('hit:land:good') && !c.includes('hit:land:perfect'), actual: `${st ? st.kind : 'no stomp'}; circle ${f ? f.landState : '-'}; cues ${c.filter((x) => x.startsWith('hit')).join(',') || '-'}` }; },
});
SCENARIOS.push({
  name: 'land-circle-late-stomp', spot: 'medium', gesture: `tap just after the touchdown (within LANDING.AFTER) in ${SPOTS.medium.label}`,
  expected: 'the late STOMP: STOMPED, and the LAND circle shows it (D1)',
  play: async (h) => { await untilRider(h, () => window.__game.rider.mode !== 'AIR' && window.__game.rider.airTime === 0 || window.__game.rider.mode === 'RIDE'); await h.tap({ at: [420, 200], ms: 60 }); await h.run(1200); },
  check: (r) => { const st = r.events.find((e) => e.type === 'stomp'), f = r.trace.find((s) => s.landState === 'STOMPED'), n = cueNames(r).filter((c) => c === 'hit:land:perfect').length;
    return { pass: !!st && st.kind === 'STOMPED' && !!f && n === 1, actual: `${st ? st.kind : 'no stomp'}; circle ${f ? f.landState : '-'}; ${n} perfect cue(s)` }; },
});
SCENARIOS.push({
  name: 'land-circle-early', spot: 'medium', gesture: `tap top right in the lime block, then tap just after the grab cut-off, ${SPOTS.medium.label}`,
  expected: 'an early landing jam: the LAND circle greys (jam), the chip says EARLY',
  play: async (h) => { await untilRider(h, IN_LIME); await h.tap({ at: [700, 90] }); await untilRider(h, AFTER_CUT); await h.tap({ at: [420, 200], ms: 60 }); await h.run(1500); },
  check: (r) => { const j = jams(r.events), chip = r.trace.find((s) => s.jamChip), st = r.trace.find((s) => s.landState === 'jam');
    const miss = cueNames(r).filter((c) => c === 'miss').length;
    return { pass: j.includes('land EARLY') && !!chip && chip.jamChip === 'EARLY' && !!st && miss === 1, actual: `jams ${j.join(',') || '-'}; chip ${chip ? chip.jamChip : '-'}; circle ${st ? 'jam' : '-'}; ${miss} miss cue(s)` }; },
});
SCENARIOS.push({
  name: 'peak-circle-late', spot: 'medium', gesture: `tap top right after the grab cut-off, then tap 0.08 s before the touchdown, ${SPOTS.medium.label}`,
  expected: 'a grab jam, the chip says GRAB LATE, and the landing tap still STOMPS',
  play: async (h) => { await untilRider(h, AFTER_CUT); await h.tap({ at: [700, 90] }); await h.untilLeft(0.08); await h.tap({ at: [420, 200], ms: 60 }); await h.run(1200); },
  check: (r) => { const j = jams(r.events), chip = r.trace.find((s) => s.jamChip), st = r.events.find((e) => e.type === 'stomp');
    const c = cueNames(r);
    return { pass: j.join() === 'grab' && !!chip && chip.jamChip === 'GRAB LATE' && !!st && st.kind === 'STOMPED' && c.includes('miss') && c.includes('hit:land:perfect'), actual: `jams ${j.join(',') || '-'}; chip ${chip ? chip.jamChip : '-'}; ${st ? st.kind : 'no stomp'}; cues ${c.filter((x) => x === 'miss' || x.startsWith('hit')).join(',')}` }; },
});
SCENARIOS.push({
  name: 'peak-circle-plain', spot: 'medium', gesture: `tap top right after the PEAK circle shows, before the lime block, ${SPOTS.medium.label}`,
  expected: 'a plain grab: the circle goes white (plain), the dull click, no PERFECT cue',
  play: async (h) => { await untilRider(h, () => { const g = window.__game, r = g.rider, p = r.peakOf && r.peakOf(); return !!(g.peakUp && p && p.block && r.airTime < p.block[0] - 0.08); }); await h.tap({ at: [700, 90] }); await h.run(1500); },
  check: (r) => { const l = latchesOf(r.events), p = r.trace.find((s) => s.peakState === 'plain'), c = cueNames(r);
    return { pass: l.length === 1 && !l[0].peaked && !!p && c.includes('hit:peak:good') && !c.includes('hit:peak:perfect'), actual: `latched ${l.map((e) => `${e.name}${e.peaked ? ' PEAKED' : ''}`).join(',') || '-'}; circle ${p ? 'plain' : '-'}; cues ${c.filter((x) => x.startsWith('hit')).join(',') || '-'}` }; },
});
SCENARIOS.push({
  name: 'cues-off', spot: 'medium', url: '&cues=0', gesture: `?cues=0: tap 0.08 s before the touchdown in ${SPOTS.medium.label}`,
  expected: 'STOMPED as ever; the cues are named but no cue voice plays',
  play: async (h) => { await h.untilLeft(0.08); await h.tap({ at: [420, 200], ms: 60 }); await h.run(1200); },
  check: (r) => { const st = r.events.find((e) => e.type === 'stomp'), c = cueNames(r), v = r.trace.flatMap((s) => s.voices || []);
    return { pass: !!st && st.kind === 'STOMPED' && c.includes('hit:land:perfect') && !v.length, actual: `${st ? st.kind : 'no stomp'}; ${c.length} cues, ${v.length} voices` }; },
});
SCENARIOS.push({
  name: 'land-circle-no-tap', spot: 'medium', gesture: `no input in ${SPOTS.medium.label}`,
  expected: 'no result on the LAND circle; it fades after the touchdown',
  play: (h) => h.run(3000),
  check: (r) => { const f = r.trace.filter((s) => s.landState), on = r.trace.filter((s) => s.landOn), last = on.length ? on.at(-1).t : null, td = (r.events.find((e) => e.type === 'land') || {}).t;
    const res = cueNames(r).filter((c) => c === 'miss' || c.startsWith('hit')), ticks = cueNames(r).filter((c) => /^tick\d$/.test(c) || c === 'land-open');
    return { pass: !f.length && on.length > 10 && td !== undefined && last !== null && last <= td + 0.3 && !res.length && ticks.join() === 'tick1,tick2,tick3,land-open',
      actual: `${f.length} frames with a result; up ${on.length} frames, last ${last} s, touchdown ${td} s; result cues ${res.join(',') || 'none'}; ${ticks.join(',')}` }; },
});
SCENARIOS.push({
  name: 'bar-grab-perfect', spot: 'medium', gesture: `tap top right with the marker in the lime block, ${SPOTS.medium.label}`,
  expected: 'PERFECT GRAB: MUTE latched PEAKED, the bar shows the grab taken',
  play: async (h) => { await untilRider(h, IN_LIME); await h.tap({ at: [700, 90] }); await h.run(2000); },
  check: (r) => { const l = latchesOf(r.events); const g = r.trace.find((s) => s.barGrabbed); return { pass: l.length === 1 && !!l[0].peaked && !!g && g.barGrabbed === 'perfect', actual: `latched ${l.map((e) => `${e.name}${e.peaked ? ' PEAKED' : ''}`).join(',') || '-'}; bar ${g ? g.barGrabbed : '-'}` }; },
});
SCENARIOS.push({
  name: 'bar-grab-late-jam', spot: 'medium', gesture: `tap top right after the grab cut-off, then tap 0.08 s before the touchdown, ${SPOTS.medium.label}`,
  expected: 'a grab jam (no grab), and the landing tap still STOMPS',
  play: async (h) => { await untilRider(h, AFTER_CUT); await h.tap({ at: [700, 90] }); await h.untilLeft(0.08); await h.tap({ at: [420, 200], ms: 60 }); await h.run(1200); },
  check: (r) => { const st = r.events.find((e) => e.type === 'stomp'), j = jams(r.events); return { pass: j.join() === 'grab' && !latchesOf(r.events).length && !!st && st.kind === 'STOMPED', actual: `jams ${j.join(',') || '-'}; latched ${latchesOf(r.events).length}; ${st ? st.kind : 'no stomp'}` }; },
});
SCENARIOS.push({
  name: 'bar-land-early-jam', spot: 'medium', gesture: `tap top right in the lime block, then tap just after the grab cut-off (before the pale block), ${SPOTS.medium.label}`,
  expected: 'an early landing jam: no STOMP, the landing graded as with no touch (never a bail)',
  play: async (h) => { await untilRider(h, IN_LIME); await h.tap({ at: [700, 90] }); await untilRider(h, AFTER_CUT); await h.tap({ at: [420, 200], ms: 60 }); await h.untilLeft(0.08); await h.tap({ at: [420, 200], ms: 60 }); await h.run(1200); },
  check: (r) => { const j = jams(r.events), st = r.events.find((e) => e.type === 'stomp'), l = landOf(r.events); return { pass: j.includes('land EARLY') && !st && !!l, actual: `jams ${j.join(',') || '-'}; ${st ? st.kind : 'no stomp'}; landed ${gradeOf(r.events)}` }; },
});
SCENARIOS.push({
  name: 'bar-two-taps-only', spot: 'medium', gesture: `tap top right in the lime block, tap bottom left 0.15 s later, then tap 0.08 s before the touchdown, ${SPOTS.medium.label}`,
  expected: 'one grab (the second quarter does nothing), no jam, STOMPED',
  play: async (h) => { await untilRider(h, IN_LIME); await h.tap({ at: [700, 90] }); await h.run(150); await h.tap({ at: [150, 320] }); await h.untilLeft(0.08); await h.tap({ at: [420, 200], ms: 60 }); await h.run(1200); },
  check: (r) => { const l = latchesOf(r.events), st = r.events.find((e) => e.type === 'stomp'), j = jams(r.events); return { pass: l.length === 1 && !j.length && !!st && st.kind === 'STOMPED', actual: `latched ${l.map((e) => e.name).join(',') || '-'}; jams ${j.join(',') || '-'}; ${st ? st.kind : 'no stomp'}` }; },
});
SCENARIOS.push({
  // (was air-grab-ring-short-air: the grab ring is gone since active-reload A4)
  name: 'bar-short-air-tap', spot: 'short', gesture: `tap top right at 0.3 s in ${SPOTS.short.label} (0.4 s is past the grab cut-off)`,
  expected: 'the bar with no lime block on a 1.0 s air; the tap still grabs',
  play: (h) => h.run(300).then(() => h.tap({ at: [700, 90] })).then(() => h.run(1300)),
  check: (r) => { const a = airTrace(r.trace), g = a.filter((s) => s.barGrab).length, b = a.filter((s) => s.bar).length, l = latchesOf(r.events); return { pass: b > 0 && !g && l.length === 1, actual: `bar ${b} frames, ${g} with a lime block; latched ${l.map((e) => e.name).join(',') || '-'}` }; },
});
SCENARIOS.push({
  name: 'short-air-tap', spot: 'short', gesture: `tap in ${SPOTS.short.label}`, expected: 'a grab (air plan G1: no ring on a short air, a tap still grabs), no shifty',
  play: (h) => h.run(250).then(() => h.tap()).then(() => h.run(1300)),
  check: (r) => { const l = latchesOf(r.events), sh = starts(r.events).some((s) => s.kind === 'shifty'); return { pass: l.length === 1 && !sh, actual: `latched ${l.map((e) => e.name).join(',') || '-'}; landed ${grabsLanded(r.events).map((t) => t.name).join(',') || 'no grab'}; ${gradeOf(r.events)}` }; },
});
SCENARIOS.push({
  name: 'double-tap-boost-air', spot: 'big', opts: { meter: 1 }, gesture: 'double tap (two 60 ms taps, 140 ms apart) in the air with a full meter',
  expected: 'BOOST (one event); the first tap may be a shifty, the second is not',
  play: async (h) => { await h.tap({ ms: 60 }); await h.run(140); await h.tap({ ms: 60 }); await h.run(2600); },
  check: (r) => { const b = r.events.filter((e) => e.type === 'boost').length; return { pass: b === 1 && starts(r.events).length <= 1, actual: `${b} boost; ${fmtStarts(r.events)}; ${gradeOf(r.events)}` }; },
});
SCENARIOS.push({
  name: 'double-tap-no-meter', spot: 'big', opts: { meter: 0.3 }, gesture: 'double tap in the air with the meter at 30%',
  expected: 'no boost; the taps grab (air plan G1: the same quarter twice is one grab)',
  play: async (h) => { await h.run(300); await h.tap({ ms: 60 }); await h.run(140); await h.tap({ ms: 60 }); await h.run(2300); },
  check: (r) => { const b = r.events.filter((e) => e.type === 'boost').length; const l = latchesOf(r.events); return { pass: b === 0 && l.length === 1, actual: `${b} boost; latched ${l.map((e) => e.name).join(',') || '-'}; ${fmtStarts(r.events)}` }; },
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

// ---- the half pipe (pipe plan P0, section 1.4 and 9; P1: the lock-on and the pop law; P2: the take-off rules: a
// diagonal pops with its spin, the duck's lift is a charged pop)
const wallTakeoff = (ev) => ev.find((e) => e.type === 'takeoff' && e.kind === 'quarter');
const wallKind = (ev) => { const k = wallTakeoff(ev); if (k) return `air ${k.air} s${k.pop ? ' popped' : ''}`; const w = ev.find((e) => e.type === 'wall' && e.kind); return w ? `wall ${w.kind}` : 'nothing'; };
const readOf = (r) => r.inputs.map((i) => `${i.sig} [${i.mode}${i.wall ? ', wall' : ''}${i.zone ? ', gold' : ''}]`).join('; ') || 'nothing read';
const hudAll = (tr) => [...new Set(tr.flatMap((s) => s.hud))];
/** Pipe plan P2 (A6): the wall's take-off popped with that direction and its spin started within 0.05 s of it. */
const thrownAt = (r, dir) => {
  const k = wallTakeoff(r.events); if (!k || !k.pop || !k.set || k.set.dir !== dir) return false;
  const st = r.events.find((e) => e.type === 'trick-start' && e.t >= k.t - 1e-9);
  return !!(st && st.t - k.t <= 0.05 + 1e-9);
};
/** Pipe plan P3 (A9): HUD text within 0.1 s of the wall's take-off, and the lip marker drawn exactly while locked. */
const a9 = (r) => {
  const k = wallTakeoff(r.events);
  const said = !k || r.trace.some((s) => s.t >= k.t - 1e-6 && s.t <= k.t + 0.1 + 1e-6 && s.hud.some((x) => /(POP|AIR) \+\d/.test(x)));
  const ring = r.trace.every((s) => s.lip === s.lock);
  return { ok: said && ring, note: `${said ? '' : 'no HUD at the take-off; '}${ring ? '' : 'marker not drawn while locked; '}` };
};
const PIPE_ROWS = [
  // the owner's case: a hand-steered line (56 km/h entry, 46 degrees) carves the first wall; a tap or flick up near its
  // top is read and does nothing
  { name: 'pipe-carve-tap', stage: { visit: 1, when: 'top', slow: 15.5 }, gesture: 'tap just under the lip of the first wall (entry held at 56 km/h, a line that carved before P1)', play: (h) => h.tap(),
    expected: 'pipe plan P1: the wall locks on; the tap pops at the lip, an air of 1.05 s or more', check: (r) => { const k = wallTakeoff(r.events); return !!(k && k.pop && k.air >= 1.05); } },
  { name: 'pipe-carve-flick-up', stage: { visit: 1, when: 'halfway', slow: 15.5 }, gesture: 'flick up halfway up the first wall (entry held at 56 km/h)', play: (h) => h.flick(IDEAL.up + ERR.up),
    expected: 'pipe plan P1: the flick up is kept for the lip and pops there, an air of 1.05 s or more', check: (r) => { const k = wallTakeoff(r.events); return !!(k && k.pop && k.air >= 1.05); } },
  // hands-off, the fourth wall is fast enough: a tap in the gold zone is a PERFECT POP
  { name: 'pipe-gold-tap', stage: { visit: 4, when: 'gold' }, gesture: 'tap in the gold zone (fourth wall, hands-off line)', play: (h) => h.tap(),
    expected: 'a popped air off the wall, PERFECT POP on screen', check: (r) => { const k = wallTakeoff(r.events); return !!(k && k.pop) && hudAll(r.trace).some((x) => /PERFECT POP/.test(x)) && r.events.some((e) => e.type === 'pop' && e.perfect); } },
  { name: 'pipe-gold-flick-up-left', stage: { visit: 4, when: 'gold' }, gesture: 'flick up-left in the gold zone (fourth wall)', play: (h) => h.flick(IDEAL['up-left'] + ERR['up-left']),
    expected: 'pipe plan P2: a pop with popDir up-left; its spin starts at the take-off (within 0.05 s)', check: (r) => thrownAt(r, 'up-left') },
  { name: 'pipe-gold-flick-up-right', stage: { visit: 4, when: 'gold' }, gesture: 'flick up-right in the gold zone (fourth wall)', play: (h) => h.flick(IDEAL['up-right'] + ERR['up-right']),
    expected: 'pipe plan P2: a pop with popDir up-right; its spin starts at the take-off (within 0.05 s)', check: (r) => thrownAt(r, 'up-right') },
  // pipe plan P4: the push-off (a flick away from the wall, the left wall: right) and the handplant (a drag down kept
  // through a slow lip)
  // active-reload plan A4: a wall air of 0.8 s or more gets the timing bar; a push-off does not
  { name: 'pipe-bar', stage: { visit: 4, when: 'gold' }, gesture: 'tap in the gold zone (fourth wall): a wall air of about 1.3 s', play: (h) => h.tap(),
    expected: 'the timing circles show in the wall air (the LAND circle at least), no bar', check: (r) => { const a = r.trace.filter((s) => s.mode === 'AIR'); return a.length > 30 && a.some((s) => s.bar) && a.some((s) => s.landOn) && !r.trace.some((s) => s.tbarOn); } },
  { name: 'pipe-push-off-no-bar', stage: { visit: 4, when: 'halfway' }, gesture: 'flick right (away) high on the fourth wall', play: (h) => h.flick(IDEAL.right + ERR.right),
    expected: 'a push-off with no timing circle', check: (r) => { const k = r.events.find((e) => e.type === 'takeoff' && e.kind === 'push'); return !!k && !r.trace.some((s) => s.mode === 'AIR' && (s.bar || s.peakOn || s.landOn)); } },
  { name: 'pipe-push-off', stage: { visit: 4, when: 'halfway' }, gesture: 'flick right (away) high on the fourth wall (the left one)', play: (h) => h.flick(IDEAL.right + ERR.right),
    expected: 'pipe plan P4: a push take-off, PUSH-OFF on screen, landed back on the wall', check: (r) => { const k = r.events.find((e) => e.type === 'takeoff' && e.kind === 'push'); const l = k && r.events.find((e) => e.type === 'land' && e.t > k.t); return !!(k && l && hudAll(r.trace).some((x) => /PUSH-OFF/.test(x))); } },
  { name: 'pipe-handplant', stage: { visit: 1, when: 'halfway', slow: 15.5 }, gesture: 'drag down 45 px and keep it 1.2 s, halfway up the first wall (entry held at 56 km/h)',
    play: async (h) => { const f = await h.down(610, 215); for (let k = 1; k <= 5; k++) { await f.move(610, 215 + 9 * k); await h.run(40); } await h.run(1200); await f.up(); },
    expected: 'pipe plan P4: HANDPLANT on the lip, then back down the wall', check: (r) => { const e = r.events.find((x) => x.type === 'wall-plant' && x.kind === undefined && x.name === 'HANDPLANT'); return !!e && hudAll(r.trace).some((x) => /HANDPLANT/.test(x)); } },
  // (pipe plan P5: the fourth wall's hands-off air on the level floor is too short for a flip, so the row pops it first)
  { name: 'pipe-air-flick-up', stage: { visit: 4, when: 'gold' }, gesture: 'tap in the gold zone, then flick up 0.15 s after leaving the lip (fourth wall)',
    play: async (h) => {
      await h.tap();
      for (let k = 0; k < 120 && !(await h.page.evaluate(() => { const r = window.__game.rider; return r.mode === 'AIR' && r.airTime > 0.15; })); k++) await h.run(1000 / 60);
      await h.flick(IDEAL.up + ERR.up);
    },
    expected: 'a BACKFLIP named in the air, landed back on the wall', check: (r) => { const st = starts(r.events)[0]; const l = landOf(r.events); return !!(st && /BACKFLIP/.test(st.name) && l && /TRQ/.test(l.wall || '')); } },
];
for (const row of PIPE_ROWS) {
  SCENARIOS.push({
    name: row.name, spot: 'pipe', pipe: row.stage, gesture: row.gesture, expected: row.expected,
    play: (h) => row.play(h).then(() => h.run(2600)),
    check: (r) => ({ pass: !!row.check(r) && a9(r).ok, actual: `${a9(r).note}at ${r.staged.wall || r.staged.mode} ${r.staged.share != null ? `${Math.round(r.staged.share * 100)}% across, ws ${r.staged.ws}` : ''}${r.staged.zone ? ' (gold)' : ''} ${r.staged.kmh} km/h; read ${readOf(r)}; ${wallKind(r.events)}; ${fmtStarts(r.events)}; HUD ${hudAll(r.trace).slice(0, 5).join(' / ') || 'none'}` }),
  });
}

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
      await page.goto(`${origin}/?line=${spot.line || 'main'}${spot.t ? `&t=${spot.t}` : ''}&tricks=0&drive=1&controls=classic${sc.url || ''}`, { waitUntil: 'load' });
      await page.waitForFunction(() => !!window.__shotReady && !!window.__game, null, { timeout: 180000, polling: 100 });
      const cdp = await ctx.newCDPSession(page);
      const h = createHarness(page, cdp);
      h.page = page;
      const staged = sc.pipe ? await stagePipe(page, sc.pipe) : await stage(page, spot, sc.opts || {});
      if (staged.fail) { console.log(`FAIL  ${sc.name}: staging: ${staged.fail}`); results.push({ name: sc.name, gesture: sc.gesture, expected: sc.expected, pass: false, actual: `staging: ${staged.fail}` }); await ctx.close(); continue; }
      await sc.play(h);
      const r = await collect(page);
      r.staged = staged;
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
  const want = (name) => !shotOnly || shotOnly.split(',').some((n) => name.startsWith(n));
  const take = async (name, spot, play, until, { w = 844, h: H = 390 } = {}) => {
    if (!want(name)) return;
    const ctx = await browser.newContext({ viewport: { width: w, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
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
  // pipe plan P3 (A9): the lip marker and its ring on a locked wall: halfway up (white, wide) and in the gold band
  const takePipe = async (name, opts) => {
    if (!want(name)) return;
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    await page.addInitScript(() => { try { localStorage.setItem('junkyard-jam-guide-seen', '1'); } catch { /* none */ } });
    await page.goto(`${origin}/?line=yard&tricks=0&drive=1`, { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.__shotReady && !!window.__game, null, { timeout: 180000, polling: 100 });
    await stagePipe(page, opts);
    await page.evaluate(() => window.__tick(1, { dt: 1 / 60, render: true }));
    await page.screenshot({ path: path.join(out, `${name}.png`) });
    console.log(`shot ${name}.png`);
    await ctx.close();
  };
  // the PEAK timing circle by the rider, its inner circle near the border
  const peakNear = () => { const b = window.__game.bar, pk = b && b.circles && b.circles.peak; return !!(pk && pk.u > 0.85); };
  await take('peak-circle-medium', 'medium', async () => {}, peakNear);
  await take('peak-circle-big', 'big', async () => {}, peakNear);
  await take('land-circle-medium', 'medium', async () => {}, () => { const b = window.__game.bar, l = b && b.circles && b.circles.land; return !!(l && l.u > 0.8); });
  // the restyle (v2-circles2 3.3): the PEAK window open, the LAND gate (the inner ring at the gold arcs), in both orientations
  const peakOpen = () => { const b = window.__game.bar, pk = b && b.circles && b.circles.peak; return !!(pk && pk.in && pk.u > 0.97); };
  const landGate = () => { const b = window.__game.bar, l = b && b.circles && b.circles.land; return !!(l && l.u >= l.gold[0]); };
  // the STOMP's burst: the rings expanding, the spark and the speed-line kick
  await take('land-burst', 'medium', async (h) => { await h.untilLeft(0.08); await h.tap({ at: [420, 200], ms: 60 }); },
    () => { const g = window.__game; return g.rider.mode !== 'AIR' && g.bar && g.bar.circles && g.bar.circles.land && g.bar.circles.land.state === 'STOMPED' && (g.__burstN = (g.__burstN || 0) + 1) > 10; });
  await take('land-circle-good-phase', 'medium', async () => {}, () => window.__game.landPhase === 'good' && window.__game.bar.circles.land.u > 0.6);
  for (const [sfx, size] of [['', {}], ['-portrait', { w: 390, h: 844 }]]) {
    await take(`peak-window-open${sfx}`, 'medium', async () => {}, peakOpen, size);
    await take(`land-gate${sfx}`, 'medium', async () => {}, landGate, size);
  }
  await takePipe('pipe-ring-halfway', { visit: 4, when: 'halfway' });
  await takePipe('pipe-ring-gold', { visit: 4, when: 'gold' });
  await take('cork-mid-air', 'big', (h) => h.flick(IDEAL['up-right'] + ERR['up-right']), () => { const a = window.__game.rider.tricks.state.active; return a && a.kind === 'cork' && a.progress / a.target > 0.4; });
  await take('grab-with-hint', 'big', async (h) => { const f = await h.down(560, 230); await h.run(300); await f.move(560, 200); await h.run(120); await f.move(560, 176); await h.run(250); h.keep = f; },
    () => window.__game.rider.tricks.state.grabBlend > 0.95);
  await take('three-trick-chain', 'lastSend', async (h) => { await h.flick(IDEAL.left + 9); await h.run(350); await h.flick(IDEAL.up - 12); await h.run(350); await h.flick(IDEAL.right + 11); },
    () => { const st = window.__game.rider.tricks.state; return st.list.filter((t) => t.kind !== 'grab' && t.kind !== 'shifty').length >= 3 && st.active && st.active.progress / st.active.target > 0.35; });
}

main().catch((e) => { console.error(e); process.exit(1); });
