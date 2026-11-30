// APEX DROP — Modular 4-Slot Wearables & Vehicle GLB Runtime
// Shopify BFCM Skate-style shared material pooling, 4-piece runtime static geometry merging
// (head @ Y=1.44 + top + bottom + feet -> single wear:body group cached by outfit key),
// and hitch-free atomic async swapping for 32+ riders with 0 extra GPU materials.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  getArchetype,
  getBottom,
  getColourway,
  getFeet,
  getHeadgear,
  getTop,
  normalizeOutfit,
} from '../meta/customization.js';

export const WEARABLES_BASE_PATH = './assets/wearables/';
export const VEHICLES_BASE_PATH = './assets/vehicles/';
export const HEADGEAR_MOUNT_Y = 1.44;

// The production bundle name changes when a release changes. Use it to keep
// the published app and its stable-name GLBs on the same browser cache version.
const releaseAssetVersion = import.meta.env?.PROD ? new URL(import.meta.url).pathname.split('/').pop() : null;

export const STANDARD_MATERIAL_SLOTS = Object.freeze([
  'mat_primary',
  'mat_secondary',
  'mat_accent',
  'mat_dark',
  'mat_emissive',
  'mat_metal',
  'mat_white',
  'mat_detail',
]);

/** Slots that keep their baked per-vertex (signature) colours under every colourway. */
export const FIXED_COLOUR_SLOTS = Object.freeze(['mat_detail']);

/** Physical look of each slot; colours come from the colourway (or the baked vertex colours). */
const SLOT_SURFACE = Object.freeze({
  mat_primary: { roughness: 0.62, metalness: 0.04 },
  mat_secondary: { roughness: 0.7, metalness: 0.04 },
  mat_accent: { roughness: 0.48, metalness: 0.08 },
  mat_dark: { roughness: 0.72, metalness: 0.06 },
  mat_emissive: { roughness: 0.28, metalness: 0.0 },
  mat_metal: { roughness: 0.34, metalness: 0.55 },
  mat_white: { roughness: 0.6, metalness: 0.02 },
  mat_detail: { roughness: 0.66, metalness: 0.04 },
});

/** Vehicles always show their authored livery (baked vertex colours). */
export const VEHICLE_COLOURWAY = 'signature';

export const VEHICLE_FILE_MAP = Object.freeze({
  board: 'board.glb',
  ski: 'ski.glb',
  bike: 'bike.glb',
  wing: 'wingsuit.glb',
  wingsuit: 'wingsuit.glb',
});

// Shared material pool: colourwayId -> { mat_primary, mat_secondary, mat_accent, mat_dark, mat_emissive, mat_metal, mat_white }
const _colourwayMaterialPool = new Map();

// Per-GLB asset geometry and authored material cache, keyed by URL.
const _assetBucketsCache = new Map();

// Merged 4-slot body cache: "head.top.bottom.feet" -> Promise<Array<{ slot: string, geometry: THREE.BufferGeometry }>>
const _mergedOutfitBucketsCache = new Map();

let _sharedLoader = null;
function getGLTFLoader() {
  if (!_sharedLoader) {
    _sharedLoader = new GLTFLoader();
  }
  return _sharedLoader;
}

/**
 * Normalize an incoming Blender/glTF material name (e.g. "mat_primary.001" or "Mat_Accent")
 * into one of the 7 standardized material slots.
 */
export function resolveMaterialSlot(rawName) {
  if (!rawName || typeof rawName !== 'string') return 'mat_primary';
  const base = rawName.toLowerCase().split('.')[0].trim();
  if (STANDARD_MATERIAL_SLOTS.includes(base)) return base;
  if (base.includes('detail') || base.includes('skin') || base.includes('fixed')) return 'mat_detail';
  if (base.includes('emissive') || base.includes('glow')) return 'mat_emissive';
  if (base.includes('metal') || base.includes('steel') || base.includes('chrome')) return 'mat_metal';
  if (base.includes('white') || base.includes('stripe')) return 'mat_white';
  if (base.includes('accent') || base.includes('trim')) return 'mat_accent';
  if (base.includes('secondary') || base.includes('navy')) return 'mat_secondary';
  if (base.includes('dark') || base.includes('rubber') || base.includes('carbon') || base.includes('tire')) return 'mat_dark';
  return 'mat_primary';
}

