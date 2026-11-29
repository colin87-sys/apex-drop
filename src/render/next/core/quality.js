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
 * Watches frame time in one-second windows. With hysteresis it first lowers the resolution
 * scale (1.0 down to 0.6), then sheds features in SHED_ORDER, then drops a tier. It recovers in
 * the reverse order when there is sustained headroom.
 */
export class AutoScaler {
  constructor({ tier, forced = false, targetMs = 10.0, enabled = true, onChange = () => {} }) {
    this.tierId = tier;
    this.forced = forced;
    this.enabled = enabled;
    this.targetMs = targetMs; // ~60% of the 16.7 ms frame
    this.onChange = onChange;
    this.resScale = 1.0;
    this.shed = new Set();
    this._acc = 0;
    this._frames = 0;
    this._samples = [];
    this._calm = 0;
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

  /** frameMs = CPU+GPU-bound frame interval measured by the caller. */
  sample(frameMs, dt) {
    if (!this.enabled) return;
    this._samples.push(frameMs);
    this._acc += dt;
    if (this._acc < 1.0) return;
    const s = this._samples.sort((a, b) => a - b);
    const p90 = s[Math.min(s.length - 1, Math.floor(s.length * 0.9))];
    this._samples.length = 0;
    this._acc = 0;
    let changed = false;
    if (p90 > this.targetMs * 1.25) {
      this._calm = 0;
      if (this.resScale > 0.6) {
        this.resScale = Math.max(0.6, this.resScale - 0.1);
        changed = true;
      } else {
        const next = SHED_ORDER.find((f) => !this.shed.has(f));
        if (next) {
          this.shed.add(next);
          changed = true;
        } else if (!this.forced) {
          const i = ORDER.indexOf(this.tierId);
          if (i < ORDER.length - 1) {
            this.tierId = ORDER[i + 1];
            this.shed.clear();
            this.resScale = 0.85;
            changed = true;
          }
        }
      }
    } else if (p90 < this.targetMs * 0.7) {
      this._calm++;
      if (this._calm >= 3) {
        this._calm = 0;
        if (this.shed.size) {
          const last = [...this.shed].pop();
          this.shed.delete(last);
          changed = true;
        } else if (this.resScale < 1.0) {
          this.resScale = Math.min(1.0, this.resScale + 0.05);
          changed = true;
        }
      }
    }
    if (changed) this.onChange(this);
  }
}
