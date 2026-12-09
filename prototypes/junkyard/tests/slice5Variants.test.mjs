// Move variants, slice 5 (/mnt/project-files/move-variants/SLICE5-SPEC.md): the rail and ground moves, plan M29 to M37.
// U1 the library; U2 off is today (hashes taken on the unmodified animator); U3 the picker on these moves (seeded, no
// repeat); U4 conditions; U5 one test per sub-branch forced through its windows (it fires, no row worse than the main
// branch, it shows, the board stays where the main branch's is unless the sub-branch moves it on purpose); U6 the bench
// (a drop onto a rail, a spin onto a rail, a wall ride); U7 a stance change and the take-offs that take no pick; U8 the
// time gates; U9 the butter's lead; U10 the sim is untouched.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { POSEANIM } from '../src/config.js';
import { runScenario } from './jank.mjs';
import { runS5, RAIL_SCENARIO } from './slice5Scenarios.mjs';
import { forcedJib, apart, badRows, benchRailOn } from './slice5Lib.mjs';
import { createPoseAnim } from '../src/render/poseAnim/index.js';
import { createVariantPicker, VARIANTS, ALL_IDS, LIB, fits } from '../src/render/poseAnim/variants.js';
import { JIB_VARIANTS, JIB_IDS, JIB_MAIN_IDS, jibMoveOf, RAIL_MOVE, RAIL_SLOW, RAIL_FAST } from '../src/render/poseAnim/variantsJib.js';
import { riderWorld } from '../src/vendor/apex/ik.js';

POSEANIM.ON = true;
const poseHash = (run) => { const h = createHash('sha256'); for (const f of run.frames) h.update(f.q.map((x) => x.toFixed(9)).join(',') + '|'); return h.digest('hex'); };
const BASE = JSON.parse(readFileSync(new URL('./fixtures/pose-variants-off-slice5.json', import.meta.url)));

