// The ?perf=1 overlay (docs-plan/PLAN-v2.md section 7, "How it is measured"): a small panel in the top
// middle with the frame time p50 and p95 over the last 5 s, the longest frame, draw calls, triangles (and the
// snow's share), snow tiles queued, shadow re-renders and the render scale. ?perf=1 shows it from the start; a
// long press on the pause button (the window event 'jj:perf') shows or hides it anywhere.
//
//   const perf = createPerfOverlay({ show });
//   perf.frame(ms, nowS, info)   // every frame: info = { calls, triangles, snowTris, queued, scale, shadows, tier }
//   perf.stats()                 // { p50, p95, max, ... } over the window

const WINDOW_S = 5;

export function percentile(sorted, q) {
  if (!sorted.length) return 0;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1));
  return sorted[i];
}

export function createPerfOverlay({ show = false } = {}) {
  const el = document.createElement('div');
  el.id = 'perf';
  el.style.cssText = 'position:fixed;left:50%;top:calc(env(safe-area-inset-top) + 6px);transform:translateX(-50%);z-index:20;'
    + 'pointer-events:none;background:rgba(27,31,59,0.82);color:#fff;padding:4px 9px;border-radius:3px;'
    + 'font:600 11px/1.35 ui-monospace,Menlo,Consolas,monospace;white-space:pre;display:none;';
  document.body.appendChild(el);
  const samples = []; // [t, ms]
  let visible = false, nextPaint = 0, last = {};
  const o = {
    get visible() { return visible; },
    toggle(on = !visible) { visible = on; el.style.display = on ? 'block' : 'none'; },
    stats() {
      const ms = samples.map((s) => s[1]).sort((a, b) => a - b);
      return { p50: percentile(ms, 0.5), p95: percentile(ms, 0.95), max: ms.length ? ms[ms.length - 1] : 0, n: ms.length, ...last };
    },
    frame(ms, now, info) {
      samples.push([now, ms]);
      while (samples.length && samples[0][0] < now - WINDOW_S) samples.shift();
      last = info;
      if (!visible || now < nextPaint) return;
      nextPaint = now + 0.25;
      const s = o.stats();
      el.textContent = `${s.p50.toFixed(1)} / ${s.p95.toFixed(1)} ms p50/p95  max ${s.max.toFixed(0)}\n`
        + `${info.calls} dc  ${(info.triangles / 1000).toFixed(0)}k tri  snow ${(info.snowTris / 1000).toFixed(0)}k\n`
        + `tiles q ${info.queued}  sh ${info.shadows}  res ${Math.round(info.scale * 100)}%  ${(info.tier || '').toUpperCase()}`;
    },
  };
  window.addEventListener('jj:perf', () => o.toggle());
  if (show) o.toggle(true);
  return o;
}
