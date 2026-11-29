import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TOY_BONES, TOY_PARENT, TOY_JOINT_PROPS, toyBindWorld } from '../src/render/toy/rig.js';
import { TOY_PARTS, TOY_SLOTS, GRID_W, GRID_H, TEX_H, paletteUV, paletteData, resolvePartColours, DEFAULT_PART_COLOURS } from '../src/render/toy/palette.js';
import { TOY_BASE_PARTS, TOY_THEMES, TOY_NAMES, toyPartsForOutfit, toyLabel } from '../src/render/toy/catalog.js';
import { HEADGEAR, TOPS, BOTTOMS, FEET, OUTFIT_SETS } from '../src/meta/customization.js';

function readGlbJson(path) {
  const buf = fs.readFileSync(path);
  assert.equal(buf.readUInt32LE(0), 0x46546c67, `${path} is not a GLB`);
  const len = buf.readUInt32LE(12);
  return JSON.parse(buf.subarray(20, 20 + len).toString('utf8'));
}

test('toy rig: every bone has a parent in the list and a rider joint to follow', () => {
  for (const b of TOY_BONES) {
    if (TOY_PARENT[b]) assert.ok(TOY_BONES.includes(TOY_PARENT[b]), `${b} parent`);
    assert.ok(TOY_JOINT_PROPS[b], `${b} joint prop`);
  }
  assert.equal(TOY_BONES.filter((b) => !TOY_PARENT[b]).length, 1, 'one root bone');
});

test('toy rig: bind pose is a symmetric A-pose with the neck above the shoulders', () => {
  const w = toyBindWorld();
  const p = (b) => w[b].p;
  for (const [l, r] of [['hipL', 'hipR'], ['kneeL', 'kneeR'], ['armL', 'armR'], ['elbowL', 'elbowR']]) {
    assert.ok(Math.abs(p(l)[0] + p(r)[0]) < 1e-6, `${l}/${r} mirror in x`);
    assert.ok(Math.abs(p(l)[1] - p(r)[1]) < 1e-6, `${l}/${r} same height`);
    assert.ok(p(l)[0] < 0, `${l} sits at -x`);
  }
  assert.ok(p('head')[1] > p('armL')[1], 'neck above shoulders');
  assert.ok(p('elbowL')[1] < p('armL')[1] && p('elbowL')[0] < p('armL')[0], 'arms hang down and out');
});

test('toy palette: UVs land in the centre of their own slot block', () => {
  assert.equal(TEX_H, GRID_H * TOY_SLOTS.length);
  assert.ok(TOY_PARTS.length <= GRID_H);
  TOY_SLOTS.forEach((_, slot) => TOY_PARTS.forEach((_, part) => {
    const [u, v] = paletteUV(part, 0, slot);
    assert.equal(Math.floor(u * GRID_W), 2, 'shade 0 is column 2');
    assert.equal(Math.floor(v * TEX_H), slot * GRID_H + part);
  }));
  assert.equal(Math.floor(paletteUV(0, -9, 0)[0] * GRID_W), 0, 'shade clamps low');
  assert.equal(Math.floor(paletteUV(0, 9, 0)[0] * GRID_W), 4, 'shade clamps high');
});

test('toy palette: data export and colourway overrides', () => {
  const d = paletteData([{ primary: '#ff0000' }, {}, {}, {}]);
  assert.equal(d.rgb.length, TOY_SLOTS.length * TOY_PARTS.length * 5 * 3);
  const base = ((0 * TOY_PARTS.length + 0) * 5 + 2) * 3;
  assert.ok(d.rgb[base] > 0.99 && d.rgb[base + 1] < 0.01, 'slot 0 primary is red');
  assert.ok(d.glow[TOY_PARTS.indexOf('glow')] > 0 && d.glow[0] === 0);
  const c = resolvePartColours({ primary: '#111111' }, { primary: '#222222', accent: '#333333', emissive: '#444444' });
  assert.deepEqual([c.primary, c.tertiary, c.glow], ['#222222', '#333333', '#444444']);
  assert.equal(resolvePartColours({ primary: '#111111' }, { signature: true }).primary, '#111111');
  for (const p of TOY_PARTS) assert.ok(DEFAULT_PART_COLOURS[p], `${p} has a fallback colour`);
});

test('toy base parts exist, are skinned to the toy bones and fit the rider budget', () => {
  let total = 0;
  for (const slot of TOY_SLOTS) {
    const file = `public/assets/toy/${TOY_BASE_PARTS[slot]}`;
    const j = readGlbJson(file);
    assert.ok(j.skins?.length, `${file} has a skin`);
    const names = j.skins[0].joints.map((n) => j.nodes[n].name);
    for (const n of names) assert.ok(TOY_BONES.includes(n), `${file}: ${n} is a toy bone`);
    for (const m of j.meshes) for (const prim of m.primitives) {
      assert.ok('JOINTS_0' in prim.attributes && 'WEIGHTS_0' in prim.attributes && 'TEXCOORD_0' in prim.attributes, `${file} skin + uv`);
      total += j.accessors[prim.indices].count / 3;
    }
  }
  assert.ok(total <= 16000, `toy rider is ${total} triangles`);
  assert.equal(toyPartsForOutfit({}).length, 4);
});

function glbTris(file) {
  const j = readGlbJson(file);
  assert.ok(j.skins?.length, `${file} has a skin`);
  for (const n of j.skins[0].joints) assert.ok(TOY_BONES.includes(j.nodes[n].name), `${file}: ${j.nodes[n].name} is a toy bone`);
  let tris = 0;
  for (const m of j.meshes) for (const prim of m.primitives) {
    assert.ok('JOINTS_0' in prim.attributes && 'WEIGHTS_0' in prim.attributes && 'TEXCOORD_0' in prim.attributes, `${file} skin + uv`);
    tris += j.accessors[prim.indices].count / 3;
  }
  assert.ok(j.extras?.toyPalette || j.scenes?.[0]?.extras?.toyPalette || j.nodes.some((n) => n.extras?.toyPalette) || j.meshes.some((m) => m.extras?.toyPalette), `${file} carries its palette`);
  return tris;
}

test('toy themes: every piece is in the catalogue and every themed rider is skinned and in budget', () => {
  const catalogue = { head: HEADGEAR, top: TOPS, bottom: BOTTOMS, feet: FEET };
  for (const [theme, pieces] of Object.entries(TOY_THEMES)) {
    let total = 0;
    for (const slot of TOY_SLOTS) {
      assert.ok(catalogue[slot].some((p) => p.id === pieces[slot]), `${theme}: ${pieces[slot]} is a ${slot} piece`);
      const file = `public/assets/toy/toy_${slot}_${theme}.glb`;
      assert.ok(fs.existsSync(file), `${file} exists`);
      total += glbTris(file);
    }
    assert.ok(total <= 16000, `${theme} rider is ${total} triangles`);
    assert.ok(toyPartsForOutfit(pieces).every((f) => f.endsWith(`_${theme}.glb`)), `${theme} outfit uses its toy files`);
  }
});

test('toy names: renamed ids exist and only apply with toy riders on', () => {
  const ids = new Set([...OUTFIT_SETS, ...HEADGEAR, ...TOPS, ...BOTTOMS, ...FEET].map((x) => x.id));
  for (const id of Object.keys(TOY_NAMES)) assert.ok(ids.has(id), `${id} is a catalogue id`);
  const set = OUTFIT_SETS.find((s) => s.id === 'set_dj_mello');
  assert.equal(toyLabel(set, true).name, 'BASS DROP');
  assert.equal(toyLabel(set, false).name, set.name);
});
