// APEX DROP next — ?log=1 frame log recorder (for testing on a phone, which has no console).
//
// Keeps a rolling buffer of the last LOG_FRAMES frames (interval, scene-update and render-submit
// CPU time, draw calls, triangles, tier and resolution scale), input events with timestamps
// (keys, pointers, touches, gamepads), a once-a-second game sample (state, distance, speed,
// biome) and the device and GPU info. Two small buttons copy the log as JSON or download it as a
// file. Off (no listeners, no buffers, no DOM) unless ?log=1. The same JSON comes from
// window.__apexPerfLog.snapshot() for tools/visual/perfrun.mjs.
//
// Auto-upload: every 30 s while new frames arrive, when a run ends and when the page is hidden,
// a compact form of the log (per-second rows for up to 20 minutes, long frames, input events,
// device, summary; well under 256 KiB) is saved, one slot per page session, so it can be read
// back without anyone downloading a file:
//   - inside a claude.ai artifact (window.claude): the artifact's db, doc perflog/<session>
//   - elsewhere: POST to the game server's /api/perf-log drop box (server-node/perfLogs.js)
// ?logurl=<origin> points the POST elsewhere; ?logurl=off turns uploading off.

import { withQueryDefaults } from '../../backend.js';

const LOG_FRAMES = 7200; // 2 minutes at 60 fps
const MAX_EVENTS = 3000;

