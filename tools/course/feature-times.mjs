// APEX DROP course feature timing (plans/course-pacing, section 8.1).
//
//   node tools/course/feature-times.mjs [seed ...] [--laps N] [--boss] [--ride] [--json]
//
// featureTimes(seed, laps, opts): plan-level timing of every ground biome visit at the biome's
// pace speed (BIOME_DESIGN.paceSpeed): table ramp and design air, rail grind times, the fork
// kicker, rollers, the gap from a touchdown or rail end to the next feature in a set, big-feature
// beats, the arrival calm, big features per visit, the two lines and the share of a visit spent
// on a lip, a rail or wall, in the air and riding.
// rideTimes(seed, laps, flags): the real sim (ApexGame.step) ridden headless by a line-following
// rider on each biome's home vehicle (no pops, tricks or boost), as scripts/ride.mjs did.

import { CoursePlanner } from '../../src/sim/planner.js';
import { BIOME_DESIGN, PACING, featureTiming } from '../../src/sim/grammar.js';
import { flyToTouchdown } from '../../src/sim/air.js';
import { BIOMES, TICK } from '../../src/sim/constants.js';

const FLAT = -0.26;
/** Air time and distance of a launch over flat ground at speed v (air v1 or the v2 float). */
export function flatAir(vy, lipH, v, floated = false) {
  const r = flyToTouchdown((s) => FLAT * s, 0, lipH, vy, FLAT, v, 5, floated);
  return { t: r.t, dist: r.s, apex: r.apex + lipH };
}

const EDGE = 30;
const startOf = (x) => x.rampS ?? x.dropS ?? x.s ?? x.s0;

