// Move variants, slice 1 (/mnt/project-files/move-variants/PLAN.md section 5.4): the picker and the 13 sub-branches of
// Indy, tail grab, spin shape and clean landing. T1 off is today, frame for frame; T2 to T6 the picker (seeded, no
// repeat, all of them show, conditions); T7 no jank (each forced sub-branch passes every row the main branch passes);
// T8 the grab hand stays on the grip; T9 the sim is untouched; T10 each air sub-branch winds out before the landing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { POSEANIM } from '../src/config.js';
import { runScenario, scenarioMetrics, SCENARIOS } from './jank.mjs';
import { createPoseAnim } from '../src/render/poseAnim/index.js';
import { createVariantPicker, VARIANTS, ALL_IDS, fits, moveOf, variantsFromParams } from '../src/render/poseAnim/variants.js';
import { gripOf } from '../src/render/poseAnim/solve.js';
import { GRABS } from '../src/render/poseAnim/poses.js';
import { riderWorld } from '../src/vendor/apex/ik.js';

POSEANIM.ON = true;
const DEG = 180 / Math.PI;
// tail grabs (the jank scenarios hold indy, method and mute): a calm air from 1.0 s, the whole of a long air, a short
// air, and inside a 540
SCENARIOS.vTailTap = { trick: true, from: 'BFS1', script: (ta) => ({ hold: ta > 1.0, grab: 'tail' }) };
SCENARIOS.vTailShort = { trick: true, from: 'CRK0', script: (ta) => ({ hold: ta > 0.3, grab: 'tail' }) };
SCENARIOS.vTailSpin = { trick: true, from: 'BFS1', script: (ta) => ({ flick: ta >= 0.05 && ta < 0.05 + 1 / 119 ? 'left' : null, hold: ta > 0.27 && ta < 0.62, grab: 'tail' }) };
// (slice 2) the lawn dart: a frontflip, or a cork, with the throw thumb still from 0.4 to 0.7 s (Throw and Hold inputs)
const once = (ta, at) => ta >= at && ta < at + 1 / 119;
const dart = (dir) => (ta) => ({ throwMode: true, flick: once(ta, 0.1) ? dir : null, still: once(ta, 0.4), stillUp: once(ta, 0.7) });
SCENARIOS.vDart = { trick: true, from: 'BFS1', script: dart('down') };
SCENARIOS.vDartCork = { trick: true, from: 'BFS1', script: dart('up-left') };

const poseHash = (run) => { const h = createHash('sha256'); for (const f of run.frames) h.update(f.q.map((x) => x.toFixed(9)).join(',') + '|'); return h.digest('hex'); };

test('T1: with variants off (null) the pose is today\'s, frame for frame (hashes taken on the unmodified animator)', () => {
  const base = JSON.parse(readFileSync(new URL('./fixtures/pose-variants-off.json', import.meta.url)));
  // (the hashes were taken before the head look, POSEANIM.HEAD_LOOK: with it off the pose is still theirs, to the bit)
  POSEANIM.HEAD_LOOK = false;
  try {
    for (const [name, b] of Object.entries(base)) {
      const run = runScenario(name, { anim: createPoseAnim() });
      assert.equal(run.frames.length, b.frames, `${name} frames`);
      assert.equal(poseHash(run), b.sha, `${name}: the pose differs from the stored baseline`);
    }
  } finally { POSEANIM.HEAD_LOOK = true; }
});
test('T1b: a picker forced to every main branch also gives today\'s pose', () => {
  const base = JSON.parse(readFileSync(new URL('./fixtures/pose-variants-off.json', import.meta.url)));
  POSEANIM.HEAD_LOOK = false; // (as T1: the baseline is the typed head's)
  try {
    for (const [name, b] of Object.entries(base)) assert.equal(poseHash(runScenario(name, { anim: createPoseAnim({ variants: createVariantPicker({ force: 'main' }) }) })), b.sha, name);
  } finally { POSEANIM.HEAD_LOOK = true; }
});

