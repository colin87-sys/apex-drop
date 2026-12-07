// Crouch-pop plan 4.1 G15: on a box's top a stroke down is still the tail press (TAIL MANUAL, not the crouch), and it still
// ends when the thumb returns to centre. Junkyard map (it has boxes).
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'junkyard';
const { createRider, play, DT, RX, RY } = await import('./crouchGestures.lib.mjs');
const L = await import('../src/park/layout/index.js');
const { groundTopAt } = await import('../src/park/terrain.js');

// D5, the dock (14 m square, 1 m high): from its far side along the deck at 8 m/s
const box = L.BOXES.find((b) => b.id === 'D5'), HD = Math.PI / 2;
const top = () => {
  const x = box.c[0] - Math.sin(HD) * box.sz * 0.4, z = box.c[1] - Math.cos(HD) * box.sz * 0.4;
  const r = createRider({ spawn: { x, z, y: groundTopAt(x, z), heading: HD } }); r.heading = HD; r.speed = 8; return r;
};
const stroke = (h) => { h.down(20, 1, RX, RY); h.move(30, 1, RX, RY, RX, RY + 90, 110); };

test('G15 a stroke down on a box top is the tail press, not the crouch, and the press ends when the thumb returns to centre (10 runs)', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const down = play(stroke, { rider: top, seed, T: 0.5 });
    assert.ok(down.rider.jib.ground && !down.rider.popPrep && down.prepAt < 0, `seed ${seed}: tail press ${!!down.rider.jib.ground}, crouch ${down.prepAt}`);
    assert.ok(down.ev.every((e) => e.type !== 'slash'), 'no slash');
    const back = play((h) => { stroke(h); h.move(300, 1, RX, RY + 90, RX, RY, 200); }, { rider: top, seed, T: 0.9 });
    assert.ok(!back.rider.jib.ground, `seed ${seed}: the press did not end`);
  }
});
