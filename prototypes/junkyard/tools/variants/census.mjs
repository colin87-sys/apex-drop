// The animation port's census (/mnt/project-files/animation-port/PLAN_REV.md 6.9): how often each EXT id is picked and
// SHOWN, in (a) the scripted scenarios, (b) the typical-player bot (tools/variants/typicalBot.mjs) and (c) the autopilot's
// title ride. Each run uses the real riderState (tests/jank.mjs runScenario: the game's rider frame) and
// createPoseAnim({ variants }). An id is shown when X.shown(id, w) reports w >= 0.5 for >= 0.2 s; each such stretch is one
// episode. "Seen in typical play" = >= 3 episodes over the bot's 10 runs (30 min).
//
//   node tools/variants/census.mjs [--batch b1a] [--seeds 10] [--runs 10] [--min 3] [--other yard] [--quick]
//
// --batch: only that batch's ids, and its tests/animPort<B>.scenarios.mjs scenarios added to (a); --quick: 2 seeds,
// 2 bot runs of 60 s (a smoke run, not a census). Writes shots/census/<batch|all>.json (per id: clips, picks and shown
// episodes in a, b, c; `typical` = b's episodes; `cut` from the sub's own `cut` flag) and shots/census/ext-clips.json
// (id -> clips, for tools/shredders/count_used.py). Also prints the bot's own action counts and the existing moves'
// picks in the bot runs (the baseline a batch is compared against).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { POSEANIM } from '../../src/config.js';
import { runScenario, SCENARIOS } from '../../tests/jank.mjs';
import { createPoseAnim } from '../../src/render/poseAnim/index.js';
import { createVariantPicker, LIB } from '../../src/render/poseAnim/variants.js';
import { EXT_MOVES } from '../../src/render/poseAnim/ext/registry.js';
import { createAutopilot } from '../../src/sim/autopilot.js';
import { botScenario } from './typicalBot.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..', '..');
const arg = (n, d) => (process.argv.includes(`--${n}`) ? process.argv[process.argv.indexOf(`--${n}`) + 1] : d);
const quick = process.argv.includes('--quick');
const batch = arg('batch', null), nSeeds = +arg('seeds', quick ? 2 : 10), nRuns = +arg('runs', quick ? 2 : 10), MIN = +arg('min', 3);
const botDur = +arg('dur', quick ? 60 : 180), other = arg('other', 'yard');
POSEANIM.ON = true;

// the batch's own scenarios (tests/animPort<B>.scenarios.mjs assign into SCENARIOS)
const baseNames = Object.keys(SCENARIOS);
const bFiles = batch ? [batch] : ['b1a', 'b1b', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7'];
for (const b of bFiles) {
  const f = path.join(root, 'tests', `animPort${b[0].toUpperCase()}${b.slice(1)}.scenarios.mjs`);
  if (fs.existsSync(f)) await import(pathToFileURL(f).href);
}
const scNames = Object.keys(SCENARIOS).filter((n) => !n.startsWith('__'));

// the ids counted: every EXT sub (of the batch), with its clips
const moves = Object.entries(EXT_MOVES).filter(([, M]) => !batch || M.batch === batch);
const IDS = {};
for (const [k, M] of moves) for (const v of M.subs) IDS[v.id] = { move: k, clips: v.clips || [], cut: !!v.cut };
const extClips = Object.fromEntries(Object.entries(IDS).map(([id, v]) => [id, v.clips]));

/** one run: picks per id, shown episodes per id, and the existing moves' picks (by id) */
function measure(name, seed, extra = {}) {
  const P = createVariantPicker({ seed });
  const picks = {}, base = {};
  const pick0 = P.pick;
  P.pick = (move, ctx) => {
    const v = pick0.call(P, move, ctx), id = P.last[move];
    if (LIB[move] && LIB[move].ext) { if (IDS[id]) picks[id] = (picks[id] || 0) + 1; } else if (id != null) base[id] = (base[id] || 0) + 1;
    return v;
  };
  const anim = createPoseAnim({ variants: P });
  const on = {}, eps = {};
  let last = null;
  const run = runScenario(name, { ...extra, anim, onFrame: (pose, r, a) => {
    const dt = last === null ? 0 : r.time - last; last = r.time;
    const S = a.info.variants && a.info.variants.shown;
    for (const id in IDS) {
      const w = S ? S[id] || 0 : 0;
      if (w >= 0.5) { on[id] = (on[id] || 0) + dt; if (on[id] >= 0.2 && !on[`${id}#`]) { on[`${id}#`] = true; eps[id] = (eps[id] || 0) + 1; } }
      else { on[id] = 0; on[`${id}#`] = false; }
    }
  } });
  return { picks, eps, base, frames: run.frames.length, events: run.events };
}
const add = (A, B) => { for (const k in B) A[k] = (A[k] || 0) + B[k]; return A; };

const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);
const out = { batch: batch || 'all', when: new Date().toISOString(), seeds: nSeeds, botRuns: nRuns, botDur, min: MIN, ids: {}, bot: {}, basePicks: {} };
const A = { picks: {}, eps: {} }, B = { picks: {}, eps: {} }, Cc = { picks: {}, eps: {} };

