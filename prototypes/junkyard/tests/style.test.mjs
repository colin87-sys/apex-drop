// Trick depth stage 0 (FABLE-TRICK-DEPTH-PLAN sections 3.2, 3.4 and 3.5): src/sim/style.js. Entry keys, the line
// multiplier by keys, each style mark's rule, the cap, SKETCHY, the bonus, and the worked example's numbers. The
// manual freeze, the ground refresh limit and the no-input grind are in tests/jib.test.mjs. score.js calls none of
// this until stage 3.
import test from 'node:test';
import assert from 'node:assert/strict';
import { keyOf, lineMultiplier, styleBonus, createStyle, isGrabbed, isStomped, isInAndOut, isLocked, isSwitch, isLinked, isPopped, isOneBigOne, isFresh } from '../src/sim/style.js';
import { railPoints, spinName } from '../src/sim/jib.js';
import { JIB, STYLE } from '../src/config.js';

test('keys: ON, OUT, PRETZEL and REDIRECT do not make a new key', () => {
  assert.equal(keyOf('FS 180 ON'), 'FS 180');
  assert.equal(keyOf('FS 180 OUT'), 'FS 180');
  assert.equal(keyOf('PRETZEL BS 180 OUT'), 'BS 180');
  assert.equal(keyOf('WALLRIDE REDIRECT'), 'WALLRIDE');
  assert.equal(keyOf('TWEAKED CRAIL'), 'TWEAKED CRAIL');
  assert.equal(keyOf('NOSE BLUNT'), 'NOSE BLUNT');
});

test('line multiplier: +0.5 a key, +0.25 a ground key, the first ground key free with no other, capped at 8', () => {
  assert.equal(lineMultiplier([]), 1);
  assert.equal(lineMultiplier([{ name: 'FS 180' }, { name: 'FS 180 ON' }, { name: 'PRETZEL FS 180 OUT' }]), 1);
  assert.equal(lineMultiplier([{ name: 'FS 180' }, { name: 'BOARDSLIDE' }]), 1.5);
  assert.equal(lineMultiplier([{ name: 'TAIL MANUAL', family: 'ground' }]), 1);
  assert.equal(lineMultiplier([{ name: 'TAIL MANUAL', family: 'ground' }, { name: 'OLLIE', family: 'ground' }]), 1.25);
  assert.equal(lineMultiplier([{ name: 'FS 180' }, { name: 'OLLIE', family: 'ground' }]), 1.25);
  assert.equal(lineMultiplier(Array.from({ length: 30 }, (_, i) => ({ name: `T${i}` }))), 8);
});

test('each mark\'s rule', () => {
  assert.ok(isGrabbed(0.25) && !isGrabbed(0.2));
  assert.ok(isStomped({ grade: 'PERFECT', tricks: [{}] }) && !isStomped({ grade: 'PERFECT', tricks: [] }) && !isStomped({ grade: 'CLEAN', tricks: [{}] }));
  assert.ok(isInAndOut({ on: { side: 'left' }, out: true }) && !isInAndOut({ on: null, out: true }));
  assert.ok(isLocked({ stance: 'tailslide', stanceT: 1.0, perfect: true }));
  assert.ok(!isLocked({ stance: '5050', stanceT: 3, perfect: true }) && !isLocked({ stance: 'tailslide', stanceT: 0.9, perfect: true }) && !isLocked({ stance: 'tailslide', stanceT: 2, perfect: false }));
  assert.ok(isSwitch({ fromSwitch: true, rotation: true, grade: 'CLEAN' }) && !isSwitch({ fromSwitch: true, rotation: true, grade: 'SKETCHY' }) && !isSwitch({ fromSwitch: false, rotation: true, grade: 'PERFECT' }));
  assert.ok(isLinked(0.3) && isLinked(0.4) && !isLinked(0.5) && !isLinked(-0.1));
  assert.ok(isPopped({ named: true, tricks: 1 }) && !isPopped({ named: false, tricks: 1 }) && !isPopped({ named: true, tricks: 0 }));
  assert.ok(isOneBigOne({ air: 1.5, rotations: 1, grabT: 0.9, grade: 'CLEAN' }));
  assert.ok(!isOneBigOne({ air: 1.5, rotations: 2, grabT: 1.2, grade: 'CLEAN' }) && !isOneBigOne({ air: 1.1, rotations: 1, grabT: 1, grade: 'PERFECT' }) && !isOneBigOne({ air: 1.5, rotations: 1, grabT: 0.8, grade: 'PERFECT' }));
  assert.ok(isFresh(['A', 'B', 'C', 'D', 'E', 'F']) && !isFresh(['A', 'B', 'C', 'D', 'E', 'A']) && !isFresh(['A', 'B', 'C', 'D', 'E']));
});

