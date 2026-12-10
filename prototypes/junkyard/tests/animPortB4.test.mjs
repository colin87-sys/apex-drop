// The Shredders animation port, batch B4 (/mnt/project-files/animation-port/PLAN_REV.md section 7 B4, section 10.1): the
// wind-up by side (x.wind), the turning take-offs (x.popTurn) and the board pops (x.popBoard). Its registry entries and
// data, its sides, every id forced through its scenarios against the main branch (the T7 air rows, the pop window's own
// rows, T10 at touchdown, the throw's twist at popT 0.33, the ground rows of the snow pops), the switch scenarios, and
// today's look and the J rows with variants on (PLAN_REV.md 10.1 checks 2 and 3).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { POSEANIM } from '../src/config.js';
import { runScenario, scenarioMetrics, groundMetrics, SCENARIOS } from './jank.mjs';
import './animPortB4.scenarios.mjs';
import { createPoseAnim } from '../src/render/poseAnim/index.js';
import { createVariantPicker, LIB, EXT_IDS } from '../src/render/poseAnim/variants.js';
import { EXT_MOVES, EXT_BATCH } from '../src/render/poseAnim/ext/registry.js';
import B4, { EDGE, SPIN_AT, POP_T } from '../src/render/poseAnim/ext/b4Takeoff.js';
import { DATA } from '../src/render/poseAnim/shredClipData_b4.js';
import { pickSeqs, naturalHashes, rowsOn, rowsWorse, poseHash } from './animPortLib.mjs';

POSEANIM.ON = true;
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
const fx = (n) => JSON.parse(fs.readFileSync(path.join(here, 'fixtures', n), 'utf8'));
const DEG = 180 / Math.PI;
const MOVES = ['x.wind', 'x.popTurn', 'x.popBoard'];
const CLIPS = ['prepareleft', 'prepareright', 'takeoffleft', 'takeoffright', 'takeoffLeftFull', 'takeoffrightfull',
  'boardTakeoffLeft', 'boardTakeoffRight', 'jumpBoardFB', 'boardTakeoffFB'];
// the ids and the scenarios each is forced through (popCarve / perfectPop / corkPopped / spin540 and the batch's own)
const MATCH = {
  'x.wind.toe': ['xWindToe', 'windSpin'], 'x.wind.heel': ['xWindHeel'],
  'x.popTurn.turn': ['xPopSpinLip', 'xPopSpinLipR'], 'x.popTurn.full': ['spin540', 'xPopSpin540R'],
  'x.popBoard.board': ['xPopToe', 'xPopHeel', 'popCarve'], 'x.popBoard.snap': ['xPopFlat', 'perfectPop'], 'x.popBoard.snap2': ['xPopFlat', 'perfectPop'],
};
// the plan's shared scenarios where an id must not show (corkPopped's lip take-off is no pop; a cork is no spin for x.popTurn;
// a pop with a spin at 0.05 s is x.popTurn's, not x.popBoard's)
const NOCHANGE = { 'x.popBoard.snap': ['corkPopped', 'spin540'], 'x.popBoard.board': ['corkPopped'], 'x.popTurn.full': ['corkPopped', 'perfectPop'], 'x.popTurn.turn': ['popCarve'] };
const SUB_IDS = Object.keys(MATCH);

// a library where every existing move shows its main branch (so the EXT moves' `takeoff.pop` / `windup` / `shifty` own-main
// conditions hold under a forced EXT id) with the EXT moves as registered
const BLIB = Object.fromEntries(Object.entries(LIB).map(([k, M]) => [k, M.ext ? M : { ...M, subs: [] }]));

