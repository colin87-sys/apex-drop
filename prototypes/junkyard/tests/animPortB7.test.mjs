// The animation port, batch B7 (/mnt/project-files/animation-port/PLAN_REV.md section 7, B7; section 10.1): ride arm idles
// (x.rideIdle) and ride emotes (x.emote). The registry and the data, the triggers on a scripted X, each id forced through
// its scenario (fires; G rows against main; feet on the bindings), never in a pop zone, out within 0.2 s of a steer, the
// switch ride, today's look with extForce 'main' (animPort-natural.json) and the J rows with variants on (animPort-rows.json).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { POSEANIM } from '../src/config.js';
import { runScenario } from './jank.mjs';
import { popZoneAt } from '../src/sim/rider.js';
import { createPoseAnim } from '../src/render/poseAnim/index.js';
import { createVariantPicker, LIB, EXT_IDS } from '../src/render/poseAnim/variants.js';
import { EXT_MOVES, EXT_BATCH } from '../src/render/poseAnim/ext/registry.js';
import B7 from '../src/render/poseAnim/ext/b7RideLife.js';
import { DATA } from '../src/render/poseAnim/shredClipData_b7.js';
import { G_ROWS, badRows } from './slice5Lib.mjs';
import { naturalHashes, rowsOn, rowsWorse } from './animPortLib.mjs';
import './animPortB7.scenarios.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
const fx = (n) => JSON.parse(fs.readFileSync(path.join(here, 'fixtures', n), 'utf8'));
const MOVES = ['x.emote', 'x.rideIdle'];
const IDS = Object.values(B7.moves).flatMap((M) => M.subs.map((v) => v.id));
const CHANNELS = ['bend', 'hLx', 'hLy', 'hLz', 'hRx', 'hRy', 'hRz', 'lean', 'side', 'twist'];
const CLIPS = { 'x.ride.rot': 'ridearmsrotation', 'x.ride.updown': 'ridearmsupdown', 'x.ride.relax': 'armrelax', 'x.ride.leftrot': 'armleftrot',
  'x.ride.rightrot': 'armrightrot', 'x.emote.greet': 'remo_greet', 'x.emote.laugh': 'remo_laugh', 'x.emote.talk': 'remo_talk' };

// ---- the registry and the data ----
test('B7 registry: x.rideIdle and x.emote, 8 ids with their clips, main today\'s look, repeat sub, in LIB', () => {
  assert.deepEqual(Object.keys(B7.moves).sort(), MOVES);
  assert.deepEqual(Object.keys(B7.hooks).sort(), ['event', 'ride']);
  for (const m of MOVES) { assert.equal(EXT_BATCH[m], 'b7'); assert.equal(EXT_MOVES[m].repeat, 'sub'); assert.equal(LIB[m].ext, true); assert.equal(EXT_MOVES[m].mainWeight, 1); }
  assert.deepEqual(IDS.sort(), Object.keys(CLIPS).sort());
  for (const id of IDS) assert.ok(EXT_IDS.includes(id), id);
  for (const M of Object.values(B7.moves)) for (const v of M.subs) {
    assert.deepEqual(v.clips, [CLIPS[v.id]], v.id);
    assert.ok(v.rec && v.rec === DATA[v.id], `${v.id} plays its record`);
    assert.ok(v.check && v.check.length, `${v.id} names its scenarios`);
  }
  const W = Object.fromEntries(B7.moves['x.rideIdle'].subs.map((v) => [v.id, v.weight]));
  assert.deepEqual(W, { 'x.ride.rot': 1, 'x.ride.updown': 1, 'x.ride.relax': 2, 'x.ride.leftrot': 1, 'x.ride.rightrot': 1 });
});
test('B7 data: board frame, deltas against ridingidle @0, hands / twist / bend / lean / side only, the planned frame counts', () => {
  const N = { 'x.ride.rot': [4, true], 'x.ride.updown': [3, false], 'x.ride.relax': [6, true], 'x.ride.leftrot': [5, true], 'x.ride.rightrot': [5, true],
    'x.emote.greet': [8, false], 'x.emote.laugh': [8, false], 'x.emote.talk': [12, false] };
  assert.deepEqual(Object.keys(DATA).sort(), Object.keys(N).sort());
  for (const [k, r] of Object.entries(DATA)) {
    assert.equal(r.frame, 'board'); assert.equal(r.delta, true); assert.equal(r.ref, 'ridingidle@0'); assert.ok(r.src.startsWith(`${CLIPS[k]}@`), k);
    assert.equal(r.frames.length, N[k][0], k); assert.equal(r.loop, N[k][1], k);
    for (const f of r.frames) assert.deepEqual(Object.keys(f).sort(), CHANNELS, k);
  }
  // armrightrot is armleftrot's twin (PLAN_REV 4.3)
  assert.deepEqual(DATA['x.ride.rightrot'].frames, DATA['x.ride.leftrot'].frames);
});
const noClips = !fs.existsSync('/home/user/shredclips/clips.json') && 'no /home/user/shredclips (gen_shredClips.py header: data setup)';
test('B7 data: shredClipData_b7.js is gen_shredClips.py\'s output for spec_b7.json', { skip: noClips }, () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'b7gen-')), 'shredClipData_b7.js');
  execFileSync('python3', ['-I', 'tools/shredders/gen_shredClips.py', 'tools/shredders/spec_b7.json', '--out', out], { cwd: root, stdio: 'ignore' });
  assert.equal(fs.readFileSync(out, 'utf8'), fs.readFileSync(path.join(root, 'src/render/poseAnim/shredClipData_b7.js'), 'utf8'));
});

