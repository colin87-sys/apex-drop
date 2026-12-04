// Trick-depth stage 3: keys for repeats and the multiplier, the half step for ground keys, the style marks and the
// bonus at the bank, the first-ride hints' limits, and the autopilot's showcase sliding its rails in stances.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createScore } from '../src/sim/score.js';
import { createHints, HINTS } from '../src/ui/hints.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { SCORE, STYLE } from '../src/config.js';
import { LAP, gardenRider } from './garden.mjs';

const DT = 1 / 120;
const rider = { mode: 'RIDE', x: NaN, z: NaN, jib: { ground: null } };
const tick = (s, secs) => { for (let i = 0; i < secs / DT; i++) s.step(DT, rider); };
const land = (s, tricks, grade = 'CLEAN', extra = {}) => s.event({ type: 'land', grade, airTime: 0.8, tricks, ...extra }, rider);
const spin = (name, base = 300) => ({ name, family: 'spin', base });

test('keys: ON, OUT and PRETZEL are one key for repeats and the multiplier; ground keys add half a step', () => {
  const s = createScore();
  land(s, [spin('FS 180')]);
  land(s, [spin('FS 180 OUT')]);
  assert.equal(s.line.entries[1].repeat, 2, 'the suffix does not dodge the repeat rule');
  assert.equal(s.line.entries[1].pts, Math.round(300 * SCORE.REPEAT_2));
  assert.equal(s.multiplier(), 1);
  land(s, [spin('BS 360')]);
  assert.equal(s.multiplier(), 1 + SCORE.MULT_STEP);
  s.event({ type: 'press', name: 'TAIL MANUAL', points: 200 }, rider);
  s.event({ type: 'ollie', name: 'OLLIE' }, rider);
  assert.equal(s.multiplier(), 1 + SCORE.MULT_STEP + 2 * (SCORE.MULT_STEP / 2));
});

test('style: marks during a line become +5% each at the bank; a SKETCHY landing takes one off', () => {
  const s = createScore();
  land(s, [spin('FS 360'), { name: 'INDY', family: 'grab', base: 200, time: 0.4 }], 'PERFECT', { overlap: 0.3 }); // STOMPED, GRABBED
  assert.deepEqual(s.out.filter((o) => o.type === 'style').map((o) => o.mark), ['GRABBED', 'STOMPED']);
  assert.equal(s.styleMarks(), 2);
  land(s, [spin('BS 180')], 'SKETCHY');
  assert.equal(s.styleMarks(), 1);
  const line = s.lineTotal();
  tick(s, SCORE.LINE_OPEN + SCORE.LINE_FADE + 0.1);
  const b = s.out.find((o) => o.type === 'bank');
  assert.equal(b.line, line);
  assert.equal(b.style, Math.round(line * STYLE.PER_MARK));
  assert.equal(b.total, line + b.style);
  assert.equal(s.banked, b.total);
  assert.equal(s.styleMarks(), 0, 'the marks start again');
});

test('style: LINKED, POPPED, SWITCH, IN AND OUT, LOCKED and ONE BIG ONE', () => {
  const marks = (s) => s.out.filter((o) => o.type === 'style').map((o) => o.mark);
  // LINKED: a manual ending at the take-off; POPPED: its OLLIE with a trick in the air
  const a = createScore();
  a.event({ type: 'press', name: 'TAIL MANUAL', points: 150, why: 'pop' }, rider);
  a.event({ type: 'ollie', name: 'OLLIE' }, rider);
  a.event({ type: 'takeoff', kind: 'pop' }, rider);
  land(a, [spin('SW BS 180')]);
  assert.deepEqual(marks(a), ['LINKED', 'SWITCH', 'POPPED']);
  // a manual ending more than LINKED_WITHIN before the take-off is not linked
  const b = createScore();
  b.event({ type: 'press', name: 'TAIL MANUAL', points: 150 }, rider);
  tick(b, STYLE.LINKED_WITHIN + 0.1);
  b.event({ type: 'takeoff', kind: 'pop' }, rider);
  assert.deepEqual(marks(b), []);
  // IN AND OUT and LOCKED: a spin-on grind held in a tail slide, a PERFECT POP off it and a spin out
  const c = createScore();
  c.event({ type: 'grind', rail: 'R1' }, rider);
  land(c, [spin('FS 270 ON')], 'CLEAN', { rail: true });
  const sum = { name: 'TAIL SLIDE', points: 900, on: true, last: 'tailslide', held: { tailslide: STYLE.LOCKED_HOLD + 0.1 } };
  c.event({ type: 'grind-end', rail: 'R1', time: 1.5, sum }, rider);
  c.event({ type: 'pop', perfect: true, rail: 'R1' }, rider);
  land(c, [spin('BS 180 OUT')]);
  assert.deepEqual(marks(c), ['LOCKED', 'IN AND OUT']);
  // ONE BIG ONE: 1.2 s or more, one rotation, a grab for 60% of it
  const d = createScore();
  land(d, [spin('FS 360'), { name: 'TWEAKED INDY', family: 'grab', base: 400, time: 0.9 }], 'CLEAN', { airTime: 1.4 });
  assert.ok(marks(d).includes('ONE BIG ONE'));
  assert.ok(d.styleMarks() >= 2, 'worth two marks');
});

test('FRESH: six or more trick entries and no key repeated, at the bank', () => {
  const s = createScore();
  for (const n of ['FS 180', 'BS 360', 'BACKFLIP', 'FS CORK 540', 'CAB 180', 'BS 540']) land(s, [spin(n)]);
  tick(s, SCORE.LINE_OPEN + SCORE.LINE_FADE + 0.1);
  const b = s.out.find((o) => o.type === 'bank');
  assert.equal(b.marks, 2 + 1, 'FRESH (2) and SWITCH from the CAB (1)');
  assert.equal(b.style, Math.round(b.line * 3 * STYLE.PER_MARK));
});

test('first-ride hints: at most twice each per device, never two within 10 s, not over the guide', () => {
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  let guide = false;
  const h = createHints({ storage, guideOn: () => guide });
  assert.equal(h.offer('manual', 0), HINTS.manual);
  assert.equal(h.offer('butter', 5), null, 'within 10 s of the last');
  guide = true;
  assert.equal(h.offer('butter', 11), null, 'not over the guide');
  guide = false;
  assert.equal(h.offer('butter', 12), HINTS.butter);
  assert.equal(h.offer('manual', 30), HINTS.manual);
  assert.equal(h.offer('manual', 60), null, 'twice per device');
  // a new session on the same device remembers
  const h2 = createHints({ storage });
  assert.equal(h2.offer('manual', 100), null);
  assert.equal(h2.offer('butter', 100), HINTS.butter);
  // blocked storage still works for the session
  const h3 = createHints({ storage: { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } } });
  assert.equal(h3.offer('wall', 0), HINTS.wall);
});

test('the showcase slides its rails in stances (two per rail); without tricks the autopilot rides 50-50', () => {
  const run = (tricks) => {
    const r = gardenRider();
    const ap = createAutopilot({ line: LAP.left, tricks, railPops: false });
    for (let t = 0; t < 40; t += DT) r.step(DT, ap.input(r));
    return r.events.filter((e) => e.type === 'grind-end' && e.sum);
  };
  const show = run(true), plain = run(false);
  assert.ok(show.length >= 1);
  assert.ok(show.some((e) => e.sum.name !== '50-50' && e.sum.counted.length >= 2), show.map((e) => e.sum.name).join());
  assert.ok(plain.every((e) => e.sum.name === '50-50'));
});
