// Glacier look PR 6: the baked terrain shadow. A 10 m step wall must throw a shadow about height/tan(elevation) long on the side away from the sun.
import test from 'node:test';
import assert from 'node:assert/strict';
import { computeTerrainShadow, TSHADOW } from '../src/render/terrainShadow.js';

const rect = { x0: -150, z0: 0, x1: 150, z1: 300 };
const e = 25 * Math.PI / 180;
const sun = [0, Math.sin(e), Math.cos(e)]; // sun on the +pz side
const wall = (px, pz) => (pz > 150 ? 8 : 0);

test('shadow length behind a wall is about height / tan(elevation)', () => {
  const s = computeTerrainShadow(wall, rect, sun);
  const at = (px, pz) => s.data[Math.floor((pz - rect.z0) / s.cell) * s.nx + Math.floor((px - rect.x0) / s.cell)];
  const expected = 8 / Math.tan(e); // ~17 m
  assert.ok(at(0, 150 - expected * 0.5) > 20, 'inside the shadow');
  assert.equal(at(0, 150 - expected - 12), 0, 'beyond the shadow');
  assert.equal(at(0, 200), 0, 'on top of the wall, lit');
});

test('output is finite, 8-bit, deterministic, and flat ground is unshadowed', () => {
  const flat = computeTerrainShadow(() => 3, rect, sun);
  assert.ok(flat.data.every((v) => v === 0));
  const a = computeTerrainShadow(wall, rect, sun), b = computeTerrainShadow(wall, rect, sun);
  assert.deepEqual(a.data, b.data);
  assert.equal(a.data.length, a.nx * a.nz);
  assert.ok(TSHADOW.MAX > 0);
});
