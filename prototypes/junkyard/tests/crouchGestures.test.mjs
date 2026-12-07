// Crouch-pop plan 4.1: the gesture layer. The real recogniser (with a 390 x 844 screen, so Throw and Hold is on), the
// real control.js and the real rider on open snow, 72 km/h at the start, thumbs jittered (start spot, timing, length,
// angle, bow); every row runs 20 times and must pass at least 19 (touchjib.test.mjs does the same).
// G10 to G13 follow the build of "swipe up and keep it" (5028efe), not the plan's quick-flick slash: a quick flick up
// still pops; a swipe up that is kept is the brake and holds for as long as the thumb stays.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'frozenwood';
const { createRider } = await import('../src/sim/rider.js');
const { openSpot, mk } = await import('./crouchLaw.lib.mjs');
const { play, DT, K, RX, RY, LX, LY } = await import('./crouchGestures.lib.mjs');
const L = await import('../src/park/layout/index.js');
const { toWorldFrame, rotFrame } = await import('../src/park/footprints.js');
const { groundAt } = await import('../src/park/terrain.js');
const { CROUCH } = await import('../src/config.js');

const spot = openSpot();
const open = (v = 20) => () => mk(spot, v, true);
const coast = play(() => {}, { rider: open(), jitter: false });
const coastAt = (m) => coast.speed[m];

function row(name, fn, { runs = 20, need = 19 } = {}) {
  test(`${name} (${need} of ${runs})`, (tc) => {
    let ok = 0; const bad = [];
    for (let i = 0; i < runs; i++) { let res; try { res = fn(i + 1); } catch (e) { res = e.message; } if (res === true) ok++; else bad.push(`${i}: ${res}`); }
    tc.diagnostic(`${name}: ${ok}/${runs}${bad.length ? `; failed ${bad.slice(0, 3).join(' | ')}` : ''}`);
    assert.ok(ok >= need, `${ok}/${runs}: ${bad.slice(0, 4).join(' | ')}`);
  });
}
const chk = (cond, msg) => (cond ? true : msg());
const swipeDown = (h, t = 200, id = 1, x = RX, y = RY, len = 90, ms = 110) => h.move(t, id, x, y, x, y + len, ms);

test('the spot and the baseline', () => { assert.ok(spot, 'an open spot'); assert.ok(coastAt(2) > 15, `coast ${coastAt(2)}`); });

