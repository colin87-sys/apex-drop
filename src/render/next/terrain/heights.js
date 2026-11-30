// APEX DROP next — deterministic visual height field of (s, u) for the track, mid-ground shell and
// water (WS3). Pure math, no allocation, safe to call from build loops.
//
// Inside the sim's lip (|u| <= LIP_U) the height is exactly terrain.groundY(s, u) (re-implemented
// without the per-call allocation of getChasmInfo, bit-identical: see tests). Outside it each biome
// adds its own flank landscape on top of the lip edge height; biomes blend by shell weights.
//
// Course redesign (PR #7) support, feature-detected: when the terrain has riftAt / voidDepth /
// deckY, the sim's own (allocation-free) groundY is used inside the lip, flanks sit on the deck
// edge (deckY) and the Rift's void is cut through the flanks too (its rim can lie beyond the lip),
// with the flank relief fading out over the corridor floor. The old chasm gaps are then gone.
// Toy restyle: flanks are a few big, smooth forms (no fine noise octaves); the graffiti restyle adds
// sharp ridged crests to the alpine / sunset valley walls (chunky lit / shadow faces).

import { BIOMES, TRACK } from '../../../sim/constants.js';
import { fbm, ridged, smoothstep, terrace, clamp, lerp } from './noise.js';

export const LIP_U = TRACK.wallStart + 4.5; // 18.3: where the sim's banking lip stops rising
export const BIOME_LEN = TRACK.biomeLength;
const CYCLE = BIOME_LEN * BIOMES.length;
export const BIOME_IDS = BIOMES.map((b) => b.id);
const GAPS = [
  [125, 315],
  [505, 695],
];

/** Index of biome kinds used by the shell code. */
export const B_ALPINE = 0;
export const B_CANYON = 1;
export const B_CHASM = 2;
export const B_SUNSET = 3;
const KIND = BIOME_IDS.map((id) => ({ alpine: 0, canyon: 1, chasm: 2, sunset: 3 })[id] ?? 0);

/**
 * Far lateral columns dive to this height below the lip edge between 650 m and 1100 m, under the
 * camera-relative vista (which starts 900 m out): a slow fall made a long shallow intersection
 * with the vista that read as a staircase seam.
 */
const FAR_FLOOR = -700;

export class HeightModel {
  constructor(terrain) {
    this.t = terrain;
    const seed = terrain.seed || 1;
    this.ox = ((seed * 7.31) % 97) * 3.1;
    this.oy = ((seed * 3.77) % 89) * 2.3;
    this.w = new Float32Array(4); // scratch biome weights
    // PR #7 course redesign API (Rift corridor). Feature-detected, never required.
    this.rift = typeof terrain.riftAt === 'function' && typeof terrain.voidDepth === 'function';
    this.hasDeck = typeof terrain.deckY === 'function';
    this.hasFloor = typeof terrain.riftFloor === 'function';
  }

  /** Rift void depth below the deck at (s, u) (0 without the PR #7 API or outside the Rift). */
  voidDepth(s, u) {
    return this.rift ? this.t.voidDepth(s, u) : 0;
  }

  /** Rift corridor floor depth below the deck at s (0 outside). Allocation-free. */
  riftFloor(s) {
    if (!this.rift) return 0;
    if (this.hasFloor) return this.t.riftFloor(s);
    const r = this.t.riftAt(s);
    return r ? r.depth : 0;
  }

  /** Deck height (ground ignoring any void) at (s, u). */
  deckY(s, u) {
    if (this.hasDeck) return this.t.deckY(s, u);
    return this.groundY(s, u);
  }

  /** Height of the lip edge the flanks are built on (the deck, without the Rift void). */
  edgeY(s, side) {
    return this.rift ? this.deckY(s, side * LIP_U) : this.groundY(s, side * LIP_U);
  }

  /** Biome index (into BIOMES) at s, local s and the 55 m blend, without allocation. */
  biomeAt(s) {
    const safeS = Math.max(0, s);
    const pos = safeS % CYCLE;
    const idx = Math.floor(pos / BIOME_LEN) % BIOMES.length;
    return idx;
  }

