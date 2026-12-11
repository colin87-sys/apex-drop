// Shared helpers of the Shredders animation port's tests (/mnt/project-files/animation-port/PLAN_REV.md, batch B0,
// sections 6.1 and 6.8). Batch tests (tests/animPort<B>.test.mjs) import from here; only B0 edits this file.
//
//   pickCtxs(move, n)            a recorded list of n pick contexts for a move (seeded, from the facts its `when` reads)
//   pickSeqs(make, moves, ...)   every move's pick sequence (seeds 1..5 x 40 picks) from a picker factory
//   natural hashes / rows        see the second half of the file
import { LIB } from '../src/render/poseAnim/variants.js';

/** a small seeded generator (LCG), [0, 1) */
export function lcg(seed) { let s = seed >>> 0; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }
const strSeed = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

/** the facts the moves' `when` read, each with the values worth trying (range ends, middles, list members, both booleans) */
function factValues(lib) {
  const K = {};
  const add = (k, v) => { (K[k] ||= new Set()).add(JSON.stringify(v)); };
  const walk = (w) => {
    if (!w) return;
    for (const k in w) {
      const x = w[k];
      if (k === 'any') { x.forEach(walk); continue; }
      if (Array.isArray(x) && typeof x[0] === 'number') { add(k, x[0]); add(k, x[1] - 1e-6); add(k, x[1]); add(k, (x[0] + Math.min(x[1], x[0] + 10)) / 2); if (k === 'steer' || k === 'rate') add(k, -x[0] - 0.5); }
      else if (Array.isArray(x)) { for (const v of x) add(k, v); add(k, null); }
      else if (typeof x === 'boolean') { add(k, true); add(k, false); }
      else { add(k, x); add(k, null); }
    }
  };
  for (const M of Object.values(lib)) for (const s of M.subs) walk(s.when);
  const out = {};
  for (const k of Object.keys(K).sort()) out[k] = [...K[k]].sort().map((s) => JSON.parse(s));
  return out;
}

/** n contexts for `move`, seeded by its name: every fact the library reads, each present 4 times in 5 */
export function pickCtxs(move, n = 40, lib = LIB) {
  const F = factValues(lib), r = lcg(strSeed(move)), out = [];
  for (let i = 0; i < n; i++) {
    const c = {};
    for (const k in F) if (r() < 0.8) c[k] = F[k][Math.floor(r() * F[k].length)];
    out.push(c);
  }
  return out;
}

/** The moves of the base library (before any EXT move): the ones P4 pins. */
export const BASE_MOVES = Object.keys(LIB).filter((k) => !k.startsWith('x.'));

/**
 * Each move's pick sequence: for seed in seeds, a fresh picker from make(seed) picks the move n times over ctxs[move]
 * and records `last[move]` after each pick. Returns { move: { seed: [id, ...] } }.
 */
export function pickSeqs(make, ctxs, { seeds = [1, 2, 3, 4, 5], n = 40 } = {}) {
  const out = {};
  for (const move of Object.keys(ctxs)) {
    out[move] = {};
    for (const s of seeds) {
      const P = make(s), L = [];
      for (let i = 0; i < n; i++) { P.pick(move, ctxs[move][i]); L.push(P.last[move] ?? null); }
      out[move][s] = L;
    }
  }
  return out;
}

// ---- 6.8: today's look with variants on (natural picks), and the jank rows with variants on ----
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { POSEANIM } from '../src/config.js';
import { createPoseAnim } from '../src/render/poseAnim/index.js';
import { createVariantPicker } from '../src/render/poseAnim/variants.js';
import { runScenario, SCENARIOS, SCENARIO_NAMES, GROUND_NAMES, JUDGED, METRICS, scenarioMetrics, groundMetrics, RIDE_METRICS, fpsDifferenceRel } from './jank.mjs';

/** the pose of every frame, hashed (tests/poseVariants.test.mjs poseHash) */
export const poseHash = (run) => { const h = createHash('sha256'); for (const f of run.frames) h.update(f.q.map((x) => x.toFixed(9)).join(',') + '|'); return h.digest('hex'); };

/** a picker as the game makes one: variants on, natural picks; `extForce: 'main'` keeps every EXT move on its main branch */
export const makePicker = (seed, extra = {}) => createVariantPicker({ seed, ...extra });

const RUNS = new Map();
/**
 * One jank scenario with the pose animator on and variants on (vseed `seed`, natural picks unless `force`), cached.
 * opts: fps (60), extForce, force, onFrame (uncached when given), keep (true: the trick rows read the view).
 */