test('U1: the library: 24 sub-branches over 10 moves, ids unique and apart from the air moves\', every stance has a move, no chance or clock', () => {
  assert.equal(JIB_IDS.length, 24);
  assert.equal(new Set(JIB_IDS).size, 24);
  assert.equal(Object.keys(JIB_VARIANTS).length, 10);
  for (const id of [...JIB_IDS, ...JIB_MAIN_IDS]) { assert.ok(jibMoveOf(id), id); assert.ok(!ALL_IDS.includes(id), `${id} is an air id too`); }
  for (const k of Object.keys(JIB_VARIANTS)) assert.ok(!(k in VARIANTS), `${k} is an air move too`);
  for (const k of [...Object.keys(VARIANTS), ...Object.keys(JIB_VARIANTS)]) assert.ok(LIB[k], `the picker's library lacks ${k}`);
  for (const st of ['5050', 'boardslide', 'lipslide', 'nosepress', 'tailpress', 'noseslide', 'tailslide', 'noseblunt', 'bluntslide']) assert.ok(JIB_VARIANTS[RAIL_MOVE[st]], st);
  const per = Object.fromEntries(Object.entries(JIB_VARIANTS).map(([k, m]) => [k, m.subs.length]));
  assert.deepEqual(per, { 'rail.on': 3, 'rail.5050': 3, 'rail.bs': 3, 'rail.press': 2, 'rail.slide': 2, 'rail.off': 2, 'press.tail': 3, 'press.nose': 3, butter: 2, 'press.off': 1 });
  const code = readFileSync(new URL('../src/render/poseAnim/variantsJib.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/Math\.random|Date\.now|performance\.now/.test(code), 'no chance or clock in the library');
  assert.equal(createVariantPicker({ force: 'bs.low' }).pick('rail.bs', { speed: 20 }).id, 'bs.low', '?variant=<id> reaches a jib id and ignores its conditions');
});

test('U2: with variants off (null) the rail and press windows are today\'s pose, frame for frame; a picker forced to every main branch too', () => {
  // (the hashes were taken before the head look, POSEANIM.HEAD_LOOK: with it off the pose is still theirs, to the bit)
  POSEANIM.HEAD_LOOK = false;
  try {
    for (const [name, b] of Object.entries(BASE)) {
      const run = runS5(runScenario, name, { anim: createPoseAnim() });
      assert.equal(run.frames.length, b.frames, `${name} frames`);
      assert.equal(poseHash(run), b.sha, `${name}: the pose differs from the stored baseline`);
      assert.equal(poseHash(runS5(runScenario, name, { anim: createPoseAnim({ variants: createVariantPicker({ force: 'main' }) }) })), b.sha, `${name}: forced main`);
    }
  } finally { POSEANIM.HEAD_LOOK = true; }
});

// 40 locks: speeds 9 to 20 m/s, some loose
const lockCtx = (i) => ({ speed: 9 + (i * 5) % 12, air: 0.3 + (i % 5) * 0.25, after: i % 6 === 2 ? 'spin' : null, loose: i % 9 === 4, miss: (i % 7) * 0.08, style: '5050' });
const picks = (move, seed, n = 40, ctx = lockCtx, pools = null) => { const P = createVariantPicker({ seed, log: (m, fit) => pools && pools.push(fit.length) }); const out = []; for (let i = 0; i < n; i++) { P.pick(move, ctx(i)); out.push(P.last[move]); } return out; };
test('U3: the picker on the jib moves: the same seed the same list, another seed another, never the same twice in a row, every 50-50 and boardslide branch shows', (tc) => {
  for (const mv of ['rail.on', 'rail.5050', 'rail.bs', 'press.tail', 'butter']) {
    assert.deepEqual(picks(mv, 1), picks(mv, 1), mv);
    assert.notDeepEqual(picks(mv, 1), picks(mv, 2), mv);
    // (never twice in a row when another branch fits: a lock only the main branch fits shows the main branch again)
    for (const seed of [1, 2, 3, 77]) { const pool = [], L = picks(mv, seed, 40, lockCtx, pool); for (let i = 1; i < L.length; i++) if (pool[i] > 1) assert.notEqual(L[i], L[i - 1], `${mv} seed ${seed} pick ${i}: ${L[i]}`); }
  }
  for (const mv of ['rail.5050', 'rail.bs']) {
    const L = picks(mv, 1, 80), M = JIB_VARIANTS[mv];
    const n = Object.fromEntries([M.main, ...M.subs.map((v) => v.id)].map((id) => [id, L.filter((x) => x === id).length]));
    tc.diagnostic(`${mv} over 80 locks: ${JSON.stringify(n)}`);
    for (const [id, k] of Object.entries(n)) assert.ok(k >= 4, `${id} ${k}`);
  }
});

test('U4: conditions hold', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const P = createVariantPicker({ seed });
    const never = (move, ctx, ids) => { for (let i = 0; i < 6; i++) { P.pick(move, ctx); assert.ok(!ids.includes(P.last[move]), `${move} ${JSON.stringify(ctx)}: ${P.last[move]}`); } };
    never('rail.5050', { speed: 9, loose: false, miss: 0 }, ['5050.low', '5050.wobble']);
    never('rail.5050', { speed: 16, loose: false, miss: 0.1 }, ['5050.tall', '5050.wobble']);
    never('rail.5050', { speed: 13, loose: false, miss: 0 }, ['5050.tall', '5050.low', '5050.wobble']);
    never('rail.bs', { speed: 9 }, ['bs.tall']); never('rail.bs', { speed: 16 }, ['bs.low']);
    never('rail.press', { speed: 12 }, ['railpress.quiet']);
    never('rail.on', { air: 0.33, after: null }, ['railon.heavy', 'railon.turn']);
    never('rail.on', { air: 1.2, after: 'flip' }, ['railon.soft', 'railon.turn']);
    never('rail.on', { air: 0.7, after: null }, ['railon.soft', 'railon.heavy', 'railon.turn']);
    never('rail.off', { kind: 'rail-end', speed: 9 }, ['railoff.kick']);
    never('rail.off', { kind: 'pop', speed: 9 }, ['railoff.drop']);
    never('rail.off', { kind: 'perfect-pop', speed: 13 }, ['railoff.drop', 'railoff.kick']);
    never('press.tail', { speed: 4 }, ['tailpress.cruise']); never('press.nose', { speed: 9 }, ['nosepress.slow']);
    never('press.off', { kind: 'pop', butter: false }, ['butter.pop']);
    never('press.off', { kind: 'lip', butter: true }, ['butter.pop']);
  }
  assert.ok(fits(JIB_VARIANTS['rail.5050'].subs[2].when, { loose: true, miss: 0 }) && fits(JIB_VARIANTS['rail.5050'].subs[2].when, { loose: false, miss: 0.4 }), 'a loose or a missed lock wobbles');
  assert.ok(fits(JIB_VARIANTS['rail.on'].subs[2].when, { after: 'spin', air: 0.4 }), 'a spin on turns');
  assert.ok(RAIL_SLOW <= RAIL_FAST);
});

