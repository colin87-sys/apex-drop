// The paint rules (junkyard-proto/v2-look/FABLE-RIDER-AND-TRAIL-LOOK-PLAN.md, section 2.2; stage L1). Pure: no
// three.js, no DOM, no allocation per step. The rider's and the score's state go in, stamp records come out through
// `sink(kind, z0, x0, z1, x1, hw, a, b, slot)`, in park coordinates (pz down the hill, px across it):
//
//   GROOVE  a segment of the board's groove (R channel): a, b the depth on the left and right edge
//   SEG     a paint segment (G, B): field 1 - |across| times the peak a; b the half width's factor at the far end
//           (1 a band, under 1 a tapering spoke)
//   DOT     a round stamp (G, B) at (z0, x0): radius hw, field 1 - r / hw times the peak a
//   TRENCH  PEAK PARK AAA deep snow (PLAN.md 2.8): a segment of the powder trench (A only): a the depth (sink / maxSink, 0..1), soft across
//   CRATER  a powder landing's round dent (A only) at (z0, x0): radius hw, depth a
//
// The trench rides on the groove: a TRENCH record goes out with each GROOVE record while the drawn sink (S.trench, riderFrame.js's out.deep) is over
// 0, over the same segment, and a powder landing's CRATER with the next GROOVE; so a frame stamps the ground map exactly when it did before (no new
// passes) and A never touches R, G or B (the stamp blends with MAX, the trench writes 0 there). Contract for the snow shader (WP2): A = trench depth,
// 0..1 of tables/deep.js maxSink (0.42 m), its across profile smooth (0 at the edge, A at the centre line).
//
// A peak of PAINT.INK_ONLY stays under the body threshold, so the stamp shows as ink only (a sketchy landing's skid).
// Slots: 0 primary, 1 secondary, 2 accent, 3 the zone. Splat shapes come from a hash of the landing's position, never
// Math.random(), so a fast-forward and a replay paint the same picture.
import { PAINT, HITFX } from '../config.js';
import { DEEP } from './peak/tables/deep.js';

export const STAMP = { GROOVE: 0, SEG: 1, DOT: 2, TRENCH: 3, CRATER: 4 };

/** A deterministic 0..1 hash of a position and an index. */
export function hash01(px, pz, i) {
  const s = Math.sin(px * 12.9898 + pz * 78.233 + i * 37.719) * 43758.5453;
  return s - Math.floor(s);
}

/** The line's heat: 0 with no multiplier to 1 at x8, and 1 while FLOW is on. */
export const heatOf = (shownMul, flowOn) => (flowOn ? 1 : Math.max(0, Math.min(1, (shownMul - 1) / 7)));

/** The trench's width (m) for a lean (rad): width[0] straight to width[1] carving hard (|lean| 0.5). */
export const trenchWidth = (lean, W = DEEP.trench.width) => W[0] + (W[1] - W[0]) * Math.min(1, Math.abs(lean) / 0.5);
/** A powder landing's crater from the powder weight and the drop (m): out[0] the radius (m), out[1] the depth (0..1). */
export function craterOf(powder, drop, out = [0, 0], C = DEEP.trench.crater) {
  const k = Math.max(0, Math.min(1, (drop - 0.5) / 4));
  out[0] = C[0] + (C[1] - C[0]) * k; out[1] = Math.min(1, powder * (0.45 + 0.55 * k));
  return out;
}

