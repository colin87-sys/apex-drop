// The cut maps' scenery is drawn (PEAK PARK, MAPLE & PETROV): every built record's triangles (VISUALS: houses, eagles, flags, rocks, rail bodies;
// ROOFS: stairs, decks, platforms) reach the streamed cells where they stand, not as triangles collapsed to the origin. From PR 235's streaming
// (b9e8952) to the decorations fix, props/threelines.js's draw() copied nothing into each cell's triangle list (the copy sat inside a comment), so
// every one of them was built at the origin with no area and none was seen.
import assert from 'node:assert/strict';
export async function checkDecor(map) {
  process.env.JJ_MAP = map;
  globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : () => {}), set: () => true }) }) };
  const { PropBuilder } = await import('../src/render/props/builder.js');
  const { buildThreeLinesProps } = await import('../src/render/props/threelines.js');
  const { VISUALS } = await import('../src/park/layout/threelines/index.js');
  const { ROOFS } = await import('../src/park/layout.js');
  const { recipes } = buildThreeLinesProps();
  // the drawn vertices of every cell, keyed to the cm (z flipped back to the map frame)
  const seen = new Set(); let area = 0;
  const key = (x, y, z) => `${Math.round(x * 100)},${Math.round(y * 100)},${Math.round(z * 100)}`;
  for (const [k, r] of recipes) {
    if (!k.startsWith('tl:')) continue;
    const pb = new PropBuilder(); for (const op of r.ops) op(pb);
    for (const g of pb.parts) {
      const p = g.getAttribute('position').array;
      for (let i = 0; i < p.length; i += 9) {
        const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2];
        if (Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) > 1e-9) area++;
      }
      for (let i = 0; i < p.length; i += 3) seen.add(key(p[i], p[i + 1], -p[i + 2]));
    }
  }
  const parts = [...VISUALS, ...ROOFS.filter((q) => q.tri && !q.scenery)];
  assert.ok(parts.length > 100, `${map}: ${parts.length} built parts`);
  const missing = parts.filter((v) => { const t = v.tri; return !seen.has(key(Math.fround(t[0]), Math.fround(t[1]), Math.fround(t[2]))); });
  const tris = parts.reduce((s, v) => s + v.tri.length / 9, 0);
  console.log(`# ${map}: ${parts.length} built parts (${tris} triangles), ${missing.length} not drawn; ${area} drawn triangles with area`);
  assert.equal(missing.length, 0, `${map}: not drawn: ${missing.slice(0, 8).map((v) => v.id || v.rec).join(', ')}`);
  assert.ok(area >= tris * 0.95, `${map}: only ${area} of the cells' triangles have area (the built parts alone have ${tris})`);
}
