// Move variants, slice 3 (/mnt/project-files/move-variants/SLICE3-SPEC.md): the sub-branches of the remaining grabs
// (Method, Mute, Melon, Stalefish, Nose grab, Japan, Crail, Seatbelt: two tweak ends and the tuck each) and the two new
// grab shapes (Crail, Seatbelt). Each sub-branch is forced through a calm air (tweak ends) or a 540 (tucks) of its own
// grab, against the main branch forced through the same air:
//   S7  no jank: every row inside its limit, or no worse than the main branch (several main branches fail rows of
//       their own: older faults, listed in the spec)
//   S8  the grab hand no further from its grip than the main branch's (3 cm, or the main's own distance + 1 cm)
//   S10 wound out by the touchdown: no further from the grab-less landing than the main branch is (+0.1 rad / m: a tuck has no tweak left to unwind, its main branch has)
// and the `full` board set (Shredders' own yaw, for the rig after the feet fix) is run and reported.
import test from 'node:test';
import assert from 'node:assert/strict';
import { POSEANIM, CONTROLS } from '../src/config.js';
import { runScenario, scenarioMetrics, SCENARIOS } from './jank.mjs';
import { createPoseAnim } from '../src/render/poseAnim/index.js';
import { createVariantPicker, VARIANTS, ALL_IDS, BOARD3, RIG_YAW, USE_CAP, moveOf, fits } from '../src/render/poseAnim/variants.js';
import { gripOf } from '../src/render/poseAnim/solve.js';
import { GRABS, GRAB_BODY, GRAB_TWO, GRAB3_TWO } from '../src/render/poseAnim/poses.js';
import { GRAB_DATA } from '../src/render/poseAnim/shredGrabData.js';
import { GRAB_FIT } from '../src/render/poseAnim/shredGrabFit.js';
import { DATA as SHRED } from '../src/render/poseAnim/shredAir.js';
import { riderWorld } from '../src/vendor/apex/ik.js';

POSEANIM.ON = true;
const G3 = ['method', 'mute', 'melon', 'stalefish', 'nose', 'japan', 'crail', 'seatbelt'];
const flickAt = (ta, at, dir) => (ta >= at && ta < at + 1 / 119 ? dir : null);
SCENARIOS.s3Plain = { trick: true, from: 'BFS1', script: () => ({ hold: false, grab: null }) };
SCENARIOS.s3SpinPlain = { trick: true, from: 'BFS1', script: (ta) => ({ flick: flickAt(ta, 0.05, 'left'), hold: false, grab: null }) };
for (const g of G3) {
  SCENARIOS[`s3_${g}`] = { trick: true, from: 'BFS1', script: (ta) => ({ hold: ta > 0.3, grab: g }) }; // a calm air, held from 0.3 s to the landing
  SCENARIOS[`s3_${g}_late`] = { trick: true, from: 'BFS1', script: (ta) => ({ hold: ta > 1.0, grab: g }) };
  SCENARIOS[`s3_${g}_spin`] = { trick: true, from: 'BFS1', script: (ta) => ({ flick: flickAt(ta, 0.05, 'left'), hold: ta > 0.27, grab: g }) };
}
const IDS3 = ALL_IDS.filter((id) => G3.includes((moveOf(id) || '').replace('grab.', '')));
const grabOf = (id) => moveOf(id).replace('grab.', '');
const LIM = { J3: 15, J4: 14, J5: 11, J6: 11, J7move: 12, J7bone: 18, J9thigh: 60, J9arm: 75, J12: 0.2, J14: 1, J16: 8 };
const MARG = { J3: 0.5, J4: 0.5, J5: 0.5, J6: 0.5, J7move: 0.5, J7bone: 0.5, J9thigh: 2, J9arm: 2, J12: 0.02, J14: 0.1, J16: 0.3 };
/** m: how much further than the main branch's own hand (3 cm, or its distance + 1 cm) the hand may be. Stalefish: its main
 * branch never reaches the grip (10 to 18 cm, shredGrabFit.js); mute: its main branch in a spin is 4.4 cm off (both older faults) */
const GRIP_EXTRA = { stalefish: 0.015, mute: 0.015 };
/** rad / m: how much further from the grab-less landing than the main branch's (past S10's 0.1) a sub-branch may touch
 * down. The Seatbelt's tuck (grabsrc, #267): it is all the chest's twist (0.94 rad off the plain 540's, the main branch
 * 0.77; every other channel as near as the main's or nearer). The tuck has no tweak, so it lands from the calm hold's wind-out
 * (twist -0.83), nearer the air pose's twist than the main branch, which lands from its calm tweak's (-1.38) still
 * unwinding: toward the plain 540's own landing wind (-0.88) by chance of sign. Both came nearer with #267 (tuck 1.10, main
 * 1.09 before it); the tuck's own parameters do not move it (its hold, pulse and head are out before the wind-out) */
