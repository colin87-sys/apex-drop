// Air plan H1: the upper-centre band's queue, the guide's four beats and the merged pop-up's limit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBandQueue, BAND, speedFlashOf } from '../src/ui/hud.js';
import { PAGES, BEATS, beatSvg } from '../src/ui/guide.js';
import { FEEL, BAR } from '../src/config.js';

const item = (log, name, ms, wait = true) => ({ ms, wait, run: () => log.push(name), hide: () => log.push(`-${name}`) });

test('a banner or hint never starts in the air, and waits QUIET_AFTER s after the landing', () => {
  const log = [], q = createBandQueue();
  q.step(1 / 60, true);
  q.push(item(log, 'lane', 1800));
  for (let i = 0; i < 60; i++) q.step(1 / 60, true);
  assert.deepEqual(log, [], 'not in the air');
  let t = 0;
  while (!log.length && t < 2) { q.step(1 / 60, false); t += 1 / 60; }
  assert.deepEqual(log, ['lane']);
  assert.ok(t >= BAND.QUIET_AFTER - 1e-6 && t < BAND.QUIET_AFTER + 0.05, `started ${t.toFixed(2)} s after the landing`);
});

test('one item at a time: a second banner waits for the first to finish', () => {
  const log = [], q = createBandQueue();
  q.push(item(log, 'zone', 1500));
  q.push(item(log, 'split', 2200));
  assert.deepEqual(log, ['zone']);
  for (let i = 0; i < 80; i++) q.step(1 / 60, false);
  assert.deepEqual(log, ['zone']);
  for (let i = 0; i < 20; i++) q.step(1 / 60, false);
  assert.deepEqual(log, ['zone', 'split']);
});

test('a note shows at once, even in the air, and a banner it covers comes back with its time left', () => {
  const log = [], q = createBandQueue();
  q.push(item(log, 'lane', 1800));
  for (let i = 0; i < 30; i++) q.step(1 / 60, false);
  q.push(item(log, 'PERFECT POP', 900, false));
  assert.deepEqual(log, ['lane', '-lane', 'PERFECT POP']);
  for (let i = 0; i < 60; i++) q.step(1 / 60, false);
  assert.equal(log.at(-1), 'lane', 'the banner returns after the note');
  q.step(1 / 60, true);
  q.push(item(log, 'WALL BONK', 800, false));
  assert.equal(log.at(-1), 'WALL BONK', 'a note shows in the air');
});

test('the queue keeps at most MAX waiting items (the oldest dropped)', () => {
  const log = [], q = createBandQueue();
  q.step(1 / 60, true);
  for (let i = 0; i < BAND.MAX + 3; i++) q.push(item(log, `b${i}`, 100));
  assert.equal(q.items.length, BAND.MAX);
  assert.equal(q.items[0].ms, 100);
});

test('guide page 1 is the four beats; pop-ups merge to at most 2; the bar\'s grab block is for airs of 1.2 s or more', () => {
  assert.deepEqual(BEATS.map((b) => b[1]), ['POP', 'TRICK', 'GRAB', 'LAND']);
  for (const [k] of BEATS) assert.match(beatSvg(k), /^<svg[\s\S]*<\/svg>$/);
  assert.equal(PAGES[0].tag, 'IN THE AIR');
  assert.ok(PAGES[0].list.length <= 6, 'page 1 stays short');
  assert.equal(FEEL.POPUP_MAX, 2);
  assert.equal(BAR.GRAB_MIN_T, 1.2);
});

test('LF1: the landing beat holds longest for a STOMP, stamps at 0.25 s and counts up in 0.35 s', async () => {
  const { LANDFX } = await import('../src/config.js');
  assert.equal(LANDFX.STAMP_AT, 0.25);
  assert.equal(LANDFX.COUNT_TIME, 0.35);
  assert.ok(LANDFX.HOLD.STOMPED > LANDFX.HOLD.CLEAN && LANDFX.HOLD.CLEAN >= LANDFX.HOLD.SKETCHY);
  assert.ok(LANDFX.HOLD.STOMPED >= 0.1 && LANDFX.HOLD.STOMPED <= 0.35, 'the video: held 0.1 to 0.35 s past the default');
  assert.equal(LANDFX.IN_A_ROW, 3);
});

// feel pass L2: PERFECT and SKETCHY look different. The speed readout gets the landing's change against the take-off speed
// (real km/h) on a PERFECT or a STOMP, in the accent, and on a SKETCHY, in red; a CLEAN landing gets nothing.
test('L2 the HUD gets the landing\'s speed change on PERFECT and SKETCHY, and nothing on CLEAN', () => {
  const land = (grade, speed, more = {}) => ({ type: 'land', grade, speed, airTime: 1.2, ...more });
  const perfect = speedFlashOf(land('PERFECT', 21), 20, '#B6F01E');
  assert.ok(perfect && /^\+\d+ km\/h$/.test(perfect.text), JSON.stringify(perfect));
  assert.equal(perfect.color, '#B6F01E');
  assert.equal(perfect.text, `+${Math.round(1 * 3.6 * Math.sqrt(10 / 15))} km/h`, 'real km/h (the world clock)');
  const stomp = speedFlashOf(land('CLEAN', 21, { stomp: 'STOMPED' }), 20, '#B6F01E');
  assert.ok(stomp && stomp.text.startsWith('+'));
  const sketchy = speedFlashOf(land('SKETCHY', 16), 20, '#B6F01E');
  assert.ok(sketchy && /^-\d+ km\/h$/.test(sketchy.text), JSON.stringify(sketchy));
  assert.notEqual(sketchy.color, perfect.color, 'told apart by colour as well as sign');
  assert.equal(speedFlashOf(land('CLEAN', 20), 20, '#fff'), null);
  assert.equal(speedFlashOf(land('CLEAN', 23), 20, '#fff'), null, 'CLEAN shows nothing even when faster');
  assert.equal(speedFlashOf(land('PERFECT', 21, { rail: true }), 20), null, 'a rail lock has its own beat');
});
