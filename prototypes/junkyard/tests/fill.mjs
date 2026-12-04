// Active-reload plan A2: tests of the director before the calm trick lifecycle (the chain's share, the shifty on a
// tap, the flourish's twist, the latch going bigger) run with TRICK.FILL off, the flag that keeps it.
import { TRICK } from '../src/config.js';

/** Wrap a test body so it runs with TRICK.FILL false (restored after, even on a failure). */
export const oldDirector = (fn) => (...args) => {
  const was = TRICK.FILL;
  TRICK.FILL = false;
  try { return fn(...args); } finally { TRICK.FILL = was; }
};
