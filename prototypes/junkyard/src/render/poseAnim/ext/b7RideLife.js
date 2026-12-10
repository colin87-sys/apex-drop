// Animation port, batch B7 (/mnt/project-files/animation-port/PLAN_REV.md section 7, B7): ride arm idles and ride emotes.
// Read the conventions and the hook API in ./registry.js first.
//
// Data: shredClipData_b7.js (tools/shredders/spec_b7.json), frame `board`, channels hands, twist, bend, lean and side only
// (no legs, no head: the feet stay on the bindings and the head-look is untouched), each a delta against `ridingidle` @0,
// added with X.addP (board / stance frame: no switch flip, PLAN_REV 3.4).
//
// x.rideIdle  picked when X.calmFor reaches IDLE_AT (1.5 s). Plays IDLE_DUR (1.0-2.5 s) rounded to whole loops of the sub's
//             period, in IN (0.3 s), out OUT (0.3 s). Cooldown IDLE_COOL (5 s) from the end of one shown.
// x.emote     .laugh / .greet 1/1 (main 1) ROW_WAIT (0.3 s) after a landing that makes X.goodRow >= 2, if the ride stays calm
//             for that 0.3 s; .greet on `celebrate` (a spot found); .talk when X.calmFor reaches TALK_AT (6 s). Cooldown
//             EMOTE_COOL (15 s) from the end of one shown. No `finish` trigger (PLAN_REV B7).
// Both end over CUT (0.15 s) on a steer >= 0.3, the carve (X.carveK >= 0.1), a speed check, a pump, a slash, a take-off, a
// landing or a rail; a pop zone (s.zone) gives weight 0 at once. An emote ends an idle (the emote is shown).
//
// State is per animator (a WeakMap on X, one object made when an animator first calls in); nothing is allocated per frame.
import { DATA } from '../shredClipData_b7.js';
import { sample } from './clipSample.js';

/** s: the idle's trigger (calmFor), play length range, fade in / out, cooldown (PLAN_REV B7) */
const IDLE_AT = 1.5, IDLE_DUR = [1.0, 2.5], IN = 0.3, OUT = 0.3, IDLE_COOL = 5;
/** s: talk's trigger (calmFor), the wait after a good row's landing, how long a spot's greet may wait for a calm snow, cooldown */
const TALK_AT = 6, ROW_WAIT = 0.3, SPOT_WAIT = 1.5, EMOTE_COOL = 15;
/** s: the cut-short fade; the steer and carve depth that end a layer (calmFor's own limits, index.js) */
const CUT = 0.15, STEER_END = 0.3, CARVE_END = 0.1;
/** s: a gap in the ride hook longer than this (air, a rail, a press) clears the layer */
const GAP = 0.1;

const sub = (id, weight, clip, rec, play, more = {}) => ({ id, weight, clips: [clip], rec, ...play, src: `${clip} [data]`, ...more });
// periods [ours]: Shredders' ride-arm clips are 0.17 to 0.83 s blends; looped at their own length the arms would whirl, so each
// loop is played over `period` s (updown, a one-way clip, ping-pongs over it). Emotes play at their own length times `slow`.
const IDLE_SHOT = { check: ['xCruise'], shot: { scenario: 'xCruise', phases: [2.6] } };
const MOVES = {
  'x.rideIdle': {
    main: 'x.ride.main', mainWeight: 1, over: [],
    subs: [
      sub('x.ride.rot', 1, 'ridearmsrotation', DATA['x.ride.rot'], { period: 1.0 }, IDLE_SHOT),
      sub('x.ride.updown', 1, 'ridearmsupdown', DATA['x.ride.updown'], { period: 1.0, pingpong: true }, IDLE_SHOT),
      sub('x.ride.relax', 2, 'armrelax', DATA['x.ride.relax'], { period: 1.25 }, IDLE_SHOT),
      sub('x.ride.leftrot', 1, 'armleftrot', DATA['x.ride.leftrot'], { period: 1.0 }, IDLE_SHOT),
      // (armrightrot is armleftrot's twin in Shredders' data: played as-is, PLAN_REV 4.3)
      sub('x.ride.rightrot', 1, 'armrightrot', DATA['x.ride.rightrot'], { period: 1.0 }, IDLE_SHOT),
    ],
  },
  'x.emote': {
    main: 'x.emote.main', mainWeight: 1, over: [],
    subs: [
      sub('x.emote.laugh', 1, 'remo_laugh', DATA['x.emote.laugh'], { len: 0.667, slow: 1.5 }, { when: { trig: ['row'] }, check: ['xGoodRow'], shot: { scenario: 'xGoodRow', phases: ['land'] } }),
      sub('x.emote.greet', 1, 'remo_greet', DATA['x.emote.greet'], { len: 0.5, slow: 1.5 }, { when: { trig: ['row', 'spot'] }, check: ['xSpot'], shot: { scenario: 'xSpot', phases: [1.3] } }),
      sub('x.emote.talk', 1, 'remo_talk', DATA['x.emote.talk'], { len: 1.667, slow: 1 }, { when: { trig: ['calm'] }, check: ['xCruise'], shot: { scenario: 'xCruise', phases: [6.8] } }),
    ],
  },
};
// the pick contexts (made once)
const CTX_IDLE = {}, CTX_ROW = { trig: 'row' }, CTX_SPOT = { trig: 'spot' }, CTX_CALM = { trig: 'calm' };

