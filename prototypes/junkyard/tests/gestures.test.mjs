// Step 5: the gesture recognisers, driven by recorded pointer traces (CSS px, ms), and the control mapping.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRecognizer, flickDirection } from '../src/input/gestures.js';
import { createControl } from '../src/input/control.js';
import { createRider } from '../src/sim/rider.js';
import { POP_ZONES } from '../src/park/zones.js';
import { G, gardenRider } from './garden.mjs';

// A trace is a list of [kind, t, x, y] with kind 'd' (down), 'm' (move), 'u' (up), 'k' (tick only).
function play(trace, { inAir = false, id = 1 } = {}) {
  const rec = createRecognizer({ inAir: () => inAir });
  const out = [];
  const steer = [];
  for (const [kind, t, x, y] of trace) {
    if (kind === 'd') rec.down(id, x, y, t);
    if (kind === 'm') rec.move(id, x, y, t);
    if (kind === 'u') rec.up(id, x, y, t);
    rec.tick(t);
    steer.push(rec.steer);
    out.push(...rec.drain());
  }
  return { events: out.filter((e) => e.type !== 'down' && e.type !== 'up'), steer, rec };
}

// a straight stroke from (x0, y0) by (dx, dy) over ms, sampled every 8 ms (a 120 Hz touch screen)
function stroke(t0, x0, y0, dx, dy, ms) {
  const s = [];
  for (let t = 8; t <= ms; t += 8) s.push(['m', t0 + t, x0 + dx * t / ms, y0 + dy * t / ms]);
  if (ms % 8) s.push(['m', t0 + ms, x0 + dx, y0 + dy]);
  return s;
}

test('tap: down and up within 200 ms, moving under 14 px', () => {
  const { events } = play([['d', 0, 400, 200], ['m', 40, 403, 201], ['m', 80, 405, 199], ['u', 120, 405, 199]]);
  assert.deepEqual(events.map((e) => e.type), ['tap']);
});

test('a long press is not a tap, and neither is a slow drag', () => {
  assert.equal(play([['d', 0, 400, 200], ['k', 150], ['u', 260, 400, 200]]).events.length, 0);
  assert.equal(play([['d', 0, 400, 200], ...stroke(0, 400, 200, 30, 0, 180), ['u', 190, 430, 200]]).events.length, 0);
});

test('flick in each of the eight directions, counted while the finger is still down', () => {
  const dirs = { right: [1, 0], 'down-right': [1, 1], down: [0, 1], 'down-left': [-1, 1], left: [-1, 0], 'up-left': [-1, -1], up: [0, -1], 'up-right': [1, -1] };
  for (const [name, [ux, uy]] of Object.entries(dirs)) {
    const L = 60 / Math.hypot(ux, uy);
    const trace = [['d', 0, 400, 200], ...stroke(0, 400, 200, ux * L, uy * L, 90)];
    const { events } = play(trace);
    assert.deepEqual(events.map((e) => e.type + ':' + e.dir), [`flick:${name}`], name);
    // and it was recognised before the finger lifted
    assert.ok(events[0].t <= 90);
  }
});

test('flick direction sectors are 45 degrees wide', () => {
  assert.equal(flickDirection(10, -3), 'right');
  assert.equal(flickDirection(10, -5), 'up-right');
  assert.equal(flickDirection(-2, -10), 'up');
});

test('one flick per stroke: the next needs the finger to slow down first', () => {
  const t = [['d', 0, 400, 300], ...stroke(0, 400, 300, 0, -120, 120)];
  assert.equal(play(t).events.filter((e) => e.type === 'flick').length, 1);
  // pause, then a second flick
  const t2 = [...t, ['m', 200, 400, 180], ['m', 260, 400, 180], ...stroke(260, 400, 180, 0, 60, 80)];
  assert.deepEqual(play(t2).events.filter((e) => e.type === 'flick').map((e) => e.dir), ['up', 'down']);
});

