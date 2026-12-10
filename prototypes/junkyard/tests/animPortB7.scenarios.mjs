// The animation port, batch B7 (/mnt/project-files/animation-port/PLAN_REV.md section 7, B7): the scenarios its ride
// idles and emotes are tested, censused, rigged-checked and shot on. Assigned into tests/jank.mjs SCENARIOS (ground
// windows; `b7: true`), so tests/jank.mjs's own name lists (computed at its import) do not change.
//
//   xCruise   8 s straight on open snow off the main line (spawn x 35, z 40, heading 0; no autopilot), the finger held at a
//             light 0.08 steer. (With no finger at all the flow layer's idle S arcs, src/render/flowMotion.js, run on open
//             snow and carve the board past calmFor's depth limit (k 0.1) every half arc, so calmFor never reaches 1.5 s:
//             see xCruiseFree. A finger steer over FLOW_MOTION.STEER_MAX (0.06) holds the arcs off; 0.08 carves k 0.08.)
//             calmFor reaches 1.5 s (x.rideIdle) and 6 s (x.emote talk) in it.
//   xCruiseFree the same with no finger: the idle arcs (nothing of B7's fires; the census row's honest reason)
//   xCruiseSwitch, xCruiseSteer  xCruise ridden switch; xCruise with a 0.8 steer inside the idle (xCruiseSteer) and inside talk
//             (xCruiseTalkSteer)
//   xCruiseLong two calm stretches in one run (two x.rideIdle picks)
//   xGoodRow  the main line with the autopilot from the spawn, every landing tapped in the circle (0.06 s before touchdown,
//             as the typical bot does): good rows (PERFECT / STOMPED) in a row, so x.emote's laugh / greet
//   xSpot     xCruise with a spot found (the game's `celebrate` event) at 1.0 s: x.emote's greet
import { SCENARIOS } from './jank.mjs';

const once = (st, k, c) => !!c && !st[k] && (st[k] = true);
export const CRUISE = { at: 0.2, spawn: { x: 35, z: 40, heading: 0 }, line: null };
export const CRUISE_STEER = 0.08;
Object.assign(SCENARIOS, {
  xCruise: { b7: true, ground: { ...CRUISE, dur: 8, steer: () => CRUISE_STEER } },
  xCruiseFree: { b7: true, ground: { ...CRUISE, dur: 8, steer: () => 0 } },
  // xCruise ridden switch (the data stay in the board frame: no flip, PLAN_REV 3.4)
  xCruiseSwitch: { b7: true, ground: { ...CRUISE, dur: 8, steer: () => CRUISE_STEER, sw: true } },
  // xCruise with a steer of 0.8 from 2.0 s (inside the idle that starts at 1.5 s); from 6.6 s (inside talk, from 6 s)
  xCruiseSteer: { b7: true, ground: { ...CRUISE, dur: 3.5, steer: (t) => (t >= 2.0 && t < 2.6 ? 0.8 : CRUISE_STEER) } },
  xCruiseTalkSteer: { b7: true, ground: { ...CRUISE, dur: 7.5, steer: (t) => (t >= 6.6 ? 0.8 : CRUISE_STEER) } },
  // 13.5 s of open snow (spawn x 30, z 0), the light finger, a 0.8 steer at 9.0-9.4 s: two calm stretches, so x.rideIdle is
  // picked twice in one run (the second pick rolls the picker's next number: the census's natural picks reach every sub)
  xCruiseLong: { b7: true, ground: { at: 0.2, spawn: { x: 30, z: 0, heading: 0 }, line: null, dur: 13.5, steer: (t) => (t >= 9.0 && t < 9.4 ? 0.8 : CRUISE_STEER) } },
  xGoodRow: { b7: true, ground: { at: 0.2, dur: 14, steer: () => null, input: (t, r, st) => {
    if (r.mode !== 'AIR') { st.tapped = false; return {}; }
    const lv = r.landView ? r.landView() : null, left = lv ? lv.left : 9;
    return { land: once(st, 'tapped', left <= 0.06) };
  } } },
  xSpot: { b7: true, ground: { ...CRUISE, dur: 3, steer: () => CRUISE_STEER, input: (t, r, st) => {
    if (once(st, 'spot', t >= 1.0)) r.events.push({ type: 'celebrate' }); // (as game.js: anim.event({ type: 'celebrate' }) on a spot)
    return {};
  } } },
});
export const B7_NAMES = Object.keys(SCENARIOS).filter((n) => SCENARIOS[n].b7);
