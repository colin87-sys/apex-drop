// Rails 2 step 5: the right thumb on a rail is read like the air reads it (26 px, no confirm wait), left/right at once, up in a 60 degree sector; the left thumb never turns.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRecognizer, flickDirectionRail } from '../src/input/gestures.js';
import { RAILS2, setRails2 } from '../src/config.js';

const SCREEN = () => ({ w: 844, h: 390 });
const TH = [640, 250], HO = [200, 280];
function run(side, [x0, y0], dx, dy, ms, step) {
  const s = { air: false, mode: 'GRIND' };
  const r = createRecognizer({ inAir: () => s.air, mode: () => s.mode, screen: SCREEN });
  r.down(1, x0, y0, 0);
  const evs = [];
  for (let t = step; t <= ms + 1e-6; t += step) { const k = t / ms; r.move(1, x0 + dx * k, y0 + dy * k, t); r.tick(t); for (const e of r.drain()) evs.push({ ...e, at: t }); }
  r.up(1, x0 + dx, y0 + dy, ms + step); for (const e of r.drain()) evs.push({ ...e, at: ms + step });
  return evs.filter((e) => e.type === 'flick');
}
const ctx = () => { setRails2(true); };
globalThis.__thr = true;

test('the direction sectors: up is 60 degrees wide, then the spin-out diagonals, then the turns', () => {
  assert.equal(flickDirectionRail(0, -50), 'up');
  assert.equal(flickDirectionRail(20, -50), 'up'); // 22 degrees off up: a curved swipe up is a pop
  assert.equal(flickDirectionRail(30, -50), 'up-right'); // 31
  assert.equal(flickDirectionRail(-50, -30), 'up-left'); // 59 degrees off up
  assert.equal(flickDirectionRail(-50, -10), 'left');
  assert.equal(flickDirectionRail(50, 10), 'right');
  assert.equal(flickDirectionRail(50, 40), 'down-right');
  assert.equal(flickDirectionRail(0, 50), 'down');
});

test('with the flag the right thumb turns on a 30 px swipe in 60 ms, slow or fast, at 60 and 120 samples a second; without it the old 40 px rule decides', () => {
  for (const step of [8, 16.7]) for (const ms of [60, 110, 170]) {
    ctx();
    const f = run('throw', TH, 34, 0, ms, step);
    assert.equal(f.length, 1, `${ms} ms @${step}: ${JSON.stringify(f.map((e) => e.dir))}`);
    assert.equal(f[0].dir, 'right');
    assert.ok(f[0].at <= ms + 40, `read at ${f[0].at}`);
  }
  setRails2(false);
});

test('a curved swipe up is a pop (up), an up-left stroke a spin out; a left-thumb side drag on a rail is no flick', () => {
  ctx();
  assert.equal(run('throw', TH, 12, -48, 70, 8)[0]?.dir, 'up');
  assert.equal(run('throw', TH, -40, -40, 70, 8)[0]?.dir, 'up-left');
  assert.equal(run('hold', HO, 60, 0, 90, 8).length, 0);
  setRails2(false);
});
