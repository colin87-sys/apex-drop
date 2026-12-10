// The Shredders animation port, batch B1b (/mnt/project-files/animation-port/PLAN_REV.md section 7, B1b; 10.1): the grab
// tweak's sides. The library and its data (generated, angles unwrapped, the 5 cm first-frame rule and the toe / heel
// sides re-measured), the trigger (main grab, calm, air >= 1.3 s, the take-off edge's side), every id forced through its
// scenarios against the main branch (T7 rows, T8 grip, T10 touchdown, shown), the switch scenario, today's look with
// extForce 'main' (animPort-natural.json), and the J rows with variants on (animPort-rows.json, no row worse).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { POSEANIM, CONTROLS } from '../src/config.js';
import { runScenario, scenarioMetrics, SCENARIOS } from './jank.mjs';
import './animPortB1b.scenarios.mjs';
import { createPoseAnim } from '../src/render/poseAnim/index.js';
import { createVariantPicker, LIB, fits } from '../src/render/poseAnim/variants.js';
import { EXT_MOVES, BATCHES } from '../src/render/poseAnim/ext/registry.js';
import B1B, { SUBS, MOVE, PATHS, KEPT, DROP_FIRST, SCEN, AIR_MIN, EDGE } from '../src/render/poseAnim/ext/b1bTweakSide.js';
import { DATA } from '../src/render/poseAnim/shredClipData_b1b.js';
import { FIT } from '../src/render/poseAnim/shredClipFit_b1b.js';
import { POSES, GRABS, GRAB_BODY } from '../src/render/poseAnim/poses.js';
import { solvePose, gripOf } from '../src/render/poseAnim/solve.js';
import { riderWorld, mountWorld } from '../src/vendor/apex/ik.js';
import { Pose } from '../src/vendor/apex/pose.js';
import { createRiderAnim } from '../src/render/riderAnim.js';
import { arcs } from '../tools/shredders/fit_grabs.mjs';
import { naturalHashes, rowsOn, rowsWorse } from './animPortLib.mjs';

POSEANIM.ON = true;
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
const fx = (n) => JSON.parse(fs.readFileSync(path.join(here, 'fixtures', n), 'utf8'));
const DEG = 180 / Math.PI;
const IDS = Object.values(SUBS).flat().map((v) => v.id);
const CLIPS = ['indytweakleft', 'indytweakright', 'methodtweakleft', 'methodtweakright', 'tailgrabtweakright', 'mutetweakright', 'stalefishtweakleft',
  'stalefishtweakright', 'melontweakleft', 'melontweakright', 'nosegrabtweakright', 'crailtweak', 'crailtweakleft', 'crailtweakright', 'seatbelttweak',
  'seatbelttweakleft', 'seatbelttweakright'];
const grabOfId = (id) => Object.keys(SUBS).find((g) => SUBS[g].some((v) => v.id === id));

// ---- the library and its data ----
test('B1b library: 9 moves x.tweakSide.<g>, 17 subs over the 17 clips, weights 1, mainWeight 0.5, registered in LIB', () => {
  assert.equal(BATCHES.b1b, B1B);
  assert.deepEqual(Object.keys(B1B.moves).sort(), Object.values(MOVE).sort());
  assert.equal(IDS.length, 17); assert.equal(new Set(IDS).size, 17);
  assert.deepEqual(Object.values(SUBS).flat().map((v) => v.clip).sort(), [...CLIPS].sort());
  for (const [k, M] of Object.entries(B1B.moves)) {
    assert.ok(k.startsWith('x.') && M.main.startsWith('x.'), k);
    assert.equal(M.mainWeight, 0.5, k);
    assert.equal(EXT_MOVES[k].ext, true); assert.equal(EXT_MOVES[k].repeat, 'sub'); assert.equal(LIB[k], EXT_MOVES[k]);
    for (const v of M.subs) { assert.equal(v.weight, 1, v.id); assert.ok(v.id.startsWith('x.') && v.clips.length === 1, v.id); }
  }
  assert.equal(Object.keys(B1B.hooks).join(), 'grab');
  // the side filter: a toe edge fits only toe subs (and the Crail's / Seatbelt's base tweak), a small edge every sub
  for (const g in SUBS) {
    const M = B1B.moves[MOVE[g]], fit = (c) => M.subs.filter((v) => fits(v.when, c)).map((v) => v.id);
    assert.deepEqual(fit({ toe: true, heel: false }), SUBS[g].filter((v) => v.side !== 'heel').map((v) => v.id), g);
    assert.deepEqual(fit({ toe: false, heel: true }), SUBS[g].filter((v) => v.side !== 'toe').map((v) => v.id), g);
    assert.deepEqual(fit({ toe: true, heel: true }), SUBS[g].map((v) => v.id), g);
  }
});

