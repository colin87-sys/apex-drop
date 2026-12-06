// APEX DROP course pacing analyzer (plans/course-redesign, sections 5.4 and 10.2).
//
//   node tools/course/pacing.mjs [seed ...] [--laps N] [--json]
//
// Streams a course exactly as the game does, places every interactive element at the time the
// biome's design rider reaches it, sums intensity weights with a Gaussian (sigma 0.6 s) and
// reports the pacing metrics that the gates in PLAN.md section 5.4 are written against.
// Works on any CourseGenerator that exposes the standard entity lists.

import { MountainTerrain } from '../../src/sim/terrain.js';
import { CourseGenerator } from '../../src/sim/course.js';
import { BIOMES, TRACK } from '../../src/sim/constants.js';
import { BIOME_DESIGN } from '../../src/sim/grammar.js';

export const INTENSITY = {
  rail: 0.6, kicker: 0.9, rings: 0.8, smash: 0.6, pipe: 0.6,
  mini: 0.5, miniHero: 0.7, pad: 0.3, gate: 0.3,
  thermal: 0.4, needle: 0.7, target: 0.4, chasm: 1.0, crate: 0.3,
  iceArch: 0.95, speedCheck: 0.15, swapGate: 0.1, carveLine: 0.15,
};

// The speed riders really ride each biome at (plans/course-pacing 6.8: BIOME_DESIGN.paceSpeed).
export const DESIGN_SPEED = Object.fromEntries(Object.entries(BIOME_DESIGN).map(([id, d]) => [id, d.paceSpeed]));

/** Collect every interactive element of laps [0, laps) as {s, w, kind}. */
export function collectEvents(seed, laps = 2, step = 5, opts = {}) {
  const terrain = new MountainTerrain(seed, { boss: !!opts.boss, flight: !!opts.flight });
  const course = new CourseGenerator(terrain, seed);
  // Average lap length (laps differ in length when boss jumps are on)
  const lapLen = terrain.layout.lapStart(laps) / laps;
  const ev = new Map();
  const put = (key, s, w, kind) => {
    if (!ev.has(key)) ev.set(key, { s, w, kind });
  };
  // Alternate routes (B-lines, the Rift rim trail) run beside the main line: one rider rides one
  const putMain = (key, x, w, kind) => {
    if (!x.alt) put(key, x.s, w, kind);
  };
  for (let s = 0; s <= lapLen * laps; s += step) {
    course.update(s);
    for (const f of course.features) {
      putMain(`f${f.id}`, f, f.intensity ?? INTENSITY[f.type] ?? 0.5, f.type);
    }
    // A roller train is one interaction: only its first roller counts toward the gaps
    for (const k of course.miniKickers) putMain(`k${k.id}`, k, k.intensity ?? (k.hero ? INTENSITY.miniHero : INTENSITY.mini), k.roller && !k.rollerLead ? 'rollerTail' : 'mini');
    for (const p of course.pads) put(`p${p.id}`, p.s, p.intensity ?? INTENSITY.pad, `pad:${p.kind}`);
    for (const g of course.slalomGates) put(`g${g.id}`, g.s, INTENSITY.gate, 'gate');
    for (const e of course.skyEvents) putMain(`e${e.id}`, e, INTENSITY[e.kind] ?? 0.4, e.kind);
    for (const l of course.chasmLaunchers) put(`c${l.id}`, l.sLip, INTENSITY.chasm, 'chasm');
    for (const o of course.obstacles) if (o.destructible) put(`o${o.id}`, o.s, INTENSITY.crate, 'crate');
    for (const a of course.arches || []) put(`a${a.id}`, a.s, INTENSITY.iceArch, 'iceArch');
    for (const p of course.pickups) if (p.line === 'carve') put(`l${p.id}`, p.s, INTENSITY.carveLine, 'carve');
  }
  // Planned beat segments (jump flights and landings, windups, the Rift's sections) carry their
  // own intensity over their whole span; older generators have none.
  const segments = [];
  if (terrain.planner) {
    for (let lap = 0; lap < laps; lap++) {
      for (const g of terrain.planner.plan(lap).segments) if (g.intensity != null) segments.push(g);
    }
  }
  return { terrain, course, segments, events: [...ev.values()].filter((e) => e.s < lapLen * laps).sort((a, b) => a.s - b.s), lapLen, laps };
}

/** Time (s) at which the design rider reaches every metre, integrating 1/paceSpeed. */
export function timeline(terrain, totalS) {
  const t = new Float64Array(Math.ceil(totalS) + 2);
  let time = 0;
  for (let s = 0; s < t.length; s++) {
    t[s] = time;
    const id = terrain.getBiomeInfo(s).biome.id;
    time += 1 / (DESIGN_SPEED[id] || 55);
  }
  return t;
}

