// APEX DROP: the boss jump readout (coin: "why don't I hit LEGEND when my timing feels good?").
// After each boss jump lands it shows what picked the tier at the lip: your speed at the lip against the bands,
// whether your pop counted and where you made it, and whether nitro was still burning at the lip.
// On in builds made with VITE_JUMP_READOUT=1, or with ?jumpreadout=1 (remembered; =0 turns it off).

export function jumpReadoutEnabled() {
  const def = import.meta.env?.VITE_JUMP_READOUT === '1';
  try {
    const q = new URLSearchParams(window.location.search).get('jumpreadout');
    if (q === '1' || q === '0') localStorage.setItem('apexdrop_jumpreadout', q);
    const v = q || localStorage.getItem('apexdrop_jumpreadout');
    return v ? v === '1' : def;
  } catch {
    return def;
  }
}

const pct = (r) => `${Math.round(r * 100)}%`;
const ok = (b) => (b ? '✓' : '✗');

/** The readout's lines for a bossLaunch event's `readout` (sim/game.js _launchBoss). */
export function readoutLines(r) {
  const L = r.need.LEGEND;
  const speedOk = r.ratio >= L;
  const lines = [];
  lines.push(r.tier === 'LEGEND' || r.tier === 'APEX' ? 'LEGEND ✓' : `${r.tier || 'NO TIER'}: why not LEGEND?`);
  lines.push(`${ok(speedOk)} Speed at lip ${pct(r.ratio)}  (LEGEND ${pct(L)}, PRO ${pct(r.need.PRO)})`);
  if (r.perfect) {
    lines.push(r.pop && r.pop.before > 0 ? `✓ Pop ${Math.round(r.pop.before)} m before the lip` : '✓ Pop (held)');
  } else if (!r.pop || r.pop.before <= 0) {
    lines.push(`✗ No pop on the ramp (swipe up in the last ${Math.round(r.popWindow)} m)`);
  } else if (r.pop.before > r.popWindow) {
    lines.push(`✗ Pop too early: ${Math.round(r.pop.before)} m before the lip (counts in the last ${Math.round(r.popWindow)} m)`);
  } else {
    lines.push(`✗ Pop ${Math.round(r.pop.before)} m before the lip did not count`);
  }
  if (r.boosting) lines.push(`✓ Nitro on at the lip (${Math.round(r.boostLeft * 100)}% left)`);
  else if (r.boostHeld) lines.push('✗ Nitro held but the tank was empty at the lip');
  else if (r.boostOffSecs !== null && r.boostOffSecs < 3) lines.push(`✗ Nitro stopped ${r.boostOffSecs.toFixed(1)} s before the lip`);
  else lines.push('· Nitro off at the lip');
  if (!speedOk && !r.boosting && r.boostLeft > 0.05) lines.push(`  → hold nitro through the lip (${Math.round(r.boostLeft * 100)}% left)`);
  return lines;
}

export class JumpReadout {
  constructor() {
    this.el = document.createElement('pre');
    Object.assign(this.el.style, {
      position: 'fixed',
      left: '50%',
      top: '112px',
      transform: 'translateX(-50%)',
      margin: '0',
      padding: '8px 12px',
      maxWidth: 'calc(100vw - 32px)',
      whiteSpace: 'pre-wrap',
      font: '600 12px/1.45 ui-monospace, Menlo, Consolas, monospace',
      color: '#f4f8ff',
      background: 'rgba(10, 14, 24, 0.78)',
      borderRadius: '10px',
      pointerEvents: 'none',
      zIndex: '55',
      opacity: '0',
      transition: 'opacity 0.25s',
    });
    document.body.appendChild(this.el);
    this.hideAt = Infinity;
    setInterval(() => this.update(performance.now() / 1000), 250);
  }

  /** Feed every sim event: reads the launch, shows on landing (never over the flight), fades after 6 s. */
  onEvent(ev, now = performance.now() / 1000) {
    if (ev.type === 'bossLaunch' && ev.readout) {
      this.pending = readoutLines(ev.readout).join('\n');
    } else if (ev.type === 'bossLanding' && this.pending) {
      this.el.textContent = this.pending;
      this.pending = null;
      this.el.style.opacity = '1';
      this.hideAt = now + 6;
    }
  }

  update(now) {
    if (now > this.hideAt) {
      this.el.style.opacity = '0';
      this.hideAt = Infinity;
    }
  }
}
