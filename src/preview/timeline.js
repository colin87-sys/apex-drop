// APEX DROP — level previewer: the scrub timeline (2D canvas, touch first).
//
// Rows, top to bottom: biomes, pacing (the pacing analyzer's intensity curve, coloured calm /
// build / feature by its own gate thresholds), phrases (the planner's act phrases and Rift
// sections), course markers (designed jumps, forks, the Rift) and boss jumps.
// Drag anywhere to scrub, tap a marker to jump to it, pinch or wheel to zoom.

export const PACE_CALM = 0.25; // pacing.mjs: calm below 0.25
export const PACE_FEATURE = 0.6; // pacing.mjs: intense above 0.6
export const PACE_COLORS = { calm: '#3d8bff', build: '#ffc53d', feature: '#ff4d6d' };

const ROWS = {
  biome: [0, 15],
  pace: [17, 47],
  phrase: [49, 61],
  feature: [63, 81],
  boss: [83, 101],
};
export const TIMELINE_HEIGHT = 102;

export function paceClass(v) {
  return v < PACE_CALM ? 'calm' : v > PACE_FEATURE ? 'feature' : 'build';
}

export class Timeline {
  constructor(canvas, { onScrub, onScrubEnd, onMarker } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onScrub = onScrub || (() => {});
    this.onScrubEnd = onScrubEnd || (() => {});
    this.onMarker = onMarker || (() => {});
    this.s0 = 0;
    this.s1 = 1;
    this.v0 = 0;
    this.v1 = 1;
    this.playS = 0;
    this.markers = [];
    this.phrases = [];
    this.intensity = null; // per metre from s = 0
    this.hidden = new Set();
    this._pointers = new Map();
    this._dirty = true;
    this._bind();
    this.resize();
  }

  setRange(s0, s1) {
    this.s0 = s0;
    this.s1 = s1;
    this.v0 = s0;
    this.v1 = s1;
    this._dirty = true;
  }

  setData({ markers, phrases, intensity }) {
    if (markers) this.markers = markers;
    if (phrases) this.phrases = phrases;
    if (intensity) this.intensity = intensity;
    this._dirty = true;
  }

  setHidden(sourceId, hidden) {
    if (hidden) this.hidden.add(sourceId);
    else this.hidden.delete(sourceId);
    this._dirty = true;
  }

  setPlayhead(s) {
    if (Math.abs(s - this.playS) < 1e-3) return;
    this.playS = s;
    // keep the playhead in view when zoomed (page along with playback)
    const span = this.v1 - this.v0;
    if (span < this.s1 - this.s0 - 1e-6 && !this._dragging) {
      if (s > this.v1 - span * 0.1 || s < this.v0) this._setView(s - span * 0.2, span);
    }
    this._dirty = true;
  }

  zoomBy(f, anchorS = this.playS) {
    const full = this.s1 - this.s0;
    const span = Math.max(120, Math.min(full, (this.v1 - this.v0) / f));
    const k = (anchorS - this.v0) / (this.v1 - this.v0);
    this._setView(anchorS - k * span, span);
  }

  _setView(v0, span) {
    const full = this.s1 - this.s0;
    span = Math.min(full, span);
    v0 = Math.max(this.s0, Math.min(this.s1 - span, v0));
    this.v0 = v0;
    this.v1 = v0 + span;
    this._dirty = true;
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = this.canvas.clientWidth || 300;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(TIMELINE_HEIGHT * dpr);
    this.dpr = dpr;
    this._dirty = true;
  }

  xOf(s) {
    return ((s - this.v0) / (this.v1 - this.v0)) * (this.canvas.width / this.dpr);
  }

  sOf(x) {
    return this.v0 + (x / (this.canvas.width / this.dpr)) * (this.v1 - this.v0);
  }

