// Step 12, the plan's Controls checks that run without a person:
//   Tap, flick and hold are told apart correctly at least 98 times in 100 (100 recorded traces of each, with
//   jitter: finger wobble, uneven sample timing, varied length and speed).
//   Every touch does something visible within 100 ms: each gesture's event (or the steer value) arrives within
//   100 ms of the finger doing it, and in the page every touch draws a ring the same frame (tools/dist-check).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRecognizer } from '../src/input/gestures.js';
import { GESTURE } from '../src/config.js';

function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const rnd = mulberry32(100);
const R = (a, b) => a + (b - a) * rnd();
const DIRS = { right: [1, 0], 'down-right': [1, 1], down: [0, 1], 'down-left': [-1, 1], left: [-1, 0], 'up-left': [-1, -1], up: [0, -1], 'up-right': [1, -1] };

/** Samples every 7 to 10 ms (a 120 Hz screen with jitter) along a path(t) for `ms`, with finger wobble. */
function samples(t0, ms, path, wobble) {
  const s = [];
  for (let t = R(6, 10); t < ms; t += R(7, 10)) { const [x, y] = path(t / ms); s.push(['m', t0 + t, x + R(-wobble, wobble), y + R(-wobble, wobble)]); }
  const [x, y] = path(1);
  s.push(['m', t0 + ms, x, y]);
  return s;
}
function play(trace, inAir) {
  const rec = createRecognizer({ inAir: () => inAir });
  const out = [];
  let firstSteer = null;
  for (const [kind, t, x, y] of trace) {
    if (kind === 'd') rec.down(1, x, y, t);
    if (kind === 'm') rec.move(1, x, y, t);
    if (kind === 'u') rec.up(1, x, y, t);
    rec.tick(t);
    if (firstSteer === null && rec.steer !== 0) firstSteer = t;
    out.push(...rec.drain().filter((e) => e.type !== 'down' && e.type !== 'up'));
  }
  // ticks after the lift, as the frame loop would
  return { events: out, firstSteer };
}

const traces = {
  // a tap: 40 to 170 ms, the finger rolling up to 10 px
  tap: () => {
    const x = R(100, 700), y = R(80, 320), ms = R(40, 170), dx = R(-7, 7), dy = R(-7, 7);
    return { trace: [['d', 0, x, y], ...samples(0, ms, (k) => [x + dx * k, y + dy * k], 1.5), ['u', ms, x + dx, y + dy]], onset: ms, inAir: rnd() < 0.5 };
  },
  // a flick: 45 to 140 px in 50 to 130 ms in one of eight directions (up to 15 degrees off), sometimes after a pause
  flick: () => {
    const names = Object.keys(DIRS), dir = names[Math.floor(rnd() * 8)];
    const [ux, uy] = DIRS[dir], l = Math.hypot(ux, uy), a = Math.atan2(uy / l, ux / l) + R(-15, 15) * Math.PI / 180;
    const len = R(45, 140), ms = R(50, 130), x = R(200, 600), y = R(120, 280), wait = rnd() < 0.3 ? R(20, 150) : 0;
    const path = (k) => { const e = 1 - (1 - k) * (1 - k); return [x + Math.cos(a) * len * e, y + Math.sin(a) * len * e]; };
    const tr = [['d', 0, x, y]];
    if (wait) tr.push(...samples(0, wait, () => [x, y], 1.5));
    tr.push(...samples(wait, ms, path, 1.5));
    tr.push(['u', wait + ms + R(10, 60), ...path(1)]);
    return { trace: tr, onset: wait, dir, inAir: rnd() < 0.7 };
  },
  // a hold in the air: the finger stays down 260 to 900 ms, wobbling up to 8 px
  hold: () => {
    const x = R(100, 700), y = R(80, 320), ms = R(260, 900);
    return { trace: [['d', 0, x, y], ...samples(0, ms, () => [x, y], 4), ['u', ms, x + R(-4, 4), y + R(-4, 4)]], onset: 0, inAir: true };
  },
};

