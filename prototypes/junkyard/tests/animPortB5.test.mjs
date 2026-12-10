// The Shredders animation port, batch B5 (/mnt/project-files/animation-port/PLAN_REV.md section 7, B5; acceptance 10.1):
// air bodies (x.air), the side-flip tuck (x.corkBall), prepare-to-land by direction (x.prepDir) and the deep off-line
// landings (x.landDeep). Today's look with the batch registered (extForce main), the J rows with variants on, every id
// forced through its scenarios against main (the T7 air rows, T10 at touchdown), the take-off side and its switch copy,
// the B5 combined row (x.air then x.prepDir on xAirLong), the data against its spec, and the triggers' conditions.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { POSEANIM } from '../src/config.js';
import { runScenario, scenarioMetrics } from './jank.mjs';
import './animPortB5.scenarios.mjs';
import { createPoseAnim, GRAB_OUT as GRAB_OUT0, LAND_OFF as LAND_OFF0 } from '../src/render/poseAnim/index.js';
import { PREP_RAMP as PREP_RAMP0 } from '../src/render/poseAnim/variants4.js';
import { createVariantPicker, LIB, fits } from '../src/render/poseAnim/variants.js';
import { EXT_MOVES, HOOKS } from '../src/render/poseAnim/ext/registry.js';
import B5, { MOVES, GRAB_OUT, LAND_OFF, PREP_RAMP } from '../src/render/poseAnim/ext/b5AirLand.js';
import { DATA } from '../src/render/poseAnim/shredClipData_b5.js';
import { naturalHashes, rowsOn, rowsWorse, pickSeqs } from './animPortLib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
const fx = (n) => JSON.parse(fs.readFileSync(path.join(here, 'fixtures', n), 'utf8'));
const DEG = 180 / Math.PI;
POSEANIM.ON = true;

const B5_IDS = Object.values(MOVES).flatMap((M) => M.subs.map((v) => v.id));
const CLIPS = ['jumpstraight', 'jumpstraightLeft', 'jumpstraightRight', 'airbase', 'flipcrouchside', 'prepareland2', 'preparelandFront',
  'preparelandBack', 'preparelandLeft', 'preparelandRight', 'landLeftDeep', 'landRightDeep'];
/** the existing moves each B5 move sits over (PLAN_REV.md section 5) */
const OVER = new Set(Object.values(MOVES).flatMap((M) => M.over));

/**
 * A picker for forced comparisons: every existing move shows main (only the B5 id differs between two runs); each EXT move
 * shows the sub in `map` ({ move: id }) or main. The picker's own last / note / mainOf keep X.ownMain working.
 */
function forcedPicker(map = {}) {
  const P = createVariantPicker({ seed: 1 });
  P.pick = (move, ctx) => {
    const M = LIB[move]; if (!M) return null;
    const id = map[move] || M.main;
    P.note(move, id);
    return id === M.main ? null : M.subs.find((v) => v.id === id) || null;
  };
  return P;
}
const moveOfX = (id) => Object.keys(MOVES).find((k) => MOVES[k].subs.some((v) => v.id === id));

/**
 * One scenario with the forced map: the metrics, the max shown weight per id over the run, and every touchdown (its
 * channels, and the max shown weight per id in the air before it). The sim is the same in every run (T9), so the n-th
 * touchdown is the same landing in two runs.
 */
