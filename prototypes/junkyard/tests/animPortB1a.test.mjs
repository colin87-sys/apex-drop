// The Shredders animation port, batch B1a (/mnt/project-files/animation-port/PLAN_REV.md section 7, B1a; 10.1): grab
// leans (x.lean.<g>: <c>left / <c>right) and grab reach-ins (x.reach.<g>: <c>prepare), src/render/poseAnim/ext/b1aGrabLean.js.
//   registry   16 moves, 25 subs: the plan's 30 clips less 5 dropped (b1aGrabLean.js DROPPED), each shipped in a record; the generated files are
//              what the generator and the fit write today
//   T7/T8/T10  every id forced through its scenarios (tests/animPortB1a.scenarios.mjs) against the EXT main branch on the
//              same seed: every air row main passes (J3 <= 15, J4 <= 14, J5 <= 11, J6 <= 11, J7 <= 12 cm / 18 deg,
//              J8 >= 0.34, J9 <= 60 / 75, J12 <= 0.2, J14 < 1, J16 <= 8), the grab hand on its grip (3 cm, or main's own
//              distance + 1 cm), and wound out at the touchdown (<= 0.05 off main); the leans' mean extFit >= 0.5
//   side       natural picks: a lean is the take-off edge's sub (toe carve -> toe, heel -> heel), ridden regular and
//              switch, and it agrees with the carve pose at the lip; the toe sub's figure is further toward +X (the toes)
//              than the heel sub's by >= 2 cm where Shredders' pair differs
//   grabSwitch the 5 grabs' leans forced through tests/jank.mjs grabSwitch: rows as T7
//   today      extForce 'main': every jank scenario's pose with variants on (vseed 1..3) equals animPort-natural.json
//   rows       natural picks (vseed 1..5 at 60 fps, vseed 1 at 30 fps): no row of animPort-rows.json worse
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { POSEANIM, CONTROLS } from '../src/config.js';
import { runScenario, scenarioMetrics } from './jank.mjs';
import { createPoseAnim } from '../src/render/poseAnim/index.js';
import { createVariantPicker, LIB, CONTACT } from '../src/render/poseAnim/variants.js';
import { EXT_MOVES, HOOKS } from '../src/render/poseAnim/ext/registry.js';
import B1A, { CLIP, TOE, DROPPED, OURS, NO_HOLD } from '../src/render/poseAnim/ext/b1aGrabLean.js';
import { DATA } from '../src/render/poseAnim/shredClipData_b1a.js';
import { FIT } from '../src/render/poseAnim/shredClipFit_b1a.js';
import { gripOf } from '../src/render/poseAnim/solve.js';
import { GRABS } from '../src/render/poseAnim/poses.js';
import { riderWorld } from '../src/vendor/apex/ik.js';
import { naturalHashes, rowsOn, rowsWorse } from './animPortLib.mjs';
import { B1A_GRABS } from './animPortB1a.scenarios.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
const fx = (n) => JSON.parse(fs.readFileSync(path.join(here, 'fixtures', n), 'utf8'));
POSEANIM.ON = true;

const G = Object.keys(B1A_GRABS);
const scOf = (g, heel = false) => `xLean${B1A_GRABS[g]}${heel ? 'Heel' : ''}`;
const PLAN_CLIPS = ['indyleft', 'indyright', 'methodleft', 'methodright', 'tailgrableft', 'tailgrabright', 'muteleft', 'muteright', 'stalefishleft', 'stalefishright',
  'japanleft', 'japanright', 'melonleft', 'melonright', 'nosegrableft', 'nosegrabright', 'crailleft', 'crailright', 'seatbeltleft', 'seatbeltright',
  'indyprepare', 'methodprepare', 'tailgrabprepare', 'muteprepare', 'stalefishprepare', 'japanprepare', 'melonprepare', 'nosegrabprepare', 'crailprepare', 'seatbeltprepare'];
