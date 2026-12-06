// The real maps (maps built from an extracted spec): the Glacier and 540 INDY. One data-driven path: this module picks the chosen map's
// terrain data and read; heightfield.js, the layout and the tools take everything map-specific from here, not from a map id test.
// Both maps' heightfield modules are imported statically (the existing pattern); only the chosen one is decoded (lazily, on first read).
import { MAP_ID } from './map.js';
import * as GL from './layout/glacier/data/heightfield.js';
import * as IN from './layout/indy540/data/heightfield.js';

const TABLE = {
  // the Glacier's read is BILINEAR (its spec was measured on it; heightfield.js)
  glacier: { HF: GL.HF, HF_B64: GL.HF_B64, cfg: { INTERP: 'bilinear' } },
  // 540 INDY reads the collider's two triangles per cell, the diagonal found from the registration objects (spec terrain.meta: interp tri, diag a)
  indy540: { HF: IN.HF, HF_B64: IN.HF_B64, cfg: { INTERP: IN.HF.interp, DIAG: IN.HF.diag } },
};
/** The chosen real map's { HF, HF_B64, cfg }, or null on map 1. */
export const REAL = TABLE[MAP_ID] || null;
/** What heightfield.js reads: the chosen real map's data, the Glacier's on map 1 (its module-level constants need a frame; nothing reads it there). */
export const REAL_OR_DEFAULT = REAL || TABLE.glacier;
