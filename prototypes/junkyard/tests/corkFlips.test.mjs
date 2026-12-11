// Shredders rebuild (clip 5's HUD: DOUBLE FS CORK 720, SW TRIPLE FS CORK 540; clip 1's multi-inversion corks): a cork or rodeo
// carries its own flip count, apart from its spin. The air sets how many fit (TRICK.CORK_FLIP_TIME each, at most CORK_FLIPS_MAX);
// a flick picks one fewer or all of them (the random relevant move), never the same count twice running; a spin that gets an up
// or down flick turns into a cork. The shown figure goes upside down once per flip (trickPose's K axis) and lands upright.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTricks } from '../src/sim/tricks.js';
import { createTrickPose } from '../src/render/trickPose.js';
import { TRICK, trickTime as simTime } from '../src/config.js'; // (speed pass: the air's trick clock)
const realTime = (t) => t / simTime(1);

const DT = 1 / 120;

/** One air of T real seconds with flicks `script` ([{ dir, at, hold }]); counts the shown figure's inversions. */
function makeRider() { const r = { time: 0, airTime: 0, switch: false }, ev = []; return { r, ev, tr: createTricks(r, (e) => ev.push({ t: realTime(r.airTime), ...e })), tp: createTrickPose() }; }
function run(Treal, script, { hold = false, rider = makeRider() } = {}) {
  const T = simTime(Treal);
  const { r, ev, tr, tp } = rider;
  r.airTime = 0; ev.length = 0;
  tr.takeoff(null); tr.setAir(T);
  const todo = script.map((s) => ({ ...s }));
  let inv = 0, wasInv = false, maxFlips = 0;
  while (r.airTime < T - 1e-9) {
    const left = T - r.airTime;
    for (const s of todo) if (!s.fired && r.airTime >= simTime(s.at) - 1e-9) { s.fired = true; tr.flick(s.dir, left, {}); }
    tr.step(DT, { hold, left });
    r.time += DT; r.airTime += DT;
    const o = tp.update(DT, { ...tr.view(), hold, airLeft: T - r.airTime, mode: 'AIR', switch: false });
    maxFlips = Math.max(maxFlips, tr.view().flips || 0);
    // the board's up (the figure's +Y) through the shown rotation; upside down below -0.5
    const q = o.q;
    const up = 1 - 2 * (q[0] * q[0] + q[2] * q[2]);
    const isInv = up < -0.5;
    if (isInv && !wasInv) inv++;
    wasInv = isInv;
  }
  const land = tr.land();
  for (let i = 0; i < 60; i++) { r.time += DT; tp.update(DT, { ...tr.view(), hold: false, airLeft: 0, mode: 'RIDE', switch: false }); }
  return { ev, inv, maxFlips, land, names: land.tricks.map((t) => t.name) };
}

test('cork flips: a cork flick on a long air names its flip count and lands clean', () => {
  const { names, land, maxFlips, inv } = run(2.4, [{ dir: 'up-left', at: 0.05 }]);
  assert.equal(inv, maxFlips, `the figure went upside down ${inv} times for ${maxFlips} flips`);
  assert.equal(names.length, 1, names.join());
  assert.match(names[0], /^FS (DOUBLE |TRIPLE )?CORK \d+$/);
  const want = maxFlips === 2 ? 'DOUBLE ' : maxFlips >= 3 ? 'TRIPLE ' : '';
  assert.ok(names[0].includes(`CORK`) && (want === '' ? !/DOUBLE|TRIPLE/.test(names[0]) : names[0].includes(want)), `${names[0]} with ${maxFlips} flips`);
  assert.ok(Math.abs(land.e) < 1e-6, `landing error ${land.e}`);
});

test('cork flips: the count varies from cork to cork (one fewer or all that fit), never past CORK_FLIPS_MAX', () => {
  const seen = new Set(), rider = makeRider();
  for (let i = 0; i < 6; i++) {
    // (Shredders' flip takes 1.22 s, so a 2.4 s air only ever fits one: a bigger air shows the varying count)
    const { maxFlips } = run(3.2, [{ dir: 'up-left', at: 0.05 }], { rider });
    assert.ok(maxFlips >= 1 && maxFlips <= TRICK.CORK_FLIPS_MAX, `${maxFlips}`);
    seen.add(maxFlips);
  }
  assert.ok(seen.size >= 2, `always ${[...seen]}`);
});

test('cork flips: a short air still corks with one flip (a single CORK, no DOUBLE)', () => {
  // (Shredders parity: a cork needs TRICK.SHRED_FLIP_AIR, 1.45 s of turn; 1.9 s is about the shortest air that gives one)
  const { names } = run(1.9, [{ dir: 'up-left', at: 0.05 }]);
  assert.equal(names.length, 1, names.join());
  assert.match(names[0], /^FS CORK \d+$/);
});

test('cork flips: a rodeo (down-left) names its flips the same way', () => {
  const { names } = run(2.4, [{ dir: 'down-left', at: 0.05 }]);
  assert.equal(names.length, 1, names.join());
  assert.match(names[0], /RODEO/);
});

test('cork flips: with TRICK.CORK_FLIPS off the old naming holds (DOUBLE only from a 1080)', () => {
  const was = TRICK.CORK_FLIPS; TRICK.CORK_FLIPS = false;
  try {
    const { names } = run(1.2, [{ dir: 'up-left', at: 0.05 }]);
    assert.ok(names.length === 1 && !/DOUBLE|TRIPLE/.test(names[0]), names.join());
  } finally { TRICK.CORK_FLIPS = was; }
});

// (TRICK.FLIP_ROLL) the steam trick list's two flip inputs: nose over tail, and the body's somersault about the board's length
test('somersaults: up and down flicks pick BACKFLIP / FRONTFLIP or WILDCAT / TAMEDOG, both kinds, never three alike running', () => {
  const rider = makeRider(), names = [];
  for (let i = 0; i < 8; i++) for (const dir of ['up', 'down']) names.push(run(2.0, [{ dir, at: 0.05 }], { rider }).names[0]);
  const back = names.filter((n, i) => i % 2 === 0), front = names.filter((n, i) => i % 2 === 1);
  assert.ok(back.every((n) => /^(BACKFLIP|WILDCAT)$/.test(n)) && front.every((n) => /^(FRONTFLIP|TAMEDOG)$/.test(n)), names.join());
  assert.ok(names.some((n) => /WILDCAT|TAMEDOG/.test(n)) && names.some((n) => /BACKFLIP|FRONTFLIP/.test(n)), names.join());
  const roll = names.map((n) => /WILDCAT|TAMEDOG/.test(n));
  for (let i = 2; i < roll.length; i++) assert.ok(!(roll[i] === roll[i - 1] && roll[i] === roll[i - 2]), names.join());
});

test('somersaults: a WILDCAT turns the figure about the board\'s length (head over heels sideways), goes over once and lands upright', () => {
  const was = TRICK.FLIP_ROLL; TRICK.FLIP_ROLL = true;
  try {
    const rider = makeRider();
    let got = null;
    for (let i = 0; i < 4 && !got; i++) { const x = run(2.0, [{ dir: 'up', at: 0.05 }], { rider }); if (x.names[0] === 'WILDCAT') got = x; }
    assert.ok(got, 'no WILDCAT in four flips');
    assert.equal(got.inv, 1);
    assert.ok(Math.abs(got.land.e) < 1e-6);
  } finally { TRICK.FLIP_ROLL = was; }
});