export function createPerfLog(renderer, scaler) {
  const t = new Float64Array(LOG_FRAMES);
  const dt = new Float32Array(LOG_FRAMES);
  const work = new Float32Array(LOG_FRAMES);
  const submit = new Float32Array(LOG_FRAMES);
  const calls = new Uint16Array(LOG_FRAMES);
  const tris = new Uint32Array(LOG_FRAMES);
  const scale = new Uint8Array(LOG_FRAMES); // resScale * 100
  const tierAt = new Uint8Array(LOG_FRAMES); // 0 high, 1 medium, 2 low
  const TIER_IDX = { high: 0, medium: 1, low: 2 };
  const TIER_NAME = ['high', 'medium', 'low'];
  let head = 0;
  let count = 0;
  let total = 0; // frames ever recorded (count stops at the buffer size)
  let last = 0;
  let pendingWork = 0;
  const events = [];
  const samples = [];
  // per-second rollup (kept for 20 minutes): tMs, frames, avg, p90, max ms, world, submit, calls,
  // tris, tier, resScale, game state, distance, biome
  const secRows = [];
  const longFrames = []; // [tMs, intervalMs] for frames over 2x the refresh period
  let secIv = [];
  let secWork = 0;
  let secSubmit = 0;
  let secStart = 0;
  let nextSample = 0;
  const t0 = performance.now();
  const session = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const q = withQueryDefaults(new URLSearchParams(location.search));
  // Server upload only when asked for with ?logurl=<server> (that server needs POST /api/perf-log).
  const rawLogUrl = q.get('logurl');
  const logUrl = rawLogUrl && rawLogUrl !== 'off' ? rawLogUrl.replace(/\/$/, '') : null;

  const ev = (type, detail) => {
    if (events.length >= MAX_EVENTS) events.shift();
    events.push([Math.round(performance.now() - t0), type, detail]);
  };
  const opts = { passive: true, capture: true };
  window.addEventListener('keydown', (e) => !e.repeat && ev('keydown', e.code), opts);
  window.addEventListener('keyup', (e) => ev('keyup', e.code), opts);
  window.addEventListener('pointerdown', (e) => ev('pointerdown', `${e.pointerType} ${Math.round(e.clientX)},${Math.round(e.clientY)}`), opts);
  window.addEventListener('pointerup', (e) => ev('pointerup', e.pointerType), opts);
  window.addEventListener('touchstart', (e) => ev('touchstart', e.touches.length), opts);
  window.addEventListener('gamepadconnected', (e) => ev('gamepad', `connected ${e.gamepad.id}`), opts);
  window.addEventListener('gamepaddisconnected', (e) => ev('gamepad', `disconnected ${e.gamepad.id}`), opts);
  document.addEventListener('visibilitychange', () => ev('visibility', document.visibilityState), opts);
  const padState = [];
  const pollPads = () => {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p) continue;
      const prev = padState[p.index] || 0;
      let bits = 0;
      for (let i = 0; i < p.buttons.length && i < 31; i++) if (p.buttons[i].pressed) bits |= 1 << i;
      if (bits !== prev) ev('pad', `${p.index} buttons ${bits.toString(2)}`);
      padState[p.index] = bits;
    }
  };

  const device = () => {
    const gl = renderer.getContext();
    let gpu = '';
    try {
      const x = gl.getExtension('WEBGL_debug_renderer_info');
      gpu = x ? `${gl.getParameter(x.UNMASKED_VENDOR_WEBGL)} | ${gl.getParameter(x.UNMASKED_RENDERER_WEBGL)}` : gl.getParameter(gl.RENDERER);
    } catch (_) {}
    const script = document.querySelector('script[type="module"][src]');
    return {
      build: (import.meta.env && import.meta.env.VITE_BUILD_ID) || (script ? script.getAttribute('src') : 'dev'),
      url: location.pathname + location.search,
      userAgent: navigator.userAgent,
      gpu,
      maxTexture: gl.getParameter(gl.MAX_TEXTURE_SIZE),
      dpr: window.devicePixelRatio,
      viewport: [window.innerWidth, window.innerHeight],
      screen: [screen.width, screen.height],
      drawingBuffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
      cores: navigator.hardwareConcurrency || null,
      memoryGB: navigator.deviceMemory || null,
    };
  };

  const summary = (iv) => {
    if (!iv.length) return null;
    const s = Float32Array.from(iv).sort();
    const sum = s.reduce((a, b) => a + b, 0);
    const pct = (p) => s[Math.min(s.length - 1, Math.floor(s.length * p))];
    const refresh = scaler.refreshMs || 16.7;
    let dropped = 0;
    let hitches = 0;
    for (const d of iv) {
      if (d > refresh * 1.5) dropped += Math.max(1, Math.round(d / refresh) - 1);
      if (d > 50) hitches++;
    }
    return {
      frames: iv.length,
      seconds: +(sum / 1000).toFixed(1),
      avgFps: +(1000 / (sum / iv.length)).toFixed(1),
      low1Fps: +(1000 / pct(0.99)).toFixed(1),
      p50Ms: +pct(0.5).toFixed(2),
      p90Ms: +pct(0.9).toFixed(2),
      p99Ms: +pct(0.99).toFixed(2),
      maxMs: +s[s.length - 1].toFixed(1),
      refreshMs: +refresh.toFixed(2),
      droppedFrames: dropped,
      hitchesOver50ms: hitches,
    };
  };

  const snapshot = () => {
    const n = count;
    const start = (head - n + LOG_FRAMES) % LOG_FRAMES;
    const frames = [];
    const iv = [];
    for (let k = 0; k < n; k++) {
      const i = (start + k) % LOG_FRAMES;
      frames.push([Math.round(t[i] - t0), +dt[i].toFixed(2), +work[i].toFixed(2), +submit[i].toFixed(2), calls[i], tris[i], scale[i] / 100, TIER_NAME[tierAt[i]]]);
      if (dt[i] > 0) iv.push(dt[i]);
    }
    const A = window.__apexDrop;
    return {
      kind: 'apex-perf-log',
      version: 1,
      session,
      recordedAt: new Date().toISOString(),
      device: device(),
      summary: summary(iv),
      scaler: { tier: scaler.tierId, resScale: scaler.resScale, shed: [...scaler.shed], refreshMs: scaler.refreshMs },
      programs: renderer.info.programs ? renderer.info.programs.length : null,
      state: A && A.getState ? A.getState() : null,
      frameColumns: ['tMs', 'intervalMs', 'worldMs', 'submitMs', 'calls', 'tris', 'resScale', 'tier'],
      frames,
      sampleColumns: ['tMs', 'state', 'distM', 'speed', 'biome', 'vehicle'],
      samples: samples.slice(),
      eventColumns: ['tMs', 'type', 'detail'],
      events: events.slice(),
    };
  };

  const compact = () => {
    const full = snapshot();
    return {
      kind: 'apex-perf-log',
      version: 1,
      compact: true,
      session,
      recordedAt: full.recordedAt,
      device: full.device,
      summary: full.summary,
      scaler: full.scaler,
      programs: full.programs,
      state: full.state,
      perSecondColumns: 'tMs,frames,avgMs,p90Ms,maxMs,worldMs,submitMs,calls,tris,tier,resScale,state,distM,biome',
      perSecond: secRows.join('\n'),
      longFrames: longFrames.map((r) => r.join(',')).join('\n'),
      events: events.slice(-800).map((e) => e.join(',')).join('\n'),
    };
  };

  // buttons
  const bar = document.createElement('div');
  bar.style.cssText =
    'position:fixed;right:6px;top:calc(env(safe-area-inset-top) + 64px);z-index:99999;display:flex;gap:6px;' +
    'font:600 11px/1 system-ui,sans-serif';
  const btn = (label, fn) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = 'padding:7px 9px;border:1px solid #9f9;border-radius:6px;background:rgba(0,0,0,.75);color:#9f9;font:inherit';
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      fn(b, label);
    });
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    bar.appendChild(b);
  };
  const flash = (b, label, text) => {
    b.textContent = text;
    setTimeout(() => (b.textContent = label), 1500);
  };
  btn('Copy log', async (b, label) => {
    const json = JSON.stringify(snapshot());
    try {
      await navigator.clipboard.writeText(json);
      flash(b, label, 'Copied');
    } catch (_) {
      flash(b, label, 'Copy blocked');
    }
  });
  btn('Download log', (b, label) => {
    const json = JSON.stringify(snapshot());
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `apex-perf-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    flash(b, label, 'Saved');
  });
  const status = document.createElement('span');
  status.style.cssText = 'align-self:center;padding:3px 6px;border-radius:4px;background:rgba(0,0,0,.6);color:#9f9;font:10px/1.2 monospace';
  status.textContent = 'log: recording';
  bar.prepend(status);
  document.body.appendChild(bar);

  let uploading = false;
  let uploadedCount = -1;
  let nextUpload = 0;
  // inside a claude.ai artifact: the artifact's db (resolves null elsewhere or when not granted)
  const dbP = window.claude && window.claude.use ? window.claude.use('db').catch(() => null) : Promise.resolve(null);
  const send = async () => {
    const db = await dbP;
    if (!db && !logUrl) return null; // nowhere to send: Copy/Download only
    const body = compact();
    if (db) {
      await db.doc(`perflog/${session}`).set(body);
      return { id: session, where: 'artifact' };
    }
    const r = await fetch(`${logUrl}/api/perf-log`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return r.json();
  };
  const upload = (why) => {
    if (uploading || total === uploadedCount || total < 30) return;
    uploading = true;
    const sentCount = total;
    send()
      .then((j) => {
        uploadedCount = sentCount;
        if (!j) return;
        status.textContent = j && j.id ? `log sent ${new Date().toTimeString().slice(0, 5)} (${why})` : `log: ${j && j.error ? j.error : 'rejected'}`;
      })
      .catch((e) => {
        status.textContent = `log: upload failed${e && e.code ? ' ' + e.code : ''}`;
      })
      .finally(() => {
        uploading = false;
      });
  };
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && upload('hidden'));
  let lastState = '';

  const api = {
    /** Scene-update CPU time for this frame (added up until the next frame() call). */
    work(ms) {
      pendingWork += ms;
    },
    frame(now, submitMs, info) {
      t[head] = now;
      dt[head] = last ? now - last : 0;
      work[head] = pendingWork;
      submit[head] = submitMs;
      calls[head] = Math.min(65535, info.render.calls);
      tris[head] = info.render.triangles;
      scale[head] = Math.round(scaler.resScale * 100);
      tierAt[head] = TIER_IDX[scaler.tierId] ?? 0;
      head = (head + 1) % LOG_FRAMES;
      count = Math.min(LOG_FRAMES, count + 1);
      total++;
      if (last) {
        const d = now - last;
        secIv.push(d);
        if (d > (scaler.refreshMs || 16.7) * 2 && longFrames.length < 2000) longFrames.push([Math.round(now - t0), +d.toFixed(1)]);
      }
      secWork += pendingWork;
      secSubmit += submitMs;
      if (!secStart) secStart = now;
      if (now - secStart >= 1000 && secIv.length) {
        const n = secIv.length;
        const srt = secIv.slice().sort((a, b) => a - b);
        const avg = srt.reduce((a, b) => a + b, 0) / n;
        const A = window.__apexDrop;
        const g = A && A.game;
        let biome = '';
        try {
          const bi = g && g.terrain && g.terrain.getBiomeInfo(g.s || 0);
          biome = (bi && bi.biome && bi.biome.id) || '';
        } catch (_) {}
        secRows.push([Math.round(now - t0), n, avg.toFixed(1), srt[Math.min(n - 1, Math.floor(n * 0.9))].toFixed(1), srt[n - 1].toFixed(0),
          (secWork / n).toFixed(2), (secSubmit / n).toFixed(2), info.render.calls, info.render.triangles, scaler.tierId, scaler.resScale.toFixed(2),
          A && A.getState ? A.getState() : '', g ? Math.round(g.s || 0) : '', biome].join(','));
        if (secRows.length > 1200) secRows.shift();
        secIv = [];
        secWork = 0;
        secSubmit = 0;
        secStart = now;
      }
      last = now;
      pendingWork = 0;
      if (now >= nextUpload) {
        if (nextUpload) upload('30 s');
        nextUpload = now + 30000;
      }
      if (now >= nextSample) {
        nextSample = now + 1000;
        pollPads();
        const A = window.__apexDrop;
        const st = A && A.getState ? A.getState() : '';
        if (lastState === 'play' && st !== 'play') upload(`run ${st}`);
        lastState = st;
        const g = A && A.game;
        if (g) {
          let biome = '';
          try {
            const bi = g.terrain && g.terrain.getBiomeInfo(g.s || 0);
            biome = (bi && bi.biome && bi.biome.id) || '';
          } catch (_) {}
          samples.push([Math.round(now - t0), A.getState ? A.getState() : '', Math.round(g.s || 0), Math.round(g.speed || 0), biome, g.vehicle || '']);
          if (samples.length > 600) samples.shift();
        }
      } else if (navigator.getGamepads && (head & 7) === 0) {
        pollPads();
      }
    },
    snapshot,
    compact,
  };
  window.__apexPerfLog = api;
  return api;
}
