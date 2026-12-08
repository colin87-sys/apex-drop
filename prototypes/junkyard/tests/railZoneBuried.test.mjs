// A rail buried along its whole length has spans = [] (park/rails.js). The rail-zone markers read zoneRange for every rail at start-up;
// reading spans[0] of [] threw and left the Three Lines build on a blank sky (whole-of-Peak-Park build, BOTTOM rails on the coarse ground).
import test from 'node:test';
import assert from 'node:assert/strict';
import { zoneRange } from '../src/sim/railQuery.js';

test('zoneRange: a fully buried rail (spans []) does not throw and stays on the rail', () => {
  const q = { spans: [], length: 12 };
  for (const end of ['start', 'end']) {
    const [a, b] = zoneRange(q, end, 3);
    assert.ok(Number.isFinite(a) && Number.isFinite(b) && a >= 0 && b <= 12 && a <= b);
  }
});

test('zoneRange: spans and no spans unchanged', () => {
  assert.deepEqual(zoneRange({ spans: null, length: 10 }, 'end', 3), [7, 10]);
  assert.deepEqual(zoneRange({ spans: [[1, 4], [6, 9]], length: 10 }, 'start', 5), [1, 4]);
  assert.deepEqual(zoneRange({ spans: [[1, 4], [6, 9]], length: 10 }, 'end', 5), [6, 9]);
});
