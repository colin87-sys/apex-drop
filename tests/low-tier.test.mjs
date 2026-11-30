// Low tier triangle savers: the local rider's clustered shadow proxy and the coarser near shell.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MountainTerrain } from '../src/sim/terrain.js';
import { TIERS } from '../src/render/next/core/quality.js';
import { clusterGeometry, RiderShadowProxy } from '../src/render/next/riders/shadowProxy.js';
import { SHADOW_ONLY_LAYER } from '../src/render/next/core/instancing.js';
import { HeightModel } from '../src/render/next/terrain/heights.js';
import { ChunkBuilder, NEAR_SHELL_COLS } from '../src/render/next/terrain/build.js';

test('only the low tier uses the shadow proxy and the 4 m near shell', () => {
  assert.equal(TIERS.high.riderShadowProxy, false);
  assert.equal(TIERS.medium.riderShadowProxy, false);
  assert.equal(TIERS.low.riderShadowProxy, true);
  assert.equal(TIERS.high.shellNearDs, 2);
  assert.equal(TIERS.medium.shellNearDs, 2);
  assert.equal(TIERS.low.shellNearDs, 4);
});

test('clusterGeometry keeps the silhouette at a fraction of the triangles', () => {
  const src = new THREE.SphereGeometry(0.5, 96, 64).toNonIndexed(); // flat-shaded like the glbs
  const srcTris = src.attributes.position.count / 3;
  const g = clusterGeometry(src, 0.07);
  const tris = g.index.count / 3;
  assert.ok(tris < srcTris * 0.15, `${tris} of ${srcTris}`);
  assert.ok(tris > 50);
  g.computeBoundingBox();
  const s = new THREE.Vector3();
  g.boundingBox.getSize(s);
  for (const v of [s.x, s.y, s.z]) assert.ok(v > 0.9 && v <= 1.0001, `extent ${v}`);
  // no degenerate triangles
  const idx = g.index.array;
  for (let i = 0; i < idx.length; i += 3) assert.ok(idx[i] !== idx[i + 1] && idx[i + 1] !== idx[i + 2] && idx[i] !== idx[i + 2]);
});

test('RiderShadowProxy swaps casters for shadow-only proxies and restores them', () => {
  const root = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.4, 64, 48), new THREE.MeshStandardMaterial());
  body.castShadow = true;
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.3), new THREE.MeshBasicMaterial());
  root.add(body, flame);
  const rs = new RiderShadowProxy();
  rs.sync(root, true);
  assert.equal(body.castShadow, false);
  const p = body.children.find((c) => c.userData.apexShadowProxy);
  assert.ok(p && p.castShadow && p.visible);
  assert.equal(p.layers.mask, 1 << SHADOW_ONLY_LAYER);
  assert.ok(p.geometry.index.count < body.geometry.index.count / 2);
  assert.equal(flame.children.length, 0); // non-casters get no proxy
  rs.sync(root, true); // idempotent
  assert.equal(body.children.filter((c) => c.userData.apexShadowProxy).length, 1);
  // the rig swaps the mesh out: the proxy goes with it
  root.remove(body);
  const body2 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1, 0.3, 8, 8, 8), new THREE.MeshStandardMaterial());
  body2.castShadow = true;
  root.add(body2);
  rs.sync(root, true);
  assert.equal(rs.proxies.size, 1);
  assert.equal(body2.castShadow, false);
  // tier goes back up: full-detail casting again
  rs.sync(root, false);
  assert.equal(body2.castShadow, true);
  assert.equal(body2.children.length, 0);
});

test('near shell at 4 m rows keeps its columns, ends and finite heights', () => {
  const hm = new HeightModel(new MountainTerrain(229));
  const b = new ChunkBuilder({ cols: NEAR_SHELL_COLS, chunkLen: 32, ds: 4, margin: 2, trackMaskOn: false, warp: [[-60, -20], [20, 60]] });
  assert.equal(b.nr, 9);
  for (const c of [0, 20, 61]) {
    b.start(hm, c);
    while (!b.step());
    for (let r = 0; r < b.nr; r++) {
      assert.equal(b.su[r * b.nc * 2], c * 32 + r * 4);
      for (let j = 0; j < b.nc; j++) assert.ok(Number.isFinite(b.pos[(r * b.nc + j) * 3 + 1]));
      assert.equal(b.su[(r * b.nc + b.nc - 1) * 2 + 1], NEAR_SHELL_COLS.u[b.nc - 1]);
    }
  }
});
