// Rails 2 steps 3 and 4: the flight picks the stance (0 to 3 swipes on a hop), and on the rail each right-thumb swipe is a quarter turn about the contact.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'junkyard';
const L = await import('./rails2Sweep.lib.mjs');
const { RAILS_Q } = await import('../src/sim/railQuery.js');
const { setRails2 } = await import('../src/config.js');
const q = RAILS_Q.find((x) => x.id === 'R1');
const DT = 1 / 120;
/** swipes in the air at 0.2 s, 0.3 s ...; then on the rail (after `railAt` s) the rail swipes */
const air = (n, dir) => { let k = 0; return (tt) => (k < n && tt >= 0.2 + k * 0.1 ? (k++, { flick: dir }) : null); };

test('hop onto a rail: 0, 1, 2 and 3 swipes land 50-50 (or a press by the drop), a slide, switch and the other slide; the same each time', () => {
  setRails2(true);
  const want = { right: [null, 'lipslide', 'sw', 'boardslide'], left: [null, 'boardslide', 'sw', 'lipslide'] };
  for (const dir of ['right', 'left']) for (let n = 0; n <= 3; n++) {
    const r = L.trial(q, q.length / 2, 0, 0, 8, 1, 3, air(n, dir));
    assert.equal(r.first, 'R1', `${n} ${dir} locks`);
    if (n === 0) assert.ok(['5050', 'nosepress', 'tailpress'].includes(r.stance), r.stance);
    else if (want[dir][n] === 'sw') assert.match(r.stance, /^sw/, `${n} ${dir}: ${r.stance}`);
    else assert.equal(r.stance, want[dir][n], `${n} ${dir}`);
    assert.ok(Number.isFinite(r.entry.off) && Math.abs(r.entry.off) < Math.PI / 4 + 0.2);
  }
  setRails2(false);
});

test('on the rail: a swipe turns a quarter, two quick ones chain into a half turn, one the other way turns back, and the stance follows', () => {
  setRails2(true);
  const r = L.trial(q, 1, 0, 0, 3, 1, 1.2, null); // (slow, from near the start: a long ride on the rail)
  assert.equal(r.first, 'R1');
  const rd = r.rd;
  const yaws = [];
  let i = 0;
  for (; i < 400 && rd.mode === 'GRIND'; i++) {
    rd.step(DT, i === 20 ? { railSpin: 'right' } : i === 30 ? { railSpin: 'right' } : i === 90 ? { railSpin: 'left' } : {});
    yaws.push(rd.jib.spinYaw);
  }
  const turns = rd.events.filter((e) => e.type === 'rail-turn');
  assert.deepEqual(turns.map((e) => e.to), [1, 2, 1], `turns ${JSON.stringify(turns.map((e) => [e.from, e.to]))}`);
  // continuous: the residual yaw never jumps more than a quarter's worth of a step (8.7 rad/s at most, with the 45 degree wrap)
  for (let k = 1; k < yaws.length; k++) assert.ok(Math.abs(yaws[k] - yaws[k - 1]) < 0.2 || Math.abs(Math.abs(yaws[k] - yaws[k - 1]) - Math.PI / 2) < 0.2, `frame ${k}: ${yaws[k - 1]} -> ${yaws[k]}`);
  setRails2(false);
});

test('a left-thumb steering wobble on the rail turns nothing (no stance from the thumb any more)', () => {
  setRails2(true);
  const r = L.trial(q, q.length / 2, 0, 0, 6, 1, 1.2, null);
  const rd = r.rd, before = rd.jib.rail.stance;
  for (let i = 0; i < 60 && rd.mode === 'GRIND'; i++) rd.step(DT, { steer: i % 20 < 10 ? 0.9 : -0.9, pressDir: i % 30 < 15 ? 'down' : 'up', press: true });
  assert.equal(rd.jib.rail.stance, before);
  setRails2(false);
});