// ---- the registry, the data, the generator ----
test('B4 registry: three moves, ids x.*, every sub lists its clips, the 10 clips each in DATA with a src', () => {
  assert.deepEqual(Object.keys(B4.moves).sort(), [...MOVES].sort());
  for (const m of MOVES) { assert.ok(EXT_MOVES[m] && EXT_MOVES[m].ext, m); assert.equal(EXT_BATCH[m], 'b4'); assert.equal(EXT_MOVES[m].repeat, 'sub'); }
  const ids = MOVES.flatMap((m) => EXT_MOVES[m].subs.map((v) => v.id));
  assert.deepEqual([...ids].sort(), [...SUB_IDS].sort());
  for (const id of ids) assert.ok(EXT_IDS.includes(id), id);
  const listed = new Set(MOVES.flatMap((m) => EXT_MOVES[m].subs.flatMap((v) => v.clips)));
  assert.deepEqual([...listed].sort(), [...CLIPS].sort());
  for (const c of CLIPS) { assert.ok(DATA[c], c); assert.match(DATA[c].src, new RegExp(`^${c}@`)); assert.equal(DATA[c].delta, true); }
  assert.deepEqual(Object.keys(DATA).sort(), [...CLIPS].sort());
  for (const r of Object.values(DATA)) for (const f of r.frames) for (const k in f) assert.ok(Number.isFinite(f[k]) && (!/^(yaw|twist|side|bPitch|bYaw|bRoll)$/.test(k) || (f[k] > -Math.PI && f[k] <= Math.PI)), `${r.src} ${k}`);
  assert.deepEqual(Object.keys(B4.hooks).sort(), ['event', 'pop', 'rail', 'wind']);
});
test('B4 generated data: gen_shredClips.py on spec_b4.json reproduces shredClipData_b4.js byte for byte', { skip: !fs.existsSync('/home/user/shredclips/clips.json') && 'no /home/user/shredclips' }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b4gen-')), out = path.join(dir, 'shredClipData_b4.js');
  execFileSync('python3', ['-I', 'tools/shredders/gen_shredClips.py', 'tools/shredders/spec_b4.json', '--out', out], { cwd: root, stdio: 'ignore' });
  assert.equal(fs.readFileSync(out, 'utf8'), fs.readFileSync(path.join(root, 'src/render/poseAnim/shredClipData_b4.js'), 'utf8'));
});
test('B4 picks: existing moves pick as at the base (animPort-picks.json) with B4 registered; extForce main gives main', () => {
  const PICKS = fx('animPort-picks.json');
  assert.deepEqual(pickSeqs((s) => createVariantPicker({ seed: s }), PICKS.ctx), PICKS.picks);
  assert.deepEqual(pickSeqs((s) => createVariantPicker({ seed: s, extForce: 'main' }), PICKS.ctx), PICKS.picks);
  const P = createVariantPicker({ seed: 1, extForce: 'main' });
  for (const m of MOVES) { assert.equal(P.pick(m, { side: 1, turn: 360, dir: false, edge: 0 }), null); assert.equal(P.last[m], EXT_MOVES[m].main); }
  // the conditions: sides exclusive, turn / full by the turn and the set's direction, board by the edge
  const Q = createVariantPicker({ seed: 3 });
  const ids = (m, c, n = 60) => { const s = new Set(); for (let i = 0; i < n; i++) { Q.pick(m, c); s.add(Q.last[m]); } return [...s].sort(); };
  assert.deepEqual(ids('x.wind', { side: 1 }), ['x.wind.main', 'x.wind.toe']);
  assert.deepEqual(ids('x.wind', { side: -1 }), ['x.wind.heel', 'x.wind.main']);
  assert.deepEqual(ids('x.popTurn', { turn: 360, dir: false }), ['x.popTurn.main', 'x.popTurn.turn']);
  assert.deepEqual(ids('x.popTurn', { turn: 540, dir: false }), ['x.popTurn.full', 'x.popTurn.main']);
  assert.deepEqual(ids('x.popTurn', { turn: 180, dir: true }), ['x.popTurn.full', 'x.popTurn.main']);
  assert.deepEqual(ids('x.popBoard', { edge: EDGE }), ['x.popBoard.board', 'x.popBoard.main']);
  assert.deepEqual(ids('x.popBoard', { edge: 0.05 }), ['x.popBoard.main', 'x.popBoard.snap', 'x.popBoard.snap2']);
});