  localS(s) {
    const safeS = Math.max(0, s);
    const pos = safeS % CYCLE;
    const idx = Math.floor(pos / BIOME_LEN) % BIOMES.length;
    return pos - idx * BIOME_LEN;
  }

  /** Same arithmetic as MountainTerrain.getChasmInfo(s).depth. */
  chasmDepth(s) {
    if (this.rift) return 0; // PR #7: the gaps are replaced by the Rift corridor (voidDepth)
    const safeS = Math.max(0, s);
    const pos = safeS % CYCLE;
    const idx = Math.floor(pos / BIOME_LEN) % BIOMES.length;
    if (BIOME_IDS[idx] !== 'chasm') return 0;
    const localS = pos - idx * BIOME_LEN;
    for (let i = 0; i < GAPS.length; i++) {
      const g0 = GAPS[i][0];
      const g1 = GAPS[i][1];
      if (localS >= g0 && localS <= g1) {
        const edge = Math.min(1, Math.min(localS - g0, g1 - localS) / 8);
        return 42 * edge;
      }
    }
    return 0;
  }

  /** Exactly terrain.groundY(s, u). */
  groundY(s, u) {
    const t = this.t;
    if (this.rift) return t.groundY(s, u);
    return t.baseY(s) + t.crossOffset(s, u) - this.chasmDepth(s);
  }

  /**
   * Shell blend weights by biome kind (alpine, canyon, chasm, sunset) into this.w. A smoothed
   * version of the sim's 55 m transition so flanks never step.
   */
  weights(s) {
    const w = this.w;
    w[0] = w[1] = w[2] = w[3] = 0;
    const safeS = Math.max(0, s);
    const pos = safeS % CYCLE;
    const idx = Math.floor(pos / BIOME_LEN) % BIOMES.length;
    const ls = pos - idx * BIOME_LEN;
    const b = smoothstep(BIOME_LEN - 55, BIOME_LEN, ls);
    w[KIND[idx]] += 1 - b;
    w[KIND[(idx + 1) % BIOMES.length]] += b;
    return w;
  }

  /** Visual height at (s, u). fine=false drops the small-scale detail (used for AO/shadow rays). */
  heightAt(s, u, fine = true) {
    const a = Math.abs(u);
    if (a <= LIP_U) return this.groundY(s, u);
    const side = u < 0 ? -1 : 1;
    const edgeY = this.edgeY(s, side);
    const d = a - LIP_U;
    const w = this.weights(s);
    let y = 0;
    for (let k = 0; k < 4; k++) {
      const wk = w[k];
      if (wk <= 0) continue;
      y += wk * this.flank(k, s, u, d, side, edgeY, fine);
    }
    if (this.rift) {
      const vd = this.t.voidDepth(s, u);
      if (vd > 0) {
        // inside the corridor the canyon walls are the terrain: flank relief fades over the floor
        const fl = this.riftFloor(s);
        const open = fl > 0 ? Math.min(1, vd / fl) : 0;
        return edgeY + y * (1 - open) - vd;
      }
    }
    return edgeY + y;
  }

  /** Height above the lip edge of biome kind k at lateral distance d beyond the lip. */
  flank(k, s, u, d, side, edgeY, fine) {
    const ox = this.ox;
    const oy = this.oy;
    const dd = Math.min(d, 650);
    let h;
    if (k === B_ALPINE) h = this.alpine(s, dd, side, fine, ox, oy);
    else if (k === B_CANYON) h = this.canyon(s, dd, side, edgeY, fine, ox, oy);
    else if (k === B_CHASM) h = this.chasm(s, dd, side, fine, ox, oy);
    else h = this.sunset(s, dd, side, fine, ox, oy);
    if (d > 650) h = lerp(h, FAR_FLOOR, smoothstep(650, 1100, d));
    return h;
  }

