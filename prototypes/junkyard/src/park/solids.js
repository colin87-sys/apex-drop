// Solid boxes the rider can stand on (containers, bus, funbox, dock) and the stairs. Pure: no three.js.
// Each solid has a level top (see terrain.boxTop) and four walls; the box-side rule (step 4) reads `walls`.
import { BOXES, STAIRS } from './layout.js';
import { boxTop, boxBounds, baseAt, solidTopAt } from './terrain.js';

export const SOLIDS = BOXES.map((b) => {
  const r = boxBounds(b);
  const top = boxTop(b);
  return {
    id: b.id, kind: b.kind, name: b.name, ...r, top,
    // the lowest snow under the box, for drawing walls down into the snow
    bottom: Math.min(baseAt(r.px0, r.pz1), baseAt(r.px1, r.pz1), baseAt(b.c[0], r.pz1)) - 0.3,
    roofRide: !!b.roofRide,
  };
});

export const STAIR_SOLIDS = STAIRS.map((s) => ({
  id: s.id, kind: 'stairs', px0: s.px0, px1: s.px1, pz0: s.pz0, pz1: s.pz1, steps: s.steps,
  topY: boxTop(s.from), bottomY: baseAt((s.px0 + s.px1) / 2, s.pz1),
}));

/** The solid (box or stairs) whose top is under a point, or null. */
export function solidAt(px, pz) {
  for (const s of SOLIDS) if (px >= s.px0 && px <= s.px1 && pz >= s.pz0 && pz <= s.pz1) return s;
  for (const s of STAIR_SOLIDS) if (px >= s.px0 && px <= s.px1 && pz >= s.pz0 && pz <= s.pz1) return s;
  return null;
}

export { solidTopAt };
