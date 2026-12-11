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
  test(`parity ${m.name}, ${T} s air: the turn's pace over the air follows Shredders' (rate = momentum / the pose's MOI), rms under 0.15`, () => {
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

// a second flick, a hold, or the air filling a flip into a double: the flips never turn faster than Shredders' top flip rate
for (const [label, script] of [['up, up', [{ dir: 'up', at: 0.05 }, { dir: 'up', at: 0.3 }]], ['fill to a double', [{ dir: 'up', at: 0.05 }]]]) {
  test(`parity flips, ${label} on a 3.4 s air: every flip no faster than Shredders' top rate`, () => {
    const { rows, names } = fly(3.4, script);
    const p = pace(rows), [, hi] = band(kindOf(names[0]));
    assert.ok(p.med <= hi * (1 + TOL), `${names.join('+')}: ${p.med.toFixed(0)} deg/s, Shredders at most ${hi.toFixed(0)}`);
  });
}