/** Plan-level timing of the ground biomes of laps [0, laps). */
export function featureTimes(seed, laps = 3, opts = {}) {
  const P = new CoursePlanner(seed, { boss: !!opts.boss });
  const out = {
    tables: [], rails: [], lines: [], forks: [], rollers: [], gaps: [], beats: [], calms: [], visits: [], twoLines: [], acts: [],
  };
  for (let lap = 0; lap < laps; lap++) {
    const p = P.plan(lap);
    const L = P.layout;
    for (const m of p.minDrops) out.acts.push({ lap, id: m.id, act: m.act });
    for (let b = 0; b < BIOMES.length; b++) {
      const id = BIOMES[b].id;
      if (id === 'chasm') continue;
      const D = BIOME_DESIGN[id];
      const vp = D.paceSpeed;
      const s0 = L.biomeStart(lap, b);
      const s1 = s0 + L.biomeLen(lap, b);
      const inB = (x) => startOf(x) >= s0 && startOf(x) < s1;
      const segs = p.segments.filter((g) => g.s0 >= s0 && g.s0 < s1);
      const inSeg = (s, kind) => segs.some((g) => g.kind === kind && s >= g.s0 - 1 && s <= g.s1 + 1);
      const bossS = (p.bossJumps.find((j) => j.lipS > s0 && j.lipS < s1) || {}).windupS ?? Infinity;
      // main-line items [start, end (touchdown / rail end), kind, big]
      const main = [];
      const iv = { lip: [], rail: [], air: [] };
      const chains = new Map();
      for (const j of p.jumps.filter(inB)) {
        const { rampT } = featureTiming(j);
        out.tables.push({ lap, id, size: j.size, rampT, airT: j.airTime, ratio: rampT / j.airTime, band: j.band, biomeBand: j.biomeBand, rampLen: j.lipS - j.rampS });
        main.push({ s: j.rampS, e: j.targetS, kind: 'jump', big: true, windup: p.speedChecks.some((c) => c.jumpId === j.id), j });
        iv.lip.push([j.rampS, j.lipS]);
        iv.air.push([j.lipS, j.targetS]);
      }
      // the three lanes of a fork are one feature (a rider takes one of them)
      for (const fk of p.forks.filter(inB)) main.push({ s: fk.s, e: fk.sEnd, kind: 'fork', big: true });
      for (const f of p.features.filter(inB)) {
        if (f.fork && f.type !== 'kicker') {
          if (f.type === 'rail') out.rails.push({ lap, id, t: f.length / vp, len: f.length, kind: 'fork', shape: f.shape, alt: false, dressed: false });
          continue;
        }
        if (f.type === 'rail') {
          out.rails.push({ lap, id, t: featureTiming(f).grindT, len: f.length, kind: f.railKind || (f.fork ? 'fork' : f.shape), shape: f.box ? 'box' : f.shape, alt: !!f.alt, dressed: !!f.dressed, chainIdx: f.chainIdx, stepTarget: !!f.stepTarget });
          if (f.chainId !== undefined) {
            // a jib line (round 3): its segments, pop gaps and step-down, and it is one feature
            let ln = chains.get(f.chainId);
            if (!ln) chains.set(f.chainId, (ln = { lap, id, alt: !!f.alt, segs: [], gaps: [], shapes: [], step: null, stepAir: null }));
            if (f.stepTarget) ln.stepBox = featureTiming(f).grindT;
            else {
              ln.segs.push(featureTiming(f).grindT);
              ln.shapes.push(f.box ? 'box' : f.shape);
            }
            if (f.hopTo !== undefined && !f.stepDown) ln.gaps.push((f.hopTo - f.sEnd - PACING.jib.snapLead) / vp);
            if (f.stepDown) {
              ln.step = f.stepDown;
              ln.stepAir = flatAir(f.exitVy, f.height, vp).t;
            }
          }
          if (!f.alt) {
            const m = f.chainIdx > 0 ? main.find((x) => x.f && x.f.chainId === f.chainId) : null;
            if (m) m.e = Math.max(m.e, f.sEnd);
            else main.push({ s: f.s, e: f.sEnd, kind: 'rail', big: !f.flow, f });
            iv.rail.push([f.s, f.sEnd]);
            iv.air.push([f.sEnd, f.hopTo !== undefined && !f.stepDown ? f.hopTo - PACING.jib.snapLead : f.sEnd + flatAir(f.exitVy || PACING.railExitVy, f.height, vp).dist]);
          }
        } else if (f.type === 'kicker' && f.fork) {
          const a = flatAir(f.launchVy, f.lipHeight, vp);
          const af = flatAir(f.launchVy, f.lipHeight, vp, true);
          out.forks.push({ lap, id, rampT: f.length / vp, airT: a.t, airFloatT: af.t, hero: !!f.hero });
          iv.lip.push([f.s, f.sEnd]);
          iv.air.push([f.sEnd, f.sEnd + a.dist]);
        } else if (f.type === 'kicker' && f.boss) {
          main.push({ s: f.s, e: f.boss.exitS, kind: 'boss', big: true });
        } else if ((f.type === 'pipe' || f.type === 'smash') && !f.alt) {
          main.push({ s: f.s, e: f.sEnd, kind: f.type, big: !f.flow, f });
          if (f.type === 'pipe') iv.rail.push([f.s, f.sEnd]);
        } else if (f.type === 'rings') {
          main.push({ s: f.s, e: f.sEnd, kind: 'rings', big: true });
          iv.lip.push([f.s, f.s + f.length]);
        }
      }
      let whoops = null;
      for (const k of p.miniKickers.filter(inB)) {
        const a = flatAir(k.launchVy, k.lipHeight, vp);
        if (k.roller) out.rollers.push({ lap, id, airT: a.t });
        if (k.alt) continue;
        // a step-down's kicker belongs to its jib line
        if (k.stepTarget) {
          const m = main.find((x) => x.f && x.f.chainId === k.chainId);
          if (m) m.e = Math.max(m.e, k.s + k.length + a.dist);
          iv.lip.push([k.s, k.s + k.length]);
          iv.air.push([k.s + k.length, k.s + k.length + a.dist]);
          continue;
        }
        iv.lip.push([k.s, k.s + k.length]);
        iv.air.push([k.s + k.length, k.s + k.length + a.dist]);
        // a whoop train (Rhythm) is one big feature; a chained hip is one too
        if (inSeg(k.s, 'Rhythm') && !k.roller && !k.sideHit) {
          if (!whoops) main.push((whoops = { s: k.s, e: k.s + k.length + a.dist, kind: 'whoops', big: true }));
          else whoops.e = k.s + k.length + a.dist;
        } else main.push({ s: k.s, e: k.s + k.length + a.dist, kind: k.chained ? 'hip' : 'mini', big: !!k.chained });
      }
      for (const w of p.bowls.filter(inB)) {
        const td = w.landS + (w.landEnd - w.landS) * 0.45;
        main.push({ s: w.dropS, e: td, kind: 'bowl', big: true });
        iv.air.push([w.lipS, td]);
      }
      for (const pd of p.pads.filter(inB)) main.push({ s: pd.s, e: pd.s + pd.length, kind: 'pad', big: false });
      main.sort((a, c) => a.s - c.s);
      for (const ln of chains.values()) out.lines.push({ ...ln, contact: ln.segs.reduce((x, y) => x + y, 0) });
      const big = main.filter((m) => m.big && m.s < bossS);
      // gaps inside a set: touchdown / rail end -> the next big feature (hops and windups excluded)
      for (let i = 0; i < big.length - 1; i++) {
        const a = big[i];
        const n = big[i + 1];
        if (!['jump', 'rail', 'bowl'].includes(a.kind)) continue;
        const g = (n.s - a.e) / vp;
        if (g > 3 || g < 0) continue; // not in the same set
        if (n.kind === 'jump' && n.windup) continue; // a Build windup is the run-up, not a gap
        out.gaps.push({ lap, id, from: a.kind, to: n.kind, t: g });
      }
      const beats = [];
      for (let i = 1; i < big.length; i++) beats.push((big[i].s - big[i - 1].s) / vp);
      out.beats.push({ lap, id, beats });
      const firstBig = big[0];
      out.calms.push({ lap, id, t: firstBig ? (firstBig.s - s0) / vp : Infinity });
      // shares of the visit at pace speed (the boss run is its own thing: stop at the meter run)
      const end = Math.min(s1, bossS);
      const uni = (arr) => {
        const a = arr.map((x) => [Math.max(s0, x[0]), Math.min(end, x[1])]).filter((x) => x[1] > x[0]).sort((x, y) => x[0] - y[0]);
        let t = 0;
        let e = -Infinity;
        for (const [x, y] of a) {
          const st = Math.max(x, e);
          if (y > st) t += y - st;
          e = Math.max(e, y);
        }
        return t;
      };
      const tot = end - s0;
      const lip = uni(iv.lip);
      const rail = uni(iv.rail);
      const air = uni(iv.air);
      out.visits.push({
        lap, id, big: big.length, bigKinds: big.map((m) => m.kind), seconds: tot / vp,
        share: { lip: (lip / tot) * 100, rail: (rail / tot) * 100, air: (air / tot) * 100, ride: ((tot - lip - rail - air) / tot) * 100 },
      });
      // two lines: something to ride on the other side of every designed jump
      for (const j of p.jumps.filter(inB)) {
        const other = [...p.features, ...p.miniKickers].filter((f) => f.alt && f.type !== 'kicker' && f.s < j.exitS && (f.sEnd ?? f.s + f.length) > j.rampS && Math.abs(f.u - j.u) >= 12 && Math.sign(f.u) !== Math.sign(j.u));
        out.twoLines.push({ lap, id, size: j.size, u: j.u, ok: other.length > 0 });
      }
    }
  }
  return out;
}

