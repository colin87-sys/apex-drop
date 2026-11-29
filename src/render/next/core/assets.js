// APEX DROP next — asset manifests, loading and readiness.
//
// Every async load in the next backend goes through track() so the shot harness can wait for
// whenReady() before capturing. Per-biome manifests list the GLB / texture files under
// public/assets/env/<biome>/; loadManifest() fetches one and returns a map by key. Use the base
// URL helper so the build works under the GitHub Pages sub-path.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

let pending = 0;
let waiters = [];

export function track(promise) {
  pending++;
  const done = () => {
    pending--;
    if (pending === 0) {
      const w = waiters;
      waiters = [];
      w.forEach((fn) => fn());
    }
  };
  promise.then(done, (err) => {
    console.error('[next/assets] load failed', err);
    done();
  });
  return promise;
}

export function whenAssetsReady() {
  if (pending === 0) return Promise.resolve();
  return new Promise((r) => waiters.push(r));
}

export function assetUrl(path) {
  const base = (import.meta.env && import.meta.env.BASE_URL) || '/';
  return base.replace(/\/$/, '') + '/' + path.replace(/^\//, '');
}

const gltfLoader = new GLTFLoader();
const texLoader = new THREE.TextureLoader();
const cache = new Map();

export function loadGLB(path) {
  if (!cache.has(path)) cache.set(path, track(gltfLoader.loadAsync(assetUrl(path))));
  return cache.get(path);
}

export function loadTexture(path, { srgb = true, repeat = true } = {}) {
  const key = `${path}|${srgb}|${repeat}`;
  if (!cache.has(key)) {
    cache.set(
      key,
      track(
        texLoader.loadAsync(assetUrl(path)).then((t) => {
          if (srgb) t.colorSpace = THREE.SRGBColorSpace;
          if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.anisotropy = 4;
          return t;
        })
      )
    );
  }
  return cache.get(key);
}

/** Load public/assets/env/<biome>/manifest.json if present ({ key: "file.glb", ... }). */
export async function loadManifest(biome) {
  try {
    const res = await track(fetch(assetUrl(`assets/env/${biome}/manifest.json`)));
    if (!res.ok) return {};
    return await res.json();
  } catch (_) {
    return {};
  }
}