// U5: every sub-branch forced through its windows, against the main branch forced through the same. [scenario, window]
const R = (...st) => st.map((s) => [RAIL_SCENARIO[s], 'rail']);
export const MATCH = {
  'railon.soft': R('5050', 'boardslide'), 'railon.heavy': R('5050', 'boardslide', 'noseslide'), 'railon.turn': R('5050', 'lipslide'),
  '5050.tall': R('5050'), '5050.low': R('5050'), '5050.wobble': R('5050'),
  'bs.low': R('boardslide', 'lipslide'), 'bs.tall': R('boardslide', 'lipslide'), 'bs.back': R('boardslide', 'lipslide'),
  'railpress.deep': R('nosepress', 'tailpress'), 'railpress.quiet': R('nosepress', 'tailpress'),
  'slide.tweak': R('noseslide', 'tailslide', 'noseblunt', 'bluntslide'), 'slide.square': R('noseslide', 'tailslide', 'noseblunt', 'bluntslide'),
  'railoff.drop': [['s5Rail5050', 'off'], ['s5RailBoardslide', 'off']], 'railoff.kick': [['s5RailPop', 'off']],
  'tailpress.cruise': [['s5PressTail', 'press']], 'tailpress.slow': [['s5PressTail', 'press']], 'tailpress.deep': [['s5PressTail', 'press']],
  'nosepress.cruise': [['s5PressNose', 'press']], 'nosepress.slow': [['s5PressNose', 'press']], 'nosepress.deep': [['s5PressNose', 'press']],
  'butter.whip': [['s5ButterTail', 'press'], ['s5ButterNose', 'press']], 'butter.slow': [['s5ButterTail', 'press'], ['s5ButterNose', 'press']],
  'butter.pop': [['s5ButterPop', 'off']],
};
// the sub-branches that move the board on purpose (cm the board's ends may be from the main branch's, on the rail or the snow)
const BOARD = { 'railpress.deep': 6, 'railpress.quiet': 5, 'slide.tweak': 11, 'tailpress.deep': 10, 'nosepress.deep': 10 };
// cm: a sub-branch that only moves the body leaves the board's ends this near the main branch's
const BOARD_KEPT = 1.5;
// cm: the least a forced sub-branch must stand apart from its main branch somewhere in its window (the body's landmarks, or the board's ends)
const SHOWS = 3;
const mains = {};
const mainOf = (sc, kind) => (mains[sc + kind] ||= forcedJib(sc, 'main', kind));
const fmt = (m) => `G3 ${m.G3.toFixed(1)}, G4 ${m.G4.toFixed(1)}, G8 ${m.G8.toFixed(3)}, G9 ${m.G9thigh.toFixed(0)};${m.G9arm.toFixed(0)}, G14 ${m.G14.toFixed(2)}`;
for (const id of JIB_IDS) {
  test(`U5: ${id} forced through ${MATCH[id].map((x) => x[0]).join(', ')}`, (tc) => {
    for (const [sc, kind] of MATCH[id]) {
      const M = mainOf(sc, kind), S = forcedJib(sc, id, kind), A = apart(S, M);
      assert.ok(S.ids.has(id), `${sc}: ${id} never came up (${[...S.ids]})`);
      assert.ok(S.W.length >= 15, `${sc}: a window of ${S.W.length} frames`);
      tc.diagnostic(`${sc}: ${fmt(S.m)} (main ${fmt(M.m)}); apart ${A.body.toFixed(1)} cm, board ${A.board.toFixed(1)} cm`);
      const bad = badRows(S.m, M.m);
      assert.deepEqual(bad, [], `${sc}: ${id} is worse than its main branch: ${bad.join(', ')}`);
      assert.ok(Math.max(A.body, A.board) >= SHOWS, `${sc}: ${id} is ${A.body.toFixed(1)} cm from its main branch at most: it does not show`);
      if (kind !== 'off') assert.ok(A.board <= (BOARD[id] ?? BOARD_KEPT), `${sc}: ${id} takes the board ${A.board.toFixed(1)} cm from the main branch's`);
    }
  });
}

