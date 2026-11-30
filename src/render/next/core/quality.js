// APEX DROP next — quality tiers and the frame-time auto-scaler.
//
// Tiers: high (desktop default), medium (mobile default), low (floor). ?tier=high|medium|low
// forces one and disables tier changes (resolution scaling still runs unless ?autoscale=0).
// Hard numbers per tier live in plans/aaa-visual-overhaul/budgets.json; the feature knobs each
// render system reads live here.
//   shellNearDs       terrain/: row spacing (m along s) of the near shell ring
//   riderShadowProxy  riders/shadowProxy.js: local rider casts from a low-poly shadow-only copy

export const TIERS = {
  high: {
    id: 'high',
    shadowCascades: 3,
    shadowMapSize: 2048,
    msaa: 4,
    bloom: true,
    lightShafts: true,
    groundCover: 1.0,
    crowd: 1.0,
    foliageDensity: 1.0,
    drawDistance: 1.0,
    shellNearDs: 2,
    riderShadowProxy: false,
    fxaa: false,
    maxDpr: 2.0,
    pixelBudget: 4_976_640,
  },
  medium: {
    id: 'medium',
    shadowCascades: 2,
    shadowMapSize: 1024,
    msaa: 0,
    bloom: true,
    lightShafts: false,
    groundCover: 0.55,
    crowd: 0.5,
    foliageDensity: 0.7,
    drawDistance: 0.8,
    shellNearDs: 2,
    riderShadowProxy: false,
    fxaa: true,
    maxDpr: 1.5,
    pixelBudget: 2_073_600,
  },
  low: {
    id: 'low',
    shadowCascades: 1,
    shadowMapSize: 1024,
    msaa: 0,
    bloom: false,
    lightShafts: false,
    groundCover: 0.25,
    crowd: 0.25,
    foliageDensity: 0.45,
    drawDistance: 0.65,
    // triangles are the tight budget on low: the near shell ring samples every 4 m along s
    // (the track ring keeps 1 m), and the local rider casts from a clustered low-poly proxy
    shellNearDs: 4,
    riderShadowProxy: true,
    fxaa: true,
    maxDpr: 1.25,
    pixelBudget: 1_440_000,
  },
};

const ORDER = ['high', 'medium', 'low'];

/** Features shed, in order, before a tier drop. Each maps to a knob above. */
export const SHED_ORDER = ['lightShafts', 'farCascade', 'groundCover', 'crowd'];

export function pickInitialTier(search, isMobile) {
  const forced = new URLSearchParams(search || '').get('tier');
  if (forced && TIERS[forced]) return { tier: forced, forced: true };
  return { tier: isMobile ? 'medium' : 'high', forced: false };
}

/**
 * Watches the frame interval in one-second windows and keeps the frame rate at the display's
 * refresh. With vsync the interval sits at the refresh period (16.7 ms at 60 Hz) however much
 * headroom there is, so "slow" means dropped frames: p90 well above the refresh period (estimated
 * from the fastest steady window, 16.7 ms until one is seen), or three or more frames over
 * 100 ms in a window. When frames drop it first lowers the resolution scale
 * (1.0 down to 0.6), then sheds features in SHED_ORDER, then drops a tier (after three overloaded
 * windows in a row, since a tier change recompiles shaders). Vsync hides headroom, so recovery
 * probes: after a calm stretch it steps back up once; if that drops frames within two windows it
 * steps back down and waits twice as long before the next probe (up to a minute).
 */
export class AutoScaler {
  constructor({ tier, forced = false, enabled = true, onChange = () => {} }) {
    this.tierId = tier;
    this.forced = forced;
    this.enabled = enabled;
    this.onChange = onChange;
    this.resScale = 1.0;
    this.shed = new Set();
    this.refreshMs = 16.7;
    this._acc = 0;
    this._samples = [];
    this._long = 0;
    this._calm = 0;
    this._hot = 0;
    this._settle = 2; // windows to ignore after a change (shader compiles, target reallocation)
    this._probeWait = 5; // calm windows before an upward probe
    this._probe = null; // { windows } while an upward step is on trial
  }

  get tier() {
    return TIERS[this.tierId];
  }

  /** Effective knob value after shedding. */
  knob(name) {
    const t = this.tier;
    if (this.shed.has(name)) return name === 'lightShafts' ? false : (t[name] || 0) * 0.5;
    return t[name];
  }

  _down() {
    if (this.resScale > 0.6) {
      this.resScale = Math.max(0.6, +(this.resScale - 0.1).toFixed(2));
      return true;
    }
    const next = SHED_ORDER.find((f) => !this.shed.has(f));
    if (next) {
      this.shed.add(next);
      return true;
    }
    if (!this.forced && this._hot >= 3) {
      const i = ORDER.indexOf(this.tierId);
      if (i < ORDER.length - 1) {
        this.tierId = ORDER[i + 1];
        this.shed.clear();
        this.resScale = 0.85;
        return true;
      }
    }
    return false;
  }

  _up() {
    if (this.shed.size) {
      this.shed.delete([...this.shed].pop());
      return true;
    }
    if (this.resScale < 1.0) {
      this.resScale = Math.min(1.0, +(this.resScale + 0.05).toFixed(2));
      return true;
    }
    return false;
  }

  /** frameMs = interval since the previous frame, measured by the caller. */
  sample(frameMs, dt) {
    if (!this.enabled) return;
    if (frameMs > 1000) return; // tab hidden or a breakpoint: not a frame-rate signal
    if (frameMs > 100) {
      // one long frame is a GC or compile pause; several in a window are a device that's too slow
      this._long++;
    } else {
      this._samples.push(frameMs);
    }
    this._acc += Math.min(dt, 0.25);
    if (this._acc < 1.0) return;
    const s = this._samples.sort((a, b) => a - b);
    const n = s.length;
    const p10 = n ? s[Math.floor(n * 0.1)] : 0;
    const p90 = n ? s[Math.min(n - 1, Math.floor(n * 0.9))] : Infinity;
    const long = this._long;
    this._samples.length = 0;
    this._long = 0;
    this._acc = 0;
    // refresh period: the fastest steady window seen so far (p90 within 15% of p10). Only steady
    // windows count, and the estimate only goes down, so sustained dropped frames (every other
    // refresh at 33 ms) are never learned as the display rate.
    if (n >= 20 && !long && p90 <= p10 * 1.15) this.refreshMs = Math.max(6.5, Math.min(this.refreshMs, p10));
    if (this._settle > 0) {
      this._settle--;
      return;
    }
    const hot = p90 > this.refreshMs * 1.4 || long >= 3;
    let changed = false;
    if (hot) {
      this._calm = 0;
      this._hot++;
      if (this._probe) {
        // the last upward step cost frames: undo it and back off
        this._probe = null;
        this._probeWait = Math.min(60, this._probeWait * 2);
      }
      changed = this._down();
    } else {
      this._hot = 0;
      if (this._probe && ++this._probe.windows >= 2) {
        this._probe = null; // the step held
        this._probeWait = Math.max(5, Math.round(this._probeWait * 0.75));
      }
      if (!this._probe && ++this._calm >= this._probeWait) {
        this._calm = 0;
        changed = this._up();
        if (changed) this._probe = { windows: 0 };
      }
    }
    if (changed) {
      this._settle = 1;
      this.onChange(this);
    }
  }
}