export function naturalRun(name, { seed = 1, fps = 60, extForce = null, force = null, onFrame = null, keep = true } = {}) {
  const k = `${name}@${fps}@${seed}@${extForce}@${force}@${keep}`;
  if (!onFrame && RUNS.has(k)) return RUNS.get(k);
  const was = POSEANIM.ON; POSEANIM.ON = true;
  try {
    const anim = createPoseAnim({ variants: makePicker(seed, { ...(extForce ? { extForce } : {}), ...(force ? { force } : {}) }) });
    const run = runScenario(name, { fps, keep, anim, onFrame });
    if (!onFrame) RUNS.set(k, run);
    return run;
  } finally { POSEANIM.ON = was; }
}
/** drop the cached runs (memory) */
export const clearRuns = () => RUNS.clear();

/** Every jank scenario's pose hash with variants on: { seed: { name: { frames, sha } } } (animPort-natural.json's shape). */
export function naturalHashes({ seeds = [1, 2, 3], names = NATURAL_NAMES(), extForce = null } = {}) {
  const out = {};
  for (const s of seeds) {
    out[s] = {};
    for (const n of names) { const r = naturalRun(n, { seed: s, extForce, keep: false }); out[s][n] = { frames: r.frames.length, sha: poseHash(r) }; }
    clearRuns();
  }
  return out;
}
/** the scenarios animPort-natural.json holds: every scenario tests/jank.mjs defines (not ones tests add later) */
export const NATURAL_NAMES = () => {
  try { return JSON.parse(readFileSync(new URL('./fixtures/animPort-natural.json', import.meta.url))).names; } catch { return Object.keys(SCENARIOS); }
};

// The trick rows (tests/trickJank.mjs) run their scenarios through tests/jank.mjs's runScenario with the default animator.
// To measure them with variants on without editing either file, a copy of trickJank.mjs is loaded whose `./jank.mjs`
// import is a wrapper that runs each scenario through naturalRun with the current settings; each settings key loads a
// fresh copy (its own run cache).
const TJ = (() => {
  let dir = null;
  return () => {
    if (dir) return dir;
    dir = mkdtempSync(join(tmpdir(), 'animport-'));
    const here = new URL('./', import.meta.url);
    const jank = new URL('./jank.mjs', here).href;
    writeFileSync(join(dir, 'jankWrap.mjs'), `import * as J from '${jank}';\nexport * from '${jank}';\n` +
      `export function runScenario(name, o = {}) { const f = globalThis.__animPortRun; return f ? f(name, o) : J.runScenario(name, o); }\n`);
    let src = readFileSync(new URL('./trickJank.mjs', here), 'utf8');
    src = src.replace(/from '\.\/jank\.mjs'/g, `from '${pathToFileURL(join(dir, 'jankWrap.mjs')).href}'`)
      .replace(/from '\.\.\/([^']+)'/g, (m, p) => `from '${new URL(`../${p}`, here).href}'`)
      .replace(/from '\.\/([^']+)'/g, (m, p) => `from '${new URL(`./${p}`, here).href}'`);
    writeFileSync(join(dir, 'trickJank.mjs'), src);
    return dir;
  };
})();
async function trickVerdictsOn(opts) {
  const url = pathToFileURL(join(TJ(), 'trickJank.mjs')).href + `?k=${encodeURIComponent(JSON.stringify(opts))}`;
  const mod = await import(url);
  globalThis.__animPortRun = (name, o) => naturalRun(name, { ...opts, fps: o.fps ?? opts.fps ?? 60, keep: true });
  try {
    const out = {};
    for (const M of mod.TRICK_METRICS) if (M.value) { const v = M.value(); out[M.id] = { ok: !!M.pass(v), v }; }
    return out;
  } finally { delete globalThis.__animPortRun; }
}