const HOME = { alpine: 'board', canyon: 'bike', chasm: 'wing', sunset: 'ski' };

/** Ride the real sim over laps [0, laps) and time ramps, airs, rails and landing grades. */
export async function rideTimes(seed, laps = 1, flags = {}) {
  const { ApexGame } = await import('../../src/sim/game.js');
  const { railU, railT } = await import('../../src/sim/rails.js');
  const g = new ApexGame({ seed, vehicle: 'board', ...flags });
  const res = { ramps: [], airs: [], rails: [], grades: [], share: {}, seconds: 0 };
  const orig = g._launchAir.bind(g);
  let src = null;
  g._launchAir = (vy, pp, source, fr, jump) => {
    src = { source, size: jump ? jump.size : null, band: jump ? jump.band : null, v: g.speed };
    return orig(vy, pp, source, fr, jump);
  };
  const end = g.terrain.layout.lapStart(laps);
  let prev = 'ground';
  let kick = null;
  let kickT = 0;
  let airT0 = 0;
  let airH = 0;
  let airSrc = null;
  let railT0 = 0;
  let n = 0;
  while (g.s < end && n++ < 60 * 600) {
    const id = g.terrain.getBiomeInfo(g.s).biome.id;
    if (g.vehicle !== HOME[id] && (g.mode === 'ground' || (g.vehicle === 'wing' && id !== 'chasm' && !g.fl))) g.swapVehicle(HOME[id]);
    let best = null;
    const look = g.speed * 2.2;
    for (const f of g.course.features) {
      if (f.alt || f.sEnd < g.s + 2 || f.s > g.s + look) continue;
      if (f.type === 'smash' && g.vehicle !== 'bike') continue;
      if (!best || f.s < best.s) best = f;
    }
    for (const k of g.course.miniKickers) {
      if (k.alt || k.s + k.length < g.s || k.s > g.s + look) continue;
      if (!best || k.s < best.s) best = k;
    }
    const tu = best ? (best.type === 'rail' ? railU(best, railT(best, Math.max(best.s, g.s))) : best.u) : g.u;
    g.step(TICK, { steer: Math.max(-1, Math.min(1, (tu - g.u) * 0.5)) });
    g.consumeEvents();
    const sh = (res.share[id] ||= { ground: 0, ramp: 0, air: 0, rail: 0, pipe: 0, n: 0 });
    sh.n++;
    if (g.mode === 'ground' && g.onKicker) sh.ramp++;
    else if (g.mode === 'ground' || g.mode === 'wipeout') sh.ground++;
    else sh[g.mode] = (sh[g.mode] || 0) + 1;
    if (g.mode === 'ground' && g.onKicker) {
      if (kick !== g.onKicker) {
        kick = g.onKicker;
        kickT = 0;
      }
      kickT += TICK;
    } else if (kick) {
      const k = kick;
      const kind = k.boss ? 'boss' : k.jump ? k.jump.size : k.fork ? 'fork' : k.type === 'rings' ? 'rings' : k.roller ? 'roller' : k.sideHit ? 'side' : 'mini';
      if (kickT > 0.04) res.ramps.push({ id, kind, t: kickT });
      kick = null;
    }
    if (g.mode === 'air' && prev !== 'air') {
      airT0 = g.time;
      airH = 0;
      airSrc = src;
    }
    if (g.mode === 'air') airH = Math.max(airH, g.h);
    if (prev === 'air' && g.mode !== 'air' && id !== 'chasm' && g.vehicle !== 'wing' && airSrc) {
      res.airs.push({ id, source: airSrc.source, size: airSrc.size, t: g.time - airT0, h: airH });
      if (airSrc.size && airSrc.source === 'MEGA KICKER') {
        const inBand = airSrc.v >= airSrc.band[0] && airSrc.v <= airSrc.band[1] + 0.5;
        res.grades.push({ id, size: airSrc.size, grade: g.mode === 'ground' ? g.lastLandingGrade : g.mode, v: airSrc.v, inBand });
      }
    }
    if (g.mode === 'rail' && prev !== 'rail') railT0 = g.time;
    if (prev === 'rail' && g.mode !== 'rail') res.rails.push({ id, t: g.time - railT0 });
    prev = g.mode;
  }
  res.seconds = g.time;
  return res;
}