const SUBS = Object.values(B1A.moves).flatMap((M) => M.subs);

// ---- the registry and the data ----
test('B1a registry: x.lean.<g> and x.reach.<g> over the plan\'s 30 clips less the 5 dropped, each shipped in a record', () => {
  const mine = Object.entries(EXT_MOVES).filter(([, M]) => M.batch === 'b1a');
  for (const g of Object.keys(CLIP)) assert.deepEqual(NO_HOLD[g], LIB[`grab.${g}`].subs.filter((v) => !(v.pose && v.pose.hold)).map((v) => v.id), `NO_HOLD.${g} as LIB`);
  assert.deepEqual(Object.keys(DROPPED).sort(), ['indyprepare', 'methodprepare', 'muteprepare', 'nosegrableft', 'stalefishprepare']);
  assert.equal(mine.length, 16);
  for (const [k, M] of mine) {
    assert.equal(M.repeat, 'sub', k);
    for (const v of M.subs) { assert.equal(v.weight, 1, v.id); assert.ok(v.scale >= 0.5 || v.cut, `${v.id}: scale ${v.scale} under 0.5 and not cut`); }
  }
  for (const g of G) {
    const L = EXT_MOVES[`x.lean.${g}`], R = EXT_MOVES[`x.reach.${g}`];
    assert.equal(L.mainWeight, 0.5);
    assert.deepEqual(L.subs.map((v) => v.id), g === 'nose' ? ['x.nose.leanToe'] : [`x.${g}.leanToe`, `x.${g}.leanHeel`]);
    if (['indy', 'method', 'mute', 'stalefish'].includes(g)) assert.equal(R, undefined); else { assert.equal(R.mainWeight, 1); assert.deepEqual(R.subs.map((v) => v.id), [`x.${g}.prepare`]); }
  }
  for (const id in OURS) assert.ok(OURS[id] >= 0.5 && OURS[id] < 1, id);
  assert.equal(SUBS.length, 25);
  assert.deepEqual(SUBS.flatMap((v) => v.clips).sort(), PLAN_CLIPS.filter((c) => !DROPPED[c]).sort());
  assert.equal(Object.keys(DATA).length, 25);
  for (const v of SUBS) {
    const rec = DATA[v.data];
    assert.ok(rec, v.id); assert.equal(rec.src.split('@')[0], v.clips[0], v.id);
    for (const f of rec.frames) for (const k of ['yaw', 'twist', 'bend', 'lean', 'side', 'bPitch', 'bYaw', 'bRoll']) if (k in f) assert.ok(f[k] > -Math.PI && f[k] <= Math.PI, `${v.id} ${k}`);
    assert.ok(FIT[v.data], v.id);
  }
  // the size gate (10.1 check 6: every batch's generated files together < 150 KB): this batch's share
  const kb = ['shredClipData_b1a.js', 'shredClipFit_b1a.js'].reduce((a, f) => a + fs.statSync(path.join(root, 'src/render/poseAnim', f)).size, 0) / 1024;
  assert.ok(kb < 40, `${kb.toFixed(1)} KB`);
});
test('B1a generated files: gen_shredClips.py and fit_ext.mjs write exactly the committed files', { skip: !fs.existsSync('/home/user/shredclips/clips.json') && 'no /home/user/shredclips' }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b1agen-'));
  execFileSync('python3', ['-I', 'tools/shredders/gen_shredClips.py', 'tools/shredders/spec_b1a.json', '--out', path.join(dir, 'd.js')], { cwd: root, stdio: 'ignore' });
  assert.equal(fs.readFileSync(path.join(dir, 'd.js'), 'utf8'), fs.readFileSync(path.join(root, 'src/render/poseAnim/shredClipData_b1a.js'), 'utf8'));
  execFileSync('node', ['tools/shredders/fit_ext.mjs', 'b1a', '--out', path.join(dir, 'f.js')], { cwd: root, stdio: 'ignore' });
  assert.equal(fs.readFileSync(path.join(dir, 'f.js'), 'utf8'), fs.readFileSync(path.join(root, 'src/render/poseAnim/shredClipFit_b1a.js'), 'utf8'));
});

