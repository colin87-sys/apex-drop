// WS3: the next renderer's visual surface must equal the sim ground inside the playable width.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MountainTerrain } from '../src/sim/terrain.js';
import { TRACK } from '../src/sim/constants.js';
import { HeightModel } from '../src/render/next/terrain/heights.js';

test('next terrain heightAt equals terrain.groundY bit-exactly for |u| <= halfWidth', () => {
  for (const seed of [229, 1337, 7]) {
    const t = new MountainTerrain(seed);
    const hm = new HeightModel(t);
    for (let s = 0; s < 7200; s += 0.53) {
      for (let u = -TRACK.halfWidth; u <= TRACK.halfWidth; u += 0.83) {
        assert.equal(hm.heightAt(s, u), t.groundY(s, u), `seed ${seed} s ${s} u ${u}`);
      }
    }
  }
});

test('next terrain chasm gaps match the sim depth', () => {
  const t = new MountainTerrain(229);
  const hm = new HeightModel(t);
  for (let s = 1680; s < 2520; s += 0.25) assert.equal(hm.chasmDepth(s), t.getChasmInfo(s).depth);
});

test('next terrain flanks are finite and deterministic', () => {
  const a = new HeightModel(new MountainTerrain(229));
  const b = new HeightModel(new MountainTerrain(229));
  for (let s = 0; s < 3400; s += 37) {
    for (const u of [-2400, -600, -120, -30, 19, 45, 200, 650, 1600]) {
      const h = a.heightAt(s, u);
      assert.ok(Number.isFinite(h));
      assert.equal(h, b.heightAt(s, u));
    }
  }
});