// ---- forced runs ----
const RUNS = new Map();
/** one scenario with every existing move on main and `id` forced (or 'main'); per frame the facts the checks read */
function forced(sc, id, { fps = 60 } = {}) {
  const k = `${sc}@${id}@${fps}`;
  if (RUNS.has(k)) return RUNS.get(k);
  const anim = createPoseAnim({ variants: createVariantPicker({ force: id, lib: BLIB }) });
  const ch = [], shown = new Set(), picks = new Set(), SC = SCENARIOS[sc];
  let landCh = null, wasAir = false, seen = 0, tkA = null;
  const run = runScenario(sc, { fps, keep: true, anim, onFrame: (pose, r, a) => {
    const vi = a.info.variants, S = vi.shown;
    for (const x in S) if (S[x] > 0.01) shown.add(x);
    for (const m in vi.ext) if (vi.ext[m]) picks.add(vi.ext[m]);
    // (the window's take-off, absolute: a ground window's first after its start, else the scenario's `from`)
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (tkA === null && e.type === 'takeoff' && (SC.ground ? r.time >= SC.ground.at : !SC.from || e.from === SC.from)) tkA = r.time;
    }
    ch.push({ t: r.time, wind: (S['x.wind.toe'] || 0) + (S['x.wind.heel'] || 0), mode: r.mode, twist: a.info.onCh.twist, yaw: a.info.onCh.yaw, bYaw: a.info.onCh.bYaw, bPitch: a.info.onCh.bPitch, steer: r.steer });
    if (landCh === null && wasAir && r.mode !== 'AIR') landCh = { ...a.info.onCh };
    wasAir = r.mode === 'AIR';
  } });
  const takeoffs = run.events.filter((e) => e.type === 'takeoff'), tk = takeoffs.length ? takeoffs[0].t : null;
  const out = { run, ch, shown, picks, landCh, tk, tkA, air: !SC.ground };
  RUNS.set(k, out);
  return out;
}
const WATCH = ['hipY', 'bend', 'lean', 'side', 'twist', 'bPitch', 'bYaw', 'bRoll', 'bY'];
// the T7 air rows (tests/poseVariants.test.mjs ROWS)
const ROWS = {
  J3: (m) => m.J3 <= 15, J4: (m) => m.J4 <= 14, J5: (m) => m.J5 <= 11, J6: (m) => m.J6 <= 11, J7: (m) => m.J7move <= 12 && m.J7bone <= 18,
  J8: (m) => m.J8 >= 0.34, J9: (m) => m.J9thigh <= 60 && m.J9arm <= 75, J12: (m) => m.J12 <= 0.2, J14: (m) => m.J14 < 1, J16: (m) => m.J16 <= 8,
};
/** the pop window (the first 0.45 s of the air): bone turn (deg), landmark move (cm), board nose move (cm) per frame, body space */
function popWindow(R) {
  const F = R.run.frames, B = R.run.bones, m = { bone: 0, move: 0, nose: 0 };
  for (let i = 1; i < F.length; i++) {
    const a = F[i - 1], b = F[i];
    if (a.mode !== 'AIR' || b.mode !== 'AIR' || b.t < R.tk || b.t > R.tk + 0.45 || b.held || a.held) continue;
    for (let k = 0; k < B.length; k++) { if (['board', 'nose', 'tail', 'root'].includes(B[k])) continue; m.bone = Math.max(m.bone, qang(a.q, b.q, k * 4)); }
    for (const k of Object.keys(b.body)) m.move = Math.max(m.move, Math.hypot(...b.body[k].map((v, j) => v - a.body[k][j])) * 100);
    m.nose = Math.max(m.nose, Math.hypot(...b.body.nose.map((v, j) => v - a.body.nose[j])) * 100);
  }
  return m;
}
function qang(a, b, o) { const d = Math.abs(a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3]); return 2 * Math.acos(Math.min(1, d)) * DEG; }
/** a channel at time t after the take-off (the frame nearest) */
const tkAbs = (R) => R.tkA;
const chAfter = (R, n, dt) => { const t0 = tkAbs(R); let best = R.ch[0]; for (const c of R.ch) if (Math.abs(c.t - t0 - dt) < Math.abs(best.t - t0 - dt)) best = c; return best[n]; };