const WATCH = ['hipY', 'bend', 'lean', 'side', 'twist', 'bPitch', 'bYaw', 'bRoll', 'bY'];
const RUNS = new Map();
function forcedRun(sc, map = {}) {
  const k = `${sc}|${JSON.stringify(map)}`;
  if (RUNS.has(k)) return RUNS.get(k);
  const anim = createPoseAnim({ variants: forcedPicker(map) });
  const shown = {}, downs = [];
  let inAir = {}, wasAir = false;
  const run = runScenario(sc, { anim, onFrame: (pose, r, a) => {
    const S = a.info.variants.shown, air = r.mode === 'AIR';
    for (const id in S) { if (S[id] > (shown[id] || 0)) shown[id] = S[id]; if (S[id] > (inAir[id] || 0)) inAir[id] = S[id]; }
    if (!air && wasAir) { downs.push({ t: r.time, shown: inAir, ch: Object.fromEntries(WATCH.map((n) => [n, a.info.onCh[n]])) }); inAir = {}; }
    wasAir = air;
  } });
  const out = { m: scenarioMetrics(run), shown, downs };
  RUNS.set(k, out);
  return out;
}
/** T10: the largest channel gap to main at the touchdowns after an air where `id` showed (>= 0.3) */
const t10 = (S, M, id) => {
  let off = -1;
  S.downs.forEach((d, i) => { if ((d.shown[id] || 0) >= 0.3 && M.downs[i]) off = Math.max(off, ...WATCH.map((n) => Math.abs(d.ch[n] - M.downs[i].ch[n]))); });
  return off;
};
// the T7 air rows (tests/poseVariants.test.mjs ROWS, PLAN_REV.md 10.1 check 3)
const ROWS = {
  J3: (m) => m.J3 <= 15, J4: (m) => m.J4 <= 14, J5: (m) => m.J5 <= 11, J6: (m) => m.J6 <= 11, J7: (m) => m.J7move <= 12 && m.J7bone <= 18,
  J8: (m) => m.J8 >= 0.34, J9: (m) => m.J9thigh <= 60 && m.J9arm <= 75, J12: (m) => m.J12 <= 0.2, J14: (m) => m.J14 < 1, J16: (m) => m.J16 <= 8,
};
/** each id's scenarios (its own first: there it must show); the plan's shared rows for B5 run on all of them */
const MATCH = {
  'x.air.jump': ['xAirLong', 'plain'],
  'x.air.lean': ['xAirLean', 'xAirLeanHeel', 'xAirLeanSwitch'],
  'x.air.base': ['xAirLong', 'plain'],
  'x.corkBall.side': ['corkPlain', 'rodeoPlain', 'cork1440', 'corkPopped'],
  'x.prepDir.twist': ['xPrepSpin540', 'xPrepWrcTwist'],
  'x.prepDir.spin': ['xAirLong', 'xPrepSpin360', 'xPrepWrcSpin'],
  'x.prepDir.flip': ['flip', 'xPrepFront', 'xPrepWrcFront', 'xPrepWrcBack'],
  'x.landDeep.deep': ['xLandOffDeep', 'xLandOffDeepR', 'xLandOffStomp', 'flowLandClean', 'flowLandStomp'],
};
const LANDS = new Set(['x.landDeep.deep']);