  _bind() {
    const c = this.canvas;
    c.style.touchAction = 'none';
    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture(e.pointerId);
      this._pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY, x0: e.offsetX, y0: e.offsetY });
      if (this._pointers.size === 1) {
        this._dragging = true;
        this._moved = false;
        this._downAt = { x: e.offsetX, y: e.offsetY };
      } else if (this._pointers.size === 2) {
        const [a, b] = [...this._pointers.values()];
        this._pinch = { d: Math.abs(a.x - b.x) || 1, span: this.v1 - this.v0, mid: this.sOf((a.x + b.x) / 2) };
      }
    });
    c.addEventListener('pointermove', (e) => {
      const p = this._pointers.get(e.pointerId);
      if (!p) return;
      p.x = e.offsetX;
      p.y = e.offsetY;
      if (this._pointers.size >= 2 && this._pinch) {
        const [a, b] = [...this._pointers.values()];
        const d = Math.abs(a.x - b.x) || 1;
        const span = this._pinch.span * (this._pinch.d / d);
        const midX = (a.x + b.x) / 2;
        const w = c.width / this.dpr;
        const s = Math.max(120, Math.min(this.s1 - this.s0, span));
        this._setView(this._pinch.mid - (midX / w) * s, s);
        return;
      }
      if (Math.abs(e.offsetX - this._downAt.x) > 6) this._moved = true;
      if (this._moved) this.onScrub(this._clampS(this.sOf(e.offsetX)));
    });
    const up = (e) => {
      const p = this._pointers.get(e.pointerId);
      this._pointers.delete(e.pointerId);
      if (this._pointers.size < 2) this._pinch = null;
      if (!p || this._pointers.size > 0) return;
      this._dragging = false;
      if (e.type === 'pointercancel') return;
      if (!this._moved) {
        const hit = this._hitMarker(p.x, p.y);
        if (hit) this.onMarker(hit);
        else this.onScrub(this._clampS(this.sOf(p.x)));
      }
      this.onScrubEnd();
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (e.ctrlKey || Math.abs(e.deltaY) > Math.abs(e.deltaX)) this.zoomBy(Math.exp(-e.deltaY * 0.002), this.sOf(e.offsetX));
      else this._setView(this.v0 + (e.deltaX / (c.width / this.dpr)) * (this.v1 - this.v0), this.v1 - this.v0);
    }, { passive: false });
  }

  _clampS(s) {
    return Math.max(this.s0, Math.min(this.s1, s));
  }

  _hitMarker(x, y) {
    const row = y >= ROWS.boss[0] - 2 ? 'boss' : y >= ROWS.feature[0] - 2 ? 'feature' : y <= ROWS.biome[1] + 1 ? 'biome' : null;
    if (!row) return null;
    let best = null;
    let bestD = 16;
    for (const m of this.markers) {
      if (this.hidden.has(m.source) || (m.lane || 'feature') !== row) continue;
      if (row === 'biome') {
        if (this.sOf(x) >= m.s && this.sOf(x) < m.s1) return m;
        continue;
      }
      const d = Math.abs(this.xOf(m.s) - x);
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
    return best;
  }

  draw() {
    if (!this._dirty) return;
    this._dirty = false;
    const { ctx, dpr } = this;
    const W = this.canvas.width / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, TIMELINE_HEIGHT);
    ctx.font = '600 10px "Chakra Petch", system-ui, sans-serif';
    ctx.textBaseline = 'middle';

    // row backgrounds
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    for (const [a, b] of Object.values(ROWS)) ctx.fillRect(0, a, W, b - a);

    // distance ticks every 100 m (every 500 m labelled)
    const span = this.v1 - this.v0;
    const tick = span > 6000 ? 500 : span > 1500 ? 100 : 50;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let s = Math.ceil(this.v0 / tick) * tick; s <= this.v1; s += tick) ctx.fillRect(Math.round(this.xOf(s)), ROWS.pace[0], 1, ROWS.pace[1] - ROWS.pace[0]);

    // biomes
    for (const m of this.markers) {
      if (m.lane !== 'biome') continue;
      const x0 = this.xOf(m.s);
      const x1 = this.xOf(m.s1);
      if (x1 < 0 || x0 > W) continue;
      ctx.fillStyle = m.color;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(x0, ROWS.biome[0], Math.max(1, x1 - x0 - 1), ROWS.biome[1] - ROWS.biome[0]);
      ctx.globalAlpha = 1;
      if (x1 - x0 > 40) {
        ctx.fillStyle = '#0a0f1a';
        const label = x1 - x0 > 150 ? m.label : m.short;
        ctx.fillText(label, Math.max(x0, 0) + 4, (ROWS.biome[0] + ROWS.biome[1]) / 2 + 0.5, x1 - Math.max(x0, 0) - 6);
      }
    }

    // pacing curve
    const I = this.intensity;
    if (I) {
      const [a, b] = ROWS.pace;
      const H = b - a;
      const mpp = span / W;
      for (let px = 0; px < W; px++) {
        const s = this.v0 + px * mpp;
        // take the max over the pixel's metres so short hits never vanish when zoomed out
        let v = 0;
        const k1 = Math.max(Math.floor(s) + 1, Math.floor(s + mpp));
        for (let k = Math.floor(s); k < k1; k++) if (k >= 0 && k < I.length && I[k] > v) v = I[k];
        v = Math.min(1, v);
        ctx.fillStyle = PACE_COLORS[paceClass(v)];
        const h = Math.max(1, v * H);
        ctx.fillRect(px, b - h, 1, h);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(0, b - PACE_CALM * H, W, 1);
      ctx.fillRect(0, b - PACE_FEATURE * H, W, 1);
    }

    // phrases
    {
      const [a, b] = ROWS.phrase;
      let k = 0;
      for (const g of this.phrases) {
        const x0 = this.xOf(g.s0);
        const x1 = this.xOf(g.s1);
        k++;
        if (x1 < 0 || x0 > W) continue;
        ctx.fillStyle = k % 2 ? 'rgba(255,255,255,0.20)' : 'rgba(255,255,255,0.12)';
        ctx.fillRect(x0, a, Math.max(1, x1 - x0 - 1), b - a);
        if (x1 - x0 > 34) {
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.fillText(g.kind, Math.max(0, x0) + 3, (a + b) / 2 + 0.5, x1 - Math.max(0, x0) - 4);
        }
      }
    }

    // markers
    for (const m of this.markers) {
      if (this.hidden.has(m.source)) continue;
      const lane = m.lane || 'feature';
      if (lane === 'biome') continue;
      const [a, b] = ROWS[lane] || ROWS.feature;
      const x = this.xOf(m.s);
      const x1 = m.s1 != null ? this.xOf(m.s1) : x;
      if (x1 < -20 || x > W + 20) continue;
      ctx.fillStyle = m.color;
      if (m.s1 != null && x1 - x > 2) {
        ctx.globalAlpha = 0.28;
        ctx.fillRect(x, a + 3, x1 - x, b - a - 6);
        ctx.globalAlpha = 1;
      }
      if (lane === 'boss') {
        const cy = (a + b) / 2;
        ctx.beginPath();
        ctx.moveTo(x, cy - 7);
        ctx.lineTo(x + 6, cy);
        ctx.lineTo(x, cy + 7);
        ctx.lineTo(x - 6, cy);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(Math.round(x) - 1, a, 3, b - a);
      }
      if (span < 4000 || lane === 'boss') {
        ctx.fillStyle = '#ffffff';
        ctx.fillText(m.short || m.label, x + 6, (a + b) / 2 + 0.5);
      }
    }

    // playhead
    const px = this.xOf(this.playS);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(px) - 1, 0, 2, TIMELINE_HEIGHT);
    ctx.beginPath();
    ctx.moveTo(px - 6, 0);
    ctx.lineTo(px + 6, 0);
    ctx.lineTo(px, 7);
    ctx.closePath();
    ctx.fill();

    // zoom hint: where the view sits in the whole range
    const full = this.s1 - this.s0;
    if (span < full - 1) {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(((this.v0 - this.s0) / full) * W, TIMELINE_HEIGHT - 2, Math.max(4, (span / full) * W), 2);
    }
  }
}