export function createPaintRules({ sink, paint = true, P = PAINT } = {}) {
  // the last groove point, the last paint point and the last landing in a typed array: a double kept in a closure
  // variable is boxed on every write, which would allocate each step
  const F = new Float64Array(11); // gx, gz, px0, pz0, lastDrop, landX, landZ, landH, crater x, z, r
  const GX = 0, GZ = 1, PX = 2, PZ = 3, DROP = 4, LX = 5, LZ = 6, LH = 7, CX = 8, CZ = 9, CR = 10;
  const FA = new Float64Array(2); // the pending crater's depth (0: none), its radius
  let gOn = false, pOn = false, slot = 0;
  const rules = {
    lite: false, // governor level 2 and up: no satellite drops
    get slot() { return slot; },
    /** Back to the first colour (a bail or a respawn). */
    reset() { slot = 0; gOn = false; pOn = false; FA[0] = 0; },
    /**
     * One fixed step. s: { px, pz, heading, lean, steer, speed, onSnow, ny (the ground normal's y), heat (0..1),
     * line (a line is open: a trick has landed), press ('nose' | 'tail' | null) }.
     */
    step(s) {
      if (!s.onSnow) { gOn = false; pOn = false; return; }
      const tr = s.trench > 0 ? s.trench : 0;
      // a press stamps at the pressed end of the board, so a butter spin draws loops
      const e = s.press === 'nose' ? P.PRESS_AT : s.press === 'tail' ? -P.PRESS_AT : 0;
      const bx = s.px + Math.sin(s.heading) * e, bz = s.pz + Math.cos(s.heading) * e;
      // the groove: every STEP of travel, deeper on the edge in use (lean > 0 turns right: the right edge bites)
      if (!gOn) { F[GX] = s.px; F[GZ] = s.pz; gOn = true; } else {
        const d = Math.hypot(s.px - F[GX], s.pz - F[GZ]);
        if (d > 3) { F[GX] = s.px; F[GZ] = s.pz; } else if (d >= P.STEP) {
          const k = Math.min(1, Math.abs(s.lean) / 0.5);
          const base = 0.75 + 0.1 * (1 - k), hi = Math.min(1, base + 0.25 * k);
          sink(STAMP.GROOVE, F[GZ], F[GX], s.pz, s.px, P.GROOVE_W / 2, s.lean > 0 ? base : hi, s.lean > 0 ? hi : base, 0);
          // PEAK PARK deep snow: the trench over the same segment, and a powder landing's crater, with the groove (A only)
          if (tr > 0) sink(STAMP.TRENCH, F[GZ], F[GX], s.pz, s.px, trenchWidth(s.lean) / 2, tr, tr, 0);
          if (FA[0] > 0) { sink(STAMP.CRATER, F[CZ], F[CX], F[CZ], F[CX], F[CR], FA[0], 1, 0); FA[0] = 0; }
          F[GX] = s.px; F[GZ] = s.pz;
        }
      }
      if (!paint) return; // ?paint=0: grooves only
      // the band: carving or fast, and from the line's first trick on always (owner decision 2)
      const carving = Math.abs(s.steer) > P.CARVE_STEER, on = (carving || s.speed > P.FAST || s.line) && s.ny >= P.STEEP_NY;
      if (!on) { pOn = false; return; }
      if (!pOn) { F[PX] = bx; F[PZ] = bz; pOn = true; return; }
      const dx = bx - F[PX], dz = bz - F[PZ], d = Math.hypot(dx, dz);
      if (d > 3) { F[PX] = bx; F[PZ] = bz; return; }
      if (d < P.STEP) return;
      const carve = Math.max(0, Math.min(1, (Math.abs(s.steer) - P.CARVE_STEER) / (1 - P.CARVE_STEER)));
      let w = Math.min(P.W_MAX, P.W0 + P.W_CARVE * carve + P.W_HEAT * s.heat) * (s.line ? 1 : P.THIN);
      w *= Math.min(1, s.ny / 0.94); // steep faces: narrower, so the top-down map does not smear up the face
      // offset to the outside of the turn (lean > 0 turns right: the outside is the left), where the spray goes
      const side = s.lean > 0 ? -1 : 1, o = carving ? side * w * P.OUTSIDE : 0;
      const oz = -dx / d * o, ox = dz / d * o;
      sink(STAMP.SEG, F[PZ] + oz, F[PX] + ox, bz + oz, bx + ox, w / 2, 1, 1, slot);
      F[PX] = bx; F[PZ] = bz;
    },
    /** A rider event (land, stomp, takeoff, slash, respawn), with the step's state for the heading. */
    event(ev, s) {
      const t = ev.type;
      // PEAK PARK deep snow: a landing in powder dents the snow (stamped with the next groove); only while the trench is on (S.powder is set)
      if (t === 'land' && !ev.rail && ev.surface === 'snow' && s.powder > 0.05 && s.trench !== undefined && DEEP.trench.on) {
        craterOf(s.powder, Math.max(0, ev.drop || 0), FA);
        F[CX] = ev.x; F[CZ] = ev.z; F[CR] = FA[0]; FA[0] = FA[1];
      }
      if (!paint) return;
      if (t === 'respawn' || t === 'bail') { rules.reset(); return; }
      if (t === 'land') {
        if (ev.rail || (ev.surface && ev.surface !== 'snow')) return; // onto a rail or a box top: nothing to paint
        F[LX] = ev.x; F[LZ] = ev.z; F[LH] = s.heading; F[DROP] = Math.max(0, ev.drop || 0);
        if (ev.grade === 'SKETCHY' && !ev.saved) { skid(F[LX], F[LZ], F[LH]); return; }
        if (ev.tricks && ev.tricks.length) slot = (slot + 1) % 3; // each landed trick steps the colour
        if (ev.grade === 'PERFECT') star(F[LX], F[LZ], F[DROP]);
        else dot(F[LX], F[LZ], P.SPLAT_R, slot);
        return;
      }
      if (t === 'stomp' && ev.kind === 'STOMPED') { star(F[LX], F[LZ], F[DROP]); return; }
      // collisions stage C8: a hit on the snow (a BUMP or harder) smears the rider's paint along the object's face at
      // the contact foot
      // (the ground law's `wall` event; its smack, if any, follows and paints nothing more)
      if (t === 'wall' && (ev.sev === 'bump' || ev.sev === 'smack' || ev.sev === 'knockback') && ev.x !== undefined && (ev.nx || ev.nz)) {
        const h = HITFX.SCUFF / 2, tx = -ev.nz, tz = ev.nx;
        sink(STAMP.SEG, ev.z - tz * h, ev.x - tx * h, ev.z + tz * h, ev.x + tx * h, HITFX.SCUFF_W / 2, 1, 0.5, slot);
        return;
      }
      if (t === 'takeoff' && ev.perfect) {
        // the perfect pop's tick across the lip, in the accent
        const rx = Math.cos(s.heading), rz = -Math.sin(s.heading), h = P.TICK_W / 2;
        sink(STAMP.SEG, ev.z - rz * h, ev.x - rx * h, ev.z + rz * h, ev.x + rx * h, 0.13, 1, 1, 2);
        return;
      }
      if (t === 'slash' && s.onSnow) {
        // a fan of strokes to the outside of the turn
        const side = s.lean > 0 ? -1 : 1, base = Math.atan2(-Math.sin(s.heading) * side, Math.cos(s.heading) * side); // (cos a, sin a) is (px, pz)
        for (let i = 0; i < P.SLASH_STROKES; i++) {
          const a = base + (i / (P.SLASH_STROKES - 1) - 0.5) * 1.4, L = 1.1 + 0.7 * hash01(s.px, s.pz, i);
          sink(STAMP.SEG, s.pz, s.px, s.pz + Math.sin(a) * L, s.px + Math.cos(a) * L, 0.11, 1, 0.3, slot);
        }
      }
    },
  };
  function dot(x, z, r, sl, peak = 1) { sink(STAMP.DOT, z, x, z, x, r, peak, 1, sl); }
  function star(x, z, drop) {
    const R = Math.min(P.STAR_R_MAX, P.STAR_R0 + P.STAR_R_DROP * drop);
    dot(x, z, R, slot);
    const n = P.SPOKES[0] + Math.floor(hash01(x, z, 99) * (P.SPOKES[1] - P.SPOKES[0] + 1));
    for (let i = 0; i < n; i++) {
      const a = (i + 0.35 * hash01(x, z, i)) / n * Math.PI * 2, L = R * (1.35 + 0.65 * hash01(x, z, i + 31));
      sink(STAMP.SEG, z + Math.sin(a) * R * 0.5, x + Math.cos(a) * R * 0.5, z + Math.sin(a) * L, x + Math.cos(a) * L, R * 0.2, 1, 0.25, slot);
    }
    if (rules.lite) return;
    for (let i = 0; i < P.DROPS; i++) {
      const a = hash01(x, z, i + 61) * Math.PI * 2, L = R * (1.9 + 0.8 * hash01(x, z, i + 71));
      dot(x + Math.cos(a) * L, z + Math.sin(a) * L, R * (0.08 + 0.07 * hash01(x, z, i + 81)), slot);
    }
  }
  function skid(x, z, h) {
    // an ink-only broken skid back along the landing: colour is the reward, its absence the penalty
    const fx = Math.sin(h), fz = Math.cos(h);
    for (let i = 0; i < 4; i++) {
      const a = 0.2 + i * (P.SKID_LEN / 4), b = a + P.SKID_LEN / 4 * 0.62;
      sink(STAMP.SEG, z - fz * a, x - fx * a, z - fz * b, x - fx * b, 0.2, P.INK_ONLY, 1, 0);
    }
  }
  return rules;
}
