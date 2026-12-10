// Animation port, batch B1b (/mnt/project-files/animation-port/PLAN_REV.md section 7): the scenarios its tweak sides are
// judged on, added to tests/jank.mjs SCENARIOS (as tests/poseVariants.test.mjs does). Imported by
// tests/animPortB1b.test.mjs and by tools/variants/census.mjs, rigged-check.mjs and extShots.mjs.
import { SCENARIOS, FLOW_TAKEOFF } from './jank.mjs';

// calm airs on the first Sister's long air (BFS1, 2.27 s), the grab held from 0.3 s to the landing: the tweak is in by
// about 0.95 s and out by the wind-out 0.42 s before touchdown (air >= 1.4 s, PLAN_REV.md B1b)
const held = (g) => ({ trick: true, from: 'BFS1', script: (ta) => ({ hold: ta > 0.3, grab: g }) });
// vTailTap as tests/poseVariants.test.mjs defines it (a tail grab held from 1.0 s), for the tools that load only this file
SCENARIOS.vTailTap ??= { trick: true, from: 'BFS1', script: (ta) => ({ hold: ta > 1.0, grab: 'tail' }) };
Object.assign(SCENARIOS, {
  xTweakMute: held('mute'), xTweakMelon: held('melon'), xTweakCrail: held('crail'),
  xTweakStale: held('stalefish'), xTweakNose: held('nose'), xTweakSeatbelt: held('seatbelt'),
});
// the side: a ±0.6 carve held into the first Sister's lip, then an Indy (or a method) held from 0.3 s of the air, regular
// and riding switch (the take-off edge is the carve's own edge, with no switch flip: PLAN_REV.md 3.4)
const carveInto = (steer, grab, sw = false, at = AT) => ({ trick: true, ground: { at, dur: 4.4, ...(sw ? { sw: true } : {}),
  steer: (t, r, st) => (r.mode === 'RIDE' && !st.air ? steer : null),
  input: (t, r, st) => { if (r.mode === 'AIR' && st.air == null) st.air = r.time; return st.air != null && r.mode === 'AIR' && r.time > st.air + 0.3 ? { hold: true, grab } : {}; } } });
const STEER = 0.6;
const AT = 16.5; // (s of ride time: 0.34 s before the first Sister's lip, so the held carve does not move the line off it)
Object.assign(SCENARIOS, {
  xTweakIndyToe: carveInto(STEER, 'indy'), xTweakIndyHeel: carveInto(-STEER, 'indy'),
  xTweakIndyToeSw: carveInto(STEER, 'indy', true), xTweakIndyHeelSw: carveInto(-STEER, 'indy', true),
});
// a run of airs down the main line from the first Sister, the grab held from 0.3 s of every air (several picks of the
// move in one run: the Crail's and Seatbelt's grabs are rare enough that one air per seed leaves some of their ids unpicked)
const runOf = (grab) => ({ trick: true, ground: { at: 16.3, dur: 24, steer: () => null,
  input: (t, r, st) => { if (r.mode !== 'AIR') { st.air = null; return {}; } if (st.air == null) st.air = r.time; return r.time > st.air + 0.3 ? { hold: true, grab } : {}; } } });
Object.assign(SCENARIOS, { xTweakRunCrail: runOf('crail'), xTweakRunSeatbelt: runOf('seatbelt') });
