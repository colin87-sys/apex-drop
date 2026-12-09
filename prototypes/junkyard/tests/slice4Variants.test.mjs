// Move variants, slice 4 (/mnt/project-files/move-variants/SLICE4-SPEC.md): the air body and the landings. 30
// sub-branches over 12 new moves (take-off pop, wind-up, flip set-up, plain air, flip, cork, shifty, grab reach, grab
// release, landing reach, STOMP, sloppy landing) and the spin's counter.
//   S1 the library's shape; S2 conditions; S3 seeded, no repeat; S4 main forced is the pose with variants off;
//   S7 / S10 / S11, one test per id: forced through its scenarios it shows, every jank row is inside its limit or
//   within a margin of the main branch's, an air sub-branch is wound out at touchdown, and it moves the figure;
//   S8 the shifty's main shape; S9 the sim is untouched; S12 timings; S13 the condition-driven picks in real runs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { POSEANIM } from '../src/config.js';
import { runScenario, scenarioMetrics, SCENARIOS } from './jank.mjs';
import { createPoseAnim } from '../src/render/poseAnim/index.js';
import { createVariantPicker, VARIANTS, moveOf, fits } from '../src/render/poseAnim/variants.js';
import { VARIANTS4, SPIN4, ALL_IDS4, SHIFTY4 } from '../src/render/poseAnim/variants4.js';

POSEANIM.ON = true;
const once = (ta, at) => ta >= at && ta < at + 1 / 119;
// a grab let go with 1.2 s of air left, and with 0.45 s left
SCENARIOS.s4Release = { trick: true, from: 'BFS1', script: (ta) => ({ hold: ta > 0.4 && ta < 1.0, grab: 'indy' }) };
SCENARIOS.s4ReleaseLate = { trick: true, from: 'BFS1', script: (ta) => ({ hold: ta > 1.0 && ta < 1.75, grab: 'indy' }) };
// a shifty: a spin left, checked by a flick right, then a flick right with nothing turning (tricks.js startFill)
SCENARIOS.s4Shifty = { trick: true, from: 'BFS1', script: (ta) => ({ flick: once(ta, 0.1) ? 'left' : once(ta, 0.5) || once(ta, 1.1) ? 'right' : null }) };
// a spin thrown late: still turning 0.4 s before touchdown
SCENARIOS.s4LateSpin = { trick: true, from: 'BFS1', script: (ta) => ({ flick: once(ta, 1.6) ? 'left' : null }) };
// a frontflip (flick down: sign +), a spin right
SCENARIOS.s4Front = { trick: true, from: 'BFS1', script: (ta) => ({ flick: once(ta, 0.05) ? 'down' : null }) };
SCENARIOS.s4SpinRight = { trick: true, from: 'BFS1', script: (ta) => ({ flick: once(ta, 0.05) ? 'right' : null }) };