// 40 scripted Indy airs: calm, some longer, a few fast spins and a flip
const indyAir = (i) => ({ rate: i % 7 === 3 ? 650 : (i * 37) % 300, flip: i % 11 === 5, spin: i % 7 === 3, turn: i % 7 === 3 ? 720 : 0, air: 0.9 + (i % 4) * 0.35, airLeft: 1 });
const picks = (seed, n = 40, ctx = indyAir) => { const P = createVariantPicker({ seed }); const out = []; for (let i = 0; i < n; i++) { P.pick('grab.indy', ctx(i)); out.push(P.last['grab.indy']); } return out; };

test('T2: the same seed gives the same picks', () => { assert.deepEqual(picks(1), picks(1)); });
test('T3: another seed gives another list', () => { assert.notDeepEqual(picks(1), picks(2)); });
test('T4: never the same sub-branch twice in a row when another fits', () => {
  for (const seed of [1, 2, 3, 77]) {
    const L = picks(seed);
    for (let i = 1; i < L.length; i++) assert.notEqual(L[i], L[i - 1], `seed ${seed} air ${i}: ${L[i]}`);
  }
  // the main branch alone fits (a tail grab in a fast flip has only tail.tuck; take that away): main every time
  const P = createVariantPicker({ seed: 1, lib: { 'grab.x': { main: 'x.main', subs: [] } } });
  for (let i = 0; i < 5; i++) assert.equal(P.pick('grab.x', {}), null);
});
test('T5: over 40 calm airs each of indy.main, indy.poke, indy.twist shows 4 times or more', (tc) => {
  const L = picks(1, 40, () => ({ rate: 120, flip: false, spin: false, turn: 0, air: 1.0, airLeft: 0.8 }));
  const n = (id) => L.filter((x) => x === id).length;
  tc.diagnostic(`main ${n('indy.main')}, poke ${n('indy.poke')}, twist ${n('indy.twist')}`);
  for (const id of ['indy.main', 'indy.poke', 'indy.twist']) assert.ok(n(id) >= 4, `${id} ${n(id)}`);
});
test('T6: conditions hold (fast spin: tuck or main; drop 4 m: deep or main; 180: never tight; 1080: never open)', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const P = createVariantPicker({ seed });
    for (let i = 0; i < 6; i++) {
      P.pick('grab.indy', { rate: 700, flip: false, spin: true, turn: 720, air: 2, airLeft: 1 });
      assert.ok(['indy.tuck', 'indy.main'].includes(P.last['grab.indy']), P.last['grab.indy']);
      P.pick('land.clean', { drop: 4, air: 1.0, impact: 5, after: null, steer: 0 });
      assert.ok(['land.deep', 'land.rise'].includes(P.last['land.clean']), P.last['land.clean']);
      P.pick('spin', { turn: 180, rate: 300 });
      assert.notEqual(P.last.spin, 'spin.tight');
      P.pick('spin', { turn: 1080, rate: 300 });
      assert.notEqual(P.last.spin, 'spin.open');
    }
  }
  assert.ok(fits({ any: [{ rate: [400, 9e9] }, { flip: true }] }, { rate: 0, flip: true }));
  assert.ok(!fits({ air: [1.5, 99] }, {}), 'a fact the context lacks fails its key');
});
test('the library: 41 sub-branches (13 of slice 1, the lawn dart\'s 4 of slice 2, 24 of slice 3), ids unique, no Math.random in the picker, URL switches', () => {
  assert.equal(ALL_IDS.length, 41);
  assert.equal(new Set(ALL_IDS).size, 41);
  for (const id of ALL_IDS) assert.ok(moveOf(id), id);
  const code = readFileSync(new URL('../src/render/poseAnim/variants.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/Math\.random|Date\.now|performance\.now/.test(code), 'no chance or clock in the picker');
  const cfg = { VARIANTS: true, VARIANT_SEED: 1 };
  assert.equal(variantsFromParams(new URLSearchParams('variants=0'), cfg), null);
  assert.equal(cfg.VARIANTS, false);
  const cfg2 = { VARIANTS: true, VARIANT_SEED: 1 }, P = variantsFromParams(new URLSearchParams('vseed=5&variant=indy.poke'), cfg2);
  assert.equal(cfg2.VARIANT_SEED, 5);
  assert.equal(P.pick('grab.indy', { rate: 900, flip: true }).id, 'indy.poke', 'a forced id ignores the conditions');
});

// T7, T8, T10: every sub-branch forced through its matching scenario, against the main branch forced through the same
const MATCH = {
  'indy.poke': ['tapGrabIndy'], 'indy.twist': ['tapGrabIndy'], 'indy.stretch': ['tapGrabIndy'], 'indy.tuck': ['spin540Held', 'cork1440'],
  'tail.bone': ['vTailTap'], 'tail.cross': ['vTailTap'], 'tail.quick': ['vTailShort'], 'tail.tuck': ['vTailSpin'],
  'spin.open': ['spin540Held'], 'spin.tight': ['spin540Held'],
  'land.light': ['flowLandClean'], 'land.reach': ['flowLandClean'], 'land.deep': ['flowLandClean'],
  'dart.star': ['vDart'], 'dart.pencil': ['vDart'], 'dart.arch': ['vDartCork'], 'dart.reach': ['vDart'],
};
// the rows as the pose animator's gates hold them (tests/poseAnim.test.mjs: old limits, re-based ones for J3 to J7, J12)
const ROWS = {
  J3: (m) => m.J3 <= 15, J4: (m) => m.J4 <= 14, J5: (m) => m.J5 <= 11, J6: (m) => m.J6 <= 11, J7: (m) => m.J7move <= 12 && m.J7bone <= 18,
  J8: (m) => m.J8 >= 0.34, J9: (m) => m.J9thigh <= 60 && m.J9arm <= 75, J12: (m) => m.J12 <= 0.2, J14: (m) => m.J14 < 1, J16: (m) => m.J16 <= 8,
};
const WATCH = ['hipY', 'bend', 'lean', 'side', 'twist', 'bPitch', 'bYaw', 'bRoll', 'bY'];
const OLD_MOVES = ['grab.indy', 'grab.tail', 'spin', 'land.clean', 'dart'];
function forced(sc, id) {
  const grip = [], times = [];
  let fi = 0, landAt = null, landCh = null, ids = new Set();
  // (slice 3) the moves of slices 1 and 2 only: cork1440 also holds a stalefish and a method, whose own sub-branches
  // (judged in tests/slice3Variants.test.mjs) would otherwise be picked by the seed beside the forced one
  const lib = Object.fromEntries(Object.entries(VARIANTS).filter(([k]) => OLD_MOVES.includes(k)));
  const anim = createPoseAnim({ variants: createVariantPicker({ force: id, lib }) });
  const run = runScenario(sc, { anim, onFrame: (pose, r, a) => {
    fi++; times[fi] = r.time;
    const tr = r.tricks.view(), vi = a.info.variants;
    for (const k of ['grab', 'spin', 'land', 'dart']) if (vi && vi[k]) ids.add(vi[k]);
    // (slice 2) the grab the animator shows (the sim's, and after its let-go until the hand has been on GRAB_SHOWN s)
    const sg = r.mode === 'AIR' ? a.info.grab : null;
    if (sg && GRABS[sg]) {
      const G = GRABS[sg], g = gripOf(pose, G, [0, 0, 0]), h = [0, 0, 0];
      riderWorld(pose, `hand${G.hand}`, h, [0, 0, 0, 1]); grip[fi] = Math.hypot(h[0] - g[0], h[1] - g[1], h[2] - g[2]);
    }
    // the first touchdown after the scenario's air (the window's own landing)
    if (landAt === null && r.mode !== 'AIR' && fi > 2 && run0.wasAir) { landAt = r.time; landCh = Object.fromEntries(WATCH.map((n) => [n, a.info.onCh[n]])); }
    run0.wasAir = r.mode === 'AIR' && (tr.active || tr.grab || run0.wasAir);
  } });
  return { m: scenarioMetrics(run), grip, times, landAt, landCh, ids };
}
const run0 = { wasAir: false };
const mains = {};
const mainOf = (sc) => { const k = sc; if (!mains[k]) { run0.wasAir = false; mains[k] = forced(sc, 'main'); } return mains[k]; };

// (slice 3's 24 grab sub-branches are judged in tests/slice3Variants.test.mjs)
for (const id of ALL_IDS.filter((x) => MATCH[x])) {
  test(`T7 / T8 / T10: ${id} forced through ${MATCH[id].join(', ')}`, (tc) => {
    for (const sc of MATCH[id]) {
      const M = mainOf(sc);
      run0.wasAir = false;
      const S = forced(sc, id);
      assert.ok(S.ids.has(id), `${sc}: ${id} never came up (${[...S.ids]})`);
      // T7: every row the main branch passes
      const bad = Object.entries(ROWS).filter(([, ok]) => ok(M.m) && !ok(S.m)).map(([k]) => k);
      tc.diagnostic(`${sc}: J3 ${S.m.J3.toFixed(1)} (main ${M.m.J3.toFixed(1)}), J8 ${S.m.J8.toFixed(3)}, J9 ${S.m.J9thigh.toFixed(0)};${S.m.J9arm.toFixed(0)} (main ${M.m.J9thigh.toFixed(0)};${M.m.J9arm.toFixed(0)}), J14 ${S.m.J14.toFixed(2)}`);
      assert.deepEqual(bad, [], `${sc}: ${id} fails ${bad.join(', ')} that the main branch passes`);
      // T8: the grab hand on the grip (3 cm) wherever the main branch's is, outside the main branch's own wind-out
      if (id.startsWith('indy.') || id.startsWith('tail.')) {
        // the frames the main branch's hand is on (3 cm) before its own wind-out (0.45 s before touchdown); a short air is
        // nearly all wind-out: there the first stretch the main branch's hand is on
        const on = (k) => M.grip[k] != null && M.grip[k] <= 0.03;
        let K = [...M.grip.keys()].filter((k) => on(k) && (M.landAt === null || M.times[k] <= M.landAt - 0.45)), short = false;
        // (less its last two frames: a frame either way in the wind-out, where the arm cannot reach in either branch)
        if (K.length <= 3) { const a = [...M.grip.keys()].find(on); K = []; for (let k = a; on(k); k++) K.push(k); K.splice(-2); short = true; }
        const worst = Math.max(...K.map((k) => S.grip[k] ?? 1));
        tc.diagnostic(`${sc}: grip ${(worst * 100).toFixed(1)} cm over ${K.length} frames${short ? ' (short air)' : ''}`);
        assert.ok(K.length > 3 && worst <= 0.03, `${sc}: ${id} hand ${(worst * 100).toFixed(1)} cm off the grip`);
      }
      // T10: an air sub-branch is wound out by the touchdown: the body and board as the main branch's there
      if (!id.startsWith('land.') && M.landCh && S.landCh) {
        const off = Math.max(...WATCH.map((n) => Math.abs(S.landCh[n] - M.landCh[n])));
        tc.diagnostic(`${sc}: at touchdown ${(off * DEG).toFixed(1)} deg / ${(off * 100).toFixed(1)} cm from the main branch`);
        assert.ok(off < 0.05, `${sc}: ${id} not wound out at touchdown (${off.toFixed(3)})`);
      }
    }
  });
}

test('T9: the sim is untouched: the same events with variants on and off', () => {
  for (const sc of ['tapGrabIndy', 'spin720Hold', 'vTailTap', 'flowLandClean']) {
    const off = runScenario(sc, { anim: createPoseAnim() }).events;
    const on = runScenario(sc, { anim: createPoseAnim({ variants: createVariantPicker({ seed: 1 }) }) }).events;
    assert.deepEqual(on, off, sc);
  }
});

test('the spin grows: spin.open turns into spin.tight when the spin reaches 720, without a new roll', () => {
  const P = createVariantPicker({ force: 'spin.open' });
  const seen = [];
  runScenario('spin720Hold', { anim: createPoseAnim({ variants: P }), onFrame: (p, r, a) => { const s = a.info.variants.spin; if (s && seen[seen.length - 1] !== s) seen.push(s); } });
  assert.deepEqual(seen, ['spin.open', 'spin.tight']);
});

test('the readout: info.variants names what fired', () => {
  const P = createVariantPicker({ seed: 1 });
  const anim = createPoseAnim({ variants: P });
  const got = new Set();
  runScenario('spinClean', { anim, onFrame: (p, r, a) => { for (const k of ['spin', 'land']) if (a.info.variants[k]) got.add(a.info.variants[k]); } });
  assert.ok([...got].some((x) => x.startsWith('spin.')) && [...got].some((x) => x.startsWith('land.')), [...got].join());
  assert.ok(anim.info.variants.n > 0);
  assert.equal(createPoseAnim().info.variants, undefined, 'off: no readout');
});
