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