const MATCH = {
  'pop.ollie': ['flowPop', 'plain'], 'pop.float': ['flowPop', 'plain'], 'pop.punch': ['flowPop', 'perfectPop'],
  'windup.full': ['windSpin'], 'windup.lazy': ['windSpin'],
  'set.throw': ['flipStomp', 's4Front'], 'set.quiet': ['flipStomp', 's4Front'],
  'air.quiet': ['plain', 'flowPop'], 'air.windmill': ['plain'], 'air.poke': ['plain'],
  'spin.counter': ['spinClean', 's4SpinRight', 'spin540Held'],
  'flip.tuck': ['flipStomp', 'flowLandFlip'], 'flip.layout': ['flipStomp', 'flowLandFlip'], 'flip.spot': ['flipStomp', 'flowLandFlip'],
  'cork.dip': ['corkPlain', 'rodeoPlain'], 'cork.open': ['corkPlain', 'rodeoPlain'], 'cork.tight': ['corkPlain', 'rodeoPlain'],
  'shifty.slow': ['s4Shifty'], 'shifty.bone': ['s4Shifty'],
  'reach.boardup': ['tapGrabIndy', 'tapGrabMute'], 'reach.snap': ['tapGrabIndy', 'tapGrabShortOnly'],
  'release.fling': ['s4Release'], 'release.set': ['s4ReleaseLate'],
  'prep.contracted': ['plain', 'flowPop'], 'prep.spot': ['spinClean', 'plain'], 'prep.flail': ['s4LateSpin', 'plain'],
  'stomp.open': ['plainStomp', 'spinStomp'], 'stomp.low': ['plainStomp', 'spinStomp'],
  'sloppy.back': ['flowLandSketchy', 'flowLandHard'], 'sloppy.hands': ['flowLandSketchy', 'flowLandHard'],
};
// the rows as tests/poseVariants.test.mjs holds them, as [value, limit, the margin over the main branch's value]
const ROWS = {
  J3: (m) => [m.J3, 15, 0.5], J4: (m) => [m.J4, 14, 0.5], J5: (m) => [m.J5, 11, 0.5], J6: (m) => [m.J6, 11, 0.5],
  J7move: (m) => [m.J7move, 12, 0.5], J7bone: (m) => [m.J7bone, 18, 0.5], J8: (m) => [-m.J8, -0.34, 0.005],
  J9thigh: (m) => [m.J9thigh, 60, 2], J9arm: (m) => [m.J9arm, 75, 2], J12: (m) => [m.J12, 0.2, 0.02], J14: (m) => [m.J14, 0.999, 0.1], J16: (m) => [m.J16, 8, 0.3],
};
const WATCH = ['hipY', 'bend', 'lean', 'side', 'twist', 'bPitch', 'bYaw', 'bRoll', 'bY'];
const KEYS = ['takeoff', 'windup', 'set', 'air', 'spin', 'flip', 'shifty', 'grab', 'reach', 'release', 'prep', 'land', 'dart'];
const poseHash = (run) => { const h = createHash('sha256'); for (const f of run.frames) h.update(f.q.map((x) => x.toFixed(9)).join(',') + '|'); return h.digest('hex'); };
/** is the rider inside the scenario's own window (its kicker's air and the landing after it; a ground window from its start)? */
const inWindow = (sc, r) => { const S = SCENARIOS[sc]; return S.from ? r.takeoffFrom === S.from : S.ground ? r.time >= S.ground.at : true; };
const libOf = (id) => Object.fromEntries(Object.entries(VARIANTS).filter(([, m]) => m.subs.some((v) => v.id === id)));

/** `id` forced through `sc`, the library limited to its move (no other move's seeded pick changes the run); 'main': every main branch */
function forced(sc, id, extra = null) {
  const ids = new Set(), ch = [], phases = [];
  let landCh = null, wasAir = false;
  const anim = createPoseAnim({ variants: createVariantPicker({ force: id, lib: id === 'main' ? VARIANTS : libOf(id) }) });
  const run = runScenario(sc, { anim, onFrame: (pose, r, a) => {
    const win = inWindow(sc, r);
    const vi = a.info.variants; if (win) for (const k of KEYS) if (vi && vi[k]) ids.add(vi[k]);
    phases.push(win ? a.info.phase : null); ch.push({ t: r.time, air: r.mode === 'AIR', bYaw: a.info.onCh.bYaw, twist: a.info.onCh.twist, shifty: r.tricks.view().shifty, left: a.info.onCh ? r.landing && r.mode === 'AIR' ? r.landing.time - (r.time - (r.landingAt ?? r.time)) : 0 : 0 });
    if (landCh === null && r.mode !== 'AIR' && wasAir) landCh = Object.fromEntries(WATCH.map((n) => [n, a.info.onCh[n]]));
    if (r.mode === 'AIR' && win) wasAir = true; else if (landCh === null) wasAir = false;
    if (extra) extra(pose, r, a);
  } });
  return { m: scenarioMetrics(run), run, ids, landCh, ch, phases };
}
const mains = {};
const mainOf = (sc) => (mains[sc] ||= forced(sc, 'main'));
/** the furthest any landmark is from the main branch's, over the frames both runs have (m), and when (s) */
function apart(A, B) {
  let d = 0, at = 0;
  const n = Math.min(A.frames.length, B.frames.length);
  for (let i = 0; i < n; i++) for (const k in A.frames[i].body) {
    const a = A.frames[i].body[k], b = B.frames[i].body[k], x = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    if (x > d) { d = x; at = A.frames[i].t; }
  }
  return [d, at];
}

