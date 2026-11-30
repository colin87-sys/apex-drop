// APEX DROP — longitudinal mountain profile (plans/course-redesign, section 7.3).
//
// The fall line of each biome is built from "pieces": stretches where the grade (dy/ds, negative
// downhill) either holds or changes linearly. Grade is continuous and piecewise linear, so the
// elevation is C1-continuous and piecewise quadratic: closed-form, allocation-free to evaluate.
// Flex pieces (cruise, benches, run-outs) share one grade that is solved so each biome drops
// exactly its designed height, which keeps biome boundaries at fixed, seed-independent heights.

/**
 * PieceBuilder collects pieces for one biome. Grades are given as {flex: k, off} where the
 * actual grade = k * gFlex + off (k is 0 or 1). A 'blend' piece interpolates between the end
 * grade of the previous piece and the start grade of the next one.
 */
const MIN_FLEX_FALL = 0.045;

export class PieceBuilder {
  constructor(startGrade, endGrade) {
    this.pieces = [];
    this.startGrade = startGrade;
    this.endGrade = endGrade;
    this.len = 0;
  }

  /** Constant grade. `flex` true makes it follow the solved biome grade plus `off`. */
  hold(len, off, flex = false) {
    if (len <= 0.01) return this;
    this.pieces.push({ type: 'hold', len, g0: { k: flex ? 1 : 0, off }, g1: { k: flex ? 1 : 0, off } });
    this.len += len;
    return this;
  }

  /** Grade ramps linearly from a to b (each {k, off}). */
  ramp(len, a, b) {
    if (len <= 0.01) return this;
    this.pieces.push({ type: 'ramp', len, g0: a, g1: b });
    this.len += len;
    return this;
  }

  /** Smooth transition from whatever precedes to whatever follows. */
  blend(len) {
    if (len <= 0.01) return this;
    this.pieces.push({ type: 'blend', len });
    this.len += len;
    return this;
  }

  /** Resolve to knots (s, grade) for a given flex grade. */
  _knots(gFlex, s0) {
    const ks = [s0];
    const kg = [this.startGrade];
    let s = s0;
    const P = this.pieces;
    // Flex-relative grades never tilt uphill or flat: keep at least MIN_FLEX_FALL of fall
    const val = (g) => (g.k ? Math.min(-MIN_FLEX_FALL, gFlex + g.off) : g.off);
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      if (p.type === 'blend') {
        // Target = start grade of the next non-blend piece, or the biome end grade
        let next = this.endGrade;
        for (let j = i + 1; j < P.length; j++) {
          if (P[j].type !== 'blend') {
            next = val(P[j].g0);
            break;
          }
        }
        s += p.len;
        ks.push(s);
        kg.push(next);
      } else {
        const a = val(p.g0);
        const b = val(p.g1);
        // A jump in grade between pieces is not allowed: eat a smooth blend out of the piece,
        // long enough (~200 m per unit of grade change) that it never reads as a knuckle
        const dg = Math.abs(a - kg[kg.length - 1]);
        if (dg > 1e-9) {
          const mb = Math.min(p.len * 0.5, Math.max(0.5, dg * 200));
          s += mb;
          ks.push(s);
          kg.push(a);
          s += p.len - mb;
        } else {
          s += p.len;
        }
        ks.push(s);
        kg.push(b);
      }
    }
    // End at the biome end grade
    // Builders always finish with a blend; if not, bend the last piece to the end grade
    kg[kg.length - 1] = this.endGrade;
    return { ks, kg };
  }

  static _drop(ks, kg) {
    let d = 0;
    for (let i = 1; i < ks.length; i++) d += ((kg[i] + kg[i - 1]) / 2) * (ks[i] - ks[i - 1]);
    return d;
  }

  /**
   * Solve gFlex so the biome's total elevation change equals `targetDrop` (negative). The drop is
   * monotonic in gFlex, so a fixed-count bisection is exact, robust to the fall clamp and
   * deterministic. `reachable` is false when the fixed pieces alone already drop more than the
   * target (the planner treats that as a design error).
   */
  solve(s0, targetDrop, gMin = -0.75, gMax = -0.02) {
    const dropAt = (g) => {
      const k = this._knots(g, s0);
      return PieceBuilder._drop(k.ks, k.kg);
    };
    let lo = gMin; // steepest: most negative drop
    let hi = gMax; // flattest
    for (let i = 0; i < 48; i++) {
      const m = (lo + hi) / 2;
      if (dropAt(m) < targetDrop) lo = m;
      else hi = m;
    }
    const g = (lo + hi) / 2;
    const out = this._knots(g, s0);
    out.gFlex = g;
    out.drop = PieceBuilder._drop(out.ks, out.kg);
    out.reachable = Math.abs(out.drop - targetDrop) < 0.01;
    return out;
  }

  /** Elevation change with every flex piece at its flattest (the most a biome can hold back). */
  minDrop(s0) {
    const k = this._knots(-MIN_FLEX_FALL, s0);
    return PieceBuilder._drop(k.ks, k.kg);
  }
}

