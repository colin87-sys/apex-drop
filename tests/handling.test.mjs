// v2 handling (behind ?handling=2). v1 stays the default and is covered by sim.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ApexGame } from '../src/sim/game.js';
import { TICK } from '../src/sim/constants.js';
import { cleanGame, run, signature } from './handlingHelpers.mjs';

function findChasm(g) {
  for (let s = 0; s < 20000; s += 2) {
    const c = g.terrain.getChasmInfo(s);
    if (c.inChasm) return c;
  }
  throw new Error('no chasm found');
}

/** Wingsuit gliding into the first chasm, settled for 1.2 s with hands off. */
function wingOverChasm(handling = 2) {
  const g = cleanGame('board', { handling });
  // the free v2 flight model over the Rift (by default the Rift is flown on its flight line)
  g.riftLineFlight = false;
  const c = findChasm(g);
  g.s = c.gapStart - 30;
  run(g, 0.2, {});
  g.swapVehicle('wing');
  run(g, 1.2, {});
  return { g, c };
}

test('handling defaults to v1; only an explicit 2 turns v2 on', () => {
  assert.equal(new ApexGame({ seed: 1 }).handling, 1);
  assert.equal(new ApexGame({ seed: 1, handling: 3 }).handling, 1);
  assert.equal(new ApexGame({ seed: 1, handling: 2 }).handling, 2);
});

test('v1: a plain tap still ollies (tapPressed maps to jump)', () => {
  const g = cleanGame('board', { handling: 1 });
  const ev = run(g, 0.1, (t) => (t === 0 ? { tapPressed: true } : {}));
  assert.equal(g.mode, 'air');
  assert.ok(ev.some((e) => e.type === 'airStart'));
});

test('v2: board, ski and MTB carve with measurably different signatures', () => {
  const b = signature('board');
  const s = signature('ski');
  const m = signature('bike');
  for (const [name, sig] of Object.entries({ b, s, m })) {
    assert.ok(sig.lane !== null && sig.swap !== null, `${name} completes both manoeuvres: ${JSON.stringify(sig)}`);
  }
  // Board: slow, surfy edge-to-edge and a long carry after release
  assert.ok(b.lane > s.lane * 1.2 && b.lane > m.lane * 1.2, `board lane change slowest ${b.lane} vs ${s.lane}/${m.lane}`);
  assert.ok(b.swap > s.swap * 1.5 && b.swap > m.swap * 1.4, `board edge swap slowest ${b.swap} vs ${s.swap}/${m.swap}`);
  // Ski: stops turning the moment you let go
  assert.ok(s.coast < b.coast * 0.65 && s.coast < m.coast * 0.65, `ski coast shortest ${s.coast} vs ${b.coast}/${m.coast}`);
  // MTB: quick into the turn but carries its line like the board
  assert.ok(m.coast > s.coast * 1.5, `bike carries its line ${m.coast} vs ski ${s.coast}`);
});

test('v2: ski tuck (hold pull-down) gains speed and announces itself', () => {
  const plain = cleanGame('ski');
  const p0 = plain.s;
  run(plain, 4, {});
  const tuck = cleanGame('ski');
  const t0 = tuck.s;
  const ev = run(tuck, 4, { pitch: -1 });
  assert.ok(ev.some((e) => e.type === 'tuckStart'), 'tuckStart emitted');
  assert.ok(tuck.tucking);
  // compared over the same 4 s (the course's grade changes nudge the end speeds either way)
  const tuckAvg = (tuck.s - t0) / 4;
  const plainAvg = (plain.s - p0) / 4;
  assert.ok(tuckAvg > plainAvg + 3, `tuck ${tuckAvg.toFixed(1)} vs plain ${plainAvg.toFixed(1)} m/s`);
  const end = run(tuck, 0.8, {}); // (long enough to touch down if a roll-over lifted the skis)
  assert.ok(end.some((e) => e.type === 'tuckEnd') && !tuck.tucking);
});

test('v2: tuck is ski-only', () => {
  const g = cleanGame('board');
  const ev = run(g, 2, { pitch: -1 });
  assert.ok(!g.tucking && !ev.some((e) => e.type === 'tuckStart'));
});

