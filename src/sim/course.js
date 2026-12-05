// APEX DROP — Course window over the lap planner (plans/course-redesign, section 7).
//
// The planner (planner.js) designs each lap as a pure function of (seed, lap): act templates,
// phrases, designed jumps, the Rift. This class streams that plan into the live entity lists the
// sim and renderers already read (features, forks, miniKickers, pads, ...), spawning ahead of the
// player and pruning behind exactly like the old generator, so every legacy consumer keeps
// working. Mutable flags (triggered, collected, smashed) live on this window's own copies.

import { CoursePlanner } from './planner.js';

export { COURSE_VERSION } from './grammar.js';

const SPAWN_AHEAD = 460;
const PRUNE_BEHIND = 90;

/** Lists streamed from the plan, with each item's end coordinate for pruning. */
export const STREAMED = {
  forks: (x) => x.sEnd,
  features: (x) => x.sEnd,
  chasmLaunchers: (x) => x.sEnd,
  zoneGates: (x) => x.s,
  pads: (x) => x.s + x.length,
  skyEvents: (x) => x.s,
  obstacles: (x) => x.s,
  pickups: (x) => x.s,
  slalomGates: (x) => x.s,
  miniKickers: (x) => x.s + x.length,
  lulls: (x) => x.sEnd,
  arches: (x) => x.s1,
  speedChecks: (x) => x.sEnd,
  jumps: (x) => x.exitS,
  bossJumps: (x) => x.exitS,
  bowls: (x) => x.exitS,
  segments: (x) => x.s1,
  anchors: (x) => x.s + x.length,
  // course 2 only (plans/terrain-course): hoops and jump-overs, and funnels
  stunts: (x) => x.sEnd,
  funnels: (x) => x.sEnd,
};
const KEYS = Object.keys(STREAMED);

export class CourseGenerator {
  constructor(terrain, seed = 1337) {
    this.terrain = terrain;
    this.seed = seed;
    this.planner = terrain && terrain.planner && terrain.planner.seed === seed >>> 0 ? terrain.planner : new CoursePlanner(seed, { boss: !!(terrain && terrain.boss), flight: !!(terrain && terrain.flight), course: terrain && terrain.course === 2 ? 2 : 1 });
    for (const k of KEYS) this[k] = [];
    this._loaded = new Map(); // lap -> { lists (cloned), cursor per key }
    this._doneLaps = new Set();
  }

  _lapWindow(lap) {
    let w = this._loaded.get(lap);
    if (!w) {
      const plan = this.planner.plan(lap);
      const src = {};
      for (const k of KEYS) src[k] = plan[k] || [];
      // One clone keeps shared references (fork lanes -> features, kicker -> jump record)
      const lists = structuredClone(src);
      const cursor = {};
      for (const k of KEYS) cursor[k] = 0;
      w = { lists, cursor };
      this._loaded.set(lap, w);
    }
    return w;
  }

  /** Advance the window to cover the horizon ahead of playerS and prune behind. */
  update(playerS) {
    const horizon = playerS + SPAWN_AHEAD;
    const behind = playerS - PRUNE_BEHIND;
    const lap0 = this.terrain.layout.lapOf(Math.max(0, behind));
    const lap1 = this.terrain.layout.lapOf(Math.max(0, horizon));
    for (let lap = lap0; lap <= lap1; lap++) {
      if (this._doneLaps.has(lap)) continue;
      const w = this._lapWindow(lap);
      let done = true;
      for (const k of KEYS) {
        const arr = w.lists[k];
        let i = w.cursor[k];
        const end = STREAMED[k];
        while (i < arr.length && (arr[i].s ?? arr[i].s0) <= horizon) {
          if (end(arr[i]) > behind) this[k].push(arr[i]);
          i++;
        }
        w.cursor[k] = i;
        if (i < arr.length) done = false;
      }
      if (done) {
        this._doneLaps.add(lap);
        this._loaded.delete(lap);
      }
    }
    for (const k of KEYS) {
      const end = STREAMED[k];
      const arr = this[k];
      if (arr.length && end(arr[0]) <= behind) this[k] = arr.filter((x) => end(x) > behind);
    }
    if (this.pickups.length) this.pickups = this.pickups.filter((p) => !p.collected);
    // Keep the done-set small on long runs
    if (this._doneLaps.size > 8) for (const l of this._doneLaps) if (l < lap0) this._doneLaps.delete(l);
  }

  /** True while the player is on an open tuck run (speed-build lull) */
  isInLull(s) {
    for (const l of this.lulls) {
      if (s >= l.s && s <= l.sEnd) return true;
    }
    return false;
  }

  /** Designed jump whose kicker or landing covers s (null if none). */
  jumpAt(s) {
    for (const j of this.jumps) if (s >= j.rampS && s <= j.exitS) return j;
    return null;
  }

  /** Phrase/beat segment at s (for HUD, music and camera). */
  segmentAt(s) {
    let best = null;
    for (const g of this.segments) if (s >= g.s0 && s <= g.s1 && (!best || g.s0 >= best.s0)) best = g;
    return best;
  }

  /** Active speed-check zone at s (windups before L/XL jumps). */
  /** The boss jump whose windup, flight or landing covers s (behind ?boss=1). */
  bossAt(s) {
    for (const b of this.bossJumps) if (s >= b.windupS && s <= b.exitS) return b;
    return null;
  }

  speedCheckAt(s) {
    for (const c of this.speedChecks) if (s >= c.s && s <= c.sEnd) return c;
    return null;
  }

  /** Return the nearest upcoming 3-feature fork ahead of `playerS` (for HUD 3-Lane Radar!) */
  getUpcomingFork(playerS) {
    let best = null;
    for (const f of this.forks) {
      const dist = f.s - playerS;
      if (dist > -12 && dist < 175) {
        if (!best || dist < best.dist) best = { fork: f, dist };
      }
    }
    return best;
  }
}
