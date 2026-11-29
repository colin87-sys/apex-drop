import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import {
  ARCHETYPES,
  HEADGEAR,
  TOPS,
  BOTTOMS,
  FEET,
  OUTFIT_SETS,
  COLOURWAYS,
  DEFAULT_OUTFIT,
  getHeadgear,
  getTop,
  getBottom,
  getFeet,
  getColourway,
  getOutfitSet,
  findMatchingOutfitSet,
  normalizeOutfit,
  loadOutfit,
  saveOutfit,
  randomWackyOutfit,
  encodeOutfit,
  decodeOutfit,
} from '../src/meta/customization.js';

import {
  HEADGEAR_MOUNT_Y,
  STANDARD_MATERIAL_SLOTS,
  getColourwayMaterials,
  resolveMaterialSlot,
  mergeOutfitBucketLists,
  getOutfitBodyKey,
  instantiateAssetGroup,
  applyColourwayToGroup,
  ModularRiderAssets,
} from '../src/render/wearables.js';

test('Modular 4-slot catalog defines 10x10x10x10 wearables, 10 OUTFIT_SETS, 9 colourways & legacy ARCHETYPES', () => {
  assert.equal(HEADGEAR.length, 10);
  assert.deepEqual(
    HEADGEAR.map((h) => h.id),
    [
      'head_pro_helmet',
      'head_bear_beanie',
      'head_marshmello',
      'head_shark',
      'head_cat_cyber',
      'head_crt_tv',
      'head_yeti_horned',
      'head_viking',
      'head_oni_samurai',
      'head_crown_flame',
    ]
  );

  assert.equal(TOPS.length, 10);
  assert.deepEqual(
    TOPS.map((t) => t.id),
    [
      'top_alpine_shell',
      'top_street_hoodie',
      'top_dj_bomber',
      'top_shark_parka',
      'top_cyber_mech',
      'top_varsity_jacket',
      'top_yeti_vest',
      'top_viking_armor',
      'top_samurai_haori',
      'top_puffer_down',
    ]
  );

  assert.equal(BOTTOMS.length, 10);
  assert.deepEqual(
    BOTTOMS.map((b) => b.id),
    [
      'bottom_alpine_pants',
      'bottom_baggy_cargo',
      'bottom_dj_track',
      'bottom_shark_joggers',
      'bottom_cyber_legs',
      'bottom_denim_cuff',
      'bottom_yeti_fur',
      'bottom_viking_breeches',
      'bottom_samurai_hakama',
      'bottom_puffer_pants',
    ]
  );

  assert.equal(FEET.length, 10);
  assert.deepEqual(
    FEET.map((f) => f.id),
    [
      'feet_snow_boots',
      'feet_skate_kicks',
      'feet_led_hightops',
      'feet_shark_stompers',
      'feet_cyber_thrusters',
      'feet_retro_runners',
      'feet_yeti_paws',
      'feet_viking_boots',
      'feet_samurai_tabi',
      'feet_moon_boots',
    ]
  );

  for (const list of [HEADGEAR, TOPS, BOTTOMS, FEET]) {
    for (const item of list) {
      assert.equal(typeof item.wacky, 'boolean');
      assert.ok(item.file.endsWith('.glb'));
      assert.ok(item.name && item.tag);
    }
  }

  assert.equal(OUTFIT_SETS.length, 10);
  for (const set of OUTFIT_SETS) {
    assert.ok(['HUMAN', 'CYBER', 'WACKY'].includes(set.category));
    assert.equal(getHeadgear(set.head).id, set.head);
    assert.equal(getTop(set.top).id, set.top);
    assert.equal(getBottom(set.bottom).id, set.bottom);
    assert.equal(getFeet(set.feet).id, set.feet);
    assert.equal(getColourway(set.colourway).id, set.colourway);
    assert.equal(getOutfitSet(set.id).id, set.id);
  }

  assert.equal(COLOURWAYS.length, 9);
  assert.equal(COLOURWAYS[COLOURWAYS.length - 1].id, 'signature');
  assert.equal(ARCHETYPES.length, 6);
  for (const c of COLOURWAYS) {
    assert.ok(c.primary && c.secondary && c.accent && c.emissive && c.metal);
  }
});

