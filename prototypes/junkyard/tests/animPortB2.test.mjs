// The Shredders animation port, batch B2 (/mnt/project-files/animation-port/PLAN_REV.md section 7, B2; acceptance 10.1):
// the front and back shifty bodies (ext/b2Shifty.js, move x.shifty). Checks: the move and its data; the measured sides
// (FS turns the nose toe-side; the toe end leans toe-side); each sub forced through its scenarios against the main
// branch on the same vseed (T7 rows, J16, the board's turn against the body at the twist's peak, T10 at touchdown);
// the take-off side (also riding switch); today's look with every EXT move on main; the J rows with variants on.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { scenarioMetrics } from './jank.mjs';
import { B2_SCENARIOS } from './animPortB2.scenarios.mjs';
import { naturalRun, naturalHashes, rowsOn, rowsWorse, clearRuns } from './animPortLib.mjs';
import { LIB } from '../src/render/poseAnim/variants.js';
import { EXT_MOVES, HOOKS } from '../src/render/poseAnim/ext/registry.js';
import { DATA } from '../src/render/poseAnim/shredClipData_b2.js';
import { FIT } from '../src/render/poseAnim/shredClipFit_b2.js';
import B2, { BODY, BYAW_MAX, debug } from '../src/render/poseAnim/ext/b2Shifty.js';
import { mirror } from '../src/render/poseAnim/ext/clipSample.js';
import { POSES, GRABS } from '../src/render/poseAnim/poses.js';
import { SHIFTY4 } from '../src/render/poseAnim/variants4.js';
import { solvePose } from '../src/render/poseAnim/solve.js';
import { createRiderAnim } from '../src/render/riderAnim.js';
import { Pose } from '../src/vendor/apex/pose.js';
import { riderWorld, mountWorld } from '../src/vendor/apex/ik.js';
import { arcs } from '../tools/shredders/fit_grabs.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
const fx = (n) => JSON.parse(fs.readFileSync(path.join(here, 'fixtures', n), 'utf8'));
const noClips = !fs.existsSync('/home/user/shredclips/clips.json') && 'no /home/user/shredclips (gen_shredClips.py header: the data setup)';

const FS_CLIPS = ['fsshiftyprepare', 'fsshifty', 'fsshiftyleft', 'fsshiftyright'];
const BS_CLIPS = ['bsshiftyprepare', 'bsshifty', 'bsshiftyleft', 'bsshiftyright'];

// ---- the move and its data ----
test('B2 move: x.shifty with x.shifty.fs / x.shifty.bs (weights 2, main 1, over shifty), one shifty hook, its clips shipped', () => {
  assert.deepEqual(Object.keys(B2.moves), ['x.shifty']);
  const M = EXT_MOVES['x.shifty'];
  assert.equal(M.batch, 'b2'); assert.equal(M.ext, true); assert.equal(M.repeat, 'sub'); assert.equal(LIB['x.shifty'], M);
  assert.equal(M.main, 'x.shifty.main'); assert.equal(M.mainWeight, 1); assert.deepEqual(M.over, ['shifty']);
  assert.deepEqual(M.subs.map((v) => [v.id, v.weight, v.clips]), [['x.shifty.fs', 2, FS_CLIPS], ['x.shifty.bs', 2, BS_CLIPS]]);
  assert.deepEqual(Object.keys(B2.hooks), ['shifty']); assert.ok(HOOKS.shifty.includes(B2.hooks.shifty));
  // every listed clip ships in a record (src), every record is a listed clip; deltas from airbase, no board yaw
  const src = Object.values(DATA).map((r) => r.src.split('@')[0]);
  assert.deepEqual([...src].sort(), [...FS_CLIPS, ...BS_CLIPS].sort());
  for (const [k, r] of Object.entries(DATA)) {
    assert.equal(r.delta, true, k); assert.equal(r.ref, 'airbase@0', k); assert.equal(r.fit, 'legs', k);
    for (const f of r.frames) { assert.ok(!('bYaw' in f), `${k}: no bYaw`); for (const [c, v] of Object.entries(f)) if (/^(yaw|twist|bend|lean|side|bPitch|bRoll)$/.test(c)) assert.ok(v > -Math.PI && v <= Math.PI, `${k} ${c}`); }
    assert.ok(FIT[k] && !FIT[k].cut && FIT[k].scale >= 0.5, `${k}: legs fit ${FIT[k] && FIT[k].report}`);
  }
  assert.equal(BODY, 0.6); assert.equal(BYAW_MAX, 1.03);
  const bytes = ['shredClipData_b2.js', 'shredClipFit_b2.js'].reduce((a, f) => a + fs.statSync(path.join(root, 'src/render/poseAnim', f)).size, 0);
  assert.ok(bytes < 20000, `${bytes} B`);
});

