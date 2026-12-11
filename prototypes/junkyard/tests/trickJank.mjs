// The trick, grab, take-off and landing rows (FABLE-TRICK-JUMP-LANDING-ANIMATION-PLAN 6.3, stage T0): J35 to J48. The
// per-frame measures the plan's section 1 tables read (head to travel, chest on the hips, hands under the shoulders, the
// board's height and tilt in body space, the hips above the board) come from a run kept with `keep` (the pose, the
// pivot), and the rows are measured on the TRICK_NAMES scenarios of tests/jank.mjs. Each row belongs to the stage that makes it
// hard (TRICK_METRICS[].stage: T2 the head, T3 the landing, T4 the rotation, T5 the grabs, T6 the take-off); a later stage's
// row is measured and shown as a todo, so "today's" numbers are in the diagnostics. J45, J47, J48 and J50 need the layer
// itself and are measured from the stage that builds it.
import { runScenario } from './jank.mjs';
import { riderWorld, qmul, qrot } from '../src/vendor/apex/ik.js';
import { Pose } from '../src/vendor/apex/pose.js';
import { createRiderAnim } from '../src/render/riderAnim.js';
import { TRICKLAYER } from '../src/config.js';

const DEG = 180 / Math.PI;
const L = createRiderAnim().pose.L;
const P = new Pose(L);
const p = [0, 0, 0], q = [0, 0, 0, 1], v = [0, 0, 0];
const wrap = (a) => { while (a > 180) a -= 360; while (a < -180) a += 360; return a; };
const yawOf = (qq) => { qrot(qq, [0, 0, -1], v); return Math.atan2(v[0], -v[2]) * DEG; }; // 0 = facing the nose (-Z), + toward +X (toes)

const CACHE = new Map();
/**
 * A scenario's frames with the trick measures added (cm and degrees): `hip` the hips above the board (m), `spine` from vertical,
 * `chestTwist` chest on the hips, `headTwist` head on the chest, `headTravelYaw` / `headElev` where the head faces against the
 * travel, `chestTravelYaw`, `hLy` / `hRy` the hands' height under the shoulders (m), `handsOut`, `boardY` / `boardTilt` the board
 * in body space, `left` the air left (s), `omega` the shown turn rate, `squash`, `headRel` the head in figure space.
 */
export function trickRows(name, { fps = 60 } = {}) {
  const k = `${name}@${fps}`;
  if (CACHE.has(k)) return CACHE.get(k);
  const run = runScenario(name, { fps, portrait: true, keep: true });
  const rows = run.frames.map((f) => {
    P.q.set(f.q); P.t.set(f.view.t);
    riderWorld(P, 'hips', p, q); const hips = p.slice(), yH = yawOf(q);
    riderWorld(P, 'chest', p, q); const yC = yawOf(q); const chestQ = q.slice();
    riderWorld(P, 'head', p, q); const yHd = yawOf(q); const headQ = q.slice();
    const hq = [0, 0, 0, 1]; qmul(f.qPiv, headQ, hq); qrot(hq, [0, 0, -1], v);
    const headTravelYaw = Math.atan2(v[0], -v[2]) * DEG, headElev = Math.asin(Math.max(-1, Math.min(1, v[1]))) * DEG;
    const cq = [0, 0, 0, 1]; qmul(f.qPiv, chestQ, cq); qrot(cq, [0, 0, -1], v);
    const chestTravelYaw = Math.atan2(v[0], -v[2]) * DEG;
    riderWorld(P, 'armL', p, q); const sL = p.slice(); riderWorld(P, 'armR', p, q); const sR = p.slice();
    const sho = [(sL[0] + sR[0]) / 2, (sL[1] + sR[1]) / 2, (sL[2] + sR[2]) / 2];
    const spine = Math.atan2(Math.hypot(sho[0] - hips[0], sho[2] - hips[2]), sho[1] - hips[1]) * DEG;
    const bo = L.tindex.board * 3;
    const boardY = P.t[bo + 1];
    const bq = [0, 0, 0, 1]; P.getQ('board', bq); qrot(bq, [0, 1, 0], v); const boardTilt = Math.acos(Math.max(-1, Math.min(1, v[1]))) * DEG;
    riderWorld(P, 'handL', p, q); const hL = p.slice(); riderWorld(P, 'handR', p, q); const hR = p.slice();
    return {
      t: f.t, mode: f.mode, active: f.active, omega: f.omega, left: f.left, hip: hips[1] - boardY, hipY: hips[1], boardY, boardTilt, leg: Math.min(f.leg.L, f.leg.R),
      spine, chestTwist: wrap(yC - yH), headTwist: wrap(yHd - yC), headTravelYaw, headElev, chestTravelYaw,
      hLy: hL[1] - sho[1], hRy: hR[1] - sho[1], hL, hR, sho, hips, rL: f.rL, rR: f.rR, grab: f.grab, gname: f.gname, gb: f.gb,
      handsOut: (Math.hypot(hL[0] - sho[0], hL[2] - sho[2]) + Math.hypot(hR[0] - sho[0], hR[2] - sho[2])) / 2,
      squash: f.view.squash, headRel: f.rel.head, scr: f.scr, stand: f.stand, m: f.m, flow: f.flow, clips: f.clips.map((c) => c.replace('board_', '')).join(','),
    };
  });
  const out = { run, rows, land: run.events.find((e) => e.type === 'land' && !e.rail)?.t ?? null };
  CACHE.set(k, out);
  return out;
}

