// Tails (look plan 4.4): the scarf's anchor, computed in plain JS from the pose and the view's chain, is where
// riderView.js draws bone acc0, through tricks, the carve's roll (outside the trick pivot) and the landing squash.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRiderView } from '../src/render/riderView.js';
import { createRiderAnim } from '../src/render/riderAnim.js';
import { bonePointWorld, qEulerYXZ } from '../src/render/riderFrame.js';
import { RIDER_BONES } from '../src/render/riderModel.js';

test('tails: bonePointWorld matches the three.js rider for acc0 and head in odd poses', () => {
  const scene = new THREE.Scene();
  const view = createRiderView(scene, { shadowKind: 'ellipse' });
  const anim = createRiderAnim();
  const pose = anim.pose;
  // an odd pose: every bone turned a little
  const q = new THREE.Quaternion();
  for (let i = 0; i < RIDER_BONES.length; i++) {
    q.setFromEuler(new THREE.Euler(0.3 * Math.sin(i), 0.2 * Math.cos(i * 1.7), 0.25 * Math.sin(i * 2.3)));
    pose.q[i * 4] = q.x; pose.q[i * 4 + 1] = q.y; pose.q[i * 4 + 2] = q.z; pose.q[i * 4 + 3] = q.w;
  }
  const rt = pose.L.tindex.root * 3; pose.t[rt] = 0.05; pose.t[rt + 1] = -0.12; pose.t[rt + 2] = 0.03;
  for (const [yaw, roll, squash, tq] of [[0.3, 0.2, 0, [0.4, 1.2, 0.1]], [-2.1, -0.35, 0.4, [-1.1, 3.0, 0.5]], [1, 0, 0.2, [0, 0, 0]]]) {
    const f = { p: { x: 12, y: 40.5, z: 300, yaw }, viewYaw: yaw + 0.1, q: qEulerYXZ(...tq), squash, roll };
    view.applyPose(pose);
    view.update({ ...f.p, roll, yaw: f.viewYaw, trickQ: f.q, squash, ground: { y: 40 } }, 0);
    view.holder.updateMatrixWorld(true);
    for (const [bone, local] of [['acc0', [0.04, 0, 0]], ['acc0', [-0.04, 0, 0]], ['head', [0, 0.13, 0]], ['chest', [0, 0, 0]]]) {
      const b = view.skeleton.bones.find((x) => x.name === bone);
      const want = new THREE.Vector3(...local).applyMatrix4(b.matrixWorld);
      const got = bonePointWorld(pose, f, bone, local, [0, 0, 0]);
      const d = Math.hypot(got[0] - want.x, got[1] - want.y, got[2] - want.z);
      // (squash scales the bone's offset too in three.js; the anchor offsets are a few cm, so under 1 cm apart)
      assert.ok(d < (squash ? 0.01 : 1e-4), `${bone} ${local}: ${d.toFixed(5)} m apart (yaw ${yaw}, squash ${squash})`);
    }
  }
});

test('tails: the scarf takes the skin\'s accent and, at the tips, its primary (default Marmalade; ?skin= in game.js)', async () => {
  const { createTailsView } = await import('../src/render/tailsView.js');
  const { SKINS, skinOf } = await import('../src/render/skins.js');
  const hexOf = (c) => `#${c.getHexString().toUpperCase()}`;
  const def = createTailsView(new THREE.Scene()).material.uniforms;
  assert.equal(hexOf(def.uAccent.value), skinOf().accent.toUpperCase());
  assert.equal(hexOf(def.uPrimary.value), skinOf().primary.toUpperCase());
  for (const sk of Object.values(SKINS)) {
    const tv = createTailsView(new THREE.Scene(), { skin: sk }), u = tv.material.uniforms;
    assert.equal(hexOf(u.uAccent.value), sk.accent.toUpperCase(), sk.name);
    assert.equal(hexOf(u.uPrimary.value), sk.primary.toUpperCase(), sk.name);
    tv.setSkin(SKINS.marmalade);
    assert.equal(hexOf(u.uAccent.value), SKINS.marmalade.accent.toUpperCase());
  }
  // game.js hands the view the skin it reads from ?skin=
  const src = (await import('node:fs')).readFileSync(new URL('../src/game.js', import.meta.url), 'utf8');
  assert.match(src, /createTailsView\(scene, \{ skin,/);
});