test('the bonus is round(total x 0.05 x marks), capped at 10 marks (+50%); SKETCHY takes one off, never below 0; FRESH is 2 at the bank', () => {
  assert.equal(styleBonus(12345, 3), Math.round(12345 * 0.15));
  assert.equal(styleBonus(1000, 14), 500);
  const ev = [];
  const s = createStyle((e) => ev.push(e));
  s.sketchy();
  assert.equal(s.marks, 0);
  s.mark('GRABBED'); s.mark('ONE BIG ONE');
  assert.equal(s.marks, 3);
  s.sketchy();
  assert.equal(s.marks, 2);
  assert.throws(() => s.mark('NOPE'));
  const b = s.bank(10000, ['A', 'B', 'C', 'D', 'E', 'F']);
  assert.deepEqual([b.marks, b.bonus], [4, 2000]);
  assert.deepEqual(b.list, ['GRABBED', 'ONE BIG ONE', 'FRESH']);
  assert.equal(s.marks, 0, 'starts again');
  for (let i = 0; i < 12; i++) s.mark('STOMPED');
  assert.equal(s.bank(1000).bonus, 1000 * STYLE.PER_MARK * STYLE.MAX_MARKS);
  assert.equal(ev.filter((e) => e.type === 'style').length, 15);
});

test('the worked example (section 3.5): raw 12,390, multiplier 4.5, total 55,755, style 11,151, banked 66,906', () => {
  // the entries as the plan prices them; the rail and spin-on numbers come from jib.js
  const on = spinName('FS 180', { on: true, side: 'left', stance: 'boardslide' });
  const onPts = Math.round((150 + on.add) * JIB.ON_OUT_MUL);
  const grind = Math.round(railPoints({ held: { boardslide: 0.7, tailslide: 0.7, nosepress: 0.6 }, counted: ['boardslide', 'tailslide', 'nosepress'], switchUps: 1, on: { side: 'left' } }));
  const out = spinName('BS 180', { out: true, side: 'right', stance: 'nosepress', onSide: 'left' });
  const outPts = Math.round((150 * JIB.ON_OUT_MUL + out.add) * 1.5 * 1.25); // CLEAN chain x1.5, LINK x1.25
  const butter = (200 * 2.12 + 120) * 1.25;
  const entries = [
    { name: on.name, points: onPts },
    { name: 'TAIL SLIDE', points: grind },
    { name: 'PERFECT POP', points: 300 },
    { name: out.name, points: outPts },
    { name: 'TAIL BUTTER 180', family: 'ground', points: butter },
    { name: 'PERFECT POP', points: 156 },
    { name: 'FS CORK 360', points: 2700 },
    { name: 'TWEAKED CRAIL', points: 2025 },
    { name: 'FRONTFLIP', points: 2813 },
    { name: 'WALL TAP', family: 'ground', points: 350 },
  ];
  assert.deepEqual([on.name, out.name, onPts, grind, outPts, butter], ['FS 270 ON', 'PRETZEL BS 180 OUT', 281, 2452, 633, 680]);
  const raw = entries.reduce((a, e) => a + e.points, 0);
  assert.equal(raw, 12390);
  const mul = lineMultiplier(entries);
  assert.equal(mul, 4.5);
  const total = raw * mul;
  assert.equal(total, 55755);
  const s = createStyle();
  for (const m of ['IN AND OUT', 'LINKED', 'GRABBED', 'STOMPED']) s.mark(m);
  const b = s.bank(total, entries.map((e) => e.key || keyOf(e.name)));
  assert.equal(b.bonus, 11151);
  assert.equal(total + b.bonus, 66906);
});
