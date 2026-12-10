// The Shredders animation port, batch B3 (/mnt/project-files/animation-port/PLAN_REV.md section 7, B3): spin bodies
// (x.spinBody), the spin entry (x.spinEnter) and the spin check (x.spinCheck), ext/b3Spin.js over shredClipData_b3.js.
// The registry and data; today's look unchanged with the batch registered (extForce main, and the existing picks); each
// id forced through its scenarios against main (the T7 air rows, T8 grip, T10 at touchdown); the side by the spin's sign
// (switch included); the exclusivity rules; the combined entry + body row; the generated file.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { POSEANIM } from '../src/config.js';
import { runScenario, scenarioMetrics } from './jank.mjs';
import { B3_SCENARIOS } from './animPortB3.scenarios.mjs';
import { createPoseAnim } from '../src/render/poseAnim/index.js';
import { createVariantPicker, LIB } from '../src/render/poseAnim/variants.js';
import { EXT_MOVES, EXT_BATCH } from '../src/render/poseAnim/ext/registry.js';
import { DATA } from '../src/render/poseAnim/shredClipData_b3.js';
import { B3 } from '../src/render/poseAnim/ext/b3Spin.js';
import { gripOf } from '../src/render/poseAnim/solve.js';
import { GRABS } from '../src/render/poseAnim/poses.js';
import { riderWorld } from '../src/vendor/apex/ik.js';
import { pickSeqs, naturalHashes } from './animPortLib.mjs';

POSEANIM.ON = true;
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
const fx = (n) => JSON.parse(fs.readFileSync(path.join(here, 'fixtures', n), 'utf8'));
const DEG = 180 / Math.PI;
const MOVES = ['x.spinBody', 'x.spinEnter', 'x.spinCheck'];
const IDS = MOVES.flatMap((m) => EXT_MOVES[m].subs.map((v) => v.id));
const CLIPS = ['spinleft', 'spinright', 'spinRightSlow', 'spinleftSmooth', 'spinrightSmooth', 'spinLeft1', 'spinRight1', 'rotationleft', 'rotationright', 'spinleftReverse', 'spinrightReverse'];

// ---- registry and data ----
test('B3 registry: three moves, ids x.*, every sub lists its clips, the 11 clips shipped with src', () => {
  assert.deepEqual(Object.keys(EXT_MOVES).filter((k) => EXT_BATCH[k] === 'b3').sort(), [...MOVES].sort());
  assert.deepEqual(IDS, ['x.spinBody.wrap', 'x.spinBody.smooth', 'x.spinBody.one', 'x.spinBody.slowR', 'x.spinEnter.rot', 'x.spinCheck.rev']);
  for (const m of MOVES) { assert.ok(EXT_MOVES[m].ext); assert.equal(EXT_MOVES[m].repeat, 'sub'); assert.equal(EXT_MOVES[m].mainWeight, 1); assert.ok(Array.isArray(EXT_MOVES[m].over)); }
  assert.equal(EXT_MOVES['x.spinCheck'].subs[0].weight, 2);
  const listed = new Set(MOVES.flatMap((m) => EXT_MOVES[m].subs.flatMap((v) => v.clips)));
  assert.deepEqual([...listed].sort(), [...CLIPS].sort());
  const shipped = new Set(Object.values(DATA).map((r) => r.src.split('@')[0]));
  assert.deepEqual([...shipped].sort(), [...CLIPS].sort());
  for (const r of Object.values(DATA)) {
    assert.equal(r.frame, 'board'); assert.equal(r.delta, true); assert.match(r.ref, /^spinLeftSlow@0\.133/);
    for (const f of r.frames) for (const k in f) { assert.ok(!/^b[A-Z]/.test(k), `board channel ${k}: the spin owns the board`); if (['yaw', 'twist', 'bend', 'lean', 'side'].includes(k)) assert.ok(f[k] > -Math.PI && f[k] <= Math.PI, `${k} ${f[k]}`); }
  }
  // the right clips' deltas are against the mirrored tuck, the left against the tuck itself
  for (const [k, r] of Object.entries(DATA)) assert.equal(r.ref.endsWith('mirrored'), /\.R$|slowR$/.test(k), k);
});
const noClips = !fs.existsSync('/home/user/shredclips/clips.json') && 'no /home/user/shredclips (gen_shredClips.py header: data setup)';
test('B3 generated file: gen_shredClips.py on spec_b3.json reproduces shredClipData_b3.js byte for byte', { skip: noClips }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b3gen-')), out = path.join(dir, 'shredClipData_b3.js');
  execFileSync('python3', ['-I', 'tools/shredders/gen_shredClips.py', 'tools/shredders/spec_b3.json', '--out', out], { cwd: root, stdio: 'ignore' });
  const want = fs.readFileSync(path.join(root, 'src/render/poseAnim/shredClipData_b3.js'), 'utf8');
  assert.equal(fs.readFileSync(out, 'utf8'), want);
});

