// The Shredders animation port, batch B0 (/mnt/project-files/animation-port/PLAN_REV.md section 6): the picker's EXT
// rules (P1-P7), the registry and its stubs, the clip sampler, the hook points, today's look with variants on (natural
// hashes and the J rows against the fixtures captured on a3a8596b), and the Shredders tools (shredFrames, gen_shredClips,
// the fit_grabs refactor, fit_ext, count_used).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { POSEANIM } from '../src/config.js';
import { runScenario, SCENARIOS } from './jank.mjs';
import { createPoseAnim } from '../src/render/poseAnim/index.js';
import { createVariantPicker, LIB, SIDEWAYS, EXT_IDS, EXT_MAIN_IDS, variantsFromParams } from '../src/render/poseAnim/variants.js';
import { buildRegistry, BATCHES, HOOKS, HOOK_POINTS, EXT_MOVES } from '../src/render/poseAnim/ext/registry.js';
import { sample, mirror, SIDEWAYS as SIDEWAYS_X } from '../src/render/poseAnim/ext/clipSample.js';
import { pickSeqs, BASE_MOVES, poseHash, naturalHashes, NATURAL_NAMES, rowsOn, rowsWorse } from './animPortLib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
const fx = (n) => JSON.parse(fs.readFileSync(path.join(here, 'fixtures', n), 'utf8'));
const PICKS = fx('animPort-picks.json');
const BATCH_IDS = ['b1a', 'b1b', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7'];

// a test library: the base library plus fake EXT moves (as a batch would register them)
const one = (id, w = 1, when) => ({ id, weight: w, ...(when ? { when } : {}) });
const FAKE = buildRegistry({
  t: {
    moves: {
      'x.grab.indy': { main: 'x.indy.main', subs: [one('x.indy.leanToe'), one('x.indy.leanHeel')] },
      'x.solo': { main: 'x.solo.main', mainWeight: 0, subs: [one('x.solo.a')] },
      'x.heavy': { main: 'x.heavy.main', subs: [one('x.heavy.a', 2)] },
    },
    hooks: {},
  },
});
const TLIB = { ...LIB, ...FAKE.moves };

// ---- 6.1 the picker ----
test('B0 P1: one sub with mainWeight 0 is picked every time (no strict alternation for EXT moves)', () => {
  const P = createVariantPicker({ seed: 3, lib: TLIB });
  for (let i = 0; i < 12; i++) assert.equal(P.pick('x.solo', {})?.id, 'x.solo.a');
});
test('B0 P2: a sub at weight 2 against main 1 takes 0.62..0.74 of the picks (seeds 1..10 x 300)', () => {
  let sub = 0, n = 0;
  for (let s = 1; s <= 10; s++) { const P = createVariantPicker({ seed: s, lib: TLIB }); for (let i = 0; i < 300; i++, n++) if (P.pick('x.heavy', {})) sub++; }
  const share = sub / n;
  assert.ok(share >= 0.62 && share <= 0.74, `share ${share}`);
});
test('B0 P3: two subs: never the same sub twice in a row while both fit; main may repeat', () => {
  let mainTwice = 0;
  for (let s = 1; s <= 10; s++) {
    const P = createVariantPicker({ seed: s, lib: TLIB });
    let prev = null;
    for (let i = 0; i < 300; i++) {
      const id = P.pick('x.grab.indy', {})?.id ?? 'x.indy.main';
      if (id !== 'x.indy.main') assert.notEqual(id, prev, `seed ${s} pick ${i}`);
      else if (prev === 'x.indy.main') mainTwice++;
      prev = id;
    }
  }
  assert.ok(mainTwice > 0, 'main is never excluded by the no-repeat rule');
});
test('B0 P4: every existing move picks exactly as the base picker (tests/fixtures/animPort-picks.json)', () => {
  assert.deepEqual([...BASE_MOVES].sort(), [...PICKS.moves].sort(), 'the base library\'s moves');
  assert.deepEqual(pickSeqs((s) => createVariantPicker({ seed: s }), PICKS.ctx), PICKS.picks);
  // with EXT moves in the library too
  assert.deepEqual(pickSeqs((s) => createVariantPicker({ seed: s, lib: TLIB }), PICKS.ctx), PICKS.picks);
});
test('B0 P5: a forced id: EXT moves that do not own it give main; existing moves as at the base; an owned EXT id is given', () => {
  const ctxs = { ...PICKS.ctx, 'x.grab.indy': PICKS.ctx['grab.indy'] ?? Array(40).fill({}), 'x.heavy': Array(40).fill({}) };
  const got = pickSeqs((s) => createVariantPicker({ seed: s, lib: TLIB, force: 'indy.poke' }), ctxs);
  for (const m of BASE_MOVES) {
    if (m === 'grab.indy') { for (const s in got[m]) assert.ok(got[m][s].every((id) => id === 'indy.poke'), 'grab.indy forced'); }
    else assert.deepEqual(got[m], PICKS.picks[m], `${m} picks naturally as at the base`);
  }
  for (const s in got['x.grab.indy']) assert.ok(got['x.grab.indy'][s].every((id) => id === 'x.indy.main'));
  for (const s in got['x.heavy']) assert.ok(got['x.heavy'][s].every((id) => id === 'x.heavy.main'));
  const P = createVariantPicker({ seed: 1, lib: TLIB, force: 'x.indy.leanToe' });
  for (let i = 0; i < 5; i++) { assert.equal(P.pick('x.grab.indy', {})?.id, 'x.indy.leanToe'); assert.equal(P.pick('x.heavy', {}), null); assert.equal(P.last['x.heavy'], 'x.heavy.main'); }
});
test('B0 P6: extForce main: every EXT move gives main; existing moves equal the same picker without it', () => {
  assert.deepEqual(pickSeqs((s) => createVariantPicker({ seed: s, lib: TLIB, extForce: 'main' }), PICKS.ctx), PICKS.picks);
  const P = createVariantPicker({ seed: 2, lib: TLIB, extForce: 'main' });
  for (let i = 0; i < 20; i++) for (const m of Object.keys(FAKE.moves)) { assert.equal(P.pick(m, {}), null); assert.equal(P.last[m], FAKE.moves[m].main); }
  // a forced owned EXT id is still main under extForce
  const Q = createVariantPicker({ seed: 2, lib: TLIB, extForce: 'main', force: 'x.indy.leanToe' });
  assert.equal(Q.pick('x.grab.indy', {}), null);
});
test('B0 P7: EXT picks call log only with logExt; existing moves log as before', () => {
  for (const logExt of [false, true]) {
    const calls = [];
    const P = createVariantPicker({ seed: 1, lib: TLIB, log: (m) => calls.push(m), logExt });
    P.pick('x.heavy', {}); P.pick('x.grab.indy', {}); P.pick(BASE_MOVES[0], {});
    assert.deepEqual(calls, logExt ? ['x.heavy', 'x.grab.indy', BASE_MOVES[0]] : [BASE_MOVES[0]]);
  }
  const P = variantsFromParams(new URLSearchParams('variants=1&variantdebug=1'), { ...POSEANIM }, () => {});
  assert.ok(P && typeof P.mainOf === 'function');
});

// ---- the registry and the stubs ----
test('B0 registry: 8 batch modules, every EXT move stamped and owned by its batch, every hook point present', () => {
  // the stubs were empty at B0; once the batches landed each module fills its own entry (animPort<B>.test.mjs checks the content)
  assert.deepEqual(Object.keys(BATCHES), BATCH_IDS);
  for (const b of BATCH_IDS) { assert.ok(BATCHES[b] && BATCHES[b].moves && BATCHES[b].hooks, b); for (const m in BATCHES[b].moves) assert.ok(EXT_MOVES[m], `${b}: ${m} stamped`); }
  assert.deepEqual(Object.keys(HOOKS).sort(), [...HOOK_POINTS].sort());
  const files = { b1a: 'b1aGrabLean', b1b: 'b1bTweakSide', b2: 'b2Shifty', b3: 'b3Spin', b4: 'b4Takeoff', b5: 'b5AirLand', b6: 'b6Ground', b7: 'b7RideLife' };
  for (const [b, f] of Object.entries(files)) {
    assert.ok(fs.existsSync(path.join(root, 'src/render/poseAnim/ext', `${f}.js`)), f);
    assert.ok(fs.existsSync(path.join(root, 'src/render/poseAnim', `shredClipData_${b}.js`)), `shredClipData_${b}.js`);
  }
});
test('B0 registry: buildRegistry stamps EXT moves and refuses bad ones', () => {
  const M = FAKE.moves['x.grab.indy'];
  assert.equal(M.ext, true); assert.equal(M.repeat, 'sub'); assert.equal(M.batch, 't');
  const bad = [
    { a: { moves: { 'grab.y': { main: 'x.m', subs: [] } }, hooks: {} } }, // key without x.
    { a: { moves: { 'x.y': { main: 'x.m', subs: [one('y.sub')] } }, hooks: {} } }, // id without x.
    { a: { moves: { 'x.y': { main: 'x.m', subs: [one('x.s'), one('x.s')] } }, hooks: {} } }, // id twice
    { a: { moves: { 'x.y': { main: 'x.m', subs: [] } }, hooks: {} }, b: { moves: { 'x.y': { main: 'x.n', subs: [] } }, hooks: {} } }, // move in two batches
    { a: { moves: { 'x.y': { subs: [] } }, hooks: {} } }, // no main
    { a: { moves: {}, hooks: { nowhere: () => {} } } }, // unknown hook point
    { a: { moves: {}, hooks: { ride: 3 } } }, // not a function
  ];
  for (const B of bad) assert.throws(() => buildRegistry(B), undefined, JSON.stringify(B));
  const ok = buildRegistry({ a: { moves: {}, hooks: { ride: () => {}, event: () => {} } }, b: { moves: {}, hooks: { ride: () => {} } } });
  assert.equal(ok.hooks.ride.length, 2); assert.equal(ok.hooks.event.length, 1);
});
test('B0 lint: batch modules write through X only (no ch.x, want[, want., no import of index.js)', () => {
  const dir = path.join(root, 'src/render/poseAnim/ext');
  const files = fs.readdirSync(dir).filter((f) => /^b.*\.js$/.test(f));
  assert.equal(files.length, 8);
  for (const f of files) {
    const s = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const bad of ['ch.x', 'want[', 'want.']) assert.ok(!s.includes(bad), `${f}: ${bad}`);
    assert.ok(!/from\s+['"][^'"]*index\.js['"]/.test(s) && !/import\(\s*['"][^'"]*index\.js/.test(s), `${f} imports index.js`);
  }
});

// ---- 6.4 clipSample ----
test('B0 clipSample: even-phase linear sampling, loop wrap, held ends, one-frame records, stale keys cleared', () => {
  const rec = { frames: [{ a: 0, b: 10 }, { a: 1, b: 20 }, { a: 3, b: 0 }], loop: false };
  assert.deepEqual({ ...sample(rec, 0) }, { a: 0, b: 10 });
  assert.deepEqual({ ...sample(rec, 0.25) }, { a: 0.5, b: 15 });
  assert.deepEqual({ ...sample(rec, 0.75) }, { a: 2, b: 10 });
  assert.deepEqual({ ...sample(rec, 1.5) }, { a: 3, b: 0 });
  assert.deepEqual({ ...sample(rec, -1) }, { a: 0, b: 10 });
  const loop = { frames: [{ a: 0 }, { a: 1 }, { a: 2 }, { a: 3 }], loop: true };
  assert.equal(sample(loop, 0.125).a, 0.5);
  assert.equal(sample(loop, 0.875).a, 1.5); // 3 -> 0 wraps
  assert.equal(sample(loop, 1.25).a, 1);
  assert.deepEqual({ ...sample({ frames: [{ c: 4 }] }, 0.7) }, { c: 4 }); // a one-frame record; a and b cleared
  const out = {}; assert.equal(sample(rec, 0.5, out), out); assert.deepEqual(out, { a: 1, b: 20 });
});
test('B0 clipSample: mirror negates the SIDEWAYS channels and swaps the hands with z negated; SIDEWAYS as variants.js', () => {
  assert.deepEqual([...SIDEWAYS_X].sort(), [...SIDEWAYS].sort());
  const f = { twist: 0.3, roll: -0.2, hipY: 0.9, bYaw: 0.1, hLx: 1, hLy: 2, hLz: 3, hRx: 4, hRy: 5, hRz: 6 };
  const m = { ...mirror(f) };
  assert.deepEqual(m, { twist: -0.3, roll: 0.2, hipY: 0.9, bYaw: -0.1, hLx: 4, hLy: 5, hLz: -6, hRx: 1, hRy: 2, hRz: -3 });
  assert.deepEqual({ ...mirror(m) }, f);
});

// ---- 6.2 the hook points: every one is reached, and hooks that only read change nothing ----
const once = (ta, at) => ta >= at && ta < at + 1 / 119;
SCENARIOS.xB0Shifty = { trick: true, from: 'BFS1', script: (ta) => ({ flick: once(ta, 0.1) ? 'left' : once(ta, 0.5) || once(ta, 1.1) ? 'right' : null }) };
test('B0 hooks: registered hooks are called at every point with X, and reading X changes no pose', () => {
  const NAT = fx('animPort-natural.json');
  const base = Object.fromEntries(HOOK_POINTS.map((p) => [p, HOOKS[p].length]));
  const names = ['carveWeave', 'spin540', 'plainMethod', 'perfectPop', 'flowLandClean', 'railCarve', 'rail', 'pressTail', 'windSpin', 'cork1440', 'tapGrabIndy'];
  const seen = Object.fromEntries(HOOK_POINTS.map((p) => [p, 0])), bad = [];
  const FACTS = ['time', 'dt', 'popT', 'landT', 'airTotal', 'airRun', 'takeoffEdge', 'calmFor', 'goodRow', 'spinAfterTakeoff', 'extFit', 'carveK'];
  const fns = {};
  for (const p of HOOK_POINTS) {
    fns[p] = (...a) => {
      seen[p]++;
      const X = a[a.length - 1];
      for (const k of FACTS) if (typeof X[k] !== 'number' || Number.isNaN(X[k])) bad.push(`${p}: X.${k} = ${X[k]}`);
      for (const k of ['addP', 'mixP', 'handTo', 'sample', 'mirror', 'ownMain', 'pick', 'shown']) if (typeof X[k] !== 'function') bad.push(`${p}: X.${k}`);
    };
    HOOKS[p].push(fns[p]);
  }
  const was = POSEANIM.ON; POSEANIM.ON = true;
  try {
    for (const n of names) {
      const r = runScenario(n, { anim: createPoseAnim({ variants: createVariantPicker({ seed: 1, extForce: 'main' }) }) });
      assert.equal(poseHash(r), NAT.seeds[1][n].sha, `${n}: same pose with read-only hooks`);
    }
    const r = runScenario('xB0Shifty', { anim: createPoseAnim({ variants: createVariantPicker({ seed: 1 }) }) });
    for (const p of HOOK_POINTS) HOOKS[p].pop();
    const r0 = runScenario('xB0Shifty', { anim: createPoseAnim({ variants: createVariantPicker({ seed: 1 }) }) });
    assert.equal(poseHash(r), poseHash(r0), 'shifty: same pose with read-only hooks');
  } finally {
    for (const p of HOOK_POINTS) { const i = HOOKS[p].indexOf(fns[p]); if (i >= 0) HOOKS[p].splice(i, 1); }
    POSEANIM.ON = was;
  }
  assert.deepEqual(bad.slice(0, 5), []);
  for (const p of HOOK_POINTS) assert.ok(seen[p] > 0, `hook point ${p} never reached`);
  // the test's own hooks are gone again; the batches' hooks stay registered
  for (const p of HOOK_POINTS) assert.equal(HOOKS[p].length, base[p]);
});

// ---- 6.8 today's look with variants on ----
test('B0 today\'s look: every jank scenario\'s pose hash with variants on and EXT moves on main (vseed 1..3) equals animPort-natural.json', { timeout: 900000 }, () => {
  const NAT = fx('animPort-natural.json');
  assert.ok(NATURAL_NAMES().length >= 60);
  const got = naturalHashes({ seeds: [1, 2, 3], extForce: 'main' });  // batches landed: EXT moves held on main
  for (const s of [1, 2, 3]) for (const n of NAT.names) assert.deepEqual(got[s][n], NAT.seeds[s][n], `vseed ${s} ${n}`);
});
test('B0 J rows with variants on and every batch live (vseed 1..5 at 60 fps, vseed 1 at 30 fps): no row worse than animPort-rows.json', { timeout: 1800000 }, async () => {
  const ROWS = fx('animPort-rows.json').rows;
  const now = { ...(await rowsOn({ seeds: [1, 2, 3, 4, 5], fps: 60 })), ...(await rowsOn({ seeds: [1], fps: 30 })) };
  assert.deepEqual(Object.keys(now).sort(), Object.keys(ROWS).sort());
  assert.deepEqual(rowsWorse(ROWS, now), []);
});

// ---- 6.6, 6.7, 6.12 the Shredders tools ----
const CLIPS = '/home/user/shredclips/clips.json';
const noClips = !fs.existsSync(CLIPS) && 'no /home/user/shredclips (gen_shredClips.py header: data setup)';
const py = (args, opts = {}) => execFileSync('python3', ['-I', ...args], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26, ...opts });
const gitStatus = () => execFileSync('git', ['status', '--porcelain', '--', 'src/render/poseAnim', 'tools/shredders'], { cwd: root, encoding: 'utf8' });

test('B0 shredFrames (a): frame() of every frame type equals the original generator module run on its own', { skip: noClips }, () => {
  const script = `
import sys, os, json, importlib.util, tempfile, contextlib, io
root = sys.argv[1]; sys.path.insert(0, os.path.join(root, 'tools', 'shredders'))
import shredFrames as SF
F = SF.frames(); C = SF.clips()
pick = {'board': ['spinleft', 'indy', 'methodtweak', 'spinLeftSlow', 'brakeLeft'], 'grab': ['indy', 'methodtweak', 'methodtweakleft', 'mute', 'stalefish'],
        'snow': ['brakeLeft', 'brakeRight', 'spinleft', 'indy', 'nosegrind'], 'rail': ['nosegrind', 'indy', 'spinleft', 'brakeLeft', 'methodtweak']}
before = SF.repo_hashes(); worst = 0; n = 0; missing = []
for kind, gen in SF.GEN.items():
  cwd = os.getcwd()
  with tempfile.TemporaryDirectory() as tmp:
    os.makedirs(os.path.join(tmp, 'src', 'render', 'poseAnim')); os.chdir(tmp); argv = sys.argv; sys.argv = [gen]
    try:
      spec = importlib.util.spec_from_file_location('orig_' + kind, os.path.join(root, 'tools', 'shredders', gen)); m = importlib.util.module_from_spec(spec)
      with contextlib.redirect_stdout(io.StringIO()): spec.loader.exec_module(m)
    finally: os.chdir(cwd); sys.argv = argv
  for c in pick[kind]:
    if c not in C: missing.append(c); continue
    for t in (0.0, 0.1, 0.25):
      a = F[kind](c, t); b = m.frame(c, t); b = b[0] if kind == 'board' else b
      if set(a) != set(b): missing.append('%s %s keys' % (kind, c)); continue
      for k in a: worst = max(worst, abs(a[k] - b[k])); n += 1
print(json.dumps({'worst': worst, 'n': n, 'missing': missing, 'same_repo': SF.repo_hashes() == before}))
`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b0sf-')), f = path.join(dir, 'sf_a.py');
  fs.writeFileSync(f, script);
  const r = JSON.parse(py([f, root]).trim().split('\n').pop());
  assert.deepEqual(r.missing, []); assert.ok(r.n > 1000, `${r.n} channels`); assert.ok(r.worst <= 1e-9, `worst ${r.worst}`); assert.ok(r.same_repo);
});
test('B0 shredFrames (b, c): gen_shredClips writes only its output; unwrapped deltas; src on every record', { skip: noClips }, async () => {
  const before = gitStatus();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b0gen-')), out = path.join(dir, 'shredClipData_sample.js');
  py(['tools/shredders/gen_shredClips.py', path.join(here, 'fixtures', 'spec_sample.json'), '--out', out]);
  assert.equal(gitStatus(), before, 'no repo file changed');
  const { DATA } = await import(`${new URL(`file://${out}`).href}`);
  assert.deepEqual(Object.keys(DATA).sort(), ['x.t.a', 'x.t.b', 'x.t.c', 'x.t.d']);
  for (const r of Object.values(DATA)) { assert.match(r.src, /^[A-Za-z0-9_]+@[\d.,]+$/); assert.ok(r.frames.length >= 1); }
  assert.equal(DATA['x.t.a'].frames.length, 3); assert.equal(DATA['x.t.b'].frames.length, 4); assert.equal(DATA['x.t.b'].loop, true);
  assert.deepEqual(Object.keys(DATA['x.t.d'].frames[0]).sort(), ['bPitch', 'hipY']);
  // (c) the methodtweakleft side delta (against methodtweak) is unwrapped into (-pi, pi]
  assert.equal(DATA['x.t.a'].delta, true);
  for (const f of DATA['x.t.a'].frames) for (const k of ['twist', 'roll', 'side', 'yaw', 'bYaw', 'bRoll', 'headY', 'pitch', 'bPitch']) if (k in f) assert.ok(f[k] > -Math.PI && f[k] <= Math.PI, `${k} ${f[k]}`);
});
// (grabsrc) the one-hand fit now also has the Crail and Seatbelt and keeps the Crail's, Seatbelt's and Japan's bodies out
// of the board (fit_grabs.mjs PEN_GRABS: an hour's fit): the seven other grabs, fitted on their own (--only), still
// give a3a8596b's fit and report lines for them exactly; --two is byte-identical
const OLD7 = ['indy', 'method', 'tail', 'mute', 'stalefish', 'melon', 'nose'];
test('B0 fit_grabs refactor: --out output for the grabs it had identical to a3a8596b (one hand, the seven grabs not re-fitted since) and byte-identical (--two)', { timeout: 120000 }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b0fit-'));
  const sha = (f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
  execFileSync('node', ['tools/shredders/fit_grabs.mjs', '--only', OLD7.join(','), '--out', path.join(dir, 'a.js')], { cwd: root, stdio: 'ignore' });
  execFileSync('node', ['tools/shredders/fit_grabs.mjs', '--two', '--out', path.join(dir, 'b.js')], { cwd: root, stdio: 'ignore' });
  // (sha256 of a3a8596b's own `--out` output's lines and entries for the seven, as below)
  const s = fs.readFileSync(path.join(dir, 'a.js'), 'utf8'), fit = JSON.parse(s.split('export const GRAB_FIT = ')[1].trim().replace(/;$/, ''));
  const part = JSON.stringify([s.split('\n').filter((l) => OLD7.some((g) => l.startsWith(`//   ${g} `))), OLD7.map((g) => fit[g])]);
  assert.equal(createHash('sha256').update(part).digest('hex'), '3dfbe0cb19987af555a674506038bc57df53be854267ea53617e90924f4861bc');
  assert.equal(sha(path.join(dir, 'b.js')), 'cb0c8c1bb9678508f11244f7df23e30a954abb1e95aa8e01407ce8896ac32a54');
});
test('B0 fit_ext: on the empty data stubs it writes exactly the empty fit stubs', async () => {
  const { fitFile } = await import('../tools/shredders/fit_ext.mjs');
  for (const b of ['b1a', 'b1b', 'b2']) {
    const want = fs.readFileSync(path.join(root, 'src/render/poseAnim', `shredClipFit_${b}.js`), 'utf8');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b0fx-')), out = path.join(dir, `shredClipFit_${b}.js`);
    execFileSync('node', ['tools/shredders/fit_ext.mjs', b, '--out', out], { cwd: root, stdio: 'ignore' });
    assert.equal(fs.readFileSync(out, 'utf8'), want, b);
    assert.equal(typeof fitFile, 'function');
  }
});
test('B0 count_used: 55 / 55 / 55 / 55 and the twin / low lists re-verified by FK', { skip: (!fs.existsSync('/home/user/shx/animation/clips_summary.txt') && 'no Shredders extract') || noClips }, () => {
  const s = py(['tools/shredders/count_used.py', '/home/user/shx/animation/clips_summary.txt', '.', '--verify']);
  assert.match(s, /by name\s+55 \/ 225/); assert.match(s, /distinct\s+55 \/ 225/); assert.match(s, /visible\s+55 \/ 225/);
  assert.match(s, /verify: ok/);
});
