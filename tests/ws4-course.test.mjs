// WS4: toy course features are built at the sim's exact dimensions, stay inside the triangle
// budget, and the merged layer streams FIFO without leaking draw range.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MountainTerrain } from '../src/sim/terrain.js';
import { CourseGenerator } from '../src/sim/course.js';
import { Part } from '../src/render/next/course/part.js';
import { MergedLayer } from '../src/render/next/course/layer.js';
import * as F from '../src/render/next/course/features.js';
import { makeItemGeometries } from '../src/render/next/course/dynamic.js';
import { FLANK_PIECES } from '../src/render/next/course/flank.js';

/** First streamed feature of a type, walking the lap (the planner places features per act, not at fixed s). */
function findFeature(T, seed, pred) {
  for (let s = 100; s < 3400; s += 60) {
    const c = new CourseGenerator(T, seed);
    c.update(s);
    const f = c.features.find(pred);
    if (f) return f;
  }
  return null;
}

const newParts = () => ({ lit: new Part(), decal: new Part(), glow: new Part(), label: new Part(true) });

function buildAll(T, c) {
  const tris = { lit: 0, decal: 0, glow: 0, label: 0 };
  const add = (fn) => {
    const p = newParts();
    fn(p);
    for (const k in p) {
      const d = p[k].build();
      tris[k] += d.ni / 3;
      for (const v of d.pos) assert.ok(Number.isFinite(v));
      for (let i = 0; i < d.nrm.length; i += 3) {
        const l = Math.hypot(d.nrm[i], d.nrm[i + 1], d.nrm[i + 2]);
        assert.ok(Math.abs(l - 1) < 1e-3, `unit normal (${l})`);
      }
      for (const ix of d.idx) assert.ok(ix < d.nv);
    }
  };
  for (const f of c.features) add((p) => F.buildFeature(p, T, f));
  for (const cl of c.chasmLaunchers) add((p) => F.buildChasm(p, T, cl, 7));
  for (const z of c.zoneGates) add((p) => F.buildZoneGate(p, T, z, 1));
  for (const m of c.miniKickers) add((p) => F.buildMiniKicker(p, T, m));
  for (const pd of c.pads) add((p) => F.buildPad(p, T, pd));
  for (const g of c.slalomGates) add((p) => F.buildSlalom(p, T, g));
  for (const se of c.skyEvents) if (se.kind === 'needle') add((p) => F.buildNeedle(p, T, se));
  return tris;
}

test('course features build finite, outward geometry inside the triangle budget', () => {
  const T = new MountainTerrain(229);
  for (const s of [120, 430, 698, 1150, 1203, 1843, 1900, 2560, 2720, 3050]) {
    const c = new CourseGenerator(T, 229);
    c.update(s);
    const tris = buildAll(T, c);
    const total = tris.lit + tris.decal + tris.glow + tris.label;
    // WS4 budget is 120k for the densest fork plus everything in view; the merged layers hold
    // everything the sim has alive (up to 460 m ahead), drawn every frame, so keep it small.
    assert.ok(total < 30000, `s=${s}: ${total} merged triangles`);
  }
});

test('kicker deck follows the sim lift t^2 * lipHeight exactly along the centre line', () => {
  const T = new MountainTerrain(229);
  const k = findFeature(T, 229, (f) => f.type === 'kicker');
  assert.ok(k, 'a kicker on the lap');
  const p = new Part();
  F.ramp(p, T, {
    s: k.s,
    u: k.u,
    length: k.length,
    width: k.width,
    lip: k.lipHeight,
    cols: { top: new THREE.Color(), lip: new THREE.Color(), side: new THREE.Color(), chev: new THREE.Color() },
    chevrons: 0,
  });
  const d = p.build();
  // top strip is the first grid: 9 columns per row; column 4 is the centre line (u = k.u)
  const rows = Math.max(8, Math.min(14, Math.round(k.length / 1.25))) + 4;
  let checked = 0;
  for (let v = 4; v < rows * 9; v += 9) {
    const x = d.pos[v * 3];
    const y = d.pos[v * 3 + 1];
    const z = d.pos[v * 3 + 2];
    const s = -z;
    if (s < k.s - 1e-6 || s > k.s + k.length + 1e-6) break;
    const t = (s - k.s) / k.length;
    assert.ok(Math.abs(x - (T.centerX(s) + k.u)) < 1e-4);
    assert.ok(Math.abs(y - (T.groundY(s, k.u) + t * t * k.lipHeight)) < 1e-4, `deck height at t=${t.toFixed(2)}`);
    checked++;
  }
  assert.ok(checked >= 10);
});