// ---- today's look ----
test('B3 today\'s look: existing moves pick as at the base (animPort-picks.json), with and without extForce', () => {
  const PICKS = fx('animPort-picks.json');
  assert.deepEqual(pickSeqs((s) => createVariantPicker({ seed: s }), PICKS.ctx), PICKS.picks);
  assert.deepEqual(pickSeqs((s) => createVariantPicker({ seed: s, extForce: 'main' }), PICKS.ctx), PICKS.picks);
});
test('B3 today\'s look: with B3 registered and extForce main, every jank scenario hashes as animPort-natural.json (vseed 1..3)', { timeout: 1800000 }, () => {
  const NAT = fx('animPort-natural.json');
  const got = naturalHashes({ seeds: [1, 2, 3], extForce: 'main' });
  for (const s of [1, 2, 3]) for (const n of NAT.names) assert.deepEqual(got[s][n], NAT.seeds[s][n], `vseed ${s} ${n}`);
});

// ---- forced runs ----
// existing moves held on main (their subs taken out of the library), so B3's own conditions on them hold; EXT moves
// forced to `id` (or main)
const MAINLIB = Object.fromEntries(Object.entries(LIB).map(([k, m]) => [k, m.ext ? m : { ...m, subs: [] }]));
const WATCH = ['hipY', 'bend', 'lean', 'side', 'twist', 'bPitch', 'bYaw', 'bRoll', 'bY'];
const ROWS = {
  J3: (m) => m.J3 <= 15, J4: (m) => m.J4 <= 14, J5: (m) => m.J5 <= 11, J6: (m) => m.J6 <= 11, J7: (m) => m.J7move <= 12 && m.J7bone <= 18,
  J8: (m) => m.J8 >= 0.34, J9: (m) => m.J9thigh <= 60 && m.J9arm <= 75, J12: (m) => m.J12 <= 0.2, J14: (m) => m.J14 < 1, J16: (m) => m.J16 <= 8,
};
const RUNS = new Map();
function forced(sc, id, lib = MAINLIB) {
  const k = `${sc}|${id}|${lib === MAINLIB}`;
  if (RUNS.has(k)) return RUNS.get(k);
  const P = createVariantPicker({ seed: 1, lib, ...(id === 'main' ? { extForce: 'main' } : id ? { force: id } : {}) });
  const anim = createPoseAnim({ variants: P });
  const shown = {}, grip = [], times = [], ch = [], sign = [], sw = [];
  let fi = 0, landAt = null, landCh = null, wasAir = false;
  const run = runScenario(sc, { anim, onFrame: (pose, r, a) => {
    fi++; times[fi] = r.time;
    const S = a.info.variants.shown; for (const x in S) if (S[x] > 0) (shown[x] ||= []).push(fi);
    const tr = r.tricks.view();
    ch[fi] = tr.active === 'spin' ? { twist: a.info.onCh.twist, yaw: a.info.onCh.yaw } : null; sign[fi] = tr.sign; sw[fi] = !!r.switch;
    const sg = r.mode === 'AIR' ? a.info.grab : null;
    if (sg && GRABS[sg]) { const G = GRABS[sg], g = gripOf(pose, G, [0, 0, 0]), h = [0, 0, 0]; riderWorld(pose, `hand${G.hand}`, h, [0, 0, 0, 1]); grip[fi] = Math.hypot(h[0] - g[0], h[1] - g[1], h[2] - g[2]); }
    if (landAt === null && r.mode !== 'AIR' && fi > 2 && wasAir) { landAt = r.time; landCh = Object.fromEntries(WATCH.map((n) => [n, a.info.onCh[n]])); }
    wasAir = r.mode === 'AIR' && (!!tr.active || !!tr.grab || wasAir);
  } });
  const out = { m: scenarioMetrics(run), shown, grip, times, landAt, landCh, ch, sign, sw, ext: { ...anim.info.variants.ext } };
  RUNS.set(k, out);
  return out;
}
/** the ids each scenario must show when forced (and the rows it is judged on) */
const MATCH = {
  'x.spinBody.wrap': ['xSpinLate', 'spinClean', 'xSpin1080', 'xSpinRight', 'xSpinSlow', 'xSpinCheck', 'xSpinEnter'],
  'x.spinBody.smooth': ['spinClean', 'xSpinRight', 'xSpinSlow', 'xSpinEnter'],
  'x.spinBody.one': ['spinClean', 'xSpin1080', 'xSpinRight', 'xSpinSlow', 'xSpinEnter'],
  'x.spinBody.slowR': ['spinClean', 'xSpinSlow'],
  'x.spinEnter.rot': ['xSpinSlow', 'xSpinEnter'],
  'x.spinCheck.rev': ['xSpinCheck'],
};
/** scenarios where B3 must change nothing (no spin, or a grab before the body comes in) */
const NOCHANGE = ['spin540', 'spin540Held', 'cork1440', 'grabSwitch', 'plain'];
for (const id of IDS) {
  test(`B3 T7 / T8 / T10: ${id} forced through ${MATCH[id].join(', ')}`, { timeout: 600000 }, (tc) => {
    for (const sc of MATCH[id]) {
      const M = forced(sc, 'main'), S = forced(sc, id);
      assert.ok(S.shown[id] && S.shown[id].length > 3, `${sc}: ${id} never shown`);
      assert.ok(!M.shown[id], `${sc}: main shows ${id}`);
      const bad = Object.entries(ROWS).filter(([, ok]) => ok(M.m) && !ok(S.m)).map(([k]) => k);
      tc.diagnostic(`${sc}: J3 ${S.m.J3.toFixed(1)} (${M.m.J3.toFixed(1)}) J4 ${S.m.J4.toFixed(1)} (${M.m.J4.toFixed(1)}) J5 ${S.m.J5.toFixed(1)} (${M.m.J5.toFixed(1)}) J6 ${S.m.J6.toFixed(1)} (${M.m.J6.toFixed(1)}) J8 ${S.m.J8.toFixed(3)} J9 ${S.m.J9thigh.toFixed(0)};${S.m.J9arm.toFixed(0)} J14 ${S.m.J14.toFixed(2)} J16 ${S.m.J16.toFixed(1)}`);
      assert.deepEqual(bad, [], `${sc}: ${id} fails ${bad.join(', ')} that main passes`);
      // T8: the grab hand on its grip wherever main's is (3 cm), before main's own wind-out. (B3) From 0.1 s after main's
      // hand first closes: an Indy taken while a spin body is in (xSpinEnter) starts its reach from the body's arms and
      // closes a frame after main's (measured 3.2 to 3.4 cm at main's first frame within 3 cm, 2.1 cm there)
      const first = [...M.grip.keys()].find((k) => M.grip[k] != null && M.grip[k] <= 0.03);
      const K = [...M.grip.keys()].filter((k) => M.grip[k] != null && M.grip[k] <= 0.03 && M.times[k] >= M.times[first] + 0.1 && (M.landAt === null || M.times[k] <= M.landAt - 0.45));
      if (K.length) { const worst = Math.max(...K.map((k) => S.grip[k] ?? 1)); tc.diagnostic(`${sc}: grip ${(worst * 100).toFixed(1)} cm`); assert.ok(worst <= 0.03, `${sc}: hand ${(worst * 100).toFixed(1)} cm off the grip`); }
      // T10: wound out by touchdown
      if (M.landCh && S.landCh) { const off = Math.max(...WATCH.map((n) => Math.abs(S.landCh[n] - M.landCh[n]))); assert.ok(off < 0.05, `${sc}: not wound out at touchdown (${off.toFixed(3)})`); }
    }
    // J3 <= 15 deg on every scenario of the batch
    for (const sc of MATCH[id]) assert.ok(forced(sc, id).m.J3 <= 15, `${sc} J3`);
  });
}
test('B3 no change where it must not show: no spin, or a grab taken before the body comes in (spin540\'s Indy at 0.27 s)', { timeout: 600000 }, () => {
  for (const sc of NOCHANGE) {
    const M = forced(sc, 'main');
    for (const id of IDS) {
      const S = forced(sc, id);
      assert.deepEqual(Object.keys(S.shown).filter((x) => x.startsWith('x.spin')), [], `${sc}: ${id} shown`);
      const J = (m) => Object.fromEntries(Object.entries(m).filter(([k]) => /^J/.test(k)));
      assert.deepEqual(J(S.m), J(M.m), `${sc}: ${id} changes the rows`);
    }
  }
});

