// Glacier map (plan section 9, L1-L5 with the review corrections): the three lines ridden by the autopilot, seeds 1 to 10.
// Every listed kicker on the line is taken off and landed inside its `land` zone (rider.js inLandingZone); no respawn and
// no case; the lip speed is within 2.5 m/s of the design speed `v`; the finish time is in its window; the gaps are scored.
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.JJ_MAP = 'glacier';
const { ride } = await import('./glacierRide.mjs');
const { KICKERS } = await import('../src/park/layout.js');
const { inLandingZone } = await import('../src/sim/rider.js');

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const LINES = {
  // the listed kickers of each line (the wide shared ones, GK3, GK6 and GK7, are on all three; GK13b is Moraine Row's middle member)
  main: { kickers: ['GK0', 'GK1', 'GK2', 'GK3', 'GK4', 'GK5', 'GK6', 'GK7', 'GK8', 'GK10', 'GK11', 'GK13b', 'GK14', 'GK15', 'GK16'], rails: ['GR1', 'GR3'], time: [100, 135], gaps: ['GG1', 'GG2', 'GG3'] },
  yard: { kickers: ['GY1', 'GY2', 'GK3', 'GY4', 'GK6', 'GK7', 'GY7', 'GY9', 'GY12'], rails: [], time: [95, 130], gaps: ['GG2'] },
  courts: { kickers: ['GC1', 'GC2', 'GK3', 'GC5', 'GK6', 'GK7', 'GC14'], rails: ['GC3b', 'GCR4', 'GCR8', 'GCR10', 'GCR12', 'GCR15', 'GCR17'], time: [95, 130], gaps: ['GG2'] },
};
const runs = {};
for (const [name, spec] of Object.entries(LINES)) runs[name] = SEEDS.map((s) => ride(s, name, spec.kickers));

for (const [name, spec] of Object.entries(LINES)) {
  test(`L: the ${name} line, seeds 1 to 10: every listed kicker taken and landed in its zone, the rails, no respawn, no case, the time`, () => {
    const times = [];
    runs[name].forEach((o, i) => {
      const tag = `seed ${SEEDS[i]}`;
      assert.ok(o.time !== null, `${tag}: no finish (stopped at pz ${o.z.toFixed(0)})`);
      assert.equal(o.respawns, 0, `${tag}: respawned`);
      assert.equal(o.cases, 0, `${tag}: a landing was cased`);
      for (const id of spec.kickers) {
        const k = KICKERS.find((q) => q.id === id);
        assert.ok(id in o.takeoffs, `${tag}: ${id} not taken`);
        assert.ok(id in o.landings, `${tag}: ${id} not landed`);
        assert.ok(inLandingZone(id, o.landings[id].z), `${tag}: ${id} landed at pz ${o.landings[id].z.toFixed(1)}, zone ${k.land}`);
      }
      for (const id of spec.rails) assert.ok(o.rails.has(id), `${tag}: rail ${id} not ridden (rode ${[...o.rails].join(' ')})`);
      times.push(o.time);
    });
    const lo = Math.min(...times), hi = Math.max(...times);
    assert.ok(lo >= spec.time[0] && hi <= spec.time[1], `${name}: finish ${lo.toFixed(1)} to ${hi.toFixed(1)} s, window ${spec.time}`);
    assert.ok(hi - lo < 4, `${name}: spread ${(hi - lo).toFixed(1)} s`);
  });
}

test('L4: the lip speed is within 2.5 m/s of the design speed on every listed kicker', () => {
  for (const [name, spec] of Object.entries(LINES)) {
    for (const o of runs[name]) for (const id of spec.kickers) {
      const k = KICKERS.find((q) => q.id === id);
      assert.ok(Math.abs(o.takeoffs[id].speed - k.v) <= 2.5, `${name} ${id}: lip ${o.takeoffs[id].speed.toFixed(1)} m/s, design ${k.v}`);
    }
  }
});

test('L5: the named gaps are awarded on the lines that take their kicker, at least 8 of 10 seeds', () => {
  for (const [name, spec] of Object.entries(LINES)) {
    for (const g of spec.gaps) {
      const n = runs[name].filter((o) => o.gaps.includes(g)).length;
      assert.ok(n >= 8, `${name}: ${g} awarded in ${n} of 10 seeds`);
    }
  }
});
