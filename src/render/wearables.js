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
]);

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
 * Returns one cached map of the 7 standardized MeshStandardMaterials per colourway ID,
 * so 32+ players wearing the same colourway share the exact same GPU material instances (0 extra materials).
 */
export function getColourwayMaterials(colourwayId) {
  const cw = getColourway(colourwayId);
  const key = cw.id;
  const cached = _colourwayMaterialPool.get(key);
  if (cached) return cached;

  const mats = {
    mat_primary: new THREE.MeshStandardMaterial({
      name: `${key}:mat_primary`,
      color: new THREE.Color(cw.primary),
      roughness: 0.58,
      metalness: 0.08,
    }),
    mat_secondary: new THREE.MeshStandardMaterial({
      name: `${key}:mat_secondary`,
      color: new THREE.Color(cw.secondary),
      roughness: 0.65,
      metalness: 0.08,
    }),
    mat_accent: new THREE.MeshStandardMaterial({
      name: `${key}:mat_accent`,
      color: new THREE.Color(cw.accent),
      roughness: 0.42,
      metalness: 0.12,
    }),
    mat_dark: new THREE.MeshStandardMaterial({
      name: `${key}:mat_dark`,
      color: new THREE.Color('#141820'),
      roughness: 0.68,
      metalness: 0.08,
    }),
    mat_emissive: new THREE.MeshStandardMaterial({
      name: `${key}:mat_emissive`,
      color: new THREE.Color(cw.emissive),
      emissive: new THREE.Color(cw.emissive),
      emissiveIntensity: 1.85,
      roughness: 0.18,
      metalness: 0.0,
    }),
    mat_metal: new THREE.MeshStandardMaterial({
      name: `${key}:mat_metal`,
      color: new THREE.Color(cw.metal),
      roughness: 0.22,
      metalness: 0.90,
    }),
    mat_white: new THREE.MeshStandardMaterial({
      name: `${key}:mat_white`,
      color: new THREE.Color('#f4f7fb'),
      roughness: 0.48,
      metalness: 0.05,
    }),
  };

  _colourwayMaterialPool.set(key, mats);
  return mats;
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
      const g = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
      g.applyMatrix4(relMat);
      if (!g.getAttribute('normal')) {
        g.computeVertexNormals();
      }
      // Strip optional attributes that might not match across sub-meshes before merging
      for (const attrName of Object.keys(g.attributes)) {
        if (attrName !== 'position' && attrName !== 'normal') {
          g.deleteAttribute(attrName);
        }
      }
      if (!slotGeos.has(slot)) slotGeos.set(slot, []);
      slotGeos.get(slot).push(g);
    };

    if (Array.isArray(node.material) && geom.groups && geom.groups.length > 0) {
      // Split multi-material BufferGeometry by group so each material slot merges cleanly
      const nonIndexed = geom.index ? geom.toNonIndexed() : geom;
      const posAttr = nonIndexed.getAttribute('position');
      const normAttr = nonIndexed.getAttribute('normal');
      for (const grp of geom.groups) {
        const sub = new THREE.BufferGeometry();
        const start = grp.start;
        const count = grp.count;
        const end = start + count;
        sub.setAttribute('position', new THREE.BufferAttribute(posAttr.array.slice(start * 3, end * 3), 3));
        if (normAttr) {
          sub.setAttribute('normal', new THREE.BufferAttribute(normAttr.array.slice(start * 3, end * 3), 3));
        }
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
      const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
      if (offsetY !== 0) {
        g.translate(0, offsetY, 0);
      }
      if (!g.getAttribute('normal')) {
        g.computeVertexNormals();
      }
      for (const attrName of Object.keys(g.attributes)) {
        if (attrName !== 'position' && attrName !== 'normal') {
          g.deleteAttribute(attrName);
        }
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
    const file = VEHICLE_FILE_MAP[vehicleKey];
    if (!file) return false;
    const token = ++this._tokens.vehicle;
    if (this._loadedState.vehicle && this.vehicleKey === vehicleKey) return true;
    const url = `${this.vehiclesBasePath}${file}`;

    try {
      const buckets = await loadMergedAssetBuckets(url);
      if (token !== this._tokens.vehicle) return false;
      const nextGroup = instantiateAssetGroup(buckets, null, `Vehicle_${vehicleKey}`);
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
