// Performance protection (plan, "Budgets"; step 12). Pure: no three.js and no DOM globals, so tests drive it
// with fake devices and a fake clock.
//
//   pickTier({ params, storage, nav, screen, coarse })  -> { tier, reason }
//     ?tier=low|medium|high forces a tier and is remembered (localStorage) until ?tier=auto. Otherwise the
//     device decides: a phone (iPhone, iPad, Android phone, or a small touch screen) gets medium; very few
//     cores or little memory gets low; a desktop gets high, or medium with 4 cores or fewer.
//
//   createGovernor(opts) -> the render resolution from missed frames (below, perf plan v2-perf2 stage 1).

import { PERF } from './peak/tables/perf.js';

export const TIER_KEY = 'junkyard-jam-tier';
const TIERS = ['low', 'medium', 'high'];

// how many times the phone dropped the WebGL context in this tab in the last 3 minutes (main.js writes 'jj-gl-lost'); 0 in Node
export function glLostCount(now = Date.now()) {
  try { return JSON.parse(globalThis.sessionStorage?.getItem('jj-gl-lost') || '[]').filter((t) => now - t < 180000).length; } catch { return 0; }
}

/** pickTier, one tier lower per WebGL context loss in this tab (`lost`, from main.js's reload after a loss: less GPU
 *  memory makes another loss less likely); a tier ?tier= forces is kept. */
export function pickTier(opts = {}, lost = glLostCount()) {
  const picked = pickTierRaw(opts);
  if (!lost || (opts.params && TIERS.includes(opts.params.get('tier')))) return picked;
  const tier = TIERS[Math.max(0, TIERS.indexOf(picked.tier) - lost)];
  return tier === picked.tier ? picked : { tier, reason: `${picked.reason}, lowered after a graphics reset` };
}

function pickTierRaw({ params = new URLSearchParams(), storage = null, nav = {}, screen = {}, coarse = false } = {}) {
  const forced = params.get('tier');
  const store = (v) => { try { if (storage) { if (v) storage.setItem(TIER_KEY, v); else storage.removeItem(TIER_KEY); } } catch { /* no storage */ } };
  if (forced && TIERS.includes(forced)) { store(forced); return { tier: forced, reason: 'forced (?tier)' }; }
  if (forced === 'auto') store(null);
  else {
    let saved = null;
    try { saved = storage ? storage.getItem(TIER_KEY) : null; } catch { /* no storage */ }
    if (saved && TIERS.includes(saved)) return { tier: saved, reason: 'forced earlier (?tier, remembered)' };
  }
  const ua = nav.userAgent || '';
  const iOS = /iPhone|iPod|iPad/.test(ua) || (/Macintosh/.test(ua) && (nav.maxTouchPoints || 0) > 1);
  const android = /Android/.test(ua);
  const small = Math.min(screen.width || 9999, screen.height || 9999) < 600;
  const phone = iOS || (android && /Mobile/.test(ua)) || (coarse && small);
  const cores = nav.hardwareConcurrency || 0;
  const mem = nav.deviceMemory || 0;
  // iOS reports a reduced core count, so it is not a signal there
  if ((mem && mem <= 2) || (!iOS && cores && cores <= 2)) return { tier: 'low', reason: `low-end (${cores || '?'} cores, ${mem || '?'} GB)` };
  if (phone || android) return { tier: 'medium', reason: iOS ? 'iPhone/iPad' : android ? 'Android' : 'small touch screen' };
  if (cores && cores <= 4) return { tier: 'medium', reason: `${cores} cores` };
  return { tier: 'high', reason: 'desktop' };
}

// ---- The display's refresh period (perf plan v2-perf2, stage 0 and 1) ----
// A frame interval on a phone is a whole number of refresh periods, so the period is read from the short end of the
// recent intervals (the 20th percentile) and snapped to a known refresh rate. Pure, no allocation per call.

export const PERIODS = [1000 / 120, 1000 / 90, 1000 / 60, 1000 / 30];

/** The nearest known refresh period (ms) to `ms`. */
export function snapPeriod(ms) {
  let best = PERIODS[2], d = Infinity;
  for (const p of PERIODS) { const e = Math.abs(Math.log(ms / p)); if (e < d) { d = e; best = p; } }
  return best;
}

/**
 * The refresh period from the frame intervals in `buf[0..n)` (a scratch typed array is sorted in place, so pass a copy),
 * or `fallback` when there are too few.
 */
export function estimatePeriod(buf, n, fallback = 1000 / 60) {
  if (n < 20) return fallback;
  const a = buf.subarray(0, n).sort();
  return snapPeriod(a[Math.floor(n * 0.2)]);
}

