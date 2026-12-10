// Animation port, batch B1a (/mnt/project-files/animation-port/PLAN_REV.md section 7, B1a): Shredders' grab leans
// (<c>left / <c>right, 20 clips) and grab reach-ins (<c>prepare, 10 clips) as EXT moves over the grab's main hold.
// Read the conventions and the hook API in ./registry.js first.
//
//   x.lean.<g>   subs x.<g>.leanToe / x.<g>.leanHeel (weight 1 each, main 0.5). Picked at the grab latch (X.grabNew) when
//                the air is calm (rate < 400, no spin, no flip), the air is >= 0.8 s and the grab's slice-3 pick has no
//                pose.hold of its own (PLAN_REV section 5). Side: X.takeoffEdge >= 0.15 -> the toe sub only, <= -0.15 ->
//                the heel sub only, else both fit (seeded). Shown as the fitted delta (shredClipFit_b1a.js: the clip's end
//                less <c>@0.33, fitted with the grab hand on its grip, less GRAB_BODY[g].hold) added by
//                on x vIn x vOut x extFit x (1 - tw): out as the tweak comes in, and out before the main wind-out.
//   x.reach.<g>  sub x.<g>.prepare (weight 1, main 1; none for indy, method, mute and stalefish: DROPPED). Picked at the latch when the air is >= 0.9 s and slice 4's `reach`
//                showed main. Its 3 frames (<c>prepare at 0, len/2, len, less <c>@0) play over phase clamp(grabT / 0.3),
//                by 1 - smooth01((reach - 0.6) / 0.4) (gone once the hand is on), times the fit's leg scale.
//
// Which clip of a pair is the toe sub was MEASURED, not read from the name (registry.js: Toe/heel): the fitted pose's
// head moved toward +X (the toes) against the grab's hold, by tools/shredders/fit_ext.mjs's own solver (the larger of
// the two is toe). Where the pair is within 2 cm of each other (indy, mute, melon, crail) the side is nominal; tail and
// stalefish differ the right way but under 2 cm / 0.05 rad as shown (tests/animPortB1a.test.mjs).
//   grab       toe clip        heel clip       head x of toe / heel (cm, against the hold)
//   indy       indyleft        indyright       -0.2 / -0.8   (Shredders' two clips are the same pose, within 1 cm)
//   method     methodleft      methodright     14.3 / 2.1
//   tail       tailgrabright   tailgrableft     2.4 / -0.6   (tailgrableft keeps 45% of its turn: cut)
//   mute       muteleft        muteright        0.3 / 0.1
//   stalefish  stalefishright  stalefishleft    8.0 / 4.5
//   japan      japanleft       japanright      -7.1 / -12.8
//   melon      melonright      melonleft        0.5 / -0.1
//   nose       nosegrabright   nosegrableft     2.1 / -18.9  (nosegrableft dropped: DROPPED below; the heel edge shows main)
//   crail      crailright      crailleft       -1.0 / -1.3
//   seatbelt   seatbeltleft    seatbeltright   -0.6 / -3.3
//
// No allocation per frame: one state object per animator (a WeakMap on X, made on its first grab), the sampler's scratch.
import { DATA } from '../shredClipData_b1a.js';
import { FIT } from '../shredClipFit_b1a.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth01 = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
/** smooth01's inverse on [0, 1] */
const unsmooth = (y) => (y <= 0 ? 0 : y >= 1 ? 1 : 0.5 - Math.sin(Math.asin(1 - 2 * y) / 3));
const V_IN = 0.25; // (variants.js V_IN: the grab facts' vIn ramp, read back below for the reach)

/** the grab key (poses.js GRABS) -> the Shredders clip family */
export const CLIP = { indy: 'indy', method: 'method', tail: 'tailgrab', mute: 'mute', stalefish: 'stalefish', japan: 'japan', melon: 'melon', nose: 'nosegrab', crail: 'crail', seatbelt: 'seatbelt' };
/** the measured toe side of each pair (header table): the suffix of the toe clip */
export const TOE = { indy: 'left', method: 'left', tail: 'right', mute: 'left', stalefish: 'right', japan: 'left', melon: 'right', nose: 'right', crail: 'right', seatbelt: 'left' };
/** the take-off edge past which only that side's lean fits */
export const EDGE = 0.15;
/** the lean and reach pick conditions (PLAN_REV B1a) */
export const LEAN_AIR = 0.8, REACH_AIR = 0.9, CALM_RATE = 400, REACH_T = 0.3;
const other = (s) => (s === 'left' ? 'right' : 'left');
const toeIs = (g) => TOE[g], heelIs = (g) => other(TOE[g]);