const LAND_EXTRA = { 'seatbelt.tuck': 0.1 };
const WATCH = ['hipY', 'bend', 'lean', 'side', 'twist', 'bPitch', 'bYaw', 'bRoll', 'bY'];

function forced(sc, id, lib = VARIANTS) {
  const grip = [], times = [], plain = /Plain/.test(sc);
  let fi = 0, landAt = null, landCh = null, wasAir = false, airFrom = null, fit = 1;
  const ids = new Set();
  // only the grab's own move is in the library here: a forced id leaves the other moves (spin, landing) to the seeded pick
  const move = id === 'main' ? null : moveOf(id), one = move ? { [move]: lib[move] } : {};
  const anim = createPoseAnim({ variants: createVariantPicker({ force: id, lib: one }) });
  const run = runScenario(sc, { anim, onFrame: (pose, r, a) => {
    fi++; times[fi] = r.time;
    const tr = r.tricks.view(), vi = a.info.variants;
    if (vi && vi.grab) ids.add(vi.grab);
    if (vi && vi.fit != null) fit = Math.min(fit, vi.fit);
    const sg = r.mode === 'AIR' ? a.info.grab : null;
    if (sg && GRABS[sg]) {
      // the grip the animator closes on: a grab whose tweak is another grab's pose moves its grip there with the tweak
      const G = GRABS[sg], h = [0, 0, 0], into = CONTROLS.TWEAK_POSE_INTO[sg], B = into && GRABS[into].grip ? GRABS[into].grip : G.grip;
      riderWorld(pose, `hand${G.hand}`, h, [0, 0, 0, 1]);
      let best = 9;
      for (let i = 0; i <= (into ? 20 : 0); i++) {
        const k = i / 20, g = gripOf(pose, { hand: G.hand, mount: G.mount, grip: [G.grip[0] + (B[0] - G.grip[0]) * k, G.grip[1] + (B[1] - G.grip[1]) * k, G.grip[2] + (B[2] - G.grip[2]) * k] }, [0, 0, 0]);
        best = Math.min(best, Math.hypot(h[0] - g[0], h[1] - g[1], h[2] - g[2]));
      }
      grip[fi] = best;
    }
    if (landAt === null && r.mode !== 'AIR' && fi > 2 && wasAir) { landAt = r.time; landCh = Object.fromEntries(WATCH.map((n) => [n, a.info.onCh[n]])); }
    if (r.mode === 'AIR') { if (airFrom === null) airFrom = r.time; } else airFrom = null;
    wasAir = r.mode === 'AIR' && (tr.active || tr.grab || wasAir || (plain && r.time - airFrom > 2.0));
  } });
  return { m: scenarioMetrics(run), grip, times, landAt, landCh, ids, fit };
}
const cache = {};
const once = (sc, id) => cache[`${sc}|${id}`] || (cache[`${sc}|${id}`] = forced(sc, id));
/** One sub-branch against its main branch in one air: the rows it breaks, the hand's worst excess over the main's, the landing */
function judge(sc, id, lib = VARIANTS) {
  const g = grabOf(id), M = once(sc, 'main'), S = lib === VARIANTS ? once(sc, id) : forced(sc, id, lib);
  const bad = [];
  for (const k in LIM) if (S.m[k] > LIM[k] && S.m[k] > M.m[k] + MARG[k]) bad.push(k);
  if (S.m.J8 < 0.34 && S.m.J8 < M.m.J8 - 0.003) bad.push('J8');
  // the frames the main branch's grab is shown, before its own wind-out (0.45 s before touchdown)
  let rel = -1, n = 0, worst = 0, mainWorst = 0;
  for (const k of M.grip.keys()) if (M.grip[k] != null && (M.landAt === null || M.times[k] <= M.landAt - 0.45)) {
    const a = S.grip[k] ?? 1; n++; rel = Math.max(rel, a - Math.max(0.03, M.grip[k] + 0.01));
    if (M.times[k] - M.times[M.grip.findIndex((x) => x != null)] >= 0.45) { worst = Math.max(worst, a); mainWorst = Math.max(mainWorst, M.grip[k]); }
  }
  const P = once(/_spin/.test(sc) ? 's3SpinPlain' : 's3Plain', 'main');
  const far = (R) => Math.max(...WATCH.map((c) => Math.abs(R.landCh[c] - P.landCh[c])));
  const off = far(S), offM = far(M);
  return { M, S, bad, rel, n, worst, mainWorst, off, offM, came: S.ids.has(id), ok: bad.length === 0 && rel <= (GRIP_EXTRA[g] || 0) && off <= offM + 0.1 + (LAND_EXTRA[id] || 0) && S.ids.has(id) };
}
const show = (r) => `J3 ${r.S.m.J3.toFixed(1)} (main ${r.M.m.J3.toFixed(1)}), J8 ${r.S.m.J8.toFixed(3)}, J9 ${r.S.m.J9thigh.toFixed(0)};${r.S.m.J9arm.toFixed(0)} (${r.M.m.J9thigh.toFixed(0)};${r.M.m.J9arm.toFixed(0)}), J14 ${r.S.m.J14.toFixed(2)} (${r.M.m.J14.toFixed(2)}), J16 ${r.S.m.J16.toFixed(1)} (${r.M.m.J16.toFixed(1)}); grip ${(r.worst * 100).toFixed(1)} cm (main ${(r.mainWorst * 100).toFixed(1)}), guard ${r.S.fit.toFixed(2)}; touchdown ${r.off.toFixed(3)} (main ${r.offM.toFixed(3)})`;
const airsOf = (id) => (id.endsWith('.tuck') ? [`s3_${grabOf(id)}_spin`] : [`s3_${grabOf(id)}`, `s3_${grabOf(id)}_late`]);