const max = (a) => a.reduce((m, x) => Math.max(m, x), -Infinity);
const min = (a) => a.reduce((m, x) => Math.min(m, x), Infinity);
const mean = (a) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
/** Rows of a run in [t0, t1] seconds after the take-off. */
const between = (rows, t0, t1) => rows.filter((r) => r.t >= t0 && r.t <= t1);
/** The row nearest `t` seconds after the take-off. */
const at = (rows, t) => rows.reduce((b, r) => (Math.abs(r.t - t) < Math.abs(b.t - t) ? r : b), rows[0]);
/** The row where the air has `s` seconds left. */
const atLeft = (rows, s) => { const A = rows.filter((r) => r.mode === 'AIR' && r.left != null); return A.length ? A.reduce((b, r) => (Math.abs(r.left - s) < Math.abs(b.left - s) ? r : b), A[0]) : null; };
const absMax = (a) => max(a.map(Math.abs));

/** J35: the head to travel, regular: a plain air, the last 0.4 s of every air, and 0.1 to 0.5 s after touchdown (deg, the worst). */
export function j35() {
  const R = {};
  for (const n of ['plain', 'plainStomp', 'flipStomp', 'tapGrabIndy']) {
    const { rows, land } = trickRows(n); const lt = land ?? 0;
    const air = rows.filter((r) => r.mode === 'AIR' && r.t > 0.2 && (n !== 'flipStomp' || r.t > lt - 0.6 || r.active == null));
    R[`${n} air`] = n === 'plain' || n === 'plainStomp' || n === 'tapGrabIndy' ? absMax(air.map((r) => r.headTravelYaw)) : null;
    R[`${n} last 0.4`] = absMax(between(rows, lt - 0.4, lt - 0.02).map((r) => r.headTravelYaw));
    R[`${n} after`] = absMax(between(rows, lt + 0.1, lt + 0.5).map((r) => r.headTravelYaw));
  }
  const vals = Object.values(R).filter((x) => x != null);
  return { worst: max(vals), R };
}
/** J36: the head to travel, switch: after a 540 (last 0.3 s, first 0.3 s on the snow) and riding switch (deg, the worst). */
export function j36() {
  const R = {};
  for (const n of ['spinClean', 'spinStomp']) {
    const { rows, land } = trickRows(n); const lt = land ?? 0;
    R[`${n} last 0.3`] = absMax(between(rows, lt - 0.3, lt - 0.02).map((r) => r.headTravelYaw));
    R[`${n} after 0.3`] = absMax(between(rows, lt + 0.02, lt + 0.3).map((r) => r.headTravelYaw));
  }
  const sw = trickRows('carveSwitch').rows.filter((r) => r.mode === 'RIDE' && r.t > 0.3);
  R.ridingSwitch = absMax(sw.map((r) => r.headTravelYaw));
  return { worst: max(Object.values(R)), R };
}
/** J37: spotting: the share of a steady spin (150 to 500 deg/s) with the head within 35 deg of the travel (%). */
export function j37() {
  let n = 0, hit = 0;
  for (const name of ['spinClean', 'spinStomp']) {
    for (const r of turnOf(name).T) if (Math.abs(r.omega) < 500) { n++; if (Math.abs(r.headTravelYaw) <= 35) hit++; }
  }
  return { share: n ? (100 * hit) / n : 0, n };
}
/** J38: the reach: the hips at 0.15 s out against the air pose's (0.6 s out), cm; the hands' height gain between them, cm. */
export function j38() {
  const R = {};
  for (const n of ['plain', 'plainStomp']) {
    const { rows } = trickRows(n); const a = atLeft(rows, 0.6), b = atLeft(rows, 0.15);
    R[n] = { hips: (b.hip - a.hip) * 100, hands: ((b.hL[1] + b.hR[1]) / 2 - b.boardY - ((a.hL[1] + a.hR[1]) / 2 - a.boardY)) * 100 };
  }
  return { hips: min(Object.values(R).map((x) => x.hips)), hands: min(Object.values(R).map((x) => x.hands)), R };
}
/** The head's drop in figure space (squash included) in the first 0.2 s after touchdown, cm, and the hips' bottom time. */
function landDrop(name) {
  const { rows, land } = trickRows(name);
  const t0 = rows.filter((r) => r.t >= land - 0.05 && r.t < land + 0.02).at(0);
  const W = between(rows, land - 0.02, land + 0.2);
  const head0 = (t0 ?? W[0]).headRel[1];
  const drop = (head0 - min(W.map((r) => r.headRel[1]))) * 100;
  const after = between(rows, land, land + 0.7);
  const bot = after.reduce((b, r) => (r.hip < b.hip ? r : b), after[0]);
  return { drop, bottomU: bot.t - land, hip40: at(rows, land + 0.4).hip };
}
/** J39: the grades on screen: the head's drop, STOMP less CLEAN (cm); STOMP's bottom time (s); STOMP's hips over CLEAN's at +0.40 s (cm). */
export function j39() {
  const s = landDrop('plainStomp'), c = landDrop('plain');
  return { drop: s.drop - c.drop, stompDrop: s.drop, cleanDrop: c.drop, bottomU: s.bottomU, rebound: (s.hip40 - c.hip40) * 100 };
}
/** J40: the rotation settle: the chest's twist change after a 540 touches down: its largest in 0 to 0.3 s against its value at 0.7 s (deg). */
export function j40() {
  const { rows, land } = trickRows('spinStomp');
  const base = at(rows, land - 0.05).chestTwist, late = at(rows, land + 0.7).chestTwist, end = rows.at(-1).chestTwist;
  const sw = between(rows, land, land + 0.3).map((r) => Math.abs(r.chestTwist - base));
  // (what is left: still turning between +0.7 s and the scenario's end, +0.8 s. The twist's own base is the air's lead plus the
  // switch chest's fade after a 540, so the settle is judged by whether it has stopped, not by the air's value)
  return { settle: max(sw), late: Math.abs(end - late) };
}
/** (TRICK.INVERT_DESCENT: an inverted trick turns on to 0.3 s out, as Shredders' does, and eases off over about 0.12 s, so
 * the check starts at 0.18 s out; it was 0.25 s when every trick stopped at the descent) */