test('U6: the bench: a drop onto a rail sinks further and longer with railon.heavy, a short air barely dips with railon.soft, a spin on carries the twist; a wall ride takes no pick', (tc) => {
  const min = (B, k) => Math.min(...B.frames.map((f) => f[k])), end = (B) => B.frames[B.frames.length - 1].hipY;
  const low = (B) => B.frames.filter((f) => f.hipY < end(B) - 0.03).length / 60;
  for (const style of ['5050', 'boardslide', 'noseblunt', 'tailslide']) {
    const M = benchRailOn({ id: 'main', style }), H = benchRailOn({ id: 'railon.heavy', style });
    const dm = end(M) - min(M, 'hipY'), dh = end(H) - min(H, 'hipY');
    tc.diagnostic(`${style}: drop of 1.2 s: main dips ${dm.toFixed(3)} m for ${low(M).toFixed(2)} s (leg ${min(M, 'leg').toFixed(3)}), heavy ${dh.toFixed(3)} m for ${low(H).toFixed(2)} s (leg ${min(H, 'leg').toFixed(3)})`);
    assert.equal(H.picked, 'railon.heavy');
    assert.ok(dh > dm * 1.2 && dh < dm * 1.35, `${style}: heavy ${dh.toFixed(3)} against ${dm.toFixed(3)}`);
    assert.ok(low(H) >= low(M) + 0.08, `${style}: heavy holds ${low(H).toFixed(2)} s against ${low(M).toFixed(2)}`);
    assert.ok(min(H, 'leg') >= 0.34, `${style}: heavy leg ${min(H, 'leg').toFixed(3)}`);
  }
  const MS = benchRailOn({ id: 'main', air: 0.5 }), SS = benchRailOn({ id: 'railon.soft', air: 0.5 });
  const ds = end(SS) - min(SS, 'hipY'), dms = end(MS) - min(MS, 'hipY');
  tc.diagnostic(`air 0.5 s: main dips ${dms.toFixed(3)} m, soft ${ds.toFixed(3)} m`);
  assert.ok(ds < dms * 0.6, `soft ${ds.toFixed(3)} against ${dms.toFixed(3)}`);
  for (const spin of [-1, 1]) {
    const M = benchRailOn({ id: 'main', spin, air: 0.5 }), T = benchRailOn({ id: 'railon.turn', spin, air: 0.5 });
    const d = T.frames.map((f, i) => f.twist - M.frames[i].twist), peak = d.reduce((a, x) => (Math.abs(x) > Math.abs(a) ? x : a), 0);
    tc.diagnostic(`spin ${spin}: twist over the main branch peaks ${peak.toFixed(3)} rad, ${d[48].toFixed(3)} at 0.8 s`);
    assert.ok(Math.sign(peak) === spin && Math.abs(peak) > 0.12 && Math.abs(peak) < 0.36, `spin ${spin}: peak ${peak.toFixed(3)}`);
    assert.ok(Math.abs(d[48]) < 0.02, `spin ${spin}: still ${d[48].toFixed(3)} at 0.8 s`);
    assert.ok(Math.min(...T.frames.map((f) => f.leg)) >= 0.34);
    // unforced: after a spin the pick is the main branch or railon.turn (air 0.5: soft fits too)
    for (let seed = 1; seed <= 8; seed++) assert.ok(['railon.land', 'railon.turn', 'railon.soft'].includes(benchRailOn({ id: null, spin, air: 0.5, seed, lib: LIB }).picked));
  }
  // a wall ride: the lock and the stance take no pick
  const P = createVariantPicker({ seed: 1, lib: JIB_VARIANTS }), anim = createPoseAnim({ variants: P }); // (slice 4 picks `air` at every take-off: count the rail moves only)
  anim.event({ type: 'grind', rail: 'W', shape: 'wall', how: 'air', speed: 13, miss: 0, loose: false });
  for (let i = 0; i < 30; i++) anim.update(1 / 60, { mode: 'GRIND', speed: 13, steer: 0, switch: false, grind: { kind: 'rail', style: '5050', shape: 'wall' }, zone: false, press: false, airLeft: 0, paused: false, trick: { yaw: 0, pitch: 0, tilt: 0, active: null, sign: 0, grab: null } });
  assert.equal(anim.info.variants.railOn, null); assert.equal(anim.info.variants.rail, null); assert.equal(P.n, 0);
  anim.event({ type: 'takeoff', kind: 'pop', speed: 13 });
  assert.equal(anim.info.variants.railOff, null); assert.equal(P.n, 0, 'a wall ride\'s take-off takes no pick');
});