const ST = new WeakMap();
const stateOf = (X) => {
  let S = ST.get(X);
  if (!S) {
    S = { v: null, t: 0, dur: 0, w: 0, cut: -1, w0: 0, emote: false, idleCool: 0, emoteCool: 0, lastCalm: 0, lastT: -9,
      row: -1, spot: -1, rowGood: 0, rnd: 0x9e3779b9 };
    ST.set(X, S);
  }
  return S;
};
/** a small LCG per animator: the idle's play length (deterministic per run) */
const rand = (S) => ((S.rnd = (Math.imul(S.rnd, 1664525) + 1013904223) >>> 0) / 4294967296);

/** the layer off; the cooldown of what was shown starts here */
const stop = (S) => { if (S.v) { if (S.emote) S.emoteCool = EMOTE_COOL; else S.idleCool = IDLE_COOL; } S.v = null; S.w = 0; S.cut = -1; };
const cut = (S) => { if (S.v && S.cut < 0) { S.cut = 0; S.w0 = S.w; } };
/** start sub v (a pick's result) and its play length (an emote ends an idle that is on) */
function start(S, v, emote) {
  stop(S);
  S.v = v; S.t = 0; S.cut = -1; S.w = 0; S.emote = emote;
  if (emote) S.dur = v.len * v.slow;
  else { const d = IDLE_DUR[0] + (IDLE_DUR[1] - IDLE_DUR[0]) * rand(S); S.dur = Math.max(1, Math.round(d / v.period)) * v.period; }
}
/** the layer's phase on its record at play time t */
function phaseOf(v, t) {
  if (v.len) return t / (v.len * v.slow);
  const u = t / v.period;
  return v.pingpong ? 1 - Math.abs(1 - 2 * (u - Math.floor(u))) : u;
}
const smooth01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** ride(dt, s, X): on the snow, after the carve and the pump */
function ride(dt, s, X) {
  const S = stateOf(X);
  if (X.time - S.lastT > GAP + dt) { stop(S); S.lastCalm = 0; } // (a gap: air, a rail or a press came between)
  S.lastT = X.time;
  if (S.idleCool > 0) S.idleCool -= dt;
  if (S.emoteCool > 0) S.emoteCool -= dt;
  const zone = !!(s.zone || (s.set && s.set.zone));
  const busy = zone || Math.abs(s.steer || 0) >= STEER_END || X.carveK >= CARVE_END || !!s.speedCheck;
  // a pop zone: nothing, at once; anything else that ends the calm ride: out over CUT
  if (zone) { stop(S); S.row = -1; }
  else if (busy) { cut(S); S.row = -1; }
  // the triggers
  const calm = X.calmFor, was = S.lastCalm; S.lastCalm = calm;
  if (!busy) {
    let v = null, emote = false, picked = false;
    if (S.row >= 0 && (S.row -= dt) < 0) { S.row = -1; if (S.emoteCool <= 0) { v = X.pick('x.emote', CTX_ROW); emote = true; picked = true; } }
    if (!picked && S.spot >= 0 && S.emoteCool <= 0 && X.landT > ROW_WAIT) { S.spot = -1; v = X.pick('x.emote', CTX_SPOT); emote = true; picked = true; }
    if (!picked && was < TALK_AT && calm >= TALK_AT && S.emoteCool <= 0 && !(S.v && S.emote)) { v = X.pick('x.emote', CTX_CALM); emote = true; picked = true; }
    if (!picked && was < IDLE_AT && calm >= IDLE_AT && S.idleCool <= 0 && !S.v) { v = X.pick('x.rideIdle', CTX_IDLE); picked = true; }
    if (v) start(S, v, emote);
  }
  if (S.spot >= 0) { S.spot -= dt; if (S.spot < 0) S.spot = -1; }
  if (!S.v) return;
  // the weight: in / out over the play, or the cut's fade from where it was
  S.t += dt;
  if (S.cut >= 0) { S.cut += dt; S.w = S.w0 * (1 - S.cut / CUT); }
  else S.w = S.emote ? 1 : smooth01(S.t / IN) * smooth01((S.dur - S.t) / OUT);
  if (S.w <= 0 || S.t >= S.dur) { stop(S); return; }
  X.addP(sample(S.v.rec, phaseOf(S.v, S.t)), S.w, 1);
  X.shown(S.v.id, S.w);
}

/** event(e, X): a good row's landing, a spot, and the events that end the layer */
function event(e, X) {
  const S = stateOf(X);
  switch (e.type) {
    case 'land': case 'stomp':
      if (e.rail) break;
      if (e.type === 'land') { cut(S); S.row = -1; }
      // (the land, or a late STOMP that makes the row)
      if (X.goodRow >= 2 && X.goodRow > S.rowGood) S.row = ROW_WAIT;
      S.rowGood = X.goodRow;
      break;
    case 'celebrate': S.spot = SPOT_WAIT; break;
    case 'pump': case 'slash': case 'takeoff': case 'grind': cut(S); S.row = -1; break;
    case 'respawn': stop(S); S.row = -1; S.spot = -1; S.rowGood = 0; S.idleCool = 0; S.emoteCool = 0; break;
    default: break;
  }
  if (e.type === 'takeoff' || e.type === 'respawn') S.rowGood = X.goodRow;
}

export default { moves: MOVES, hooks: { ride, event } };
