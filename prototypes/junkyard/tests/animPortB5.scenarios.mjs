// The animation port's batch B5 scenarios (/mnt/project-files/animation-port/PLAN_REV.md section 7, B5): added to
// tests/jank.mjs's SCENARIOS (as tests/poseVariants.test.mjs adds its own), for tests/animPortB5.test.mjs, the census,
// the rigged-rider check and extShots. Not in SCENARIO_NAMES (they are `trick` windows), so J1 to J16's own sets and the
// fixtures stay as they were.
import { SCENARIOS, FLOW_TAKEOFF } from './jank.mjs';

const flickAt = (ta, at, dir) => (ta >= at && ta < at + 1 / 119 ? dir : null);
const once = (st, k, c) => { if (c && !st[k]) { st[k] = true; return true; } return false; };
/** the line's longest air (BFS1, 2.2 s), the steer (0.5) held from 16.5 s until the rider leaves the lip: e (toe +,
 * heel -), and the same ridden switch */
const lean = (steer, sw = false) => ({ trick: true, ground: { at: 16.5, dur: 4.0, sw,
  steer: (t, r, st) => { if (r.mode === 'AIR') st.air = true; return r.mode === 'RIDE' && !st.air ? steer : null; } } });
/** the flow line's long air landed with the board turned off its line (the rotation error put on 0.4 s before touchdown,
 * as jank.mjs flowLandSketchy): yaw: the sim's, so - lands turned left (yawOff +) */
const offLine = (yaw) => ({ trick: true, ground: { at: 16.3, dur: 4.6, steer: () => null,
  input: (t, r, st) => { if (once(st, 'x', r.mode === 'AIR' && r.time >= FLOW_TAKEOFF + 1.45)) r.tricks.state.yaw += yaw; return {}; } } });

Object.assign(SCENARIOS, {
  // x.air on its own, then (a spin flicked late) x.prepDir: the combined row of 10.2
  xAirLong: { trick: true, from: 'BFS1', script: (ta) => ({ flick: flickAt(ta, 0.6, 'left') }) },
  // x.air.lean: a held toe / heel carve into the lip, and the toe one ridden switch
  xAirLean: lean(0.5),
  xAirLeanHeel: lean(-0.5),
  xAirLeanSwitch: lean(0.5, true),
  // x.prepDir: a spin under 540 (a 360 flicked late), a spin of 540 (spinClean is 540), a frontflip
  xPrepSpin360: { trick: true, from: 'BFS1', script: (ta) => ({ flick: flickAt(ta, 0.9, 'right') }) },
  xPrepSpin540: { trick: true, from: 'BFS1', script: (ta) => ({ flick: flickAt(ta, 0.05, 'right') }) },
  xPrepFront: { trick: true, from: 'BFS1', script: (ta) => ({ flick: flickAt(ta, 0.05, 'down') }) },
  // x.prepDir on the line's earlier long air (WRC, 1.86 s): there slice 4's `prep` can show main after a trick (on BFS1
  // its no-repeat rule always gives prep.spot after a trick), so the census' scripted runs pick x.prepDir naturally.
  // A 360 (.spin), a 540 from two flicks (.twist), a frontflip and a backflip (.flip)
  xPrepWrcSpin: { trick: true, from: 'WRC', script: (ta) => ({ flick: flickAt(ta, 0.05, 'left') }) },
  xPrepWrcTwist: { trick: true, from: 'WRC', script: (ta) => ({ flick: flickAt(ta, 0.05, 'left') || flickAt(ta, 0.35, 'left') }) },
  xPrepWrcFront: { trick: true, from: 'WRC', script: (ta) => ({ flick: flickAt(ta, 0.05, 'down') }) },
  xPrepWrcBack: { trick: true, from: 'WRC', script: (ta) => ({ flick: flickAt(ta, 0.05, 'up') }) },
  // x.landDeep: landed turned off its line, left and right (SKETCHY), and a STOMP landed 0.4 rad off its line
  xLandOffDeep: offLine(-0.9),
  xLandOffDeepR: offLine(0.9),
  xLandOffStomp: { trick: true, ground: { at: 16.3, dur: 4.6, steer: () => null, input: (t, r, st) => {
    if (once(st, 'x', r.mode === 'AIR' && r.time >= FLOW_TAKEOFF + 1.45)) r.tricks.state.yaw -= 0.4;
    return { land: once(st, 'l', r.time >= FLOW_TAKEOFF + 2.2) };
  } } },
});
