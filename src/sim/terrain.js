// APEX DROP — Deterministic Procedural Endless Mountain Terrain & Biome Spine

import { BIOMES, TRACK, ZONES } from './constants.js';
import { CoursePlanner, RIFT_PHASE1, riftAt, riftLineAt, riftWall } from './planner.js';
import { sampleCentre } from './centreline.js';

const _rift = [0, 0, 0];
const _line = [0, 0];
const _lineOut = { h: 0, slope: 0 };

export class MountainTerrain {
  constructor(seed = 1337, opts = {}) {
    this.seed = seed;
    this.boss = !!opts.boss;
    // Deterministic phase offsets derived from seed
    this.p1 = ((seed * 17) % 628) / 100;
    this.p2 = ((seed * 31) % 628) / 100;
    this.p3 = ((seed * 53) % 628) / 100;
    // The lap planner owns the fall line (profile), landforms and the Rift corridor
    this.planner = new CoursePlanner(seed, { boss: this.boss });
    this.layout = this.planner.layout;
    this._lap = -1;
    this._plan = null;
  }

  /** Lap plan covering `s` (cached; allocation-free on the hot path). */
  planAt(s) {
    const lap = s < 0 ? 0 : this.layout.lapOf(s);
    if (lap !== this._lap) {
      this._lap = lap;
      this._plan = this.planner.plan(lap);
    }
    return this._plan;
  }

  /**
   * Depth of the Rift void below the deck at (s, u): 0 outside the canyon.
   * Allocation-free; the walls slope from the rim down to the floor (riftWall).
   */
  voidDepth(s, u) {
    const p = this.planAt(s);
    const r = p.rift;
    if (!r || s <= r.s0 || s >= r.s1) return 0;
    riftAt(s - r.biomeS0, _rift);
    const D = _rift[0];
    if (D <= 0) return 0;
    return D * riftWall(Math.abs(u - r.uc), _rift[1], _rift[2]);
  }

  /**
   * The Rift's flight line at s (null outside the Rift): h is the deck-relative height the suit
   * settles onto with neutral pitch, slope is dh/ds. The returned object is reused.
   */
  riftLine(s) {
    const r = this.planAt(s).rift;
    if (!r || s <= r.s0 || s >= r.s1) return null;
    riftLineAt(s - r.biomeS0, _line);
    _lineOut.h = -_line[0] + RIFT_PHASE1.glide;
    _lineOut.slope = -_line[1];
    return _lineOut;
  }

  /** Rift corridor floor depth below the deck at s (0 outside the Rift). Allocation-free. */
  riftFloor(s) {
    const r = this.planAt(s).rift;
    if (!r || s <= r.s0 || s >= r.s1) return 0;
    return riftAt(s - r.biomeS0, _rift)[0];
  }

  /** True when (s, u) is over the Rift corridor (floor more than 2 m below the rim). */
  isVoid(s, u) {
    return this.voidDepth(s, u) > 2;
  }

  /** Corridor description at s (null outside the Rift): centre u, half width, floor depth. */
  riftAt(s) {
    const p = this.planAt(s);
    const r = p.rift;
    if (!r || s <= r.s0 || s >= r.s1) return null;
    riftAt(s - r.biomeS0, _rift);
    return { uc: r.uc, halfWidth: _rift[1], rimHalfWidth: _rift[2], depth: _rift[0], s0: r.s0, s1: r.s1, arch: r.arch };
  }

  /** Playable half width at s (the canyon's rim half width in the Rift; elsewhere the track width). */
  halfWidthAt(s) {
    const r = this.riftAt(s);
    return r ? Math.max(TRACK.halfWidth, r.rimHalfWidth) : TRACK.halfWidth;
  }

  /** Canyon half width at a height above the Rift floor (flying lower is narrower). */
  riftWidthAt(s, clearance) {
    const r = this.riftAt(s);
    if (!r) return TRACK.halfWidth;
    if (r.depth <= 0) return r.rimHalfWidth;
    // invert riftWall's k = 1 - (1 - t)^2 for the wall height fraction
    const f = Math.min(1, Math.max(0, 1 - clearance / r.depth));
    const t = 1 - Math.sqrt(1 - f);
    return r.rimHalfWidth - t * (r.rimHalfWidth - r.halfWidth);
  }

  /** Landform grade curvature d(grade)/ds at s (negative over crests and knuckles). */
  curvature(s) {
    return this.planAt(s).profile.curvature(s);
  }

  /** Planned anchors for the visual layer (set pieces, hero jumps, the Rift) near s. */
  anchorsNear(s0, s1) {
    const out = [];
    for (let lap = this.layout.lapOf(s0); this.layout.lapStart(lap) <= s1; lap++) {
      for (const a of this.planner.plan(lap).anchors) if (a.s + a.length >= s0 && a.s <= s1) out.push(a);
    }
    return out;
  }

