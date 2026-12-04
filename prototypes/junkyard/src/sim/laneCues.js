// Lane themes L4 (junkyard-proto/v2-lanes/FABLE-LANE-THEMES-PLAN.md, items H1 and H2): when the HUD names a split
// and a lane. Pure: no DOM, no three.js. The game feeds it the rider and the score's lane each frame and shows what
// it returns:
//   { type: 'split', sign }  the rider passed a split's lane sign (layout/themes.js SPLIT_SIGNS): show its ways
//   { type: 'lane', lane, theme, stakes }  the rider is in a lane, after the top split or on a lane switch
import { SPLIT_SIGNS, LANE_ROLES, LANE_WINDOW, STAKE_WORDS } from '../park/layout/themes.js';
import { SCENERY_BOXES } from '../park/layout.js';

const SIGN_AT = Object.fromEntries(SCENERY_BOXES.filter((b) => b.kind === 'lanesign').map((b) => [b.id, b.c]));
export const CUE = { SIGN_X: 40, LANE_FROM: 100, LANE_GAP: 4 }; // m across a sign; pz of the first lane banner; s

export function createLaneCues() {
  const st = { z: null, lane: null, shown: null, t: 0, lastLaneAt: -1e9, signs: new Set() };
  return {
    state: st,
    /** Start over (a restart or a lift to the summit). */
    reset() { st.z = null; st.lane = null; st.shown = null; st.lastLaneAt = -1e9; st.signs.clear(); },
    /** One frame: r { x, z, time }, lane: the score's lane. Returns the cues to show, in order. */
    step(r, lane) {
      const out = [];
      if (!Number.isFinite(r.z)) return out;
      const z0 = st.z ?? r.z;
      if (r.z < z0 - 50) { st.signs.clear(); st.shown = null; } // back at the top
      for (const s of SPLIT_SIGNS) {
        const at = SIGN_AT[s.sign];
        if (!at || st.signs.has(s.split)) continue;
        if (z0 < at[1] && r.z >= at[1] && Math.abs(r.x - at[0]) <= CUE.SIGN_X) { st.signs.add(s.split); out.push({ type: 'split', sign: s }); }
      }
      st.z = r.z;
      const inWindow = r.z >= CUE.LANE_FROM && r.z < LANE_WINDOW[1];
      if (lane && inWindow && lane !== st.shown && (r.time ?? 0) - st.lastLaneAt >= CUE.LANE_GAP) {
        st.shown = lane; st.lastLaneAt = r.time ?? 0;
        const theme = LANE_ROLES[lane];
        out.push({ type: 'lane', lane, theme, stakes: STAKE_WORDS[theme] });
      }
      st.lane = lane;
      return out;
    },
  };
}