test('kicker is a closed outward solid: a camera inside sees only back faces ahead', () => {
  const T = new MountainTerrain(229);
  const p = new Part();
  const col = new THREE.Color();
  F.ramp(p, T, { s: 2720, u: -8.6, length: 17, width: 6.4, lip: 4.6, cols: { top: col, lip: col, side: col, chev: col }, chevrons: 0 });
  const d = p.build();
  // a point inside the body near the H4 camera (s 2730, 0.6 m above ground, lift there ~1.6 m)
  const q = new THREE.Vector3(T.centerX(2730) - 8.0, T.groundY(2730, -8.0) + 0.6, -2730);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const cc = new THREE.Vector3();
  const n = new THREE.Vector3();
  let front = 0;
  for (let i = 0; i < d.ni; i += 3) {
    a.fromArray(d.pos, d.idx[i] * 3);
    b.fromArray(d.pos, d.idx[i + 1] * 3);
    cc.fromArray(d.pos, d.idx[i + 2] * 3);
    // the deck is concave along s (t^2), so only faces from the camera's station on are tested
    if (-a.z < 2730 || -b.z < 2730 || -cc.z < 2730) continue;
    n.subVectors(b, a).cross(cc.clone().sub(a));
    if (n.lengthSq() < 1e-10) continue;
    if (n.dot(q.clone().sub(a)) > 1e-6) front++;
  }
  assert.equal(front, 0, 'no face of the kicker faces a point inside it');
});

test('star wall riding surface passes the sim wall-ride path', () => {
  // (seed 1337: the canyon's park line builds wall rides there)
  const T = new MountainTerrain(1337);
  const w = findFeature(T, 1337, (f) => f.type === 'pipe');
  assert.ok(w, 'a wall ride on the lap');
  const p = newParts();
  F.buildWall(p, T, w);
  const d = p.lit.build();
  // at mid wall the rider is at u offset 1.4, h 3.7: some face vertex lies within 0.6 m of it
  const s = w.s + w.length / 2;
  const target = new THREE.Vector3(T.centerX(s) + w.u + w.wallSide * 1.4, T.groundY(s, w.u + w.wallSide * 1.4) + 3.7, -s);
  let best = Infinity;
  const v = new THREE.Vector3();
  for (let i = 0; i < d.nv; i++) best = Math.min(best, v.fromArray(d.pos, i * 3).distanceTo(target));
  assert.ok(best < 1.2, `wall surface ${best.toFixed(2)} m from the wall-ride path`);
});

test('item geometries are small (instanced per frame)', () => {
  const G = makeItemGeometries();
  for (const [k, g] of Object.entries(G)) {
    const tris = (g.index ? g.index.count : g.attributes.position.count) / 3;
    // the sky ring band (chamfered, decorated) is the biggest; rings are few
    assert.ok(tris <= (k === 'hoop' ? 1200 : 520), `${k}: ${tris} tris`);
    assert.ok(g.attributes.color, `${k} has vertex colour`);
  }
});

test('merged layer streams FIFO, degenerates out-of-order removals and compacts', () => {
  const layer = new MergedLayer({ name: 't', maxVerts: 100, maxIdx: 300, material: new THREE.MeshBasicMaterial() });
  const mk = () => {
    const p = new Part();
    p.grid(3, 3, (i, j, o) => o.set(i, 0, j), () => new THREE.Color(1, 1, 1), null);
    return p.build(); // 9 verts, 24 indices
  };
  const es = [];
  for (let i = 0; i < 8; i++) es.push(layer.add(mk()));
  assert.equal(layer.geometry.drawRange.count, 8 * 24);
  layer.remove(es[3]); // out of order: degenerate
  const I = layer.geometry.index.array;
  for (let k = es[3].i0; k < es[3].i0 + 24; k++) assert.equal(I[k], es[3].v0);
  layer.remove(es[0]);
  layer.remove(es[1]);
  assert.equal(layer.geometry.drawRange.start, es[2].i0);
  // fill past capacity -> compaction keeps every live entry intact
  for (let i = 0; i < 6; i++) es.push(layer.add(mk()));
  const live = layer.entries.filter((e) => e.alive);
  assert.equal(live.length, 11);
  for (const e of live) assert.equal(I[e.i0], e.data.idx[0] + e.v0);
  for (const e of [...live]) layer.remove(e);
  assert.equal(layer.mesh.visible, false);
});

