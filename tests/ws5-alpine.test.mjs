// WS5: alpine scenery kit. Deterministic scatter that never enters the course corridor, prop
// geometry within its triangle budget, and the kit streaming in a fixed small number of draws.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MountainTerrain } from '../src/sim/terrain.js';
import { HeightModel, LIP_U } from '../src/render/next/terrain/heights.js';
import { scatterAlpine, streamD, inSetPiece, ALPINE_LEN, CYCLE_LEN, LODGE, LIFTS, CHALETS, SNOWCATS, MIN_D, RANGE, RIDGES } from '../src/render/next/biomes/alpine/scatter.js';
import { pineGeo, rockGeo, driftGeo, chairGeo, PINE_VARIANTS } from '../src/render/next/biomes/alpine/geo.js';
import { ridgeGeo, ridgeBase } from '../src/render/next/biomes/alpine/range.js';
import { AlpineKit } from '../src/render/next/biomes/alpine/kit.js';
import { settle } from '../src/render/next/core/assets.js';
import { TIERS } from '../src/render/next/core/quality.js';

const T = new MountainTerrain(229);
const hm = new HeightModel(T);
const H = (s, u) => hm.heightAt(s, u);

test('alpine scatter is deterministic and stays off the course corridor', () => {
  const a = scatterAlpine(T, H, 0, 1);
  const b = scatterAlpine(T, H, 0, 1);
  assert.equal(a.trees.length, b.trees.length);
  assert.deepEqual(a.trees.slice(0, 20).map((t) => [t.s, t.u, t.v]), b.trees.slice(0, 20).map((t) => [t.s, t.u, t.v]));
  assert.ok(a.trees.length > 1500, `a forest (${a.trees.length})`);
  assert.ok(a.rocks.length > 40 && a.drifts.length > 30 && a.poles.length > 100);
  for (const r of [...a.trees, ...a.rocks, ...a.drifts, ...a.poles]) {
    assert.ok(Number.isFinite(r.x) && Number.isFinite(r.y) && Number.isFinite(r.z));
    assert.ok(Math.abs(r.u) >= LIP_U + MIN_D - 1e-6, `${r.kind} at u ${r.u.toFixed(2)} is inside the corridor`);
    assert.ok(r.s >= 0 && r.s <= ALPINE_LEN, `${r.kind} at s ${r.s} outside the alpine biome`);
  }
  // trees keep out of the stream gully on the left flank and off the set pieces
  for (const t of a.trees) {
    if (t.hero) {
      // hand-placed hero pines: canopy (slim variant, radius 2.5 m x scale) clear of the walls
      assert.ok(Math.abs(t.u) - 2.5 * t.sc > 20);
      continue;
    }
    if (t.side < 0) assert.ok(Math.abs(t.d - streamD(t.s)) >= 5.2);
    assert.ok(!inSetPiece(t.s, t.u, 2.5));
  }
  // a second cycle is a different forest at the same layout
  const c = scatterAlpine(T, H, 1, 1);
  assert.notEqual(c.trees[0].u, a.trees[0].u);
  assert.ok(c.trees.every((t) => t.s >= CYCLE_LEN && t.s <= CYCLE_LEN + ALPINE_LEN));
});

test('alpine set pieces sit on the flanks, clear of the playable width and the flank walls', () => {
  const clear = 20.9;
  assert.ok(Math.abs(LODGE.u) - LODGE.dep / 2 - 4.5 > clear, 'lodge + deck');
  for (const c of CHALETS) assert.ok(Math.abs(c.u) - c.dep / 2 - 3 > clear);
  for (const L of LIFTS) for (const [, u] of L.pts) assert.ok(Math.abs(u) - 3.6 > clear, `lift tower at u ${u}`);
  for (const c of SNOWCATS) assert.ok(Math.abs(c.u) - 3.5 > clear);
  // vista massifs: the whole footprint (ridge tips reach ~1.2 R) stays >= 40 m off the course
  for (const [ls, u, , R] of RANGE) {
    const cx = T.centerX(ls) + u;
    for (let s = ls - 1.4 * R; s <= ls + 1.4 * R; s += 5) {
      const d = Math.hypot(T.centerX(s) - cx, s - ls) - 1.2 * R;
      assert.ok(d >= 38, `massif at ${ls},${u} comes within ${d.toFixed(1)} m of the course at s ${s.toFixed(0)}`);
    }
  }
  // crest-line ridges: every vertex standing above the ground skirt is >= 38 m off the course
  for (const r of RIDGES) {
    const g = ridgeGeo({ summits: r.summits, endL: r.endL, seed: 7, forest: 0 });
    const pos = g.attributes.position;
    const Hm = Math.max(...r.summits.map((q) => q[1]));
    const cx = T.centerX(r.ls);
    let n = 0;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) < 0.01 * Hm) continue;
      const s = r.ls - pos.getZ(i);
      const d = Math.abs(cx + pos.getX(i) - T.centerX(s));
      assert.ok(d >= 38, `ridge at ${r.ls} comes within ${d.toFixed(1)} m of the course at s ${s.toFixed(0)}`);
      n++;
    }
    assert.ok(n > 50);
    assert.ok(Number.isFinite(ridgeBase(r, 0, H)));
  }
});

