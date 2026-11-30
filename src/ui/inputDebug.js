// APEX DROP — input debug overlay for air tricks v2 (?inputdebug=1, ?inputdebug=0 to hide; remembered).
// Shows the floating thumb stick (anchor, thresholds, finger), what the sim reads, the commit window, and a log of
// recent airs with the reason a push did or didn't become a trick. Pointer events never reach it.
import { AIR_V2, previewCaps } from '../sim/airTrick.js';

const WHY = {
  'no-neutral': 'thumb was already pushed at takeoff and never came back to centre',
  'flip-needs-air': 'flip refused: needs 0.9 s+ of air',
  'spin-needs-air': 'spin refused: not enough air left',
  stomping: 'stomp was active',
};

export function inputDebugEnabled() {
  try {
    const q = new URLSearchParams(window.location.search).get('inputdebug');
    if (q === '1' || q === '0') localStorage.setItem('apexdrop_inputdebug', q);
    return (q || localStorage.getItem('apexdrop_inputdebug')) === '1';
  } catch {
    return false;
  }
}

const f2 = (x) => (x >= 0 ? x.toFixed(2) : '—');

export class InputDebugOverlay {
  constructor() {
    this.canvas = document.createElement('canvas');
    Object.assign(this.canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '60' });
    this.panel = document.createElement('pre');
    Object.assign(this.panel.style, {
      position: 'fixed',
      left: '6px',
      top: '30%',
      margin: '0',
      padding: '6px 8px',
      maxWidth: 'min(62vw, 330px)',
      background: 'rgba(5,10,25,0.72)',
      color: '#e8f4ff',
      font: '600 10px/1.35 ui-monospace, Menlo, monospace',
      whiteSpace: 'pre-wrap',
      borderRadius: '8px',
      pointerEvents: 'none',
      zIndex: '61',
    });
    document.body.append(this.canvas, this.panel);
    this.ctx = this.canvas.getContext('2d');
    this.prevPhase = '';
    this.flashT = 0;
    this.trail = [];
    this.lastText = '';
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

    // ---- Text ----
    const L = [];
    const dx = controls.pointerActive ? Math.round(controls.lastX - controls.anchorX) : 0;
    const dy = controls.pointerActive ? Math.round(controls.lastY - controls.anchorY) : 0;
    L.push(`INPUT  finger ${controls.pointerActive ? 'DOWN' : 'up  '}  dx ${dx} dy ${dy}`);
    L.push(`       steer ${(input.steer || 0).toFixed(2)}  pitch ${(input.pitch || 0).toFixed(2)}  (commit ≥ ${AIR_V2.commitThreshold})`);
    L.push(`       2nd finger ${controls.secondPointerId !== null ? 'DOWN (= nitro / grab, not the stick)' : 'up'}`);
    L.push(`       touches ${d.downs || 0}  ignored on HUD ${d.ignored || 0}${d.lastIgnored ? ` (last: ${d.lastIgnored}, ${((now - d.lastIgnoredAt) / 1000).toFixed(1)}s ago)` : ''}`);
    L.push(`       re-centre at takeoff ${d.reanchors || 0}${d.reanchors ? (d.lastReanchorHeld ? ' (finger was down)' : ' (finger was up)') : ''}`);
    if (inAir && at) {
      const left = at.windowEnd - game.airT;
      const caps = previewCaps(at, { spinRate: game.getVehicleSpec().spinRate, flipRate: game.getVehicleSpec().flipRate });
      L.push(`AIR    ${game.airSource || ''}  t ${game.airT.toFixed(2)} / ${at.predictedAir.toFixed(2)}s`);
      L.push(`       window ${at.phase === 'window' ? `OPEN ${left.toFixed(2)}s left` : at.commitT >= 0 ? `used at ${at.commitT.toFixed(2)}s` : 'CLOSED'}  centre seen ${at.neutralSeen ? '✓' : '✗ (let thumb return)'}`);
      L.push(`       phase ${at.phase}${at.axis ? ` ${at.axis} ${at.dir > 0 ? (at.axis === 'spin' ? 'R' : 'back') : at.axis === 'spin' ? 'L' : 'front'}` : ''}${at.offAxis ? ' ' + at.offAxis : ''}  angle ${Math.round(at.angle)}`);
      L.push(`       room now: spin ${caps.spin * caps.spinUnit}°  flips ${caps.flip}`);
      if (at.pushReject) L.push(`       REFUSED at ${at.pushRejectT.toFixed(2)}s: ${WHY[at.pushReject] || at.pushReject}`);
      if (at.latePushT >= 0) L.push(`       LATE push at ${at.latePushT.toFixed(2)}s (window closed ${at.windowEnd.toFixed(2)}s)`);
    } else {
      L.push(`AIR    ${game.mode}`);
    }
    L.push('LAST AIRS (newest first)');
    for (const a of (game.airLog || []).slice(0, 6)) {
      let what;
      if (a.commitT >= 0) {
        const deg = a.units * a.unit;
        const name = a.axis === 'flip' ? `${a.units}× ${a.dir > 0 ? 'back' : 'front'}flip` : `${a.offAxis ? a.offAxis + ' ' : ''}${deg}`;
        what = `${name} (swipe ${a.commitT.toFixed(2)}s)`;
      } else if (a.pushReject) {
        what = `NO TRICK: ${WHY[a.pushReject] || a.pushReject} @${a.pushRejectT.toFixed(2)}s`;
      } else if (a.latePushT >= 0) {
        what = `NO TRICK: swipe at ${a.latePushT.toFixed(2)}s, window shut ${a.windowEnd.toFixed(2)}s`;
      } else {
        what = 'no swipe seen';
      }
      L.push(` ${a.source.slice(0, 12).padEnd(12)} ${a.air.toFixed(2)}s ${what} → ${a.result}`);
    }
    const text = L.join('\n');
    if (text !== this.lastText) {
      this.panel.textContent = text;
      this.lastText = text;
    }
  }

  setVisible(v) {
    this.canvas.style.display = v ? '' : 'none';
    this.panel.style.display = v ? '' : 'none';
  }
}
