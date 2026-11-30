// Runtime animation checks (rider animation plan, section 11.2): clip catalogue per vehicle, runtime IK contact,
// goofy mirror, per-frame cost, and the wingsuit membrane's skinning.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { decodePack, sampleClip } from '../src/render/anim/library.js';
import { Pose } from '../src/render/anim/pose.js';
import { ikFootToMount, mountWorld, ankleWorld, qrot } from '../src/render/anim/ik.js';
import { ANKLE_HEIGHT } from '../src/render/anim/vehicleRigs.js';
import { CLIP_SETS } from '../src/render/anim/riderAnimator.js';
import { PERSONALITY } from '../src/render/anim/personality.js';
import { TOY_THEMES } from '../src/render/toy/catalog.js';
import { TAUNTS } from '../src/render/anim/polish.js';

const load = (name) => {
  const index = JSON.parse(fs.readFileSync(`public/assets/anim/anim_${name}.json`, 'utf8'));
  const bin = fs.readFileSync(`public/assets/anim/anim_${name}.bin`);
  return decodePack(index, new Int16Array(bin.buffer, bin.byteOffset, bin.byteLength / 2));
};
const packs = Object.fromEntries(['board', 'ski', 'bike', 'wing', 'char', 'react'].map((n) => [n, load(n)]));

test('every vehicle has its own clip set at the planned size (no shared clips)', () => {
  const want = { board: 30, ski: 26, bike: 26, wing: 20 };
  for (const [v, n] of Object.entries(want)) {
    const names = [...packs[v].clips.keys()];
    assert.ok(names.length >= n, `${v}: ${names.length} clips, want >= ${n}`);
    for (const c of names) assert.ok(c.startsWith(`${v}_`), `${c} belongs to ${v}`);
  }
  // 10 character celebrations, full + upper-body version each
  for (const theme of Object.keys(TOY_THEMES)) {
    const p = PERSONALITY[theme];
    assert.ok(p, `${theme} has a personality`);
    assert.ok(packs.char.clips.has(p.celebrate), `${p.celebrate} exists`);
    assert.ok(packs.char.clips.has(`${p.celebrate}_up`), `${p.celebrate}_up exists`);
  }
});

test('every clip the animator asks for exists in its vehicle pack', () => {
  const missing = [];
  const walk = (v, x) => {
    if (typeof x === 'string') { if (/^(board|ski|bike|wing)_/.test(x) && !packs[v].clips.has(x)) missing.push(x); return; }
    if (Array.isArray(x)) x.forEach((y) => walk(v, y));
    else if (x && typeof x === 'object') Object.values(x).forEach((y) => walk(v, y));
  };
  for (const [v, set] of Object.entries(CLIP_SETS)) {
    const { feet, hands, mirror, ...clips } = set;
    void feet; void hands; void mirror;
    walk(v, clips);
  }
  assert.deepEqual(missing, []);
});

test('snowboard stance is sideways: root yawed ~90 degrees, left foot on the front binding', () => {
  const c = packs.board.clips.get('board_ride');
  const P = new Pose(packs.board.layout);
  sampleClip(c, 0, P);
  const q = P.getQ('root');
  const fwd = qrot(q, [0, 0, -1], [0, 0, 0]); // the rider's facing direction in body space
  assert.ok(fwd[0] > 0.95, `rider faces the toe edge (+X), got ${fwd.map((x) => x.toFixed(2))}`);
  const aL = ankleWorld(P, 'L'), aR = ankleWorld(P, 'R');
  assert.ok(aL[2] < -0.1 && aR[2] > 0.1, 'left foot forward (toward the nose, -Z), right foot back');
  // head turned toward the nose (down the hill): its forward axis points mostly along -Z
});

function footError(P, side, mount, vehicle) {
  const p = [0, 0, 0], q = [0, 0, 0, 1];
  mountWorld(P, mount, p, q);
  if (vehicle === 'board') {
    // boots point across the board
    const s = Math.SQRT1_2;
    const t = [0, -s, 0, s];
    const x = q[0], y = q[1], z = q[2], w = q[3];
    q[0] = w * t[0] + x * t[3] + y * t[2] - z * t[1];
    q[1] = w * t[1] - x * t[2] + y * t[3] + z * t[0];
    q[2] = w * t[2] + x * t[1] - y * t[0] + z * t[3];
    q[3] = w * t[3] - x * t[0] - y * t[1] - z * t[2];
  }
  const o = qrot(q, [0, ANKLE_HEIGHT, 0.035], [0, 0, 0]);
  const a = ankleWorld(P, side);
  return Math.hypot(a[0] - p[0] - o[0], a[1] - p[1] - o[1], a[2] - p[2] - o[2]);
}

test('feet stay on the bindings / skis / pedals: authored clips and runtime IK after blending', () => {
  for (const v of ['board', 'ski', 'bike']) {
    const set = CLIP_SETS[v];
    const pk = packs[v];
    const P = new Pose(pk.layout), B = new Pose(pk.layout);
    let worstAuthored = 0, worstIk = 0;
    for (const name of [set.base.ride, set.base.turnL, set.base.turnR, set.base.tuck, set.land.soft]) {
      const c = pk.clips.get(name);
      sampleClip(c, c.duration * 0.37, P);
      for (const side of ['L', 'R']) worstAuthored = Math.max(worstAuthored, footError(P, side, set.feet[side], v));
      // blend with another base clip: contact drifts; the runtime IK puts it back
      sampleClip(pk.clips.get(set.base.preload), 0, B);
      P.blend(B, 0.5);
      for (const side of ['L', 'R']) {
        ikFootToMount(P, side, set.feet[side], 1, v);
        worstIk = Math.max(worstIk, footError(P, side, set.feet[side], v));
      }
    }
    assert.ok(worstAuthored < 0.01, `${v}: authored ankle error ${(worstAuthored * 1000).toFixed(1)} mm`);
    assert.ok(worstIk < 0.004, `${v}: runtime IK ankle error ${(worstIk * 1000).toFixed(1)} mm`);
  }
});