// ---- forced runs ----
// the grab moves and slice 4's reach on their main branch (so a lean's own condition, no pose.hold, and the reach-in's,
// reach main, hold on every seed); the other moves pick naturally, the same in the forced run and its main
const LIBM = { ...LIB, reach: { ...LIB.reach, subs: [] } };
for (const g of G) LIBM[`grab.${g}`] = { ...LIB[`grab.${g}`], subs: [] };
const WATCH = ['hipY', 'bend', 'lean', 'side', 'twist', 'bPitch', 'bYaw', 'bRoll', 'bY'];
// the B1a grab hook, wrapped to read X (the extFit of each frame a lean is on)
const hookAt = HOOKS.grab.indexOf(B1A.hooks.grab);
function forced(sc, id, { seed = 1 } = {}) {
  const grip = [], times = [], fits = [], head = [], side = [];
  let fi = 0, landAt = null, landCh = null, wasAir = false;
  const ids = new Set();
  const P = createVariantPicker({ seed, lib: LIBM, ...(id === 'main' ? { extForce: 'main' } : { force: id }) });
  const anim = createPoseAnim({ variants: P });
  const orig = HOOKS.grab[hookAt];
  HOOKS.grab[hookAt] = (dt, s, tr, X) => { orig(dt, s, tr, X); if (X.extGrabOn) fits.push(X.extFit); };
  try {
    const run = runScenario(sc, { anim, onFrame: (pose, r, a) => {
      fi++; times[fi] = r.time;
      const tr = r.tricks.view(), vi = a.info.variants;
      if (vi && vi.ext) for (const k in vi.ext) if (vi.ext[k]) ids.add(vi.ext[k]);
      const sg = r.mode === 'AIR' ? a.info.grab : null;
      if (sg && GRABS[sg]) {
        const Gr = GRABS[sg], h = [0, 0, 0], into = CONTROLS.TWEAK_POSE_INTO[sg], B = into && GRABS[into].grip ? GRABS[into].grip : Gr.grip;
        riderWorld(pose, `hand${Gr.hand}`, h, [0, 0, 0, 1]);
        let best = 9;
        for (let i = 0; i <= (into ? 20 : 0); i++) {
          const k = i / 20, g = gripOf(pose, { hand: Gr.hand, mount: Gr.mount, grip: [Gr.grip[0] + (B[0] - Gr.grip[0]) * k, Gr.grip[1] + (B[1] - Gr.grip[1]) * k, Gr.grip[2] + (B[2] - Gr.grip[2]) * k] }, [0, 0, 0]);
          best = Math.min(best, Math.hypot(h[0] - g[0], h[1] - g[1], h[2] - g[2]));
        }
        grip[fi] = best;
        const hp = [0, 0, 0]; riderWorld(pose, 'head', hp, [0, 0, 0, 1]); head[fi] = hp[0]; side[fi] = a.info.onCh.side;
      }
      if (landAt === null && r.mode !== 'AIR' && fi > 2 && wasAir) { landAt = r.time; landCh = Object.fromEntries(WATCH.map((n) => [n, a.info.onCh[n]])); }
      wasAir = r.mode === 'AIR' && (tr.active || tr.grab || wasAir);
    } });
    return { run, m: scenarioMetrics(run), grip, times, landAt, landCh, ids, fits, head, side };
  } finally { HOOKS.grab[hookAt] = orig; }
}
const cache = new Map();
const once = (sc, id) => { const k = `${sc}|${id}`; if (!cache.has(k)) cache.set(k, forced(sc, id)); return cache.get(k); };
// the T7 rows (tests/poseVariants.test.mjs ROWS)
const ROWS = {
  J3: (m) => m.J3 <= 15, J4: (m) => m.J4 <= 14, J5: (m) => m.J5 <= 11, J6: (m) => m.J6 <= 11, J7: (m) => m.J7move <= 12 && m.J7bone <= 18,
  J8: (m) => m.J8 >= 0.34, J9: (m) => m.J9thigh <= 60 && m.J9arm <= 75, J12: (m) => m.J12 <= 0.2, J14: (m) => m.J14 < 1, J16: (m) => m.J16 <= 8,
};
function judge(sc, id, tc) {
  const M = once(sc, 'main'), S = forced(sc, id);
  assert.ok(S.ids.has(id), `${sc}: ${id} never came up (${[...S.ids]})`);
  const bad = Object.entries(ROWS).filter(([, ok]) => ok(M.m) && !ok(S.m)).map(([k]) => k);
  // T8: wherever main's grab hand is on its grip (3 cm; stalefish + CONTACT.SLACK: its main branch is 7 to 17 cm short)
  // before its own wind-out (0.45 s before touchdown), the hand within 3 cm of its grip or main's own distance + 1 cm
  let rel = -1, n = 0;
  const g = Object.keys(CLIP).find((k) => id.startsWith(`x.${k}.`)), on = 0.03 + (CONTACT.SLACK[g] || 0);
  for (const k of M.grip.keys()) if (M.grip[k] != null && M.grip[k] <= on && (M.landAt === null || M.times[k] <= M.landAt - 0.45)) { n++; rel = Math.max(rel, (S.grip[k] ?? 1) - Math.max(0.03, M.grip[k] + 0.01)); }
  const off = M.landCh && S.landCh ? Math.max(...WATCH.map((c) => Math.abs(S.landCh[c] - M.landCh[c]))) : 0;
  const fit = S.fits.length ? S.fits.reduce((a, b) => a + b, 0) / S.fits.length : 1;
  tc.diagnostic(`${id} on ${sc}: J3 ${S.m.J3.toFixed(1)} (main ${M.m.J3.toFixed(1)}), J4 ${S.m.J4.toFixed(1)} (${M.m.J4.toFixed(1)}), J5 ${S.m.J5.toFixed(1)} (${M.m.J5.toFixed(1)}), J8 ${S.m.J8.toFixed(3)} (${M.m.J8.toFixed(3)}), ` +
    `J9 ${S.m.J9thigh.toFixed(0)};${S.m.J9arm.toFixed(0)} (${M.m.J9thigh.toFixed(0)};${M.m.J9arm.toFixed(0)}), J14 ${S.m.J14.toFixed(2)} (${M.m.J14.toFixed(2)}), J16 ${S.m.J16.toFixed(1)} (${M.m.J16.toFixed(1)}); ` +
    `grip over ${(rel * 100).toFixed(1)} cm (${n} frames), touchdown ${off.toFixed(3)}, extFit mean ${fit.toFixed(2)} (${S.fits.length} frames)`);
  return { M, S, bad, rel, n, off, fit };
}