// (a) the scenarios, natural picks, vseed 1..n
for (let s = 1; s <= nSeeds; s++) {
  for (const n of scNames) { const m = measure(n, s); add(A.picks, m.picks); add(A.eps, m.eps); }
  log(`(a) seed ${s}: ${scNames.length} scenarios`);
}
// (b) the typical bot: runs x botDur s on main (vseed = run index), plus 2 on another line
const botStats = [];
const botRun = (seed, line) => {
  const { bot, scenario } = botScenario({ seed, line, dur: botDur });
  SCENARIOS.__bot = scenario;
  const m = measure('__bot', seed);
  delete SCENARIOS.__bot;
  botStats.push({ seed, line, ...bot.stats, frames: m.frames, lands: m.events.filter((e) => e.type === 'land').length });
  return m;
};
for (let i = 1; i <= nRuns; i++) { const m = botRun(i, 'main'); add(B.picks, m.picks); add(B.eps, m.eps); add(out.basePicks, m.base); log(`(b) bot run ${i} on main`); }
const otherRuns = [];
for (let i = 1; i <= (quick ? 1 : 2); i++) { const m = botRun(100 + i, other); otherRuns.push(m); add(out.basePicks, m.base); log(`(b) bot run ${i} on ${other}`); }
// (c) the autopilot's title ride (its showcase tricks on)
{
  const ap = createAutopilot({ line: 'main', railPops: true, tricks: true });
  SCENARIOS.__title = { ground: { at: 0, dur: botDur, line: 'main', steer: () => null, input: (t, r) => ap.input(r) } };
  const m = measure('__title', 1); delete SCENARIOS.__title;
  add(Cc.picks, m.picks); add(Cc.eps, m.eps); log('(c) title ride');
}
for (const id in IDS) {
  out.ids[id] = { move: IDS[id].move, clips: IDS[id].clips, cut: IDS[id].cut, picks: { a: A.picks[id] || 0, b: B.picks[id] || 0, c: Cc.picks[id] || 0 },
    shown: { a: A.eps[id] || 0, b: B.eps[id] || 0, c: Cc.eps[id] || 0 }, otherLine: otherRuns.reduce((s, m) => s + (m.eps[id] || 0), 0), typical: B.eps[id] || 0 };
}
const sum = (k) => botStats.filter((x) => x.line === 'main').reduce((s, x) => s + (typeof x[k] === 'number' ? x[k] : 0), 0);
out.bot = { runs: botStats, mainTotals: Object.fromEntries(['takeoffs', 'airs08', 'spins', 'spin2', 'flips', 'corks', 'shifty', 'check', 'brakes', 'slashes', 'weaves', 'rails', 'railPress', 'lands', 'frames'].map((k) => [k, sum(k)])) };
const dir = path.join(root, 'shots', 'census');
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, `${batch || 'all'}.json`), JSON.stringify(out, null, 1));
fs.writeFileSync(path.join(dir, 'ext-clips.json'), JSON.stringify(extClips, null, 1));
console.log(`\ncensus ${batch || 'all'}: ${Object.keys(IDS).length} EXT ids; (a) ${scNames.length} scenarios x ${nSeeds} seeds (${scNames.length - baseNames.length} the batches'), (b) ${nRuns} bot runs x ${botDur} s on main + ${otherRuns.length} on ${other}, (c) the title ride`);
console.log('id'.padEnd(28) + 'picks a/b/c'.padStart(16) + 'shown a/b/c'.padStart(16) + '  verdict');
for (const [id, v] of Object.entries(out.ids)) console.log(id.padEnd(28) + `${v.picks.a}/${v.picks.b}/${v.picks.c}`.padStart(16) + `${v.shown.a}/${v.shown.b}/${v.shown.c}`.padStart(16) + `  ${v.cut ? 'CUT ' : ''}${v.picks.a === 0 ? 'NEVER PICKED in (a) ' : ''}${v.typical >= MIN ? 'seen in typical play' : 'rare'}`);
console.log('\nthe bot on main (totals):', JSON.stringify(out.bot.mainTotals));
console.log('grabs:', JSON.stringify(botStats.filter((x) => x.line === 'main').reduce((g, x) => add(g, x.grabs), {})), ' lips:', JSON.stringify(botStats.filter((x) => x.line === 'main').reduce((g, x) => add(g, x.lips), {})), ' landing taps:', JSON.stringify(botStats.filter((x) => x.line === 'main').reduce((g, x) => add(g, x.landTaps), {})));
console.log('existing moves picked in the bot runs:', Object.entries(out.basePicks).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '));
console.log(`wrote ${path.join(dir, `${batch || 'all'}.json`)} and ext-clips.json`);
