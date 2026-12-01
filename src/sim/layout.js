// APEX DROP — course layout: where each lap and each biome starts and how long it is.
//
// Without boss jumps every biome is TRACK.biomeLength long and every lap is four of them. With
// boss jumps on (plans/boss-jumps), a biome that ends in a boss jump grows by the jump's own
// footprint (windup, kicker, flight and landing), so the biome's full act of features still fits
// in front of it. Laps past the third reuse the third lap's sizes, so every lap from the third on
// has the same length. Pure function of the boss flag: every client builds the same layout.

import { BIOMES, TRACK } from './constants.js';
import { BIOME_DESIGN } from './grammar.js';
import { flightFor } from './flight.js';
import { BOSS_FINALE_WINDUP_S, BOSS_KICKER, BOSS_RUN_S, BOSS_WINDUP_S, bossNumber, bossPerchExtra, bossTierTargets, isFinale } from './boss.js';

const BL = TRACK.biomeLength;
const NB = BIOMES.length;
/** Metres of grade blend after a boss landing (matches the planner's LAND_TRANSITION). */
export const BOSS_EXIT_BLEND = 26;

/**
 * Metres from the start of boss n's meter run (BOSS_RUN_S of features before the windup) to the end
 * of its landing transition, at design speed v.
 */
export function bossFootprintM(n, v, lap) {
  const tg = bossTierTargets(n);
  const top = tg.APEX || tg.LEGEND;
  const windup = (isFinale(n) ? BOSS_FINALE_WINDUP_S : BOSS_WINDUP_S[Math.min(lap, 2)]) * v;
  return BOSS_RUN_S * v + windup + BOSS_KICKER.rampLen + top.x1 + 16 + bossPerchExtra(n) + BOSS_EXIT_BLEND;
}

export class CourseLayout {
  constructor(opts = {}) {
    // flight (plans/flight-paths, behind ?flight=1) turns boss on and replaces the chasm biome
    this.flight = !!opts.flight;
    this.boss = !!opts.boss || this.flight;
    // Biome lengths for laps 0, 1 and 2 (lap 2's repeat from then on)
    this.lens = [];
    for (let lap = 0; lap < 3; lap++) {
      const row = [];
      for (let b = 0; b < NB; b++) {
        const n = this.boss ? bossNumber(lap, b) : 0;
        const extra = n ? Math.ceil(bossFootprintM(n, BIOME_DESIGN[BIOMES[b].id].designSpeed, lap)) : 0;
        // flight: the chasm biome is the flight biome, as long as its design
        if (this.flight && BIOMES[b].id === 'chasm') row.push(flightFor(lap).biomeLen);
        else row.push(BL + extra);
      }
      this.lens.push(row);
    }
    this.lapLens = this.lens.map((row) => row.reduce((a, x) => a + x, 0));
    this.lapStarts = [0, this.lapLens[0], this.lapLens[0] + this.lapLens[1]];
    this.uniform = !this.boss;
  }

  /** Length of biome b on lap `lap`. */
  biomeLen(lap, b) {
    return this.lens[Math.min(lap, 2)][b];
  }

  lapLen(lap) {
    return this.lapLens[Math.min(lap, 2)];
  }

  lapStart(lap) {
    if (lap <= 2) return this.lapStarts[Math.max(0, lap)];
    return this.lapStarts[2] + (lap - 2) * this.lapLens[2];
  }

  /** Lap containing s (0-based). */
  lapOf(s) {
    if (s <= 0) return 0;
    if (s < this.lapStarts[1]) return 0;
    if (s < this.lapStarts[2]) return 1;
    return 2 + Math.floor((s - this.lapStarts[2]) / this.lapLens[2]);
  }

  biomeStart(lap, b) {
    let s = this.lapStart(lap);
    const row = this.lens[Math.min(lap, 2)];
    for (let i = 0; i < b; i++) s += row[i];
    return s;
  }

  /** { lap, b, s0, len, localS } for distance s. */
  biomeAt(s, out = {}) {
    const safe = Math.max(0, s);
    const lap = this.lapOf(safe);
    const row = this.lens[Math.min(lap, 2)];
    let s0 = this.lapStart(lap);
    let b = 0;
    while (b < NB - 1 && safe >= s0 + row[b]) {
      s0 += row[b];
      b++;
    }
    out.lap = lap;
    out.b = b;
    out.s0 = s0;
    out.len = row[b];
    out.localS = safe - s0;
    return out;
  }
}

/** Shared layouts (one per flag combination; flight implies boss). */
const LAYOUTS = new Map();
export function courseLayout(boss = false, flight = false) {
  const k = flight ? 'flight' : !!boss;
  if (!LAYOUTS.has(k)) LAYOUTS.set(k, new CourseLayout({ boss: !!boss || !!flight, flight: !!flight }));
  return LAYOUTS.get(k);
}