test('B1b data: every record n:4 frame grab, a delta against its grab\'s tweak (Crail, Seatbelt: hold), angles in (-pi, pi]; fit abs angles too', () => {
  assert.deepEqual(Object.keys(DATA).sort(), [...CLIPS].sort());
  for (const c of CLIPS) {
    const r = DATA[c];
    assert.equal(r.frame, 'grab'); assert.equal(r.at, 'n:4'); assert.equal(r.delta, true); assert.equal(r.fit, 'grip'); assert.equal(r.frames.length, 4);
    assert.ok(r.src.startsWith(`${c}@`), r.src);
    assert.match(r.ref, /^(crail|seatbelt)@0\.33$|^[a-z]+tweak@0\.33$/, r.ref);
    for (const f of [...r.frames, ...FIT[c].frames.map((x) => x.abs)]) for (const k of ['yaw', 'twist', 'bend', 'lean', 'side', 'bPitch', 'bYaw', 'bRoll']) {
      if (k in f) assert.ok(f[k] > -Math.PI && f[k] <= Math.PI, `${c} ${k} ${f[k]}`);
    }
  }
  // the Melon's records are laid on the method's tweak: our melon's main tweak turns into a method
  assert.equal(CONTROLS.TWEAK_POSE_INTO.melon, 'method');
  assert.equal(FIT.melontweakleft.grab, 'method'); assert.equal(FIT.melontweakright.grab, 'method');
});

const CLIPS_JSON = '/home/user/shredclips/clips.json';
test('B1b generated files: gen_shredClips.py and fit_ext.mjs reproduce shredClipData_b1b.js and shredClipFit_b1b.js byte for byte',
  // (grabsrc: the Crail's and Seatbelt's records are fitted with their bodies kept out of the board, fit_grabs.mjs PEN: about
  // 1.7 h of the fit's checks)
  { skip: !fs.existsSync(CLIPS_JSON) && 'no /home/user/shredclips (gen_shredClips.py header: data setup)', timeout: 3 * 3600000 }, () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b1b-'));
    execFileSync('python3', ['-I', 'tools/shredders/gen_shredClips.py', 'tools/shredders/spec_b1b.json', '--out', path.join(dir, 'd.js')], { cwd: root, stdio: 'ignore' });
    assert.equal(fs.readFileSync(path.join(dir, 'd.js'), 'utf8'), fs.readFileSync(path.join(root, 'src/render/poseAnim/shredClipData_b1b.js'), 'utf8'));
    execFileSync('node', ['tools/shredders/fit_ext.mjs', 'b1b', '--out', path.join(dir, 'f.js')], { cwd: root, stdio: 'ignore' });
    assert.equal(fs.readFileSync(path.join(dir, 'f.js'), 'utf8'), fs.readFileSync(path.join(root, 'src/render/poseAnim/shredClipFit_b1b.js'), 'utf8'));
  });

// the solved toy pose of a body / board set with the grab hand on its grip: joints and the board's tips (rider frame)
const P0 = new Pose(createRiderAnim().pose.L);
const JOINTS = ['hips', 'torso', 'chest', 'head', 'kneeL', 'kneeR', 'footL', 'footR', 'handL', 'handR', 'elbowL', 'elbowR'];
const solved = (c, G) => {
  solvePose(arcs({ ...POSES.GRAB, ...c, reach: 1, noPull: true }), P0, G);
  const o = {};
  for (const j of JOINTS) { const p = [0, 0, 0]; riderWorld(P0, j, p, [0, 0, 0, 1]); o[j] = p; }
  for (const m of ['noseTip', 'tailTip']) { const p = [0, 0, 0]; mountWorld(P0, m, p, [0, 0, 0, 1]); o[m] = p; }
  return o;
};
const far = (a, b) => Math.max(...Object.keys(a).map((j) => Math.hypot(a[j][0] - b[j][0], a[j][1] - b[j][1], a[j][2] - b[j][2])));