  alpine(s, d, side, fine, ox, oy) {
    const sx = s + ox + side * 1300;
    const r = smoothstep(0, 8, d);
    // Snow banks rising off the piste, lumpy.
    let h = Math.min(d, 34) * 0.26 * (0.85 + 0.3 * fbm(sx / 120, d / 80 + oy, 1));
    // Rounded granite humps near the piste (smooth domes), fading out in the forest.
    const oc = fbm(sx / 55, d / 42 + 3.3, 2);
    h += smoothstep(0.18, 0.5, oc) * (7 + 5 * fbm(sx / 40, d / 40, 1)) * smoothstep(5, 18, d) * (1 - smoothstep(110, 200, d));
    // Valley walls: forested slopes rising to ridges.
    h += smoothstep(26, 430, d) * (150 + 95 * fbm(sx / 420, d / 380 + 7, 2));
    h += (0.5 + 0.5 * fbm(sx / 260, d / 240 + 1.7, 2)) * 70 * smoothstep(90, 380, d);
    // graffiti restyle: jagged crests on the valley walls (sharp ridged aretes, big lit / shadow faces)
    const cr = ridged(sx / 230, d / 190 + 11.3, 2);
    h += cr * cr * 210 * smoothstep(110, 420, d);
    if (fine) h += fbm(sx / 44, d / 36 + oy, 1) * 1.2 * r;
    if (side < 0) {
      // Stream gully along the left flank (water.js follows streamU()).
      const c = this.streamD(s);
      const q = (d - c) / 2.6;
      h -= 2.9 * Math.exp(-q * q) * smoothstep(1, 4, d);
    }
    return h;
  }

  /** Lateral distance beyond the lip of the resort stream centre (left flank). */
  streamD(s) {
    return 7.2 + 2.2 * Math.sin(s * 0.019 + 1.3) + 1.1 * Math.sin(s * 0.051);
  }

  canyon(s, d, side, edgeY, fine, ox, oy) {
    const sx = s + ox + side * 2100;
    const r = smoothstep(0, 6, d);
    let h;
    if (side < 0) {
      // Red-rock wall on the left, stepped by world-horizontal bedding.
      let wall = 32 * smoothstep(3, 24, d) + 55 * smoothstep(34, 190, d) + 25 * smoothstep(220, 600, d);
      // the red-rock wall grows out of the snow line over the first 200 m of the canyon
      wall *= (0.8 + 0.4 * fbm(sx / 140, 2.1, 2)) * (0.25 + 0.75 * smoothstep(0, 200, this.localS(s)));
      wall += fbm(sx / 60, d / 50, 2) * 4 * r;
      const tw = terrace(edgeY + wall + 2.5 * fbm(sx / 55, d / 40 + 5, 2), 9, 0.6) - edgeY;
      h = lerp(wall, tw, 0.3 * smoothstep(4, 14, d));
    } else {
      const rimD = this.canyonRimD(s);
      const riverD = this.riverD(s);
      const depth = this.canyonDepth(s);
      // The trail rides a ridge crest: a convex shoulder with rocks and sage rolls off to the rim,
      // so the canyon opens up below instead of hiding behind its own edge.
      const sh = smoothstep(1, rimD, d);
      let bench = -6 * sh * sh + 1.0 * fbm(sx / 40, d / 34, 1) * r;
      bench += Math.max(0, ridged(sx / 40, d / 32 + 9, 1) - 0.72) * 6 * smoothstep(3, 8, d) * (1 - smoothstep(rimD, rimD + 4, d));
      // Cliff edge right off the trail: drop into the canyon, then the far wall rising into mesas.
      const drop = (depth - 6) * smoothstep(rimD, rimD + 22, d);
      const farRise = (depth - 45 + 40 * fbm(sx / 300, 4.4, 2)) * smoothstep(riverD + 50, riverD + 200, d);
      const mesa = smoothstep(0.62, 0.72, ridged(sx / 260, d / 220 + 2.2, 3)) * (70 + 50 * fbm(sx / 90, d / 90, 2)) * smoothstep(riverD + 150, riverD + 260, d);
      let raw = bench - drop + farRise + mesa;
      if (fine) raw += fbm(sx / 60, d / 50 + 1.1, 1) * 2.0 * smoothstep(rimD, rimD + 20, d);
      // Bedding: terrace the canyon walls in world Y, keep the river floor smooth.
      const floorMask = 1 - smoothstep(30, 60, Math.abs(d - riverD));
      const tw = terrace(edgeY + raw, 12, 0.8) - edgeY;
      const tmix = smoothstep(rimD - 4, rimD + 6, d) * (1 - floorMask);
      h = lerp(raw, tw, tmix * 0.85);
      // River channel.
      const q = (d - riverD) / 11;
      h -= 3.2 * Math.exp(-q * q);
    }
    return h;
  }