test('the library: 24 sub-branches of slice 3 (41 in all), three a grab; every end has both board sets; conditions', () => {
  assert.equal(IDS3.length, 24);
  assert.equal(ALL_IDS.length, 41);
  assert.equal(new Set(ALL_IDS).size, 41);
  for (const g of G3) {
    const M = VARIANTS[`grab.${g}`];
    assert.equal(M.subs.length, 3, g);
    assert.ok(GRABS[g] && GRAB_BODY[g] && SHRED.grabs[g], `${g}: a grab shape, a fitted body and free-arm sequences`);
    const calm = { rate: 120, flip: false, spin: false, turn: 0, air: 1.6, airLeft: 1 }, turning = { rate: 600, flip: false, spin: true, turn: 720, air: 2, airLeft: 1 };
    assert.deepEqual(M.subs.filter((v) => fits(v.when, calm)).map((v) => v.id), M.subs.slice(0, 2).map((v) => v.id), `${g}: the two ends in a calm air`);
    assert.deepEqual(M.subs.filter((v) => fits(v.when, turning)).map((v) => v.id), [M.subs[2].id], `${g}: only the tuck in a spin`);
    assert.ok(M.subs[2].id.endsWith('.tuck') && M.subs[2].weight === 2 && M.subs[2].time.tweakAt >= 99);
  }
  assert.equal(RIG_YAW, 'full', 'the rig fix (e98c5c97) is in: the full set, except the ends USE_CAP names');
  assert.deepEqual([...USE_CAP].sort(), ['mute.crank', 'nose.tw1', 'stale.up']);
  assert.equal(Object.keys(BOARD3).length, 16);
  for (const [id, b] of Object.entries(BOARD3)) {
    assert.ok(IDS3.includes(id), id);
    assert.ok(Math.abs(b.cap.bYaw || 0) <= 0.3 + 1e-9, `${id}: the fallback yaw is capped at 0.3 rad`);
    assert.ok(Math.abs(b.full.bYaw) <= 1.05, id);
  }
});