for (const id of SUB_IDS) {
  test(`B4 forced ${id}: shown on ${MATCH[id].join(', ')}; the rows main passes; the pop window; wound out at touchdown`, { timeout: 300000 }, (tc) => {
    for (const sc of MATCH[id]) {
      const M = forced(sc, 'main'), S = forced(sc, id);
      assert.ok(S.picks.has(id) && S.shown.has(id), `${sc}: ${id} never shown (picked ${[...S.picks]}, shown ${[...S.shown]})`);
      assert.equal(M.shown.size, 0, `${sc}: main shows ${[...M.shown]}`);
      if (S.air) {
        const m = scenarioMetrics(M.run), s = scenarioMetrics(S.run);
        const bad = Object.entries(ROWS).filter(([, ok]) => ok(m) && !ok(s)).map(([k]) => k);
        tc.diagnostic(`${sc}: J3 ${s.J3.toFixed(1)} (main ${m.J3.toFixed(1)}), J4 ${s.J4.toFixed(1)} (${m.J4.toFixed(1)}), J16 ${s.J16.toFixed(1)} (${m.J16.toFixed(1)}), J9 ${s.J9thigh.toFixed(0)};${s.J9arm.toFixed(0)}, J14 ${s.J14.toFixed(2)}`);
        assert.deepEqual(bad, [], `${sc}: ${id} fails ${bad.join(', ')} that the main branch passes`);
      } else {
        const m = groundMetrics(M.run), s = groundMetrics(S.run);
        tc.diagnostic(`${sc}: hand-over roll ${s.hand.toFixed(2)} (main ${m.hand.toFixed(2)}), move ${s.handMove.toFixed(1)} (${m.handMove.toFixed(1)}), ride move ${s.move.toFixed(1)} (${m.move.toFixed(1)}), leg ${s.leg.toFixed(3)}, ankle ${s.ankle.toFixed(2)}`);
        // (J19 <= 4; J20 <= 10 on a lip's window, J20b <= 9 on a snow pop's; J21 <= 10: within the limit, or no worse than main by 2 %)
        const j20 = /^xWind|^windSpin/.test(sc) ? 10 : 9;
        assert.ok(s.hand <= Math.max(4, m.hand * 1.02), `${sc}: J19 roll step ${s.hand}`);
        assert.ok(s.handMove <= Math.max(j20, m.handMove * 1.02), `${sc}: J20 move ${s.handMove}`);
        assert.ok(s.move <= Math.max(10, m.move * 1.02), `${sc}: J21 move ${s.move}`);
        assert.ok(s.leg >= Math.min(0.34, m.leg) - 1e-3 && s.ankle < Math.max(1, m.ankle + 0.01), `${sc}: J8g legs ${s.leg} ankle ${s.ankle}`);
      }
      // the pop's own window (J3 / J4 / J16 by frame, the first 0.45 s of the air): within the T7 limits or no worse than main
      if (!id.startsWith('x.wind.')) {
        const pm = popWindow(M), ps = popWindow(S);
        tc.diagnostic(`${sc} pop window: bone ${ps.bone.toFixed(1)} (main ${pm.bone.toFixed(1)}), move ${ps.move.toFixed(1)} (${pm.move.toFixed(1)}), nose ${ps.nose.toFixed(1)} (${pm.nose.toFixed(1)})`);
        assert.ok(ps.bone <= Math.max(15, pm.bone * 1.02), `${sc}: pop bone ${ps.bone}`);
        assert.ok(ps.move <= Math.max(14, pm.move * 1.02), `${sc}: pop move ${ps.move}`);
        assert.ok(ps.nose <= Math.max(8, pm.nose * 1.02), `${sc}: pop nose ${ps.nose}`);
      }
      // T10: wound out by the touchdown
      if (M.landCh && S.landCh) {
        const off = Math.max(...WATCH.map((n) => Math.abs(S.landCh[n] - M.landCh[n])));
        tc.diagnostic(`${sc}: at touchdown ${(off * DEG).toFixed(1)} deg / ${(off * 100).toFixed(1)} cm from main`);
        assert.ok(off < 0.05, `${sc}: ${id} not wound out at touchdown (${off.toFixed(3)})`);
      }
      // the throw still matches the spin the sim started: the twist at popT 0.33 within 0.2 rad of today's
      if (id.startsWith('x.popTurn.')) {
        const d = Math.abs(chAfter(S, 'twist', POP_T) - chAfter(M, 'twist', POP_T));
        tc.diagnostic(`${sc}: twist at popT ${POP_T} ${(d * DEG).toFixed(1)} deg from main`);
        assert.ok(d <= 0.2, `${sc}: twist ${d.toFixed(3)} rad from today's at popT ${POP_T}`);
      }
    }
  });
}

test('B4 no change where an id does not apply: the forced id shows nothing and the pose is main\'s', { timeout: 300000 }, () => {
  for (const [id, L] of Object.entries(NOCHANGE)) for (const sc of L) {
    const M = forced(sc, 'main'), S = forced(sc, id);
    assert.equal(S.shown.size, 0, `${sc}: ${id} shows ${[...S.shown]}`);
    assert.equal(poseHash(S.run), poseHash(M.run), `${sc}: ${id} changes the pose`);
  }
});