test('B2 generated files: gen_shredClips.py and fit_ext.mjs reproduce shredClipData_b2.js and shredClipFit_b2.js byte for byte', { skip: noClips, timeout: 120000 }, () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'b2gen-'));
  const d = path.join(tmp, 'data.js'), f = path.join(tmp, 'fit.js');
  execFileSync('python3', ['-I', 'tools/shredders/gen_shredClips.py', 'tools/shredders/spec_b2.json', '--out', d], { cwd: root, stdio: 'pipe' });
  assert.equal(fs.readFileSync(d, 'utf8'), fs.readFileSync(path.join(root, 'src/render/poseAnim/shredClipData_b2.js'), 'utf8'));
  execFileSync(process.execPath, ['tools/shredders/fit_ext.mjs', 'b2', '--out', f], { cwd: root, stdio: 'pipe' });
  assert.equal(fs.readFileSync(f, 'utf8'), fs.readFileSync(path.join(root, 'src/render/poseAnim/shredClipFit_b2.js'), 'utf8'));
});

// ---- the measured sides (PLAN_REV.md 3.4: measured, never from the names) ----
const L = createRiderAnim().pose.L, P = new Pose(L);
const solveAt = (d, by) => {
  const c = { ...POSES.AIR };
  for (const k in d) if (k in c) c[k] += d[k] * BODY;
  c.bYaw = (c.bYaw || 0) + by;
  const a = arcs({ ...c, reach: 0 }); a.noPull = true; solvePose(a, P, GRABS.indy);
  const w = (b) => { const p = [0, 0, 0]; riderWorld(P, b, p, [0, 0, 0, 1]); return p; }, m = (b) => { const p = [0, 0, 0]; mountWorld(P, b, p, [0, 0, 0, 1]); return p; };
  return { nose: m('noseTip'), chest: w('chest'), head: w('head') };
};
test('B2 sides: FS turns the nose toe-side (+X) with the sim twist negative; BS mirrored turns it heel-side; the toe end leans toe-side', () => {
  const fsLoop = DATA['x.shifty.fs.loop'].frames[0], bsLoop = { ...mirror(DATA['x.shifty.bs.loop'].frames[0]) };
  // the sub's board turn is today's: sh x SHIFTY4.BOARD; FS plays when sh < 0
  const fs_ = solveAt(fsLoop, -SHIFTY4.AMP * SHIFTY4.BOARD), bs_ = solveAt(bsLoop, SHIFTY4.AMP * SHIFTY4.BOARD);
  assert.ok(fs_.nose[0] > 0.3, `FS nose x ${fs_.nose[0].toFixed(3)}`);
  assert.ok(bs_.nose[0] < -0.3, `BS nose x ${bs_.nose[0].toFixed(3)}`);
  // the chest counter-turns against the board in both (FS twist > 0 with a negative board yaw, BS the mirror)
  assert.ok(fsLoop.twist > 0.5 && bsLoop.twist < -0.5);
  // the ends: FS toe = fsshiftyright, BS toe = bsshiftyleft mirrored; each leans the chest and the head further toward +X
  const fsT = solveAt(DATA['x.shifty.fs.right'].frames[0], -1), fsH = solveAt(DATA['x.shifty.fs.left'].frames[0], -1);
  const bsT = solveAt({ ...mirror(DATA['x.shifty.bs.left'].frames[0]) }, 1), bsH = solveAt({ ...mirror(DATA['x.shifty.bs.right'].frames[0]) }, 1);
  for (const [n, T, H] of [['FS', fsT, fsH], ['BS', bsT, bsH]]) {
    assert.ok(T.chest[0] - H.chest[0] > 0.02, `${n}: toe end chest x ${T.chest[0].toFixed(3)} vs heel ${H.chest[0].toFixed(3)}`);
    assert.ok(T.head[0] - H.head[0] > 0.02, `${n}: toe end head x ${T.head[0].toFixed(3)} vs heel ${H.head[0].toFixed(3)}`);
  }
});

