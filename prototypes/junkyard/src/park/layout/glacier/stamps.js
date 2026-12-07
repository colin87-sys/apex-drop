// S7 dense (backcountry flow): the invented snow shapes as height patches (E2, src/park/heightPatch.js). A record of data/stamps.real.js (tools/glacier/bc-stamps.mjs) becomes a patch whose top is the
// bare terrain (hfAt) plus the stamp's own height h(s, t) (stampShapes.js), on 0.25 m cells (0.5 m for the soft pillows and whoops). Cells with no added height are NaN: they add nothing and the
// patch's own edge fades to zero, so the snow is smooth across it. Pure; map frame. Built once, only when the glacier asks for them (layout/glacier/index.js, GLACIER.BC_STAMPS).
import { makePatch } from '../../heightPatch.js';
import { hfAt } from '../../heightfield.js';
import { shapeOf, frameOf } from './stampShapes.js';

export const STAMP_REASON = 'invented: not in the real map';
export const stampManifestRow = (r) => ({ id: r.id, cls: 'NAT', kind: r.kind, grade: 'NOT AVAILABLE', specGrade: 'NOT AVAILABLE', approx: true, reason: STAMP_REASON, status: 'built', as: 'height patch', ref: r.id, notes: `${r.kind}, ${r.hits.length} hit(s)` });

/** The height patch of one stamp record. */
export function stampPatch(rec) {
  const S = shapeOf(rec), f = frameOf(rec), cell = rec.kind === 'pillow' || rec.kind === 'whoops' ? 0.5 : 0.25;
  const pad = S.pad || 0;
  const s0 = Math.floor((S.s0 - pad) / cell) * cell, s1 = Math.ceil((S.s1 + pad) / cell) * cell, t0 = Math.floor(S.t0 / cell) * cell, t1 = Math.ceil(S.t1 / cell) * cell;
  const ns = Math.round((s1 - s0) / cell), nt = Math.round((t1 - t0) / cell), y = new Float32Array(ns * nt);
  for (let i = 0; i < ns; i++) for (let j = 0; j < nt; j++) {
    const s = s0 + (i + 0.5) * cell, t = t0 + (j + 0.5) * cell, h = S.h(s, t);
    if (h < 0.002) { y[i * nt + j] = NaN; continue; }
    y[i * nt + j] = hfAt(rec.c[0] + s * f.fx + t * f.lx, rec.c[1] + s * f.fz + t * f.lz) + h;
  }
  return makePatch({ id: rec.id, ox: rec.c[0], oz: rec.c[1], fx: f.fx, fz: f.fz, lx: f.lx, lz: f.lz, s0, t0, ds: cell, dt: cell, ns, nt, y });
}