// ---- the triggers, on a scripted X (the real picker) ----
/** A scripted X and rider state: tick(dt, { calm, steer, zone, carveK, landT }) runs the ride hook; ev(e) the event hook. */
function bench(pickerOpts = {}) {
  const P = createVariantPicker({ seed: 1, ...pickerOpts });
  const X = { time: 0, calmFor: 0, carveK: 0, landT: 9, goodRow: 0, shownNow: {},
    pick: (m, c) => P.pick(m, c), addP: () => {}, shown(id, w) { X.shownNow[id] = w; } };
  const s = { steer: 0, zone: false, set: null, speedCheck: 0 };
  return {
    X, P,
    tick(dt, o = {}) {
      X.time += dt; X.landT += dt; X.shownNow = {};
      X.calmFor = o.calm === false ? 0 : X.calmFor + dt; X.carveK = o.carveK ?? 0;
      s.steer = o.steer ?? 0; s.zone = !!o.zone; s.speedCheck = o.speedCheck ?? 0;
      B7.hooks.ride(dt, s, X);
      return X.shownNow;
    },
    ev(e) { B7.hooks.event(e, X); },
  };
}
const dt = 1 / 60;
const runFor = (B, secs, o) => { let last = {}; for (let t = 0; t < secs - 1e-9; t += dt) last = B.tick(dt, o); return last; };
test('B7 x.rideIdle: picked as calmFor reaches 1.5 s, 1.0-2.5 s of whole loops, in / out 0.3 s, 5 s cooldown', () => {
  const B = bench({ force: 'x.ride.rot' });
  assert.deepEqual(runFor(B, 1.49), {});
  let on = 0, first = null, peak = 0;
  for (let t = 0; t < 4; t += dt) { const S = B.tick(dt); const w = S['x.ride.rot'] || 0; if (w > 0) { on += dt; first ??= t; peak = Math.max(peak, w); } }
  assert.ok(first !== null && first < 0.05, `starts at 1.5 s (${first})`);
  assert.ok(on >= 0.95 && on <= 2.5 + 0.05, `plays ${on.toFixed(2)} s`);
  assert.ok(Math.abs(on - Math.round(on)) < 0.05, `whole 1.0 s loops (${on.toFixed(2)} s)`);
  assert.ok(peak > 0.99);
  // calm again: cooldown 5 s after one shown; a new calm stretch reaching 1.5 s inside it shows nothing
  B.tick(dt, { calm: false });
  assert.deepEqual(runFor(B, 1.6), {});
  // after the cooldown it shows again
  runFor(B, 5, { calm: false });
  let again = false; for (let t = 0; t < 2; t += dt) if (B.tick(dt)['x.ride.rot']) again = true;
  assert.ok(again, 'shows again after the cooldown');
});
test('B7 x.rideIdle: a steer, the carve, a speed check end it over 0.15 s; a pop zone at once; a pump / slash / take-off end it', () => {
  for (const o of [{ steer: 0.35 }, { steer: -0.5 }, { carveK: 0.12 }, { speedCheck: 1 }]) {
    const B = bench({ force: 'x.ride.relax' }); runFor(B, 2.2);
    let w = 1, t = 0;
    for (; t < 0.3 && w > 0; t += dt) w = B.tick(dt, { ...o, calm: false })['x.ride.relax'] || 0;
    assert.ok(t <= 0.15 + 2 * dt, `${JSON.stringify(o)}: out in ${t.toFixed(3)} s`);
  }
  { const B = bench({ force: 'x.ride.relax' }); runFor(B, 2.2); assert.equal(B.tick(dt, { zone: true, calm: false })['x.ride.relax'] ?? 0, 0, 'zone: 0 at once'); }
  for (const type of ['pump', 'slash', 'takeoff', 'land', 'grind']) {
    const B = bench({ force: 'x.ride.relax' }); runFor(B, 2.2); B.ev({ type });
    const w = runFor(B, 0.16, { calm: false })['x.ride.relax'] ?? 0;
    assert.equal(w, 0, type);
  }
});
test('B7 x.emote: laugh / greet 0.3 s after the landing that makes a good row of 2, only if calm for that 0.3 s', () => {
  const B = bench(); runFor(B, 0.1, { calm: false });
  const land = (good) => { B.X.goodRow = good ? B.X.goodRow + 1 : 0; B.X.landT = 0; B.ev({ type: 'land', grade: good ? 'PERFECT' : 'CLEAN' }); };
  land(true); assert.deepEqual(runFor(B, 1, { calm: false }), {}, 'one good landing: nothing');
  const got = new Set();
  for (let i = 0; i < 12; i++) {
    land(true);
    let firstAt = null;
    for (let t = 0; t < 1.5; t += dt) { const S = B.tick(dt, { calm: false }); for (const k in S) if (S[k] > 0) { got.add(k); firstAt ??= t; } }
    if (firstAt !== null) assert.ok(firstAt >= 0.3 - dt && firstAt < 0.3 + 2 * dt, `0.3 s after (${firstAt})`);
    runFor(B, 15, { calm: false }); // the cooldown
  }
  assert.deepEqual([...got].sort(), ['x.emote.greet', 'x.emote.laugh']);
  // a steer inside the 0.3 s: nothing
  const C = bench({ force: 'x.emote.laugh' }); C.X.goodRow = 1; C.ev({ type: 'land' });
  C.X.goodRow = 2; C.X.landT = 0; C.ev({ type: 'land' });
  runFor(C, 0.15, { calm: false }); C.tick(dt, { steer: 0.4, calm: false });
  assert.deepEqual(runFor(C, 1, { calm: false }), {});
  // a late STOMP that makes the row counts too
  const D = bench({ force: 'x.emote.laugh' }); D.X.goodRow = 1; D.ev({ type: 'land' }); D.X.landT = 0; D.ev({ type: 'land' }); // (CLEAN: the row is 1)
  D.X.goodRow = 2; D.ev({ type: 'stomp' });
  let seen = false; for (let t = 0; t < 1; t += dt) if (D.tick(dt, { calm: false })['x.emote.laugh']) seen = true;
  assert.ok(seen, 'the late STOMP');
});
test('B7 x.emote: greet on celebrate; talk as calmFor reaches 6 s; 15 s cooldown; a respawn clears', () => {
  const B = bench({ force: 'x.emote.greet' }); runFor(B, 0.5, { calm: false });
  B.ev({ type: 'celebrate' });
  let on = 0; for (let t = 0; t < 2; t += dt) if (B.tick(dt, { calm: false })['x.emote.greet'] > 0) on += dt;
  assert.ok(on > 0.6 && on < 0.8, `greet ${on.toFixed(2)} s`);
  B.ev({ type: 'celebrate' }); assert.deepEqual(runFor(B, 1, { calm: false }), {}, 'cooldown');
  B.ev({ type: 'respawn' }); B.ev({ type: 'celebrate' });
  on = 0; for (let t = 0; t < 2; t += dt) if (B.tick(dt, { calm: false })['x.emote.greet'] > 0) on += dt;
  assert.ok(on > 0.6, 'after a respawn');
  const T = bench({ force: 'x.emote.talk' });
  let at = null; for (let t = 0; t < 7; t += dt) { const S = T.tick(dt); if (S['x.emote.talk'] && at === null) at = t; }
  assert.ok(at !== null && Math.abs(at - 6) < 0.05, `talk at ${at}`);
  // talk ends the idle
  const I = bench({ force: 'x.emote.talk' });
  assert.ok(runFor(I, 6.1)['x.emote.talk'] > 0);
});
test('B7: nothing with extForce main; the picker is called only at the triggers (no per-frame picks)', () => {
  const B = bench({ extForce: 'main' }); let n = 0; const p = B.X.pick; B.X.pick = (m, c) => { n++; return p(m, c); };
  assert.deepEqual(runFor(B, 8), {});
  assert.equal(n, 2, 'idle at 1.5 s, talk at 6 s');
});

