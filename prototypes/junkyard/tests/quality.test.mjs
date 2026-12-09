// Step 12: the quality tier picked from the device and the ?tier override that stays; perf plan v2-perf2 stage 1:
// the resolution governor driven by a fake clock.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pickTier, createGovernor, snapPeriod, TIER_KEY } from '../src/render/quality.js';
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

// ---- Governor v2 (perf plan v2-perf2, stage 1): the five sequences of the plan's section 2.9, on a fake clock ----
// A 60 Hz phone shows a frame on a vsync: an interval is a whole number of periods. `pattern(ratio, t)` gives the
// next frame's { periods, cpu }; the driver turns it into intervals of n x P ms.
function drive(g, clock, seconds, pattern, P = 1000 / 60, log = null) {
  const end = clock.t + seconds;
  let k = 0;
  while (clock.t < end - 1e-9) {
    const f = pattern(g.ratio, clock.t, k++);
    const iv = f.periods * P;
    clock.t += iv / 1000;
    const before = g.ratio;
    g.frame({ interval: iv, cpu: f.cpu ?? 3, stream: f.stream ?? 0, now: clock.t });
    if (log && g.ratio !== before) log.push([+clock.t.toFixed(2), g.ratio]);
  }
}
const every = (n) => (r, t, k) => ({ periods: k % n === n - 1 ? 2 : 1 }); // one frame in n missed
const smooth = () => ({ periods: 1 });

test('governor: a busy start (25 ms frames) then a locked 60: back at full resolution within 20 s', () => {
  const g = createGovernor({ base: 1.5 });
  const clock = { t: 0 }, log = [];
  drive(g, clock, 3, every(2), undefined, log); // 16.7 / 33.3 alternating: 25 ms on average, half the frames missed
  assert.ok(g.ratio < 1.5, `it stepped down (${g.ratio})`);
  assert.equal(Math.round(g.period * 10) / 10, 16.7, 'the period is read as 60 Hz, not 40');
  drive(g, clock, 17, smooth, undefined, log);
  assert.equal(g.ratio, 1.5, `back at 1.5 by 20 s: ${JSON.stringify(log)}`);
  assert.equal(g.level, 0);
});

test('governor: Low Power Mode (every frame 33.3 ms, cpu 3 ms) is a cap, never a reason to blur', () => {
  const g = createGovernor({ base: 1.5 });
  const clock = { t: 0 }, log = [];
  drive(g, clock, 300, () => ({ periods: 2, cpu: 3 }), undefined, log);
  assert.equal(g.ratio, 1.5);
  assert.deepEqual(log, [], 'no change in five minutes');
  assert.equal(g.cap, true, 'it reports the cap');
  assert.equal(Math.round(g.period), 33);
});

test('governor: one frame in four missed at 1.5 and 1% at 1.25: settles at 1.25, tries 1.5 after 10 s, falls back, then waits 20 s', () => {
  const g = createGovernor({ base: 1.5 });
  const clock = { t: 0 }, log = [];
  const pat = (r, t, k) => (r > 1.4 ? every(4)(r, t, k) : { periods: k % 100 === 99 ? 2 : 1 });
  drive(g, clock, 120, pat, undefined, log);
  assert.equal(log[0][1], 1.25, 'the first step goes to 1.25');
  assert.ok(log[0][0] <= 2, `within 2 s (${log[0][0]})`);
  assert.ok(!log.some(([, r]) => r < 1.2), `never below 1.25: ${JSON.stringify(log)}`);
  const up1 = log.find(([, r], i) => i > 0 && r === 1.5);
  assert.ok(up1 && up1[0] - log[0][0] >= 10 && up1[0] - log[0][0] < 11, `the first try at 1.5 is 10 s after the step down: ${JSON.stringify(log)}`);
  const down2 = log[log.indexOf(up1) + 1], up2 = log[log.indexOf(up1) + 2];
  assert.equal(down2[1], 1.25, 'it falls back');
  assert.ok(up2[0] - down2[0] >= 20 && up2[0] - down2[0] < 21, `then waits 20 s: ${JSON.stringify(log)}`);
});