test('Outfit normalization, 5-part & legacy 3-part encode/decode, and randomWackyOutfit work cleanly', () => {
  assert.deepEqual(normalizeOutfit(null), DEFAULT_OUTFIT);
  assert.equal(DEFAULT_OUTFIT.head, DEFAULT_OUTFIT.headgear);
  assert.deepEqual(
    normalizeOutfit({ head: 'invalid', top: 'nope', bottom: 'nope', feet: 'nope', colourway: 'bad' }),
    DEFAULT_OUTFIT
  );

  // Wild 4-slot mix-and-match combo
  const wildMix = normalizeOutfit({
    head: 'head_marshmello', // idx 2
    top: 'top_yeti_vest', // idx 6
    bottom: 'bottom_samurai_hakama', // idx 8
    feet: 'feet_shark_stompers', // idx 3
    colourway: 'tokyo_pop', // idx 5
  });
  assert.equal(wildMix.head, 'head_marshmello');
  assert.equal(wildMix.headgear, 'head_marshmello');
  assert.equal(findMatchingOutfitSet(wildMix), null);

  const encoded5 = encodeOutfit(wildMix);
  assert.equal(encoded5, '2.6.8.3.5');
  assert.deepEqual(decodeOutfit(encoded5), wildMix);

  // Legacy 3-part multiplayer code ("archIdx.headIdx.colIdx") decodes seamlessly
  const legacyDecoded = decodeOutfit('3.3.5'); // body_yeti_beast + head_shark + tokyo_pop
  assert.equal(legacyDecoded.archetype, 'body_yeti_beast');
  assert.equal(legacyDecoded.head, 'head_shark');
  assert.equal(legacyDecoded.headgear, 'head_shark');
  assert.equal(legacyDecoded.top, 'top_yeti_vest');
  assert.equal(legacyDecoded.bottom, 'bottom_yeti_fur');
  assert.equal(legacyDecoded.feet, 'feet_yeti_paws');
  assert.equal(legacyDecoded.colourway, 'tokyo_pop');

  // Legacy save object migration (archetype + headgear without top/bottom/feet)
  const migrated = normalizeOutfit({
    archetype: 'body_robot_cyber',
    headgear: 'head_cat_cyber',
    colourway: 'cyber_cyan',
  });
  assert.equal(migrated.head, 'head_cat_cyber');
  assert.equal(migrated.top, 'top_cyber_mech');
  assert.equal(migrated.bottom, 'bottom_cyber_legs');
  assert.equal(migrated.feet, 'feet_cyber_thrusters');
  assert.equal(findMatchingOutfitSet(migrated)?.id, 'set_cyber_droid');

  assert.deepEqual(decodeOutfit('99.99.99.99.99'), DEFAULT_OUTFIT);
  assert.deepEqual(decodeOutfit('bad-string'), DEFAULT_OUTFIT);

  const wacky = randomWackyOutfit(() => 0.42);
  assert.deepEqual(normalizeOutfit(wacky), wacky);
  assert.equal(wacky.head, wacky.headgear);

  // Node environment without localStorage should gracefully return normalized outfit
  assert.deepEqual(loadOutfit(), DEFAULT_OUTFIT);
  assert.deepEqual(saveOutfit(wildMix), wildMix);
});

test('Shared material pooling reuses identical GPU material instances across 32 players', () => {
  const firstPool = getColourwayMaterials('cyber_cyan');
  for (const slot of STANDARD_MATERIAL_SLOTS) {
    assert.ok(firstPool[slot] instanceof THREE.MeshStandardMaterial);
  }

  // Simulate 32 riders requesting the same colourway
  for (let i = 0; i < 32; i++) {
    const pool = getColourwayMaterials('cyber_cyan');
    assert.equal(pool, firstPool);
    for (const slot of STANDARD_MATERIAL_SLOTS) {
      assert.equal(pool[slot], firstPool[slot]);
    }
  }

  assert.equal(resolveMaterialSlot('mat_accent.001'), 'mat_accent');
  assert.equal(resolveMaterialSlot('mat_emissive'), 'mat_emissive');
  assert.equal(resolveMaterialSlot('mat_metal'), 'mat_metal');
});

