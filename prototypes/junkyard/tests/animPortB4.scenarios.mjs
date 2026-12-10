// Batch B4's scenarios (/mnt/project-files/animation-port/PLAN_REV.md section 7, B4), added to tests/jank.mjs SCENARIOS as
// tests/poseVariants.test.mjs adds its own. tools/variants/census.mjs, rigged-check.mjs and extShots.mjs load this file.
//   xWindToe / xWindHeel   the approach to the first Sister's lip (windSpin's window) carved toe / heel, steer +-0.6 held
//                          to the lip (the set zone's wind-up), no flick: x.wind's sides
//   xWindToeSw             xWindToe ridden switch
//   xPopSpinLip            CRK0 (1.06 s of air) with a left flick 0.05 s after the take-off: a spin under 540 thrown at
//                          the lip (x.popTurn.turn); spin540 has the 540 (x.popTurn.full)
//   xPopFlat               a pop on the snow with the steer flat (popCarve with steer 0): x.popBoard.snap / snap2
//   xPopToe / xPopHeel     popCarve / popCarveHeel's window (steer +-1 into the pop): x.popBoard.board by side
//   xPopToeSw              xPopToe ridden switch
import { SCENARIOS, FLOW_TAKEOFF } from './jank.mjs';

const once = (ta, at) => ta >= at && ta < at + 1 / 119;
const once1 = (st, k, c) => !!c && !st[k] && (st[k] = true);
// (as windSpin: to FLOW_TAKEOFF, then the autopilot's)
const windTo = (steer, sw = false) => ({ trick: true, ground: { at: 15.8, dur: 2.6, sw, steer: (t, r) => (r.mode === 'RIDE' && r.time < FLOW_TAKEOFF ? steer : null) } });
const popAt = (steer, sw = false) => ({ trick: true, ground: { at: 14.0, dur: 2.2, sw, steer: () => steer, input: (t, r, st) => ({ pop: once1(st, 'p', t >= 0.6) }) } });

SCENARIOS.xWindToe = windTo(0.6);
SCENARIOS.xWindHeel = windTo(-0.6);
SCENARIOS.xWindToeSw = windTo(0.6, true);
SCENARIOS.xPopSpinLip = { trick: true, from: 'CRK0', script: (ta) => ({ flick: once(ta, 0.05) ? 'left' : null }) };
SCENARIOS.xPopFlat = popAt(0);
SCENARIOS.xPopToe = popAt(1);
SCENARIOS.xPopHeel = popAt(-1);
SCENARIOS.xPopToeSw = popAt(1, true);
//   xPopSpinLipR / xPopSpin540R   the same spins flicked right (takeoffright, takeoffrightfull)
SCENARIOS.xPopSpinLipR = { trick: true, from: 'CRK0', script: (ta) => ({ flick: once(ta, 0.05) ? 'right' : null }) };
SCENARIOS.xPopSpin540R = { trick: true, from: 'BFS1', script: (ta) => ({ flick: once(ta, 0.05) ? 'right' : null, hold: ta > 0.27 && ta < 0.62, grab: 'indy' }) };