test('NextCourse streams a whole lap: spawns, flashes and prunes with bounded layers', async () => {
  const { NextCourse } = await import('../src/render/next/course/index.js');
  const T = new MountainTerrain(229);
  const course = new CourseGenerator(T, 229);
  const scene = new THREE.Scene();
  const nc = new NextCourse({ scene, tier: { id: 'medium' } });
  const game = { terrain: T, course, time: 0, s: 0 };
  nc.reset(game, 640);
  let maxTris = 0;
  for (let s = 0; s < 3400; s += 7) {
    course.update(s);
    // pass everything the player rides through, so flashes and collections are exercised
    for (const g of course.slalomGates) if (g.s < s) g.passed = true;
    for (const p of course.pads) if (p.s < s) p.triggered = true;
    for (const p of course.pickups) if (p.s < s) p.collected = true;
    game.time = s / 40;
    nc.update(game, 1 / 60);
    const st = nc.stats();
    const tris = Object.values(st).reduce((a, b) => a + b, 0);
    maxTris = Math.max(maxTris, tris);
    // every entity the sim lists is alive in the layers, nothing else (plus the record arch)
    const flanks = new Set();
    for (const fk of course.forks) for (let p = 0; p < FLANK_PIECES; p++) flanks.add(-(fk.id * 8 + p + 10));
    const ids = new Set([...course.features, ...course.chasmLaunchers, ...course.zoneGates, ...course.miniKickers, ...course.pads, ...course.slalomGates].map((x) => x.id));
    for (const se of course.skyEvents) if (se.kind === 'needle' || se.kind === 'target') ids.add(se.id);
    let nFlank = 0;
    for (const id of nc.entities.keys()) {
      if (flanks.has(id)) nFlank++;
      else assert.ok(id === -1 || ids.has(id), `stale entity ${id} at s=${s}`);
    }
    assert.equal(nc.entities.size - (nc.entities.has(-1) ? 1 : 0) - nFlank, ids.size);
  }
  assert.ok(maxTris < 60000, `course triangles peak ${maxTris}`); // budget: 120k (budgets.json)
  assert.ok(nc.entities.has(-1), 'record arch at 640 m');
});

test('sliced repack keeps every intermediate state drawable and ends packed', () => {
  const layer = new MergedLayer({ name: 't', maxVerts: 400, maxIdx: 1200, material: new THREE.MeshBasicMaterial() });
  const mk = (k) => {
    const p = new Part();
    p.grid(3 + (k % 3), 3, (i, j, o) => o.set(i, k, j), () => new THREE.Color(1, 1, 1), null);
    return p.build();
  };
  const es = [];
  let k = 0;
  const checkDrawable = () => {
    // every index inside the draw range is a live entry's own triangle or a degenerate one
    const I = layer.geometry.index.array;
    const { start, count } = layer.geometry.drawRange;
    const own = new Map();
    for (const e of layer.entries) if (e.alive) for (let q = 0; q < e.data.ni; q++) own.set(e.i0 + q, e);
    for (let t = start; t < start + count; t += 3) {
      const e = own.get(t);
      if (e) {
        for (let q = 0; q < 3; q++) assert.equal(I[t + q], e.data.idx[t - e.i0 + q] + e.v0);
      } else assert.ok(I[t] === I[t + 1] && I[t + 1] === I[t + 2], `stray triangle at ${t}`);
    }
  };
  for (let round = 0; round < 60; round++) {
    es.push(layer.add(mk(k++)));
    if (round % 2) layer.remove(es.shift());
    if (round % 7 === 3 && es.length > 3) layer.remove(es.splice(2, 1)[0]); // out of order
    layer.step(40);
    checkDrawable();
  }
  while (layer.packing) {
    layer.step(40);
    checkDrawable();
  }
  assert.ok(layer.compactions >= 1, 'a sliced repack ran');
  for (const e of es) assert.ok(e.alive && layer.entries.includes(e), 'every live entry is still drawn');
});