test('U7: a stance change picks again for the new stance; a press\'s own take-off and the hop on take no rail-off pick; the readout names what fired', () => {
  const seen = [], P = createVariantPicker({ seed: 1 });
  let offs = new Set();
  runS5(runScenario, 's5RailChange', { anim: createPoseAnim({ variants: P }), onFrame: (p, r, a) => { const v = a.info.variants; if (v.rail && seen[seen.length - 1] !== v.rail) seen.push(v.rail); if (v.railOff) offs.add(v.railOff); if (r.mode === 'GRIND') assert.ok(v.railOn, 'the lock\'s pick is named'); } });
  assert.equal(seen.length, 2, seen.join());
  assert.equal(jibMoveOf(seen[0]), 'rail.5050'); assert.equal(jibMoveOf(seen[1]), 'rail.bs');
  assert.equal(offs.size, 1); assert.equal(jibMoveOf([...offs][0]), 'rail.off');
  // a nose press ridden off the rail's end: NosepressTakeoff's arms stay, no pick
  let off = null, press = 0;
  runS5(runScenario, 's5RailNosepress', { anim: createPoseAnim({ variants: createVariantPicker({ seed: 1 }) }), onFrame: (p, r, a) => { const v = a.info.variants; if (v.railOff) off = v.railOff; if (v.rail && jibMoveOf(v.rail) === 'rail.press') press++; } });
  assert.equal(off, null); assert.ok(press > 30);
  // a press, its butter and the pop out of it
  const got = {};
  runS5(runScenario, 's5ButterPop', { anim: createPoseAnim({ variants: createVariantPicker({ seed: 1 }) }), onFrame: (p, r, a) => { const v = a.info.variants; for (const k of ['press', 'butter', 'pressOff']) if (v[k]) got[k] = v[k]; } });
  assert.equal(jibMoveOf(got.press), 'press.nose'); assert.equal(jibMoveOf(got.butter), 'butter'); assert.equal(jibMoveOf(got.pressOff), 'press.off');
});