test('goofy mirror: the right foot leads on the front binding', () => {
  const P = new Pose(packs.board.layout);
  sampleClip(packs.board.clips.get('board_ride'), 0, P);
  P.mirror();
  const aL = ankleWorld(P, 'L'), aR = ankleWorld(P, 'R');
  assert.ok(aR[2] < -0.1 && aL[2] > 0.1, 'right foot forward after mirroring');
});

test('per-rider frame cost: sample 6 clips + blend + 2 foot IK under 0.05 ms', () => {
  const pk = packs.board;
  const P = new Pose(pk.layout), T = new Pose(pk.layout);
  const names = ['board_ride', 'board_carve_heel', 'board_carve_toe', 'board_tuck', 'board_preload', 'board_idle'].map((n) => pk.clips.get(n));
  const run = (n) => {
    for (let i = 0; i < n; i++) {
      const t = i / 60;
      sampleClip(names[0], t, P);
      for (let k = 1; k < names.length; k++) { sampleClip(names[k], t, T); P.blend(T, 0.2); }
      ikFootToMount(P, 'L', 'bindFront', 1, 'board');
      ikFootToMount(P, 'R', 'bindBack', 1, 'board');
    }
  };
  run(200);
  // best of 5 batches: other test files run in parallel, so a single batch can be noisy
  let ms = Infinity;
  for (let k = 0; k < 5; k++) {
    const t0 = performance.now();
    run(500);
    ms = Math.min(ms, (performance.now() - t0) / 500);
  }
  assert.ok(ms < 0.05, `${ms.toFixed(4)} ms per rider frame`);
});

test('wingsuit membrane is skinned to the gloves, ankles and body only, weights normalised', async () => {
  const { getWingMembraneGeometry } = await import('../src/render/toy/wingMembrane.js');
  const { TOY_BONES } = await import('../src/render/toy/rig.js');
  const g = getWingMembraneGeometry();
  const si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight');
  const used = new Set();
  for (let i = 0; i < si.count; i++) {
    let s = 0;
    for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); s += w; if (w > 0.01) used.add(TOY_BONES[si.getComponent(i, k)]); }
    assert.ok(Math.abs(s - 1) < 1e-3, `vertex ${i} weights sum ${s}`);
  }
  for (const b of ['handL', 'handR', 'footL', 'footR']) assert.ok(used.has(b), `membrane reaches ${b}`);
  for (const b of used) assert.ok(!['head', 'acc0', 'acc1', 'root'].includes(b), `membrane must not follow ${b}`);
});

test('reactions: start and end on their reference pose (additive, no pop), a taunt emote per character, hands tagged', () => {
  const pk = packs.react;
  assert.ok(pk.clips.size >= 17, `${pk.clips.size} reaction clips`);
  assert.ok(!pk.clips.has('react_lookback'), 'no over-the-shoulder look back');
  const A = new Pose(pk.layout), B = new Pose(pk.layout);
  for (const [name, c] of pk.clips) {
    sampleClip(c, 0, A);
    sampleClip(c, c.duration, B);
    let worst = 0;
    for (let i = 0; i < pk.layout.nb; i++) {
      const d = Math.abs(A.q[i * 4] * B.q[i * 4] + A.q[i * 4 + 1] * B.q[i * 4 + 1] + A.q[i * 4 + 2] * B.q[i * 4 + 2] + A.q[i * 4 + 3] * B.q[i * 4 + 3]);
      worst = Math.max(worst, 2 * Math.acos(Math.min(1, d)));
    }
    assert.ok(worst < 0.01, `${name} ends ${(worst * 57.3).toFixed(2)} deg off its first frame`);
    assert.ok(c.duration <= 1.2, `${name} is short (${c.duration}s)`);
    for (const t of c.tags || []) if (t.startsWith('free:')) assert.match(t, /^free:(L|R|LR)$/);
  }
  for (const theme of Object.keys(TOY_THEMES)) assert.ok(pk.clips.has(TAUNTS[theme]), `${theme} taunt ${TAUNTS[theme]}`);
});

test('reaction head turns stay in a human range (head + chest + torso yaw under 60 degrees)', () => {
  const pk = packs.react;
  const P = new Pose(pk.layout);
  for (const [name, c] of pk.clips) {
    for (let t = 0; t <= c.duration; t += 1 / 24) {
      sampleClip(c, t, P);
      // summed twist about the spine: y component of each local quaternion as an angle
      let yaw = 0;
      for (const b of ['torso', 'chest', 'head']) { const q = P.getQ(b); yaw += 2 * Math.asin(Math.max(-1, Math.min(1, q[1]))); }
      assert.ok(Math.abs(yaw) < 60 / 57.3, `${name} @${t.toFixed(2)}: spine + head yaw ${(yaw * 57.3).toFixed(0)} deg`);
    }
  }
});