for (const kind of ['tap', 'flick', 'hold']) {
  test(`${kind}: told apart correctly at least 98 times in 100, within 100 ms`, (tc) => {
    let right = 0, worst = 0;
    const wrong = [];
    for (let i = 0; i < 100; i++) {
      const { trace, onset, dir, inAir } = traces[kind]();
      const { events } = play(trace, inAir);
      const types = events.map((e) => e.type);
      // controls fix: in the air a still finger starts a hold after AIR_HOLD_MS (140 ms), so a tap that lasts longer, or
      // a flick after a pause, comes after a hold-start; the tap or the flick ends that hold before its grab counts
      // (TRICK.GRAB_MIN), so it is still told apart correctly when it is the only tap or flick in the trace
      const core = inAir && kind !== 'hold' ? events.filter((e) => e.type !== 'hold-start' && e.type !== 'hold-end') : events;
      const ct = core.map((e) => e.type);
      let ok;
      if (kind === 'tap') ok = ct.length === 1 && ct[0] === 'tap';
      else if (kind === 'flick') ok = ct[0] === 'flick' && core[0].dir === dir && !ct.includes('tap');
      else ok = types[0] === 'hold-start' && !types.includes('tap') && !types.includes('flick');
      if (ok) {
        right++;
        // latency from the moment the gesture is done (tap: lift; flick: the stroke starts; hold: touch down)
        const lat = core[0].t - onset;
        worst = Math.max(worst, kind === 'hold' ? lat - (inAir ? GESTURE.AIR_HOLD_MS : GESTURE.HOLD_MS) : lat);
      } else wrong.push(`${i}: ${types.join(',')}${dir ? ` want ${dir} got ${core[0] && core[0].dir}` : ''}`);
    }
    tc.diagnostic(`${kind}: ${right}/100 right, slowest ${worst.toFixed(0)} ms after the gesture${kind === 'hold' ? ' beyond its 140 ms (in the air) definition' : ''}; wrong: ${wrong.slice(0, 3).join(' | ')}`);
    assert.ok(right >= 98, `${right}/100: ${wrong.join(' | ')}`);
    assert.ok(worst <= 100, `slowest ${worst} ms`);
  });
}

test('a drag steers within 100 ms of the finger moving', () => {
  let worst = 0;
  for (let i = 0; i < 100; i++) {
    const x = R(200, 600), y = R(100, 300), side = rnd() < 0.5 ? -1 : 1, ms = R(150, 400);
    const trace = [['d', 0, x, y], ...samples(0, ms, (k) => [x + side * 60 * k, y + R(-2, 2)], 0.5), ['u', ms + 50, x + side * 60, y]];
    const { firstSteer } = play(trace, false);
    assert.ok(firstSteer !== null);
    worst = Math.max(worst, firstSteer);
  }
  assert.ok(worst <= 100, `steer showed after ${worst.toFixed(0)} ms`);
});