test('drag steers: (x - anchor) / 70 px with a 6 px dead zone, and the anchor follows past 90 px', () => {
  const { steer } = play([['d', 0, 400, 200], ...stroke(0, 400, 200, 41, 0, 400)]);
  assert.ok(Math.abs(steer[steer.length - 1] - 0.5) < 0.02, `steer ${steer[steer.length - 1]}`);
  const dz = play([['d', 0, 400, 200], ...stroke(0, 400, 200, -5, 0, 300)]).steer;
  assert.equal(dz[dz.length - 1], 0);
  const far = play([['d', 0, 400, 200], ...stroke(0, 400, 200, 200, 0, 1000)]);
  assert.equal(far.steer[far.steer.length - 1], 1);
  // after the anchor followed, coming back 40 px from the far point steers the other way soon
  const back = play([['d', 0, 400, 200], ...stroke(0, 400, 200, 200, 0, 1000), ...stroke(1000, 600, 200, -150, 0, 800)]);
  assert.ok(back.steer[back.steer.length - 1] < 0);
});

test('flick then hold: a hold starts 200 ms after the flick and ends on lift', () => {
  const trace = [['d', 0, 400, 300], ...stroke(0, 400, 300, -60, -60, 80), ['k', 200], ['k', 300], ['u', 500, 340, 240]];
  const { events } = play(trace, { inAir: true });
  assert.deepEqual(events.map((e) => e.type + (e.dir ? ':' + e.dir : '')), ['flick:up-left', 'hold-start', 'hold-end']);
});

test('touching down in the air and staying is a hold; on the snow it is not', () => {
  const trace = [['d', 0, 400, 300], ['k', 100], ['k', 250], ['u', 400, 400, 300]];
  assert.deepEqual(play(trace, { inAir: true }).events.map((e) => e.type), ['hold-start', 'hold-end']);
  assert.deepEqual(play(trace, { inAir: false }).events.map((e) => e.type), []);
});

test('a second finger can tap while the first steers', () => {
  const rec = createRecognizer();
  rec.down(1, 300, 200, 0);
  // a steady drag slower than a flick (0.15 px/ms)
  for (let t = 8; t <= 400; t += 8) rec.move(1, 300 + t * 0.15, 200, t);
  rec.down(2, 700, 200, 410); rec.up(2, 701, 201, 500);
  const ev = rec.drain().filter((e) => e.type === 'tap');
  assert.equal(ev.length, 1);
  assert.ok(rec.steer > 0.5);
});

test('a tap in a gold zone gives a PERFECT POP; elsewhere a plain pop', () => {
  for (const [z, perfect] of [[POP_ZONES.find((p) => p.id === 'K1').pz1 - 1, true], [10 + G, false]]) {
    const r = createRider({ spawn: { x: 0, z, heading: 0 } });
    const queue = [{ type: 'tap', id: 1 }];
    const c = createControl({ drain: () => queue.splice(0), steer: () => 0, holding: () => false });
    r.step(1 / 120, c.input(r));
    const pop = r.events.find((e) => e.type === 'pop');
    assert.ok(pop, 'popped');
    assert.equal(pop.perfect, perfect);
    assert.equal(r.mode, 'AIR');
  }
});

test('flick up pops on the snow; flick down slashes; a tap in the air does something visible', () => {
  const r = gardenRider();
  const q = [];
  const c = createControl({ drain: () => q.splice(0), steer: () => 0, holding: () => false });
  q.push({ type: 'flick', dir: 'down' });
  r.step(1 / 120, c.input(r));
  assert.ok(r.events.some((e) => e.type === 'slash'), 'slash');
  q.push({ type: 'flick', dir: 'up' });
  r.step(1 / 120, c.input(r));
  assert.equal(r.mode, 'AIR');
  q.push({ type: 'tap' });
  r.step(1 / 120, c.input(r));
  assert.ok(r.events.some((e) => e.type === 'trick-start' && e.kind === 'shifty'), 'shifty');
});
