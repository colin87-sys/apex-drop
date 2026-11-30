// Round trip of the Blender clip pipeline (rider animation plan, section 14, phase 2 gate): the poses authored
// in game terms (tools/models/blender/anim/*.py) -> Blender actions -> glb -> pack-clips.mjs -> runtime decode
// must give back the authored joint rotations within 0.1 degrees (Blender keeps matrices in float32; the
// residual is ~0.06 degrees on IK-solved legs) and translations within 0.5 mm.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { decodePack, sampleClip } from '../src/render/anim/library.js';
import { Pose } from '../src/render/anim/pose.js';

const PACKS = ['board', 'ski', 'bike', 'wing', 'char'];
const have = (p) => fs.existsSync(`public/assets/anim/anim_${p}.json`);

for (const name of PACKS.filter(have)) {
  test(`anim pack ${name}: round trip within 0.1 deg / 0.5 mm`, () => {
    const index = JSON.parse(fs.readFileSync(`public/assets/anim/anim_${name}.json`, 'utf8'));
    const bin = fs.readFileSync(`public/assets/anim/anim_${name}.bin`);
    const pack = decodePack(index, new Int16Array(bin.buffer, bin.byteOffset, bin.byteLength / 2));
    const checkFile = `tools/models/blender/anim/out/anim_${name}.check.json`;
    assert.ok(fs.existsSync(checkFile), 'bake.py writes the reference');
    const check = JSON.parse(fs.readFileSync(checkFile, 'utf8'));
    let maxDeg = 0, maxMm = 0, n = 0;
    for (const [clipName, rows] of Object.entries(check)) {
      const clip = pack.clips.get(clipName);
      assert.ok(clip, `${clipName} packed`);
      const pose = new Pose(pack.layout);
      for (const row of rows) {
        sampleClip(clip, row.frame / index.fps, pose);
        for (const [b, q] of Object.entries(row.rot)) {
          const i = pack.layout.index[b];
          const o = i * 4;
          const dot = Math.abs(pose.q[o] * q[0] + pose.q[o + 1] * q[1] + pose.q[o + 2] * q[2] + pose.q[o + 3] * q[3]);
          maxDeg = Math.max(maxDeg, (2 * Math.acos(Math.min(1, dot)) * 180) / Math.PI);
          n++;
        }
        for (const [b, p] of Object.entries(row.pos)) {
          const o = pack.layout.tindex[b] * 3;
          maxMm = Math.max(maxMm, 1000 * Math.hypot(pose.t[o] - p[0], pose.t[o + 1] - p[1], pose.t[o + 2] - p[2]));
        }
      }
    }
    assert.ok(n > 0);
    assert.ok(maxDeg < 0.1, `max rotation error ${maxDeg.toFixed(4)} deg`);
    assert.ok(maxMm < 0.5, `max translation error ${maxMm.toFixed(3)} mm`);
  });
}

test('pose mirror twice is the identity', () => {
  const index = JSON.parse(fs.readFileSync('public/assets/anim/anim_board.json', 'utf8'));
  const bin = fs.readFileSync('public/assets/anim/anim_board.bin');
  const pack = decodePack(index, new Int16Array(bin.buffer, bin.byteOffset, bin.byteLength / 2));
  const p = sampleClip(pack.clips.get('board_ride'), 0.3, new Pose(pack.layout));
  const m = new Pose(pack.layout).copy(p).mirror().mirror();
  for (let i = 0; i < p.q.length; i++) assert.ok(Math.abs(p.q[i] - m.q[i]) < 1e-6);
  for (let i = 0; i < p.t.length; i++) assert.ok(Math.abs(p.t[i] - m.t[i]) < 1e-6);
});