// ---- trick depth stage 0: the same "told apart 98 times in 100" for the new gestures, with the rider's mode given
// to the recogniser (createRecognizer's `mode`, which the game does not pass yet)
function playMode(trace, mode) {
  const rec = createRecognizer({ inAir: () => mode === 'AIR', mode: () => mode });
  const out = [];
  let pressAt = null, pressDir = null;
  for (const [kind, t, x, y] of trace) {
    if (kind === 'd') rec.down(1, x, y, t);
    if (kind === 'm') rec.move(1, x, y, t);
    if (kind === 'u') rec.up(1, x, y, t);
    rec.tick(t);
    if (rec.pressDir && pressAt === null) { pressAt = t; pressDir = rec.pressDir; }
    out.push(...rec.drain().filter((e) => e.type !== 'down' && e.type !== 'up'));
  }
  return { events: out, pressAt, pressDir, rec };
}
const ease = (k) => k * k * k * (10 - 15 * k + 6 * k * k); // a deliberate drag: starts and stops smoothly
const deep = {
  // a stance drag on a rail: 34 to 57 px toward one of the 8 cells (up to 12 degrees off), over 200 to 320 ms, kept
  'stance drag on a rail': () => {
    const names = Object.keys(DIRS), dir = names[Math.floor(rnd() * 8)];
    const [ux, uy] = DIRS[dir], l = Math.hypot(ux, uy), a = Math.atan2(uy / l, ux / l) + R(-12, 12) * Math.PI / 180;
    const len = R(dir.includes('-') ? 48 : 40, dir.includes('-') ? 57 : 46), ms = R(200, 320), x = R(200, 600), y = R(120, 280);
    const path = (k) => [x + Math.cos(a) * len * ease(k), y + Math.sin(a) * len * ease(k)];
    return { mode: 'GRIND', trace: [['d', 0, x, y], ...samples(0, ms, path, 1.5), ...samples(ms, 350, () => path(1), 1.5)], ok: (r) => !r.events.some((e) => e.type === 'flick' || e.type === 'tap') };
  },
  // a nose press on the snow: 38 to 48 px up over 200 to 320 ms, kept 400 ms: pressDir up, no flick (no pop)
  'nose press on the snow': () => {
    const a = -Math.PI / 2 + R(-12, 12) * Math.PI / 180, len = R(38, 48), ms = R(200, 320), x = R(200, 600), y = R(160, 300);
    const path = (k) => [x + Math.cos(a) * len * ease(k), y + Math.sin(a) * len * ease(k)];
    return { mode: 'RIDE', trace: [['d', 0, x, y], ...samples(0, ms, path, 1.5), ...samples(ms, 400, () => path(1), 1.5)], ok: (r) => r.pressDir === 'up' && !r.events.some((e) => e.type === 'flick') };
  },
  // a butter flick from a tail press: press 300 to 500 ms, then a 50 to 100 px side flick in 60 to 120 ms
  'butter flick from a press': () => {
    const side = rnd() < 0.5 ? -1 : 1, x = R(250, 550), y = R(120, 240), py = R(36, 46), hold = R(300, 500);
    const a = (side > 0 ? 0 : Math.PI) + R(-15, 15) * Math.PI / 180, len = R(50, 100), ms = R(60, 120);
    const fl = (k) => { const e = 1 - (1 - k) * (1 - k); return [x + Math.cos(a) * len * e, y + py + Math.sin(a) * len * e]; };
    const tr = [['d', 0, x, y], ...samples(0, 200, (k) => [x, y + py * ease(k)], 1.5), ...samples(200, hold, () => [x, y + py], 1.5), ...samples(200 + hold, ms, fl, 1.5), ['u', 200 + hold + ms + R(10, 40), ...fl(1)]];
    return { mode: 'RIDE', trace: tr, ok: (r) => { const f = r.events.filter((e) => e.type === 'flick'); return f.length === 1 && f[0].press === 'down' && f[0].dir.includes(side > 0 ? 'right' : 'left'); } };
  },
  // a switch-up: a 55 to 100 px flick down in 60 to 110 ms on a rail, lifted or kept down
  'switch-up': () => {
    const a = Math.PI / 2 + R(-12, 12) * Math.PI / 180, len = R(55, 100), ms = R(60, 110), x = R(200, 600), y = R(80, 200);
    const fl = (k) => { const e = 1 - (1 - k) * (1 - k); return [x + Math.cos(a) * len * e, y + Math.sin(a) * len * e]; };
    const tr = [['d', 0, x, y], ...samples(0, R(30, 120), () => [x, y], 1.5)];
    const t0 = tr[tr.length - 1][1];
    tr.push(...samples(t0, ms, fl, 1.5));
    tr.push(rnd() < 0.5 ? ['u', t0 + ms + R(5, 40), ...fl(1)] : ['m', t0 + ms + 200, ...fl(1)]);
    return { mode: 'GRIND', trace: tr, ok: (r) => { const f = r.events.filter((e) => e.type === 'flick'); return f.length === 1 && f[0].dir === 'down'; } };
  },
};
for (const [name, gen] of Object.entries(deep)) {
  test(`trick depth: ${name} told apart at least 98 times in 100`, (tc) => {
    let right = 0;
    const wrong = [];
    for (let i = 0; i < 100; i++) {
      const g = gen();
      const r = playMode(g.trace, g.mode);
      if (g.ok(r)) right++; else wrong.push(`${i}: ${r.events.map((e) => e.type + (e.dir ? `:${e.dir}` : '')).join(',')} press ${r.pressDir}`);
    }
    tc.diagnostic(`${name}: ${right}/100${wrong.length ? `; wrong: ${wrong.slice(0, 3).join(' | ')}` : ''}`);
    assert.ok(right >= 98, `${right}/100: ${wrong.join(' | ')}`);
  });
}
