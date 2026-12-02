// Boss jumps, lip-relative (plans/course-pacing 8.1): world s moves with the biome length
// (Phase B), everything measured from the lip must not. Pass the planner class so the same
// snapshot can be taken on another checkout (tests/golden/boss-jumps.json was recorded on the
// base commit before the pacing change).
export const BOSS_SEEDS = [1337, 229, 4242, 90210];
const ABS = new Set(['s', 's0', 's1', 'windupS', 'rampS', 'exitS', 'lipS']);
const round = (x) => Math.round(x * 1000) / 1000;

function rel(v, lip) {
  if (Array.isArray(v)) return v.map((x) => rel(x, lip));
  if (v && typeof v === 'object') {
    const o = {};
    for (const k of Object.keys(v).sort()) {
      if (k === 'id' || k === 'lap') continue;
      const x = v[k];
      o[k] = ABS.has(k) && typeof x === 'number' ? round(x - lip) : rel(x, lip);
    }
    return o;
  }
  return typeof v === 'number' ? round(v) : v;
}

export function bossSnapshot(CoursePlanner, seeds = BOSS_SEEDS, laps = 3) {
  const out = {};
  for (const seed of seeds) {
    const P = new CoursePlanner(seed, { boss: true });
    for (let lap = 0; lap < laps; lap++) {
      out[`${seed}-${lap}`] = P.plan(lap).bossJumps.map((j) => rel(j, j.lipS));
    }
  }
  return out;
}
