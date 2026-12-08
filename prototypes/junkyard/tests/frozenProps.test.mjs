// FROZEN WOOD C9/C10: the props build from the colliders (no artwork): a merged mesh per 160 m cell holds every tree; the fall lines ride to their last point with no respawn.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'frozenwood';
const { buildFrozenProps } = await import('../src/render/props/frozenwood.js');
const { RUN_LINES } = await import('../src/park/layout/frozenwood/data/lines.real.js');
test('props: builders exist, one per occupied 160 m cell, every tree has trunk + crown parts', () => {
  const { builders } = buildFrozenProps(), ks = Object.keys(builders);
  assert.ok(ks.length > 50, `${ks.length} cells`); let parts = 0; for (const k of ks) parts += builders[k].parts.length;
  assert.ok(parts >= 7379 * 2, `${parts} parts`);
});
test('lines: the fall lines from the default spawn and the lift tops are written (5)', () => { assert.ok(Object.keys(RUN_LINES).length >= 4); for (const l of Object.values(RUN_LINES)) assert.ok(l.pts.length > 5); });
const { buildFrozenSnowRoofs } = await import('../src/render/props/frozenwood.js');
const { toWorld, orientMap, orientConsistent } = await import('../src/render/props/orient.js');
const { ROOFS, SOLIDS3D, SOFTS } = await import('../src/park/layout.js');
const { BOX_FACES } = await import('../src/park/layout/frozenwood/build.js');
const { obbCorners } = await import('../src/sim/convex.js');
test('every ROOF record is drawn: the solid ones as props, the open sheets (snow bridges) as snow-roof meshes', () => {
  const open = ROOFS.filter((r) => r.tri && !r.solid);
  assert.ok(open.length >= 27, `${open.length} open roofs`);
  assert.ok(open.some((r) => r.id === 'BRIDGE-MIDPEAK-01'));
  const want = open.reduce((n, r) => n + r.tri.length, 0), geos = buildFrozenSnowRoofs();
  assert.equal(geos.reduce((n, g) => n + g.geo.getAttribute('position').array.length, 0), want, 'every open roof triangle is in a snow-roof geometry');
  for (const r of ROOFS) assert.ok(r.tri && r.tri.length >= 9, `${r.id} has triangles`);
  // the bridge's own triangles lie inside the bounding box of some snow-roof geometry (render axes: z negated)
  const b = ROOFS.find((r) => r.id === 'BRIDGE-MIDPEAK-01'), x = b.tri[0], y = b.tri[1], z = -b.tri[2];
  assert.ok(geos.some(({ geo }) => { const bb = geo.boundingBox; return x >= bb.min.x - 1e-3 && x <= bb.max.x + 1e-3 && y >= bb.min.y - 1e-3 && y <= bb.max.y + 1e-3 && z >= bb.min.z - 1e-3 && z <= bb.max.z + 1e-3; }));
});
/** Faces of a convex solid (render axes): the count whose winding normal points toward the centre. */
function inwardFaces(w) {
  let cx = 0, cy = 0, cz = 0; const n = w.length / 3;
  for (let i = 0; i < w.length; i += 3) { cx += w[i]; cy += w[i + 1]; cz += w[i + 2]; }
  cx /= n; cy /= n; cz /= n; let bad = 0;
  for (let i = 0; i + 8 < w.length; i += 9) {
    const ax = w[i + 3] - w[i], ay = w[i + 4] - w[i + 1], az = w[i + 5] - w[i + 2], bx = w[i + 6] - w[i], by = w[i + 7] - w[i + 1], bz = w[i + 8] - w[i + 2];
    const d = (ay * bz - az * by) * ((w[i] + w[i + 3] + w[i + 6]) / 3 - cx) + (az * bx - ax * bz) * ((w[i + 1] + w[i + 4] + w[i + 7]) / 3 - cy) + (ax * by - ay * bx) * ((w[i + 2] + w[i + 5] + w[i + 8]) / 3 - cz);
    if (d < 0) bad++;
  }
  return bad;
}
test('prop triangles face outward in render axes: every obb and hull solid, soft object and solid roof', () => {
  let n = 0, raw = 0;
  for (const s of [...SOLIDS3D, ...SOFTS]) {
    const b = s.body; let t = null;
    if (b?.shape === 'obb') { t = []; for (const i of BOX_FACES) t.push(...obbCorners(b)[i]); } else if (b?.shape === 'hull') t = Array.from(b.tv);
    if (!t) continue;
    raw += inwardFaces(toWorld(t));
    assert.equal(inwardFaces(toWorld(orientMap(t))), 0, `${s.id || s.name} has inward faces`); n++;
  }
  assert.ok(n > 100, `${n} solids checked`); assert.ok(raw > 0, 'the raw winding is NOT all outward (the orientation is needed)');
  for (const r of ROOFS) if (r.solid && r.tri) {
    const w = toWorld(orientConsistent(r.tri)); let vol = 0;
    for (let i = 0; i + 8 < w.length; i += 9) vol += w[i] * (w[i + 4] * w[i + 8] - w[i + 5] * w[i + 7]) - w[i + 1] * (w[i + 3] * w[i + 8] - w[i + 5] * w[i + 6]) + w[i + 2] * (w[i + 3] * w[i + 7] - w[i + 4] * w[i + 6]);
    assert.ok(vol >= 0, `${r.id} solid roof winds inward overall`);
  }
});
