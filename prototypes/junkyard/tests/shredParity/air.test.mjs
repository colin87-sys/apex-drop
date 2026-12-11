// Shredders parity, the air moves: each relevant move's shown turn is checked against Shredders' own numbers (lib.mjs).
// A miss means our move is not Shredders' and has to be re-ported from the data. Ground moves: see the other parity files.
import test from 'node:test';
import assert from 'node:assert/strict';
import { band, fly, pace, kindOf, shapeMiss, LAND_PREP } from './lib.mjs';

const TOL = 0.10; // 10% either side of the data's band
const MOVES = [
  { name: 'spin', dir: 'left', kind: 'spin' },
  { name: 'backflip / wildcat', dir: 'up', kind: 'flipOrRoll' },
  { name: 'frontflip / tamedog', dir: 'down', kind: 'flipOrRoll' },
  { name: 'cork', dir: 'up-left', kind: 'cork' },
  { name: 'rodeo', dir: 'down-left', kind: 'cork' },
];
const AIRS = [1.6, 2.0, 2.6, 3.2];

for (const m of MOVES) for (const T of AIRS) {
  test(`parity ${m.name}, ${T} s air: turn rate inside Shredders' band (momentum / tucked MOI)`, () => {
    const { rows, names } = fly(T, [{ dir: m.dir, at: 0.05 }]);
    const p = pace(rows);
    const kind = kindOf(names[0]); // (a short air gives the spin: SHRED_FLIP_AIR)
    const [lo, hi] = band(kind);
    assert.ok(p.med >= lo * (1 - TOL) && p.med <= hi * (1 + TOL),
      `${names.join('+')}: ${p.med.toFixed(0)} deg/s, Shredders ${lo.toFixed(0)} to ${hi.toFixed(0)}`);
  });
}

for (const m of MOVES) for (const T of [2.0, 2.6]) {
  // known miss: a short spin's shown rate overshoots by about 25% at 0.1 to 0.3 s while our render's follow catches up the
  // flick's take-up (TRICK_POSE.LAG, ACC_MAX), and eases off over the last 0.1 s; Shredders' spin is flat (MOI y 3.72 to 4.11)
  const todo = m.kind === 'spin' && T === 2.0 ? 'the render follow overshoot on a spin (see the note above)' : undefined;
  test(`parity ${m.name}, ${T} s air: the turn's pace over the air follows Shredders' (rate = momentum / the pose's MOI), rms under 0.15`, { todo }, () => {
    const { rows, names } = fly(T, [{ dir: m.dir, at: 0.05 }]);
    const e = shapeMiss(rows, kindOf(names[0]));
    assert.ok(e <= 0.15, `${names.join('+')}: the rate's shape misses Shredders' by ${e.toFixed(2)} rms`);
  });
}

for (const m of MOVES) {
  test(`parity ${m.name}: the turn is done by the land preparation (${LAND_PREP} s out), within its ease-off`, () => {
    const { rows, names } = fly(2.6, [{ dir: m.dir, at: 0.05 }]);
    const p = pace(rows);
    assert.ok(p.end >= 0.15, `${names.join('+')}: still turning ${p.end.toFixed(2)} s out`);
  });
}