test('v2: nitro is a ground/wingsuit tool; holding boost in the air does nothing on the board', () => {
  const g = cleanGame('board');
  g._launchAir(14);
  const before = g.boost;
  run(g, 0.4, { boost: true });
  assert.equal(g.mode, 'air');
  assert.equal(g.boosting, false);
  assert.ok(g.boost >= before - 1e-9, 'meter not drained');
  // v1 keeps the old behaviour
  const v1 = cleanGame('board', { handling: 1 });
  v1._launchAir(14);
  run(v1, 0.4, { boost: true });
  assert.equal(v1.boosting, true);
});

test('v2: in the air a tap is a grab, not a second jump', () => {
  const g = cleanGame('board');
  g._launchAir(10);
  run(g, 0.2, {});
  const vy = g.vy;
  run(g, 1 / 60, { tapPressed: true });
  assert.ok(g.vy <= vy + 1e-6, 'no extra pop from an air tap');
});

function bikeDrop() {
  const g = cleanGame('bike');
  g._launchAir(6);
  return g;
}

test('v2 MTB: a down-flick just before touchdown is a PERFECT PUMP (+9), otherwise a plain pump (+3)', () => {
  const runLanding = (flickAtH) => {
    const g = bikeDrop();
    let flicked = false;
    let speedBefore = null;
    const ev = run(g, 2, (t, gg) => {
      if (gg.mode === 'air') speedBefore = gg.speed;
      if (flickAtH !== null && !flicked && gg.mode === 'air' && gg.vy < 0 && gg.h <= flickAtH) {
        flicked = true;
        // a real thumb flick also pulls the stick down, and the thumb stays there
        return { stompPressed: true, downFlick: true, pitch: -1 };
      }
      return flicked && gg.mode === 'air' ? { pitch: -1 } : {};
    });
    const pump = ev.find((e) => e.type === 'bikePump');
    return { ev, pump, g, speedBefore };
  };
  const perfect = runLanding(0.45);
  const plain = runLanding(null);
  assert.ok(perfect.ev.some((e) => e.type === 'perfectPump'), 'perfect pump emitted');
  assert.ok(!perfect.ev.some((e) => e.type === 'stomp'), 'a low flick is a pump, not a stomp slam');
  assert.ok(!perfect.ev.some((e) => e.type === 'landSketchy'), 'the flick\'s pull-down does not flip the bike into a sketchy landing');
  assert.ok(!plain.ev.some((e) => e.type === 'perfectPump'));
  assert.ok(perfect.pump?.perfect === true && plain.pump?.perfect === false);
});

test('v2 MTB: whip (swing sideways, straighten before landing) scores MOTO WHIP', () => {
  const g = bikeDrop();
  g._launchAir(12);
  let phase = 0;
  const ev = run(g, 3, (t, gg) => {
    if (gg.mode !== 'air') return {};
    const spin = gg.spinDeg;
    if (phase === 0 && Math.abs(spin) < 70) return { steer: 1 };
    phase = 1;
    if (Math.abs(spin) > 4) return { steer: spin < 0 ? -1 : 1 };
    return {};
  });
  assert.ok(ev.some((e) => e.type === 'bikeWhip'), `whip scored (events: ${[...new Set(ev.map((e) => e.type))]})`);
});

test('v2 wingsuit: hands-off glide crosses a chasm without the thermal rescue', () => {
  const { g, c } = wingOverChasm();
  const ev = run(g, 4, {});
  // the Rift is longer than 4 s of glide: still flying over it (never down in the canyon)
  assert.ok(g.s > c.gapEnd || g.mode === 'air', 'glides on over the gap');
  assert.ok(!ev.some((e) => e.type === 'thermalSave'), 'no rescue needed');
});

test('v2 wingsuit: diving trades height for speed', () => {
  const { g } = wingOverChasm();
  const s0 = g.speed;
  const h0 = g.h;
  run(g, 1.0, { pitch: -1 });
  assert.ok(g.speed > s0 + 5, `dive gains speed ${s0.toFixed(1)} -> ${g.speed.toFixed(1)}`);
  assert.ok(g.h < h0 - 5, 'and loses height');
});