test('U8: the time gates: railpress.deep and slide.tweak are the main branch until 0.6 / 0.4 s on the stance, tailpress.deep until 1.0 s of press', () => {
  const board = (S, M, i) => Math.max(...['nose', 'tail'].map((k) => Math.hypot(...S.run.frames[i].body[k].map((x, j) => x - M.run.frames[i].body[k][j])))) * 100;
  for (const [id, sc, kind, from] of [['railpress.deep', 's5RailTailpress', 'rail', 0.6], ['slide.tweak', 's5RailTailslide', 'rail', 0.4], ['tailpress.deep', 's5PressTail', 'press', 1.0 - 0.46], ['nosepress.deep', 's5PressNose', 'press', 1.0]]) {
    const M = mainOf(sc, kind), S = forcedJib(sc, id, kind), t0 = S.run.frames[S.W[0]].t;
    // (the press window opens when the press phase shows: a tail drag's crouch takes its first 0.46 s)
    const before = S.W.filter((i) => S.run.frames[i].t < t0 + from - 0.03), after = S.W.filter((i) => S.run.frames[i].t > t0 + from + 0.3);
    assert.ok(before.length > 10 && after.length > 2, `${id}: ${before.length} frames before, ${after.length} after`);
    assert.ok(Math.max(...before.map((i) => board(S, M, i))) < 0.3, `${id}: in before its time (${Math.max(...before.map((i) => board(S, M, i))).toFixed(2)} cm)`);
    assert.ok(Math.max(...after.map((i) => board(S, M, i))) > 3, `${id}: not in after its time`);
  }
});

test('U9: butter.whip turns the shoulders with the turn and butter.slow against it (a turn left is + about the figure\'s up)', () => {
  const phi = (v) => Math.atan2(v[0], v[2]), wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  const twistOf = (sc, id) => {
    const tw = [];
    const run = runS5(runScenario, sc, { anim: createPoseAnim({ variants: createVariantPicker({ force: id, lib: { butter: JIB_VARIANTS.butter } }) }), onFrame: (pose) => {
      const p = (b) => { const o = [0, 0, 0]; riderWorld(pose, b, o, [0, 0, 0, 1]); return o; };
      const aL = p('armL'), aR = p('armR'), hL = p('hipL'), hR = p('hipR');
      tw.push(wrap(phi([aR[0] - aL[0], 0, aR[2] - aL[2]]) - phi([hR[0] - hL[0], 0, hR[2] - hL[2]])));
    } });
    const B = run.frames.map((f, i) => (f.pa.ph === 'butter' ? i : -1)).filter((i) => i >= 0);
    return tw[B[Math.floor(B.length * 0.8)] + tw.length - run.frames.length];
  };
  // s5ButterTail flicks right (the sim's sign +1: a turn right, - about the up), s5ButterNose left
  for (const [sc, left] of [['s5ButterTail', -1], ['s5ButterNose', 1]]) {
    const m = twistOf(sc, 'main'), w = twistOf(sc, 'butter.whip') - m, s = twistOf(sc, 'butter.slow') - m;
    assert.ok(w * left > 0.1, `${sc}: whip ${w.toFixed(3)}`); assert.ok(s * left < -0.08, `${sc}: slow ${s.toFixed(3)}`);
  }
});

test('U10: the sim is untouched: the same events with variants on and off', () => {
  for (const sc of ['s5RailChange', 's5RailPop', 's5RailTailslide', 's5ButterPop', 's5PressTail']) {
    const off = runS5(runScenario, sc, { anim: createPoseAnim() }).events;
    for (const seed of [1, 5]) assert.deepEqual(runS5(runScenario, sc, { anim: createPoseAnim({ variants: createVariantPicker({ seed }) }) }).events, off, `${sc} seed ${seed}`);
  }
});
