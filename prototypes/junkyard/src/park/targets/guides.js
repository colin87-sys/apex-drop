// The named gaps' guides (fun-research/TARGET_LAYER_PLAN.md v2, section 2.4), resolved for the chosen map. Pure: no
// three.js, no sim. src/render/targets.js draws them; tests/targets.test.mjs lints them.
//
// Every gap that lands at a place gets a landing mark (a ring of chevrons on the snow) and a flag by its lip:
//   reach (the target layer's form)  its own `mark`
//   past                             [kicker px, past + 3]
//   over                             [kicker px, the box's far side + 3]
//   onto                             the box's centre
// Rail-to-rail (`to`), `chain` and `through` gaps get none. The dashed guide line from the lip to the mark is drawn
// only where it is the jump's one trail: never on a kicker that carries a token arc (an object `scrap` with that
// `via`), and on a kicker with two marked gaps only for the first listed (one trail per jump, plan 2.3).
import { GAPS, KICKERS } from '../layout.js';
import { SOLIDS } from '../solids.js';
import { OBJECTS } from '../objects.js';

const KICKER_BY_ID = Object.fromEntries(KICKERS.map((k) => [k.id, k]));
const BOX_BY_ID = Object.fromEntries(SOLIDS.map((b) => [b.id, b]));

/** The landing mark [px, pz] of a gap by its form, or null (a rail, chain or ring gap). */
export function gapMark(g) {
  const k = KICKER_BY_ID[g.from];
  if (!k || g.chain || g.to || g.through) return null;
  if (g.reach !== undefined) return g.mark || null;
  if (g.past !== undefined) return [k.c[0], g.past + 3];
  const b = BOX_BY_ID[g.over || g.onto];
  if (!b) return null;
  if (g.over) return [k.c[0], b.pz1 + 3];
  return [(b.px0 + b.px1) / 2, (b.pz0 + b.pz1) / 2];
}

const ARC_KICKERS = new Set(OBJECTS.filter((o) => o.verb === 'scrap').map((o) => o.via));
/** The chosen map's token arcs (the Yard's world objects, another map's target layer): the finish card's count. */
export const ARC_COUNT = OBJECTS.filter((o) => o.verb === 'scrap').length;

/**
 * The guides: { id, label, from, lip: [px, pz], rot (radians, the kicker's heading: + toward +px), W (its width),
 * mark: [px, pz], dashes: true when the dashed line is drawn }.
 */
export const GAP_GUIDES = (() => {
  const out = [], dashed = new Set();
  for (const g of GAPS) {
    const mark = gapMark(g);
    if (!mark) continue;
    const k = KICKER_BY_ID[g.from];
    const dashes = !ARC_KICKERS.has(k.id) && !dashed.has(k.id);
    if (dashes) dashed.add(k.id);
    out.push({ id: g.id, label: g.label, from: k.id, lip: [k.c[0], k.c[1]], rot: ((k.rot || 0) * Math.PI) / 180, W: k.W || 6, mark, dashes });
  }
  return out;
})();
