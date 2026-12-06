// Haptics behind one helper (v2-circles2 plan 2.6, stage A2): navigator.vibrate where it exists (Android Chrome),
// honouring the BUZZ setting. iOS Safari has no web haptics API, so there `available` is false and pulse() does
// nothing (the switch-control trick is stage A3, not built). Pure enough to test with a fake navigator.
export function createHaptics({ on = true, nav = globalThis.navigator } = {}) {
  const can = !!(nav && typeof nav.vibrate === 'function');
  const h = {
    on,
    /** Whether this device can buzz at all (the BUZZ button is hidden where it cannot). */
    get available() { return can; },
    /** A pattern: ms, or [on, off, on, ...]. Ignored when off, unsupported or empty; never throws. */
    pulse(p) {
      if (!h.on || !can || !p || (Array.isArray(p) && !p.length)) return false;
      try { return nav.vibrate(p) !== false; } catch { return false; }
    },
  };
  return h;
}