  /** Biome index (0..3) and smooth blend factor into next biome */
  getBiomeInfo(s) {
    const safeS = Math.max(0, s);
    const at = this.layout.biomeAt(safeS, this._bAt || (this._bAt = {}));
    const len = at.len;
    const idx = at.b;
    const localS = at.localS;
    const tier = at.lap + 1;
    const nextIdx = (idx + 1) % BIOMES.length;
    const transitionSpan = TRACK.biomeTransition || 55; // smooth visual transition into next biome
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
      length: len,
      remaining: len - localS,
      blend,
      tier,
      transitionSpan,
    };
  }

  /** World s of a position in uniform-biome coordinates (u = biome * biomeLength + offset) on a lap. */
  _uniformToS(lap, u) {
    const BLn = TRACK.biomeLength;
    const b = Math.floor(u / BLn);
    if (b >= BIOMES.length) return this.layout.lapStart(lap + 1);
    const off = u - b * BLn;
    return this.layout.biomeStart(lap, b) + (off >= BLn ? this.layout.biomeLen(lap, b) : off);
  }

  /** Structured Sport Zone info (Exclusive Sport Leg vs Open Freeride) at distance `s` */
  getZoneInfo(s) {
    const safeS = Math.max(0, s);
    const BLn = TRACK.biomeLength;
    const at = this.layout.biomeAt(safeS, this._zAt || (this._zAt = {}));
    const cycle = at.lap;
    // Zones are defined in uniform-biome coordinates; a boss biome's extra length belongs to its last zone
    const posInCycle = at.b * BLn + Math.min(at.localS, BLn - 1e-6);
    let idx = 0;
    for (let i = 0; i < ZONES.length; i++) {
      if (posInCycle >= ZONES[i].startS && posInCycle < ZONES[i].endS) {
        idx = i;
        break;
      }
    }
    const zone = ZONES[idx];
    const nextZone = ZONES[(idx + 1) % ZONES.length];
    const worldStartS = this._uniformToS(cycle, zone.startS);
    const endB = Math.ceil(zone.endS / BLn) - 1;
    const worldEndS = zone.endS % BLn === 0 ? this.layout.biomeStart(cycle, endB) + this.layout.biomeLen(cycle, endB) : this._uniformToS(cycle, zone.endS);
    return {
      zone,
      nextZone,
      zoneIndex: idx,
      cycle,
      localS: safeS - worldStartS,
      remaining: worldEndS - safeS,
      worldStartS,
      worldEndS,
      isExclusive: Boolean(zone.exclusive),
    };
  }

  /**
   * Legacy chasm query, now derived from the Rift corridor: `inChasm` while s is between the
   * Exit (cliff edge) and the Out, `depth` is the corridor floor depth at s (the void only exists
   * inside the corridor: use voidDepth(s, u) or isVoid(s, u) for a position).
   */
  getChasmInfo(s) {
    const p = this.planAt(s);
    const r = p.rift;
    if (!r) return { inChasm: false, depth: 0, edgeProgress: 0, upcomingDist: null };
    if (s >= r.s0 && s <= r.s1) {
      riftAt(s - r.biomeS0, _rift);
      return {
        inChasm: true,
        depth: _rift[0],
        edgeProgress: (s - r.s0) / (r.s1 - r.s0),
        gapStart: r.s0,
        gapEnd: r.s1,
        upcomingDist: 0,
        uc: r.uc,
        halfWidth: _rift[1],
        rimHalfWidth: _rift[2],
      };
    }
    if (s < r.s0 && r.s0 - s < 110) {
      return { inChasm: false, depth: 0, edgeProgress: 0, upcomingDist: r.s0 - s, gapStart: r.s0, gapEnd: r.s1, uc: r.uc };
    }
    return { inChasm: false, depth: 0, edgeProgress: 0, upcomingDist: null };
  }

  /** Lateral world position of the run's centreline (designed bends, see centreline.js). */
  centerX(s) {
    const c = this.planAt(s).centre;
    return sampleCentre(c, s, c.x);
  }

  /** Derivative dX/ds (tan of the run's heading) for track orientation and banking */
  centerXSlope(s) {
    const c = this.planAt(s).centre;
    return sampleCentre(c, s, c.slope);
  }

  /** Base mountain elevation Y(s): the planned fall line (benches, windups, tables, landings). */
  baseY(s) {
    return this.planAt(s).profile.y(s);
  }

  /** Slope derivative dY/ds (negative going downhill) */
  baseYSlope(s) {
    return this.planAt(s).profile.grade(s);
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

  /** Surface height Y at (s, u), including the Rift void. Pure and allocation-free. */
  groundY(s, u) {
    return this.baseY(s) + this.crossOffset(s, u) - this.voidDepth(s, u);
  }

  /** Deck height (surface ignoring the Rift void) at (s, u). */
  deckY(s, u) {
    return this.baseY(s) + this.crossOffset(s, u);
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
