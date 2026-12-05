// APEX DROP — Deterministic Procedural Endless Mountain Terrain & Biome Spine

import { BIOMES, TRACK, ZONES } from './constants.js';
import { CoursePlanner, RIFT_PHASE1, riftAt, riftLineAt, riftWall } from './planner.js';
import { sampleCentre } from './centreline.js';
import { FLIGHT_DESIGN, flightLine } from './flight.js';
import { biomeRamp, paceMulForGrade } from './course2/speed.js';

const FLIGHT_HW = FLIGHT_DESIGN.laneHalf; // flight: the lane is 30 m either side, lip to touchdown

const _rift = [0, 0, 0];
const FLIGHT_B = BIOMES.findIndex((b) => b.id === 'chasm');
const smooth01 = (x) => { const k = x < 0 ? 0 : x > 1 ? 1 : x; return k * k * (3 - 2 * k); };
const _line = [0, 0];
const _lineOut = { h: 0, slope: 0 };

export class MountainTerrain {
  constructor(seed = 1337, opts = {}) {
    this.seed = seed;
    // flight (plans/flight-paths): the chasm biome is the flight biome; it reports as a chasm
    this.flight = !!opts.flight;
    this.boss = !!opts.boss || this.flight;
    // Deterministic phase offsets derived from seed
    this.p1 = ((seed * 17) % 628) / 100;
    this.p2 = ((seed * 31) % 628) / 100;
    this.p3 = ((seed * 53) % 628) / 100;
    // The lap planner owns the fall line (profile), landforms and the Rift corridor
    // 2 = the terrain-first course (plans/terrain-course); 1 (default) = the classic course
    this.course = opts.course === 2 && !this.flight ? 2 : 1;
    this.planner = new CoursePlanner(seed, { boss: this.boss, flight: this.flight, course: this.course });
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
    if (!r || r.flight || s <= r.s0 || s >= r.s1) return 0; // flight: no void anywhere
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
    if (r.flight) return flightLine(s - r.biomeS0, r.flight.lap, _lineOut); // flight: the authored line
    riftLineAt(s - r.biomeS0, _line);
    _lineOut.h = -_line[0] + RIFT_PHASE1.glide;
    _lineOut.slope = -_line[1];
    return _lineOut;
  }

  /** Rift corridor floor depth below the deck at s (0 outside the Rift). Allocation-free. */
  riftFloor(s) {
    const r = this.planAt(s).rift;
    if (!r || r.flight || s <= r.s0 || s >= r.s1) return 0;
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
    if (!r || r.flight || s <= r.s0 || s >= r.s1) return null; // flight: no trench shape
    riftAt(s - r.biomeS0, _rift);
    return { uc: r.uc, halfWidth: _rift[1], rimHalfWidth: _rift[2], depth: _rift[0], s0: r.s0, s1: r.s1, arch: r.arch };
  }

  /** Playable half width at s (the canyon's rim half width in the Rift; elsewhere the track width). */
  halfWidthAt(s) {
    if (this.inFlight(s)) return FLIGHT_HW;
    const r = this.riftAt(s);
    return r ? Math.max(TRACK.halfWidth, r.rimHalfWidth) : TRACK.halfWidth;
  }

  /** Canyon half width at a height above the Rift floor (flying lower is narrower). */
  riftWidthAt(s, clearance) {
    if (this.inFlight(s)) return FLIGHT_HW;
    const r = this.riftAt(s);
    if (!r) return TRACK.halfWidth;
    if (r.depth <= 0) return r.rimHalfWidth;
    // invert riftWall's k = 1 - (1 - t)^2 for the wall height fraction
    const f = Math.min(1, Math.max(0, 1 - clearance / r.depth));
    const t = 1 - Math.sqrt(1 - f);
    return r.rimHalfWidth - t * (r.rimHalfWidth - r.halfWidth);
  }

  /** Flight span (lip to touchdown) of the plan covering s, or null. */
  flightAt(s) {
    const r = this.planAt(s).rift;
    return r && r.flight ? r : null;
  }