test('B1b 5 cm rule: a path keeps its first frame only when it is within 5 cm of the main tweak\'s start (the hold) or target', (tc) => {
  for (const c of CLIPS) {
    const F = FIT[c], G = GRABS[F.grab], GB = GRAB_BODY[F.grab];
    const first = solved(F.frames[0].abs, G), d = Math.min(far(first, solved(GB.hold, G)), far(first, solved(GB.tweak, G)));
    tc.diagnostic(`${c}: first frame ${(d * 100).toFixed(1)} cm from the main tweak`);
    assert.equal(!!DROP_FIRST[c], d > 0.05, c);
    assert.equal(PATHS[c].frames.length, DROP_FIRST[c] ? 3 : 4);
    assert.equal(KEPT[c].w, Math.min(...F.frames.slice(DROP_FIRST[c] ? 1 : 0).map((x) => x.w)));
  }
  // the fit's cut (least turn kept under half): only indytweakleft (its second frame keeps 25 % of Shredders' turn)
  assert.deepEqual(CLIPS.filter((c) => KEPT[c].cut), ['indytweakleft']);
  for (const subs of Object.values(SUBS)) for (const v of subs) assert.equal(B1B.moves[MOVE[grabOfId(v.id)]].subs.find((x) => x.id === v.id).cut, KEPT[v.clip].cut);
});

test('B1b toe / heel: measured (the solved head and chest X against the main tweak target over the kept frames), never from the name', (tc) => {
  const sideX = (c) => {
    const F = FIT[c], G = GRABS[F.grab], T = solved(GRAB_BODY[F.grab].tweak, G), fr = PATHS[c].frames;
    return fr.reduce((s, f) => { const p = solved(f, G); return s + (p.head[0] - T.head[0] + p.chest[0] - T.chest[0]) / 2; }, 0) / fr.length;
  };
  for (const [g, subs] of Object.entries(SUBS)) {
    const x = Object.fromEntries(subs.map((v) => [v.clip, sideX(v.clip)]));
    tc.diagnostic(`${g}: ${subs.map((v) => `${v.clip} ${(x[v.clip] * 100).toFixed(1)} cm (${v.side || 'either'})`).join(', ')}`);
    const sided = subs.filter((v) => v.side);
    if (sided.length === 2) {
      const [a, b] = sided, toe = x[a.clip] > x[b.clip] ? a : b;
      assert.equal(toe.side, 'toe', `${g}: ${toe.clip} is further toward the toes`);
    } else assert.equal(sided[0].side, x[sided[0].clip] >= 0 ? 'toe' : 'heel', g);
  }
});