const J41_OUT = 0.18;
/** J41: done before contact: the turn rate (deg/s) and the board's tilt (deg) from 0.25 s out, over the rotations (rate); the gripping hand's reach at touchdown. */
export function j41() {
  let rate = 0, tilt = 0;
  for (const n of ['spinClean', 'flipStomp', 'corkPlain']) {
    const { rows } = trickRows(n);
    for (const r of rows) if (r.mode === 'AIR' && r.left != null && r.left < J41_OUT && r.left > 0.03) { rate = Math.max(rate, Math.abs(r.omega || 0)); tilt = Math.max(tilt, r.boardTilt); }
  }
  let reach = 0;
  for (const n of ['plainMethod', 'tapGrabIndy', 'cork1440']) {
    const { rows, land } = trickRows(n);
    if (land != null) { const r = at(rows, land - 0.02); reach = Math.max(reach, Math.max(r.rL, r.rR)); }
  }
  return { rate, tilt, reach };
}
/** J45: the body where the layer says: the drawn hips against the asked (the flow layer's hipWant) at the tuck's hold (the frames within 0.02 of
 * the lowest stretch of the rotation) and at the reach's top (0.12 to 0.4 s out), cm, the worst. */
export function j45() {
  let hold = 0, top = 0;
  for (const n of ['spinClean', 'flipStomp', 'corkPlain', 'plain']) {
    const { rows } = trickRows(n);
    const A = rows.filter((r) => r.mode === 'AIR' && r.flow && r.active && Math.abs(r.omega) > 150);
    if (A.length) { const lo = Math.min(...A.map((r) => r.flow.stretch)); for (const r of A) if (r.flow.stretch <= lo + 0.02) hold = Math.max(hold, Math.abs(r.hip - r.flow.hipWant) * 100); }
    for (const r of rows) if (r.mode === 'AIR' && r.flow && r.left != null && r.left >= 0.12 && r.left <= 0.4) top = Math.max(top, Math.abs(r.hip - r.flow.hipWant) * 100);
  }
  return { hold, top };
}
/** The steady turn's frames of a rotation (150 deg/s to 500 deg/s) and its middle. */
function turnOf(name) {
  const { rows } = trickRows(name);
  const A = rows.filter((r) => r.mode === 'AIR' && r.active && Math.abs(r.omega) > 150);
  const so = A.map((r) => Math.abs(r.omega)).sort((a, b) => a - b), med = so[Math.floor(so.length / 2)] || 0;
  const t0 = A.length ? A[0].t + 0.4 : 0, t1 = A.length ? A.at(-1).t - 0.1 : 0;
  const T = A.filter((r) => r.t >= t0 && r.t <= t1 && Math.abs(Math.abs(r.omega) - med) <= 0.03 * med); // the steady part of the turn: after 0.4 s, within 3% of the median rate
  return { rows, T, mid: T.length ? T[Math.floor(T.length / 2)] : null };
}
/** J42: the tuck: the hips at mid rotation under the plain air's at the same time (cm): a spin and a flip. */
export function j42() {
  const plain = trickRows('plain').rows;
  const d = (n) => { const { mid } = turnOf(n); return (at(plain, mid.t).hip - mid.hip) * 100; };
  return { spin: d('spinClean'), flip: d('flipStomp') };
}
/** J43: the open: the hips' rise from mid rotation to their top in the last 0.6 s (cm) and the hands' reach gain over the turn's (cm). */
export function j43() {
  const { rows, mid } = turnOf('spinClean');
  const last = rows.filter((r) => r.mode === 'AIR' && r.left != null && r.left < 0.6 && r.left > 0.05);
  return { rise: (max(last.map((r) => r.hip)) - mid.hip) * 100, spread: (max(last.map((r) => r.handsOut)) - mid.handsOut) * 100 };
}
/** J44: not a statue: over the steady turn of a 540 the hips' range (cm) and the larger of the hands' ranges (cm). */
export function j44() {
  const { T } = turnOf('spinClean');
  const steady = T;
  const rng = (f) => (max(steady.map(f)) - min(steady.map(f))) * 100;
  const hand = Math.max(rng((r) => r.hL[0] - r.sho[0]), rng((r) => r.hL[1] - r.sho[1]), rng((r) => r.hL[2] - r.sho[2]), rng((r) => r.hR[0] - r.sho[0]), rng((r) => r.hR[1] - r.sho[1]), rng((r) => r.hR[2] - r.sho[2]));
  return { hips: rng((r) => r.hip), hand };
}
/** J46: pull to hand: the board's rise (cm, body space, from its height at the tap) and when the hand reaches it. */
export function j46() {
  const out = {};
  for (const [n, tap] of [['tapGrabIndy', 1.0], ['tapGrabShortOnly', 0.4]]) {
    const { rows } = trickRows(n);
    const base = at(rows, tap - 0.02).hip;
    const A = between(rows, tap, tap + 1.4);
    const rise = A.map((r) => ({ t: r.t - tap, up: (base - r.hip) * 100, reach: Math.max(r.rL, r.rR) }));
    const peak = max(rise.map((x) => x.up));
    const start = rise.find((x) => x.reach > 0.02)?.t ?? 0;
    const hand = rise.find((x) => x.reach >= 0.9)?.t;
    const half = rise.find((x) => x.up >= peak / 2)?.t;
    const over90 = rise.filter((x) => x.up >= peak * 0.9).length / 60;
    const upAtReach06 = (rise.find((x) => x.reach >= 0.6) || rise.at(-1)).up;
    out[n] = { peak, half, handAfter: hand != null ? hand - start : null, over90, halfBeforeReach: upAtReach06 >= peak / 2 };
  }
  return out;
}

