// The Shredders animation port, batch B2's scenarios (/mnt/project-files/animation-port/PLAN_REV.md section 7, B2),
// assigned into tests/jank.mjs SCENARIOS (as tests/poseVariants.test.mjs does). Loaded by tests/animPortB2.test.mjs and by
// tools/variants/census.mjs, rigged-check.mjs and extShots.mjs (--batch b2).
//
// The sim's shifty is the opposite flick with nothing turning (tricks.js): a spin left, checked by a flick right, then
// a flick right. Its twist's sign alternates shifty by shifty (tricks.js twist()), so one air with two shifties shows
// both subs (the first is FS, negative; the second BS).
import { SCENARIOS, FLOW_TAKEOFF } from './jank.mjs';

const once = (ta, at) => ta >= at && ta < at + 1 / 119;
const onceSt = (st, k, c) => !!c && !st[k] && (st[k] = true);
/** spin left, its check, then one shifty (BFS1's 2.27 s air) */
const shiftyScript = (ta) => ({ flick: once(ta, 0.1) ? 'left' : once(ta, 0.5) || once(ta, 1.1) ? 'right' : null });
/** the same flicks on a ground window through the first Sister's lip (take-off at FLOW_TAKEOFF): steer `steer` over
 * the last 0.45 s into the lip (the take-off edge: the mean edge of the last 0.3 s), `sw` riding switch; the flicks
 * are timed from the window's first take-off */
const lipShifty = (steer, sw = false) => ({ trick: true, ground: { at: 16.4, dur: 3.0, sw, steer: (t, r) => (r.mode === 'RIDE' && r.time < FLOW_TAKEOFF ? steer : null),
  input: (t, r, st) => {
    if (st.t0 == null && r.mode === 'AIR') st.t0 = r.time;
    const ta = st.t0 == null ? -1 : r.time - st.t0;
    return { flick: onceSt(st, 'a', ta >= 0.1) ? 'left' : onceSt(st, 'b', ta >= 0.5) || onceSt(st, 'c', ta >= 1.1) ? 'right' : null };
  } } });

Object.assign(SCENARIOS, {
  // a spin, then an opposite flick: one shifty 1.1 s into the air (1.17 s of air left)
  xShifty: { trick: true, from: 'BFS1', script: shiftyScript },
  // the long air: two shifties after the spin (0.9 s and 1.4 s in), so FS then BS, the second with >= 0.8 s of air left
  xShiftySlow: { trick: true, from: 'BFS1', script: (ta) => ({ flick: once(ta, 0.1) ? 'left' : once(ta, 0.5) || once(ta, 0.9) || once(ta, 1.4) ? 'right' : null }) },
  // the take-off edge held into the lip: toe (steer +0.6) and heel (-0.6); and xShifty's flicks riding switch
  xShiftyToe: lipShifty(0.6),
  xShiftyHeel: lipShifty(-0.6),
  xShiftySwitch: lipShifty(0.6, true),
  xShiftySwitchHeel: lipShifty(-0.6, true),
});

/** the batch's scenarios (the B2 test, the census, the rigged check) */
export const B2_SCENARIOS = ['xShifty', 'xShiftySlow', 'xShiftyToe', 'xShiftyHeel', 'xShiftySwitch', 'xShiftySwitchHeel'];