// ---- the trigger, on the hook itself with a stand-in X ----
function fakeX(over = {}) {
  const calls = [];
  const X = { calls, picks: [], mixP: (p, w) => calls.push(['mix', w]), sample: (rec, ph) => rec.frames[0], shown: (id, w) => calls.push(['shown', id, w]),
    pick(move, ctx) { const M = LIB[move]; X.picks.push([move, { ...ctx }]); const v = M.subs.find((s) => fits(s.when, ctx)); return over.pickMain ? null : v; },
    ownMain: () => over.own ?? true, grabNew: true, tw: 0.1, held: 'indy', grabOn: true, inSpin: false, airTotal: 2, takeoffEdge: 0,
    grabT: 0.5, tweakAt: 0.35, gOut: 1, vOut: 1, extFit: 1, extGrabOn: false };
  for (const k in over) if (k !== 'own' && k !== 'pickMain') X[k] = over[k];
  return X;
}
const hook = B1B.hooks.grab, S0 = { tp: { omega: 100 } }, TR0 = { active: null };
test('B1b trigger: picks once at the tweak\'s start, only on a main grab in a calm air >= 1.3 s, side from the take-off edge', () => {
  let X = fakeX(); hook(1 / 60, S0, TR0, X);
  assert.equal(X.picks.length, 1); assert.deepEqual(X.picks[0], ['x.tweakSide.indy', { toe: true, heel: true }]);
  assert.ok(X.extGrabOn && X.calls.some((c) => c[0] === 'mix' && Math.abs(c[1] - 0.1) < 1e-12));
  X.grabNew = false; hook(1 / 60, S0, TR0, X); assert.equal(X.picks.length, 1, 'once per grab');
  X = fakeX({ takeoffEdge: 0.2 }); hook(1 / 60, S0, TR0, X); assert.deepEqual(X.picks[0][1], { toe: true, heel: false });
  X = fakeX({ takeoffEdge: -0.2 }); hook(1 / 60, S0, TR0, X); assert.deepEqual(X.picks[0][1], { toe: false, heel: true });
  X = fakeX({ takeoffEdge: EDGE - 1e-6 }); hook(1 / 60, S0, TR0, X); assert.deepEqual(X.picks[0][1], { toe: true, heel: true });
  for (const [why, X2, s, tr] of [
    ['before the tweak', fakeX({ tw: 0 }), S0, TR0], ['a sub-branch grab', fakeX({ own: false }), S0, TR0], ['a short air', fakeX({ airTotal: AIR_MIN - 0.01 }), S0, TR0],
    ['a fast turn', fakeX(), { tp: { omega: 450 } }, TR0], ['a spin', fakeX(), S0, { active: 'spin' }], ['a flip', fakeX(), S0, { active: 'flip' }],
    ['in a spin', fakeX({ inSpin: true }), S0, TR0], ['a grab without its tweak data', fakeX({ held: 'japan' }), S0, TR0], ['the hand let go', fakeX({ grabOn: false }), S0, TR0],
  ]) { hook(1 / 60, s, tr, X2); assert.equal(X2.picks.length, 0, why); assert.equal(X2.calls.length, 0, why); }
  // main picked: nothing laid on
  X = fakeX({ pickMain: true }); hook(1 / 60, S0, TR0, X); assert.equal(X.picks.length, 1); assert.equal(X.calls.length, 0); assert.equal(X.extGrabOn, false);
  // a new latch decides again
  X = fakeX(); hook(1 / 60, S0, TR0, X); X.grabNew = true; hook(1 / 60, S0, TR0, X); assert.equal(X.picks.length, 2);
  // the weight: tw x gOut x vOut x extFit
  X = fakeX({ tw: 0.8, gOut: 0.9, vOut: 0.5, extFit: 0.7 }); hook(1 / 60, S0, TR0, X);
  assert.ok(Math.abs(X.calls.find((c) => c[0] === 'mix')[1] - 0.8 * 0.9 * 0.5 * 0.7) < 1e-12);
});

// ---- each id forced through its scenarios against the main branch (10.1 check 3) ----
const ROWS = { J3: [(m) => m.J3, 15, 0.5], J4: [(m) => m.J4, 14, 0.5], J5: [(m) => m.J5, 11, 0.5], J6: [(m) => m.J6, 11, 0.5], J7move: [(m) => m.J7move, 12, 0.5],
  J7bone: [(m) => m.J7bone, 18, 0.5], J9thigh: [(m) => m.J9thigh, 60, 2], J9arm: [(m) => m.J9arm, 75, 2], J12: [(m) => m.J12, 0.2, 0.02], J14: [(m) => m.J14, 1, 0.1], J16: [(m) => m.J16, 8, 0.3] };
