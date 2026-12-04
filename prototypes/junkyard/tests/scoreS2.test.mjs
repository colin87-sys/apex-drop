// Air plan S2: a plain air pays, a STOMP on it pays, PERFECT POPs do not repeat down, lines bank at zones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createScore } from '../src/sim/score.js';
import { SCORE } from '../src/config.js';
import { ZONES } from '../src/park/layout.js';

const plain = (s, airTime, extra = {}) => s.event({ type: 'land', grade: 'CLEAN', airTime, tricks: [], ...extra });

test('a plain air of 0.8 s or more scores AIR 60 T^2 (at most 600), named by size; shorter scores nothing', () => {
  const s = createScore();
  plain(s, 0.6);
  assert.equal(s.line, null, 'a hop is not an entry');
  plain(s, 1.5);
  assert.deepEqual(s.line.entries.map((e) => [e.name, e.pts]), [['AIR', Math.round(60 * 1.5 * 1.5)]]);
  plain(s, 2.4);
  plain(s, 3.5);
  assert.deepEqual(s.line.entries.slice(1).map((e) => [e.name, e.pts]), [['BIG AIR', Math.round(60 * 2.4 * 2.4)], ['HUGE AIR', SCORE.AIR_MAX]]);
  assert.equal(s.line.entries[0].family, 'air');
});

test('a STOMP on a plain air: AIR x1.25 and STOMPED 150; a late STOMP adds the same', () => {
  const s = createScore();
  plain(s, 2, { stomp: 'STOMPED' });
  assert.deepEqual(s.line.entries.map((e) => [e.name, e.pts]), [['BIG AIR', Math.round(240 * 1.25)], ['STOMPED', 150]]);
  const t = createScore();
  plain(t, 2);
  t.event({ type: 'stomp', kind: 'STOMPED', late: true, grade: 'CLEAN' });
  assert.deepEqual(t.line.entries.map((e) => [e.name, e.pts]), [['BIG AIR', 240], ['STOMPED', 150 + 60]]);
});

test('PERFECT POP pays in full every time; other repeats ease to x0.6, x0.35', () => {
  const s = createScore();
  for (let i = 0; i < 4; i++) s.event({ type: 'pop', perfect: true });
  assert.deepEqual(s.line.entries.map((e) => e.pts), [250, 250, 250, 250]);
  assert.equal(SCORE.REPEAT_2, 0.6);
  assert.equal(SCORE.REPEAT_N, 0.35);
});

test('entering a new zone on the snow banks a line of 4 entries or more; a shorter line rides on', () => {
  const [a, b] = ZONES;
  const at = (zn) => ({ x: (zn.px[0] + zn.px[1]) / 2, z: (zn.pz[0] + zn.pz[1]) / 2 });
  const s = createScore();
  const r = { mode: 'RIDE', boost: 0, ...at(a) };
  s.step(1 / 60, r);
  for (let i = 0; i < 3; i++) s.event({ type: 'pop', perfect: true });
  Object.assign(r, at(b));
  s.step(1 / 60, r);
  assert.ok(s.line, 'three entries: no bank');
  s.event({ type: 'pop', perfect: true });
  Object.assign(r, at(a), { mode: 'AIR' });
  s.step(1 / 60, r);
  assert.ok(s.line, 'not in the air');
  r.mode = 'RIDE';
  s.step(1 / 60, r);
  assert.equal(s.line, null, 'banked on the snow');
  assert.equal(s.out.filter((o) => o.type === 'bank').at(-1).zone, a.name);
});