  canyonRimD(s) {
    return 8 + 3 * Math.sin(s * 0.0091 + 0.7) + 2 * Math.sin(s * 0.023);
  }

  /** Lateral distance beyond the lip (right side) of the canyon river centre. */
  riverD(s) {
    return this.canyonRimD(s) + 135 + 34 * Math.sin(s * 0.0062 + 2.1) + 12 * Math.sin(s * 0.017);
  }

  canyonDepth(s) {
    return 115 + 18 * Math.sin(s * 0.004 + 0.4);
  }

  chasm(s, d, side, fine, ox, oy) {
    const sx = s + ox + side * 3100;
    const gap = this.chasmDepth(s) / 42;
    const r = smoothstep(0, 8, d);
    const wallD = 13 + 6 * fbm(sx / 110, side * 3.3, 2);
    const wallH = 24 + 16 * fbm(sx / 70, 2.0 + side, 2);
    let h = 3.2 * smoothstep(0, 9, d) + 1.6 * fbm(sx / 40, d / 30, 1) * r;
    // Ice cliffs on both sides; flat, snowy tops.
    h += wallH * smoothstep(wallD, wallD + 4.5, d);
    h += fbm(sx / 50, d / 40 + 2, 2) * 4 * smoothstep(wallD + 2, wallD + 14, d);
    // Beyond the tops the world falls into the cloud sea.
    const edge2 = 78 + 26 * fbm(sx / 160, 6.1, 2);
    h -= (wallH + 240) * smoothstep(edge2, edge2 + 32, d);
    // Ice spires and far ridges rising out of the abyss.
    const sp = ridged(sx / 95, d / 80 + 4.1, 2);
    h += Math.max(0, sp - 0.5) * 560 * smoothstep(140, 230, d);
    if (fine) h += fbm(sx / 36, d / 28 + 7, 1) * 0.8 * r;
    // Sky-chasm gaps: an open trench between the walls.
    if (gap > 0) {
      const inner = 1 - smoothstep(wallD - 3, wallD + 1.5, d);
      h = lerp(h, -260 * gap, gap * inner);
    }
    return h;
  }

  sunset(s, d, side, fine, ox, oy) {
    const sx = s + ox + side * 4100;
    const r = smoothstep(0, 8, d);
    let h;
    if (side < 0) {
      h = Math.min(d, 40) * 0.3;
      h += smoothstep(30, 400, d) * (120 + 60 * fbm(sx / 300, 1.3, 2));
      h += ridged(sx / 220, d / 200 + 6.6, 2) * 90 * smoothstep(90, 400, d);
      const cr = ridged(sx / 200, d / 170 + 2.9, 2);
      h += cr * cr * 170 * smoothstep(140, 440, d);
    } else {
      // Right: the valley falls away toward the glacier; a low moraine ridge closes it so the far
      // alpenglow range (vista) stands clear behind it instead of being hidden by a near wall.
      h = Math.min(d, 26) * 0.2;
      h -= 135 * smoothstep(50, 330, d);
      h += (150 + 50 * fbm(sx / 260, 3.3, 2)) * smoothstep(400, 650, d) * (0.6 + 0.5 * ridged(sx / 210, d / 200, 2));
      h += ridged(sx / 140, d / 130 + 3.7, 2) * 30 * smoothstep(40, 200, d) * (1 - smoothstep(250, 360, d));
    }
    h += smoothstep(0.2, 0.5, fbm(sx / 55, d / 42 + 3.3, 2)) * (6 + 5 * fbm(sx / 40, d / 40, 1)) * smoothstep(6, 20, d) * (1 - smoothstep(110, 200, d));
    if (fine) h += fbm(sx / 44, d / 36 + oy, 1) * 1.2 * r;
    return h;
  }

  /** Glacier mask for the sunset valley floor (right side), 0..1. */
  glacierMask(s, d) {
    const c = 255 + 40 * Math.sin(s * 0.004 + 1.0);
    return 1 - smoothstep(35, 70, Math.abs(d - c));
  }
}

export { clamp };