const WATCH = ['hipY', 'bend', 'lean', 'side', 'twist', 'bPitch', 'bYaw', 'bRoll', 'bY'];
const ONLY = Object.fromEntries(Object.entries(EXT_MOVES).filter(([, M]) => M.batch === 'b1b')); // the batch's moves alone: every grab shows its main branch
function forced(sc, id) {
  const grip = [], times = [], shown = [], chs = [];
  let fi = 0, landAt = null, landCh = null, wasAir = false, peak = 0;
  const anim = createPoseAnim({ variants: createVariantPicker({ force: id, lib: ONLY }) });
  const run = runScenario(sc, { anim, onFrame: (pose, r, a) => {
    fi++; times[fi] = r.time; chs[fi] = WATCH.map((n) => a.info.onCh[n]);
    const tr = r.tricks.view(), S = a.info.variants.shown;
    if (id !== 'main') { shown[fi] = S[id] || 0; peak = Math.max(peak, shown[fi]); }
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
    wasAir = r.mode === 'AIR' && (tr.active || tr.grab || wasAir);
  } });
  return { m: scenarioMetrics(run), grip, times, landAt, landCh, peak, shown, run, chs };
}
const cache = {};
const once = (sc, id) => cache[`${sc}|${id}`] || (cache[`${sc}|${id}`] = forced(sc, id));
/** m: the main branch's own hand misses (shredGrabFit.js: the stalefish never reaches; variants.js CONTACT.SLACK) */
const GRIP_EXTRA = { stalefish: 0.17 };
function judge(sc, id) {
  const g = grabOfId(id), M = once(sc, 'main'), S = once(sc, id), bad = [];
  for (const [k, [f, lim, marg]] of Object.entries(ROWS)) { const s = f(S.m), m = f(M.m); if (s > lim && (m <= lim || s > m + marg)) bad.push(`${k} ${s.toFixed(2)} (main ${m.toFixed(2)})`); }
  if (S.m.J8 < 0.34 && (M.m.J8 >= 0.34 || S.m.J8 < M.m.J8 - 0.003)) bad.push(`J8 ${S.m.J8.toFixed(3)} (main ${M.m.J8.toFixed(3)})`);
  // T8: on the frames the main branch's hand is on its grip (3 cm; stalefish + 0.17 m slack, PLAN_REV.md 10.1), before its
  // own wind-out, the forced hand within that limit or the main's own distance + 1 cm
  let n = 0, worst = 0, over = -1;
  for (const k of M.grip.keys()) if (M.grip[k] != null && (M.landAt === null || M.times[k] <= M.landAt - 0.45)) {
    const lim = 0.03 + (GRIP_EXTRA[g] || 0);
    if (M.grip[k] > lim) continue;
    const a = S.grip[k] ?? 1; n++; worst = Math.max(worst, a); over = Math.max(over, a - Math.max(lim, M.grip[k] + 0.01));
  }
  const off = M.landCh && S.landCh ? Math.max(...WATCH.map((c) => Math.abs(S.landCh[c] - M.landCh[c]))) : null;
  // how far the picture moves from the main branch's (the largest body / board channel difference, rad or m)
  let diff = 0;
  for (const k of S.chs.keys()) if (S.chs[k] && M.chs[k]) for (let i = 0; i < WATCH.length; i++) diff = Math.max(diff, Math.abs(S.chs[k][i] - M.chs[k][i]));
  return { M, S, bad, n, worst, over, off, diff };
}

for (const id of IDS) {
  const g = grabOfId(id);
  test(`B1b T7 / T8 / T10: ${id} forced through ${SCEN[g].join(', ')} and grabSwitch`, { timeout: 600000 }, (tc) => {
    for (const sc of [...SCEN[g], 'grabSwitch']) {
      const r = judge(sc, id);
      tc.diagnostic(`${sc}: shown peak ${r.S.peak.toFixed(2)}, largest change from main ${r.diff.toFixed(3)}; J3 ${r.S.m.J3.toFixed(1)} (main ${r.M.m.J3.toFixed(1)}), J8 ${r.S.m.J8.toFixed(3)} (${r.M.m.J8.toFixed(3)}), J9 ${r.S.m.J9thigh.toFixed(0)};${r.S.m.J9arm.toFixed(0)} (${r.M.m.J9thigh.toFixed(0)};${r.M.m.J9arm.toFixed(0)}), J14 ${r.S.m.J14.toFixed(2)} (${r.M.m.J14.toFixed(2)}), J16 ${r.S.m.J16.toFixed(1)} (${r.M.m.J16.toFixed(1)}); grip ${(r.worst * 100).toFixed(1)} cm over ${r.n} frames; touchdown ${r.off == null ? '-' : (r.off * DEG).toFixed(1) + ' deg'}`);
      assert.deepEqual(r.bad, [], `${sc}: ${id} breaks ${r.bad.join(', ')}`);
      if (sc === 'grabSwitch') { assert.ok(r.S.peak < 0.5, 'grabSwitch changes grab every 0.3 s: no tweak shows'); continue; }
      assert.ok(r.S.peak >= 0.5, `${sc}: ${id} never shown at half weight (peak ${r.S.peak.toFixed(2)})`);
      assert.ok(r.diff > 0.01, `${sc}: ${id} does not change the picture (${r.diff})`);
      assert.ok(r.n > 3 && r.over <= 0, `${sc}: ${id} hand ${(r.worst * 100).toFixed(1)} cm off the grip (${(r.over * 100).toFixed(1)} cm past the main's)`);
      assert.ok(r.off !== null && r.off < 0.05, `${sc}: ${id} not wound out at touchdown (${r.off})`);
      // the sim is untouched: the same events as the main branch
      assert.deepEqual(r.S.run.events, r.M.run.events, `${sc}: events`);
    }
  });
}