// ---- each id forced through its scenarios: it fires, its G rows against main, the feet on the bindings ----
const DEG = 180 / Math.PI;
const SKIP = new Set(['board', 'nose', 'tail', 'root']);
const qang = (a, b, o) => { const d = Math.abs(a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3]); return 2 * Math.acos(Math.min(1, d)) * DEG; };
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** a run with picker opts; per frame the B7 ids' shown weight, and whether the frame was in a pop / rail / wall zone */
function runB7(sc, opts) {
  const was = POSEANIM.ON; POSEANIM.ON = true;
  try {
    const shown = [], zone = [], steer = [];
    const run = runScenario(sc, { anim: createPoseAnim({ variants: createVariantPicker({ seed: 1, ...opts }) }), onFrame: (p, r, a) => {
      const S = a.info.variants.shown, o = {}; for (const id of IDS) if (S[id] > 0) o[id] = S[id];
      shown.push(o); zone.push(!!(popZoneAt(r.x, r.z) || r.railZone || r.wallZone)); steer.push(r.steer || 0);
    } });
    // (runScenario keeps up to 0.6 s of frames from before its window: align the per-frame lists to run.frames)
    const k = shown.length - run.frames.length;
    return { run, shown: shown.slice(k), zone: zone.slice(k), steer: steer.slice(k) };
  } finally { POSEANIM.ON = was; }
}
/** G3, G4, G8, G9, G14 (tests/slice5Lib.mjs forcedJib's) over frame indices W */
function gRows(run, W) {
  const F = run.frames, B = run.bones, m = { G3: 0, G4: 0, G8: Infinity, G8max: 0, G9thigh: 0, G9arm: 0, G14: 0, n: W.length };
  const inW = new Set(W);
  for (const i of W) {
    const f = F[i], a = F[i - 1];
    if (a && inW.has(i - 1)) {
      for (let k = 0; k < B.length; k++) if (!SKIP.has(B[k])) m.G3 = Math.max(m.G3, qang(a.q, f.q, k * 4));
      for (const k of Object.keys(f.body)) m.G4 = Math.max(m.G4, dist3(a.body[k], f.body[k]) * 100);
    }
    m.G8 = Math.min(m.G8, f.leg.L, f.leg.R); m.G8max = Math.max(m.G8max, f.leg.L, f.leg.R);
    m.G9thigh = Math.max(m.G9thigh, Math.abs(f.twist.hipL), Math.abs(f.twist.hipR));
    m.G9arm = Math.max(m.G9arm, Math.abs(f.twist.armL), Math.abs(f.twist.armR));
    if (!f.swapping) m.G14 = Math.max(m.G14, f.ankle * 100);
  }
  return m;
}
const subOf = (id) => Object.values(B7.moves).flatMap((M) => M.subs).find((v) => v.id === id);
for (const id of IDS) {
  test(`B7 forced ${id}: fires on its scenarios (>= 0.5 for >= 0.2 s), G rows against main, feet on the bindings (J14 < 1 cm)`, { timeout: 300000 }, () => {
    for (const sc of [...new Set([...subOf(id).check, ...(id.startsWith('x.ride.') ? ['xCruiseSwitch'] : [])])]) {
      const S = runB7(sc, { force: id }), M = runB7(sc, { extForce: 'main' });
      assert.equal(S.run.frames.length, M.run.frames.length, sc);
      const W = S.shown.map((o, i) => (o[id] > 0.01 ? i : -1)).filter((i) => i >= 0);
      let best = 0, run = 0;
      for (let i = 0; i < S.shown.length; i++) { if ((S.shown[i][id] || 0) >= 0.5) { run += S.run.frames[i].dt; best = Math.max(best, run); } else run = 0; }
      assert.ok(best >= 0.2, `${sc}: ${id} shown >= 0.5 for ${best.toFixed(2)} s`);
      for (const o of S.shown) for (const k in o) assert.equal(k, id, `${sc}: only ${id} of B7 shows (${k})`);
      const a = gRows(S.run, W), b = gRows(M.run, W);
      assert.deepEqual(badRows(a, b), [], `${sc} ${id}: ${JSON.stringify(a)} main ${JSON.stringify(b)}`);
      assert.ok(a.G14 < 1, `${sc} ${id}: J14 ${a.G14.toFixed(2)} cm`);
      // it changes the picture (the main run is the same frames without it)
      let moved = 0;
      for (const i of W) for (const k of ['handL', 'handR']) moved = Math.max(moved, dist3(S.run.frames[i].body[k], M.run.frames[i].body[k]) * 100);
      assert.ok(moved > 2, `${sc} ${id}: the hands move ${moved.toFixed(1)} cm off main`);
    }
  });
}
test('B7: the scenarios with natural picks: never shown in a pop zone; under 0.05 within 0.2 s of a steer >= 0.3; no-finger cruise shows nothing', { timeout: 300000 }, () => {
  for (const sc of ['xCruise', 'xCruiseSwitch', 'xCruiseLong', 'xGoodRow', 'xSpot', 'xCruiseSteer', 'xCruiseTalkSteer', 'xCruiseFree']) for (const seed of [1, 2]) {
    const R = runB7(sc, { seed });
    const w = R.shown.map((o) => Object.values(o).reduce((x, y) => Math.max(x, y), 0));
    for (let i = 0; i < w.length; i++) if (R.zone[i]) assert.equal(w[i], 0, `${sc} seed ${seed}: shown in a zone at ${R.run.frames[i].t.toFixed(2)} s`);
    for (let i = 0; i < w.length; i++) if (Math.abs(R.steer[i]) >= 0.3) {
      for (let j = i; j < w.length && R.run.frames[j].t <= R.run.frames[i].t + 0.25; j++) if (R.run.frames[j].t >= R.run.frames[i].t + 0.2) assert.ok(w[j] < 0.05, `${sc}: ${w[j]} at ${R.run.frames[j].t.toFixed(2)} s`);
    }
    if (sc === 'xCruiseFree') assert.ok(w.every((x) => x === 0), 'with no finger the idle arcs keep calmFor under 1.5 s');
  }
  // the steer scenarios cut a shown layer
  for (const [sc, id] of [['xCruiseSteer', 'x.ride.rot'], ['xCruiseTalkSteer', 'x.emote.talk']]) {
    const R = runB7(sc, { force: id });
    const i0 = R.steer.findIndex((s, i) => Math.abs(s) >= 0.3 && (R.shown[i][id] || 0) > 0.3);
    assert.ok(i0 >= 0, `${sc}: ${id} on when the steer comes`);
    const t0 = R.run.frames[i0].t;
    const after = R.shown.filter((o, i) => R.run.frames[i].t >= t0 + 0.2 && R.run.frames[i].t < t0 + 0.6).map((o) => o[id] || 0);
    assert.ok(after.length && after.every((x) => x < 0.05), `${sc}: ${id} out within 0.2 s`);
  }
});

