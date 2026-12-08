// The ?perf=1 overlay, v2 (junkyard-proto/v2-perf2/FABLE-PERF-PLAN.md, stage 0): four lines in the top middle,
// repainted 4 times a second, that a phone can be read from:
//
//   60 Hz  16.7/18.2 ms p50/p95  miss 3%  max 41
//   cpu 4.1  sim 0.4 x2  draw 2.6  hud 0.3  tile 0.0
//   88 dc  214k tri  1266x585 @1.50  L0  MED
//   parts 96  gc? 2  sh 14  tiles q 0
//
// `miss` is the share of frames in the last 5 s longer than 1.5 refresh periods; `gc?` counts the missed frames whose
// own work (cpu) was under 6 ms: a pause outside the game's code (garbage collection, the compositor or the GPU).
// ?perf=1 shows it from the start; a long press on the pause button (the window event 'jj:perf') toggles it.
//
// Per zone ridden it also keeps histograms (no allocation per frame), and report() gives one line to paste into the
// chat (the pause panel's COPY PERF button).
//
//   const perf = createPerfOverlay({ show });
//   perf.frame(intervalMs, nowS, info)  // every frame; info is read, not kept (see FIELDS below)
//   perf.stats()                        // { p50, p95, max, miss, period, ... } over the window (computed on call)
//   perf.report()                       // the COPY PERF line; then the zone tables start again

import { estimatePeriod } from '../render/quality.js';
import { zoneAt } from '../park/zones.js';

const WINDOW_S = 5;
const RING = 1024; // > 5 s at 120 Hz + slack
const BIN_MS = 0.5, BINS = 400; // interval histogram: 0 to 200 ms
const CPU_BIN = 0.1, CPU_BINS = 400; // cpu histogram: 0 to 40 ms

export function percentile(sorted, q) {
  if (!sorted.length) return 0;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1));
  return sorted[i];
}

/** The q-quantile of a histogram of `bin`-wide bins (the bin's upper edge). */
export function histQuantile(h, n, q, bin) {
  if (!n) return 0;
  const want = Math.max(1, Math.ceil(q * n));
  let acc = 0;
  for (let i = 0; i < h.length; i++) { acc += h[i]; if (acc >= want) return (i + 1) * bin; }
  return h.length * bin;
}

/** A short device string: "iPhone iOS 18.1", "iPad iOS 17.4", "Android 14", else the platform. */
export function deviceString(nav = {}) {
  const ua = nav.userAgent || '';
  const ios = ua.match(/(iPhone|iPad|iPod)[^)]*OS (\d+)_(\d+)/);
  if (ios) return `${ios[1]} iOS ${ios[2]}.${ios[3]}`;
  if (/Macintosh/.test(ua) && (nav.maxTouchPoints || 0) > 1) return 'iPad (desktop UA)';
  const and = ua.match(/Android ([\d.]+)/);
  if (and) return `Android ${and[1]}`;
  if (/Mac OS X/.test(ua)) return 'Mac';
  if (/Windows/.test(ua)) return 'Windows';
  if (/Linux/.test(ua)) return 'Linux';
  return 'unknown';
}

function newZone(name) {
  return { name, n: 0, miss: 0, iv: new Uint32Array(BINS), cpu: new Uint32Array(CPU_BINS), calls: 0, tris: 0 };
}

