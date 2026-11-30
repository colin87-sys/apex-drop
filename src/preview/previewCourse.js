// APEX DROP — level previewer: a scrubbable course window (no three.js).
//
// The game's CourseGenerator streams forward only (it spawns ahead of the player and prunes
// behind). A timeline scrubs both ways, so this window rebuilds the same lists for any s from
// the lap planner directly, using the generator's own spawn rules (STREAMED end coordinates),
// so the renderers see exactly the entities the game would have loaded at that point.

import { STREAMED } from '../sim/course.js';
import { LAP_LENGTH } from '../sim/planner.js';

export const SPAWN_AHEAD = 460;
export const PRUNE_BEHIND = 90;
const KEYS = Object.keys(STREAMED);

export class PreviewCourse {
  constructor(terrain) {
    this.terrain = terrain;
    for (const k of KEYS) this[k] = [];
    this._key = '';
  }

  /** Load the entities the game would hold with the player at s. */
  update(s, ahead = SPAWN_AHEAD, behind = PRUNE_BEHIND) {
    const lo = s - behind;
    const hi = s + ahead;
    const key = `${Math.round(lo)}:${Math.round(hi)}`;
    if (key === this._key) return;
    this._key = key;
    const l0 = Math.max(0, Math.floor(lo / LAP_LENGTH));
    const l1 = Math.max(0, Math.floor(hi / LAP_LENGTH));
    for (const k of KEYS) this[k] = [];
    for (let lap = l0; lap <= l1; lap++) {
      const plan = this.terrain.planner.plan(lap);
      for (const k of KEYS) {
        const end = STREAMED[k];
        for (const x of plan[k]) {
          // jump records carry rampS rather than s (the game's window skips them: see the PR notes)
          const start = x.s ?? x.s0 ?? x.rampS;
          if (start <= hi && end(x) > lo) this[k].push(x);
        }
      }
    }
  }

  isInLull(s) {
    return this.lulls.some((l) => s >= l.s && s <= l.sEnd);
  }

  jumpAt(s) {
    return this.jumps.find((j) => s >= j.rampS && s <= j.exitS) || null;
  }

  segmentAt(s) {
    let best = null;
    for (const g of this.segments) if (s >= g.s0 && s <= g.s1 && (!best || g.s0 >= best.s0)) best = g;
    return best;
  }

  speedCheckAt(s) {
    return this.speedChecks.find((c) => s >= c.s && s <= c.sEnd) || null;
  }

  getUpcomingFork(playerS) {
    let best = null;
    for (const f of this.forks) {
      const dist = f.s - playerS;
      if (dist > -12 && dist < 175 && (!best || dist < best.dist)) best = { fork: f, dist };
    }
    return best;
  }
}

/** Phrase (capitalised segment kind: Calm, Build, Chain, ...) and beat at s, from the lap plan. */
export function phraseAt(terrain, s) {
  const plan = terrain.planner.plan(Math.max(0, Math.floor(s / LAP_LENGTH)));
  let phrase = null;
  let beat = null;
  for (const g of plan.segments) {
    if (s < g.s0 || s > g.s1) continue;
    const isPhrase = /^[A-Z]/.test(g.kind); // phrases and Rift sections; beats are lower case
    if (isPhrase) {
      if (!phrase || g.s0 >= phrase.s0) phrase = g;
    } else if (!beat || g.s0 >= beat.s0) beat = g;
  }
  return { phrase, beat };
}