// ---- Governor v2 (perf plan v2-perf2, stage 1) ----
//
//   createGovernor({ base, ...GOVERN }) -> { frame({ interval, cpu, stream, now }) -> ratio, ratio, step, level, period,
//                                           cap, reason, miss, changes }
//
// The render resolution answers missed frames, not the average frame time: on a 60 Hz phone every interval is a
// multiple of 16.7 ms, so an average can never fall under a threshold below it, and a 45 fps judder (one frame in
// four missed) averages only 20.8 ms. The governor
//   - reads the refresh period R from the short end of the intervals (estimatePeriod), once a second;
//   - counts a frame as missed when it took over 1.5 R, leaving out stalls (over 250 ms) and frames that built snow
//     tiles or re-rendered the shadow (stream over 2 ms): a lower resolution would not have saved those;
//   - steps down the ladder (base x 1, 5/6, 2/3, 0.85/1.5: 1.5, 1.25, 1.0, 0.85 on the phone tier) when over 10% of the
//     last 1.5 s missed and the missed frames' own work (their cpu p50) is under 0.6 R, at least 1.5 s after the last
//     change and never while the last step's check is pending;
//   - 3 s after a step down, checks that it helped (the missed share at least halved); if not, the limit is not the
//     resolution (the CPU, heat or a cap): it steps back up and does not go lower for 30 s;
//   - steps up after 6 s with under 2% missed, 10 s or more after the last step down; an up step undone within 6 s
//     doubles that wait (to 60 s at most);
//   - treats R = 33.3 ms with a cpu p50 under 10 ms as the browser's 30 fps cap (Low Power Mode): full resolution.
// Levels (stage 4 hangs lite shading and density on them): L0 to L3 are the ladder's steps.

export const GOVERN = {
  LADDER: [1, 5 / 6, 2 / 3, 0.85 / 1.5],
  MISS_K: 1.5, // a frame over 1.5 periods is missed
  STALL_MS: 250,
  STREAM_MS: 2,
  DOWN_WINDOW_S: 1.5, DOWN_SHARE: 0.10, CPU_SHARE: 0.6, MIN_GAP_S: 1.5,
  CHECK_S: 3, HOLD_S: 30,
  UP_WINDOW_S: 6, UP_SHARE: 0.02, UP_AFTER_DOWN_S: 10, RELAPSE_S: 6, UP_WAIT_MAX_S: 60,
  CAP_PERIOD: 1000 / 30, CAP_CPU_MS: 10,
  PERIOD_WINDOW_S: 2,
};

export function createGovernor(opts = {}) {
  const o = { ...GOVERN, base: 1.5, ...opts };
  const N = 2048; // > 8 s at 120 Hz
  const T = new Float64Array(N), IV = new Float64Array(N), CPU = new Float64Array(N), OK = new Uint8Array(N);
  const scratch = new Float64Array(N);
  let head = 0, count = 0, nextPeriod = 0;
  let step = 0, lastChange = -Infinity, lastDown = -Infinity, lastUp = -Infinity, upWait = o.UP_AFTER_DOWN_S;
  let check = null; // { at, share } after a step down
  let holdUntil = -Infinity;
  const g = {
    period: 1000 / 60, cap: false, reason: 'start', miss: 0, changes: 0,
    get step() { return step; },
    get level() { return step; },
    get ratio() { return o.base * o.LADDER[step]; },
    fillBound: true, // false for HOLD_S after a step down that did not help
    /** The missed share over the last `s` seconds (counted frames only), or -1 with too few. */
    missShare(now, s) {
      let n = 0, m = 0;
      for (let k = 0; k < count; k++) {
        const i = (head - 1 - k + N) % N;
        if (T[i] < now - s) break;
        if (!OK[i]) continue;
        n++; if (IV[i] > o.MISS_K * g.period) m++;
      }
      return n >= 10 ? m / n : -1;
    },
    /** The cpu median over the last `s` seconds (of the missed frames only, with `missed`). */
    cpuP50(now, s, missed = false) {
      let n = 0;
      for (let k = 0; k < count; k++) {
        const i = (head - 1 - k + N) % N;
        if (T[i] < now - s) break;
        if (missed && !(OK[i] && IV[i] > o.MISS_K * g.period)) continue;
        scratch[n++] = CPU[i];
      }
      if (!n) return 0;
      return scratch.subarray(0, n).sort()[Math.floor(n / 2)];
    },
    /** Whether the last `s` seconds have been recorded (the window is full). */
    covered(now, s) { return count > 0 && T[(head - count + N) % N] <= now - s + 0.05; },
    frame({ interval, cpu = 0, stream = 0, now }) {
      T[head] = now; IV[head] = interval; CPU[head] = cpu;
      OK[head] = interval > 0 && interval <= o.STALL_MS && stream <= o.STREAM_MS ? 1 : 0;
      head = (head + 1) % N; count = Math.min(N, count + 1);
      if (now >= nextPeriod) {
        nextPeriod = now + 1;
        let n = 0;
        for (let k = 0; k < count; k++) { const i = (head - 1 - k + N) % N; if (T[i] < now - o.PERIOD_WINDOW_S) break; if (IV[i] > 0 && IV[i] <= o.STALL_MS) scratch[n++] = IV[i]; }
        g.period = estimatePeriod(scratch, n, g.period);
        g.cap = Math.abs(g.period - o.CAP_PERIOD) < 1 && g.cpuP50(now, o.PERIOD_WINDOW_S) < o.CAP_CPU_MS;
      }
      const set = (s, why) => {
        if (s === step) return;
        if (s < step) { lastUp = now; } else { if (now - lastUp < o.RELAPSE_S) upWait = Math.min(o.UP_WAIT_MAX_S, upWait * 2); lastDown = now; }
        step = s; lastChange = now; g.reason = why; g.changes++;
      };
      // the browser's 30 fps cap: resolution would not help, so play at full resolution
      if (g.cap) { check = null; if (step > 0) { step = 0; lastChange = now; g.changes++; } g.reason = 'cap'; return g.ratio; }
      const share = g.missShare(now, o.DOWN_WINDOW_S);
      g.miss = Math.max(0, share);
      g.fillBound = now >= holdUntil;
      // did the last step down help?
      if (check && now >= check.at) {
        const was = check.share; check = null;
        if (share >= 0 && share >= was / 2) {
          // not the resolution: undo it (not a relapse) and stay here for HOLD_S
          step = Math.max(0, step - 1); lastChange = now; g.changes++; g.reason = 'not fill-bound'; holdUntil = now + o.HOLD_S;
          return g.ratio;
        }
      }
      if (now - lastChange < o.MIN_GAP_S) return g.ratio;
      if (share > o.DOWN_SHARE && !check && step < o.LADDER.length - 1 && now >= holdUntil && g.covered(now, o.DOWN_WINDOW_S)
        && g.cpuP50(now, o.DOWN_WINDOW_S, true) < o.CPU_SHARE * g.period) {
        set(step + 1, `missed ${Math.round(share * 100)}%`);
        check = { at: now + o.CHECK_S, share };
        return g.ratio;
      }
      if (step > 0 && !check && now - lastDown >= upWait && now - lastChange >= o.UP_WINDOW_S && g.covered(now, o.UP_WINDOW_S)) {
        const calm = g.missShare(now, o.UP_WINDOW_S);
        if (calm >= 0 && calm < o.UP_SHARE) set(step - 1, 'calm');
      }
      return g.ratio;
    },
  };
  return g;
}

