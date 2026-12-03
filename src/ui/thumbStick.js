// APEX DROP — on-screen thumb stick (owner 2026-12-04: the ?inputdebug=1 circle made the controls feel the most
// responsive). The same floating stick the debug overlay draws, without the debug text: an outer ring at the
// anchor (full push), a dashed inner ring (a push that counts: a trick in the air, a hop off on a rail), and the
// finger. It turns green while a trick is turning and on a rail pop, so the player sees their push land.
// ?stick=0 hides it, ?stick=1 shows it (remembered). Builds default it with VITE_STICK_DEFAULT=1.
import { AIR_V2 } from '../sim/airTrick.js';

export function thumbStickEnabled() {
  const def = import.meta.env?.VITE_STICK_DEFAULT === '1';
  try {
    const q = new URLSearchParams(window.location.search).get('stick');
    if (q === '0' || q === '1') localStorage.setItem('apexdrop_stick', q);
    const saved = q || localStorage.getItem('apexdrop_stick');
    return saved === '1' ? true : saved === '0' ? false : def;
  } catch {
    return def;
  }
}

export class ThumbStickOverlay {
  constructor() {
    this.canvas = document.createElement('canvas');
    Object.assign(this.canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '40' });
    document.body.append(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.trail = [];
    this.flashT = 0; // a pop or hop off on a rail, or a trick commit: the finger flashes
    this.drawn = false;
  }

  setVisible(on) {
    this.canvas.style.display = on ? '' : 'none';
  }

  /** A push landed (trick commit, rail pop or hop off): flash the finger green. */
  flash() {
    this.flashT = 0.25;
  }

  _resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(window.innerWidth * dpr);
    const h = Math.round(window.innerHeight * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  update(game, controls, input, dt) {
    this.flashT = Math.max(0, this.flashT - dt);
    if (!controls.pointerActive) {
      this.trail.length = 0;
      if (this.drawn) {
        this.ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        this.drawn = false;
      }
      return;
    }
    this._resize();
    const ctx = this.ctx;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    this.drawn = true;
    const at = game.airTrick;
    const inAir = game.mode === 'air' && game.vehicle !== 'wing';
    const ax = controls.anchorX;
    const ay = controls.anchorY;
    const fx = controls.lastX;
    const fy = controls.lastY;
    const live = this.flashT > 0 || (inAir && at && at.axis && (at.phase === 'rotating' || at.phase === 'finishing'));
    const accent = live ? '#10e88a' : 'rgba(0,229,255,0.85)';
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath();
    ctx.ellipse(ax, ay, 54, 46, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(ax, ay, 54 * AIR_V2.commitThreshold, 10 + 36 * AIR_V2.commitThreshold, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    this.trail.push([fx, fy]);
    if (this.trail.length > 12) this.trail.shift();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    this.trail.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    ctx.fillStyle = live ? '#10e88a' : 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(fx, fy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(ax, ay, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}
