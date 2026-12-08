// The vendored clip library and pose code parse the copied board pack in Node.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { decodePack, sampleClip } from '../src/vendor/apex/library.js';
import { Pose } from '../src/vendor/apex/pose.js';
import { ikFootToMount, ankleWorld } from '../src/vendor/apex/ik.js';
import { TOY_BONES } from '../src/vendor/apex/rig.js';

const dir = new URL('../tools/assets-src/anim/', import.meta.url);

test('anim_board pack: 40 clips, 22 bones, 24 fps, all frames finite', () => {
  const index = JSON.parse(fs.readFileSync(new URL('anim_board.json', dir)));
  const bin = fs.readFileSync(new URL('anim_board.bin', dir));
  const pack = decodePack(index, new Int16Array(bin.buffer, bin.byteOffset, bin.byteLength / 2));
  assert.equal(pack.clips.size, 40);
  assert.equal(pack.layout.nb, 22);
  assert.equal(index.fps, 24);
  assert.equal(TOY_BONES.length, 19);
  for (const [name, clip] of pack.clips) {
    assert.ok(clip.frames > 0, name);
    assert.ok(clip.q.every(Number.isFinite), name);
  }
  for (const name of ['board_ride', 'board_carve_toe', 'board_carve_heel', 'board_tuck', 'board_ollie', 'board_grab_indy', 'board_rail_boardslide']) {
    assert.ok(pack.clips.has(name), name);
  }
  const pose = new Pose(pack.layout);
  sampleClip(pack.clips.get('board_ride'), 0.5, pose);
  ikFootToMount(pose, 'L', 'bindFront', 1, 'board');
  const a = ankleWorld(pose, 'L');
  assert.ok(a.every(Number.isFinite));
});

test('the embedded pack decodes to the same clips as the binary source', async () => {
  const { boardPack } = await import('../src/render/animPack.js');
  const index = JSON.parse(fs.readFileSync(new URL('anim_board.json', dir)));
  const bin = fs.readFileSync(new URL('anim_board.bin', dir));
  const a = decodePack(index, new Int16Array(bin.buffer, bin.byteOffset, bin.byteLength / 2));
  const b = boardPack();
  assert.equal(b.clips.size, a.clips.size);
  for (const [name, clip] of a.clips) assert.deepEqual(b.clips.get(name).q, clip.q, name);
});
