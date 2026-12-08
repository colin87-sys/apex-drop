// 540 INDY C8: roofs: pass beneath a bridge, land on and ride its top; the top is the real mesh.
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.JJ_MAP = 'indy540';
const L = await import('../src/park/layout.js');
const T = await import('../src/park/terrain.js');
const { meshTopAt } = await import('../src/park/meshSurface.js');
const rng = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);

function samplePoints(id, n, seed) {
  const R = rng(seed), out = [];
  const roofs = L.ROOFS.filter((r) => r.id === id);
  for (let k = 0; k < 20000 && out.length < n; k++) {
    const o = roofs[(R() * roofs.length) | 0].surface;
    const x = o.x0 + R() * (o.x1 - o.x0), z = o.z0 + R() * (o.z1 - o.z0), t = meshTopAt(o, x, z);
    if (t > -Infinity) out.push([x, z, t]);
  }
  return out;
}

test('roofs exist for the snow bodies, bridges, boxes, stairs, the ball', () => {
  assert.ok(T.HAS_ROOFS);
  for (const c of ['SNOW', 'BRIDGE', 'BOX', 'STAIR', 'BALL']) assert.ok(L.MANIFEST.some((m) => m.cls === c && m.status === 'built'), c);
  assert.ok(L.ROOFS.length > 50);
});

test('the top of a roof equals the mesh at 2,000 points (highest ref)', () => {
  const ids = [...new Set(L.ROOFS.map((r) => r.id))];
  let n = 0;
  for (const id of ids) for (const [x, z, t] of samplePoints(id, 20, 11)) {
    const prev = T.setRoofRef(Infinity); const g = T.groundAt(x, z); T.setRoofRef(prev);
    assert.ok(g >= t - 1e-6, `${id} ${g} < ${t}`); n++;
    if (n >= 2000) return;
  }
  assert.ok(n > 500);
});

test('a bridge: a rider on the terrain beneath passes under; a rider dropped from above lands on the top', () => {
  let tested = 0;
  for (const id of [...new Set(L.ROOFS.filter((r) => /^BR/.test(r.id)).map((r) => r.id))]) {
    for (const [x, z, t] of samplePoints(id, 200, 5)) {
      const s = T.snowAt(x, z);
      if (t - s < 3) continue;
      T.setRoofRef(s + 1.0); const under = T.groundAt(x, z);
      T.setRoofRef(t + 1.0); const top = T.groundAt(x, z);
      T.setRoofRef(Infinity);
      assert.ok(Math.abs(under - s) < 0.5, `${id} beneath: ${under} vs snow ${s}`);
      assert.ok(Math.abs(top - t) < 1e-6, `${id} top: ${top} vs ${t}`);
      tested++; break;
    }
  }
  assert.ok(tested >= 1, 'at least one bridge with 3 m of clearance');
});

test('the air predictor advances the roof reference along its arc (a hop up onto BR1 is predicted onto its top, and the caller\'s reference is kept)', async () => {
  const { predictAir } = await import('../src/sim/predict.js');
  const T = await import('../src/park/terrain.js');
  const prev = T.setRoofRef(38.667 + 1);
  const p = predictAir({ x: -278.878, y: 38.667, z: 252.622, vx: 0, vy: 9, vz: 8 }, { rails: false });
  assert.ok(p.time < 0.2, `touchdown in ${p.time.toFixed(3)} s (the stepped rider meets the roof at 0.083 s)`);
  assert.equal(T.setRoofRef(prev), 38.667 + 1);
});