// ---- the module, the data, the triggers ----
test('B5 module: registered as batch b5, 4 moves, every id x., every sub lists its clips, the 12 clips all used', () => {
  assert.deepEqual(Object.keys(MOVES).sort(), ['x.air', 'x.corkBall', 'x.landDeep', 'x.prepDir']);
  for (const k in MOVES) { assert.equal(EXT_MOVES[k].batch, 'b5'); assert.equal(EXT_MOVES[k].repeat, 'sub'); assert.ok(EXT_MOVES[k].over.every((m) => LIB[m] && !LIB[m].ext), `${k} over`); }
  assert.deepEqual([...new Set(Object.values(MOVES).flatMap((M) => M.subs.flatMap((v) => v.clips)))].sort(), [...CLIPS].sort());
  for (const p of ['event', 'air', 'prep', 'land']) assert.ok(HOOKS[p].includes(B5.hooks[p]), p);
  assert.deepEqual(GRAB_OUT, GRAB_OUT0); assert.deepEqual(LAND_OFF, LAND_OFF0); assert.equal(PREP_RAMP, PREP_RAMP0);
});
test('B5 data: every clip shipped with its src, deltas inside (-pi, pi], the landing tables in GD.landL\'s form', () => {
  const srcs = Object.values(DATA).map((r) => r.src.split('@')[0]);
  assert.deepEqual([...srcs].sort(), [...CLIPS].sort());
  const ANG = ['yaw', 'twist', 'bend', 'lean', 'side', 'roll', 'bPitch', 'bYaw', 'bRoll'];
  for (const [k, r] of Object.entries(DATA)) {
    for (const f of r.frames) for (const a of ANG) if (a in f) assert.ok(f[a] > -Math.PI && f[a] <= Math.PI, `${k} ${a}`);
    if (k.startsWith('x.land.')) { assert.equal(r.delta, false); assert.equal(r.frames.length, 3); } else assert.equal(r.delta, true, k);
  }
});
test('B5 data: shredClipData_b5.js is gen_shredClips.py\'s output of spec_b5.json', { skip: !fs.existsSync('/home/user/shredclips/clips.json') && 'no /home/user/shredclips' }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b5gen-')), out = path.join(dir, 'shredClipData_b5.js');
  execFileSync('python3', ['-I', 'tools/shredders/gen_shredClips.py', 'tools/shredders/spec_b5.json', '--out', out], { cwd: root, encoding: 'utf8' });
  assert.equal(fs.readFileSync(out, 'utf8'), fs.readFileSync(path.join(root, 'src/render/poseAnim/shredClipData_b5.js'), 'utf8'));
});
test('B5 side: jumpstraightRight takes the hips toward the toes (+X) more than jumpstraightLeft (the .lean toe record)', () => {
  const mean = (r) => r.frames.reduce((s, f) => s + f.hipX, 0) / r.frames.length;
  assert.ok(mean(DATA['x.air.jumpR']) - mean(DATA['x.air.jumpL']) >= 0.02, `${mean(DATA['x.air.jumpR'])} vs ${mean(DATA['x.air.jumpL'])}`);
});
test('B5 triggers: the subs\' conditions as PLAN_REV.md B5 gives them', () => {
  const sub = (id) => MOVES[moveOfX(id)].subs.find((v) => v.id === id);
  const ok = (id, c) => fits(sub(id).when, c);
  assert.ok(ok('x.air.jump', { air: 0.9, edge: 0.1 }) && !ok('x.air.jump', { air: 0.85, edge: 0 }) && !ok('x.air.jump', { air: 2, edge: 0.15 }));
  assert.ok(ok('x.air.lean', { air: 1, edge: 0.15 }) && !ok('x.air.lean', { air: 1, edge: 0.1 }) && !ok('x.air.lean', { air: 0.8, edge: 0.5 }));
  assert.ok(ok('x.air.base', { air: 1.4 }) && !ok('x.air.base', { air: 1.39 }));
  assert.ok(ok('x.prepDir.twist', { after: 'spin', turning: false, turn: 540 }) && !ok('x.prepDir.twist', { after: 'spin', turning: false, turn: 539 }));
  assert.ok(!ok('x.prepDir.twist', { after: 'spin', turning: true, turn: 720 }) && !ok('x.prepDir.twist', { after: 'flip', turning: false, turn: 720 }));
  assert.ok(ok('x.prepDir.spin', { after: 'spin', turning: false, turn: 360 }) && !ok('x.prepDir.spin', { after: 'spin', turning: false, turn: 540 }));
  assert.ok(ok('x.prepDir.flip', { flipDir: 'front', turning: false }) && ok('x.prepDir.flip', { flipDir: 'back', turning: false }) && !ok('x.prepDir.flip', { flipDir: null, turning: false }));
  assert.equal(MOVES['x.corkBall'].subs[0].weight, 2); assert.equal(MOVES['x.landDeep'].subs[0].weight, 2);
  for (const k in MOVES) assert.equal(MOVES[k].mainWeight, 1);
});
test('B5 exclusivity: an existing move\'s sub-branch keeps the B5 move off (air, cork, prep, land.*)', () => {
  // the main run of every scenario with the existing moves forced to one of their subs: no B5 id is ever shown
  const subOf = { air: 'air.poke', cork: 'cork.dip', prep: 'prep.contracted', 'land.sloppy': 'sloppy.back' };
  const cases = [['xAirLong', 'air', 'x.air.jump', 'x.air'], ['corkPlain', 'cork', 'x.corkBall.side', 'x.corkBall'], ['flip', 'prep', 'x.prepDir.flip', 'x.prepDir'],
    ['xLandOffDeep', 'land.sloppy', 'x.landDeep.deep', 'x.landDeep']];
  for (const [sc, base, id, move] of cases) {
    const shown = forcedRun(sc, { [move]: id }).shown;
    assert.ok(shown[id] >= 0.5, `${sc}: ${id} shown with ${base} main`);
    const S = forcedRun(sc, { [move]: id, [base]: subOf[base] }).shown;
    assert.ok(!(S[id] > 0), `${sc}: ${id} shown over ${subOf[base]}`);
  }
});