/** which way is better for each row's numbers (+1 higher, -1 lower); a row's other numbers are not compared */
export const ROW_DIR = {
  // per scenario (scenarioMetrics keys)
  J1: { J1: -1, J1all: -1 }, J2: { J2: -1 }, J3: { J3: -1 }, J4: { J4: -1 }, J5: { J5: -1 }, J6: { J6: -1 }, J7: { J7move: -1, J7bone: -1 },
  J8: { J8: 1 }, J9: { J9thigh: -1, J9arm: -1 }, J12: { J12: -1 }, J13: { J13: 1 }, J14: { J14: -1 }, J15: { J15: -1 }, J16: { J16: -1 },
  // the ride rows (RIDE_METRICS values; '' the value itself)
  J17: { '': -1 }, J17b: { share: -1, toe: -1, heel: -1 }, J8g: { leg: 1, ankle: -1 }, J18: { d: -1, dd: -1 }, J19: { '': -1 }, J20: { '': -1 },
  J20b: { '': -1 }, J24s: { '': -1 }, J21: { d: -1, dd: -1 }, J22: { '': 1 }, J23: { mean: -1, max: -1 }, J24: { held: -1, change: -1 }, J25: { '': -1 },
  // the trick rows (TRICK_METRICS values)
  J35: { worst: -1 }, J36: { worst: -1 }, J37: { share: 1 }, J38: { hips: 1, hands: 1 }, J39: { drop: 1, bottomU: -1, rebound: 1 }, J40: { settle: 1, late: -1 },
  J41: { rate: -1, tilt: -1, reach: -1 }, J42: { spin: 1, flip: 1 }, J43: { rise: 1, spread: 1 }, J44: { hips: 1, hand: 1 }, J45: { hold: -1, top: -1 },
  J46: { 'tapGrabIndy.handAfter': -1, 'tapGrabIndy.over90': 1, 'tapGrabShortOnly.peak': 1 },
};
const leaf = (v, p) => (p === '' ? v : p.split('.').reduce((o, k) => (o == null ? o : o[k]), v));
const pick = (id, v) => { const D = ROW_DIR[id.split(':')[0]] || {}; const o = {}; for (const p in D) { const x = leaf(v, p); o[p] = typeof x === 'number' && Number.isFinite(x) ? +x.toFixed(4) : x ?? null; } return o; };

/**
 * The J rows with variants on: riderJank's (J1 to J16 per judged scenario, the ride rows on the ground windows) and
 * riderTrick's (J35 to J46). seeds: vseeds; fps: the display rate. Returns { '<seed>@<fps>': { rowId: { ok, v } } }.
 * Row ids: 'J3:spin540' (per scenario), 'J18' (ride), 'J38' (trick). opts: extForce, force (forwarded to the picker).
 */
export async function rowsOn({ seeds = [1, 2, 3, 4, 5], fps = 60, extForce = null, force = null } = {}) {
  const out = {};
  for (const seed of seeds) {
    const R = {}, o = { seed, fps, extForce, force };
    for (const s of SCENARIO_NAMES) {
      const m = scenarioMetrics(naturalRun(s, o));
      for (const M of METRICS) if ((JUDGED[M.id] || []).includes(s)) R[`${M.id}:${s}`] = { ok: !!M.pass(m, s), v: pick(M.id, m) };
    }
    const per = {};
    for (const s of GROUND_NAMES) per[s] = groundMetrics(naturalRun(s, o));
    const g = { per, j23: fpsDifferenceRel(naturalRun('carveWeave', { ...o, fps: 30 }), naturalRun('carveWeave', { ...o, fps: 120 })) };
    for (const M of RIDE_METRICS) { const v = M.value(g.per, M.on, g); R[M.id] = { ok: !!M.pass(v), v: pick(M.id, v) }; }
    const T = await trickVerdictsOn(o);
    for (const id in T) R[id] = { ok: T[id].ok, v: pick(id, T[id].v) };
    out[`${seed}@${fps}`] = R;
    clearRuns();
  }
  return out;
}

/**
 * Rows of `now` against `base` (rowsOn's shape): a row that passed must pass; a row that failed may not get worse by
 * more than tol (relative, with an absolute floor of tol / 10 in the row's own unit). Returns the violations.
 */
export function rowsWorse(base, now, { tol = 0.02 } = {}) {
  const bad = [];
  for (const key in now) {
    const B = base[key]; if (!B) continue;
    for (const id in now[key]) {
      const b = B[id], n = now[key][id]; if (!b) continue;
      if (b.ok && !n.ok) { bad.push(`${key} ${id}: passed, now fails ${JSON.stringify(n.v)}`); continue; }
      if (b.ok) continue;
      const D = ROW_DIR[id.split(':')[0]] || {};
      for (const p in D) {
        const x = b.v[p], y = n.v[p];
        if (typeof x !== 'number') continue;
        if (typeof y !== 'number') { bad.push(`${key} ${id} ${p}: ${x} -> ${y}`); continue; }
        const worse = (y - x) * -D[p], lim = Math.max(Math.abs(x) * tol, tol / 10);
        if (worse > lim) bad.push(`${key} ${id} ${p}: ${x} -> ${y} (worse)`);
      }
    }
  }
  return bad;
}
