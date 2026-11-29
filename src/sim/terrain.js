// APEX DROP — Deterministic Procedural Endless Mountain Terrain & Biome Spine

import { BIOMES, TRACK, ZONES } from './constants.js';

export class MountainTerrain {
  constructor(seed = 1337) {
    this.seed = seed;
    // Deterministic phase offsets derived from seed
    this.p1 = ((seed * 17) % 628) / 100;
    this.p2 = ((seed * 31) % 628) / 100;
    this.p3 = ((seed * 53) % 628) / 100;
  }

  /** Biome index (0..3) and smooth blend factor into next biome */
  getBiomeInfo(s) {
    const safeS = Math.max(0, s);
    const len = TRACK.biomeLength;
    const totalCycle = len * BIOMES.length;
    const tier = Math.floor(safeS / totalCycle) + 1;
    const posInCycle = safeS % totalCycle;
    const idx = Math.floor(posInCycle / len) % BIOMES.length;
    const localS = posInCycle - idx * len;
    const nextIdx = (idx + 1) % BIOMES.length;
    const transitionSpan = 55; // smooth 55m visual transition into next biome
    const blend =
      localS > len - transitionSpan
        ? Math.min(1, (localS - (len - transitionSpan)) / transitionSpan)
        : 0;
    return {
      biome: BIOMES[idx],
      nextBiome: BIOMES[nextIdx],
      biomeIndex: idx,
      nextIndex: nextIdx,
      localS,
      remaining: len - localS,
      blend,
      tier,
    };
  }

  /** Structured Sport Zone info (Exclusive Sport Leg vs Open Freeride) at distance `s` */
  getZoneInfo(s) {
    const safeS = Math.max(0, s);
    const totalCycle = TRACK.biomeLength * BIOMES.length;
    const cycle = Math.floor(safeS / totalCycle);
    const posInCycle = safeS % totalCycle;
    let idx = 0;
    for (let i = 0; i < ZONES.length; i++) {
      if (posInCycle >= ZONES[i].startS && posInCycle < ZONES[i].endS) {
        idx = i;
        break;
      }
    }
    const zone = ZONES[idx];
    const nextZone = ZONES[(idx + 1) % ZONES.length];
    const remaining = zone.endS - posInCycle;
    const worldStartS = cycle * totalCycle + zone.startS;
    const worldEndS = cycle * totalCycle + zone.endS;
    return {
      zone,
      nextZone,
      zoneIndex: idx,
      cycle,
      localS: posInCycle - zone.startS,
      remaining,
      worldStartS,
      worldEndS,
      isExclusive: Boolean(zone.exclusive),
    };
  }

  /** Check whether distance `s` falls inside a Sky-Chasm canyon gap (in the Chasm biome) */
  getChasmInfo(s) {
    const info = this.getBiomeInfo(s);
    if (info.biome.id !== 'chasm') {
      return { inChasm: false, depth: 0, edgeProgress: 0, upcomingDist: null };
    }
    // Two sweeping, spacious 190m Sky Chasms per Glacier Sky-Chasm biome (plenty of room for calm flight!)
    // Gap 1: localS 125..315 (190m gap), Gap 2: localS 505..695 (190m gap)
    const gaps = [
      { start: 125, end: 315 },
      { start: 505, end: 695 },
    ];
    for (const g of gaps) {
      if (info.localS >= g.start && info.localS <= g.end) {
        // Smooth steep canyon walls on entry/exit (10m bevel)
        const dStart = info.localS - g.start;
        const dEnd = g.end - info.localS;
        const edge = Math.min(1, Math.min(dStart, dEnd) / 8);
        const biomeStartS = Math.max(0, s) - info.localS;
        return {
          inChasm: true,
          depth: 42 * edge,
          edgeProgress: (info.localS - g.start) / (g.end - g.start),
          gapStart: biomeStartS + g.start,
          gapEnd: biomeStartS + g.end,
          upcomingDist: 0,
        };
      }
      if (info.localS < g.start && g.start - info.localS < 110) {
        return {
          inChasm: false,
          depth: 0,
          edgeProgress: 0,
          upcomingDist: g.start - info.localS,
        };
      }
    }
    return { inChasm: false, depth: 0, edgeProgress: 0, upcomingDist: null };
  }

  /** Horizontal sweeping S-curve spine of the mountain */
  centerX(s) {
    return (
      Math.sin(s * 0.0052 + this.p1) * 32 +
      Math.sin(s * 0.0115 + this.p2) * 14
    );
  }

  /** Derivative dX/ds for track orientation and banking */
  centerXSlope(s) {
    return (
      Math.cos(s * 0.0052 + this.p1) * 32 * 0.0052 +
      Math.cos(s * 0.0115 + this.p2) * 14 * 0.0115
    );
  }

  /** Base mountain elevation Y(s) — continuous alpine descent with heroic crests & rollers */
  baseY(s) {
    const descent = -0.26 * s;
    const rollers =
      Math.sin(s * 0.016 + this.p2) * 5.2 +
      Math.sin(s * 0.038 + this.p3) * 1.9;
    // Slight dramatic drop just before chasm edges to sell verticality!
    return descent + rollers;
  }

  /** Slope derivative dY/ds (negative going downhill) */
  baseYSlope(s) {
    return (
      -0.26 +
      Math.cos(s * 0.016 + this.p2) * 5.2 * 0.016 +
      Math.cos(s * 0.038 + this.p3) * 1.9 * 0.038
    );
  }

  /** Cross-track natural gently dished alpine/canyon slope at lateral `u` */
  crossOffset(s, u) {
    const absU = Math.abs(u);
    let bowl = 0.0065 * u * u;
    if (absU > TRACK.wallStart) {
      // Gentle banking lip along the playable boundary (~2.5m max), then open sunlit mountain!
      const over = Math.min(absU - TRACK.wallStart, 4.5);
      bowl += over * over * 0.065;
    }
    const ripple = Math.sin(s * 0.04 + u * 0.2 + this.p1) * 0.22;
    return bowl + ripple;
  }

  /** Surface height Y at (s, u), including chasm drop-offs */
  groundY(s, u) {
    const chasm = this.getChasmInfo(s);
    return this.baseY(s) + this.crossOffset(s, u) - chasm.depth;
  }

  /** Convert track coordinates (s, u, hAboveGround) into 3D world position {x, y, z} */
  toWorld(s, u, h = 0) {
    const cx = this.centerX(s);
    const gy = this.groundY(s, u);
    return {
      x: cx + u,
      y: gy + h,
      z: -s,
    };
  }

  /** World position relative to the continuous reference deck (ignoring chasm drop for sky rings/bridges) */
  toDeckWorld(s, u, h = 0) {
    const cx = this.centerX(s);
    const deckY = this.baseY(s) + this.crossOffset(s, u);
    return {
      x: cx + u,
      y: deckY + h,
      z: -s,
    };
  }
}
