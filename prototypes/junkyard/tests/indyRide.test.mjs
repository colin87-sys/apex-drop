// 540 INDY C10: the autopilot rides each run line from the start to the finish arch; no NaN, no respawn on the plain lines.
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.JJ_MAP = 'indy540';
const { ride } = await import('./indyRide.mjs');
const L = await import('../src/park/layout.js');

test('the lines exist: main, fall, left, right, each from the start to the finish', () => {
  for (const n of ['main', 'fall', 'left', 'right']) assert.ok(L.LINES[n] && L.LINES[n].length > 20, n);
  assert.ok(L.RESPAWNS.length > 10);
});
for (const line of ['main', 'fall', 'left', 'right']) {
  test(`ride ${line}: finishes under 90 s with no respawn`, () => {
    const o = ride(0, line, { maxT: 120 });
    assert.ok(!o.nan); assert.ok(o.time !== null && o.time < 90, `time ${o.time}`);
    assert.equal(o.respawns.length, 0, JSON.stringify(o.respawns));
    assert.ok(o.minSpeed > 0);
  });
}
test('ride main with a steering wobble (seeds 1 to 3) still finishes', () => {
  for (const seed of [1, 2, 3]) { const o = ride(seed, 'main', { maxT: 150 }); assert.ok(!o.nan && o.time !== null, `seed ${seed}: ${o.time} ${JSON.stringify(o.respawns)}`); }
});