// ---------------------------------------------------------------------------------------------
const q = (a, p) => {
  if (!a.length) return NaN;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(s.length * p))];
};
export const median = (a) => q(a, 0.5);
const fmt = (a) => (a.length ? `n=${String(a.length).padStart(4)} min ${Math.min(...a).toFixed(2)} med ${median(a).toFixed(2)} max ${Math.max(...a).toFixed(2)}` : 'n=0');

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const laps = args.includes('--laps') ? +args[args.indexOf('--laps') + 1] : 3;
  const seeds = args.filter((a, i) => /^\d+$/.test(a) && args[i - 1] !== '--laps').map(Number);
  if (!seeds.length) seeds.push(1337, 229, 77, 4242, 9001, 31337, 5, 12);
  const boss = args.includes('--boss');
  const all = { tables: [], rails: [], lines: [], forks: [], rollers: [], gaps: [], beats: [], calms: [], visits: [], twoLines: [], acts: [] };
  for (const seed of seeds) {
    const r = featureTimes(seed, laps, { boss });
    for (const k of Object.keys(all)) all[k].push(...r[k]);
  }
  const rows = {};
  const add = (k, v) => (rows[k] ||= []).push(v);
  for (const t of all.tables) {
    add(`${t.id} table ${t.size} ramp s`, t.rampT);
    add(`${t.id} table ${t.size} air s`, t.airT);
    add(`table ramp/air`, t.ratio);
  }
  for (const r of all.rails) {
    add(`${r.id} rail grind s`, r.t);
    add(`rail ${r.kind} s`, r.t);
  }
  for (const l of all.lines) {
    add(`${l.id} jib line segments`, l.segs.length);
    add(`${l.id} jib line contact s`, l.contact);
    for (const t of l.segs) add('jib segment grind s', t);
    for (const t of l.gaps) add('jib pop gap s', t);
    if (l.stepAir) add(`jib step-down air s (${l.step})`, l.stepAir);
  }
  for (const f of all.forks) {
    add('fork kicker ramp s', f.rampT);
    add('fork kicker air s (v1 / float)', f.airT);
    add('fork kicker air float s', f.airFloatT);
  }
  for (const r of all.rollers) add('roller air s', r.airT);
  for (const g of all.gaps) add(`${g.id} gap in a set s (${g.from}->next)`, g.t);
  for (const b of all.beats) add(`${b.id} big beat median s`, median(b.beats));
  for (const b of all.beats) for (const x of b.beats) add(`${b.id} big beat s (pooled)`, x);
  for (const c of all.calms) add(`${c.id} arrival calm s`, c.t);
  for (const v of all.visits) {
    add(`${v.id} big features per visit`, v.big);
    add(`${v.id} visit seconds`, v.seconds);
    for (const [k, x] of Object.entries(v.share)) add(`${v.id} share ${k} %`, x);
  }
  if (args.includes('--json')) {
    const o = {};
    for (const [k, a] of Object.entries(rows)) o[k] = { n: a.length, min: Math.min(...a), med: median(a), max: Math.max(...a) };
    o.twoLines = { tables: all.twoLines.length, missing: all.twoLines.filter((t) => !t.ok).length };
    o.fallbacks = all.acts.filter((a) => a.act === 'fallback').length;
    console.log(JSON.stringify(o, null, 1));
  } else {
    console.log(`=== feature times: ${seeds.length} seeds x ${laps} laps, boss ${boss}, seconds at pace speed ===`);
    for (const k of Object.keys(rows).sort()) console.log(k.padEnd(48), fmt(rows[k]));
    const longShare = all.rails.filter((r) => r.t >= 2.6).length / all.rails.length;
    const stubShare = all.rails.filter((r) => r.t < 1.3).length / all.rails.length;
    console.log(`rails: ${(longShare * 100).toFixed(1)} % at 2.6 s or more, ${(stubShare * 100).toFixed(1)} % under 1.3 s`);
    const shapes = {};
    for (const r of all.rails) shapes[r.shape] = (shapes[r.shape] || 0) + 1;
    console.log(`rail shapes: ${JSON.stringify(shapes)}`);
    const nl = all.lines.length;
    console.log(`jib lines: ${nl}, ${all.lines.filter((l) => l.segs.length === 3).length} of 3 segments, ${all.lines.filter((l) => l.step).length} end in a step-down; singles ${all.rails.filter((r) => r.chainIdx === undefined).length}`);
    for (const l of all.lines.slice(0, 6)) console.log('  e.g.', l.id, l.shapes.join(' > '), l.segs.map((t) => t.toFixed(2)).join('/'), 'gaps', l.gaps.map((t) => t.toFixed(2)).join('/'), l.step ? `step-down ${l.step}` : '');
    console.log(`two lines: ${all.twoLines.filter((t) => !t.ok).length} of ${all.twoLines.length} tables have nothing on the other side`);
    console.log(`acts: ${all.acts.filter((a) => a.act === 'fallback').length} fallbacks`);
  }
  if (args.includes('--ride')) {
    for (const [name, flags] of [['live', {}], ['air2', { air: 2 }], ['test', { handling: 2, air: 2, balance: 2, boss: true }]]) {
      const R = { ramps: {}, airs: {}, rails: [], grades: {}, share: {} };
      for (const seed of seeds.slice(0, 4)) {
        const r = await rideTimes(seed, 1, flags);
        for (const x of r.ramps) (R.ramps[`${x.id} ${x.kind}`] ||= []).push(x.t);
        for (const x of r.airs) if (x.size || /ROLLER|EXIT|BOWL/.test(x.source)) (R.airs[`${x.id} ${x.source} ${x.size || ''}`] ||= []).push(x.t);
        R.rails.push(...r.rails.map((x) => x.t));
        for (const x of r.grades) R.grades[x.grade] = (R.grades[x.grade] || 0) + 1;
        for (const [id, sh] of Object.entries(r.share)) {
          const S = (R.share[id] ||= { ground: 0, ramp: 0, air: 0, rail: 0, pipe: 0, n: 0 });
          for (const k of Object.keys(sh)) S[k] = (S[k] || 0) + sh[k];
        }
        console.log(`  ride ${name} seed ${seed}: ${r.seconds.toFixed(1)} s`);
      }
      console.log(`--- real ride, ${name} ${JSON.stringify(flags)} ---`);
      for (const k of Object.keys(R.ramps).sort()) console.log('ramp', k.padEnd(40), fmt(R.ramps[k]));
      for (const k of Object.keys(R.airs).sort()) console.log('air', k.padEnd(41), fmt(R.airs[k]));
      console.log('rail grind'.padEnd(46), fmt(R.rails));
      console.log('grades', JSON.stringify(R.grades));
      for (const [id, S] of Object.entries(R.share)) console.log('share', id, ['ground', 'ramp', 'air', 'rail', 'pipe'].map((k) => `${k} ${((S[k] / S.n) * 100).toFixed(1)}`).join(' '));
    }
  }
}