// ---- the switch scenario (10.1 check 4) ----
test('B1b switch: the side picked is the carve\'s side at the lip, regular and riding switch (natural picks)', { timeout: 600000 }, (tc) => {
  for (const sc of ['xTweakIndyToe', 'xTweakIndyHeel', 'xTweakIndyToeSw', 'xTweakIndyHeelSw']) {
    let seen = 0;
    for (const seed of [1, 4, 5, 6, 7, 8]) {
      const anim = createPoseAnim({ variants: createVariantPicker({ seed }) });
      const up = anim.update, ring = [];
      let lipEdge = null, wasAir = false, edgeAt = null, swAt = null, ext = null;
      // the edge as the animator's own carve reads it (s.carve.edge, else the steer), its mean over the last 0.3 s on the
      // snow at each take-off; the one of the air whose tweak side is picked is kept
      anim.update = function (dt, s) {
        if (s.mode !== 'AIR') { ring.push([dt, s.carve ? s.carve.edge ?? 0 : s.steer || 0]); if (ring.length > 64) ring.shift(); }
        else if (!wasAir) { let se = 0, st = 0; for (let i = ring.length - 1; i >= 0 && st < 0.3 - 1e-9; i--) { se += ring[i][1] * ring[i][0]; st += ring[i][0]; } lipEdge = se / st; }
        wasAir = s.mode === 'AIR';
        return up.call(this, dt, s);
      };
      runScenario(sc, { anim, onFrame: (p, r, a) => { const x = a.info.variants.ext['x.tweakSide.indy']; if (x && ext === null) { ext = x; edgeAt = lipEdge; swAt = !!r.switch; } } });
      if (ext === null) continue;
      assert.equal(swAt, sc.endsWith('Sw'), `${sc}: rides ${sc.endsWith('Sw') ? 'switch' : 'regular'} in that air`);
      assert.ok(Math.abs(edgeAt) >= EDGE, `${sc}: the edge at the lip ${edgeAt}`);
      if (ext === 'x.tweakSide.indy.main') continue;
      seen++;
      tc.diagnostic(`${sc} vseed ${seed}: edge ${edgeAt.toFixed(2)} -> ${ext}`);
      assert.equal(ext, edgeAt >= 0 ? 'x.indy.tweakToe' : 'x.indy.tweakHeel', `${sc} vseed ${seed}`);
    }
    assert.ok(seen > 0, `${sc}: no tweak side came up`);
  }
});

test('B1b combined with B1a (x.lean then the tweak side, 10.2): run by whichever merges second', { skip: Object.keys(BATCHES.b1a.moves).length === 0 && 'B1a is not on this branch (its module is the empty stub): the merger runs this row' }, () => {
  for (const sc of ['xTweakMute', 'tapGrabIndy']) {
    const nat = forced(sc, 'main'); // with B1a present the picker's library would hold both; the merger extends this row
    assert.ok(nat.m.J3 <= 15);
  }
});

// ---- today's look with variants on, extForce 'main' (10.1 check 2) ----
test('B1b today\'s look: every jank scenario\'s pose hash with variants on and extForce \'main\' (vseed 1..3) equals animPort-natural.json', { timeout: 1800000 }, () => {
  const NAT = fx('animPort-natural.json');
  const got = naturalHashes({ seeds: [1, 2, 3], extForce: 'main' });
  for (const s of [1, 2, 3]) for (const n of NAT.names) assert.deepEqual(got[s][n], NAT.seeds[s][n], `vseed ${s} ${n}`);
});

// ---- the J rows with variants on, natural picks (10.1 check 3) ----
test('B1b J rows with variants on (vseed 1..5 at 60 fps, vseed 1 at 30 fps): no passing row fails, no failing row worse', { timeout: 3600000 }, async (tc) => {
  const ROWS0 = fx('animPort-rows.json').rows;
  const now = { ...(await rowsOn({ seeds: [1, 2, 3, 4, 5], fps: 60 })), ...(await rowsOn({ seeds: [1], fps: 30 })) };
  let changed = 0;
  for (const k in ROWS0) for (const id in ROWS0[k]) if (JSON.stringify(now[k]?.[id]) !== JSON.stringify(ROWS0[k][id])) changed++;
  tc.diagnostic(`${changed} row values differ from the B0 fixture (the tweak sides now show)`);
  assert.deepEqual(rowsWorse(ROWS0, now), []);
});
