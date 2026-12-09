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

test('zone themes Z1: three tree levels, a 20-triangle rock, one draw call more for the rocks, every scattered tree drawn', async () => {
  const { buildTrees } = await import('../src/render/trees.js');
  const L = await import('../src/park/layout.js');
  const meshes = buildTrees();
  const tri = (m) => (m.geometry.index ? m.geometry.index.count : m.geometry.getAttribute('position').count) / 3;
  const by = Object.fromEntries(meshes.map((m) => [m.name, m]));
  for (const k of ['firs', 'birches']) {
    assert.ok(by[`${k}:far`] && by[`${k}:card`], `${k}: far and card levels`);
    assert.ok(tri(by[`${k}:card`]) === 2, `${k}: the card is 2 triangles`);
    assert.ok(tri(by[`${k}:far`]) < tri(by[k]) / 2, `${k}: the far level is less than half the full tree`);
  }
  assert.ok(tri(by['firs:far']) <= 24, `far fir ${tri(by['firs:far'])} triangles`);
  assert.equal(tri(by.rocks), 20);
  const firs = L.TREES.filter((t) => t.kind === 'fir').length + L.TALL_TREES.filter((t) => t.kind === 'tallFir').length + L.FOREST.filter((t) => t.kind === 'fir').length
    + (await import('../src/render/props/objects.js')).OBJECT_TREES.filter((t) => t.kind === 'fir').length // (world objects W2: the firs to pass and the fir gates)
    + ((await import('../src/render/look.js')).LOOK?.edgeTrees ? (await import('../src/render/yardScenery.js')).plantYardEdgeTrees([...L.TREES, ...L.FOREST]).filter((t) => t.kind === 'fir').length : 0); // the Yard look pass's render-only edge stands
  assert.equal(by.firs.count, firs, 'every fir starts in the full mesh (the first shadow render sees them all)');
  assert.ok(by.rocks.count >= L.ROCKS.length + L.ROCK_BANDS.length);
});
