// Active-reload plan A2: tests of the director before the calm trick lifecycle (the chain's share, the shifty on a
// tap, the flourish's twist, the latch going bigger) run with TRICK.FILL off, the flag that keeps it.
import { TRICK, CONTROLS } from '../src/config.js';

/** Wrap a test body so it runs with TRICK.FILL false (restored after, even on a failure). */
export const oldDirector = (fn) => (...args) => {
  const was = TRICK.FILL;
  TRICK.FILL = false;
  try { return fn(...args); } finally { TRICK.FILL = was; }
};

/** Throw and Hold: wrap a test body so it runs with CONTROLS.THROW false (today's scheme: corner taps), restored after. */
export const classicControls = (fn) => (...args) => {
  const was = CONTROLS.THROW;
  CONTROLS.THROW = false;
  try { return fn(...args); } finally { CONTROLS.THROW = was; }
};
