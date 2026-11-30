// APEX DROP — Deterministic hashing helpers for the simulation.
// No Math.random / Date / performance.now: every roll is a pure function of its inputs,
// so the same seed and the same inputs always replay the same race.

/** 32-bit integer hash of any number of integer keys (murmur3-style finaliser per key). */
export function hash32(...keys) {
  let h = 0x9e3779b9;
  for (let i = 0; i < keys.length; i++) {
    let k = Math.imul(keys[i] | 0, 0xcc9e2d51);
    k = (k << 15) | (k >>> 17);
    k = Math.imul(k, 0x1b873593);
    h ^= k;
    h = (h << 13) | (h >>> 19);
    h = (Math.imul(h, 5) + 0xe6546b64) | 0;
  }
  h ^= keys.length;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** Uniform float in [0, 1) from integer keys. */
export function rand01(...keys) {
  return hash32(...keys) / 4294967296;
}

/** Uniform float in [lo, hi) from integer keys. */
export function randRange(lo, hi, ...keys) {
  return lo + (hi - lo) * rand01(...keys);
}

/** Small seeded PRNG (same algorithm the course generator uses). */
export function mulberry32(a) {
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- course planner RNG (plans/course-redesign, section 7.2) ----------
// Every unit of course work gets its own generator seeded from (seed, lap, biome, salt), so
// nothing depends on update order, frame rate, pruning or when a client joined. The course keeps
// its own hash (it folds in the high word of large keys) so its plans stay bit-identical.

/** 32-bit hash of course keys (murmur3-style finaliser per word, high word folded in). */
export function courseHash32(...parts) {
  let h = 0x9e3779b9;
  for (const p of parts) {
    let k = Math.imul((p | 0) ^ ((p / 4294967296) | 0), 0xcc9e2d51);
    k = (k << 15) | (k >>> 17);
    k = Math.imul(k, 0x1b873593);
    h ^= k;
    h = (h << 13) | (h >>> 19);
    h = (Math.imul(h, 5) + 0xe6546b64) | 0;
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** A small RNG helper bound to one unit of course work. */
export function rngFor(...parts) {
  const next = mulberry32(courseHash32(...parts) >>> 0);
  return {
    next,
    range: (lo, hi) => lo + (hi - lo) * next(),
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
    sign: () => (next() < 0.5 ? -1 : 1),
  };
}
