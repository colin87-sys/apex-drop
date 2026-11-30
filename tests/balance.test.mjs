// Vehicle balance v2 (?balance=2). Plan: plans/vehicle-balance/PLAN.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ApexGame } from '../src/sim/game.js';
import { BALANCE_V2, BIOMES, PHYSICS } from '../src/sim/constants.js';
import { paceTarget } from '../src/sim/pace.js';
import { apexFillScale, apexPerk, suitsTerrain } from '../src/sim/balance.js';
import { botPaceTop } from '../src/sim/bots/brain.js';
import { runOne } from '../tools/balance/style-sim.mjs';

const VEH = ['board', 'ski', 'bike', 'wing'];
const biome = (id) => BIOMES.find((b) => b.id === id);
const pace = (vehicle, id, extra = {}) => {
  const b = biome(id);
  return paceTarget({ vehicle, surface: b.surface, biomeId: b.id, tier: 1, ...extra });
};

test('balance: off by default, and v1 pace ignores the biome id', () => {
  assert.equal(new ApexGame({ seed: 1 }).balance, 1);
  assert.equal(new ApexGame({ seed: 1, balance: 2 }).balance, 2);
  // v1 numbers from before the toggle existed
  assert.equal(pace('board', 'alpine').cruise.toFixed(2), '47.52');
  assert.equal(pace('ski', 'canyon', { boosting: true }).top, 78);
});

test('balance v2: each biome has one fastest vehicle, and it is the one the biome is built for', () => {
  const home = { alpine: 'board', canyon: 'bike', chasm: 'wing', sunset: 'ski' };
  for (const [id, want] of Object.entries(home)) {
    const cruise = VEH.map((v) => [v, pace(v, id, { balance: 2 }).cruise]).sort((a, b) => b[1] - a[1]);
    assert.equal(cruise[0][0], want, `${id}: ${JSON.stringify(cruise)}`);
  }
});

test('balance v2: Nitro adds speed on top of terrain speed, so the wrong vehicle on Nitro stays slower', () => {
  const ski = pace('ski', 'canyon', { balance: 2, boosting: true }).top;
  const bike = pace('bike', 'canyon', { balance: 2, boosting: true }).top;
  assert.ok(bike - ski > 15, `bike ${bike} vs ski ${ski} on dirt with Nitro`);
  // v1: Nitro ignored terrain (ski 78 vs bike 76 on dirt)
  assert.ok(pace('ski', 'canyon', { boosting: true }).top > pace('bike', 'canyon', { boosting: true }).top);
});

test('balance v2: bots ride by the same pace formula', () => {
  const g = new ApexGame({ seed: 4242, massDrop: true, packSize: 12, bots: 2, race: 'finish', balance: 2 });
  for (const r of g.rivals.slice(0, 6)) {
    const b = g.terrain.getBiomeInfo(Math.max(0, r.s));
    const want = paceTarget({ vehicle: r.vehicle, surface: b.biome.surface, biomeId: b.biome.id, tier: b.tier, lull: r.inLull, boosting: r.boosting, apex: r.apexT > 0, balance: 2 }).top;
    assert.equal(botPaceTop(g, r), want);
  }
});

test('balance v2: APEX fills at a tenth of the old rate, and half that off your terrain', () => {
  const g = new ApexGame({ seed: 4242, vehicle: 'board', balance: 2 });
  g.s = 400; // alpine park
  assert.ok(suitsTerrain('board', biome('alpine')));
  assert.equal(apexFillScale(g), BALANCE_V2.apexFillMul);
  g.vehicle = 'bike';
  assert.equal(apexFillScale(g), BALANCE_V2.apexFillMul * BALANCE_V2.apexOffTerrainMul);
  g.apex = 0;
  g._addApex(1);
  assert.ok(Math.abs(g.apex - BALANCE_V2.apexFillMul * BALANCE_V2.apexOffTerrainMul) < 1e-9);
});

test('balance v2: APEX perk triples your own vehicle\'s signature moves and extends the burn, capped', () => {
  const g = new ApexGame({ seed: 4242, vehicle: 'board', balance: 2 });
  g.apex = 1;
  g.triggerApexOverdrive();
  const t0 = g.apexActiveT;
  g.comboPts = 0;
  g._addComboPoints(1000, 'TEST RAIL', 0, 'rail');
  assert.equal(g.comboPts, 1000 * PHYSICS.apexScoreMul * BALANCE_V2.perkScoreMul);
  assert.ok(Math.abs(g.apexActiveT - t0 - BALANCE_V2.perkExtendT) < 1e-9);
  g.comboPts = 0;
  g._addComboPoints(1000, 'TEST GATE', 0, 'gate'); // a ski move on the board: plain APEX x2
  assert.equal(g.comboPts, 1000 * PHYSICS.apexScoreMul);
  for (let i = 0; i < 40; i++) apexPerk(g, 'trick');
  assert.ok(g.apexActiveT - t0 <= BALANCE_V2.perkExtendMax + 1e-9);
  assert.ok(g.apex <= 1);
});

test('balance v2 race: swapping to the right vehicle beats skiing everywhere, and APEX fills about twice', () => {
  const seeds = [2026, 4242];
  const cue = seeds.map((s) => runOne(s, 'cue', 2));
  const ski = seeds.map((s) => runOne(s, 'mono:ski', 2));
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const tCue = mean(cue.map((r) => r.time));
  const tSki = mean(ski.map((r) => r.time));
  assert.ok(tSki - tCue > 1.5, `cue ${tCue.toFixed(1)} s vs ski everywhere ${tSki.toFixed(1)} s`);
  const fills = mean(cue.map((r) => r.apexFills));
  assert.ok(fills >= 1.5 && fills <= 3.5, `APEX fills per race ${fills}`);
  const first = mean(cue.map((r) => r.firstApexT));
  assert.ok(first > 20, `first APEX at ${first.toFixed(0)} s`);
  // and v1 for contrast: APEX filled every few seconds
  const v1 = runOne(2026, 'cue', 1);
  assert.ok(v1.firstApexT < 10 && v1.apexFills >= 6, `v1 first ${v1.firstApexT} fills ${v1.apexFills}`);
});
