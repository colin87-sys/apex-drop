// Rails 2 step 1: the entry rule table (plan "Rail spin-on and rail tricks"). Pure function, nothing else involved.
import test from 'node:test';
import assert from 'node:assert/strict';
import { railEntry, quarterOf, ENTRY_STANCE } from '../src/sim/railEntry.js';

const D = Math.PI / 180;
const e = (o) => railEntry(o).stance;

test('straight at the rail with no swipe: 50-50, and the way down picks the end', () => {
  assert.equal(e({ travel: 0, rail: 0, descent: 15 * D }), '5050');
  assert.equal(e({ travel: 0, rail: 0, descent: 40 * D }), 'nosepress'); // a steep drop
  assert.equal(e({ travel: 0, rail: 0, descent: 3 * D }), 'tailpress'); // flat
  assert.equal(e({ travel: 0, rail: 0, descent: -20 * D }), 'tailpress'); // a hop up onto it
});

test('crossing the rail with no swipe: the board is already across it', () => {
  assert.equal(e({ travel: 90 * D, rail: 0, miss: 0 }), 'lipslide');
  assert.equal(e({ travel: -90 * D, rail: 0, miss: 0 }), 'boardslide');
});

test('swipes: each quarter, on a hop', () => {
  assert.equal(e({ spin: 90 * D, descent: 15 * D }), 'lipslide');
  assert.equal(e({ spin: -90 * D, descent: 15 * D }), 'boardslide');
  assert.equal(e({ spin: 180 * D, descent: 15 * D }), 'sw5050');
  assert.equal(e({ spin: -180 * D, descent: 15 * D }), 'sw5050');
  assert.equal(e({ spin: 270 * D, descent: 15 * D }), 'boardslide');
  assert.equal(e({ spin: -270 * D, descent: 15 * D }), 'lipslide');
  assert.equal(e({ spin: 360 * D, descent: 15 * D }), '5050');
});

test('off a kicker: a 360 and a 180 land square, a rotation right across the rail in the middle is a slide', () => {
  assert.equal(e({ spin: 360 * D }), '5050');
  assert.equal(e({ spin: 540 * D }), 'sw5050');
  assert.equal(e({ travel: 0, rail: 90 * D, spin: 90 * D, miss: 0 }), '5050'); // the rail runs across the path, a quarter spin puts the board along it
});

test('a board across the rail by miss: nose, tail or centre, nose slide, blunt', () => {
  // board across (ang = +90): the rail crosses the board at miss / sin(ang)
  assert.equal(e({ travel: 90 * D, rail: 0, miss: 0.1 }), 'lipslide');
  assert.equal(e({ travel: 90 * D, rail: 0, miss: 0.6 }), 'noseblunt');
  assert.equal(e({ travel: 90 * D, rail: 0, miss: -0.6 }), 'bluntslide');
  assert.equal(e({ travel: -90 * D, rail: 0, miss: 0.6 }), 'tailslide');
  assert.equal(e({ travel: -90 * D, rail: 0, miss: -0.6 }), 'noseslide');
  // a miss past the tip counts as the tip
  assert.equal(e({ travel: 90 * D, rail: 0, miss: 3 }), 'noseblunt');
});

test('halfway rounds in the spin direction, the quarter is the nearest otherwise', () => {
  assert.equal(quarterOf(45 * D, 1), 1);
  assert.equal(quarterOf(45 * D, -1), 0);
  assert.equal(quarterOf(-45 * D, -1), -1);
  assert.equal(quarterOf(-45 * D, 1), 0);
  assert.equal(quarterOf(40 * D, 0), 0);
  assert.equal(quarterOf(50 * D, 0), 1);
  assert.equal(quarterOf(30 * D, 1), 0);
  assert.equal(quarterOf(40 * D, 1), 1); // inside the 10 degree band
  assert.equal(quarterOf(52 * D, -1), 0); // inside the band: down
  assert.equal(quarterOf(70 * D, -1), 1);
  assert.equal(quarterOf(35 * D, 1), 1); // inside the 10 degree band
  assert.equal(quarterOf(170 * D, 0), 2);
  assert.equal(quarterOf(-170 * D, 0), 2);
});

test('it settles to the nearest quarter and says how far off square the board was', () => {
  const r = railEntry({ spin: 80 * D });
  assert.equal(r.quarter, 1);
  assert.ok(Math.abs(r.off + 10 * D) < 1e-9, `off ${r.off}`);
});

test('left and right mirror each other', () => {
  const swap = { 5050: '5050', sw5050: 'sw5050', boardslide: 'lipslide', lipslide: 'boardslide', noseslide: 'noseblunt', noseblunt: 'noseslide', tailslide: 'bluntslide', bluntslide: 'tailslide',
    nosepress: 'nosepress', tailpress: 'tailpress', swnosepress: 'swnosepress', swtailpress: 'swtailpress' };
  let n = 0;
  for (let a = -180; a <= 180; a += 7) for (let s = -540; s <= 540; s += 30) for (const miss of [-1.2, -0.3, 0, 0.3, 1.2]) for (const dsc of [-0.2, 0.1, 0.3, 0.7]) {
    const A = railEntry({ travel: a * D, rail: 0, spin: s * D, miss, descent: dsc }), B = railEntry({ travel: -a * D, rail: 0, spin: -s * D, miss: -miss, descent: dsc });
    // (a half-way tie follows the spin, and the nose/tail of a crossing board flips with the mirror: contact stays the same part of the board)
    assert.equal(A.contact, B.contact, `${a} ${s} ${miss} ${dsc}`);
    assert.equal(swap[A.stance], B.stance, `${a} ${s} ${miss} ${dsc}: ${A.stance} vs ${B.stance}`);
    n++;
  }
  assert.ok(n > 1000);
});

test('every input returns a stance', () => {
  const all = new Set(Object.values(ENTRY_STANCE).flatMap((o) => Object.values(o)));
  let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 20000; i++) {
    const r = railEntry({ travel: (rnd() - 0.5) * 8, rail: (rnd() - 0.5) * 8, spin: (rnd() - 0.5) * 16, miss: (rnd() - 0.5) * 6, descent: (rnd() - 0.5) * 3 });
    assert.ok(all.has(r.stance), r.stance);
    assert.ok(Math.abs(r.off) <= 55 * D + 1e-9);
    assert.ok(Number.isFinite(r.offset) && Number.isFinite(r.t));
  }
  assert.ok(railEntry({}).stance);
});
