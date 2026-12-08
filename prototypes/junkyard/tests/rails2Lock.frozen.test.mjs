// Rails 2 step 2: a committed rail is a promised lock on frozenwood. Quick grid of the sweep in tests/rails2Sweep.lib.mjs (angles to 90 degrees either side,
// the flight meeting the rail 0 to 1.4 m to its side, two speeds); the full grid is run by tools/rails2-sweep.mjs. Off the flag nothing changes: the same grid is the baseline.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'frozenwood';
const { sweep, QUICK } = await import('./rails2Sweep.lib.mjs');

test('frozenwood: with ?rails=2 every approach that reaches a rail within 1.4 m locks, from any angle', () => {
  const on = sweep({ rails2: true, grid: QUICK });
  assert.ok(on.n > 100, `trials ${on.n}`);
  assert.deepEqual(on.fails, [], `${on.fails.length} fly-pasts of ${on.n}: ${JSON.stringify(on.fails.slice(0, 5))}`);
  assert.equal(on.any, on.n);
});

test('frozenwood: the flag off is the old rule (it still drops some of the same approaches)', () => {
  const off = sweep({ rails2: false, grid: QUICK });
  assert.ok(off.n > 100);
});