test('4-slot mergeOutfitBucketLists combines head @ Y=1.44 + top + bottom + feet into single wear:body group', () => {
  const gHead = new THREE.BoxGeometry(0.2, 0.2, 0.2);
  const gTop = new THREE.BoxGeometry(0.3, 0.4, 0.2);
  const gBottom = new THREE.BoxGeometry(0.25, 0.5, 0.2);
  const gFeet = new THREE.BoxGeometry(0.2, 0.15, 0.3);

  const mergedBuckets = mergeOutfitBucketLists([
    { buckets: [{ slot: 'mat_primary', geometry: gHead }], offsetY: HEADGEAR_MOUNT_Y },
    { buckets: [{ slot: 'mat_primary', geometry: gTop }], offsetY: 0 },
    { buckets: [{ slot: 'mat_secondary', geometry: gBottom }], offsetY: 0 },
    { buckets: [{ slot: 'mat_accent', geometry: gFeet }], offsetY: 0 },
  ]);

  // 4 parts across 3 material slots merge down to just 3 draw calls!
  assert.equal(mergedBuckets.length, 3);
  const primaryBucket = mergedBuckets.find((b) => b.slot === 'mat_primary');
  assert.ok(primaryBucket);
  primaryBucket.geometry.computeBoundingBox();
  // Head box (height 0.2) translated by Y=1.44 reaches Y = 1.54
  assert.ok(primaryBucket.geometry.boundingBox.max.y > 1.5);

  const group = instantiateAssetGroup(mergedBuckets, 'alpine_red', 'wear:body');
  assert.equal(group.name, 'wear:body');
  assert.equal(group.children.length, 3);
  const mesh = group.children[0];
  assert.equal(mesh.castShadow, true);
  assert.equal(mesh.receiveShadow, false);
  assert.equal(mesh.material, getColourwayMaterials('alpine_red')[mesh.userData.materialSlot]);

  applyColourwayToGroup(group, 'toxic_volt');
  assert.equal(mesh.material, getColourwayMaterials('toxic_volt')[mesh.userData.materialSlot]);

  const root = new THREE.Group();
  const assets = new ModularRiderAssets(root);
  assert.equal(assets.headSlot.position.y, HEADGEAR_MOUNT_Y);
  assert.equal(HEADGEAR_MOUNT_Y, 1.44);
  assert.equal(assets.hasLoaded('body'), false);
  assert.equal(
    getOutfitBodyKey({
      head: 'head_marshmello',
      top: 'top_yeti_vest',
      bottom: 'bottom_samurai_hakama',
      feet: 'feet_shark_stompers',
    }),
    'head_marshmello.top_yeti_vest.bottom_samurai_hakama.feet_shark_stompers'
  );

  assets.dispose();
  for (const g of [gHead, gTop, gBottom, gFeet]) g.dispose();
  for (const b of mergedBuckets) b.geometry.dispose();
});

test('SIGNATURE colourway shows baked vertex colours; palettes keep mat_detail baked', () => {
  const sig = getColourwayMaterials('signature');
  for (const slot of STANDARD_MATERIAL_SLOTS) {
    assert.equal(sig[slot].vertexColors, true, `${slot} should use vertex colours in SIGNATURE`);
  }
  const palette = getColourwayMaterials('alpine_red');
  assert.equal(palette.mat_primary.vertexColors, false);
  assert.equal(palette.mat_detail.vertexColors, true);
  assert.equal(resolveMaterialSlot('mat_detail'), 'mat_detail');
  for (const set of OUTFIT_SETS) assert.equal(set.colourway, 'signature');
  assert.equal(DEFAULT_OUTFIT.colourway, 'signature');
});

test('Merging keeps baked colours and fills white for pieces without COLOR_0', () => {
  const coloured = new THREE.BoxGeometry(0.2, 0.2, 0.2);
  const n = coloured.getAttribute('position').count;
  coloured.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(0.5), 3));
  const plain = new THREE.BoxGeometry(0.3, 0.3, 0.3);
  const merged = mergeOutfitBucketLists([
    { buckets: [{ slot: 'mat_primary', geometry: coloured }], offsetY: HEADGEAR_MOUNT_Y },
    { buckets: [{ slot: 'mat_primary', geometry: plain }], offsetY: 0 },
  ]);
  assert.equal(merged.length, 1);
  const col = merged[0].geometry.getAttribute('color');
  assert.ok(col, 'merged geometry keeps a colour attribute');
  assert.equal(col.itemSize, 3);
  const values = new Set(Array.from(col.array).map((v) => v.toFixed(2)));
  assert.ok(values.has('0.50') && values.has('1.00'));
});

test('Generated GLB assets exist for every catalog piece and stay within the triangle budget', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  const root = path.resolve(import.meta.dirname, '..', 'public', 'assets');
  const loader = new GLTFLoader();
  const load = (file) =>
    new Promise((resolve, reject) => {
      const buf = fs.readFileSync(file);
      loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', resolve, reject);
    });
  const count = (scene) => {
    let tris = 0;
    let coloured = true;
    scene.traverse((o) => {
      if (!o.isMesh) return;
      tris += (o.geometry.index ? o.geometry.index.count : o.geometry.getAttribute('position').count) / 3;
      if (!o.geometry.getAttribute('color')) coloured = false;
    });
    return { tris, coloured };
  };
  for (const list of [HEADGEAR, TOPS, BOTTOMS, FEET]) {
    for (const piece of list) {
      const gltf = await load(path.join(root, 'wearables', piece.file));
      const { tris, coloured } = count(gltf.scene);
      assert.ok(coloured, `${piece.file} has baked colours`);
      assert.ok(tris > 500 && tris < 26000, `${piece.file} triangle count ${tris}`);
    }
  }
  for (const file of ['board.glb', 'ski.glb', 'bike.glb', 'wingsuit.glb']) {
    const gltf = await load(path.join(root, 'vehicles', file));
    const { tris, coloured } = count(gltf.scene);
    assert.ok(coloured, `${file} has baked colours`);
    assert.ok(tris > 2000 && tris < 36000, `${file} triangle count ${tris}`);
  }
});
