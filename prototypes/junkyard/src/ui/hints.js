// First-ride hints (FABLE-TRICK-DEPTH-PLAN 5.3, control review 4.5; trick depth stage 3): one line each, 2.5 s, at
// most MAX times per device (localStorage, guarded as the guide's key is), never two within GAP s, never while the
// first-run guide shows. Pure apart from the storage it is given; game.js decides when each one is due.
//
//   const h = createHints({ storage });
//   h.offer('manual', now)   // the hint's text when it may show now (and counts it), else null
import { CONTROLS } from '../config.js';
const KEY = 'junkyard-jam-hints';
export const HINT_MS = 2500;

export const HINTS = {
  stance: 'THUMB UP: NOSE PRESS. THUMB DOWN: TAIL PRESS', // the second grind with no stance change yet
  popoff: 'TAP IN THE GOLD TO POP OFF', // a grind ending with no pop, the second time
  manual: 'SLIDE DOWN AND KEEP: A MANUAL HOLDS YOUR LINE', // a line 3 s into its clock on plain snow
  butter: 'NOW FLICK SIDEWAYS: BUTTER SPIN', // the first manual over 0.5 s
  wall: 'TAP AS YOU HIT A WALL', // the second wall hit with no tap
  grab: 'TAP A CORNER TO GRAB: IT STAYS ON', // the first grab held over 0.3 s by one thumb (air plan H1: teach the tap)
  style: 'STYLE: BANKED WITH YOUR LINE', // the first style mark
  swipe: 'SWIPE UP INSTEAD: ANGLE IT TO SPIN', // the third gold-zone tap
  carve: 'CARVE INTO THE LIP FOR MORE', // the first SET take-off
  ring: 'TAP WHEN THE CIRCLE FILLS THE RING', // the first air over 1 s with no landing tap (the LAND timing circle)
  pipe: 'SWIPE UP AT THE GOLD LIP', // pipe plan P3: the second locked wall ridden to a lip slash with no input (A4: no ring)
  pipeSpin: 'SWIPE UP AT AN ANGLE TO SPIN', // pipe plan P3: the third popped pipe wall with no thrown spin
  push: 'FLICK BACK TO PUSH OFF THE WALL', // pipe plan P4: the second carve over 60% with no input, or the fourth lip slash
  plant: 'DRAG DOWN AND HOLD AT THE LIP', // pipe plan P4: after the first push-off landed
  check: 'TOO FAST? FLICK DOWN TO SLASH', // controls plan v3: 2 s over 79 km/h on snow with no check yet this run
  checkHold: 'KEEP YOUR THUMB DOWN TO KEEP BRAKING', // the second check
  crouch: 'KEEP THE CROUCH DOWN, TAP THE LIP WITH YOUR OTHER THUMB', // a crouch on a kicker's run let go before the pop
  axis: 'ONE AT A TIME: FLICK DIAGONALLY FOR A CORK', // one rotation at a time: the second flick refused for the other axis
};

/** Throw and Hold (CONTROLS.THROW): the lines that change, and the one that is new. */
export const HINTS_THROW = {
  grab: 'LEFT THUMB: TAP OR SWIPE TO GRAB, KEEP IT DOWN TO TWEAK', // the first air over 1 s landed with no grab
  axis: 'FLICK UP WHILE YOU SPIN: CORK', // the second spin landed with no cork
  wind: 'KEEP CIRCLING: +180', // the third plain 360 landed
};

export function createHints({ storage = globalThis.localStorage, max = 2, gap = 10, guideOn = () => false } = {}) {
  let seen = {};
  try { seen = JSON.parse((storage && storage.getItem(KEY)) || '{}') || {}; } catch { seen = {}; }
  let lastAt = -Infinity;
  const h = {
    /** The text of hint `id` if it may show at `now` (s), counting it as shown; else null. */
    offer(id, now) {
      const text = (CONTROLS.THROW && HINTS_THROW[id]) || HINTS[id];
      if (!text || (seen[id] || 0) >= max || now - lastAt < gap || guideOn()) return null;
      seen[id] = (seen[id] || 0) + 1;
      lastAt = now;
      try { if (storage) storage.setItem(KEY, JSON.stringify(seen)); } catch { /* private mode: this session only */ }
      return text;
    },
    count: (id) => seen[id] || 0,
  };
  return h;
}
