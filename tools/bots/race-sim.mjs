// APEX DROP — Race harness for bot brain v2 and the finish line.
// Drives the real headless ApexGame with scripted player profiles to the finish and reports
// place, margin, when the player first leads, lead changes and how the bots rode.
//
//   node tools/bots/race-sim.mjs                     # bots v2, 64 riders, 8 seeds, all profiles
//   node tools/bots/race-sim.mjs --bots 1            # today's bots, same finish line, for comparison
//   node tools/bots/race-sim.mjs --pack 32 --seeds 20 --profiles racer
//   node tools/bots/race-sim.mjs --rivals pip,bruno,mika,juno --skill 0.8
//   node tools/bots/race-sim.mjs --crash             # shields not held: wipeouts cost shields / time
//   node tools/bots/race-sim.mjs --json
import { ApexGame } from '../../src/sim/game.js';
import { SYNERGY, TICK } from '../../src/sim/constants.js';
import { PROFILES, inputFor } from '../../tests/botsHelpers.mjs';

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : def;
};
const has = (name) => process.argv.includes(`--${name}`);

const BOTS = Number(arg('bots', 2));
const PACK = Number(arg('pack', 64));
const SEED_COUNT = Number(arg('seeds', 8));
const PROFS = arg('profiles', 'cruiser,swapper,racer').split(',');
const RIVALS = arg('rivals', '') ? arg('rivals', '').split(',') : undefined;
const SKILL = arg('skill', undefined) !== undefined ? Number(arg('skill')) : undefined;
const NO_CRASH = !has('crash');
const MAX_T = 300;
const ALL_SEEDS = [2026, 4242, 777, 1337, 9001, 31337, 555, 8080, 123, 456, 789, 1010, 2020, 3030, 4040, 5050, 6060, 7070, 8181, 9191];
const SEEDS = ALL_SEEDS.slice(0, SEED_COUNT);

export function runRace(seed, profName, opts = {}) {
  const prof = PROFILES[profName];
  const game = new ApexGame({
    seed,
    vehicle: 'board',
    massDrop: (opts.pack ?? PACK) > 5,
    packSize: opts.pack ?? PACK,
    bots: opts.bots ?? BOTS,
    race: 'finish',
    rivals: opts.rivals ?? RIVALS,
    botSkill: opts.skill ?? SKILL,
  });
  const noCrash = opts.noCrash ?? NO_CRASH;
  let firstLeadS = null;
  let leader = null;
  let leadChanges = 0;
  let boostTicks = 0;
  let ticks = 0;
  let brainMs = 0;
  const tierStat = {};
  const orig = game._stepRivals.bind(game);
  game._stepRivals = (dt, p) => {
    const t0 = performance.now();
    orig(dt, p);
    brainMs += performance.now() - t0;
  };
  let summary = null;
  for (let f = 0; f < MAX_T / TICK; f++) {
    if (game.over) break;
    if (noCrash) game.shields = 3;
    game.step(TICK, inputFor(game, prof, f));
    for (const e of game.consumeEvents()) if (e.type === 'gameOver') summary = e;
    ticks++;
    if (game.boosting && !game.finished) boostTicks++;
    if (!game.finished) {
      let best = { name: 'YOU', s: game.s };
      for (const r of game.rivals) if (r.s > best.s) best = r;
      if (leader !== null && best.name !== leader) leadChanges++;
      leader = best.name;
      if (firstLeadS === null && best.name === 'YOU' && game.time > 1) firstLeadS = game.s;
    }
    if (f % 6 === 0) {
      for (const r of game.rivals) {
        const key = r.botTier === 'rival' ? r.name : r.botTier || (r.tier >= 0.87 ? 'elite' : 'v1');
        const st = (tierStat[key] ||= { n: 0, boost: 0 });
        st.n++;
        if (r.boosting) st.boost++;
      }
    }
  }
  const race = summary?.race || game.raceResult;
  const byTier = {};
  for (const r of game.rivals) {
    const key = r.botTier || 'v1';
    const b = (byTier[key] ||= { n: 0, wrong: 0, free: 0, maxLow: 0, wipe: 0 });
    b.n++;
    b.wrong += r.wrongVehT || 0;
    b.free += r.freeT || 0;
    b.maxLow = Math.max(b.maxLow, r.maxLowSynT || 0);
    b.wipe += r.wipeouts || 0;
  }
  return {
    seed,
    prof: profName,
    place: race ? race.place : game.racePos,
    time: race ? race.time : null,
    margin: race ? (race.place === 1 ? race.gapBehind : -(race.time - race.standings[0].time)) : null,
    firstLeadFrac: firstLeadS === null ? null : firstLeadS / game.finishS,
    leadChanges,
    winner: race ? race.standings[0].name : null,
    rivals: race ? race.rivals.map((r) => `${r.name}${r.pos}`).join(' ') : '',
    tierStat,
    byTier,
    msPerTick: brainMs / Math.max(1, ticks),
    wrongVehPlayer: null,
    boostShare: boostTicks / Math.max(1, ticks),
  };
}

