// APEX DROP next — asset manifests, loading, readiness, per-biome streaming and sliced jobs.
//
// Every async load in the next backend goes through track() so the shot harness can wait for
// whenReady() before capturing. Per-biome manifests list the GLB / texture files under
// public/assets/env/<biome>/; loadManifest() fetches one and returns a map by key. Use the base
// URL helper so the build works under the GitHub Pages sub-path.
//
// Streaming (WS11). Per-biome assets are never fetched up front. A system registers a loader with
// onBiomeAssets(fn); fn(biomeId) runs the first time that biome is wanted. backend.js wants the
// current and the next biome every frame (wantBiomes), so the first playable frame fetches two
// biomes and each later one is requested a whole biome (~840 m) before it is needed. Heavy CPU
// work after a download (decode, geometry build, texture upload) goes through sliceJob(): a
// generator that yields between small steps, run by runJobs(budgetMs) once per frame under a
// time budget, so a biome streaming in never blocks the main thread for long. settle() (shot
// staging) runs every queued job to completion and waits for the network.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

let pending = 0;
let waiters = [];
let progress = [];

function notifyProgress() {
  if (!progress.length) return;
  const p = progress;
  progress = [];
  p.forEach((fn) => fn());
}

export function pendingAssets() {
  return pending;
}

export function track(promise) {
  pending++;
  const done = () => {
    pending--;
    notifyProgress();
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

/**
 * Load a texture. bitmap: decode off the main thread (createImageBitmap via ImageBitmapLoader)
 * so the first upload does not decode synchronously on the main thread; same pixels and
 * orientation as the plain loader (flipped at decode, straight alpha, no colour conversion).
 */
export function loadTexture(path, { srgb = true, repeat = true, bitmap = false } = {}) {
  const key = `${path}|${srgb}|${repeat}|${bitmap}`;
  if (!cache.has(key)) {
    const canBitmap = bitmap && typeof createImageBitmap !== 'undefined';
    const load = canBitmap
      ? bitmapLoader().loadAsync(assetUrl(path)).then((img) => {
          const t = new THREE.Texture(img);
          t.flipY = false; // flipped by createImageBitmap
          t.needsUpdate = true;
          return t;
        })
      : texLoader.loadAsync(assetUrl(path));
    cache.set(
      key,
      track(
        load.then((t) => {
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

let _bitmapLoader = null;
function bitmapLoader() {
  if (!_bitmapLoader) {
    _bitmapLoader = new THREE.ImageBitmapLoader();
    _bitmapLoader.setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  }
  return _bitmapLoader;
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

// ---------------------------------------------------------------------------------------------
// Per-biome streaming

const biomeLoaders = [];
const requestedBiomes = new Set();
const loadedBiomes = new Set();

/** Register fn(biomeId) -> Promise|void, called once per biome when it is first wanted. */
export function onBiomeAssets(fn) {
  biomeLoaders.push(fn);
  for (const id of requestedBiomes) fn(id);
}

/** Want these biomes' assets (idempotent, cheap: call every frame). */
export function wantBiomes(a, b) {
  if (a && !requestedBiomes.has(a)) requestBiome(a);
  if (b && !requestedBiomes.has(b)) requestBiome(b);
}

function requestBiome(id) {
  requestedBiomes.add(id);
  if (typeof performance !== 'undefined' && performance.mark) performance.mark(`apex:biome-request:${id}`);
  const all = [];
  for (const fn of biomeLoaders) {
    const r = fn(id);
    if (r && typeof r.then === 'function') all.push(r);
  }
  track(Promise.all(all)).then(() => {
    loadedBiomes.add(id);
    if (typeof performance !== 'undefined' && performance.mark) performance.mark(`apex:biome-loaded:${id}`);
  });
}

export function biomeStreamState() {
  return { requested: [...requestedBiomes], loaded: [...loadedBiomes] };
}

// ---------------------------------------------------------------------------------------------
// Sliced main-thread jobs

const jobs = [];
export const jobStats = { frames: 0, maxFrameMs: 0, maxStepMs: 0, maxStepName: '', steps: 0, slow: [] };
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/**
 * Queue a generator of small steps (each should stay well under ~2 ms). Resolves with the
 * generator's return value. Tracked, so whenAssetsReady()/settle() wait for it.
 */
export function sliceJob(name, gen) {
  let resolve;
  let reject;
  const p = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  jobs.push({ name, gen, resolve, reject });
  notifyProgress();
  return track(p);
}

function stepJob(job) {
  const t0 = now();
  let r;
  try {
    r = job.gen.next();
  } catch (err) {
    jobs.splice(jobs.indexOf(job), 1);
    job.reject(err);
    return now() - t0;
  }
  const ms = now() - t0;
  jobStats.steps++;
  if (ms > jobStats.maxStepMs) {
    jobStats.maxStepMs = ms;
    jobStats.maxStepName = job.name;
  }
  if (ms > 2 && jobStats.slow.length < 64) jobStats.slow.push({ name: job.name, ms: +ms.toFixed(2) });
  if (r.done) {
    jobs.splice(jobs.indexOf(job), 1);
    job.resolve(r.value);
  }
  return ms;
}

/** Run queued jobs for at most budgetMs (always at least one step when any is queued). */
export function runJobs(budgetMs = 2) {
  if (!jobs.length) return 0;
  const t0 = now();
  do {
    stepJob(jobs[0]);
  } while (jobs.length && now() - t0 < budgetMs);
  const ms = now() - t0;
  jobStats.frames++;
  if (ms > jobStats.maxFrameMs) jobStats.maxFrameMs = ms;
  return ms;
}

export function queuedJobs() {
  return jobs.length;
}

/** Run every job to completion and wait for the network (shot staging, never during play). */
export async function settle(maxMs = 60000) {
  const t0 = now();
  for (;;) {
    while (jobs.length) stepJob(jobs[0]);
    if (pending === 0) return;
    if (now() - t0 > maxMs) return;
    await new Promise((r) => {
      progress.push(r);
      setTimeout(r, 50);
    });
  }
}
