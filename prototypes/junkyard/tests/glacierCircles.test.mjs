// Glacier map (plan section 9, C1 and C2): the landing prediction (the timing circles' centre) matches the real touchdown.
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.JJ_MAP = 'glacier';
const { ride } = await import('./glacierRide.mjs');
const { BAR } = await import('../src/config.js');
const { KICKERS } = await import('../src/park/layout.js');
const KICKER_IDS = new Set(KICKERS.map((k) => k.id));

const MAIN = ['GK0', 'GK1', 'GK2', 'GK3', 'GK4', 'GK5', 'GK6', 'GK7', 'GK8', 'GK10', 'GK11', 'GK13b', 'GK14', 'GK15', 'GK16'];
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const runs = { main: SEEDS.map((s) => ride(s, 'main', MAIN)), yard: SEEDS.slice(0, 3).map((s) => ride(s, 'yard', [])), courts: SEEDS.slice(0, 3).map((s) => ride(s, 'courts', [])) };

test('C1: on every kicker take-off with a predicted air of BAR.MIN_AIR or more, the prediction is within 1.5 m of the touchdown and 0.1 s of the air time', () => {
  let n = 0;
  for (const [line, os] of Object.entries(runs)) for (const o of os) for (const [id, t] of Object.entries(o.takeoffs)) {
    const l = o.landings[id];
    if (!KICKER_IDS.has(id) || !t.predicted || t.predicted.T < BAR.MIN_AIR || !l) continue;
    n++;
    assert.ok(Math.abs(t.predicted.z - l.z) <= 1.5, `${line} ${id}: predicted pz ${t.predicted.z.toFixed(1)}, touchdown ${l.z.toFixed(1)}`);
    assert.ok(Math.abs(t.predicted.T - l.air) <= 0.1, `${line} ${id}: predicted ${t.predicted.T.toFixed(2)} s, air ${l.air.toFixed(2)} s`);
  }
  assert.ok(n >= 40, `only ${n} take-offs checked`);
});

test('C2: at least 12 main-line kicker airs of BAR.MIN_AIR or more (the timing circles show)', () => {
  for (const o of runs.main) {
    const n = MAIN.filter((id) => o.takeoffs[id] && o.takeoffs[id].predicted.T >= BAR.MIN_AIR).length;
    assert.ok(n >= 12, `${n} airs of ${BAR.MIN_AIR} s or more`);
  }
});