/** [ours] scales on top of the data (PLAN_REV 7: scales allowed, each documented; none below 0.5): the least that keeps
 * T8 (the grab hand within 3 cm of its grip wherever main's is) in tests/animPortB1a.test.mjs's forced runs, or the
 * rigged-rider check (PLAN_REV 6.11).
 *   x.nose.leanToe   0.8: at 1 the hand leaves the grip by 3.2 cm for two frames as the nose's tweak comes in
 *   x.method.leanHeel 0.8: at 1 the rigged riders' feet leave the toy's by 2.0 to 2.4 cm more than main's
 *                    (tools/variants/rigged-check.mjs on dane, freya, mia; at 0.8: 1.7 to 1.9)
 *   x.crail.prepare  0.8: at 1 the hand reaches the grip 2.9 cm later than main's
 *   x.nose.prepare   0.8 of fit_ext's 0.2: at 1 x 0.2 the hand reaches 0.1 cm late */
export const OURS = { 'x.nose.leanToe': 0.8, 'x.method.leanHeel': 0.8, 'x.crail.prepare': 0.8, 'x.nose.prepare': 0.8 };
/** clips of the plan's 30 that failed their checks and could not be kept by a scale of 0.5 or more (not shipped):
 *   nosegrableft      T8: the hand 3.3 cm off its grip as the tweak comes in, and further off at every scale under 1
 *   indyprepare       T8: the hand reaches the grip 3.7 cm late; it needs 0.1 of the clip (0.2 leaves 0.2 cm over)
 *   stalefishprepare  J16 8.1 (main 5.8) and T8 7.5 cm late; it needs 0.2 of the clip
 *   methodprepare     variants-on rows (animPort-rows.json): cork1440's J6 at 30 fps 10.87 -> 13.10 (a method latched in
 *                     the cork, vseed 1); 11.14 at 0.5 of the clip, still over the 2% the rows allow
 *   muteprepare       variants-on rows: J46's short-air board rise 10.24 -> 8.47 cm (tapGrabShortOnly, vseeds 3, 4: the
 *                     clip starts the board 38 cm low, against the pull to the hand); 9.24 at 0.5 */
export const DROPPED = { nosegrableft: 'T8', indyprepare: 'T8', stalefishprepare: 'J16, T8', methodprepare: 'rows J6', muteprepare: 'rows J46' };
const CUT = 0.5; // (fit_ext.mjs CUT: under it a record does not count as visible)

const moves = {};
for (const g of Object.keys(CLIP)) {
  const c = CLIP[g], sc = `xLean${g[0].toUpperCase()}${g.slice(1)}`; // (tests/animPortB1a.scenarios.mjs)
  const lean = (side, s) => {
    const key = `x.${g}.lean.${s}`, F = FIT[key], id = `x.${g}.lean${side}`, k = OURS[id] ?? 1;
    if (!F) return null;
    return { id, weight: 1, scale: k, when: { edge: side === 'Toe' ? ['toe', 'mid'] : ['heel', 'mid'] }, clips: [c + s], data: key,
      cut: !!F.cut || k < CUT, check: [side === 'Toe' ? sc : `${sc}Heel`], shot: { scenario: side === 'Toe' ? sc : `${sc}Heel` },
      src: `${DATA[key].src} less ${DATA[key].ref}, fitted (turn kept ${Math.round(F.w * 100)}%)${k !== 1 ? `, x ${k} [ours]` : ''}` };
  };
  const subs = [lean('Toe', toeIs(g)), lean('Heel', heelIs(g))].filter(Boolean);
  if (subs.length) moves[`x.lean.${g}`] = { main: `x.lean.${g}.main`, mainWeight: 0.5, over: [`grab.${g}`], subs };
  const pk = `x.${g}.prepare`, PF = FIT[pk];
  if (!PF) continue;
  const k = OURS[pk] ?? 1, sk = +(PF.scale * k).toFixed(3);
  moves[`x.reach.${g}`] = { main: `x.reach.${g}.main`, mainWeight: 1, over: ['reach'],
    subs: [{ id: pk, weight: 1, clips: [c + 'prepare'], data: pk, scale: sk, cut: !!PF.cut || sk < CUT, check: [sc], shot: { scenario: sc },
      src: `${DATA[pk].src} less ${DATA[pk].ref}, x ${PF.scale} (fit_ext's leg scale)${k !== 1 ? ` x ${k} [ours]` : ''}` }] };
}

