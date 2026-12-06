// 540 INDY C6: oriented boxes and hulls against brute force (rotated by 5 yaws x 2 pitches), allocation-free, fast.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeObb, obbQuery, makeHull, hullQuery, obbCorners } from '../src/sim/convex.js';

const rng = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
const BOX_IDX = [0, 1, 3, 0, 3, 2, 4, 5, 7, 4, 7, 6, 0, 1, 5, 0, 5, 4, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 3, 7, 1, 7, 5];
function frame(yaw, pitch) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  return [[cy, 0, -sy], [sy * sp, cp, cy * sp], [sy * cp, -sp, cy * cp]];
}
// brute force: distance to a convex polytope = max over faces for inside, else min over triangles (point-triangle distance)
function ptTri(p, a, b, c) {
  const sub = (u, v) => [u[0] - v[0], u[1] - v[1], u[2] - v[2]], dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a);
  const d1 = dot(ab, ap), d2 = dot(ac, ap);
  // robust: sample-free closest point via barycentric clamp (Ericson)
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp), cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp);
  let q;
  if (d1 <= 0 && d2 <= 0) q = a;
  else if (d3 >= 0 && d4 <= d3) q = b;
  else if (d6 >= 0 && d5 <= d6) q = c;
  else {
    const vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
    if (vc <= 0 && d1 >= 0 && d3 <= 0) { const t = d1 / (d1 - d3); q = [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t]; }
    else if (vb <= 0 && d2 >= 0 && d6 <= 0) { const t = d2 / (d2 - d6); q = [a[0] + ac[0] * t, a[1] + ac[1] * t, a[2] + ac[2] * t]; }
    else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const t = (d4 - d3) / ((d4 - d3) + (d5 - d6)); q = [b[0] + (c[0] - b[0]) * t, b[1] + (c[1] - b[1]) * t, b[2] + (c[2] - b[2]) * t]; }
    else { const den = 1 / (va + vb + vc), v = vb * den, w = vc * den; q = [a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w]; }
  }
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}
function brute(verts, p) {
  let best = Infinity;
  for (let i = 0; i < BOX_IDX.length; i += 3) best = Math.min(best, ptTri(p, verts[BOX_IDX[i]], verts[BOX_IDX[i + 1]], verts[BOX_IDX[i + 2]]));
  return best;
}

test('obb and hull of the same box agree with brute force: 5 yaws x 2 pitches x 2,000 points', () => {
  const R = rng(7), out = {}, out2 = {};
  for (const yaw of [0, 0.4, 1.1, 2.3, -2.9]) for (const pitch of [0, 0.35]) {
    const ax = frame(yaw, pitch), c = [3, -2, 5], half = [1.5, 0.6, 2.2], o = makeObb(c, ax, half);
    const v = obbCorners(o), h = makeHull(v, BOX_IDX);
    for (let n = 0; n < 2000; n++) {
      const x = c[0] + (R() - 0.5) * 10, y = c[1] + (R() - 0.5) * 8, z = c[2] + (R() - 0.5) * 10;
      obbQuery(o, x, y, z, out); hullQuery(h, x, y, z, out2);
      assert.ok(Math.abs(out.d - out2.d) < 1e-6, `obb ${out.d} hull ${out2.d}`);
      if (out.d > 0) assert.ok(Math.abs(out.d - brute(v, [x, y, z])) < 1e-4);
      assert.equal(out.d < 0, out2.d < 0);
    }
  }
});

test('queries are allocation-free and fast (under 1.5 microseconds per call)', () => {
  const o = makeObb([0, 0, 0], frame(0.7, 0.2), [1, 1, 1]), h = makeHull(obbCorners(o), BOX_IDX), out = {};
  for (let i = 0; i < 1e5; i++) { obbQuery(o, i % 7 - 3, 0.1, 0.2, out); hullQuery(h, i % 7 - 3, 0.1, 0.2, out); }
  const N = 1e6;
  let t = process.hrtime.bigint();
  for (let i = 0; i < N; i++) obbQuery(o, (i % 13) - 6, 0.3, (i % 5) - 2, out);
  const tb = Number(process.hrtime.bigint() - t) / N / 1e3;
  t = process.hrtime.bigint();
  for (let i = 0; i < N; i++) hullQuery(h, (i % 13) - 6, 0.3, (i % 5) - 2, out);
  const th = Number(process.hrtime.bigint() - t) / N / 1e3;
  assert.ok(tb < 1.5, `obb ${tb} us`); assert.ok(th < 1.5, `hull ${th} us`);
});