test('v2 wingsuit: an unpowered pull-up climbs, bleeds speed, then stalls', () => {
  const { g } = wingOverChasm();
  const s0 = g.speed;
  const h0 = g.h;
  run(g, 2.0, { pitch: 1 });
  assert.ok(g.h > h0 + 10, `zoom climb ${h0.toFixed(1)} -> ${g.h.toFixed(1)}`);
  assert.ok(g.speed < s0 - 6, `climb costs speed ${s0.toFixed(1)} -> ${g.speed.toFixed(1)}`);
  const ev = run(g, 5, { pitch: 1 });
  assert.ok(ev.some((e) => e.type === 'wingStall'), 'held too long -> stall');
});

test('v2 wingsuit: rockets pay for a sustained climb', () => {
  const { g } = wingOverChasm();
  g.boost = 1;
  const h0 = g.h;
  const ev = run(g, 3, { pitch: 1, boost: true });
  assert.ok(!ev.some((e) => e.type === 'wingStall'), 'no stall while boosting');
  assert.ok(g.h > h0 + 25, `boosted climb ${h0.toFixed(1)} -> ${g.h.toFixed(1)}`);
});

test('v2 wingsuit: bank before turn (sideways speed builds over time, not instantly)', () => {
  const { g } = wingOverChasm();
  run(g, 1 / 60, { steer: 1 });
  const early = g.vu;
  run(g, 0.5, { steer: 1 });
  assert.ok(early < 3, `first frame barely moves ${early}`);
  assert.ok(g.vu > 15, `full bank turns hard ${g.vu}`);
});

test('v2: identical inputs give identical runs (deterministic for netcode/replays)', () => {
  const script = (t) => ({
    steer: Math.sin(t * 1.7),
    pitch: t % 7 < 1.5 ? -1 : t % 7 < 2 ? 1 : 0,
    tapPressed: Math.floor(t * 60) % 200 === 0,
    downFlick: Math.floor(t * 60) % 170 === 5,
    boost: t % 11 > 9,
  });
  const runOnce = (vehicle) => {
    const g = new ApexGame({ seed: 777, vehicle, handling: 2 });
    for (let i = 0; i < 60 * 40; i++) {
      g.step(TICK, script(i * TICK));
      g.consumeEvents();
    }
    return JSON.stringify([g.s, g.u, g.h, g.vu, g.vy, g.speed, g.score, g.vehicle, g.heading, g.edge]);
  };
  for (const v of ['board', 'ski', 'bike']) assert.equal(runOnce(v), runOnce(v), v);
});

test('v2: hands-off cruise pace stays within 5% of v1 on every ground vehicle', () => {
  for (const v of ['board', 'ski', 'bike']) {
    const a = cleanGame(v, { handling: 1 });
    const b = cleanGame(v, { handling: 2 });
    const a0 = a.s;
    const b0 = b.s;
    run(a, 10, {});
    run(b, 10, {});
    const ratio = (b.s - b0) / (a.s - a0);
    assert.ok(ratio > 0.95 && ratio < 1.05, `${v} pace ratio ${ratio.toFixed(3)}`);
  }
});

test('v2 wingsuit: hands-off glide keeps pace with v1 (within 10%)', () => {
  const dist = (handling) => {
    const g = cleanGame('board', { handling });
    const c = findChasm(g);
    g.s = c.gapStart - 30;
    run(g, 0.2, {});
    g.swapVehicle('wing');
    const s0 = g.s;
    run(g, 4, {});
    return g.s - s0;
  };
  const ratio = dist(2) / dist(1);
  assert.ok(ratio > 0.9 && ratio < 1.1, `wing pace ratio ${ratio.toFixed(3)}`);
});

test('v2: air steering still bends the line at Nitro speed', () => {
  const sideways = (handling) => {
    const g = cleanGame('board', { handling });
    g.boost = 1;
    run(g, 1.0, { boost: true });
    g._launchAir(14);
    const u0 = g.u;
    run(g, 0.6, { steer: 1, boost: true });
    return g.u - u0;
  };
  assert.ok(sideways(2) > sideways(1) * 1.2, `v2 ${sideways(2).toFixed(1)} m vs v1 ${sideways(1).toFixed(1)} m`);
});
