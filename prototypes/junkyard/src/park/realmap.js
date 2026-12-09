// The real maps (maps built from an extracted spec): the Glacier, 540 INDY, Frozen Wood and THREE LINES. One data-driven path: this module picks the chosen map's
// terrain data and read; heightfield.js, the layout and the tools take everything map-specific from here, not from a map id test.
// Each map's heightfield module is its own chunk and only the chosen one is loaded (dynamic import, one await at load; the tile worker, named for the map, loads the same chunk
// from the HTTP cache); only the chosen one is decoded (lazily, on first read). Map 1 keeps reading the Glacier's frame as before (nothing reads its samples there).
import { MAP_ID, MAP_FAMILY } from './map.js';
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
import { BLOB_FILES, workerBlobs } from './blobFiles.js';
await loadBlobs(workerBlobs(BLOB_FILES[MAP_ID] || {}));
const mod = LOAD[MAP_FAMILY] ? await LOAD[MAP_FAMILY]() : null;
// a map cut from Three Lines (PEAK PARK, MAPLE & PETROV: layout/threelines/data/split.js) reads its own crop of the heightfield, with its own frame
const CUT = MAP_FAMILY === 'threelines' && MAP_ID !== 'threelines' ? (await import('./layout/threelines/data/split.js')).SPLIT_MAP : null;
// map 1: the Glacier's frame only (a few hundred bytes); its samples (2 MB) are never read there, so they are not loaded (an empty string: a read there would fail loudly, not return a height)
const GL = MAP_ID === 'glacier' ? mod : (MAP_ID === 'junkyard' ? { HF: (await import('./layout/glacier/data/frame.js')).HF, HF_B64: '' } : null);
/** The chosen real map's { HF, HF_B64, cfg }, or null on map 1. */
export const REAL = mod ? { HF: CUT ? CUT.HF : mod.HF, HF_B64: mod.HF_B64, cfg: CFG[MAP_FAMILY](mod) } : null;
/** What heightfield.js reads: the chosen real map's data, the Glacier's on map 1 (its module-level constants need a frame; nothing reads it there). */
export const REAL_OR_DEFAULT = REAL || { HF: GL.HF, HF_B64: GL.HF_B64, cfg: CFG.glacier() };
