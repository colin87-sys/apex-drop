// Animation port, batch B1b (/mnt/project-files/animation-port/PLAN_REV.md section 7, B1b): the grab tweak's sides.
// Shredders plays <grab>tweakleft / <grab>tweakright (and the Crail's and Seatbelt's three tweaks) where we play one
// tweak; here, when a grab shows its main branch (slice 3 picked no sub-branch), one of them replaces the main tweak's
// target as the tweak comes in. Read the conventions and the hook API in ./registry.js first.
//
// Data: tools/shredders/spec_b1b.json -> gen_shredClips.py (shredClipData_b1b.js: each clip n:4, frame 'grab', a delta
// against <grab>tweak @0.33, the Crail's and Seatbelt's against their hold crail / seatbelt @0.33) -> fit_ext.mjs
// (shredClipFit_b1b.js: GRAB_BODY[g].tweak (.hold for Crail and Seatbelt) + the delta, fitted so the grab hand is on its
// grip and the legs stand). Only the fitted absolute poses are used here (FIT[clip].frames[i].abs).
//   [ours] the Melon's records are laid on the METHOD's tweak and fitted to the method's grip (spec grab 'method'):
//          our melon's main tweak turns into a method (CONTROLS.TWEAK_POSE_INTO, the grip moving there with the tweak),
//          so that is the target they replace.
//   [ours] each path's first frame (t = 0) is dropped: it is over 5 cm (largest joint or board-tip distance, solved) from
//          both the main tweak's start (the fitted hold) and its target, so the path runs over its other three frames
//          (tests/animPortB1b.test.mjs re-measures this and the toe / heel sides below).
//   [ours] the weight also carries X.vOut: every EXT air shape is out by the main wind-out (PLAN_REV.md 7, air timing).
//   [ours] `scale`, the layer's weight scaled down where the whole shape breaks a jank row forced through its scenario:
//          stalefish both sides x 0.6 (at 0.65 / 0.85 and over the left thigh's twist flips over in one frame, J3 41 to
//          54 deg: the main stalefish never reaches its grip, 17 cm short, and the fitted path pulls the hand onto it);
//          melontweakright x 0.8 (whole: J3 15.1 deg against the limit 15; x 0.9 14.2); the crail's and seatbelt's
//          tweaks x 0.8 (CLEAR below: whole, they clip the board into the free arm / deeper into the chest).
//
// Toe / heel (registry.js: measured, never from the name): the solved head and chest's mean X (+X = the toes) over the
// kept frames, against the main tweak target. Of a pair the one further toward +X is `toe`; a single clip is the side its
// sign gives. Measured (cm, head+chest mean): indy left -0.1 / right -0.9; method left 17.0 / right 3.5; tail right +1.1;
// mute right -7.7; stalefish left 6.5 / right 6.1; melon left 0.4 / right -4.2; nose right +1.5; crail tweakL (crailtweakleft)
// 2.1 / tweakR -0.7; seatbelt tweakL -4.5 / tweakR -3.8 (crailtweak and seatbelttweak, the base tweaks, fit either side).
//
// Trigger (PLAN_REV.md B1b): at the first frame the main tweak is in (X.tw > 0) of a grab whose slice-3 pick was its
// main branch (X.ownMain('grab.<g>')), in a calm air (rate < 400 deg/s, no spin, flip, cork or rodeo) of 1.3 s or more.
// Side by X.takeoffEdge: >= 0.15 the toe subs only, <= -0.15 the heel subs only, between both (seeded). Weights 1,
// mainWeight 0.5. Applied as the tweak's replacement target: X.mixP(path(phase), tw x gOut x vOut x extFit), phase
// (grabT - tweakAt) / 0.3, with X.extGrabOn set so the contact guard (extFit) takes it back if the hand leaves its grip.
import { FIT } from '../shredClipFit_b1b.js';

