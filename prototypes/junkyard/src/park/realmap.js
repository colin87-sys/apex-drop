// The real maps (maps built from an extracted spec): the Glacier, 540 INDY, Frozen Wood and THREE LINES. One data-driven path: this module picks the chosen map's
// terrain data and read; heightfield.js, the layout and the tools take everything map-specific from here, not from a map id test.
// Each map's heightfield module is its own chunk and only the chosen one is loaded (dynamic import, one await at load; the tile worker, named for the map, loads the same chunk
// from the HTTP cache); only the chosen one is decoded (lazily, on first read). Map 1 keeps reading the Glacier's frame as before (nothing reads its samples there).
import { MAP_ID } from './map.js';
import { loadBlobs } from './blob.js';

const LOAD = {
  glacier: () => import('./layout/glacier/data/heightfield.js'),
  indy540: () => import('./layout/indy540/data/heightfield.js'),
  frozenwood: () => import('./layout/frozenwood/data/heightfield.js'),
  threelines: () => import('./layout/threelines/data/heightfield.js'),
};
const CFG = {
  // the Glacier's read is BILINEAR (its spec was measured on it; heightfield.js)
  glacier: () => ({ INTERP: 'bilinear' }),
  // the other real maps read the collider's two triangles per cell, the diagonal found from the registration objects (spec terrain.meta: interp tri, diag a)
  indy540: (m) => ({ INTERP: m.HF.interp, DIAG: m.HF.diag }),
  frozenwood: (m) => ({ INTERP: m.HF.interp, DIAG: m.HF.diag }),
  // THREE LINES: the collider's triangles with a per-cell diagonal (a quarter-turned block reads the other diagonal)
  threelines: (m) => ({ INTERP: m.HF.interp, DIAG: m.HF.diag, MASK_B64: m.HF_DIAG_B64 }),
};
// the big data of a map is in text files next to its modules (blob.js), fetched here once for the chosen map (the page and the tile worker share the assets)
const BLOB_FILES = {
  frozenwood: {
    'fw.heightfield': new URL('./layout/frozenwood/data/heightfield.b64.txt', import.meta.url), 'fw.features': new URL('./layout/frozenwood/data/features.b64.txt', import.meta.url),
    'fw.meshes': new URL('./layout/frozenwood/data/meshes.json', import.meta.url), 'fw.trees': new URL('./layout/frozenwood/data/trees.json', import.meta.url),
  },
  threelines: {
    'tl.heightfield': new URL('./layout/threelines/data/heightfield.b64.txt', import.meta.url), 'tl.diag': new URL('./layout/threelines/data/diag.b64.txt', import.meta.url),
    'tl.features': new URL('./layout/threelines/data/features.b64.txt', import.meta.url), 'tl.meshes': new URL('./layout/threelines/data/meshes.json', import.meta.url),
    'tl.dress': new URL('./layout/threelines/data/dress.b64.txt', import.meta.url),
  },
};
await loadBlobs(BLOB_FILES[MAP_ID] || {});
const mod = LOAD[MAP_ID] ? await LOAD[MAP_ID]() : null;
// map 1: the Glacier's frame only (a few hundred bytes); its samples (2 MB) are never read there, so they are not loaded (an empty string: a read there would fail loudly, not return a height)
const GL = MAP_ID === 'glacier' ? mod : (MAP_ID === 'junkyard' ? { HF: (await import('./layout/glacier/data/frame.js')).HF, HF_B64: '' } : null);
/** The chosen real map's { HF, HF_B64, cfg }, or null on map 1. */
export const REAL = mod ? { HF: mod.HF, HF_B64: mod.HF_B64, cfg: CFG[MAP_ID](mod) } : null;
/** What heightfield.js reads: the chosen real map's data, the Glacier's on map 1 (its module-level constants need a frame; nothing reads it there). */
export const REAL_OR_DEFAULT = REAL || { HF: GL.HF, HF_B64: GL.HF_B64, cfg: CFG.glacier() };