const f1 = (x, n = 1) => (x == null || Number.isNaN(x) ? '-' : x.toFixed(n));
/**
 * The trick rows. `stage` is the plan's PR (T2 to T6): TRICK_DONE in tests/riderTrick.test.mjs makes the rows of earlier stages
 * hard. A row with `value: null` is measured from the stage that builds what it reads (J45, J47, J48, J50).
 */
export const TRICK_METRICS = [
  { id: 'J35', what: 'head aim, regular: head to travel in a plain air, the last 0.4 s of any air and 0.1 to 0.5 s after touchdown (deg, the worst)', limit: '<= 15', before: '50, 51, 21', stage: 2, value: j35, pass: (v) => v.worst <= 15, show: (v) => `${f1(v.worst, 0)} (${Object.entries(v.R).filter(([, x]) => x != null).map(([k, x]) => `${k} ${f1(x, 0)}`).join(', ')})` },
  { id: 'J36', what: 'head aim, switch: after a 540 (last 0.3 s, first 0.3 s on the snow) and riding switch (deg, the worst)', limit: '<= 35', before: '158 to 178; 168', stage: 2, value: j36, pass: (v) => v.worst <= 35, show: (v) => `${f1(v.worst, 0)} (${Object.entries(v.R).map(([k, x]) => `${k} ${f1(x, 0)}`).join(', ')})` },
  { id: 'J37', what: 'spotting: share of a steady spin (150 to 500 deg/s) with the head within 35 deg of the travel (%)', limit: '>= 45', before: '11', stage: 2, value: j37, pass: (v) => v.share >= 45, show: (v) => `${f1(v.share, 0)} of ${v.n} frames` },
  { id: 'J38', what: 'reach: the hips at 0.15 s out against the air pose (0.6 s out); the hands\' height gain between them (cm)', limit: '>= +2; >= 12', before: '-3.8; 2 to 5', stage: 3, value: j38, pass: (v) => v.hips >= 2 && v.hands >= 12, show: (v) => `${f1(v.hips)}; ${f1(v.hands)}` },
  { id: 'J39', what: 'grades on screen: the head\'s drop in figure space, STOMP less CLEAN (cm); STOMP\'s bottom time (s); STOMP\'s hips over CLEAN\'s at +0.40 s (cm)', limit: '>= 8; <= 0.10; >= 4', before: '1.3; 0.12; 0', stage: 3, value: j39, pass: (v) => v.drop >= 8 && v.bottomU <= 0.10 + 1e-9 && v.rebound >= 4, show: (v) => `${f1(v.drop)} (STOMP ${f1(v.stompDrop)}, CLEAN ${f1(v.cleanDrop)}); ${f1(v.bottomU, 2)}; ${f1(v.rebound)}` },
  { id: 'J40', what: 'rotation settle: the chest\'s twist change after a 540 touches down (deg), and what is left at +0.7 s (deg)', limit: '>= 8, then < 2', before: 'not built', stage: 3, value: j40, pass: (v) => v.settle >= 8 && v.late < 2, show: (v) => `${f1(v.settle)}, then ${f1(v.late)}` },
  { id: 'J41', what: 'done before contact: turn rate (deg/s) and the board\'s tilt (deg) from 0.18 s out, rotations; the gripping hand\'s reach at touchdown', limit: '<= 30; <= 3; <= 0.3', before: 'rate pass; 0.5 to 0.63', stage: 3, value: j41, pass: (v) => v.rate <= 30 && v.tilt <= 3 && (TRICKLAYER.STAGE < 5 || v.reach <= 0.3), show: (v) => `${f1(v.rate, 0)}; ${f1(v.tilt)}; ${f1(v.reach, 2)}${TRICKLAYER.STAGE < 5 ? ' (the hand\'s reach is T5\'s)' : ''}` },
  { id: 'J42', what: 'tuck depth: the hips at mid rotation under the plain air\'s: a spin; a flip (cm)', limit: '>= 7; >= 11', before: '4.5; 1.0', stage: 4, value: j42, pass: (v) => v.spin >= 7 && v.flip >= 11, show: (v) => `${f1(v.spin)}; ${f1(v.flip)}` },
  { id: 'J43', what: 'open: the hips\' rise from mid rotation to the reach\'s top; the hands\' spread gain (cm)', limit: '>= 8; >= 15', before: '4; 2', stage: 4, value: j43, pass: (v) => v.rise >= 8 && v.spread >= 15, show: (v) => `${f1(v.rise)}; ${f1(v.spread)}` },
  { id: 'J44', what: 'not a statue: over the steady turn of a 540 the hips\' range, or a hand\'s range (cm)', limit: '>= 3 or >= 8', before: '1.5; 1.6', stage: 4, value: j44, pass: (v) => v.hips >= 3 || v.hand >= 8, show: (v) => `${f1(v.hips)}; ${f1(v.hand)}` },
  { id: 'J45', what: 'body where the layer says: the drawn hips against the asked at the tuck\'s hold and the reach\'s top (cm)', limit: '<= 1.5', before: '2.5 off', stage: 4, value: j45, pass: (v) => v.hold <= 1.5 && v.top <= 1.5, show: (v) => `${f1(v.hold)} at the hold; ${f1(v.top)} at the reach's top` },
  { id: 'J46', what: 'pull to hand: the board over half up before the hand\'s reach passes 0.6; the hand on the board within 0.32 s of the start; the board over 90% for 0.45 s; the 1.06 s air\'s board rise (cm)', limit: 'yes; <= 0.32; >= 0.45; >= 6', before: 'no; 0.47; 0.12; 0.0', stage: 5, value: j46,
    pass: (v) => v.tapGrabIndy.halfBeforeReach && v.tapGrabIndy.handAfter != null && v.tapGrabIndy.handAfter <= 0.32 && v.tapGrabIndy.over90 >= 0.45 && v.tapGrabShortOnly.peak >= 6,
    show: (v) => `${v.tapGrabIndy.halfBeforeReach ? 'yes' : 'no'}; ${f1(v.tapGrabIndy.handAfter, 2)}; ${f1(v.tapGrabIndy.over90, 2)}; ${f1(v.tapGrabShortOnly.peak)}` },
  { id: 'J47', what: 'PEAK: a peaked latch\'s board 80% up inside CIRCLES.HIT_HOLD (s)', limit: '<= 0.28', before: '0.6', stage: 5, value: null },
  { id: 'J48', what: 'throw: the chest against the turn within 0.08 s of the start; with it by +0.28 s; WOUND over POPPED', limit: '>= 10 deg; >= 18 deg; >= 1.3 x', before: '0; 4; 1.0', stage: 6, value: null },
];
/** The trick rows' pass / fail: { id: { ok, text } }, for the rows with a measure. */
export function trickVerdicts() {
  const out = {};
  for (const M of TRICK_METRICS) { if (!M.value) { out[M.id] = { ok: false, value: null, text: 'measured from the stage that builds it' }; continue; } const v = M.value(); out[M.id] = { ok: M.pass(v), value: v, text: M.show(v) }; }
  return out;
}