test('alpine range shows only while the alpine far layer is up', async () => {
  const { kit, camera } = makeKit('high', 650);
  await settle();
  const tr = { farId: 'alpine', farVis: 1 };
  kit.frame({ cameraPos: camera.position, time: 1, transition: tr });
  await settle();
  kit.frame({ cameraPos: camera.position, time: 1, transition: tr });
  assert.ok(kit.range.mesh.visible && kit.range.entries.length >= RANGE.length + RIDGES.length, 'range built and visible');
  kit.frame({ cameraPos: camera.position, time: 1, transition: { farId: 'alpine', farVis: 0.5 } });
  assert.ok(kit.range.mesh.position.y < -100, 'sinks while the far layer fades');
  kit.frame({ cameraPos: camera.position, time: 1, transition: { farId: 'canyon', farVis: 1 } });
  assert.equal(kit.range.mesh.visible, false);
  kit.dispose();
});

test('alpine prop geometry stays chunky and cheap', () => {
  const tris = (g) => g.attributes.position.count / 3;
  for (let v = 0; v < PINE_VARIANTS; v++) assert.ok(tris(pineGeo(v, 0)) <= 300, `pine ${v} LOD0 ${tris(pineGeo(v, 0))}`);
  assert.ok(tris(pineGeo(0, 1)) <= 80);
  assert.ok(tris(pineGeo(0, 2)) <= 24);
  assert.ok(tris(rockGeo(0)) <= 100);
  assert.ok(tris(driftGeo(0)) <= 130);
  assert.ok(tris(chairGeo()) <= 200);
  for (const g of [pineGeo(0, 0), rockGeo(1), driftGeo(2), chairGeo()]) {
    for (const k of ['position', 'normal', 'color', 'uv']) assert.ok(g.attributes[k], k);
    const n = g.attributes.normal;
    for (let i = 0; i < n.count; i++) assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 1e-3);
  }
});

function makeKit(tierId, camS) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 5000);
  camera.position.set(T.centerX(camS), T.groundY(camS, 0) + 3, -camS);
  const ctx = { scene, camera, tier: TIERS[tierId], ground: { heightAt: H } };
  const kit = new AlpineKit(ctx);
  kit.setTerrain(T);
  return { kit, ctx, camera };
}

function stats(kit) {
  let draws = 0;
  let tris = 0;
  kit.root.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    draws++;
    const g = o.geometry;
    const per = g.index ? g.drawRange.count === Infinity ? g.index.count : Math.min(g.index.count, g.drawRange.count) : g.attributes.position.count;
    tris += (per / 3) * (o.isInstancedMesh ? o.count : 1);
  });
  return { draws, tris };
}

test('alpine kit streams in a fixed number of draws within the tier triangle budget', async () => {
  for (const [tier, maxDraws, maxTris] of [
    ['high', 7, 280000],
    ['medium', 7, 165000],
    ['low', 5, 90000],
  ]) {
    const { kit, camera } = makeKit(tier, 650);
    await settle();
    kit.frame({ cameraPos: camera.position, time: 3 });
    const st = stats(kit);
    assert.ok(st.draws <= maxDraws, `${tier}: ${st.draws} draws`);
    assert.ok(st.draws >= 4, `${tier}: near, glow, mid, far drawn (${st.draws})`);
    assert.ok(st.tris <= maxTris, `${tier}: ${Math.round(st.tris)} tris (main pass)`);
    if (tier !== 'low') assert.ok(kit.chairs.count > 10, 'chairs ride the lift near the lodge');
    // far from every alpine instance (the canyon, before the next cycle's forest is in range)
    // the kit costs nothing
    camera.position.z = -1500;
    kit.frame({ cameraPos: camera.position, time: 3 });
    await settle();
    kit.frame({ cameraPos: camera.position, time: 3 });
    assert.equal(stats(kit).draws, 0, `${tier}: no draws in the canyon`);
    // the next alpine instance streams in ahead of the camera
    camera.position.z = -(CYCLE_LEN - 300);
    kit.frame({ cameraPos: camera.position, time: 3 });
    await settle();
    kit.frame({ cameraPos: camera.position, time: 3 });
    assert.ok(stats(kit).draws >= 1, `${tier}: next cycle's forest is visible ahead`);
    kit.dispose();
  }
});
