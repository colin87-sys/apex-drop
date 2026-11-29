// WS3: the next renderer's visual surface must equal the sim ground inside the playable width.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MountainTerrain } from '../src/sim/terrain.js';
import { TRACK } from '../src/sim/constants.js';
import { HeightModel } from '../src/render/next/terrain/heights.js';
import { ChunkBuilder, TRACK_COLS, NEAR_SHELL_COLS } from '../src/render/next/terrain/build.js';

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

test('next terrain chasm gaps match the sim depth (old gaps; 0 once the sim has the Rift API)', () => {
  const t = new MountainTerrain(229);
  const hm = new HeightModel(t);
  const rift = typeof t.riftAt === 'function';
  for (let s = 1680; s < 2520; s += 0.25) assert.equal(hm.chasmDepth(s), rift ? 0 : t.getChasmInfo(s).depth);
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

/**
 * A stand-in for the PR #7 terrain API on top of today's sim (the course redesign is not merged):
 * one Rift corridor in each chasm biome, centre u = -5, floor half width 10.5, depth to 112 m,
 * 3.2 m smoothstep walls. Only what the renderer feature-detects is added.
 */
function riftTerrain(seed) {
  const t = new MountainTerrain(seed);
  const L = TRACK.biomeLength;
  const riftD = (s) => {
    const ls = ((s % (4 * L)) + 4 * L) % (4 * L) - 2 * L; // chasm is the third biome
    if (ls <= 130 || ls >= 790) return 0;
    const k = Math.min(1, (ls - 130) / 40, (790 - ls) / 60);
    return 112 * k * k * (3 - 2 * k);
  };
  const wall = (du) => {
    const x = Math.min(1, Math.max(0, (10.5 + 1.6 - du) / 3.2));
    return x * x * (3 - 2 * x);
  };
  const deck = (s, u) => t.baseY(s) + t.crossOffset(s, u);
  return Object.assign(t, {
    deckY: deck,
    riftFloor: riftD,
    voidDepth: (s, u) => riftD(s) * wall(Math.abs(u + 5)),
    riftAt: (s) => (riftD(s) > 0 ? { uc: -5, halfWidth: 10.5, depth: riftD(s), arch: null } : null),
    groundY: (s, u) => deck(s, u) - riftD(s) * wall(Math.abs(u + 5)),
  });
}

test('next terrain follows a PR #7 style Rift when the sim has riftAt (exact inside the lip)', () => {
  const t = riftTerrain(229);
  const hm = new HeightModel(t);
  assert.ok(hm.rift);
  for (let s = 1680; s < 2520; s += 3.1) {
    for (let u = -TRACK.halfWidth; u <= TRACK.halfWidth; u += 0.83) assert.equal(hm.heightAt(s, u), t.groundY(s, u));
    for (const u of [-60, -25, 25, 60, 300]) assert.ok(Number.isFinite(hm.heightAt(s, u)));
  }
});

test('next terrain columns crowd onto the Rift walls; ends, order and exact heights are kept', () => {
  const t = riftTerrain(229);
  const hm = new HeightModel(t);
  const plain = new HeightModel(new MountainTerrain(229));
  for (const [cols, warp, cl] of [
    [TRACK_COLS, [[-20, 20]], 32],
    [NEAR_SHELL_COLS, [[-60, -20], [20, 60]], 32],
  ]) {
    const b = new ChunkBuilder({ cols, chunkLen: cl, ds: 1, margin: 1, macroAO: false, warp });
    for (const s0 of [1680 + 300, 1680 + 600, 650]) {
      for (const model of [hm, plain]) {
        b.start(model, Math.floor(s0 / cl));
        while (!b.step());
        for (let r = 0; r < b.nr; r++) {
          const row = r * b.nc;
          for (let j = 1; j < b.nc; j++) assert.ok(b.su[(row + j) * 2 + 1] >= b.su[(row + j - 1) * 2 + 1] - 1e-6);
          for (let j = 0; j < b.nc; j++) {
            if (b.skirt && b.skirt[j]) continue;
            const s = b.su[(row + j) * 2];
            const u = b.su[(row + j) * 2 + 1];
            if (model === plain && !plain.rift) assert.equal(Math.fround(u), Math.fround(cols.u[j]));
            const ref = model === hm ? t.groundY(s, u) : plain.groundY(s, u);
            if (Math.abs(u) <= 18.3) assert.ok(Math.abs(b.pos[(row + j) * 3 + 1] - ref) < 1e-3);
          }
          assert.equal(b.su[(row + b.nc - 1) * 2 + 1], cols.u[b.nc - 1]);
        }
      }
    }
  }
  // inside the Rift the track ring puts several columns on each 3.2 m wall
  const b = new ChunkBuilder({ cols: TRACK_COLS, chunkLen: 32, ds: 1, margin: 1, macroAO: false, warp: [[-20, 20]] });
  b.start(hm, Math.floor((1680 + 400) / 32));
  while (!b.step());
  let onWall = 0;
  for (let j = 0; j < b.nc; j++) {
    const u = b.su[(5 * b.nc + j) * 2 + 1];
    if (Math.abs(Math.abs(u + 5) - 10.5) < 1.6) onWall++;
  }
  assert.ok(onWall >= 10, `columns on the walls: ${onWall}`);
});
