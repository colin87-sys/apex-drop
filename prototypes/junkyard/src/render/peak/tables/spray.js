// PEAK PARK AAA look: snow spray (owner: WP4). Pure data. Read through LOOK.aaa.spray (PLAN.md 2.9; numbers from SHREDDERS_SNOW_RESEARCH.md 2).
// Sizes in m (sprite diameter), lives in s, speeds in m/s. A [a, b] pair is a random range; `slow` / `fast` pairs are lerped by
// speedLerp = clamp((vReal - speedLerp[0]) / (speedLerp[1] - speedLerp[0])).
export const SPRAY = {
  on: true, // false: createPeakSpray reports inactive and effects.js keeps today's emitters
  pool: { low: 256, medium: 512, high: 768 }, // live particles (ring), one instanced draw call
  cloudCap: { low: 30, medium: 60, high: 90 }, // live cloud sprites (the big soft ones: the overdraw)
  spawnCap: 60, // spawns written per frame (60 x 64 B = 3.8 KB upload, PLAN acceptance < 4 KB)
  nearFade: 2.2, // m: a sprite fades out inside this distance of the camera (from 0.35 x; the chase camera sits 3.5 m behind the board)
  maxScreen: 0.15, // a sprite's on-screen diameter at most this share of the screen height
  speedLerp: [5, 30],
  minSpeed: 1.5, // no continuous spray below this (m/s)
  // the powder weight d is powderAt's (peak/powder.js: the game's groomed / deep rule, soft edged: 0 on a piste, 1 in deep snow). null: no
  // further curve
  powderCurve: null,
  // motion per kind: drag k (1/s), gravity g (m/s^2), growth (end size / start size), peak alpha, sprite (0-2 billows, 3 grains)
  kinds: {
    // (round 5: more drag, a little weight, thinner. With drag 0.45 and the rider's whole speed the cloud travelled with the rider and rose over
    //  it: from the chase camera the legs and the trench were inside it for the whole ride)
    cloud: { k: 1.3, g: 1.4, grow: 1.8, alpha: 0.72, sprite: 0 },
    plume: { k: 0.8, g: 2.5, grow: 1.9, alpha: 0.95, sprite: 1 },
    nose: { k: 0.7, g: 1.0, grow: 1.8, alpha: 0.8, sprite: 2 },
    clump: { k: 0.5, g: 9.8, grow: 1.0, alpha: 0.95, sprite: 3 },
    crystal: { k: 1.6, g: 3.0, grow: 1.6, alpha: 0.55, sprite: 3 },
    sheet: { k: 2.4, g: 3.5, grow: 1.7, alpha: 0.45, sprite: 2 },
    spark: { k: 0.4, g: 9.8, grow: 0.8, alpha: 0.9, sprite: 3, tint: 1 },
    dust: { k: 2.8, g: 0.3, grow: 2.0, alpha: 0.35, sprite: 0, tint: 1 },
    puff: { k: 1.6, g: 4.0, grow: 1.9, alpha: 0.7, sprite: 1 }, // effects.js's event puffs (pops, pumps, hits, presses, the coil, tree dumps)
  },
  // powder (weighted by d): every 0.6 m of travel
  powder: {
    step: 0.6,
    // the low trailing cloud is a V wake: one roll each side of the tail, thrown `out` m/s sideways from `side` m off the centre line, so the
    // trench between them stays in view from behind (round 5; it was one cloud on the centre line, as tall as the rider)
    cloud: { n: 2, size: { slow: [0.4, 0.6], fast: [0.5, 0.75] }, life: { slow: [0.45, 0.75], fast: [0.45, 0.75] }, vel: [0.2, 0.7], up: [0.3, 0.9], inherit: { slow: [0.5, 0.7], fast: [0.7, 0.85] },
      side: 0.5, out: [1.4, 2.2] },
    nose: { n: 1, size: { slow: [0.3, 0.45], fast: [0.4, 0.55] }, life: [0.35, 0.6], vel: [1.2, 2.4], up: [0.1, 0.4], inherit: [0.85, 0.95] },
    clump: { n: 3, size: [0.03, 0.1], life: [0.45, 0.9], vel: [1.0, 3.5], up: [1.2, 3.0], inherit: [0.8, 1.0] },
    // carving: a plume thrown to the outside of the turn, dir (0.4 back, 0.5 up, 0.4 out) in board space, and 2 more clumps
    plume: { n: 2.5, size: { slow: [0.45, 0.6], fast: [0.55, 0.85] }, life: { slow: [0.5, 0.8], fast: [0.5, 0.9] }, vel: { slow: [2.0, 2.8], fast: [2.6, 3.5] }, inherit: [0.85, 1.0] },
    carveClump: { n: 2, size: [0.03, 0.1], life: [0.5, 1.0], vel: [2.0, 3.5], inherit: [0.9, 1.1] },
  },
  // groomed (weighted by 1 - d): every 0.1 m; crystals ramp in from speedLerp 0 to 0.3
  groomed: {
    step: 0.1,
    crystal: { n: 0.15, size: [0.12, 0.22], life: [0.25, 0.45], vel: [0.4, 1.4], up: [0.2, 0.7], inherit: [0.35, 0.55] },
    // a hard carve over 10 m/s: a thin side sheet and more crystals
    carveFrom: 10,
    sheet: { n: 0.3, size: [0.18, 0.3], life: [0.18, 0.35], vel: [1.2, 2.4], inherit: [0.4, 0.6] },
    carveCrystal: { n: 0.15 },
  },
  // rock (weight > 0.5 replaces the snow layers): every 0.2 m
  rock: { step: 0.2, spark: { n: 2, size: [0.01, 0.06], life: [0.1, 0.3], vel: [1, 3] }, dust: { n: 0.25, size: [0.4, 0.7], life: [0.4, 0.7] } },
  // landing splash: real vertical impact over `from` m/s; count scaled by impact / full, velocities x velMul; groomed gets `groomedShare` of the count
  splash: { from: 5, full: 15, count: [15, 30], velMul: 2, groomedShare: 0.25, soft: 5 }, // soft: puffs for a softer landing in powder (x d)
};