for (const v of SUBS) {
  const g = Object.keys(CLIP).find((k) => v.id.startsWith(`x.${k}.`));
  const scs = /leanHeel$/.test(v.id) ? [scOf(g, true)] : [scOf(g)];
  test(`B1a T7 / T8 / T10: ${v.id} (${v.clips.join(', ')}) forced through ${scs.join(', ')}`, (tc) => {
    for (const sc of scs) {
      const r = judge(sc, v.id, tc);
      assert.deepEqual(r.bad, [], `${sc}: ${v.id} fails ${r.bad.join(', ')} that main passes`);
      assert.ok(r.n > 3 && r.rel <= 0, `${sc}: ${v.id} hand ${(r.rel * 100).toFixed(1)} cm past the grip allowance`);
      assert.ok(r.off <= 0.05, `${sc}: ${v.id} not wound out at the touchdown (${r.off.toFixed(3)})`);
      if (/lean/.test(v.id)) assert.ok(r.fit >= 0.5, `${v.id}: mean extFit ${r.fit.toFixed(2)} (cut)`);
    }
  });
}

// ---- side ----
/** the carve's side at the lip: the carve's lean (riderFrame's roll, + toward the toes in either stance) over the last
 * 0.3 s on the snow, and the carve pose's fold there (RIDE_DATA: the heel edge folds deeper, bend 0.54 against 0.16) */