const median = (a) => {
  const v = a.filter((x) => x !== null && Number.isFinite(x)).sort((x, y) => x - y);
  if (!v.length) return null;
  return v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
};
const fmt = (v, d = 1) => (v === null || v === undefined || !Number.isFinite(v) ? '—' : Number(v).toFixed(d));

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(
    `Race harness: bots v${BOTS}, ${PACK} riders, ${SEEDS.length} seeds, finish at 3 cycles, ` +
      `${NO_CRASH ? 'shields held (no-crash)' : 'crashes on'}${RIVALS ? `, rivals ${RIVALS.join(',')}` : ''}${SKILL !== undefined ? `, skill ${SKILL}` : ''}\n`
  );
  const all = {};
  for (const p of PROFS) {
    const rows = SEEDS.map((s) => runRace(s, p));
    all[p] = rows;
    console.log(`## ${p}`);
    console.log('seed    place   time   margin_s  1st@dist  leadChg  winner      rivals');
    for (const r of rows) {
      console.log(
        `${String(r.seed).padEnd(7)} ${String(r.place).padStart(5)} ${fmt(r.time).padStart(6)} ${fmt(r.margin).padStart(9)} ${(r.firstLeadFrac === null ? '—' : fmt(r.firstLeadFrac * 100, 0) + '%').padStart(9)} ${String(r.leadChanges).padStart(8)}  ${String(r.winner).padEnd(10)}  ${r.rivals}`
      );
    }
    const wins = rows.filter((r) => r.place === 1).length;
    console.log(
      `-> wins ${wins}/${rows.length}, median place ${median(rows.map((r) => r.place))}, median first lead at ${fmt((median(rows.map((r) => r.firstLeadFrac)) ?? NaN) * 100, 0)}% of the distance, ` +
        `median winning margin ${fmt(median(rows.filter((r) => r.place === 1).map((r) => r.margin)))} s, median lead changes ${median(rows.map((r) => r.leadChanges))}`
    );
    console.log('');
  }
  // Bot behaviour, from the racer runs (or the last profile)
  const rows = all.racer || all[PROFS[PROFS.length - 1]];
  const agg = {};
  for (const r of rows) {
    for (const [k, b] of Object.entries(r.byTier)) {
      const a = (agg[k] ||= { n: 0, wrong: 0, free: 0, maxLow: 0, wipe: 0, boost: 0, bn: 0 });
      a.n += b.n;
      a.wrong += b.wrong;
      a.free += b.free;
      a.maxLow = Math.max(a.maxLow, b.maxLow);
      a.wipe += b.wipe;
    }
    for (const [k, st] of Object.entries(r.tierStat)) {
      const a = (agg[k] ||= { n: 0, wrong: 0, free: 0, maxLow: 0, wipe: 0, boost: 0, bn: 0 });
      a.boost += st.boost;
      a.bn += st.n;
    }
  }
  console.log('bot tier     wrongVeh%(freeride)  maxSec<0.8syn  wipeouts/race  nitroUptime%');
  for (const [k, a] of Object.entries(agg)) {
    if (!a.n && !a.bn) continue;
    const share = a.free > 0 ? (100 * a.wrong) / a.free : NaN;
    console.log(`${k.padEnd(12)} ${fmt(share).padStart(19)} ${fmt(a.n ? a.maxLow : NaN).padStart(14)} ${fmt(a.n ? a.wipe / a.n : NaN).padStart(14)} ${fmt(a.bn ? (100 * a.boost) / a.bn : NaN).padStart(13)}`);
  }
  console.log(`player (racer) Nitro uptime: ${fmt(100 * median(rows.map((r) => r.boostShare)))}%`);
  console.log(`\nbot step cost: ${fmt(median(rows.map((r) => r.msPerTick)), 3)} ms per tick (median, ${PACK - 1} bots, node, this machine)`);
  if (has('json')) console.log(JSON.stringify(all, null, 2));
}