test('S1: the library: 30 slice-4 sub-branches over 12 new moves and the spin, ids unique, no chance or clock', () => {
  assert.equal(ALL_IDS4.length, 30);
  assert.equal(new Set(ALL_IDS4).size, 30);
  assert.deepEqual(Object.keys(VARIANTS4), ['takeoff.pop', 'windup', 'set', 'air', 'flip', 'cork', 'shifty', 'reach', 'release', 'prep', 'land.stomp', 'land.sloppy']);
  assert.deepEqual(Object.values(VARIANTS4).map((m) => m.main), ['pop.tall', 'windup.std', 'set.std', 'air.idle', 'flip.ball', 'cork.ball', 'shifty.std', 'reach.direct', 'release.ease', 'prep.reach', 'stomp.up', 'sloppy.drag']);
  for (const k of Object.keys(VARIANTS4)) assert.equal(VARIANTS[k], VARIANTS4[k], `${k} is in the library`);
  assert.deepEqual(SPIN4.map((v) => v.id), ['spin.counter']);
  assert.ok(VARIANTS.spin.subs.some((v) => v.id === 'spin.counter'));
  for (const id of ALL_IDS4) { assert.ok(moveOf(id), id); assert.ok(MATCH[id], `${id} has a scenario`); }
  for (const m of [...Object.values(VARIANTS4), { subs: SPIN4 }]) for (const v of m.subs) { assert.ok(v.when && typeof v.src === 'string' && v.weight > 0, v.id); }
  const code = readFileSync(new URL('../src/render/poseAnim/variants4.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/Math\.random|Date\.now|performance\.now/.test(code), 'no chance or clock in the library');
  assert.deepEqual(SHIFTY4, { BOARD: 0.9, TORSO: 0.35, AMP: 1.15, OUT: [0.3, 0.3] });
});

test('S2: conditions hold', () => {
  const never = (move, ctx, ids, n = 8) => {
    for (let seed = 1; seed <= 12; seed++) { const P = createVariantPicker({ seed }); for (let i = 0; i < n; i++) { P.pick(move, ctx); assert.ok(!ids.includes(P.last[move]), `${move} ${JSON.stringify(ctx)}: ${P.last[move]}`); } }
  };
  const only = (move, ctx, ids) => never(move, ctx, [VARIANTS[move].main, ...VARIANTS[move].subs.map((v) => v.id)].filter((x) => !ids.includes(x)));
  only('takeoff.pop', { kind: 'kicker', perfect: false, air: 2.3, speed: 15 }, ['pop.tall']);
  only('takeoff.pop', { kind: 'pop', perfect: false, air: 0.6, speed: 12 }, ['pop.tall', 'pop.ollie', 'pop.float']);
  only('takeoff.pop', { kind: 'perfect-pop', perfect: true, air: 2.0, speed: 15 }, ['pop.tall', 'pop.punch']);
  only('windup', { lean: 0.5, speed: 12 }, ['windup.std']);
  only('windup', { lean: 0.9, speed: 12 }, ['windup.std', 'windup.full']);
  only('windup', { lean: 0.2, speed: 12 }, ['windup.std', 'windup.lazy']);
  only('air', { air: 0.8 }, ['air.idle', 'air.quiet']);
  only('air', { air: 2.3 }, ['air.idle', 'air.windmill', 'air.poke']);
  never('spin', { turn: 720, rate: 300 }, ['spin.counter']);
  never('spin', { turn: 180, rate: 300 }, ['spin.counter']);
  never('flip', { turn: 720, rate: 300, air: 2 }, ['flip.layout']);
  never('flip', { turn: 360, rate: 300, air: 1.0 }, ['flip.layout', 'flip.tuck']);
  never('cork', { kind: 'cork', turn: 540, rate: 700 }, ['cork.open']);
  never('cork', { kind: 'cork', turn: 540, rate: 300 }, ['cork.tight']);
  never('shifty', { air: 0.9 }, ['shifty.slow']);
  never('reach', { air: 2, airLeft: 1 }, ['reach.snap']);
  never('reach', { air: 0.8, airLeft: 0.5 }, ['reach.boardup']);
  never('release', { airLeft: 0.3 }, ['release.fling']);
  never('release', { airLeft: 1.2 }, ['release.set']);
  only('prep', { air: 2.3, airLeft: 0.3, after: 'spin', turning: true }, ['prep.reach', 'prep.flail']);
  only('prep', { air: 2.3, airLeft: 0.8, after: 'spin', turning: false }, ['prep.reach', 'prep.spot']);
  only('prep', { air: 0.7, airLeft: 0.7, after: null, turning: false }, ['prep.reach', 'prep.contracted']);
  only('prep', { air: 2.3, airLeft: 0.8, after: 'spin', turning: true }, ['prep.reach']);
  never('land.stomp', { drop: 1 }, ['stomp.low']);
  only('land.sloppy', { off: 0.1, yawErr: 5, grade: 'SKETCHY', impact: 5 }, ['sloppy.drag']);
  only('land.sloppy', { off: 0.5, yawErr: 50, grade: 'SKETCHY', impact: 5 }, ['sloppy.drag']);
  only('land.sloppy', { off: 0.5, yawErr: 5, grade: 'SKETCHY', impact: 5 }, ['sloppy.drag', 'sloppy.back']);
  only('land.sloppy', { off: 0.1, yawErr: 5, grade: 'HARD', impact: 5 }, ['sloppy.drag', 'sloppy.hands']);
  assert.ok(fits({}, {}), 'an empty `when` always fits');
});

test('S3: seeded: the same seed the same picks, another seed another list, never twice in a row, all of them show', (tc) => {
  const picks = (seed, move, ctx, n = 40) => { const P = createVariantPicker({ seed }); const out = []; for (let i = 0; i < n; i++) { P.pick(move, ctx); out.push(P.last[move]); } return out; };
  const flip = { turn: 360, rate: 300, air: 2.3 };
  assert.deepEqual(picks(1, 'flip', flip), picks(1, 'flip', flip));
  assert.notDeepEqual(picks(1, 'flip', flip), picks(2, 'flip', flip));
  for (const seed of [1, 2, 3, 77]) { const L = picks(seed, 'flip', flip); for (let i = 1; i < L.length; i++) assert.notEqual(L[i], L[i - 1], `seed ${seed} pick ${i}`); }
  const L = picks(1, 'flip', flip), n = (id) => L.filter((x) => x === id).length;
  tc.diagnostic(`flip over 40: ball ${n('flip.ball')}, layout ${n('flip.layout')}, spot ${n('flip.spot')}`);
  for (const id of ['flip.ball', 'flip.layout', 'flip.spot']) assert.ok(n(id) >= 4, `${id} ${n(id)}`);
});

test('S4: every main branch forced gives the pose with variants off, frame for frame (no shifty in these)', () => {
  for (const sc of ['plain', 'flipStomp', 'corkPlain', 'plainStomp', 'spinStomp', 'tapGrabIndy', 's4Release', 's4LateSpin', 'flowPop', 'flowLandSketchy', 'windSpin']) {
    assert.equal(poseHash(mainOf(sc).run), poseHash(runScenario(sc, { anim: createPoseAnim() })), sc);
  }
});

for (const id of ALL_IDS4) {
  test(`S7 / S10 / S11: ${id} forced through ${MATCH[id].join(', ')}`, (tc) => {
    for (const sc of MATCH[id]) {
      const M = mainOf(sc), S = forced(sc, id);
      assert.ok(S.ids.has(id), `${sc}: ${id} never came up (${[...S.ids]})`);
      // S7: every row inside its limit, or no worse than the main branch's by more than the margin
      const bad = [];
      for (const [k, row] of Object.entries(ROWS)) { const [v, lim, mar] = row(S.m), [mv] = row(M.m); if (!(v <= lim || v <= mv + mar)) bad.push(`${k} ${Math.abs(v).toFixed(2)} (main ${Math.abs(mv).toFixed(2)})`); }
      tc.diagnostic(`${sc}: J3 ${S.m.J3.toFixed(1)} (${M.m.J3.toFixed(1)}), J4 ${S.m.J4.toFixed(1)} (${M.m.J4.toFixed(1)}), J8 ${S.m.J8.toFixed(3)}, J9 ${S.m.J9thigh.toFixed(0)};${S.m.J9arm.toFixed(0)} (${M.m.J9thigh.toFixed(0)};${M.m.J9arm.toFixed(0)}), J14 ${S.m.J14.toFixed(2)}, J16 ${S.m.J16.toFixed(1)} (${M.m.J16.toFixed(1)})`);
      assert.deepEqual(bad, [], `${sc}: ${id}`);
      // S10: an air sub-branch is wound out by the touchdown (rule 3): the body and board as the main branch's there
      if (!/^(stomp|sloppy)\./.test(id) && M.landCh && S.landCh) {
        const off = Math.max(...WATCH.map((n) => Math.abs(S.landCh[n] - M.landCh[n])));
        assert.ok(off < 0.05, `${sc}: ${id} not wound out at touchdown (${off.toFixed(3)})`);
      }
      // S11: it shows: some landmark at least 3 cm from the main branch's
      const [d, at] = apart(S.run, M.run);
      tc.diagnostic(`${sc}: up to ${(d * 100).toFixed(1)} cm from the main branch (t ${at.toFixed(2)} s)`);
      assert.ok(d >= 0.03, `${sc}: ${id} moves the figure only ${(d * 100).toFixed(1)} cm`);
    }
  });
}

test('S8: the shifty\'s main shape: nothing with variants off; with them the board turns under the body, the chest the other way, out by touchdown', (tc) => {
  let offMax = 0;
  runScenario('s4Shifty', { anim: createPoseAnim(), onFrame: (p, r, a) => { if (Math.abs(r.tricks.view().shifty) > 1e-3) offMax = Math.max(offMax, Math.abs(a.info.onCh.bYaw)); } });
  assert.ok(offMax < 0.02, `off: the board turns ${offMax.toFixed(3)}`);
  const M = mainOf('s4Shifty'), on = M.ch.filter((c) => Math.abs(c.shifty) > 1e-3);
  assert.ok(on.length > 10, 'the sim twists');
  const pk = on.reduce((a, c) => (Math.abs(c.bYaw) > Math.abs(a.bYaw) ? c : a));
  tc.diagnostic(`peak board yaw ${(pk.bYaw * 180 / Math.PI).toFixed(1)} deg at sim twist ${pk.shifty.toFixed(2)} rad; frames in phase shifty ${M.phases.filter((p) => p === 'shifty').length}`);
  assert.ok(Math.abs(pk.bYaw) >= 0.9 && Math.abs(pk.bYaw) <= SHIFTY4.BOARD * SHIFTY4.AMP * 1.12, `peak ${pk.bYaw.toFixed(2)}`);
  assert.equal(Math.sign(pk.bYaw), Math.sign(pk.shifty), 'the board turns the sim\'s way');
  assert.ok(M.phases.includes('shifty'));
  assert.ok(Math.abs(M.landCh.bYaw) < 0.05, 'out at touchdown');
  assert.ok(M.m.J14 < 1 && M.m.J8 >= 0.34 && M.m.J9thigh <= 60 && M.m.J16 <= 8 && M.m.J3 <= 15, `rows: J3 ${M.m.J3.toFixed(1)} J8 ${M.m.J8.toFixed(3)} J9 ${M.m.J9thigh.toFixed(0)} J14 ${M.m.J14.toFixed(2)} J16 ${M.m.J16.toFixed(1)}`);
});

test('S9: the sim is untouched: the same events with variants on and off', () => {
  for (const sc of ['plain', 'flipStomp', 'corkPlain', 's4Shifty', 's4Release', 's4LateSpin', 'spinStomp', 'flowLandSketchy', 'flowLandHard', 'windSpin', 'flowPop']) {
    const off = runScenario(sc, { anim: createPoseAnim() }).events;
    for (const seed of [1, 5]) assert.deepEqual(runScenario(sc, { anim: createPoseAnim({ variants: createVariantPicker({ seed }) }) }).events, off, `${sc} seed ${seed}`);
  }
});

test('S12: timings: stomp.low has no rebound; pop.punch holds the pop longer; shifty.slow keeps the turn; prep.contracted reaches later', (tc) => {
  const count = (R, ph) => R.phases.filter((p) => p === ph).length;
  assert.ok(count(mainOf('plainStomp'), 'stomp') >= 10 && count(forced('plainStomp', 'stomp.low'), 'stomp') === 0, 'stomp.low never shows the rebound');
  const pm = count(mainOf('flowPop'), 'pop'), pp = count(forced('flowPop', 'pop.punch'), 'pop');
  tc.diagnostic(`pop frames: main ${pm}, punch ${pp}`);
  assert.ok(pp >= pm + 2, `pop.punch ${pp} frames against ${pm}`); // (0.04 s more: 2.4 frames, more through hang time)
  // 0.3 s after the sim's twist is over: the main branch is back, shifty.slow still turned
  const late = (R) => { const i = R.ch.findLastIndex((c) => Math.abs(c.shifty) > 1e-3); const t = R.ch[i].t + 0.3; return R.ch.find((c) => c.t >= t); };
  const lm = late(mainOf('s4Shifty')), ls = late(forced('s4Shifty', 'shifty.slow'));
  tc.diagnostic(`board yaw 0.3 s after the twist: main ${lm.bYaw.toFixed(2)}, slow ${ls.bYaw.toFixed(2)}`);
  assert.ok(Math.abs(lm.bYaw) < 0.1 && Math.abs(ls.bYaw) > 0.8);
  const cm = count(mainOf('plain'), 'prepland'), cc = count(forced('plain', 'prep.contracted'), 'prepland');
  tc.diagnostic(`prepland frames: main ${cm}, contracted ${cc}`);
  assert.ok(cc < cm && cc >= cm - 6);
});

test('S13: picked by condition in real runs: release by the air left, prep.flail by a trick still turning, the STOMP and sloppy groups', () => {
  const seen = (sc, key, seeds = [1, 2, 3, 4, 5, 6]) => { const got = new Set(); for (const seed of seeds) runScenario(sc, { anim: createPoseAnim({ variants: createVariantPicker({ seed }) }), onFrame: (p, r, a) => { const v = a.info.variants[key]; if (v && inWindow(sc, r)) got.add(v); } }); return [...got].sort(); };
  const sub = (got, allowed, must) => { for (const g of got) assert.ok(allowed.includes(g), `${g} not in ${allowed}`); for (const m of must) assert.ok(got.includes(m), `${m} never picked (${got})`); };
  sub(seen('s4Release', 'release'), ['release.ease', 'release.fling'], ['release.fling']);
  sub(seen('s4ReleaseLate', 'release'), ['release.ease', 'release.set'], ['release.set']);
  sub(seen('s4LateSpin', 'prep'), ['prep.reach', 'prep.flail'], ['prep.flail']);
  sub(seen('spinClean', 'prep'), ['prep.reach', 'prep.spot'], ['prep.spot']);
  sub(seen('plain', 'takeoff'), ['pop.tall'], ['pop.tall']);
  sub(seen('plain', 'air'), ['air.idle', 'air.windmill', 'air.poke'], ['air.windmill', 'air.poke']);
  sub(seen('plainStomp', 'land'), ['stomp.up', 'stomp.open', 'stomp.low'], ['stomp.open']);
  sub(seen('flowLandSketchy', 'land'), ['sloppy.drag', 'sloppy.back', 'sloppy.hands', 'land.rise', 'land.light', 'land.reach', 'land.deep'], []);
  sub(seen('s4Shifty', 'shifty'), ['shifty.std', 'shifty.slow', 'shifty.bone'], ['shifty.bone']);
  sub(seen('flipStomp', 'set'), ['set.std', 'set.throw', 'set.quiet'], ['set.throw']);
});