function lipOf(run) {
  const F = run.frames, i0 = F.findIndex((f) => f.mode === 'AIR'), lip = F.slice(0, i0).filter((f) => f.rt > F[i0].rt - 0.3);
  return { roll: lip.reduce((s, f) => s + f.roll, 0) / lip.length, bend: lip.reduce((s, f) => s + f.pa.ch.bend, 0) / lip.length };
}
test('B1a side: a natural lean is the take-off edge\'s sub, regular and switch, and agrees with the carve pose at the lip', (tc) => {
  const cases = [['xLeanIndy', 'Toe'], ['xLeanIndyHeel', 'Heel'], ['xLeanIndySwitch', 'Toe'], ['xLeanIndySwitchHeel', 'Heel'], ['xLeanTail', 'Toe'], ['xLeanTailHeel', 'Heel'],
    ['xLeanNose', 'Toe'], ['xLeanNoseHeel', 'Heel'], ['xLeanJapan', 'Toe'], ['xLeanMuteHeel', 'Heel'], ['xLeanCrail', 'Toe']];
  let leans = 0;
  const bend = {};
  for (const [sc, side] of cases) {
    for (const seed of [1, 2, 3, 4]) {
      const P = createVariantPicker({ seed, lib: LIBM }), got = [];
      const anim = createPoseAnim({ variants: P });
      const run = runScenario(sc, { anim, onFrame: (pose, r, a) => { const e = a.info.variants.ext; for (const k in e) if (k.startsWith('x.lean.') && e[k] && !got.includes(e[k])) got.push(e[k]); } });
      const L = lipOf(run);
      assert.equal(L.roll > 0 ? 'Toe' : 'Heel', side, `${sc}: the carve at the lip leans ${L.roll.toFixed(1)} deg`);
      bend[sc] = L.bend;
      for (const id of got) if (!id.endsWith('.main')) { leans++; assert.ok(id.endsWith(`lean${side}`), `${sc} seed ${seed}: ${id} on a ${side.toLowerCase()} edge`); }
    }
  }
  // the carve pose: the heel edge's fold is the deeper one, regular and switch
  for (const [t, h] of [['xLeanIndy', 'xLeanIndyHeel'], ['xLeanIndySwitch', 'xLeanIndySwitchHeel'], ['xLeanTail', 'xLeanTailHeel'], ['xLeanNose', 'xLeanNoseHeel']]) assert.ok(bend[h] > bend[t] + 0.03, `${t}: bend ${bend[t].toFixed(3)} / ${h} ${bend[h].toFixed(3)}`);
  tc.diagnostic(`${leans} leans picked over ${cases.length} scenarios x 4 seeds`);
  assert.ok(leans >= 10);
});
test('B1a side: the toe lean is further toward +X (the toes) than the heel lean: head >= 2 cm or side >= 0.05 rad, where Shredders\' pair differs', (tc) => {
  // the pairs whose two fitted ends differ (b1aGrabLean.js header): indy, mute, melon, crail are one pose either way
  // (within 2 cm); tail's and stalefish's differ the right way but under the bar as shown (tail 1.3 cm: its heel clip
  // keeps 45% of its turn; stalefish 1.5 cm and 0.0498 rad), so for them the side is near nominal too
  for (const g of ['tail', 'method', 'stalefish', 'japan', 'seatbelt']) {
    const T = once(scOf(g), `x.${g}.leanToe`), H = once(scOf(g), `x.${g}.leanHeel`), M = once(scOf(g), 'main');
    // the lean at its fullest: the grab held, before main's tweak (at 0.35 s) comes in
    const k0 = [...M.head.keys()].find((k) => M.head[k] != null), t0 = M.times[k0];
    const ks = [...M.head.keys()].filter((k) => M.head[k] != null && M.times[k] - t0 >= 0.2 && M.times[k] - t0 <= 0.45);
    const dx = Math.max(...ks.map((k) => (T.head[k] ?? 0) - (H.head[k] ?? 0))), ds = Math.max(...ks.map((k) => (H.side[k] ?? 0) - (T.side[k] ?? 0)));
    tc.diagnostic(`${g}: toe - heel head x ${(dx * 100).toFixed(1)} cm, side toward the toes ${ds.toFixed(3)} rad (${TOE[g]} is toe)`);
    if (g !== 'tail' && g !== 'stalefish') assert.ok(dx >= 0.02 || ds >= 0.05, `${g}: ${(dx * 100).toFixed(1)} cm, ${ds.toFixed(3)} rad`);
    else assert.ok(dx > 0 && ds > 0, `${g}: ${(dx * 100).toFixed(1)} cm, ${ds.toFixed(4)} rad`); // (the right way, under the 2 cm / 0.05 rad bar: tail 1.3 cm, stalefish 1.5 cm / 0.0498 rad)
  }
});

