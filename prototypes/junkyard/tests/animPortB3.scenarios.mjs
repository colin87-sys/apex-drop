// Animation port, batch B3 (PLAN_REV.md section 7, B3): the batch's scripted airs, added to tests/jank.mjs SCENARIOS (as
// tests/poseVariants.test.mjs adds its own). Loaded by tests/animPortB3.test.mjs and by tools/variants/census.mjs,
// rigged-check.mjs and extShots.mjs (--batch b3). Airs off the first Sister's long kicker (BFS1, 2.27 s).
import { SCENARIOS, FLOW_TAKEOFF } from './jank.mjs';

const at = (ta, t) => ta >= t && ta < t + 1 / 119;
const flicks = (ta, list) => { for (const [t, d] of list) if (at(ta, t)) return d; return null; };
const onceSt = (st, k, c) => !!c && !st[k] && (st[k] = true);

Object.assign(SCENARIOS, {
  // a late, slow spin: flicked 0.35 s after the take-off (x.spinEnter's case), no hold
  xSpinSlow: { trick: true, from: 'BFS1', script: (ta) => ({ flick: flicks(ta, [[0.35, 'left']]) }) },
  // a fast spin: the second Sister's 720 flicked 0.3 s up (314 deg/s over the air left: x.spinBody.wrap's band, 300 to
  // 550 deg/s, turn 360 or more; our spins off one flick run 190 to 290 deg/s)
  xSpinLate: { trick: true, from: 'BFS2', script: (ta) => ({ flick: flicks(ta, [[0.3, 'left']]) }) },
  // a spin grown by same-way flicks (+180 each), no grab
  xSpin1080: { trick: true, from: 'BFS1', script: (ta) => ({ flick: flicks(ta, [[0.05, 'left'], [0.3, 'left'], [0.55, 'left']]) }) },
  // a spin checked: the opposite flick while it turns (trick-check)
  xSpinCheck: { trick: true, from: 'BFS1', script: (ta) => ({ flick: flicks(ta, [[0.05, 'left'], [0.45, 'right']]) }) },
  // the other way: spinClean mirrored (a right flick; spin540's own grab at 0.27 s would keep today's body, see b3Spin.js)
  xSpinRight: { trick: true, from: 'BFS1', script: (ta) => ({ flick: flicks(ta, [[0.05, 'right']]) }) },
  // a late spin: the entry, then the body (the combined x.spinEnter + x.spinBody row), then an Indy taken mid-spin (the
  // body winds out under the grab)
  xSpinEnter: { trick: true, from: 'BFS1', script: (ta) => ({ flick: flicks(ta, [[0.3, 'left']]), hold: ta > 0.9 && ta < 1.5, grab: 'indy' }) },
  // the switch copy of xSpinEnter: riding switch into the flow kicker, a late left spin
  xSpinSwitch: { trick: true, ground: { at: 16.3, dur: 4.6, sw: true, steer: () => null,
    input: (t, r, st) => ({ flick: onceSt(st, 'f', r.mode === 'AIR' && r.time >= FLOW_TAKEOFF + 0.3) ? 'left' : null }) } },
});

/** the batch's scenarios */
export const B3_SCENARIOS = ['xSpinSlow', 'xSpinLate', 'xSpin1080', 'xSpinCheck', 'xSpinRight', 'xSpinEnter', 'xSpinSwitch'];
