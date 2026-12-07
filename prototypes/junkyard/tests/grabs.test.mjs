// Control review C2: grabs by place. A second finger put down in the air grabs where the hand goes (the screen is
// the board seen from behind: top the front hand, bottom the back hand, toe edge on the right riding forward and on
// the left riding switch). A drag of GRAB_DIAG_PX from there changes it; one thumb still works by drag alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRecognizer, placeOf } from '../src/input/gestures.js';
import { createControl } from '../src/input/control.js';
import { createTricks, grabOf, grabLabel } from '../src/sim/tricks.js';
import { GESTURE, JIB } from '../src/config.js';
import { classicControls } from './fill.mjs';

const SIZE = { w: 1000, h: 500 };
const DT = 1 / 120;
const Q = { 'top-left': [250, 100], 'top-right': [750, 100], 'bottom-left': [250, 400], 'bottom-right': [750, 400] };

test('the four places and the drags from them, riding forward and switch', () => {
  const p = (k) => { const [row, col] = k.split('-'); return { row, col }; };
  assert.equal(grabOf(null, p('top-right')), 'mute');
  assert.equal(grabOf(null, p('top-left')), 'melon');
  assert.equal(grabOf(null, p('bottom-right')), 'indy');
  assert.equal(grabOf(null, p('bottom-left')), 'stalefish');
  // switch: the toe edge is on the left
  assert.equal(grabOf(null, p('top-left'), false), 'mute');
  assert.equal(grabOf(null, p('bottom-right'), false), 'stalefish');
  // up NOSE, down TAIL, and the three cross-body grabs
  assert.equal(grabOf('up', p('top-left')), 'nose');
  assert.equal(grabOf('down', p('bottom-right')), 'tail');
  assert.equal(grabOf('up', p('bottom-right')), 'crail');
  assert.equal(grabOf('down', p('top-left')), 'seatbelt');
  assert.equal(grabOf('right', p('bottom-left')), 'roastbeef');
  assert.equal(grabOf('left', p('bottom-right'), false), 'roastbeef', 'mirrored riding switch');
  // one thumb: still INDY, the drag by the same geometry
  assert.equal(grabOf(null, null), 'indy');
  assert.deepEqual(['up', 'down', 'up-right', 'up-left', 'down-right', 'down-left'].map((d) => grabOf(d, null)), ['nose', 'tail', 'mute', 'melon', 'indy', 'stalefish']);
  // the names: a tweaked MELON is a METHOD
  assert.equal(grabLabel('melon', false), 'MELON');
  assert.equal(grabLabel('melon', true), 'METHOD');
  assert.equal(grabLabel('roastbeef', true), 'TWEAKED ROAST BEEF');
  assert.deepEqual(placeOf(500, 500 * JIB.GRAB_ROW_SPLIT - 1, SIZE), { row: 'top', col: 'right' });
  assert.equal(placeOf(1, 1, null), null);
});

/** A recognizer in the air with the steering finger down from the ride, then a second finger at `at`. */
function second(at, { flick = false } = {}) {
  let air = false;
  const rec = createRecognizer({ inAir: () => air, screen: () => SIZE });
  rec.down(1, 500, 300, 0);
  air = true;
  rec.down(2, at[0], at[1], 10);
  let t = 10;
  if (flick) for (; t <= 50; t += 8) rec.move(2, at[0], at[1] - (t - 10) * 1.5, t);
  for (; t <= 400; t += 8) rec.tick(t);
  return { rec, t };
}

test('a second finger reports its place; one that flicked, or was down through the take-off, does not', classicControls(() => {
  for (const [k, at] of Object.entries(Q)) {
    const { rec } = second(at);
    const [row, col] = k.split('-');
    assert.ok(rec.holding);
    assert.deepEqual(rec.grabPlace, { row, col }, k);
    assert.equal(rec.grabDir, null);
  }
  const fl = second(Q['bottom-right'], { flick: true }).rec;
  assert.ok(fl.holding, 'the flick then hold');
  assert.equal(fl.grabPlace, null);
  // the finger down from the ride holds too, with no place
  let air = false;
  const rec = createRecognizer({ inAir: () => air, screen: () => SIZE });
  rec.down(1, 250, 100, 0);
  air = true;
  for (let t = 8; t <= 400; t += 8) rec.tick(t);
  assert.ok(rec.holding);
  assert.equal(rec.grabPlace, null, 'held through the take-off: no place');
}));

test('from a place, a settling thumb keeps the grab; a drag of GRAB_DIAG_PX up from bottom right is a CRAIL', classicControls(() => {
  const { rec, t } = second(Q['bottom-right']);
  const [x, y] = Q['bottom-right'];
  let tt = t;
  for (let i = 1; i <= 10; i++) { tt += 8; rec.move(2, x, y - i * 1.5, tt); rec.tick(tt); } // 15 px
  assert.equal(rec.grabDir, null);
  assert.equal(grabOf(rec.grabDir, rec.grabPlace), 'indy');
  for (let i = 1; i <= 20; i++) { tt += 8; rec.move(2, x, y - 15 - i * 2.5, tt); rec.tick(tt); } // to 65 px
  assert.equal(rec.grabDir, 'up');
  assert.equal(grabOf(rec.grabDir, rec.grabPlace), 'crail');
  assert.ok(!rec.drain().some((e) => e.type === 'flick'), 'a grab drag, not a flick');
}));

test('control passes the place and drag; the director names the grab by geometry on the landing', classicControls(() => {
  const rec = second(Q['top-left']).rec;
  const source = { drain: () => rec.drain(), steer: () => rec.steer, holding: () => rec.holding, grab: () => rec.grab, grabDir: () => rec.grabDir, grabPlace: () => rec.grabPlace };
  const c = createControl(source);
  const inp = c.input({ mode: 'AIR' });
  assert.deepEqual(inp.grabPlace, { row: 'top', col: 'left' });
  for (const [toeRight, name] of [[true, 'METHOD'], [false, 'JAPAN']]) {
    const r = { time: 0, switch: !toeRight };
    const tr = createTricks(r, () => {});
    tr.takeoff(); tr.setAir(2.5);
    let left = 2.4;
    const g = grabOf(inp.grabDir, inp.grabPlace, !tr.state.switchAtTakeoff);
    for (let i = 0; i < 100; i++) { r.time += DT; left -= DT; tr.step(DT, { hold: true, grab: g, left }); }
    assert.deepEqual(tr.land().tricks.map((t) => t.name), [name]);
  }
  assert.ok(GESTURE.AIR_HOLD_MS < 400);
}));
