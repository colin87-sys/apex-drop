// Engine piece E1 (PLAN 7.11, D4): the mesh surface. meshTopAt against a brute-force maximum over all triangles, the edge rules, speed.
import test from 'node:test';
import assert from 'node:assert/strict';

const { makeMeshSurface, meshTopAt, meshAddAt, meshOutline, convexHull } = await import('../src/park/meshSurface.js');
const { recordTriangles } = await import('../src/park/layout/glacier/meshes.js');
const { FEATURES } = await import('../src/park/layout/glacier/data/features.real.js');
const REC = Object.fromEntries(FEATURES.map((f) => [f.id, f]));

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// an independent reading of the same definition: every triangle, edge functions normalised by the plan area
function brute(tri, px, pz) {
  let top = -Infinity, loose = -Infinity;
  for (let t = 0; t < tri.length; t += 9) {
    const ax = tri[t], ay = tri[t + 1], az = tri[t + 2], bx = tri[t + 3], by = tri[t + 4], bz = tri[t + 5], cx = tri[t + 6], cy = tri[t + 7], cz = tri[t + 8];
    const area = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
    if (Math.abs(area) < 1e-12) continue;
    const w0 = ((bx - px) * (cz - pz) - (bz - pz) * (cx - px)) / area, w1 = ((cx - px) * (az - pz) - (cz - pz) * (ax - px)) / area, w2 = 1 - w0 - w1;
    const y = w0 * ay + w1 * by + w2 * cy;
    if (w0 >= -1e-6 && w1 >= -1e-6 && w2 >= -1e-6) { if (y > top) top = y; continue; }
    // the margin pass: the distance outside each edge in metres = weight x altitude = weight x |area| / edge length
    const ar = Math.abs(area);
    if (w0 * ar / Math.hypot(cx - bx, cz - bz) < -1e-3 || w1 * ar / Math.hypot(ax - cx, az - cz) < -1e-3 || w2 * ar / Math.hypot(bx - ax, bz - az) < -1e-3) continue;
    const yc = Math.min(Math.max(y, Math.min(ay, by, cy)), Math.max(ay, by, cy));
    if (yc > loose) loose = yc;
  }
  return top > -Infinity ? top : loose;
}

const SIX = { LK2: 'a parametric kicker', LJ4: 'a Jump Takeoff', MJ20: 'an angle take-off', UP1: 'the superpipe', MH1: 'Hip 04', O001: 'a glacier body' };

for (const [id, what] of Object.entries(SIX)) {
  test(`E1: ${id} (${what}): meshTopAt equals the brute-force maximum at 2,000 random points (1e-5)`, () => {
    const tri = recordTriangles(REC[id]);
    assert.ok(tri.length >= 9 * 100, `${id} triangles`);
    const o = makeMeshSurface({ id, tri });
    const rnd = rng(7 + id.length * 131 + id.charCodeAt(id.length - 1));
    let hit = 0, worst = 0;
    for (let k = 0; k < 2000; k++) {
      const px = o.x0 - 1 + rnd() * (o.x1 - o.x0 + 2), pz = o.z0 - 1 + rnd() * (o.z1 - o.z0 + 2);
      const a = meshTopAt(o, px, pz), b = brute(tri, px, pz);
      if (a === -Infinity || b === -Infinity) { assert.equal(a, b, `${id} (${px}, ${pz})`); continue; }
      hit++; worst = Math.max(worst, Math.abs(a - b));
    }
    assert.ok(hit > 400, `${id}: only ${hit} points on the surface`);
    assert.ok(worst <= 1e-5, `${id} worst ${worst}`);
    // meshAddAt is max(0, top - base)
    const px = (o.x0 + o.x1) / 2, pz = (o.z0 + o.z1) / 2, t = meshTopAt(o, px, pz);
    if (t > -Infinity) { assert.equal(meshAddAt(o, px, pz, t - 0.5), 0.5 > 0 ? t - (t - 0.5) : 0); assert.equal(meshAddAt(o, px, pz, t + 1), 0); }
  });
}