test('Crail and Seatbelt: the shapes (their own grab; the hand coming in as in a two-hand grab), the hand on its grip in a calm air and a spin', (tc) => {
  for (const [g, two, hand] of [['crail', 'nose', 'R'], ['seatbelt', 'tail', 'L']]) {
    assert.equal(GRABS[g].hand, hand);
    // (grabsrc) their own grab now, as the eight one-hand grabs: Shredders' grip and hold and tweak (shredGrabData.js,
    // gen_shredGrabs.py: crail / crailtweak, seatbelt / seatbelttweak), fitted to our figure (shredGrabFit.js); the
    // two-hand grab each grew from (GRAB3_TWO: the rocket, slice 2's tail hold) lends only the hand's target on the way
    const f = GRAB_DATA[g].hold;
    assert.deepEqual(GRABS[g].grip, [f[`grip${hand}x`], f[`grip${hand}y`], f[`grip${hand}z`]]);
    assert.ok(GRAB_FIT[g].hold && GRAB_FIT[g].tweak && GRAB_FIT[g].holdSpin && GRAB_FIT[g].tweakSpin, `${g}: all four phases fitted`);
    assert.notEqual(GRAB_BODY[g].hold, GRAB3_TWO[two].hold);
    assert.notDeepEqual(GRAB_BODY[g].tweak, GRAB_BODY[g].hold, `${g}: a tweak of its own`);
    assert.equal(GRABS[g].pre, GRAB3_TWO[two].pre);
    assert.equal(GRAB3_TWO.nose, GRAB_TWO.nose);
    for (const sc of [`s3_${g}`, `s3_${g}_late`, `s3_${g}_spin`]) {
      const M = once(sc, 'main');
      const on = [...M.grip.keys()].filter((k) => M.grip[k] != null && M.times[k] <= M.landAt - 0.45);
      const settled = on.filter((k) => M.times[k] - M.times[on[0]] >= 0.45), worst = Math.max(...settled.map((k) => M.grip[k]));
      tc.diagnostic(`${sc}: hand ${(worst * 100).toFixed(1)} cm from the grip over ${settled.length} frames; J3 ${M.m.J3.toFixed(1)}, J8 ${M.m.J8.toFixed(3)}, J9 ${M.m.J9thigh.toFixed(0)};${M.m.J9arm.toFixed(0)}, J14 ${M.m.J14.toFixed(2)}`);
      assert.ok(settled.length >= 15 && worst <= 0.03, `${sc}: ${(worst * 100).toFixed(1)} cm`);
      assert.ok(M.m.J8 >= 0.34 && M.m.J9thigh <= 66 && M.m.J9arm <= 75 && M.m.J14 <= 1.5 && M.m.J3 <= 22.5, `${sc}: the main branch's own rows`);
    }
  }
});

for (const id of IDS3) {
  test(`S7 / S8 / S10: ${id} forced through ${airsOf(id).join(', ')}`, (tc) => {
    for (const sc of airsOf(id)) {
      const r = judge(sc, id);
      tc.diagnostic(`${sc}: ${show(r)}`);
      assert.ok(r.came, `${sc}: ${id} never came up`);
      assert.deepEqual(r.bad, [], `${sc}: ${id} is over the limit and worse than the main branch in ${r.bad.join(', ')}`);
      assert.ok(r.n > 15 && r.rel <= (GRIP_EXTRA[grabOf(id)] || 0), `${sc}: ${id} takes the hand ${((r.rel + 0.01) * 100).toFixed(1)} cm further from the grip than the main branch`);
      assert.ok(r.off <= r.offM + 0.1 + (LAND_EXTRA[id] || 0), `${sc}: ${id} not wound out at touchdown (${r.off.toFixed(3)}, main ${r.offM.toFixed(3)})`);
    }
  });
}

test('the full board set (Shredders\' own yaw, for the rig after the feet fix): reported; the ends that already pass keep passing', (tc) => {
  const PASS_TODAY = ['method.back', 'method.flat', 'mute.across', 'melon.poke', 'melon.open', 'stale.down', 'nose.tw2', 'japan.in', 'japan.out', 'crail.tw1', 'crail.tw2', 'seatbelt.tw1', 'seatbelt.tw2'];
  const ok = [];
  for (const id of Object.keys(BOARD3)) {
    const move = moveOf(id), M = VARIANTS[move];
    const lib = { [move]: { ...M, subs: M.subs.map((v) => (v.id !== id ? v : { ...v, pose: v.pose.hold ? { hold: BOARD3[id].full } : { tweak: BOARD3[id].full } })) } };
    const rs = airsOf(id).map((sc) => [sc, judge(sc, id, lib)]);
    if (rs.every(([, r]) => r.ok)) ok.push(id);
    for (const [sc, r] of rs) tc.diagnostic(`${id} full ${JSON.stringify(BOARD3[id].full)} ${sc}: ${r.ok ? 'passes' : `FAILS ${r.bad.join(', ')}${r.rel > (GRIP_EXTRA[grabOf(id)] || 0) ? ' grip' : ''}`}: ${show(r)}`);
  }
  tc.diagnostic(`full set passing today: ${ok.join(', ')}`);
  for (const id of PASS_TODAY) assert.ok(ok.includes(id), `${id}: its full board set passes on the rig of e98c5c97`);
});