export function analyze(seed, laps = 2, opts = {}) {
  const { terrain, events, segments, lapLen } = collectEvents(seed, laps, 5, opts);
  const totalS = lapLen * laps;
  const T = timeline(terrain, totalS);
  const total = T[Math.min(T.length - 1, Math.round(totalS))];
  const hz = 20;
  const N = Math.ceil(total * hz);
  const I = new Float64Array(N);
  const sigma = 0.6;
  const times = events.map((e) => T[Math.min(T.length - 1, Math.round(e.s))]);
  events.forEach((e, k) => {
    const te = times[k];
    const i0 = Math.max(0, Math.floor((te - 3 * sigma) * hz));
    const i1 = Math.min(N - 1, Math.ceil((te + 3 * sigma) * hz));
    for (let i = i0; i <= i1; i++) {
      const d = i / hz - te;
      I[i] += e.w * Math.exp((-d * d) / (2 * sigma * sigma));
    }
  });
  for (const g of segments) {
    const t0 = T[Math.min(T.length - 1, Math.max(0, Math.round(g.s0)))];
    const t1 = T[Math.min(T.length - 1, Math.max(0, Math.round(g.s1)))];
    const i0 = Math.max(0, Math.floor(t0 * hz));
    const i1 = Math.min(N - 1, Math.ceil(t1 * hz));
    for (let i = i0; i <= i1; i++) {
      // Windups rise toward the lip (rise: [from, to]); other segments hold their intensity
      const v = g.rise ? g.rise[0] + ((g.rise[1] - g.rise[0]) * (i - i0)) / Math.max(1, i1 - i0) : g.intensity;
      if (I[i] < v) I[i] = v;
    }
  }
  let calm = 0, runCalm = 0, maxCalm = 0, runHi = 0, maxHi = 0, peaks = 0, armed = true;
  for (let i = 0; i < N; i++) {
    const v = Math.min(1, I[i]);
    if (v < 0.25) { calm++; runCalm++; maxCalm = Math.max(maxCalm, runCalm); } else runCalm = 0;
    if (v > 0.6) { runHi++; maxHi = Math.max(maxHi, runHi); } else runHi = 0;
    // A peak is a local maximum >= 0.8 that is separated from the previous one by a dip < 0.6
    if (v < 0.6) armed = true;
    if (armed && i > 0 && i < N - 1 && v >= 0.8 && I[i] >= I[i - 1] && I[i] > I[i + 1]) {
      peaks++;
      armed = false;
    }
  }
  // Longest calm per biome visit (needs at least one 4 s calm per biome per the gates)
  const biomeCalm = [];
  {
    let cur = null, run = 0, best = 0;
    for (let i = 0; i < N; i++) {
      const tt = i / hz;
      // find s for time tt (binary search over T)
      let lo = 0, hi = T.length - 1;
      while (lo < hi) { const m = (lo + hi) >> 1; if (T[m] < tt) lo = m + 1; else hi = m; }
      const at = terrain.layout.biomeAt(lo);
      const key = at.lap * BIOMES.length + at.b;
      if (key >= laps * BIOMES.length) break;
      if (key !== cur) { if (cur !== null) biomeCalm.push(best / hz); cur = key; run = 0; best = 0; }
      if (Math.min(1, I[i]) < 0.25) { run++; best = Math.max(best, run); } else run = 0;
    }
    biomeCalm.push(best / hz);
  }
  const gaps = [];
  const gt = times.filter((_, k) => events[k].kind !== 'rollerTail');
  for (let k = 1; k < gt.length; k++) { const g = gt[k] - gt[k - 1]; if (g > 0.05) gaps.push(g); }
  gaps.sort((a, b) => a - b);
  return {
    seed,
    laps,
    lapSeconds: +(total / laps).toFixed(1),
    events: events.length,
    calmShare: +(calm / N).toFixed(3),
    longestCalm_s: +(maxCalm / hz).toFixed(1),
    minBiomeLongestCalm_s: +Math.min(...biomeCalm).toFixed(1),
    longestIntense_s: +(maxHi / hz).toFixed(1),
    peaksPerMin: +(peaks / (total / 60)).toFixed(1),
    medianGap_s: +(gaps[Math.floor(gaps.length / 2)] || 0).toFixed(2),
    p90Gap_s: +(gaps[Math.floor(gaps.length * 0.9)] || 0).toFixed(2),
    curve: I,
    hz,
  };
}

if (typeof process !== 'undefined' && import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  const li = args.indexOf('--laps');
  const laps = li >= 0 ? Number(args[li + 1]) : 2;
  const seeds = args.filter((a, i) => /^\d+$/.test(a) && args[i - 1] !== '--laps').map(Number);
  const out = [];
  for (const seed of seeds.length ? seeds : [1337, 229, 77]) {
    const r = analyze(seed, laps);
    delete r.curve;
    out.push(r);
  }
  if (json) console.log(JSON.stringify(out, null, 1));
  else for (const r of out) console.log(r);
}