row('G1 right thumb swipes down 90 px in 110 ms and keeps: crouch, no slash, 10 km/h over coasting', (seed) => {
  const o = play((h) => { h.down(200, 1, RX, RY); swipeDown(h); }, { rider: open(), seed });
  return chk(o.prepAt >= 0 && o.prepAt <= 200 + 150 + 40, () => `crouch at ${o.prepAt}`) && chk(o.count('slash') === 0, () => 'slash') && chk(o.speed[2] >= coastAt(2) + 10, () => `+${(o.speed[2] - coastAt(2)).toFixed(1)}`);
});
row('G2 swipe down and lift at once: no slash, no pop, speed within 1 km/h of coasting', (seed) => {
  const o = play((h) => { h.down(200, 1, RX, RY); swipeDown(h); h.up(330, 1, RX, RY + 90); }, { rider: open(), seed });
  return chk(o.count('slash') === 0 && o.count('pop') === 0, () => 'slash or pop') && chk(Math.abs(o.speed[2] - coastAt(2)) <= 1, () => `${(o.speed[2] - coastAt(2)).toFixed(1)}`);
});
row('G3 left thumb resting, right thumb swipes down and keeps: as G1', (seed) => {
  const o = play((h) => { h.down(100, 1, LX, LY); h.down(300, 2, RX, RY); swipeDown(h, 314, 2); }, { rider: open(), seed });
  return chk(o.prepAt >= 0, () => 'no crouch') && chk(o.count('slash') === 0, () => 'slash') && chk(o.speed[2] >= coastAt(2) + 10, () => `+${(o.speed[2] - coastAt(2)).toFixed(1)}`);
});
row('G4 right thumb resting, left thumb swipes down and keeps: as G1', (seed) => {
  const o = play((h) => { h.down(100, 1, RX, RY); h.down(300, 2, LX, LY); swipeDown(h, 314, 2, LX, LY); }, { rider: open(), seed });
  return chk(o.prepAt >= 0, () => 'no crouch') && chk(o.count('slash') === 0, () => 'slash') && chk(o.speed[2] >= coastAt(2) + 10, () => `+${(o.speed[2] - coastAt(2)).toFixed(1)}`);
});
row('G5 a sideways flick, then swipe down and keep with the same thumb: as G1', (seed) => {
  const o = play((h) => { h.down(100, 1, RX, RY); h.move(110, 1, RX, RY, RX + 70, RY, 70); swipeDown(h, 700, 1, RX + 70, RY); }, { rider: open(), seed });
  return chk(o.prepAt >= 0, () => 'no crouch') && chk(o.count('slash') === 0, () => 'slash') && chk(o.speed[2] >= coastAt(2) + 8, () => `+${(o.speed[2] - coastAt(2)).toFixed(1)}`);
});
row('G6 swipe down 30 degrees off vertical and keep: a crouch', (seed) => {
  const o = play((h) => { h.down(200, 1, RX, RY); h.move(214, 1, RX, RY, RX + 50, RY + 87, 110); }, { rider: open(), seed, jitter: false });
  return chk(o.prepAt >= 0, () => 'no crouch');
});
row('G7 swipe down at 45 degrees and keep: not a crouch (still a carve)', (seed) => {
  const o = play((h) => { h.down(200, 1, RX, RY); h.move(214, 1, RX, RY, RX + 64, RY + 64, 110); }, { rider: open(), seed, jitter: false });
  return chk(o.prepAt < 0, () => `crouch at ${o.prepAt}`);
});
row('G8 swipe down 130 px, keep, relax up 120 px over 0.6 s still touching: still a crouch at 2 s', (seed) => {
  const o = play((h) => { h.down(200, 1, RX, RY); h.move(214, 1, RX, RY, RX, RY + 130, 130); h.move(900, 1, RX, RY + 130, RX, RY + 10, 600); }, { rider: open(), seed });
  return chk(o.prepAfter[2] === true, () => 'stood up') && chk(o.count('pop') === 0, () => 'popped');
});
row('G9 swipe down, keep 0.5 s, slide up to 30 px above the start: the crouch ends with no pop', (seed) => {
  const o = play((h) => { h.down(200, 1, RX, RY); swipeDown(h); h.move(800, 1, RX, RY + 90, RX, RY - 40, 800); }, { rider: open(), seed, T: 3 });
  return chk(o.prepAt >= 0 && !o.prepAtEnd, () => `crouch ${o.prepAt}, at end ${o.prepAtEnd}`) && chk(o.count('pop') === 0, () => 'popped');
});
row('G10 quick flick up from a neutral thumb, lifted: a pop (5028efe), no slash', (seed) => {
  const o = play((h) => { h.down(200, 1, RX, RY); h.move(214, 1, RX, RY, RX, RY - 80, 100); h.up(330, 1, RX, RY - 80); }, { rider: open(), seed });
  return chk(o.count('pop') === 1, () => `${o.count('pop')} pops`) && chk(o.count('slash') === 0, () => 'slash');
});
row('G11 swipe up and keep the thumb down 1.6 s: the brake, 15 km/h under coasting, never under 40 km/h', (seed) => {
  const o = play((h) => { h.down(200, 1, RX, RY); h.move(260, 1, RX, RY, RX, RY - 60, 400); }, { rider: open(), seed, T: 2.2 });
  return chk(o.count('slash', (e) => e.check) >= 1 && o.count('pop') === 0, () => `slash ${o.count('slash')} pop ${o.count('pop')}`) && chk(o.speed[1.6] <= coastAt(1.6) - 15, () => `${(o.speed[1.6] - coastAt(1.6)).toFixed(1)}`) && chk(o.min >= 40, () => `min ${o.min.toFixed(1)}`);
});
row('G12 crouch 1 s, then flick up out of it: a pop with charge 1, no slash', (seed) => {
  const o = play((h) => { h.down(200, 1, RX, RY); swipeDown(h); h.move(1300, 1, RX, RY + 90, RX, RY - 30, 110); h.up(1430, 1, RX, RY - 30); }, { rider: open(), seed });
  const p = o.ev.find((e) => e.type === 'pop');
  return chk(!!p && p.charge >= 0.99, () => `pop ${JSON.stringify(p)}`) && chk(o.count('slash') === 0, () => 'slash');
});
row('G13 swipe up slowly and keep 1 s: the brake, no nose manual, no pop', (seed) => {
  const o = play((h) => { h.down(200, 1, RX, RY); h.move(260, 1, RX, RY, RX, RY - 50, 400); }, { rider: open(), seed, T: 1.8 });
  return chk(o.count('slash', (e) => e.check && e.brake) >= 1, () => 'no brake') && chk(o.count('pop') === 0 && o.count('press') === 0, () => 'pop or press');
});

// G14 needs a rider on a kicker's ramp (G15, the box top, is tests/crouchBoxTop.test.mjs: this map has no boxes)
const kick = L.KICKERS.find((k) => k.v && k.zone !== 'garden') || L.KICKERS[0];
function onRamp() {
  const h = (kick.rot || 0) * Math.PI / 180, foot = toWorldFrame(rotFrame(kick), kick.c[0], kick.c[1] - kick.L);
  const sx = foot[0] - Math.sin(h) * 14, sz = foot[1] - Math.cos(h) * 14;
  const r = createRider({ spawn: { x: sx, z: sz, y: groundAt(sx, sz), heading: h } }); r.heading = h; r.speed = kick.v;
  for (let i = 0; i < 3 / DT && !r.kickerRun; i++) r.step(DT, { steer: 0 });
  if (!r.kickerRun) throw new Error('not on the ramp');
  return r;
}
row('G14 flick up on a kicker\'s ramp: a pop, no slash', (seed) => {
  const o = play((h) => { h.down(20, 1, RX, RY); h.move(34, 1, RX, RY, RX, RY - 80, 100); h.up(150, 1, RX, RY - 80); }, { rider: onRamp, seed, T: 0.5 });
  return chk(o.count('pop') >= 1, () => 'no pop') && chk(o.count('slash') === 0, () => 'slash');
});
test('with CROUCH.V2 off a sloppy thumb behaves as before: a second thumb\'s stroke down is not a crouch', () => {
  const was = CROUCH.V2; CROUCH.V2 = false;
  try {
    const o = play((h) => { h.down(100, 1, LX, LY); h.down(300, 2, RX, RY); swipeDown(h, 314, 2); }, { rider: open(), jitter: false });
    assert.equal(o.prepAt, -1);
  } finally { CROUCH.V2 = was; }
});