// ---- 10.1 check 3: each id forced through its scenarios against main ----
for (const id of B5_IDS) {
  test(`B5 T7 / T10: ${id} forced through ${MATCH[id].join(', ')}`, { timeout: 600000 }, (tc) => {
    const move = moveOfX(id);
    MATCH[id].forEach((sc) => {
      const M = forcedRun(sc), S = forcedRun(sc, { [move]: id });
      // (flowLandClean / Stomp land on their line: nothing to show; xLandOffStomp's 0.4 rad off shows the table at 0.1)
      if (!['flowLandClean', 'flowLandStomp', 'xLandOffStomp'].includes(sc)) assert.ok((S.shown[id] || 0) >= 0.5, `${sc}: ${id} never shown (max ${S.shown[id] || 0})`);
      const bad = Object.entries(ROWS).filter(([, ok]) => ok(M.m) && !ok(S.m)).map(([k]) => k);
      tc.diagnostic(`${sc}: shown ${(S.shown[id] || 0).toFixed(2)}; J3 ${S.m.J3.toFixed(1)} (main ${M.m.J3.toFixed(1)}), J5 ${S.m.J5.toFixed(1)} (${M.m.J5.toFixed(1)}), J6 ${S.m.J6.toFixed(1)} (${M.m.J6.toFixed(1)}), J7 ${S.m.J7move.toFixed(1)}/${S.m.J7bone.toFixed(1)} (${M.m.J7move.toFixed(1)}/${M.m.J7bone.toFixed(1)}), J9 ${S.m.J9thigh.toFixed(0)};${S.m.J9arm.toFixed(0)} (${M.m.J9thigh.toFixed(0)};${M.m.J9arm.toFixed(0)}), J14 ${S.m.J14.toFixed(2)}, J16 ${S.m.J16.toFixed(1)}`);
      assert.deepEqual(bad, [], `${sc}: ${id} fails ${bad.join(', ')} that main passes`);
      // T10: an air id is wound out by the touchdown (body and board as main's, 0.05)
      if (!LANDS.has(id)) {
        assert.equal(S.downs.length, M.downs.length, `${sc}: the same landings`);
        const off = t10(S, M, id);
        assert.ok(off >= 0, `${sc}: no touchdown after ${id}`);
        tc.diagnostic(`${sc}: at touchdown ${(off * DEG).toFixed(1)} deg / ${(off * 100).toFixed(1)} cm from main`);
        assert.ok(off < 0.05, `${sc}: ${id} not wound out at touchdown (${off.toFixed(3)})`);
      }
    });
  });
}
test('B5 combined row (10.2): x.air then x.prepDir in one air (xAirLong)', (tc) => {
  const map = { 'x.air': 'x.air.jump', 'x.prepDir': 'x.prepDir.spin' };
  const M = forcedRun('xAirLong'), S = forcedRun('xAirLong', map);
  for (const id of Object.values(map)) assert.ok(S.shown[id] >= 0.5, `${id} shown`);
  const bad = Object.entries(ROWS).filter(([, ok]) => ok(M.m) && !ok(S.m)).map(([k]) => k);
  assert.deepEqual(bad, []);
  const off = Math.max(t10(S, M, 'x.air.jump'), t10(S, M, 'x.prepDir.spin'));
  tc.diagnostic(`touchdown ${(off * 100).toFixed(1)} cm / ${(off * DEG).toFixed(1)} deg off main`);
  assert.ok(off < 0.05);
});