/**
 * Shopify-Skate-style shared material pool.
 * Returns one cached map of the 8 standardized MeshStandardMaterials per colourway ID,
 * so 32+ players wearing the same colourway share the exact same GPU material instances (0 extra materials).
 *
 * The SIGNATURE colourway shows each wearable's baked per-vertex colours (the concept-sheet look).
 * Palette colourways recolour the 7 standard slots; `mat_detail` (skin, leather, fur, graphics)
 * always keeps its baked colours.
 */
export function getColourwayMaterials(colourwayId) {
  const cw = getColourway(colourwayId);
  const key = cw.id;
  const cached = _colourwayMaterialPool.get(key);
  if (cached) return cached;

  const signature = Boolean(cw.signature);
  const paletteColour = {
    mat_primary: cw.primary,
    mat_secondary: cw.secondary,
    mat_accent: cw.accent,
    mat_dark: '#141820',
    mat_emissive: cw.emissive,
    mat_metal: cw.metal,
    mat_white: '#f4f7fb',
    mat_detail: '#ffffff',
  };

  const mats = {};
  for (const slot of STANDARD_MATERIAL_SLOTS) {
    const useVertex = signature || FIXED_COLOUR_SLOTS.includes(slot);
    const surface = SLOT_SURFACE[slot];
    const mat = new THREE.MeshStandardMaterial({
      name: `${key}:${slot}`,
      color: new THREE.Color(useVertex ? '#ffffff' : paletteColour[slot]),
      roughness: surface.roughness,
      metalness: surface.metalness,
      vertexColors: useVertex,
    });
    if (slot === 'mat_emissive') {
      mat.emissive = new THREE.Color(useVertex ? '#ffffff' : paletteColour[slot]);
      mat.emissiveIntensity = useVertex ? 1.6 : 1.85;
      if (useVertex) {
        // Glow in each face's baked colour instead of a single flat emissive colour.
        mat.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace(
            'vec3 totalEmissiveRadiance = emissive;',
            'vec3 totalEmissiveRadiance = emissive * vColor.rgb;'
          );
        };
        mat.customProgramCacheKey = () => 'apex-vertex-emissive';
      }
    }
    mats[slot] = mat;
  }

  _colourwayMaterialPool.set(key, mats);
  return mats;
}

/**
 * Copy an attribute into a plain Float32 attribute with `itemSize` components
 * (de-normalizing quantized glTF data so transforms and merges stay exact).
 */
function toPlainAttribute(attr, itemSize) {
  const n = attr.count;
  const out = new Float32Array(n * itemSize);
  const src = attr.itemSize;
  for (let i = 0; i < n; i++) {
    out[i * itemSize] = attr.getX(i);
    if (itemSize > 1) out[i * itemSize + 1] = src > 1 ? attr.getY(i) : 0;
    if (itemSize > 2) out[i * itemSize + 2] = src > 2 ? attr.getZ(i) : 0;
  }
  return new THREE.BufferAttribute(out, itemSize);
}

/**
 * Normalize a non-indexed geometry to exactly position + normal + color (float32, itemSize 3)
 * so every wearable and vehicle piece can be merged together. Missing colours default to white.
 */
function normalizeWearableAttributes(g) {
  const pos = g.getAttribute('position');
  g.setAttribute('position', toPlainAttribute(pos, 3));
  const nrm = g.getAttribute('normal');
  if (nrm) {
    g.setAttribute('normal', toPlainAttribute(nrm, 3));
  } else {
    g.computeVertexNormals();
  }
  const colour = g.getAttribute('color');
  if (colour) {
    g.setAttribute('color', toPlainAttribute(colour, 3));
  } else {
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.count * 3).fill(1), 3));
  }
  for (const attrName of Object.keys(g.attributes)) {
    if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'color') {
      g.deleteAttribute(attrName);
    }
  }
  return g;
}