// ---- 10.1 checks 2 and 3: today's look with extForce main; the J rows with variants on ----
test('B7 today\'s look: every jank scenario with variants on and extForce main (vseed 1..3) equals animPort-natural.json', { timeout: 1800000 }, () => {
  const NAT = fx('animPort-natural.json');
  const got = naturalHashes({ seeds: [1, 2, 3], names: NAT.names, extForce: 'main' });
  for (const s of [1, 2, 3]) for (const n of NAT.names) assert.deepEqual(got[s][n], NAT.seeds[s][n], `vseed ${s} ${n}`);
});
test('B7 J rows with variants on, natural picks (vseed 1..5 at 60 fps, vseed 1 at 30 fps): no pass fails, no fail worse', { timeout: 3600000 }, async () => {
  const ROWS = fx('animPort-rows.json').rows;
  const now = { ...(await rowsOn({ seeds: [1, 2, 3, 4, 5], fps: 60 })), ...(await rowsOn({ seeds: [1], fps: 30 })) };
  assert.deepEqual(rowsWorse(ROWS, now), []);
});
// (the B7 scenario file is importable on its own: the census, rigged-check and extShots load it)
test('B7 scenarios file loads standalone', async () => { await import(pathToFileURL(path.join(here, 'animPortB7.scenarios.mjs')).href); });