/**
 * Evaluates a profile given as knots (strictly increasing s, grade at each knot) and the
 * elevation at the first knot. Bucketed index for O(1) lookup.
 */
export class Profile {
  constructor(ks, kg, y0, bucket = 8) {
    const n = ks.length;
    this.n = n;
    this.ks = Float64Array.from(ks);
    this.kg = Float64Array.from(kg);
    this.ky = new Float64Array(n);
    this.ky[0] = y0;
    for (let i = 1; i < n; i++) {
      this.ky[i] = this.ky[i - 1] + ((kg[i] + kg[i - 1]) / 2) * (ks[i] - ks[i - 1]);
    }
    this.s0 = ks[0];
    this.s1 = ks[n - 1];
    this.bucket = bucket;
    const nb = Math.ceil((this.s1 - this.s0) / bucket) + 1;
    this.index = new Int32Array(nb);
    let k = 0;
    for (let b = 0; b < nb; b++) {
      const s = this.s0 + b * bucket;
      while (k < n - 2 && this.ks[k + 1] <= s) k++;
      this.index[b] = k;
    }
  }

  _seg(s) {
    if (s <= this.s0) return 0;
    if (s >= this.s1) return this.n - 2;
    let k = this.index[((s - this.s0) / this.bucket) | 0];
    while (k < this.n - 2 && this.ks[k + 1] <= s) k++;
    return k;
  }

  y(s) {
    if (s <= this.s0) return this.ky[0] + this.kg[0] * (s - this.s0);
    if (s >= this.s1) return this.ky[this.n - 1] + this.kg[this.n - 1] * (s - this.s1);
    const k = this._seg(s);
    const d = s - this.ks[k];
    const L = this.ks[k + 1] - this.ks[k];
    const g0 = this.kg[k];
    const c = L > 0 ? (this.kg[k + 1] - g0) / L : 0;
    return this.ky[k] + g0 * d + 0.5 * c * d * d;
  }

  grade(s) {
    if (s <= this.s0) return this.kg[0];
    if (s >= this.s1) return this.kg[this.n - 1];
    const k = this._seg(s);
    const L = this.ks[k + 1] - this.ks[k];
    const t = L > 0 ? (s - this.ks[k]) / L : 0;
    return this.kg[k] + (this.kg[k + 1] - this.kg[k]) * t;
  }

  /** d(grade)/ds: negative = convex (crest, knuckle), positive = concave (landing transition). */
  curvature(s) {
    if (s <= this.s0 || s >= this.s1) return 0;
    const k = this._seg(s);
    const L = this.ks[k + 1] - this.ks[k];
    return L > 0 ? (this.kg[k + 1] - this.kg[k]) / L : 0;
  }
}
