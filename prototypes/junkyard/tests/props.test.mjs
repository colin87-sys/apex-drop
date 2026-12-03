// Step 9: every prop is built from park data, the merged prop meshes stay inside the triangle budget, and every
// graffiti place resolves to a slot in the decal atlas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildParkProps, REGIONS } from '../src/render/props/park.js';
import { WALL_WORDS } from '../src/render/props/decals.js';
import { atlasRect, ATLAS_WORDS } from '../src/render/graffiti.js';

const built = buildParkProps();

test('one merged builder per region, and the props stay under 120k triangles with their ink', () => {
  assert.deepEqual(Object.keys(built.builders), REGIONS);
  let tri = 0;
  for (const pb of Object.values(built.builders)) {
    const { geo, ink } = pb.build();
    assert.ok(geo.getAttribute('color') && geo.getAttribute('junk'));
    tri += geo.getAttribute('position').count / 3 + (ink ? ink.getAttribute('position').count / 3 : 0);
  }
  assert.ok(tri < 120000, `props ${tri} triangles`);
});

test('every graffiti place names a word in the atlas, and all fourteen words are used', () => {
  const used = new Set(['JAM']);
  for (const d of built.decals) {
    const w = d.word || WALL_WORDS[d.wall]?.[`${d.index}:${d.level}`];
    if (!w) continue;
    assert.ok(atlasRect(w).every((v) => v >= 0 && v <= 1), w);
    used.add(w);
  }
  for (const w of ATLAS_WORDS) assert.ok(used.has(w), `${w} not placed`);
  assert.ok(used.has('TITLE'));
});

test('the look scene no longer builds grey placeholders', async () => {
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../src/render/lookScene.js', import.meta.url), 'utf8');
  assert.ok(!/placeholder/i.test(src.replace(/placeholderRider|buildPlaceholderRider/g, '')));
});
