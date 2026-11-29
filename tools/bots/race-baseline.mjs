// APEX DROP — Mass Drop bot baseline (measurement only, no game code changes).
// Drives the real headless ApexGame with scripted player profiles and reports how
// quickly the player reaches 1st, how far ahead they get, and how often bots ride
// a vehicle that does not suit the terrain under them.
//
//   node tools/bots/race-baseline.mjs            # 64 riders, 5 seeds, 240 s
//   node tools/bots/race-baseline.mjs 32 3 180   # packSize, seeds, seconds
import { ApexGame } from '../../src/sim/game.js';
import { TICK, SYNERGY } from '../../src/sim/constants.js';

const packSize = Number(process.argv[2] || 64);
const seedCount = Number(process.argv[3] || 5);
const seconds = Number(process.argv[4] || 240);
const SEEDS = [2026, 4242, 777, 1337, 9001, 31337, 555, 8080].slice(0, seedCount);

// Player profiles. "noCrash" keeps shields topped up so the run lasts the full window
// (the point is pace, not obstacle dodging).
const PROFILES = {
  cruiser: { swap: false, boost: false, apex: false },          // stays on start board, no Nitro
  swapper: { swap: true, boost: false, apex: false },           // follows the HUD vehicle cue only
  racer:   { swap: true, boost: true, apex: true },             // cue + Nitro when >40% + APEX when full
};

function inputFor(game, prof, frame) {
  const inp = { steer: Math.sin(frame / 90) * 0.25 };
  if (prof.swap && game.recommendedVehicle && game.recommendedVehicle !== game.vehicle && frame % 20 === 0) {
    inp.swapVehicle = game.recommendedVehicle;
  }
  if (prof.boost) inp.boost = game.boost > 0.4 || game.boosting;
  if (prof.apex && game.apex >= 0.99) inp.apexPressed = true;
  return inp;
}

function synergyOf(game, s, veh) {
  const b = game.terrain.getBiomeInfo(Math.max(0, s)).biome;
  return SYNERGY[b.surface]?.[veh] ?? 1;
}

function runOne(seed, profName) {
  const prof = PROFILES[profName];
  const game = new ApexGame({ seed, vehicle: 'board', massDrop: true, packSize });
  const frames = Math.round(seconds / TICK);
  let firstAt = null;
  const posAt = {};
  let botMismatch = 0, botSamples = 0, botSynLoss = 0;
  let playerSpeedSum = 0, eliteSpeedSum = 0, eliteN = 0;
  let passedBackAfterFirst = 0;
  let prevPos = game.racePos;
  for (let f = 0; f < frames; f++) {
    if (game.over) break;
    game.shields = 3; // noCrash
    game.step(TICK, inputFor(game, prof, f));
    game.consumeEvents();
    const t = (f + 1) * TICK;
    if (firstAt === null && game.racePos === 1) firstAt = t;
    if (firstAt !== null && game.racePos > prevPos) passedBackAfterFirst++;
    prevPos = game.racePos;
    for (const mark of [30, 60, 120, 180, 240]) {
      if (Math.abs(t - mark) < TICK / 2) posAt[mark] = game.racePos;
    }
    playerSpeedSum += game.speed;
    if (f % 30 === 0) {
      for (const r of game.rivals) {
        if (r.isHuman) continue;
        const zone = game.terrain.getZoneInfo(Math.max(0, r.s)).zone;
        const chasm = game.terrain.getChasmInfo(r.s);
        if (zone.exclusive || chasm.inChasm) continue; // exclusive zones force the right vehicle
        const biome = game.terrain.getBiomeInfo(Math.max(0, r.s)).biome;
        botSamples++;
        if (!biome.optimalVehicles.includes(r.vehicle)) botMismatch++;
        const best = Math.max(...biome.optimalVehicles.map((v) => synergyOf(game, r.s, v)));
        botSynLoss += best - synergyOf(game, r.s, r.vehicle);
        if (r.tier >= 0.87) { eliteSpeedSum += r.speed; eliteN++; }
      }
    }
  }
  const sorted = game.rivals.map((r) => r.s).sort((a, b) => b - a);
  const lead = game.racePos === 1 ? game.s - sorted[0] : -(sorted[0] - game.s);
  return {
    seed, profName, firstAt, posAt,
    finalPos: game.racePos, leadM: Math.round(lead),
    playerAvg: playerSpeedSum / Math.max(1, Math.round(seconds / TICK)),
    eliteAvg: eliteN ? eliteSpeedSum / eliteN : 0,
    botMismatchPct: botSamples ? (100 * botMismatch) / botSamples : 0,
    botSynLoss: botSamples ? botSynLoss / botSamples : 0,
    passedBack: passedBackAfterFirst,
    distance: Math.round(game.s),
  };
}

const fmt = (v, d = 1) => (v === null || v === undefined ? '—' : Number(v).toFixed(d));
console.log(`Mass Drop baseline: ${packSize} riders, ${SEEDS.length} seeds, ${seconds}s, shields held (no-crash)\n`);
const all = {};
for (const p of Object.keys(PROFILES)) {
  all[p] = SEEDS.map((s) => runOne(s, p));
  console.log(`## ${p}`);
  console.log('seed   1st@s  pos30 pos60 pos120 pos180 final  lead_m  pAvg  eliteAvg  botWrongVeh%  passedBack');
  for (const r of all[p]) {
    console.log(
      `${String(r.seed).padEnd(6)} ${fmt(r.firstAt).padStart(6)} ${String(r.posAt[30] ?? '—').padStart(5)} ${String(r.posAt[60] ?? '—').padStart(5)} ${String(r.posAt[120] ?? '—').padStart(6)} ${String(r.posAt[180] ?? '—').padStart(6)} ${String(r.finalPos).padStart(5)} ${String(r.leadM).padStart(7)} ${fmt(r.playerAvg).padStart(5)} ${fmt(r.eliteAvg).padStart(9)} ${fmt(r.botMismatchPct).padStart(13)} ${String(r.passedBack).padStart(11)}`
    );
  }
  console.log('');
}
// Player boost economy and bot CPU cost, measured on the racer profile (first seed).
{
  const g = new ApexGame({ seed: SEEDS[0], vehicle: 'board', massDrop: true, packSize });
  const orig = g._stepRivals.bind(g);
  let ms = 0;
  g._stepRivals = (dt, p) => { const t0 = performance.now(); orig(dt, p); ms += performance.now() - t0; };
  let n = 0, boostF = 0, apexF = 0, wrongF = 0;
  for (let f = 0; f < Math.round(seconds / TICK); f++) {
    g.shields = 3;
    g.step(TICK, inputFor(g, PROFILES.racer, f));
    g.consumeEvents();
    n++; if (g.boosting) boostF++; if (g.apexActiveT > 0) apexF++; if (!g.isOptimalVehicle) wrongF++;
  }
  console.log(`racer economy (seed ${SEEDS[0]}): Nitro on ${fmt((100 * boostF) / n)}% of ticks, APEX on ${fmt((100 * apexF) / n)}%, player on non-optimal vehicle ${fmt((100 * wrongF) / n)}%`);
  console.log(`bot step cost: ${fmt(ms / n, 3)} ms per tick for ${g.rivals.length} bots (node, this machine)`);
}
if (process.argv.includes('--json')) console.log(JSON.stringify(all, null, 2));