/**
 * Extract all static meshes from a loaded GLTF scene, bake their local-to-root world transforms,
 * normalize attributes, and merge geometries per standardized material slot to minimize draw calls.
 */
function extractMergedBucketsFromGLTF(gltfScene) {
  gltfScene.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(gltfScene.matrixWorld).invert();
  const slotGeos = new Map();
  const slotMaterials = new Map();

  gltfScene.traverse((node) => {
    if (!node.isMesh || !node.geometry) return;
    const geom = node.geometry;
    const matList = Array.isArray(node.material) ? node.material : [node.material];
    const relMat = new THREE.Matrix4().multiplyMatrices(rootInv, node.matrixWorld);

    const pushGeo = (rawGeo, matObj) => {
      const slot = resolveMaterialSlot(matObj?.name);
      if (!slotMaterials.has(slot)) slotMaterials.set(slot, matObj);
      const g = normalizeWearableAttributes(rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone());
      g.applyMatrix4(relMat);
      if (!slotGeos.has(slot)) slotGeos.set(slot, []);
      slotGeos.get(slot).push(g);
    };

    if (Array.isArray(node.material) && geom.groups && geom.groups.length > 0) {
      // Split multi-material BufferGeometry by group so each material slot merges cleanly
      const nonIndexed = geom.index ? geom.toNonIndexed() : geom;
      const posAttr = nonIndexed.getAttribute('position');
      const normAttr = nonIndexed.getAttribute('normal');
      for (const grp of geom.groups) {
        const colAttr = nonIndexed.getAttribute('color');
        const sub = new THREE.BufferGeometry();
        const start = grp.start;
        const count = grp.count;
        const end = start + count;
        const sliceAttr = (attr) => {
          const plain = toPlainAttribute(attr, 3);
          return new THREE.BufferAttribute(plain.array.slice(start * 3, end * 3), 3);
        };
        sub.setAttribute('position', sliceAttr(posAttr));
        if (normAttr) sub.setAttribute('normal', sliceAttr(normAttr));
        if (colAttr) sub.setAttribute('color', sliceAttr(colAttr));
        pushGeo(sub, matList[grp.materialIndex]);
      }
    } else {
      pushGeo(geom, matList[0]);
    }
  });

  const buckets = [];
  for (const [slot, geos] of slotGeos.entries()) {
    if (geos.length === 0) continue;
    let merged = null;
    if (geos.length === 1) {
      merged = geos[0];
    } else {
      merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
    }
    if (merged) {
      merged.computeBoundingSphere();
      buckets.push({ slot, geometry: merged, material: slotMaterials.get(slot) });
    }
  }
  return buckets;
}

/**
 * Combine multiple wearable bucket lists (e.g. head @ Y=1.44 + top + bottom + feet)
 * into one single merged-by-material bucket list (at most 7 draw calls total for the full rider).
 */
export function mergeOutfitBucketLists(partSpecs) {
  const slotGeos = new Map();

  for (const part of partSpecs) {
    if (!part || !Array.isArray(part.buckets)) continue;
    const offsetY = typeof part.offsetY === 'number' ? part.offsetY : 0;

    for (const { slot, geometry } of part.buckets) {
      if (!geometry) continue;
      const g = normalizeWearableAttributes(geometry.index ? geometry.toNonIndexed() : geometry.clone());
      if (offsetY !== 0) {
        g.translate(0, offsetY, 0);
      }
      if (!slotGeos.has(slot)) slotGeos.set(slot, []);
      slotGeos.get(slot).push(g);
    }
  }

  const mergedBuckets = [];
  for (const [slot, geos] of slotGeos.entries()) {
    if (geos.length === 0) continue;
    let merged = null;
    if (geos.length === 1) {
      merged = geos[0];
    } else {
      merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
    }
    if (merged) {
      merged.computeBoundingSphere();
      mergedBuckets.push({ slot, geometry: merged });
    }
  }
  return mergedBuckets;
}

