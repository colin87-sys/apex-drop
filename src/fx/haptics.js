// APEX DROP — Lightweight haptics (Android / Chromium Vibration API only).
// iOS Safari has no Vibration API, so on iPhone this is a silent no-op and feel comes from audio + camera.

const PATTERNS = {
  edgeBoard: 8,
  edgeSki: 6,
  carveFlow: 10,
  slingshot: [10, 30, 10, 30, 25],
  tuck: 10,
  perfectPump: [15, 25, 30],
  pump: 10,
  whip: 18,
  butter: 12,
  windUp: 14,
  pop: 12,
  balloonPop: 8, // (one tick, FEEL 5.2)
  landClean: 18,
  landSketchy: [30, 40, 30],
  wingStall: [25, 50, 25],
  wingFlare: 30,
  proximity: 12,
  wipeout: [40, 40, 80],
  flightHit: [60, 30, 40],
  grind: 15,
};

export class Haptics {
  constructor() {
    this.supported = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
    this.enabled = true;
    this.unlocked = false; // browsers only allow vibration after a user gesture
    this._lastT = -1e9;
    try {
      const saved = localStorage.getItem('apexdrop_haptics');
      if (saved === '0') this.enabled = false;
    } catch {}
  }

  unlock() {
    this.unlocked = true;
  }

  setEnabled(on) {
    this.enabled = !!on;
    try {
      localStorage.setItem('apexdrop_haptics', this.enabled ? '1' : '0');
    } catch {}
  }

  play(name) {
    if (!this.supported || !this.enabled || !this.unlocked) return;
    const pattern = PATTERNS[name];
    if (pattern === undefined) return;
    const now = performance.now();
    if (now - this._lastT < 50) return; // never buzz continuously
    this._lastT = now;
    try {
      navigator.vibrate(pattern);
    } catch {}
  }
}