// ---- PEAK PARK AAA look: the governor's look steps (PLAN.md 3.4; table: peak/tables/perf.js PERF.LOD) ----
// main.js writes the governor level into shaderLib's SHARED.uLod every frame. The look's own steps hang on that uniform:
//   level 1: one glitter layer fewer, spray x0.7; level 2: + no trench bump, one snow detail tap fewer, spray x0.6;
//   level 3 (last resort): + no glitter, no rock bump, no cirrus, spray x0.5.
// Shaders branch on the uniform (a uniform branch: every pixel takes the same side, no recompile); a define is never flipped after the start.

/** What the look draws at governor level `level` (CPU users: spray spawn share, debug). Fills and returns `out` (no allocation per frame). */
export function lodLook(level = 0, out = {}) {
  const L = PERF.LOD, l = Math.max(0, Math.min(3, level | 0));
  out.level = l;
  out.glitterDrop = l >= L.glitterDrop ? 1 : 0;
  out.glitterOff = l >= L.glitterOff;
  out.sprayScale = L.sprayScale[l];
  out.trenchBump = l < L.trenchBump;
  out.detailTapDrop = l >= L.detailTapDrop ? 1 : 0;
  out.rockBump = l < L.rockBumpOff;
  out.cirrus = l < L.cirrusOff;
  return out;
}

/** GLSL for the look steps: include once in a fragment shader of a material that carries SHARED (uLod). Safe to include twice.
 *  jjLodOn(n): 1.0 while the governor is below level n (the feature stays on), else 0.0. Use it as `if (jjLodOn(JJ_LOD_TRENCH) > 0.5) { ... }`
 *  around a texture tap (a uniform branch skips the tap), or as a multiplier for cheap terms. */
export const LOD_GLSL = `
#ifndef JJ_LOD_GLSL
#define JJ_LOD_GLSL
uniform float uLod;
#define JJ_LOD_GLITTER1 ${PERF.LOD.glitterDrop.toFixed(1)}
#define JJ_LOD_TRENCH ${PERF.LOD.trenchBump.toFixed(1)}
#define JJ_LOD_DETAIL2 ${PERF.LOD.detailTapDrop.toFixed(1)}
#define JJ_LOD_GLITTER ${PERF.LOD.glitterOff.toFixed(1)}
#define JJ_LOD_ROCKBUMP ${PERF.LOD.rockBumpOff.toFixed(1)}
#define JJ_LOD_CIRRUS ${PERF.LOD.cirrusOff.toFixed(1)}
float jjLodOn(float n) { return uLod < n - 0.5 ? 1.0 : 0.0; }
#endif
`;
