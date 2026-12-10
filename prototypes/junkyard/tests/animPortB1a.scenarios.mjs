// Animation port, batch B1a (/mnt/project-files/animation-port/PLAN_REV.md section 7, B1a): its scenarios, assigned into
// tests/jank.mjs SCENARIOS (as tests/poseVariants.test.mjs does). Loaded by tests/animPortB1a.test.mjs and by the B0 tools
// (census.mjs, rigged-check.mjs, extShots.mjs).
//
// xLean<G>: the BFS1 kicker (a 2.27 s calm air) ridden in on a held carve (steer +0.6 from 0.35 s before the lip: the toe
// edge), then grab <g> held from 0.3 s into the air to the landing. xLean<G>Heel: the same on the heel edge (steer -0.6).
// xLeanIndySwitch / xLeanIndySwitchHeel: xLeanIndy ridden switch. They are ground windows (tests/jank.mjs `ground`), so the
// steer before the lip is scripted; the window runs from 0.6 s before the lip to 0.8 s after the landing.
import { SCENARIOS } from './jank.mjs';

/** the grabs of B1a, as the scenario names spell them */
export const B1A_GRABS = { indy: 'Indy', method: 'Method', tail: 'Tail', mute: 'Mute', stalefish: 'Stalefish', japan: 'Japan', melon: 'Melon', nose: 'Nose', crail: 'Crail', seatbelt: 'Seatbelt' };
/** BFS1's lip in ride time (s) on the main line, and the window's start and length */
export const LIP_AT = 16.89, CARVE_FOR = 0.35, WINDOW = 0.6 + 2.3 + 0.8 + 0.4;

/** a carve of `steer` held into the lip, then grab g held from `hold` s into the air */
export function leanScenario(g, steer, { sw = false, hold = 0.3 } = {}) {
  return {
    ground: {
      at: LIP_AT - CARVE_FOR, dur: WINDOW, sw,
      steer: (t, r, st) => (r.mode === 'AIR' || st.t0 != null ? null : steer),
      input: (t, r, st) => {
        if (r.mode === 'AIR' && st.t0 == null) st.t0 = r.time;
        if (st.t0 == null || r.mode !== 'AIR') return {};
        return { hold: r.time - st.t0 > hold, grab: g };
      },
    },
  };
}

for (const [g, G] of Object.entries(B1A_GRABS)) {
  SCENARIOS[`xLean${G}`] = leanScenario(g, 0.6);
  SCENARIOS[`xLean${G}Heel`] = leanScenario(g, -0.6);
}
SCENARIOS.xLeanIndySwitch = leanScenario('indy', 0.6, { sw: true });
SCENARIOS.xLeanIndySwitchHeel = leanScenario('indy', -0.6, { sw: true });