// ---- each sub forced through its scenarios against the main branch (extForce main) on the same vseed ----
const ROWS = {
  J3: (m) => m.J3 <= 15, J4: (m) => m.J4 <= 14, J5: (m) => m.J5 <= 11, J6: (m) => m.J6 <= 11, J7: (m) => m.J7move <= 12 && m.J7bone <= 18,
  J8: (m) => m.J8 >= 0.34, J9: (m) => m.J9thigh <= 60 && m.J9arm <= 75, J12: (m) => m.J12 <= 0.2, J14: (m) => m.J14 < 1, J16: (m) => m.J16 <= 8,
};
const WATCH = ['hipY', 'bend', 'lean', 'side', 'twist', 'bPitch', 'bYaw', 'bRoll', 'bY'];
/** one run: its metrics, per frame the sim's twist and the shown board and hips yaw, the channels at the first touchdown
 * after the shifty, the ids shown, and debug's starts */
function runOf(sc, seed, opts) {
  const F = [], ids = new Set(), n0 = debug.n; let landCh = null, shifted = false;
  const run = naturalRun(sc, { seed, ...opts, onFrame: (p, r, a) => {
    const sh = r.tricks.view().shifty, c = a.info.onCh;
    if (Math.abs(sh) > 1e-3) shifted = true;
    F.push({ sh, rel: c.bYaw - c.yaw, by: c.bYaw });
    for (const id in a.info.variants.shown) if (a.info.variants.shown[id] > 0) ids.add(id);
    if (shifted && landCh === null && r.mode !== 'AIR') landCh = Object.fromEntries(WATCH.map((n) => [n, c[n]]));
  } });
  return { m: scenarioMetrics(run), F, ids, landCh, started: debug.n - n0, last: { ...debug } };
}
// vseeds where slice 4's shifty shows main on the shifty that has the sub's sign (FS: the first shifty of the run, the
// sim's twist negative; BS: xShiftySlow's second, positive, after a slice-4 sub on the first)
const CASES = [
  ['x.shifty.fs', 'xShifty', 1], ['x.shifty.fs', 'xShifty', 2], ['x.shifty.fs', 'xShiftySlow', 1], ['x.shifty.fs', 'xShiftyToe', 1],
  ['x.shifty.fs', 'xShiftyHeel', 1], ['x.shifty.fs', 'xShiftySwitch', 1], ['x.shifty.fs', 'xShiftySwitchHeel', 1],
  ['x.shifty.bs', 'xShiftySlow', 6], ['x.shifty.bs', 'xShiftySlow', 9],
];
for (const [id, sc, seed] of CASES) {
  test(`B2 T7 / J16 / board turn / T10: ${id} forced through ${sc} (vseed ${seed}) against main`, { timeout: 120000 }, (tc) => {
    const M = runOf(sc, seed, { extForce: 'main' }), S = runOf(sc, seed, { force: id });
    assert.ok(S.ids.has(id) && S.started >= 1 && S.last.id === id, `${sc}: ${id} never came up (${[...S.ids]})`);
    assert.equal(M.ids.size, 0, 'main: no EXT id shown');
    const bad = Object.entries(ROWS).filter(([, ok]) => ok(M.m) && !ok(S.m)).map(([k]) => k);
    tc.diagnostic(`J3 ${S.m.J3.toFixed(1)} (main ${M.m.J3.toFixed(1)}), J4 ${S.m.J4.toFixed(1)} (${M.m.J4.toFixed(1)}), J16 ${S.m.J16.toFixed(1)} (${M.m.J16.toFixed(1)}), J8 ${S.m.J8.toFixed(3)}, J14 ${S.m.J14.toFixed(2)}`);
    assert.deepEqual(bad, [], `${sc}: ${id} fails ${bad.join(', ')} that the main branch passes`);
    assert.ok(S.m.J16 <= 8 || S.m.J16 <= M.m.J16, `J16 ${S.m.J16.toFixed(1)} cm/frame`);
    // the board's turn against the hips at the twist's peak (the frame the main branch shows its largest board yaw
    // while the sub's sign of twist is on) within 0.15 rad of today's
    const sgn = id === 'x.shifty.fs' ? -1 : 1;
    let k = -1;
    M.F.forEach((f, i) => { if (Math.sign(f.sh) === sgn && Math.abs(f.sh) > 0.5 && (k < 0 || Math.abs(f.by) > Math.abs(M.F[k].by))) k = i; });
    assert.ok(k >= 0, 'a shifty of that sign');
    const off = Math.abs(S.F[k].rel - M.F[k].rel);
    tc.diagnostic(`at the peak: board against hips ${S.F[k].rel.toFixed(3)} rad (main ${M.F[k].rel.toFixed(3)}), off ${off.toFixed(3)}`);
    assert.ok(off <= 0.15, `board against the hips ${off.toFixed(3)} rad off today's`);
    // T10: wound out by the touchdown
    assert.ok(M.landCh && S.landCh, 'a touchdown');
    const t10 = Math.max(...WATCH.map((n) => Math.abs(S.landCh[n] - M.landCh[n])));
    tc.diagnostic(`at touchdown ${t10.toFixed(4)} off main`);
    assert.ok(t10 <= 0.05, `not wound out at touchdown (${t10.toFixed(3)})`);
  });
}
test('B2 a forced sub of the other side never plays against the board\'s turn (main shows)', () => {
  const S = runOf('xShifty', 1, { force: 'x.shifty.bs' }), M = runOf('xShifty', 1, { extForce: 'main' });
  assert.equal(S.ids.size, 0); assert.equal(S.started, 0); assert.deepEqual(S.F.map((f) => f.by), M.F.map((f) => f.by));
});

