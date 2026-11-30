// APEX DROP — input debug overlay for air tricks v2 (on only for a page load with ?inputdebug=1; never remembered).
// Shows the floating thumb stick (anchor, thresholds, finger), what the sim reads, the commit window, and a log of
// recent airs with the reason a push did or didn't become a trick. Pointer events never reach it.
import { AIR_V2, previewCaps } from '../sim/airTrick.js';

const WHY = {
  'no-neutral': 'thumb was already pushed at takeoff and never came back to centre',
  'flip-needs-air': 'flip refused: small jump (flips need 1.15 s+ of air)',
  'spin-needs-air': 'spin refused: not enough air left',
  stomping: 'stomp was active',
};

export function inputDebugEnabled() {
  try {
    // Older builds remembered the flag, which left the debug strip on for players who had tried it once.
    // Clear that so it is off by default everywhere and only on with ?inputdebug=1 in the URL.
    try {
      localStorage.removeItem('apexdrop_inputdebug');
    } catch {
      /* storage blocked */
    }
    return new URLSearchParams(window.location.search).get('inputdebug') === '1';
  } catch {
    return false;
  }
}

export class InputDebugOverlay {
  constructor() {
    this.canvas = document.createElement('canvas');
    Object.assign(this.canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '60' });
    this.panel = document.createElement('pre');
    Object.assign(this.panel.style, {
      position: 'fixed',
      margin: '0',
      color: '#e8f4ff',
      pointerEvents: 'none',
      zIndex: '61',
    });
    this.mode = '';
    this._setMode('play');
    document.body.append(this.canvas, this.panel);
    this.ctx = this.canvas.getContext('2d');
    this.prevPhase = '';
    this.flashT = 0;
    this.trail = [];
    this.lastText = '';
  }

  /** 'play' = one thin line at the very top while riding; 'full' = the whole panel (pause and results). */
  _setMode(mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    this.lastText = '';
    const st = this.panel.style;
    if (mode === 'full') {
      Object.assign(st, {
        left: '8px',
        right: '8px',
        top: 'calc(env(safe-area-inset-top, 0px) + 64px)',
        transform: 'none',
        maxWidth: 'none',
        padding: '8px 10px',
        background: 'rgba(5,10,25,0.88)',
        font: '600 11px/1.4 ui-monospace, Menlo, monospace',
        whiteSpace: 'pre-wrap',
        overflow: 'visible',
        textOverflow: 'clip',
        borderRadius: '10px',
      });
    } else {
      Object.assign(st, {
        left: '50%',
        right: 'auto',
        top: 'calc(env(safe-area-inset-top, 0px) + 1px)',
        transform: 'translateX(-50%)',
        maxWidth: '96vw',
        padding: '1px 6px',
        background: 'rgba(5,10,25,0.5)',
        font: '600 9px/1.3 ui-monospace, Menlo, monospace',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        borderRadius: '0 0 6px 6px',
      });
    }
  }

  /** Called every frame with the UI state: thin line while riding, full log when paused or on results. */
  setUiState(uiState, game, controls) {
    const visible = uiState === 'play' || uiState === 'pause' || uiState === 'results';
    this.canvas.style.display = uiState === 'play' ? '' : 'none';
    this.panel.style.display = visible ? '' : 'none';
    if (!visible) return;
    this._setMode(uiState === 'play' ? 'play' : 'full');
    if (this.mode === 'full') {
      const text = this._fullLines(game, controls).join('\n') + '\n\n(thin line at the top while riding · drop ?inputdebug=1 from the URL to hide)';
      if (text !== this.lastText) {
        this.panel.textContent = text;
        this.lastText = text;
      }
    }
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
    this._resize();
    const ctx = this.ctx;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    const at = game.airTrick;
    const inAir = game.mode === 'air' && game.vehicle !== 'wing';
    const d = controls.dbg || {};
    const now = performance.now();

    // ---- Thumb stick ----
    if (controls.pointerActive) {
      const ax = controls.anchorX;
      const ay = controls.anchorY;
      const fx = controls.lastX;
      const fy = controls.lastY;
      // commit thresholds: 0.4 of the 54 px steer span; pitch (dy - 10) / 36 >= 0.4 -> 24.4 px
      const rx = 54 * AIR_V2.commitThreshold;
      const ry = 10 + 36 * AIR_V2.commitThreshold;
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(ax, ay, 54, 46, 0, 0, Math.PI * 2);
      ctx.stroke();
      const pushing = Math.max(Math.abs(input.steer || 0), Math.abs(input.pitch || 0)) >= AIR_V2.commitThreshold;
      const committed = inAir && at && at.axis && (at.phase === 'rotating' || at.phase === 'finishing');
      const refused = inAir && pushing && at && (at.phase === 'window' || at.phase === 'straight');
      ctx.strokeStyle = committed ? '#10e88a' : refused ? '#ff7b47' : 'rgba(0,229,255,0.9)';
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.ellipse(ax, ay, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      this.trail.push([fx, fy]);
      if (this.trail.length > 18) this.trail.shift();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath();
      this.trail.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
      ctx.fillStyle = committed ? '#10e88a' : refused ? '#ff7b47' : '#ffffff';
      ctx.beginPath();
      ctx.arc(fx, fy, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,229,255,0.9)';
      ctx.beginPath();
      ctx.arc(ax, ay, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      this.trail.length = 0;
    }
    if (d.lastIgnoredAt && now - d.lastIgnoredAt < 600) {
      ctx.fillStyle = 'rgba(255,51,85,0.25)';
      ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
    }
    if (d.lastReanchorAt && now - d.lastReanchorAt < 250) {
      ctx.strokeStyle = '#ffd000';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, window.innerWidth - 6, window.innerHeight - 6);
    }

    // ---- Text: one thin line while riding ----
    if (this.mode !== 'play') return;
    const text = this._miniLine(game, controls, input, now);
    if (text !== this.lastText) {
      this.panel.textContent = text;
      this.lastText = text;
    }
  }

  _airWhat(a) {
    if (a.commitT >= 0) {
      const deg = a.units * a.unit;
      const name = a.axis === 'flip' ? `${a.units}x ${a.dir > 0 ? 'back' : 'front'}flip` : `${a.offAxis ? a.offAxis + ' ' : ''}${deg}`;
      return `${name} (${a.prewind ? 'flick at the lip' : `swipe ${a.commitT.toFixed(2)}s`})`;
    }
    if (a.pushReject) return `NO TRICK: ${WHY[a.pushReject] || a.pushReject} @${a.pushRejectT.toFixed(2)}s`;
    if (a.latePushT >= 0) return `NO TRICK: swipe at ${a.latePushT.toFixed(2)}s, window shut ${a.windowEnd.toFixed(2)}s`;
    return 'no swipe seen';
  }

  _miniLine(game, controls, input, now) {
    const at = game.airTrick;
    const d = controls.dbg || {};
    const inAir = game.mode === 'air' && game.vehicle !== 'wing' && at;
    if (inAir) {
      const parts = [`AIR ${(game.airSource || '').slice(0, 12)} ${game.airT.toFixed(2)}/${at.predictedAir.toFixed(2)}s`];
      if (at.phase === 'window') parts.push(`window ${(at.windowEnd - game.airT).toFixed(2)}s`);
      else if (at.commitT >= 0) parts.push(`${at.axis} @${at.commitT.toFixed(2)}s`);
      else parts.push('window SHUT');
      parts.push(`centre ${at.neutralSeen ? 'ok' : 'NO'}`);
      parts.push(`in ${(input.steer || 0).toFixed(1)},${(input.pitch || 0).toFixed(1)}`);
      if (at.pushReject) parts.push(`REFUSED: ${at.pushReject}`);
      if (at.latePushT >= 0) parts.push(`LATE ${at.latePushT.toFixed(2)}s`);
      if (controls.secondPointerId !== null) parts.push('2nd finger down');
      return parts.join(' | ');
    }
    const last = (game.airLog || [])[0];
    const ign = d.lastIgnoredAt && now - d.lastIgnoredAt < 2500 ? ` | touch ignored on ${d.lastIgnored}` : '';
    if (last) return `LAST ${last.source.slice(0, 10)} ${last.air.toFixed(2)}s: ${this._airWhat(last)} -> ${last.result}${ign}`;
    return `input debug on (pause for the full log)${ign}`;
  }

  _fullLines(game, controls) {
    const at = game.airTrick;
    const d = controls.dbg || {};
    const L = [];
    L.push(`touches ${d.downs || 0} | ignored on HUD ${d.ignored || 0}${d.lastIgnored ? ` (last: ${d.lastIgnored})` : ''} | last takeoff: ${d.lastTakeoff || '-'}`);
    L.push(`commit: push past the ring (${AIR_V2.commitThreshold} of full stick) within ${AIR_V2.commitWindow}s or ${Math.round(AIR_V2.commitWindowFrac * 100)}% of the air, after the thumb has been at centre`);
    if (at && at.predictedAir) {
      const caps = previewCaps(at, { spinRate: game.getVehicleSpec().spinRate, flipRate: game.getVehicleSpec().flipRate });
      L.push(`now: ${game.mode} ${at.phase} | room spin ${caps.spin * caps.spinUnit}deg, flips ${caps.flip}`);
    }
    L.push('');
    L.push('LAST AIRS (newest first)');
    const log = game.airLog || [];
    if (!log.length) L.push(' none yet');
    for (const a of log) {
      L.push(` ${a.source.slice(0, 14).padEnd(14)} air ${a.air.toFixed(2)}s, window ${a.windowEnd.toFixed(2)}s, centre ${a.neutralAtT >= 0 ? a.neutralAtT.toFixed(2) + 's' : 'never'}`);
      L.push(`   ${this._airWhat(a)} -> ${a.result}`);
    }
    return L;
  }

}