// ---- side, switch ----
// the side's record goes the way its twist delta goes: trickSign > 0 = SpinLeft (the L record)
const meanTwistOff = (S, M) => { let a = 0, n = 0; for (let i = 1; i < S.ch.length; i++) if (S.ch[i] && M.ch[i] && S.shown['x.spinBody.wrap']?.includes(i)) { a += S.ch[i].twist - M.ch[i].twist; n++; } return n ? a / n : 0; };
const recTwist = (side) => { const F = B3.R.wrap[side].frames; return F.reduce((a, f) => a + f.twist, 0) / F.length; };
test('B3 side: the spin\'s sign picks the clip (trickSign > 0 = SpinLeft), on the regular and the switch take-off', { timeout: 600000 }, () => {
  for (const [sc, wantSw] of [['spinClean', false], ['xSpinRight', false], ['xSpinSwitch', true]]) {
    const M = forced(sc, 'main'), S = forced(sc, 'x.spinBody.wrap');
    const i = S.shown['x.spinBody.wrap']?.[0];
    assert.ok(i, `${sc}: wrap shown`);
    assert.equal(S.sw[i], wantSw, `${sc}: switch ${S.sw[i]}`);
    const side = S.sign[i] > 0 ? 'L' : 'R', off = meanTwistOff(S, M);
    assert.ok(Math.sign(off) === Math.sign(recTwist(side)) && Math.abs(off) > 0.05, `${sc}: twist moved ${off.toFixed(3)} for the ${side} record (${recTwist(side).toFixed(3)})`);
    assert.ok(S.m.J14 < 1 && S.m.J8 >= 0.34, `${sc}: J14 ${S.m.J14} J8 ${S.m.J8}`);
  }
  // spinClean (a left flick) and xSpinRight turn opposite ways, so they show opposite records
  assert.notEqual(Math.sign(forced('spinClean', 'x.spinBody.wrap').sign.find((x, i) => forced('spinClean', 'x.spinBody.wrap').shown['x.spinBody.wrap'].includes(i))),
    Math.sign(forced('xSpinRight', 'x.spinBody.wrap').sign.find((x, i) => forced('xSpinRight', 'x.spinBody.wrap').shown['x.spinBody.wrap'].includes(i))));
});

