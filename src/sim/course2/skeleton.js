// APEX DROP — Course 2 skeleton solve (plans/terrain-course/PLAN.md, section 6.4).
//
// Terrain first: a ground biome is a staircase of slots (B bench, F face, D launch deck, P landing
// pitch, K carry) joined by grade transitions (convex roll-overs, concave compressions) and a 30 m
// blend at each edge. Bench and face lengths are scaled by (lb, lf), solved in closed form so the
// biome is exactly its length and exactly its drop. Total length and drop are linear in (lb, lf).

import { C2 } from './tuning.js';
import { BOUNDARY_GRADE } from '../grammar.js';

/** Grade of a slot class in a biome. */
export function slotGrade(biomeId, cls) {
  const G = C2.GRADE[biomeId] || C2.GRADE.alpine;
  if (cls === 'B') return G.B;
  if (cls === 'F') return G.F;
  if (cls === 'P') return G.P;
  return cls === 'K' ? C2.CARRY_GRADE : C2.DECK_GRADE;
}

/** Length of the grade transition from a to b. */
export function transitionLen(biomeId, a, b, k = 1) {
  const dg = Math.abs(a - b);
  if (dg < 1e-9) return 0;
  // Roll-overs soften with the square of the speed scale, so a faster lap never launches off a crest (R6)
  const kap = b < a ? (C2.KAPPA_ROLL[biomeId] ?? 0.006) / (k * k) : C2.KAPPA_COMP;
  return dg / kap;
}

/**
 * Pieces for scales (lb, lf): [{ kind: 'blend'|'trans'|'slot', cls?, idx?, len, g0, g1 }].
 * Slot lengths: L * lb for benches, L * lf for faces, L for D, P and K.
 */
export function skeletonPieces(biomeId, slots, lb, lf, k = 1) {
  const out = [];
  const E = C2.EDGE_BLEND;
  let prev = null;
  for (let i = 0; i < slots.length; i++) {
    const [cls, L] = slots[i];
    const gS = slotGrade(biomeId, cls);
    if (prev === null) out.push({ kind: 'blend', len: E, g0: BOUNDARY_GRADE, g1: gS });
    else {
      const tl = transitionLen(biomeId, prev, gS, k);
      if (tl > 0) out.push({ kind: 'trans', len: tl, g0: prev, g1: gS, convex: gS < prev });
    }
    // Deck, pitch and carry carry the big air: they stretch with the speed scale k (a faster biome
    // or lap flies further), and the benches and faces give up the length
    const len = L * (cls === 'B' ? lb : cls === 'F' ? lf : k);
    out.push({ kind: 'slot', cls, idx: i, len, g0: gS, g1: gS });
    prev = gS;
  }
  out.push({ kind: 'blend', len: E, g0: prev, g1: BOUNDARY_GRADE });
  return out;
}

function totals(pieces) {
  let len = 0;
  let drop = 0;
  for (const p of pieces) {
    len += p.len;
    drop += p.len * (p.g0 + p.g1) / 2;
  }
  return { len, drop };
}

/**
 * Solve (lb, lf) so the biome is `len` long and drops `drop` (negative). Returns null when the
 * scales leave SCALE_RANGE. Positions are local (0 = biome start).
 */
export function solveSkeleton(biomeId, slots, len, drop, k = 1) {
  const t00 = totals(skeletonPieces(biomeId, slots, 0, 0, k));
  const t10 = totals(skeletonPieces(biomeId, slots, 1, 0, k));
  const t01 = totals(skeletonPieces(biomeId, slots, 0, 1, k));
  const a11 = t10.len - t00.len;
  const a12 = t01.len - t00.len;
  const a21 = t10.drop - t00.drop;
  const a22 = t01.drop - t00.drop;
  const r1 = len - t00.len;
  const r2 = drop - t00.drop;
  const det = a11 * a22 - a12 * a21;
  if (Math.abs(det) < 1e-9) return null;
  const lb = (r1 * a22 - a12 * r2) / det;
  const lf = (a11 * r2 - a21 * r1) / det;
  const [lo, hi] = C2.SCALE_RANGE;
  if (!(lb >= lo && lb <= hi && lf >= lo && lf <= hi)) return { ok: false, lb, lf };
  const pieces = skeletonPieces(biomeId, slots, lb, lf, k);
  let s = 0;
  const slotsAt = [];
  for (const p of pieces) {
    p.s0 = s;
    s += p.len;
    p.s1 = s;
    if (p.kind === 'slot') slotsAt[p.idx] = p;
  }
  return { ok: true, lb, lf, k, pieces, slots: slotsAt, len: s, drop: totals(pieces).drop };
}
