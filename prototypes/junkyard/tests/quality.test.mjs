// Step 12: the quality tier picked from the device, the ?tier override that stays, and the adaptive render
// scale driven by a fake clock.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pickTier, createAdaptiveScale, ADAPT, TIER_KEY } from '../src/render/quality.js';
import { QUALITY } from '../src/config.js';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const IPAD_DESKTOP_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
const PIXEL = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const DESKTOP = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const memStore = () => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const P = (q = '') => new URLSearchParams(q);

test('phones default to medium (2048 shadows, the cheaper snow shadow filter); desktops to high', () => {
  assert.equal(pickTier({ nav: { userAgent: IPHONE, hardwareConcurrency: 2 }, screen: { width: 390, height: 844 }, coarse: true }).tier, 'medium', 'iPhone, whatever core count it reports');
  assert.equal(pickTier({ nav: { userAgent: IPAD_DESKTOP_UA, maxTouchPoints: 5 }, screen: { width: 820, height: 1180 }, coarse: true }).tier, 'medium', 'iPad asking for the desktop site');
  assert.equal(pickTier({ nav: { userAgent: PIXEL, hardwareConcurrency: 8, deviceMemory: 8 }, screen: { width: 412, height: 915 }, coarse: true }).tier, 'medium');
  assert.equal(pickTier({ nav: { userAgent: DESKTOP, hardwareConcurrency: 12 }, screen: { width: 2560, height: 1440 } }).tier, 'high');
  assert.equal(pickTier({ nav: { userAgent: DESKTOP, hardwareConcurrency: 4 }, screen: { width: 1366, height: 768 } }).tier, 'medium', 'a 4-core laptop');
  assert.equal(pickTier({ nav: { userAgent: PIXEL, hardwareConcurrency: 2, deviceMemory: 2 }, screen: { width: 360, height: 640 }, coarse: true }).tier, 'low');
  assert.equal(QUALITY.medium.shadowMap, 2048);
  assert.equal(QUALITY.medium.cheapShadow, true);
  assert.equal(QUALITY.high.cheapShadow, false);
});

test('?tier= forces a tier and stays until ?tier=auto', () => {
  const s = memStore();
  const desk = { nav: { userAgent: DESKTOP, hardwareConcurrency: 12 }, screen: { width: 1920, height: 1080 }, storage: s };
  assert.equal(pickTier({ ...desk, params: P('?tier=low') }).tier, 'low');
  assert.equal(s.m.get(TIER_KEY), 'low');
  assert.equal(pickTier({ ...desk, params: P('') }).tier, 'low', 'remembered on the next load');
  assert.equal(pickTier({ ...desk, params: P('?tier=auto') }).tier, 'high');
  assert.equal(pickTier({ ...desk, params: P('') }).tier, 'high', 'auto cleared it');
  assert.equal(pickTier({ ...desk, params: P('?tier=bogus') }).tier, 'high');
  const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() { throw new Error('denied'); } };
  assert.equal(pickTier({ ...desk, storage: broken, params: P('?tier=medium') }).tier, 'medium', 'blocked storage still forces for this load');
  assert.equal(pickTier({ ...desk, storage: broken, params: P('') }).tier, 'high');
});

/** Run frames of `ms` each for `seconds` on a fake clock; returns the scales seen. */
function run(a, clock, ms, seconds) {
  const seen = [];
  const end = clock.t + seconds;
  while (clock.t < end) { clock.t += ms / 1000; seen.push(a.frame(ms, clock.t)); }
  return seen;
}

test('adaptive scale: steps down under load to the 0.6 floor, and back up when comfortable', () => {
  const a = createAdaptiveScale();
  const clock = { t: 0 };
  run(a, clock, 16.7, 5);
  assert.equal(a.scale, 1, 'a 60 fps frame keeps full scale');
  run(a, clock, 30, 0.3);
  assert.equal(a.scale, 1, 'a short spike does not lift the 1.5 s average over 22 ms');
  run(a, clock, 30, 0.6);
  assert.equal(a.scale, 0.9, 'one step once the 1.5 s average is over 22 ms');
  run(a, clock, 30, 1.2);
  assert.equal(a.scale, 0.9, 'then a quiet 1.5 s before the next step');
  run(a, clock, 30, 20);
  assert.equal(a.scale, ADAPT.FLOOR, 'down to the floor and no further');
  // a heavy view the floor cannot fix: it stays at the floor, no oscillation
  const before = a.changes;
  run(a, clock, 40, 20);
  assert.equal(a.changes, before);
  // the load goes: back up one step at a time, at most one per 4 s
  const seen = run(a, clock, 10, 30);
  assert.equal(a.scale, 1);
  let ups = 0; for (let i = 1; i < seen.length; i++) if (seen[i] > seen[i - 1]) ups++;
  assert.equal(ups, 4);
});

test('adaptive scale: between the thresholds nothing moves; a stall is ignored', () => {
  const a = createAdaptiveScale();
  const clock = { t: 0 };
  run(a, clock, 18, 30);
  assert.equal(a.scale, 1, '18 ms (55 fps): no change');
  for (let i = 0; i < 5; i++) { clock.t += 0.5; a.frame(500, clock.t); }
  run(a, clock, 16.7, 1);
  assert.equal(a.scale, 1, 'half-second stalls (a tab switch) are not load');
});

test('adaptive scale: no flicker when the full scale is just too slow', () => {
  // the frame costs 24 ms at full scale and scales with pixels (scale squared): at 0.9 it is 19.4 ms
  const a = createAdaptiveScale();
  const clock = { t: 0 };
  const seen = [];
  while (clock.t < 120) {
    const ms = 24 * a.scale * a.scale;
    clock.t += ms / 1000;
    seen.push(a.frame(ms, clock.t));
  }
  let changes = 0; for (let i = 1; i < seen.length; i++) if (seen[i] !== seen[i - 1]) changes++;
  assert.equal(a.scale, 0.9);
  assert.ok(changes <= 1, `${changes} changes in two minutes`);
});

test('adaptive scale: a relapse after stepping up doubles the wait', () => {
  // 12 ms at the floor-ish scales, 23 ms at full: it can go up, then has to come back down
  const a = createAdaptiveScale();
  const clock = { t: 0 };
  const seen = [];
  while (clock.t < 300) {
    const ms = a.scale > 0.95 ? 23 : 12;
    clock.t += ms / 1000;
    seen.push(a.frame(ms, clock.t));
  }
  let changes = 0; for (let i = 1; i < seen.length; i++) if (seen[i] !== seen[i - 1]) changes++;
  // without the back-off it would change every ~5 s (about 60 times); with it, the gaps grow 4, 8, 16, ... s
  assert.ok(changes < 16, `${changes} changes in five minutes`);
});