  /** True from the run-in kicker (lip - 30 m) to touchdown: where bots fly the line. */
  inFlightSpan(s) {
    const r = this.planAt(s).rift;
    return !!(r && r.flight && s >= r.s0 - 30 && s <= r.s1);
  }

  /** True between the flight lip and touchdown. */
  inFlight(s) {
    const r = this.planAt(s).rift;
    return !!(r && r.flight && s >= r.s0 && s <= r.s1);
  }

  /**
   * Course 2 terrain pace (plans/terrain-course R7 and the biome speed ramp): benches slow you,
   * faces speed you up, and each biome in a lap is faster than the last. 1 on the classic course.
   */
  paceMul(s) {
    if (this.course !== 2) return 1;
    const at = this.layout.biomeAt(Math.max(0, s), this._pAt || (this._pAt = {}));
    const id = BIOMES[at.b].id;
    // The Rift is flown on its own energy model: only the ramp applies there
    return biomeRamp(id) * (id === 'chasm' ? 1 : paceMulForGrade(this.baseYSlope(s)));
  }

  /** Course 2 funnel half-width at s (Infinity outside a funnel). */
  funnelHalfWidth(s) {
    if (this.course !== 2) return Infinity;
    const p = this.planAt(s);
    const F = p.funnels;
    if (!F) return Infinity;
    for (let i = 0; i < F.length; i++) {
      const f = F[i];
      if (s < f.s || s > f.sEnd) continue;
      if (s >= f.taperEnd) return f.hw1;
      const t = (s - f.s) / (f.taperEnd - f.s);
      const k = t * t * (3 - 2 * t);
      return f.hw0 + (f.hw1 - f.hw0) * k;
    }
    return Infinity;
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
    if (this.flight && at.b === FLIGHT_B) return this._flightZone(safeS, at);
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

  /** flight: the wing zone covers lip to touchdown only; the ridge and the Out are open freeride. */
  _flightZone(s, at) {
    const r = this.planAt(s).rift;
    const wing = ZONES.findIndex((z) => z.id === 'wing_corridor');
    const free = ZONES.findIndex((z) => z.id === 'freeride_canyon');
    let idx;
    let a;
    let b;
    if (s < r.s0) { idx = free; a = at.s0; b = r.s0; } else if (s <= r.s1) { idx = wing; a = r.s0; b = r.s1; } else { idx = free; a = r.s1; b = at.s0 + at.len; }
    const zone = ZONES[idx];
    return {
      zone, nextZone: ZONES[(wing + 1) % ZONES.length], zoneIndex: idx, cycle: at.lap, localS: s - a, remaining: b - s,
      worldStartS: a, worldEndS: b, isExclusive: Boolean(zone.exclusive),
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
    if (r.flight && s >= r.s0 && s <= r.s1) {
      // flight: open sky over a real cliff, a 60 m lane, the authored line (PLAN 8.1)
      return {
        inChasm: true, flight: true, depth: 0, edgeProgress: (s - r.s0) / (r.s1 - r.s0), gapStart: r.s0, gapEnd: r.s1,
        upcomingDist: 0, uc: 0, halfWidth: FLIGHT_HW, rimHalfWidth: FLIGHT_HW,
      };
    }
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
    const base = this._crossOffset(s, u);
    if (!this.flight) return base;
    const r = this.planAt(s).rift;
    if (!r || !r.flight || s < r.s0 - 60 || s > r.s1 + 60) return base;
    // flight: flat for 40 m either side of the centre, then rolling gently away (no berm, no
    // channel: the lane is the open crest of the slope); blended in over 60 m before the lip and
    // out over 60 m after touchdown
    const k = s < r.s0 ? smooth01((s - (r.s0 - 60)) / 60) : s > r.s1 ? smooth01(((r.s1 + 60) - s) / 60) : 1;
    const over = Math.max(0, Math.abs(u) - 40);
    const flat = -0.002 * over * over;
    return base + (flat - base) * k;
  }

  _crossOffset(s, u) {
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