/**
 * Load and cache a .glb asset as merged-by-material static geometry buckets.
 * Safe to call concurrently from 32+ riders — each URL is fetched & merged exactly once.
 */
export function loadMergedAssetBuckets(url) {
  if (_assetBucketsCache.has(url)) {
    return _assetBucketsCache.get(url);
  }
  const useReleaseVersion = releaseAssetVersion &&
    (url.startsWith(WEARABLES_BASE_PATH) || url.startsWith(VEHICLES_BASE_PATH));
  const assetUrl = useReleaseVersion ? `${url}?v=${encodeURIComponent(releaseAssetVersion)}` : url;
  const promise = new Promise((resolve, reject) => {
    const loader = getGLTFLoader();
    loader.load(
      assetUrl,
      (gltf) => {
        try {
          const buckets = extractMergedBucketsFromGLTF(gltf.scene);
          resolve(buckets);
        } catch (err) {
          _assetBucketsCache.delete(url);
          reject(err);
        }
      },
      undefined,
      (err) => {
        _assetBucketsCache.delete(url);
        reject(err);
      }
    );
  });
  _assetBucketsCache.set(url, promise);
  return promise;
}

/**
 * Compute deterministic cache key for a 4-slot modular body combo: "head.top.bottom.feet".
 */
export function getOutfitBodyKey(rawOutfit) {
  const o = normalizeOutfit(rawOutfit);
  return `${o.head}.${o.top}.${o.bottom}.${o.feet}`;
}

/**
 * Load all 4 modular body wearables (head @ Y=1.44, top, bottom, feet) in parallel,
 * merge them by standardized material slot into a single cached wear:body bucket array.
 */
export function loadMergedOutfitBuckets(rawOutfit, options = {}) {
  const o = normalizeOutfit(rawOutfit);
  const head = getHeadgear(o.head);
  const top = getTop(o.top);
  const bottom = getBottom(o.bottom);
  const feet = getFeet(o.feet);

  const basePath = options.wearablesBasePath || WEARABLES_BASE_PATH;
  const headMountY = typeof options.headMountY === 'number' ? options.headMountY : HEADGEAR_MOUNT_Y;
  const bodyKey = `${head.id}.${top.id}.${bottom.id}.${feet.id}`;
  const cacheKey =
    basePath === WEARABLES_BASE_PATH && headMountY === HEADGEAR_MOUNT_Y
      ? bodyKey
      : `${basePath}|${headMountY}|${bodyKey}`;

  if (_mergedOutfitBucketsCache.has(cacheKey)) {
    return _mergedOutfitBucketsCache.get(cacheKey);
  }

  const promise = Promise.all([
    loadMergedAssetBuckets(`${basePath}${head.file}`),
    loadMergedAssetBuckets(`${basePath}${top.file}`),
    loadMergedAssetBuckets(`${basePath}${bottom.file}`),
    loadMergedAssetBuckets(`${basePath}${feet.file}`),
  ])
    .then(([headBuckets, topBuckets, bottomBuckets, feetBuckets]) =>
      mergeOutfitBucketLists([
        { buckets: headBuckets, offsetY: headMountY },
        { buckets: topBuckets, offsetY: 0 },
        { buckets: bottomBuckets, offsetY: 0 },
        { buckets: feetBuckets, offsetY: 0 },
      ])
    )
    .catch((err) => {
      _mergedOutfitBucketsCache.delete(cacheKey);
      throw err;
    });

  _mergedOutfitBucketsCache.set(cacheKey, promise);
  return promise;
}

/**
 * Build a lightweight THREE.Group from cached merged geometry buckets using shared colourway materials.
 * A null colourway uses the authored GLB material for each bucket.
 * Vehicles use the pooled 'signature' materials so their baked livery shows.
 * Applies wearable shadow rules: castShadow = true, receiveShadow = false.
 */