test('governor: one frame in four missed whatever the ratio (not the fill rate): one step down, back after 3 s, then no change for 30 s', () => {
  const g = createGovernor({ base: 1.5 });
  const clock = { t: 0 }, log = [];
  drive(g, clock, 40, every(4), undefined, log);
  assert.equal(log[0][1], 1.25, 'one step down');
  assert.equal(log[1][1], 1.5, 'then back up');
  assert.ok(Math.abs(log[1][0] - log[0][0] - 3) < 0.1, `3 s later: ${JSON.stringify(log)}`);
  assert.equal(g.fillBound, false, 'not fill-bound');
  assert.ok(!log[2] || log[2][0] - log[1][0] >= 30, `no change for 30 s: ${JSON.stringify(log)}`);
});

test('governor: a 120 Hz screen reads R = 8.33 ms and follows the same rules', () => {
  const g = createGovernor({ base: 2 });
  const clock = { t: 0 }, log = [];
  const P = 1000 / 120;
  drive(g, clock, 10, smooth, P, log);
  assert.equal(Math.round(g.period * 100) / 100, 8.33);
  assert.deepEqual(log, []);
  drive(g, clock, 3, every(2), P, log); // fill-bound at 60 fps on a 120 Hz screen
  assert.ok(g.ratio < 2, `steps down: ${JSON.stringify(log)}`);
  drive(g, clock, 25, smooth, P, log);
  assert.equal(g.ratio, 2, `back up: ${JSON.stringify(log)}`);
});

test('governor: stalls and tile-building frames are not counted; a CPU-bound miss does not step down', () => {
  const g = createGovernor({ base: 1.5 });
  const clock = { t: 0 }, log = [];
  drive(g, clock, 20, (r, t, k) => (k % 3 === 2 ? { periods: 3, stream: 4 } : { periods: 1 }), undefined, log);
  assert.deepEqual(log, [], 'misses on frames that built tiles are left out');
  drive(g, clock, 20, (r, t, k) => ({ periods: k % 2 ? 2 : 1, cpu: 14 }), undefined, log);
  assert.deepEqual(log, [], 'cpu p50 over 0.6 R: the JavaScript is late, not the pixels');
  for (let i = 0; i < 5; i++) { clock.t += 0.5; g.frame({ interval: 500, now: clock.t }); }
  drive(g, clock, 5, smooth, undefined, log);
  assert.deepEqual(log, [], 'half-second stalls are not load');
});

test('governor: the ladder on the phone tier is 1.5, 1.25, 1.0, 0.85 and stops there', () => {
  const g = createGovernor({ base: 1.5 });
  const clock = { t: 0 }, seen = new Set();
  // each step helps (the missed share at least halves) but not enough until the last: 60%, 25%, 11%, 5%
  const miss = (r, k) => (r > 1.4 ? k % 5 < 3 : r > 1.2 ? k % 4 === 3 : r > 0.95 ? k % 9 === 8 : k % 20 === 19);
  drive(g, clock, 60, (r, t, k) => { seen.add(+r.toFixed(3)); return { periods: miss(r, k) ? 2 : 1 }; });
  assert.deepEqual([...seen].sort().reverse(), [1.5, 1.25, 1, 0.85]);
  assert.equal(g.level, 3);
});

test('snapPeriod snaps to the known refresh rates', () => {
  assert.equal(Math.round(snapPeriod(16.2) * 10), 167);
  assert.equal(Math.round(snapPeriod(8.1) * 10), 83);
  assert.equal(Math.round(snapPeriod(11.4) * 10), 111);
  assert.equal(Math.round(snapPeriod(34) * 10), 333);
});

test('a WebGL context loss in this tab lowers the tier on the reload, a forced tier stays', () => {
  const phone = { nav: { userAgent: IPHONE }, screen: { width: 390, height: 844 }, coarse: true };
  assert.equal(pickTier(phone, 0).tier, 'medium');
  assert.equal(pickTier(phone, 1).tier, 'low');
  assert.match(pickTier(phone, 1).reason, /graphics reset/);
  assert.equal(pickTier({ nav: { userAgent: DESKTOP, hardwareConcurrency: 12 }, screen: { width: 2560, height: 1440 } }, 1).tier, 'medium');
  assert.equal(pickTier({ ...phone, params: new URLSearchParams('?tier=high') }, 2).tier, 'high');
});