// ---- the take-off side, riding regular and switch (10.1 check 4) ----
test('B2 switch scenario: the end chosen is the take-off edge\'s side, regular and switch (toe and heel)', { timeout: 120000 }, (tc) => {
  for (const [sc, toe] of [['xShiftyToe', true], ['xShiftyHeel', false], ['xShiftySwitch', true], ['xShiftySwitchHeel', false]]) {
    const S = runOf(sc, 1, { force: 'x.shifty.fs' });
    tc.diagnostic(`${sc}: edge ${S.last.edge.toFixed(3)} -> ${S.last.toe ? 'toe' : 'heel'}`);
    assert.equal(S.started, 1, sc);
    // the carve's own side at the lip (e >= 0 toe, the steer held into it) and the shifty's end agree
    assert.ok(Math.abs(S.last.edge) >= 0.15 && (S.last.edge > 0) === toe, `${sc}: edge ${S.last.edge}`);
    assert.equal(S.last.toe, toe, sc);
  }
  // grabSwitch (no shifty in it) shows nothing of B2
  const G = runOf('grabSwitch', 1, { force: 'x.shifty.fs' });
  assert.equal(G.started, 0);
});

// ---- natural picks: every id is picked in the batch's scenarios ----
test('B2 natural picks: x.shifty.fs and x.shifty.bs each picked and shown in the batch scenarios (vseed 1..10)', { timeout: 300000 }, () => {
  const seen = new Set();
  for (let s = 1; s <= 10; s++) for (const sc of B2_SCENARIOS) for (const id of runOf(sc, s, {}).ids) if (id.startsWith('x.shifty.')) seen.add(id);  // other batches' ids show too once merged
  clearRuns();
  assert.deepEqual([...seen].sort(), ['x.shifty.bs', 'x.shifty.fs']);
});

// ---- today's look with variants on and every EXT move on main (10.1 check 2) ----
test('B2 today\'s look: extForce main, every jank scenario\'s pose hash (vseed 1..3) equals animPort-natural.json', { timeout: 1200000 }, () => {
  const NAT = fx('animPort-natural.json');
  const got = naturalHashes({ seeds: [1, 2, 3], names: NAT.names, extForce: 'main' });
  for (const s of [1, 2, 3]) for (const n of NAT.names) assert.deepEqual(got[s][n], NAT.seeds[s][n], `vseed ${s} ${n}`);
});

// ---- the J rows with variants on, natural picks (10.1 check 3) ----
test('B2 J rows with variants on (vseed 1..5 at 60 fps, vseed 1 at 30 fps): no passing row fails, no failing row worse', { timeout: 2400000 }, async (tc) => {
  const ROWS0 = fx('animPort-rows.json').rows;
  const now = { ...(await rowsOn({ seeds: [1, 2, 3, 4, 5], fps: 60 })), ...(await rowsOn({ seeds: [1], fps: 30 })) };
  const bad = rowsWorse(ROWS0, now);
  let same = 0, all = 0;
  for (const k in now) for (const id in now[k]) { all++; if (JSON.stringify(now[k][id]) === JSON.stringify(ROWS0[k] && ROWS0[k][id])) same++; }
  tc.diagnostic(`${same} of ${all} rows equal to the fixture`);
  assert.deepEqual(bad, []);
});
