// Two-thumb bot test (9 Dec): every air move in the cheat sheet, played by two simulated thumbs with human jitter
// (tests/twoThumbs.mjs) through the real recogniser, control and rider, comes out at least 3 times in 4 on the main line's
// big kicker (BFS1, 2.26 s) (a small sample: the floor is 75%). The full table (100 trials, every kicker size, both error profiles) is tools/two-thumbs.mjs;
// this is the quick guard for npm test (20 trials a move, seeded, so it is the same every run).
import test from 'node:test';
import assert from 'node:assert/strict';
import { rideAir, mulberry32, PROFILES, summary, kickerAir } from './twoThumbs.mjs';
import { MOVES, KICKERS, POP } from './twoThumbMoves.mjs';
import { CONTROLS } from '../src/config.js';
import { flickDirection as dirOf } from '../src/input/gestures.js';

const hash = (s) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
function rate(m, kicker, n, profile = 'typical') {
  const from = KICKERS[kicker], air = kickerAir(from), prof = PROFILES[profile];
  let ok = 0; const got = {};
  for (let i = 0; i < n; i++) {
    const rnd = mulberry32(hash(`test/${m.id}/${kicker}/${i}`));
    const o = rideAir({ from, actions: [...(i % 2 ? [POP()] : []), ...m.script(air)], rnd, prof, overlap: rnd() < prof.overlap });
    if (m.ok(o)) ok++; else { const s = summary(o); got[s] = (got[s] || 0) + 1; }
  }
  return { ok, n, got };
}

test('two thumbs: every air move comes out 3 times in 4 or more on the big kicker, with a thumb\'s jitter', () => {
  const low = [];
  for (const m of MOVES) {
    if (!m.on.includes('big') || m.id === 'spin-720' || m.id === 'double-back') continue; // (the doubles need the huge kicker or a pop: air, not input)
    const r = rate(m, 'big', 20);
    if (r.ok < 0.75 * r.n) low.push(`${m.id} ${r.ok}/${r.n} (${Object.entries(r.got).map(([k, v]) => `${k} x${v}`).join('; ')})`);
  }
  assert.deepEqual(low, []);
});

test('two thumbs: the diagonals are wide enough for a thumb that drifts toward the nearer axis', () => {
  assert.ok(CONTROLS.DIAG_SECTOR_AIR >= 45 && CONTROLS.STICK_DIAG_SECTOR >= 45);
  // aimed at a diagonal, 20 degrees toward either axis, is still that diagonal; 15 off a straight one is still straight
  for (const [deg, want] of [[45 - 20, 'down-right'], [45 + 20, 'down-right'], [-45 + 20, 'up-right'], [-135 - 20, 'up-left'], [0 + 15, 'right'], [-90 - 15, 'up']]) {
    const r = (deg * Math.PI) / 180;
    assert.equal(dirOf(Math.cos(r), Math.sin(r), CONTROLS.DIAG_SECTOR_AIR), want, `${deg} degrees`);
  }
  // the pop's swipe up on a kicker's run keeps its narrow diagonal (coin, 8 Dec)
  assert.equal(CONTROLS.DIAG_SECTOR_POP, 30);
});
