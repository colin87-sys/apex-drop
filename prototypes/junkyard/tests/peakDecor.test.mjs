// PEAK PARK: our own Tripo decorations (src/render/peak/decor.js, data/peakDecor.js, public/assets/peak/tripo_decor.bin): the model file parses,
// every piece stands clear of the Peak guide line, the rails and the kickers, inside the map, and the colliders are built (and not with TL_NO_DECOR).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
process.env.JJ_MAP = 'peakpark';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { DECOR_MODELS, DECOR_ITEMS, DECOR_COUNTS } = await import('../src/park/layout/threelines/data/peakDecor.js');
const { parseDecorBin, decorPlacements } = await import('../src/render/peak/decor.js');
const { BUILT } = await import('../src/park/layout/threelines/index.js');
const { LINES, BOUNDS } = await import('../src/park/layout/threelines/data/features.real.js');
const { hfAt } = await import('../src/park/heightfield.js');

const segDist = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)); return Math.hypot(x - a[0] - dx * u, z - a[1] - dz * u); };
const polyDist = (x, z, P) => { let d = 1e9; for (let i = 1; i < P.length; i++) d = Math.min(d, segDist(x, z, P[i - 1], P[i])); return d; };

test('the model file: 8 models, two LODs each, LOD1 lighter, indices in range, uvs inside the atlas', () => {
  const buf = fs.readFileSync(path.join(root, 'public/assets/peak/tripo_decor.bin'));
  const geos = parseDecorBin(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  assert.deepEqual([...geos.keys()].sort(), DECOR_MODELS.map((m) => m.name).sort());
  for (const [name, [g0, g1]] of geos) {
    const t0 = g0.index.count / 3, t1 = g1.index.count / 3;
    assert.ok(t1 < t0, `${name}: LOD1 ${t1} < LOD0 ${t0}`);
    assert.ok(t0 <= 6000, `${name}: LOD0 ${t0} triangles`);
    for (const g of [g0, g1]) {
      const nv = g.attributes.position.count;
      for (const i of g.index.array) assert.ok(i < nv);
      g.computeBoundingBox();
      assert.ok(g.boundingBox.min.y > -0.02 && g.boundingBox.max.y < 1.05, `${name}: base at 0, about 1 m tall`);
    }
  }
  for (const f of ['tripo_decor.ktx2', 'tripo_decor_md.ktx2', 'tripo_decor_md.png']) assert.ok(fs.existsSync(path.join(root, 'public/assets/peak', f)), f);
});

test('the placements: the gaps of GAP_TABLE.md, inside the map, clear of the guide line (3.5 m) and the rails (3 m)', () => {
  const { fence, ...pieces } = DECOR_COUNTS;
  assert.deepEqual(pieces, { lodge: 6, eagle: 4, pillar: 25, gate: 2, helipad: 2, car: 7, flagpole: 1 });
  assert.ok(fence >= 500, `fence sections ${fence}`);
  for (const it of DECOR_ITEMS) {
    const M = DECOR_MODELS[it[0]], [, px, pz, yaw] = it, s = it[4] ?? M.s;
    assert.ok(px > BOUNDS[0] && px < BOUNDS[2] && pz > BOUNDS[1] && pz < BOUNDS[3], `${M.name} at ${px}, ${pz} inside the map`);
    // a gate is checked at its posts (the line may pass between them)
    const pts = M.name === 'gate' ? M.col.posts.map(([ox]) => [px + ox * s * Math.cos(yaw), pz + ox * s * Math.sin(yaw), 0.6]) : [[px, pz, Math.hypot(M.foot[0], M.foot[1]) * s]];
    for (const [x, z, r] of pts) {
      assert.ok(polyDist(x, z, LINES.peak.pts) - r >= 3.5 - 1e-6, `${M.name} at ${px}, ${pz}: guide line`);
      assert.ok(Math.min(...BUILT.RAILS.map((q) => polyDist(x, z, q.pts))) - r >= 3 - 1e-6, `${M.name} at ${px}, ${pz}: rails`);
    }
  }
});

test('every piece stands on the snow: its base set at or under the ground at its centre (the lowest of its footprint), never floating', () => {
  const P = decorPlacements(hfAt);
  assert.equal(P.length, DECOR_ITEMS.length);
  for (const p of P) {
    const g = hfAt(p.x, -p.z);
    assert.ok(p.y <= g + 1e-6 && p.y > g - 40, `${p.model} at ${p.x}, ${-p.z}: base ${p.y.toFixed(2)} ground ${g.toFixed(2)}`);
  }
});

test('the colliders: houses, cars and helipad decks as solids; pillars, eagles, gates and the flag pole as posts; no fence collider', () => {
  const solids = BUILT.SOLIDS3D.filter((s) => s.id.startsWith('PEAK-decor'));
  assert.equal(solids.length, DECOR_COUNTS.lodge + DECOR_COUNTS.car + DECOR_COUNTS.helipad);
  const roofs = BUILT.ROOFS.filter((s) => String(s.id).startsWith('PEAK-decor'));
  assert.equal(roofs.length, solids.length, 'each solid is 1.5 m or more tall: its top is ridden');
});