// ---- 10.1 check 4: the take-off side, and its switch copy ----
test('B5 side and switch: x.air.lean\'s side is the carve\'s edge at the lip (toe on xAirLean and its switch copy, heel on xAirLeanHeel)', () => {
  for (const [sc, want] of [['xAirLean', 1], ['xAirLeanHeel', -1], ['xAirLeanSwitch', 1]]) {
    let e = 0, latched = null, hipW = 0, hipM = 0, sw = null;
    const ride = (dt, s) => { e = s.carve ? s.carve.edge ?? 0 : s.steer || 0; }, ev = (ev, X) => { if (ev.type === 'takeoff') latched = { e, edge: X.takeoffEdge }; };
    HOOKS.ride.push(ride); HOOKS.event.push(ev);
    try {
      // the hips' X with the lean sub and with main, at the same air time (0.6 s into the window's longest air)
      const at = (map) => {
        let a0 = null, best = null, n = 0;
        const anim = createPoseAnim({ variants: forcedPicker(map) });
        runScenario(sc, { anim, onFrame: (p, r, a) => { if (r.mode === 'AIR') { if (a0 === null) a0 = r.time; if (r.time - a0 >= 0.6 && best === null && r.time > 16.5) { best = a.info.onCh.hipX; sw = r.switch; } } else a0 = null; n++; } });
        return best;
      };
      hipW = at({ 'x.air': 'x.air.lean' }); const L = latched;
      hipM = at({});
      assert.ok(Math.abs(L.edge) >= 0.15, `${sc}: |takeoffEdge| ${L.edge}`);
      assert.equal(Math.sign(L.edge), want, `${sc}: the latched edge's side`);
      assert.equal(Math.sign(L.e), Math.sign(L.edge), `${sc}: the carve pose's side at the lip (e ${L.e}) = the sub's side`);
      // toe: the hips toward +X against main; heel: less so (jumpstraightLeft's hipX is ~0)
      if (want > 0) assert.ok(hipW - hipM >= 0.02, `${sc}: toe lean hipX +${(hipW - hipM).toFixed(3)}`);
      else assert.ok(hipW - hipM < 0.02, `${sc}: heel lean hipX ${(hipW - hipM).toFixed(3)}`);
      if (sc === 'xAirLeanSwitch') assert.equal(sw, true, 'ridden switch');
    } finally { HOOKS.ride.splice(HOOKS.ride.indexOf(ride), 1); HOOKS.event.splice(HOOKS.event.indexOf(ev), 1); }
  }
});

// ---- 10.1 check 2: today's look with the batch registered ----
test('B5 today\'s look: extForce main, every jank scenario (vseed 1..3) hashes as animPort-natural.json', { timeout: 1800000 }, () => {
  const NAT = fx('animPort-natural.json');
  const got = naturalHashes({ seeds: [1, 2, 3], extForce: 'main' });
  for (const s of [1, 2, 3]) for (const n of NAT.names) assert.deepEqual(got[s][n], NAT.seeds[s][n], `vseed ${s} ${n}`);
});
test('B5 P4: every existing move picks as the base picker with B5 in the library', () => {
  const PICKS = fx('animPort-picks.json');
  assert.deepEqual(pickSeqs((s) => createVariantPicker({ seed: s }), PICKS.ctx), PICKS.picks);
});
test('B5 variants off: no X, no B5 state (today\'s default animator)', () => {
  const anim = createPoseAnim();
  const r = runScenario('plain', { anim });
  assert.ok(r.frames.length > 0);
  assert.equal(anim.info.variants, undefined);
});

// ---- 10.1 check 3: the J rows with variants on, natural picks ----
test('B5 J rows with variants on (vseed 1..5 at 60 fps, vseed 1 at 30 fps): no pass becomes a fail, no fail worse', { timeout: 3600000 }, async () => {
  const ROWS0 = fx('animPort-rows.json').rows;
  const now = { ...(await rowsOn({ seeds: [1, 2, 3, 4, 5], fps: 60 })), ...(await rowsOn({ seeds: [1], fps: 30 })) };
  assert.deepEqual(rowsWorse(ROWS0, now), []);
});