// ---- sides and the switch scenarios ----
const naturalIds = (sc, seeds) => { const s = new Set(); for (const seed of seeds) { const anim = createPoseAnim({ variants: createVariantPicker({ seed }) }); runScenario(sc, { anim, onFrame: (p, r, a) => { const S = a.info.variants.shown; for (const x in S) if (S[x] > 0.01) s.add(x); } }); } return s; };
test('B4 sides: the wind-up by the approach\'s edge (toe: prepareleft\'s counter-wind, heel: prepareright\'s); the board pop by the take-off edge', { timeout: 300000 }, () => {
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
  const toe = naturalIds('xWindToe', seeds), heel = naturalIds('xWindHeel', seeds);
  assert.ok(toe.has('x.wind.toe') && !toe.has('x.wind.heel'), [...toe].join());
  assert.ok(heel.has('x.wind.heel') && !heel.has('x.wind.toe'), [...heel].join());
  // the forced toe wind turns the hips against today's (yaw toward -, as today's counter-twist for windSign > 0); heel the other way
  const yawDiff = (sc, id) => { const M = forced(sc, 'main'), S = forced(sc, id); return chAfter(S, 'yaw', -0.05) - chAfter(M, 'yaw', -0.05); };
  const dt = yawDiff('xWindToe', 'x.wind.toe'), dh = yawDiff('xWindHeel', 'x.wind.heel');
  assert.ok(dt < -0.1 && dh > 0.1, `yaw at the lip: toe ${dt.toFixed(3)}, heel ${dh.toFixed(3)}`);
  // the board pop: boardTakeoffRight (toe) turns the board's nose +bYaw, boardTakeoffLeft (heel) -bYaw
  const bDiff = (sc) => { const M = forced(sc, 'main'), S = forced(sc, 'x.popBoard.board'); return chAfter(S, 'bYaw', 0.3) - chAfter(M, 'bYaw', 0.3); };
  const bt = bDiff('xPopToe'), bh = bDiff('xPopHeel');
  assert.ok(bt > 0.08 && bh < -0.08, `bYaw at popT 0.3: toe ${bt.toFixed(3)}, heel ${bh.toFixed(3)}`);
});
test('B4 switch: ridden switch the side follows the carve at the lip (no extra flip); grabSwitch\'s rows with B4 natural', { timeout: 300000 }, () => {
  const sw = naturalIds('xWindToeSw', [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.ok(sw.has('x.wind.toe') && !sw.has('x.wind.heel'), [...sw].join());
  // the carve while the wind-up shows is toe (steer + : e >= 0) in the switch run as well
  const R = forced('xWindToeSw', 'x.wind.toe'), on = R.ch.filter((c) => c.wind > 0.01);
  const mean = on.reduce((a, c) => a + c.steer, 0) / Math.max(1, on.length);
  assert.ok(on.length > 10 && on[0].steer > 0 && mean > 0.2, `the wind-up is picked and shown on the toe edge (${on.length} frames, steer at its start ${on[0]?.steer}, mean ${mean})`);
  const bs = forced('xPopToeSw', 'x.popBoard.board'), bm = forced('xPopToeSw', 'main');
  assert.ok(chAfter(bs, 'bYaw', 0.3) - chAfter(bm, 'bYaw', 0.3) > 0.08, 'switch toe pop: the toe board clip');
  for (const seed of [1, 2, 3]) {
    const m = scenarioMetrics(runScenario('grabSwitch', { anim: createPoseAnim({ variants: createVariantPicker({ seed, extForce: 'main' }) }) }));
    const s = scenarioMetrics(runScenario('grabSwitch', { anim: createPoseAnim({ variants: createVariantPicker({ seed }) }) }));
    const bad = Object.entries(ROWS).filter(([, ok]) => ok(m) && !ok(s)).map(([k]) => k);
    assert.deepEqual(bad, [], `grabSwitch vseed ${seed}`);
  }
});

// ---- today's look and the J rows with variants on (PLAN_REV.md 10.1 checks 2 and 3) ----
test('B4 today\'s look: extForce main, every jank scenario\'s pose hash (vseed 1..3) equals animPort-natural.json', { timeout: 1200000 }, () => {
  const NAT = fx('animPort-natural.json');
  const got = naturalHashes({ seeds: [1, 2, 3], extForce: 'main' });
  for (const s of [1, 2, 3]) for (const n of NAT.names) assert.deepEqual(got[s][n], NAT.seeds[s][n], `vseed ${s} ${n}`);
});
test('B4 J rows with variants on and B4 natural (vseed 1..5 at 60 fps, vseed 1 at 30 fps): no pass fails, no fail worse', { timeout: 2400000 }, async (tc) => {
  const ROWSF = fx('animPort-rows.json').rows;
  const now = { ...(await rowsOn({ seeds: [1, 2, 3, 4, 5], fps: 60 })), ...(await rowsOn({ seeds: [1], fps: 30 })) };
  const bad = rowsWorse(ROWSF, now);
  let changed = 0; for (const k in ROWSF) for (const id in ROWSF[k]) if (JSON.stringify(now[k]?.[id]) !== JSON.stringify(ROWSF[k][id])) changed++;
  tc.diagnostic(`${changed} row values differ from B0's (natural picks now include B4's subs)`);
  assert.deepEqual(bad, []);
});
