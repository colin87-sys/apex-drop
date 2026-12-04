// Performance protection (plan, "Budgets"; step 12). Pure: no three.js and no DOM globals, so tests drive it
// with fake devices and a fake clock.
//
//   pickTier({ params, storage, nav, screen, coarse })  -> { tier, reason }
//     ?tier=low|medium|high forces a tier and is remembered (localStorage) until ?tier=auto. Otherwise the
//     device decides: a phone (iPhone, iPad, Android phone, or a small touch screen) gets medium; very few
//     cores or little memory gets low; a desktop gets high, or medium with 4 cores or fewer.
//
//   createAdaptiveScale(opts) -> { frame(ms, nowS) -> scale, scale, avg }
//     The render scale (a factor on the tier's pixel ratio) from the real frame time: it steps down by STEP
//     when the average over DOWN_WINDOW_S is above HIGH_MS, never below FLOOR, and back up when the average
//     over UP_WINDOW_S is below LOW_MS. A change is followed by a quiet period; an up step that is undone
//     within RELAPSE_S doubles the wait before the next up step, so it cannot flicker between two scales.

export const ADAPT = {
  FLOOR: 0.6,
  STEP: 0.1,
  HIGH_MS: 22, // average frame above this: step down
  LOW_MS: 14, // average frame below this: step up
  DOWN_WINDOW_S: 1.5,
  UP_WINDOW_S: 4,
  RELAPSE_S: 6,
  IGNORE_MS: 250, // a frame this long is a stall (tab switch, GC, a shader compile), not load
};

export const TIER_KEY = 'junkyard-jam-tier';
const TIERS = ['low', 'medium', 'high'];

export function pickTier({ params = new URLSearchParams(), storage = null, nav = {}, screen = {}, coarse = false } = {}) {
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

export function createAdaptiveScale(opts = {}) {
  const o = { ...ADAPT, MAX: 1, ...opts };
  const samples = []; // [time s, ms]
  let scale = o.MAX, lastChange = -Infinity, lastUp = -Infinity, upWait = o.UP_WINDOW_S;
  const avgSince = (t0) => {
    let n = 0, sum = 0;
    for (let i = samples.length - 1; i >= 0 && samples[i][0] >= t0; i--) { sum += samples[i][1]; n++; }
    return n ? sum / n : 0;
  };
  const a = {
    get scale() { return scale; },
    avg: 0,
    changes: 0,
    frame(ms, now) {
      if (ms > o.IGNORE_MS || !(ms > 0)) return scale;
      samples.push([now, ms]);
      while (samples.length && samples[0][0] < now - Math.max(o.DOWN_WINDOW_S, upWait) - 1) samples.shift();
      const quiet = now - lastChange;
      a.avg = avgSince(now - o.DOWN_WINDOW_S);
      if (quiet >= o.DOWN_WINDOW_S && a.avg > o.HIGH_MS && scale > o.FLOOR + 1e-6) {
        if (now - lastUp < o.RELAPSE_S) upWait *= 2; // the last step up did not hold
        scale = Math.max(o.FLOOR, Math.round((scale - o.STEP) * 100) / 100);
        lastChange = now; a.changes++;
        return scale;
      }
      if (quiet >= upWait && scale < o.MAX - 1e-6 && avgSince(now - upWait) < o.LOW_MS && samples[0][0] <= now - upWait + 0.25) {
        scale = Math.min(o.MAX, Math.round((scale + o.STEP) * 100) / 100);
        lastChange = now; lastUp = now; a.changes++;
      }
      return scale;
    },
  };
  return a;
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