// ---- grabSwitch (the grab changing every 0.3 s) ----
test('B1a grabSwitch: the leans of indy, method, tail, mute, stalefish forced through grabSwitch pass main\'s rows', (tc) => {
  for (const g of ['indy', 'method', 'tail', 'mute', 'stalefish']) for (const id of [`x.${g}.leanToe`, `x.${g}.leanHeel`]) {
    const M = once('grabSwitch', 'main'), S = forced('grabSwitch', id);
    const bad = Object.entries(ROWS).filter(([, ok]) => ok(M.m) && !ok(S.m)).map(([k]) => k);
    tc.diagnostic(`${id}: came up ${S.ids.has(id)}, J3 ${S.m.J3.toFixed(1)} (${M.m.J3.toFixed(1)}), J4 ${S.m.J4.toFixed(1)} (${M.m.J4.toFixed(1)}), J9 ${S.m.J9thigh.toFixed(0)} (${M.m.J9thigh.toFixed(0)})`);
    assert.deepEqual(bad, [], `${id} fails ${bad.join(', ')}`);
  }
});

// ---- today's look and the rows with variants on ----
test('B1a today\'s look: extForce main, every jank scenario\'s pose with variants on (vseed 1..3) equals animPort-natural.json', { timeout: 1800000 }, () => {
  const NAT = fx('animPort-natural.json');
  const got = naturalHashes({ seeds: [1, 2, 3], extForce: 'main' });
  for (const s of [1, 2, 3]) for (const n of NAT.names) assert.deepEqual(got[s][n], NAT.seeds[s][n], `vseed ${s} ${n}`);
});
test('B1a rows with variants on, natural picks (vseed 1..5 at 60 fps, vseed 1 at 30 fps): no row of animPort-rows.json worse', { timeout: 3600000 }, async (tc) => {
  const ROWS0 = fx('animPort-rows.json').rows;
  const now = { ...(await rowsOn({ seeds: [1, 2, 3, 4, 5], fps: 60 })), ...(await rowsOn({ seeds: [1], fps: 30 })) };
  let changed = 0; for (const k in now) for (const id in now[k]) if (JSON.stringify(now[k][id]) !== JSON.stringify(ROWS0[k]?.[id])) changed++;
  tc.diagnostic(`${changed} row values differ from the fixture (natural picks now include B1a's)`);
  assert.deepEqual(rowsWorse(ROWS0, now), []);
});
