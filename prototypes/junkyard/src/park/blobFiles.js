// The chosen map's big text files (blob.js), listed once: realmap.js and blobsReady.js both preload them.
// the big data of a map is in text files next to its modules (blob.js), fetched here once for the chosen map (the page and the tile worker share the assets)
import { IN_TILE_WORKER } from './map.js';
/** The files the snow tile worker fetches: all but a map's render-only scenery dressing ('tl.dress'). */
export const workerBlobs = (files) => (IN_TILE_WORKER ? Object.fromEntries(Object.entries(files).filter(([k]) => !/\.dress$/.test(k))) : files);
export const BLOB_FILES = {
  frozenwood: {
    'fw.heightfield': new URL('./layout/frozenwood/data/heightfield.b64.txt', import.meta.url), 'fw.features': new URL('./layout/frozenwood/data/features.b64.txt', import.meta.url),
    'fw.meshes': new URL('./layout/frozenwood/data/meshes.json', import.meta.url), 'fw.trees': new URL('./layout/frozenwood/data/trees.json', import.meta.url),
  },
  threelines: {
    'tl.heightfield': new URL('./layout/threelines/data/heightfield.b64.txt', import.meta.url), 'tl.diag': new URL('./layout/threelines/data/diag.b64.txt', import.meta.url),
    'tl.features': new URL('./layout/threelines/data/features.b64.txt', import.meta.url), 'tl.meshes': new URL('./layout/threelines/data/meshes.json', import.meta.url),
    'tl.dress': new URL('./layout/threelines/data/dress.b64.txt', import.meta.url), 'tl.surface': new URL('./layout/threelines/data/surface.b64.txt', import.meta.url),
  },
  // THREE LINES cut in two (tools/threelines/split.mjs): each map fetches only its own files, under the same keys
  peakpark: {
    'tl.heightfield': new URL('./layout/threelines/data/peakpark/heightfield.b64.txt', import.meta.url), 'tl.diag': new URL('./layout/threelines/data/peakpark/diag.b64.txt', import.meta.url),
    'tl.features': new URL('./layout/threelines/data/peakpark/features.b64.txt', import.meta.url), 'tl.meshes': new URL('./layout/threelines/data/peakpark/meshes.json', import.meta.url),
    'tl.dress': new URL('./layout/threelines/data/peakpark/dress.b64.txt', import.meta.url), 'tl.surface': new URL('./layout/threelines/data/surface.b64.txt', import.meta.url), // (the surface map is in world metres: shared)
  },
  maplepetrov: {
    'tl.heightfield': new URL('./layout/threelines/data/maplepetrov/heightfield.b64.txt', import.meta.url), 'tl.diag': new URL('./layout/threelines/data/maplepetrov/diag.b64.txt', import.meta.url),
    'tl.features': new URL('./layout/threelines/data/maplepetrov/features.b64.txt', import.meta.url), 'tl.meshes': new URL('./layout/threelines/data/maplepetrov/meshes.json', import.meta.url),
    'tl.dress': new URL('./layout/threelines/data/maplepetrov/dress.b64.txt', import.meta.url), 'tl.surface': new URL('./layout/threelines/data/surface.b64.txt', import.meta.url), // (the surface map is in world metres: shared)
  },
};
