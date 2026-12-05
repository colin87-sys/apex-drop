// Look plan L1 (junkyard-proto/v2-look/FABLE-RIDER-AND-TRAIL-LOOK-PLAN.md, 3.2 and 3.4): the ground map's window maths.
// The window snaps to whole texels, a park point keeps its texel's content across a move (the copy shifts by the same
// whole texels), and the wear takes any paint to nothing in about five moves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { groundWindow, wearG } from '../src/render/tracks.js';
import { PAINT } from '../src/config.js';

test('the window: 1024 texels of 0.11 m (112.6 m), 512 of 0.16 m on the low tier', () => {
  const w = groundWindow();
  assert.equal(w.size, 1024);
  assert.ok(Math.abs(w.span - 112.64) < 1e-9);
  assert.ok(Math.abs(groundWindow(PAINT.SIZE_LOW, PAINT.CELL_LOW).span - 81.92) < 1e-9);
});

test('centring snaps the origin to whole texels and puts the point near the middle', () => {
  const w = groundWindow();
  for (const [px, pz] of [[0, 0], [3.37, 811.9], [-41.02, 2201.55], [17.777, -19.3]]) {
    w.centre(px, pz);
    for (const o of [w.oz, w.ox]) assert.ok(Math.abs(o / w.cell - Math.round(o / w.cell)) < 1e-6, `origin ${o} on a texel`);
    const [u, v] = w.uv(px, pz);
    assert.ok(Math.abs(u - 0.5) < 0.001 && Math.abs(v - 0.5) < 0.001, `uv ${u}, ${v}`);
    assert.ok(w.off(px, pz) < w.cell, 'off the centre by under a texel');
  }
});

test('a park point maps to the same content before and after a move: its texel shifts by the copy offset', () => {
  const w = groundWindow();
  w.centre(0, 100);
  const pts = [[2.4, 110.3], [-8.1, 95.02], [0.05, 120.7]];
  const before = pts.map(([px, pz]) => w.texel(px, pz));
  const [du, dv] = w.centre(1.9, 100 + PAINT.RECENTRE + 0.7);
  assert.ok(Number.isInteger(du) && Number.isInteger(dv));
  assert.ok(du > 0, 'down the hill: the window moved down');
  pts.forEach(([px, pz], i) => {
    const [x, y] = w.texel(px, pz);
    // the copy writes new texel i from old texel i + du, so the point's old texel is its new one plus the shift
    assert.deepEqual([x + du, y + dv], before[i], `point ${i}`);
  });
});

test('the wear: full paint is gone after a handful of moves, the thresholded edge shrinks first', () => {
  let g = 1, moves = 0;
  while (g > 0.3) { g = wearG(g); moves++; } // 0.30 is the snow shader's body threshold
  assert.ok(moves >= 10 && moves <= 13, `the centre line of fresh paint shows for ${moves} moves`);
  let edge = 0.5, m2 = 0;
  while (edge > 0.3) { edge = wearG(edge); m2++; }
  assert.ok(m2 <= 4, `half-field paint (the outer half of a stamp) is gone after ${m2} moves`);
  assert.equal(wearG(0.01), 0);
});