export function instantiateAssetGroup(buckets, colourwayId, name = 'wear:body') {
  const mats = colourwayId === null ? null : getColourwayMaterials(colourwayId);
  const group = new THREE.Group();
  group.name = name;
  for (const { slot, geometry, material } of buckets) {
    const mat = mats ? mats[slot] || mats.mat_primary : material;
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.name = `${name}_${slot}`;
    mesh.userData.materialSlot = slot;
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    group.add(mesh);
  }
  return group;
}

/**
 * Re-bind all meshes in an existing ModularAsset group to a new colourway's shared material pool
 * with zero geometry rebuilds and zero new material allocations.
 */
export function applyColourwayToGroup(group, colourwayId) {
  if (!group) return;
  const mats = getColourwayMaterials(colourwayId);
  group.traverse((node) => {
    if (!node.isMesh) return;
    const slot = node.userData?.materialSlot || resolveMaterialSlot(node.material?.name);
    node.material = mats[slot] || mats.mat_primary;
  });
}

/**
 * Preload a list of wearable or vehicle URLs in the background so swaps are instant.
 */
export function preloadModularAssets(urls = []) {
  return Promise.allSettled(urls.map((u) => loadMergedAssetBuckets(u)));
}

/**
 * Hitch-free modular 4-slot rider asset controller.
 * Assembles and merges all 4 body wearables (head @ Y=1.44 + top + bottom + feet) into a single
 * merged-by-material `wear:body` group cached by outfit key ("head.top.bottom.feet"),
 * sharing the pooled colourway materials with zero extra GPU material allocations.
 */
export class ModularRiderAssets {
  constructor(rootGroup, options = {}) {
    this.root = rootGroup || new THREE.Group();
    this.wearablesBasePath = options.wearablesBasePath || WEARABLES_BASE_PATH;
    this.vehiclesBasePath = options.vehiclesBasePath || VEHICLES_BASE_PATH;
    this.vehicleFiles = options.vehicleFiles || VEHICLE_FILE_MAP;
    this.headMountY = typeof options.headMountY === 'number' ? options.headMountY : HEADGEAR_MOUNT_Y;

    this.bodySlot = new THREE.Group();
    this.bodySlot.name = 'ModularBodySlot';

    // Kept for backward compatibility (head is now baked at Y=1.44 directly into merged wear:body)
    this.headSlot = new THREE.Group();
    this.headSlot.name = 'ModularHeadSlot';
    this.headSlot.position.y = this.headMountY;

    this.vehicleSlot = new THREE.Group();
    this.vehicleSlot.name = 'ModularVehicleSlot';

    this.root.add(this.bodySlot, this.headSlot, this.vehicleSlot);

    this.outfit = normalizeOutfit(options.outfit);
    this.outfitKey = getOutfitBodyKey(this.outfit);
    this.vehicleKey = options.vehicle || null;

    // Monotonic swap tokens prevent stale async loads from overwriting newer selections
    this._tokens = { body: 0, head: 0, vehicle: 0 };
    this._loadedState = { body: false, head: false, vehicle: false };
    this._currentNodes = { body: null, head: null, vehicle: null };
  }

  /** Whether a slot currently has a loaded GLB mounted (useful for toggling procedural fallbacks). */
  hasLoaded(slotName) {
    return Boolean(this._loadedState[slotName]);
  }

  /** Recolour the outfit. Vehicle paint is authored independently in the vehicle GLBs. */
  setColourway(colourwayId) {
    const cw = getColourway(colourwayId);
    this.outfit.colourway = cw.id;
    applyColourwayToGroup(this.bodySlot, cw.id);
    applyColourwayToGroup(this.headSlot, cw.id);
  }