// the grab moves' slice-3 subs without a pose.hold of their own (their pick lets a lean in; PLAN_REV section 5). Listed,
// not read from variants.js LIB: variants.js imports this module through the registry, so importing it back would make a
// cycle that fails whenever registry.js is the first module loaded (tools/variants/extShots.mjs). tests/animPortB1a.test.mjs
// checks this list against LIB.
export const NO_HOLD = {
  indy: [], method: ['method.back', 'method.flat'], tail: ['tail.bone', 'tail.quick'], mute: ['mute.across', 'mute.crank', 'mute.tuck'],
  stalefish: ['stale.up', 'stale.down', 'stale.tuck'], japan: ['japan.in', 'japan.out'], melon: [], nose: ['nose.tw1', 'nose.tw2'],
  crail: ['crail.tw1', 'crail.tw2'], seatbelt: ['seatbelt.tw1', 'seatbelt.tw2', 'seatbelt.tuck'],
};
const compatOf = (g) => NO_HOLD[g];

const ST = new WeakMap();
const stateOf = (X) => { let S = ST.get(X); if (!S) { S = { g: null, lean: null, leanScale: 1, reach: null, scale: 0, leanId: null, reachId: null }; ST.set(X, S); } return S; };
const ctx = { edge: 'mid', air: 0 };

function grab(dt, s, tr, X) {
  const g = X.held;
  if (!CLIP[g]) return;
  const S = stateOf(X);
  if (X.grabNew || S.g !== g) {
    S.g = g; S.lean = null; S.reach = null; S.leanId = null; S.reachId = null;
    const act = tr.active, calm = Math.abs(s.tp ? s.tp.omega || 0 : 0) < CALM_RATE && act !== 'spin' && act !== 'flip' && act !== 'cork' && act !== 'rodeo';
    const e = X.takeoffEdge;
    ctx.edge = e >= EDGE ? 'toe' : e <= -EDGE ? 'heel' : 'mid'; ctx.air = X.airTotal;
    if (calm && X.airTotal >= LEAN_AIR && X.ownMain(`grab.${g}`, compatOf(g))) {
      const v = X.pick(`x.lean.${g}`, ctx);
      if (v) { S.lean = FIT[v.data].frames[0].delta; S.leanScale = v.scale; S.leanId = v.id; }
    }
    if (X.airTotal >= REACH_AIR && X.ownMain('reach')) {
      const v = X.pick(`x.reach.${g}`, ctx);
      if (v) { S.reach = DATA[v.data]; S.scale = v.scale; S.reachId = v.id; }
    }
  }
  if (S.lean) {
    const w = (X.grabOn ? 1 : 0.6) * X.vIn * X.vOut * X.extFit * (1 - X.tw);
    if (w > 0) { X.addP(S.lean, w * S.leanScale); X.extGrabOn = true; }
    X.shown(S.leanId, w);
  }
  if (S.reach) {
    // the reach (ch.x.reach) read back from X.vIn = smooth01(grabT / V_IN) x smooth01((reach - 0.5) / 0.5)
    const a = smooth01(X.grabT / V_IN), b = a > 1e-3 ? X.vIn / a : 0, reach = b > 0 ? 0.5 + 0.5 * unsmooth(b) : 0;
    const w = X.grabOn ? (1 - smooth01((reach - 0.6) / 0.4)) * X.gOut : 0;
    if (w > 0) X.addP(X.sample(S.reach, clamp(X.grabT / REACH_T, 0, 1)), w * S.scale);
    X.shown(S.reachId, w);
  }
}

export default { moves, hooks: { grab } };
