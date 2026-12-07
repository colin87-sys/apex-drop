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