  /** Apply a full 4-slot modular outfit (head + top + bottom + feet + colourway) as one merged wear:body group. */
  async setOutfit(rawOutfit) {
    const next = normalizeOutfit(rawOutfit);
    const nextKey = getOutfitBodyKey(next);
    const alreadyMounted = this._currentNodes.body?.userData.outfitKey === nextKey;
    const token = ++this._tokens.body;
    this._tokens.head = token;

    this.outfit = next;
    this.outfitKey = nextKey;
    this.setColourway(next.colourway);

    // If only the colourway changed, instant pooled material swap — zero async reload needed!
    if (alreadyMounted) {
      return { bodyOk: true, headOk: true, outfit: { ...this.outfit } };
    }

    try {
      const mergedBuckets = await loadMergedOutfitBuckets(next, {
        wearablesBasePath: this.wearablesBasePath,
        headMountY: this.headMountY,
      });
      if (token !== this._tokens.body) {
        return { bodyOk: false, headOk: false, outfit: { ...this.outfit } };
      }
      const nextGroup = instantiateAssetGroup(mergedBuckets, this.outfit.colourway, 'wear:body');
      nextGroup.userData.outfitKey = nextKey;
      this._atomicSwap('body', this.bodySlot, nextGroup);
      // Head is merged directly into wear:body; mark head loaded so callers checking both slots stay happy
      this._loadedState.head = true;
      return { bodyOk: true, headOk: true, outfit: { ...this.outfit } };
    } catch (_) {
      return { bodyOk: false, headOk: false, outfit: { ...this.outfit } };
    }
  }

  /** Convenience single-slot setters (all route through merged wear:body swap). */
  async setHeadgear(headgearId) {
    const head = getHeadgear(headgearId);
    const res = await this.setOutfit({ ...this.outfit, head: head.id, headgear: head.id });
    return res.headOk;
  }

  async setTop(topId) {
    const top = getTop(topId);
    const res = await this.setOutfit({ ...this.outfit, top: top.id });
    return res.bodyOk;
  }

  async setBottom(bottomId) {
    const bottom = getBottom(bottomId);
    const res = await this.setOutfit({ ...this.outfit, bottom: bottom.id });
    return res.bodyOk;
  }

  async setFeet(feetId) {
    const feet = getFeet(feetId);
    const res = await this.setOutfit({ ...this.outfit, feet: feet.id });
    return res.bodyOk;
  }

  /** Legacy archetype setter — maps onto its modular top + bottom + feet pieces. */
  async setArchetype(archetypeId) {
    const arch = getArchetype(archetypeId);
    const res = await this.setOutfit({
      ...this.outfit,
      archetype: arch.id,
      top: arch.top,
      bottom: arch.bottom,
      feet: arch.feet,
    });
    return res.bodyOk;
  }

  /** Hitch-free async swap of the vehicle ('board' | 'ski' | 'bike' | 'wing' | 'wingsuit'). */
  async setVehicle(vehicleKey) {
    const file = this.vehicleFiles[vehicleKey];
    if (!file) return false;
    const token = ++this._tokens.vehicle;
    if (this._loadedState.vehicle && this.vehicleKey === vehicleKey) return true;
    const url = `${this.vehiclesBasePath}${file}`;

    try {
      const buckets = await loadMergedAssetBuckets(url);
      if (token !== this._tokens.vehicle) return false;
      const nextGroup = instantiateAssetGroup(buckets, VEHICLE_COLOURWAY, `Vehicle_${vehicleKey}`);
      this._atomicSwap('vehicle', this.vehicleSlot, nextGroup);
      this.vehicleKey = vehicleKey;
      return true;
    } catch (_) {
      return false;
    }
  }

  /** Atomically swap a slot's child group off-screen -> on-screen in a single frame. */
  _atomicSwap(slotKey, slotGroup, nextGroup) {
    const prev = this._currentNodes[slotKey];
    if (prev) {
      slotGroup.remove(prev);
    }
    slotGroup.add(nextGroup);
    this._currentNodes[slotKey] = nextGroup;
    this._loadedState[slotKey] = true;
  }

  /** Detach all mounted groups (shared geometries and pooled materials stay cached). */
  dispose() {
    this._tokens.body++;
    this._tokens.head++;
    this._tokens.vehicle++;
    for (const [key, slotGroup] of [
      ['body', this.bodySlot],
      ['head', this.headSlot],
      ['vehicle', this.vehicleSlot],
    ]) {
      if (this._currentNodes[key]) {
        slotGroup.remove(this._currentNodes[key]);
        this._currentNodes[key] = null;
      }
      this._loadedState[key] = false;
    }
  }
}