/** s: the path plays over the main tweak's own wind-in (index.js: tweakIn 0.3) */
export const PATH_T = 0.3;
/** the trigger's limits (PLAN_REV.md B1b) */
export const AIR_MIN = 1.3, RATE_MAX = 400, EDGE = 0.15;
/** the fit's least share of a frame's turn kept under which a record is `cut` (fit_ext.mjs CUT) */
export const CUT = 0.5;
/** the first frame dropped from every path (the 5 cm rule above; re-measured by the test) */
export const DROP_FIRST = { indytweakleft: true, indytweakright: true, methodtweakleft: true, methodtweakright: true, tailgrabtweakright: true,
  mutetweakright: true, stalefishtweakleft: true, stalefishtweakright: true, melontweakleft: true, melontweakright: true, nosegrabtweakright: true,
  crailtweak: true, crailtweakleft: true, crailtweakright: true, seatbelttweak: true, seatbelttweakleft: true, seatbelttweakright: true };

// [grab, [id, clip, side ('toe' | 'heel' | null: either), extra]]
const T = (id, clip, side, more = {}) => ({ id, clip, side, ...more }); // more: scale [ours] (see above)
/** [ours] the Crail's and Seatbelt's tweaks x 0.8: the board / body clipping check (tests/animPortPen.test.mjs, CLIPPING.md).
 * Whole, the crail tweaks put the free upper arm 5.9 cm into the deck (main's stays 37 cm clear) and hold it over 1 cm
 * for 0.6 s; the seatbelt tweaks take the tail 2.8 cm deeper into the chest than today's seatbelt already does (13.7
 * against 10.9 cm). At 0.85 the crail's still adds 15 frames over 1 cm, at 0.9 the seatbelt's +0.3 cm; at 0.8 neither
 * adds any depth over main (+0.07 cm) nor frames past main's + 4. */
const CLEAR = { scale: 0.8 };
export const SUBS = {
  indy: [T('x.indy.tweakToe', 'indytweakleft', 'toe'), T('x.indy.tweakHeel', 'indytweakright', 'heel')],
  method: [T('x.method.tweakToe', 'methodtweakleft', 'toe'), T('x.method.tweakHeel', 'methodtweakright', 'heel')],
  tail: [T('x.tail.tweakToe', 'tailgrabtweakright', 'toe')],
  mute: [T('x.mute.tweakHeel', 'mutetweakright', 'heel')],
  stalefish: [T('x.stalefish.tweakToe', 'stalefishtweakleft', 'toe', { scale: 0.6 }), T('x.stalefish.tweakHeel', 'stalefishtweakright', 'heel', { scale: 0.6 })],
  melon: [T('x.melon.tweakToe', 'melontweakleft', 'toe'), T('x.melon.tweakHeel', 'melontweakright', 'heel', { scale: 0.8 })],
  nose: [T('x.nose.tweakToe', 'nosegrabtweakright', 'toe')],
  crail: [T('x.crail.tweak', 'crailtweak', null, CLEAR), T('x.crail.tweakL', 'crailtweakleft', 'toe', CLEAR), T('x.crail.tweakR', 'crailtweakright', 'heel', CLEAR)],
  seatbelt: [T('x.seatbelt.tweak', 'seatbelttweak', null, CLEAR), T('x.seatbelt.tweakL', 'seatbelttweakleft', 'heel', CLEAR), T('x.seatbelt.tweakR', 'seatbelttweakright', 'toe', CLEAR)],
};
/** the scenarios each grab's subs are judged on (tests/animPortB1b.test.mjs, rigged-check `check`, extShots `shot`) */
export const SCEN = { indy: ['tapGrabIndy'], method: ['plainMethod'], tail: ['vTailTap'], mute: ['xTweakMute'], stalefish: ['xTweakStale'],
  melon: ['xTweakMelon'], nose: ['xTweakNose'], crail: ['xTweakCrail'], seatbelt: ['xTweakSeatbelt'] };