export function createPerfOverlay({ show = false, build = '' } = {}) {
  const el = document.createElement('div');
  el.id = 'perf';
  el.style.cssText = 'position:fixed;left:50%;top:calc(env(safe-area-inset-top) + 6px);transform:translateX(-50%);z-index:20;'
    + 'pointer-events:none;background:rgba(27,31,59,0.82);color:#fff;padding:4px 9px;border-radius:3px;'
    + 'font:600 11px/1.35 ui-monospace,Menlo,Consolas,monospace;white-space:pre;display:none;';
  document.body.appendChild(el);
  // the 5 s window: a ring of [time s, interval ms, cpu ms]
  const rt = new Float64Array(RING), rms = new Float64Array(RING), rcpu = new Float64Array(RING);
  let head = 0, count = 0;
  const scratch = new Float64Array(RING), scratch2 = new Float64Array(RING);
  let visible = false, nextPaint = 0, nextPeriod = 0, period = 1000 / 60;
  const last = { calls: 0, triangles: 0, snowTris: 0, queued: 0, shadows: 0, parts: 0, w: 0, h: 0, ratio: 1, level: 0, tier: '', cpu: 0, sim: 0, steps: 0, draw: 0, hud: 0, tile: 0, cap: false, scale: 1 };
  const zones = new Map();
  let zone = null, zoneName = '';

  /** Copy the window's intervals (and cpu) into the scratch arrays; returns the count. */
  function windowInto(now) {
    let n = 0;
    for (let k = 0; k < count; k++) {
      const i = (head - 1 - k + RING) % RING;
      if (rt[i] < now - WINDOW_S) break;
      scratch[n] = rms[i]; scratch2[n] = rcpu[i]; n++;
    }
    return n;
  }

  const o = {
    get visible() { return visible; },
    get period() { return period; },
    toggle(on = !visible) { visible = on; el.style.display = on ? 'block' : 'none'; },
    /** Override the detected period (the governor's own estimate, stage 1). */
    setPeriod(p) { if (p > 0) period = p; },
    stats(now = count ? rt[(head - 1 + RING) % RING] : 0) {
      const n = windowInto(now);
      let miss = 0, gc = 0;
      for (let i = 0; i < n; i++) if (scratch[i] > 1.5 * period) { miss++; if (scratch2[i] < 6) gc++; }
      const ms = scratch.subarray(0, n).sort(), cpu = scratch2.subarray(0, n).sort();
      return { p50: percentile(ms, 0.5), p95: percentile(ms, 0.95), max: n ? ms[n - 1] : 0, n, miss: n ? miss / n : 0, gc, period, cpuP50: percentile(cpu, 0.5), ...last };
    },
    frame(ms, now, info) {
      rt[head] = now; rms[head] = ms; rcpu[head] = info.cpu || 0;
      head = (head + 1) % RING; count = Math.min(RING, count + 1);
      for (const k in last) if (info[k] !== undefined) last[k] = info[k];
      if (now >= nextPeriod) {
        // the period, once a second, from the last 2 s (unless the governor sets it)
        nextPeriod = now + 1;
        if (!info.period) {
          let n = 0;
          for (let k = 0; k < count; k++) { const i = (head - 1 - k + RING) % RING; if (rt[i] < now - 2) break; scratch[n++] = rms[i]; }
          period = estimatePeriod(scratch, n, period);
        }
      }
      if (info.period) period = info.period;
      // the zone tables (frames over 250 ms are a stall, not a frame)
      if (info.x !== undefined && ms > 0 && ms < 250) {
        const zn = zoneAt(info.x, info.z), name = zn ? zn.name : 'outside';
        if (name !== zoneName) { zoneName = name; zone = zones.get(name); if (!zone) { zone = newZone(name); zones.set(name, zone); } }
        zone.n++;
        if (ms > 1.5 * period) zone.miss++;
        zone.iv[Math.min(BINS - 1, Math.floor(ms / BIN_MS))]++;
        zone.cpu[Math.min(CPU_BINS - 1, Math.floor((info.cpu || 0) / CPU_BIN))]++;
        if (info.calls > zone.calls) zone.calls = info.calls;
        if (info.triangles > zone.tris) zone.tris = info.triangles;
      }
      if (!visible || now < nextPaint) return;
      nextPaint = now + 0.25;
      el.textContent = o.text(now);
    },
    text(now) {
      const s = o.stats(now), L = last;
      const hz = L.cap ? '30 Hz CAP' : `${Math.round(1000 / s.period)} Hz`;
      return `${hz}  ${s.p50.toFixed(1)}/${s.p95.toFixed(1)} ms p50/p95  miss ${Math.round(s.miss * 100)}%  max ${s.max.toFixed(0)}\n`
        + `cpu ${L.cpu.toFixed(1)}  sim ${L.sim.toFixed(1)} x${L.steps}  draw ${L.draw.toFixed(1)}  hud ${L.hud.toFixed(1)}  tile ${L.tile.toFixed(1)}\n`
        + `${L.calls} dc  ${(L.triangles / 1000).toFixed(0)}k tri  ${L.w}x${L.h} @${L.ratio.toFixed(2)}  L${L.level}  ${(L.tier || '').slice(0, 3).toUpperCase()}\n`
        + `parts ${L.parts}  gc? ${s.gc}  sh ${L.shadows}  tiles q ${L.queued}  snow ${(L.snowTris / 1000).toFixed(0)}k`;
    },
    /** The COPY PERF line: the device and, for each zone ridden since the last report, its frame times. */
    report({ nav = typeof navigator !== 'undefined' ? navigator : {}, view = { w: 0, h: 0, dpr: 1 } } = {}) {
      const L = last;
      const top = `JJPERF ${build || 'dev'} | ${deviceString(nav)} | ${view.w}x${view.h} dpr${view.dpr} | ${L.w}x${L.h} @${L.ratio.toFixed(2)} L${L.level} ${L.tier || '?'} | ${L.cap ? '30Hz CAP' : `${Math.round(1000 / period)}Hz`}`;
      const rows = [];
      for (const z of zones.values()) {
        if (z.n < 30) continue;
        rows.push(`${z.name}: ${z.n}f ${histQuantile(z.iv, z.n, 0.5, BIN_MS).toFixed(1)}/${histQuantile(z.iv, z.n, 0.95, BIN_MS).toFixed(1)}ms miss ${(z.miss / z.n * 100).toFixed(0)}% cpu ${histQuantile(z.cpu, z.n, 0.5, CPU_BIN).toFixed(1)} ${z.calls}dc ${(z.tris / 1000).toFixed(0)}k`);
      }
      zones.clear(); zone = null; zoneName = '';
      return rows.length ? `${top} | ${rows.join(' ; ')}` : `${top} | (ride for a few seconds first)`;
    },
  };
  window.addEventListener('jj:perf', () => o.toggle());
  if (show) o.toggle(true);
  return o;
}