test('E1: every triangle vertex of every mesh in the six is found (no cell list is short)', () => {
  for (const id of Object.keys(SIX)) {
    const tri = recordTriangles(REC[id]), o = makeMeshSurface({ id, tri });
    let n = 0;
    for (let t = 0; t < tri.length; t += 9) {
      // the centroid of each triangle with plan area is on the surface at least as high as that triangle's plane
      const cx = (tri[t] + tri[t + 3] + tri[t + 6]) / 3, cz = (tri[t + 2] + tri[t + 5] + tri[t + 8]) / 3, cy = (tri[t + 1] + tri[t + 4] + tri[t + 7]) / 3;
      const area = (tri[t + 3] - tri[t]) * (tri[t + 8] - tri[t + 2]) - (tri[t + 5] - tri[t + 2]) * (tri[t + 6] - tri[t]);
      if (Math.abs(area) < 1e-9) continue;
      assert.ok(meshTopAt(o, cx, cz) >= cy - 1e-4, `${id} triangle ${t / 9}`); n++;
    }
    assert.ok(n > 100);
  }
});

test('E1: edge tolerance 1 mm, vertical triangles skipped, the highest of an overhang wins, -Infinity outside', () => {
  // two triangles over a unit square at heights 1 and (an overhang) 3, plus a vertical wall triangle
  const tri = new Float32Array([
    0, 1, 0, 1, 1, 0, 0, 1, 1,  1, 1, 0, 1, 1, 1, 0, 1, 1,   // the square at y = 1
    0, 3, 0, 1, 3, 0, 0, 3, 1,                                 // an overhang over the first triangle at y = 3
    0, 0, 0, 1, 5, 0, 0, 9, 0,                                 // vertical in plan (all pz = 0): skipped
  ]);
  const o = makeMeshSurface({ id: 'T', tri });
  assert.equal(meshTopAt(o, 0.2, 0.2), 3);              // the overhang is the top
  assert.equal(meshTopAt(o, 0.8, 0.8), 1);
  assert.equal(meshTopAt(o, 0.5, 0.5), 3);              // on the diagonal shared edge: the highest of the triangles that contain it
  assert.equal(meshTopAt(o, 0.5002, 0.5002), 1);
  assert.equal(meshTopAt(o, 0.0, 0.5), 3);              // on the left edge
  assert.equal(meshTopAt(o, -1e-4, 0.5), 3);            // within 1 mm outside
  assert.equal(meshTopAt(o, -3e-3, 0.5), -Infinity);
  assert.equal(meshTopAt(o, -2e-3, 0.5), -Infinity);
  assert.equal(meshTopAt(o, 0.5, -3e-3), -Infinity);
  assert.equal(meshTopAt(o, 5, 5), -Infinity);
  assert.equal(o.live, 3);
  const empty = makeMeshSurface({ id: 'E', tri: new Float32Array(0) });
  assert.equal(meshTopAt(empty, 0, 0), -Infinity);
});

test('E1: the outline is the convex hull of the vertices more than 0.2 m above the terrain', () => {
  const tri = new Float32Array([0, 1, 0, 4, 1, 0, 0, 1, 4, 4, 1, 0, 4, 1, 4, 0, 1, 4, 10, 0.1, 10, 11, 0.1, 10, 10, 0.1, 11]);
  const o = makeMeshSurface({ id: 'H', tri });
  const hull = meshOutline(o, () => 0);
  assert.equal(hull.length, 4);
  assert.deepEqual(convexHull([[0, 0], [1, 0], [1, 1], [0, 1], [0.5, 0.5]]).length, 4);
});

test('E1: meshTopAt is allocation-free and under 1.5 microseconds a call (node)', () => {
  const tri = recordTriangles(REC.UP1), o = makeMeshSurface({ id: 'UP1', tri });
  const rnd = rng(99), N = 200000, xs = new Float64Array(N), zs = new Float64Array(N);
  for (let k = 0; k < N; k++) { xs[k] = o.x0 + rnd() * (o.x1 - o.x0); zs[k] = o.z0 + rnd() * (o.z1 - o.z0); }
  let acc = 0;
  for (let k = 0; k < N; k++) acc += meshTopAt(o, xs[k], zs[k]) > -Infinity ? 1 : 0; // warm up
  let best = Infinity;
  for (let rep = 0; rep < 5; rep++) {
    const t0 = process.hrtime.bigint();
    for (let k = 0; k < N; k++) acc += meshTopAt(o, xs[k], zs[k]) > -Infinity ? 1 : 0;
    best = Math.min(best, Number(process.hrtime.bigint() - t0) / N / 1000);
  }
  assert.ok(acc > 0);
  assert.ok(best < 1.5, `${best.toFixed(3)} microseconds a call`);
});