/** each clip's path: the fitted absolute poses of its kept frames (a one-shot record for X.sample) */
export const PATHS = {};
/** each clip's least turn kept over its kept frames, and whether that cuts it */
export const KEPT = {};
for (const subs of Object.values(SUBS)) for (const v of subs) {
  const F = FIT[v.clip]; if (!F) throw new Error(`b1b: no fit for ${v.clip}`);
  const fr = DROP_FIRST[v.clip] ? F.frames.slice(1) : F.frames;
  PATHS[v.clip] = { frames: fr.map((f) => f.abs), loop: false, delta: false, src: v.clip };
  const w = Math.min(...fr.map((f) => f.w));
  KEPT[v.clip] = { w, cut: w < CUT };
}

const when = (side) => (side === 'toe' ? { toe: true } : side === 'heel' ? { heel: true } : undefined);
const moves = {};
/** the move of each grab: x.tweakSide.<g> */
export const MOVE = {};
for (const [g, subs] of Object.entries(SUBS)) {
  const k = `x.tweakSide.${g}`;
  MOVE[g] = k;
  moves[k] = {
    main: `x.tweakSide.${g}.main`, mainWeight: 0.5, over: [`grab.${g}`, `x.lean.${g}`],
    subs: subs.map((v) => ({ id: v.id, weight: 1, ...(when(v.side) ? { when: when(v.side) } : {}), clips: [v.clip], side: v.side, scale: v.scale ?? 1, cut: KEPT[v.clip].cut,
      check: SCEN[g], shot: { scenario: SCEN[g][0], phases: ['tweak'] },
      src: `${v.clip} n:4 less its first frame, over ${g === 'melon' ? 'the method' : g}'s ${g === 'crail' || g === 'seatbelt' ? 'hold' : 'tweak'}, fitted (shredClipFit_b1b.js)` })),
  };
}
const CLIP_OF = {}, SCALE_OF = {};
for (const subs of Object.values(SUBS)) for (const v of subs) { CLIP_OF[v.id] = v.clip; SCALE_OF[v.id] = v.scale ?? 1; }

// one grab's state (module scratch: the hooks allocate nothing; one animator at a time owns it per frame, reset at
// each latch). A second animator (tests run several in one process) keeps its own by the X object it is given.
const ST = new WeakMap();
const stOf = (X) => { let s = ST.get(X); if (!s) { s = { decided: false, rec: null, id: null }; ST.set(X, s); } return s; };
const ctx = { toe: false, heel: false };

function grab(dt, s, tr, X) {
  const st = stOf(X);
  if (X.grabNew) { st.decided = false; st.rec = null; st.id = null; }
  if (!st.decided && X.tw > 0) {
    st.decided = true;
    const g = X.held, move = MOVE[g];
    const a = tr.active, rate = Math.abs(s.tp ? s.tp.omega || 0 : 0);
    if (move && X.grabOn && !X.inSpin && rate < RATE_MAX && !a && X.airTotal >= AIR_MIN && X.ownMain(`grab.${g}`)) {
      const e = X.takeoffEdge;
      ctx.toe = e > -EDGE; ctx.heel = e < EDGE;
      const v = X.pick(move, ctx);
      if (v) { st.id = v.id; st.rec = PATHS[CLIP_OF[v.id]]; st.k = SCALE_OF[v.id]; }
    }
  }
  if (!st.rec) return;
  const w = X.grabOn && !X.inSpin ? X.tw * X.gOut * X.vOut * X.extFit * st.k : 0;
  if (w <= 0) return;
  const ph = (X.grabT - X.tweakAt) / PATH_T;
  X.mixP(X.sample(st.rec, ph < 0 ? 0 : ph > 1 ? 1 : ph), w);
  X.extGrabOn = true;
  X.shown(st.id, w);
}

export default { moves, hooks: { grab } };