// ---- exclusivity and the combined row ----
test('B3 exclusivity: x.spinBody only over spin\'s main; x.spinEnter never on a spin started under 0.25 s nor on spin.counter', { timeout: 600000 }, () => {
  // `spin` always a sub (its main out of the pool) and x.spinBody always a sub: the body never shows
  const L1 = { ...LIB, spin: { ...LIB.spin, mainWeight: 0 }, 'x.spinBody': { ...LIB['x.spinBody'], mainWeight: 0 } };
  for (const sc of ['spinClean', 'xSpinSlow']) for (const seed of [1, 2, 3]) {
    const P = createVariantPicker({ seed, lib: L1 });
    let shown = false;
    runScenario(sc, { anim: createPoseAnim({ variants: P }), onFrame: (p, r, a) => { if (a.info.variants.shown['x.spinBody.wrap'] > 0 || a.info.variants.shown['x.spinBody.one'] > 0 || a.info.variants.shown['x.spinBody.smooth'] > 0) shown = true; } });
    assert.ok(P.last.spin && P.last.spin !== 'spin.wrap', `${sc}: spin showed a sub`);
    assert.ok(!shown, `${sc} vseed ${seed}: x.spinBody over a spin sub`);
  }
  // the entry: spinClean's spin starts 0.13 s after the take-off (B4's), xSpinSlow's 0.44 s
  assert.ok(!forced('spinClean', 'x.spinEnter.rot').shown['x.spinEnter.rot']);
  assert.ok(forced('xSpinSlow', 'x.spinEnter.rot').shown['x.spinEnter.rot']);
  const L2 = { ...MAINLIB, spin: { ...LIB.spin, mainWeight: 0, subs: LIB.spin.subs.filter((v) => v.id === 'spin.counter').map((v) => ({ ...v, when: null })) }, 'x.spinEnter': { ...LIB['x.spinEnter'], mainWeight: 0 } };
  const P = createVariantPicker({ seed: 1, lib: L2 });
  let entered = false;
  runScenario('xSpinSlow', { anim: createPoseAnim({ variants: P }), onFrame: (p, r, a) => { if (a.info.variants.shown['x.spinEnter.rot'] > 0) entered = true; } });
  assert.equal(P.last.spin, 'spin.counter');
  assert.ok(!entered, 'x.spinEnter over spin.counter');
});
test('B3 combined row: x.spinEnter hands over to x.spinBody (xSpinEnter, xSpinSlow): rows as main passes', { timeout: 600000 }, (tc) => {
  const lib = { ...MAINLIB, 'x.spinBody': { ...LIB['x.spinBody'], mainWeight: 0, subs: LIB['x.spinBody'].subs.filter((v) => v.id === 'x.spinBody.one') }, 'x.spinEnter': { ...LIB['x.spinEnter'], mainWeight: 0 } };
  for (const sc of ['xSpinEnter', 'xSpinSlow']) {
    const M = forced(sc, 'main'), S = forced(sc, null, lib);
    assert.ok(S.shown['x.spinEnter.rot'] && S.shown['x.spinBody.one'], `${sc}: both shown (${Object.keys(S.shown)})`);
    // the body comes in as the entry goes (the entry's last shown frame after the body's first)
    assert.ok(S.shown['x.spinBody.one'][0] <= S.shown['x.spinEnter.rot'].at(-1), `${sc}: a gap between the entry and the body`);
    const bad = Object.entries(ROWS).filter(([, ok]) => ok(M.m) && !ok(S.m)).map(([k]) => k);
    tc.diagnostic(`${sc}: J3 ${S.m.J3.toFixed(1)} J4 ${S.m.J4.toFixed(1)} J5 ${S.m.J5.toFixed(1)} J6 ${S.m.J6.toFixed(1)}`);
    assert.deepEqual(bad, []);
  }
});
test('B3 the check: x.spinCheck.rev comes in on trick-check, and is out 0.48 s later', { timeout: 600000 }, () => {
  const S = forced('xSpinCheck', 'x.spinCheck.rev'), F = S.shown['x.spinCheck.rev'];
  const len = S.times[F.at(-1)] - S.times[F[0]];
  assert.ok(len > 0.3 && len <= 0.5, `shown for ${len.toFixed(3)} s`);
  assert.ok(!forced('spinClean', 'x.spinCheck.rev').shown['x.spinCheck.rev'], 'no check, no reverse');
});
test('B3 scenarios: the batch\'s scenarios are registered', () => { for (const n of B3_SCENARIOS) assert.ok(n.startsWith('xSpin')); });
