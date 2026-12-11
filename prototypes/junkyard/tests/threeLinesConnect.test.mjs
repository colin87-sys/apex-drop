// THREE LINES connection pass (coin, 9 Dec: "you jump off a kicker onto a rail and it doesn't even connect"): does each feature carry a phone rider onto the
// next one? Numbers: tools/threelines/connect.mjs (every pair, 40 tries), report in /mnt/project-files/three-lines/connections/REPORT.md. These tests run a
// handful of pairs with fewer tries, and the three engine rules the pass added.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'threelines';
const L = await import('../src/park/layout.js');
const { createRider } = await import('../src/sim/rider.js');
const { groundAt } = await import('../src/park/terrain.js');
const C = await import('../tools/threelines/connect.mjs');
const DT = 1 / 120;

test('CN1: the pairs: every line\'s own features in order, and the kicker-to-rail links of Peak Park\'s garden', () => {
  const peak = C.pairs('peak'), maple = C.pairs('maple'), petrov = C.pairs('petrov');
  assert.equal(peak.filter((p) => p.line).length, 7);
  assert.equal(maple.filter((p) => p.line).length, 7);
  assert.equal(petrov.filter((p) => p.line).length, 13);
  assert.ok(peak.some((p) => p.A.id === 'PEAK-go7759' && p.B.id === 'PEAK-go7948' && p.line), 'Jump Takeoff 03 Small (1) into the fallen tree');
  assert.ok(peak.filter((p) => p.A.kind === 'K' && p.B.kind === 'R').length >= 45, 'the garden\'s kicker-to-rail links');
});

const rate = (line, only, tries = 16) => { const [row] = C.runLine(line, { tries, seed: 3, only: [only] }); return row.ok / Math.max(1, row.usedA); };

test('CN2: Peak Park\'s first kicker into the fallen tree connects (Shredders\' ghost lands on the tree 17 m past the lip): 70% or more', () => {
  const r = rate('peak', 'go7759:go7948');
  assert.ok(r >= 0.7, `${r}`);
});

test('CN3: a pop off one thin bar carries onto the next (Peak go9607 into go2277; it passed through the lock 0 of 38 times before)', () => {
  const r = rate('peak', 'go9607:go2277');
  assert.ok(r >= 0.7, `${r}`);
});

test('CN4: Maple Acres\' line rails 136 into 134 and its kicker 147 into the volcano', () => {
  assert.ok(rate('maple', 'cat136:cat134') >= 0.9);
  // (0.8 since the movement port's ground law runs on the speed along the snow, PARAMS.slopeTravel: 11 of 13 against 14 of 15; the two misses are rolls
  // with no pop at the slow end, which now reach the volcano's run a little slower and wide of it)
  const v = rate('maple', 'cat147:cat186');
  assert.ok(v >= 0.8, `${v}`);
});

test('CN5: flight aim: a flight off Jump Takeoff 03 Small (1) that leaves 1.3 m to the side of its axis is aimed at the fallen tree beside it, and grinds it', () => {
  const k = L.KICKERS.find((q) => q.id === 'PEAK-go7759'), h = k.rot * Math.PI / 180, u = [Math.sin(h), Math.cos(h)], side = [Math.cos(h), -Math.sin(h)];
  for (const off of [1.3, -1.3]) {
    const back = 25 + k.L, x0 = k.c[0] - u[0] * back, z0 = k.c[1] - u[1] * back;
    const r = createRider({ spawn: { x: x0, z: z0, y: groundAt(x0, z0), heading: h } });
    r.speed = 19 * 1.2247;
    let popped = false, aimed = false, ground = false, moved = false, seen = 0;
    for (let t = 0; t < 5 && !ground; t += DT) {
      const al = (r.x - k.c[0]) * u[0] + (r.z - k.c[1]) * u[1];
      const inp = { steer: 0 };
      if (!popped && r.mode === 'RIDE' && al > -r.speed * 0.08) { inp.pop = true; popped = true; }
      r.step(DT, inp);
      // the flight leaves off the axis (the kicker's run-in magnet would have centred any start, and its lip aim trued it): moved across once, just after the take-off
      if (!moved && r.mode === 'AIR' && r.takeoffFrom === k.id && r.airTime > 0.05) { r.x += side[0] * off; r.z += side[1] * off; r.air.target = null; r.air.kick = false; moved = true; } // (and no aim left from the lip)
      for (; seen < r.events.length; seen++) { const e = r.events[seen]; if (e.type === 'flight-aim' && e.rail === 'PEAK-go7948') aimed = true; if (e.type === 'grind' && String(e.rail).startsWith('PEAK-go7948')) ground = true; }
    }
    assert.ok(aimed, `${off}: aimed at it in the air`);
    assert.ok(ground, `${off}: grinds the tree`);
  }
});

test('CN6: lip carry: a pop at Jump Takeoff 03 Small (1)\'s knee never lands back on its own ramp (it used to, and rolled off the lip with no pop)', () => {
  const k = L.KICKERS.find((q) => q.id === 'PEAK-go7759'), h = k.rot * Math.PI / 180, u = [Math.sin(h), Math.cos(h)];
  for (const lead of [0.0, 0.02, 0.04, 0.06, 0.08, 0.1]) {
    const back = 25 + k.L, x0 = k.c[0] - u[0] * back, z0 = k.c[1] - u[1] * back;
    const r = createRider({ spawn: { x: x0, z: z0, y: groundAt(x0, z0), heading: h } });
    r.speed = 19 * 1.2247;
    let popped = false, seen = 0, took = 0, landOwn = 0;
    for (let t = 0; t < 3.5; t += DT) {
      const al = (r.x - k.c[0]) * u[0] + (r.z - k.c[1]) * u[1], v = Math.max(1, r.speed);
      const inp = { steer: 0 };
      if (!popped && r.mode === 'RIDE' && -al / v < lead) { inp.pop = true; popped = true; }
      r.step(DT, inp);
      for (; seen < r.events.length; seen++) { const e = r.events[seen]; if (e.type === 'takeoff' && e.from === k.id) took = r.time; if (e.type === 'land' && took && r.time - took < 0.2) landOwn++; }
    }
    assert.equal(landOwn, 0, `pop ${lead} s before the knee`);
  }
});
