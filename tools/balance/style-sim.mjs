// APEX DROP — vehicle balance harness (measurement only, no game code changes).
// Drives the real headless ApexGame through full bots-v2 races with a scripted "skilled" autopilot that rides
// each vehicle its own way (seeks rails / gates / crates / rings, does tricks, butters, tucks...).
// Reports finish place and time, score, where the points came from, and how often APEX was filled.
//
//   node tools/balance/style-sim.mjs                 # all plans, 6 seeds
//   node tools/balance/style-sim.mjs cue,mono:ski 3  # chosen plans, 3 seeds
//   BAL_JSON=out.json node tools/balance/style-sim.mjs
//
// Plans: cue (swap to the HUD pick), mono:<veh> (that vehicle everywhere, wingsuit only over chasms),
// zone (exclusive-zone vehicle, else the biome's best). Modifiers after '+': tuck (ski: tuck instead of carve
// flow when idle), nostyle (no manual/butter/wheelie/carve-flow filler), noapex (never press APEX).
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ApexGame } from '../../src/sim/game.js';
import { TICK, TRACK } from '../../src/sim/constants.js';
import { suitsTerrain } from '../../src/sim/balance.js';

const ALL_PLANS = ['cue', 'zone', 'mono:board', 'mono:ski', 'mono:ski+tuck', 'mono:bike', 'cue+holdski', 'cue+noapex'];
export const SEEDS = [2026, 4242, 777, 1337, 9001, 31337, 555, 8080, 1234, 999];
const BASE_OPTS = { massDrop: true, packSize: 32, bots: 2, handling: 2, air: 2, race: 'finish' };

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function parsePlan(name) {
  const [base, ...mods] = name.split('+');
  const [kind, veh] = base.split(':');
  return { name, kind, veh, tuck: mods.includes('tuck'), nostyle: mods.includes('nostyle'), noapex: mods.includes('noapex'), hold: mods.includes('hold'), holdski: mods.includes('holdski') };
}

/** Which vehicle the plan wants right now. */
function wantedVehicle(g, plan) {
  const chasm = g.terrain.getChasmInfo(g.s);
  const nearChasm = chasm.inChasm || (chasm.upcomingDist !== null && chasm.upcomingDist < 40);
  if (plan.kind === 'cue') return g.recommendedVehicle || g.vehicle;
  if (nearChasm) return 'wing';
  // stay on the wingsuit until low over solid ground again
  if (g.vehicle === 'wing' && g.mode === 'air' && g.h > 5) return 'wing';
  if (plan.kind === 'mono') return plan.veh;
  const z = g.terrain.getZoneInfo(g.s).zone;
  if (z.exclusive) return z.exclusive;
  return g.terrain.getBiomeInfo(g.s).biome.primaryOptimal;
}

/** Targets worth riding into for this vehicle, as {s, u, h?, w} (w = priority weight). */
function targets(g) {
  const out = [];
  const v = g.vehicle;
  const c = g.course;
  const s0 = g.s + 4;
  const s1 = g.s + 95;
  const inR = (s) => s >= s0 && s <= s1;
  for (const f of c.features) {
    if (!inR(f.s)) continue;
    if (f.type === 'kicker') out.push({ s: f.s, u: f.u, w: v === 'wing' ? 0 : 1.0 });
    else if (f.type === 'rail') out.push({ s: f.s, u: g._railUAt(f, f.s), w: v === 'board' ? 1.6 : v === 'wing' ? 0 : 0.7 });
    else if (f.type === 'pipe') out.push({ s: f.s, u: f.u, w: v === 'board' ? 1.3 : v === 'wing' ? 0 : 0.6 });
    else if (f.type === 'rings') out.push({ s: f.s, u: f.u, w: v === 'wing' ? 1.5 : 0.8 });
    else if (f.type === 'smash' && f.crates) {
      const canSmash = v === 'bike' || g.boost > 0.25;
      for (const cr of f.crates) if (!cr.smashed && inR(cr.s)) out.push({ s: cr.s, u: cr.u, w: v === 'bike' ? 1.4 : canSmash ? 0.3 : -1 });
    }
  }
  for (const mk of c.miniKickers || []) if (inR(mk.s) && !mk.triggered) out.push({ s: mk.s, u: mk.u, w: v === 'wing' ? 0 : 0.6 });
  for (const p of c.pads || []) {
    if (!inR(p.s) || p.triggered) continue;
    if (p.kind === 'turbo') out.push({ s: p.s, u: p.u, w: 0.9 });
    else if (p.kind === 'butter') out.push({ s: p.s, u: p.u, w: v === 'board' ? 1.2 : v === 'bike' ? 0.8 : 0.2 });
  }
  for (const gt of c.slalomGates || []) if (inR(gt.s) && !gt.passed) out.push({ s: gt.s, u: gt.u, w: v === 'ski' ? 1.5 : v === 'wing' ? 0 : 0.7 });
  for (const o of c.obstacles) {
    if (!inR(o.s) || o.smashed || !o.destructible) continue;
    out.push({ s: o.s, u: o.u, w: v === 'bike' ? 1.2 : 0 });
  }
  if (v === 'wing') {
    for (const cl of c.chasmLaunchers) for (const r of cl.rings) if (!r.collected && inR(r.s)) out.push({ s: r.s, u: r.u, h: r.h, w: 1.6 });
    for (const f of c.features) if (f.type === 'rings' && f.rings) for (const r of f.rings) if (!r.collected && inR(r.s)) out.push({ s: r.s, u: r.u, h: r.h, w: 1.5 });
    for (const e of c.skyEvents || []) if (!e.triggered && inR(e.s)) out.push({ s: e.s, u: e.u, h: e.h, w: 1.3 });
  }
  return out.filter((t) => t.w > 0);
}

/** Lateral position of any hard obstacle we would hit (for a dodge). */
function hazardAhead(g, u) {
  const canSmash = g.vehicle === 'bike' || g.boosting || g.apexActiveT > 0;
  for (const o of g.course.obstacles) {
    if (o.smashed || o.s < g.s + 2 || o.s > g.s + 32) continue;
    if (o.destructible && canSmash) continue;
    if (Math.abs(u - o.u) < o.radius + 1.6) return o;
  }
  for (const f of g.course.features) {
    if (f.type !== 'smash' || !f.crates || canSmash) continue;
    for (const cr of f.crates) if (!cr.smashed && cr.s > g.s + 2 && cr.s < g.s + 32 && Math.abs(u - cr.u) < 3.2) return cr;
  }
  return null;
}

function makePilot(plan) {
  const st = { airFrames: 0, carveDir: 1, carveT: 0, flicked: false, lastVeh: null };
  return function pilot(g, frame) {
    const inp = {};
    const want = wantedVehicle(g, plan);
    if (want !== g.vehicle && frame % 6 === 0) inp.swapVehicle = want;

    // pick a target: nearest high-priority thing ahead
    const ts = targets(g);
    let best = null;
    let bestScore = -1e9;
    for (const t of ts) {
      const ds = t.s - g.s;
      const reach = Math.abs(t.u - g.u) / Math.max(0.5, ds / Math.max(20, g.speed)); // m/s sideways needed
      if (reach > 26) continue;
      const sc = t.w * 2 - ds / 40;
      if (sc > bestScore) { bestScore = sc; best = t; }
    }
    let targetU = best ? best.u : 0;
    const hz = hazardAhead(g, targetU) || hazardAhead(g, g.u);
    if (hz) targetU = hz.u + (g.u >= hz.u ? 1 : -1) * ((hz.radius || 1.6) + 2.6);
    targetU = clamp(targetU, -TRACK.halfWidth + 2, TRACK.halfWidth - 2);
    const vu = g.vu || 0;
    let steer = clamp((targetU - g.u) * 0.22 - vu * 0.06, -1, 1);
    let pitch = 0;
    const idle = !best || best.s - g.s > 55;
    const nearT = best && best.s - g.s < 22;

    if (g.mode === 'ground') {
      st.airFrames = 0;
      st.flicked = false;
      if (g.onKicker) inp.jumpPressed = frame % 4 === 0; // perfect pop on the ramp
      if (!plan.nostyle && idle && !hz) {
        if (g.vehicle === 'ski') {
          if (plan.tuck) pitch = -1;
          else {
            // carve flow: full left-right swings
            st.carveT += TICK;
            if (st.carveT > 0.32) { st.carveT = 0; st.carveDir *= -1; }
            steer = st.carveDir;
          }
        } else if (g.vehicle === 'board') {
          pitch = -1; // butter
          steer = Math.abs(g.u) < 6 ? 1 : steer; // butter spin
        } else if (g.vehicle === 'bike') {
          pitch = -1; // wheelie
        }
      } else if (plan.tuck && g.vehicle === 'ski' && !nearT && !hz) {
        pitch = -1;
      }
      if (g.boost > 0.4 || g.boosting) inp.boost = true;
    } else if (g.mode === 'air' && g.vehicle !== 'wing') {
      st.airFrames++;
      // air tricks v2: pass through neutral, then commit a spin and hold it (the sim caps it to the airtime)
      steer = st.airFrames < 5 ? 0 : 1;
      inp.grab = st.airFrames > 8;
      if (g.vehicle === 'bike' && g.vy < 0 && g.h <= 0.45 && !st.flicked) {
        st.flicked = true;
        inp.downFlick = true;
        pitch = -1;
        steer = 0;
      }
      if (g.airTrick && (g.airTrick.phase === 'spotted' || g.airTrick.phase === 'straight')) steer = 0;
    } else if (g.mode === 'air' && g.vehicle === 'wing') {
      const chasm = g.terrain.getChasmInfo(g.s);
      let targetH = chasm.inChasm ? 6 : 2.6; // skim height outside chasms for PROX HEAT
      if (best && best.h !== undefined) targetH = best.h;
      pitch = clamp((targetH - g.h) * 0.18 - (g.vy || 0) * 0.08, -1, 1);
      if (g.boost > 0.5 && g.speed < 60) inp.boost = true;
    } else if (g.mode === 'rail' || g.mode === 'pipe') {
      steer = 0;
    }
    if (!plan.noapex && g.apex >= 0.99 && g.apexActiveT <= 0) {
      const biome = g.terrain.getBiomeInfo(Math.max(0, g.s)).biome;
      let fire = true;
      // hold: fire only on a vehicle that suits the biome; holdski: only on skis in the Super-G biome
      if (plan.hold) fire = g.vehicle === 'wing' ? biome.id === 'chasm' : suitsTerrain(g.vehicle, biome, 2);
      if (plan.holdski) fire = g.vehicle === 'ski' && biome.id === 'sunset';
      if (fire) inp.apexPressed = true;
    }
    inp.steer = steer;
    inp.pitch = pitch;
    return inp;
  };
}

function groupLabel(label) {
  const L = String(label || '').toUpperCase();
  if (/SMASH|CRATE|RAMPAGE/.test(L)) return 'crates';
  if (/SLALOM/.test(L)) return 'slalom gates';
  if (/CARVE SLINGSHOT/.test(L)) return 'carve flow';
  if (/RING/.test(L)) return 'rings';
  if (/THERMAL|NEEDLE|SKY TARGET/.test(L)) return 'sky events';
  if (/FLARE/.test(L)) return 'dive flare';
  if (/SWITCH|RAIL|GRIND|SPIN-OUT|SPIN OUT/.test(L)) return 'rails';
  if (/^BUTTER|MANUAL|WHEELIE|PAD/.test(L)) return 'butter/manual';
  if (/PUMP/.test(L)) return 'pump';
  if (/POP/.test(L)) return 'pops';
  if (/SWAP/.test(L)) return 'perfect swap';
  if (/CALL/.test(L)) return 'calls';
  if (/CLOSE CALL/.test(L)) return 'near miss';
  if (/TAKEDOWN|REVENGE|OVERTAKE|PASS/.test(L)) return 'rivals';
  if (/STAR/.test(L)) return 'stars';
  if (/ÜBER|UBER/.test(L)) return 'uber trick';
  return 'air tricks';
}

export function runOne(seed, planName, balance = 1) {
  const plan = parsePlan(planName);
  const g = new ApexGame({ seed, vehicle: 'board', ...BASE_OPTS, balance });
  const pilot = makePilot(plan);
  // attribute every combo point to a source and the vehicle it was earned on
  const bySrc = {};
  const byVeh = {};
  const comboSrc = {}; // current combo's base points per "src|veh"
  const addSrc = (key, pts) => (comboSrc[key] = (comboSrc[key] || 0) + pts);
  const orig = g._addComboPoints.bind(g);
  let inAdd = false;
  g._addComboPoints = (pts, label, md) => {
    const before = g.comboPts;
    inAdd = true;
    orig(pts, label, md);
    inAdd = false;
    addSrc(`${groupLabel(label)}|${g.vehicle}`, g.comboPts - before);
    const gl = groupLabel(label);
    counts[gl] = (counts[gl] || 0) + 1;
  };
  const counts = {};
  const vehT = {};
  let apexFills = 0;
  let apexUses = 0;
  let wipeouts = 0;
  let firstApexT = null;
  let banks = 0;
  const baseSrc = {};
  const baseVeh = {};
  let maxMult = 1;
  const bank = (mult) => {
    maxMult = Math.max(maxMult, mult);
    for (const [k, v] of Object.entries(comboSrc)) {
      const [src, veh] = k.split('|');
      baseSrc[src] = (baseSrc[src] || 0) + v;
      baseVeh[veh] = (baseVeh[veh] || 0) + v;
      bySrc[src] = (bySrc[src] || 0) + v * mult;
      byVeh[veh] = (byVeh[veh] || 0) + v * mult;
      delete comboSrc[k];
    }
  };
  const segT = {}; // biome id -> seconds spent (summed over the 3 cycles)
  let rawApex = 0;
  const origApex = g._addApex.bind(g);
  g._addApex = (a) => {
    if (g.apexActiveT <= 0) rawApex += a;
    origApex(a);
  };
  const maxFrames = Math.round(240 / TICK);
  let f = 0;
  for (; f < maxFrames && !g.over; f++) {
    const comboBefore = g.comboPts;
    const scoreBefore = g.score;
    const inp = pilot(g, f);
    g.step(TICK, inp);
    vehT[g.vehicle] = (vehT[g.vehicle] || 0) + TICK;
    if (!g.finished) {
      const bid = g.terrain.getBiomeInfo(Math.max(0, g.s)).biome.id;
      segT[bid] = (segT[bid] || 0) + TICK;
    }
    // continuous points (rails, butter, skims, pipes) added straight to comboPts
    const evs = g.consumeEvents();
    let banked = false;
    for (const e of evs) {
      if (e.type === 'comboBank') { banked = true; banks++; }
      if (e.type === 'apexReady') { apexFills++; if (firstApexT === null) firstApexT = g.time; }
      if (e.type === 'apexIgnite') apexUses++;
      if (e.type === 'wipeout') wipeouts++;
    }
    // anything in comboPts not yet attributed came in continuously (rails, butter, skims, pipes)
    const srcSum = Object.values(comboSrc).reduce((a, b) => a + b, 0);
    const untracked = g.comboPts - srcSum;
    if (untracked > 0) {
      const src = g.mode === 'rail' ? 'rails' : g.mode === 'pipe' ? 'pipe' : g.manualing ? 'butter/manual' : g.proximityActive ? 'prox skim' : 'other';
      addSrc(`${src}|${g.vehicle}`, untracked);
    }
    for (const e of evs) {
      if (e.type === 'comboBank') {
        // scale the banked combo by its multiplier
        bank(e.base > 0 ? e.total / e.base : 1);
      } else if (e.type === 'wipeout') {
        for (const k of Object.keys(comboSrc)) delete comboSrc[k];
      }
    }
    const direct = g.score - scoreBefore - evs.filter((e) => e.type === 'comboBank').reduce((a, e) => a + e.total, 0);
    if (direct > 0) {
      baseSrc['shards/direct'] = (baseSrc['shards/direct'] || 0) + direct;
      baseVeh[g.vehicle] = (baseVeh[g.vehicle] || 0) + direct;
      bySrc['shards/direct'] = (bySrc['shards/direct'] || 0) + direct;
      byVeh[g.vehicle] = (byVeh[g.vehicle] || 0) + direct;
    }
  }
  bank(g.comboMult || 1);
  const res = g.raceResult || g._buildRaceResult();
  const score = g.score + Math.round(g.comboPts * g.comboMult);
  return {
    seed,
    plan: planName,
    place: res.place,
    time: res.time,
    score,
    dropPoints: res.dropPoints,
    placementPts: res.placementPts,
    stylePts: res.stylePts,
    apexFills,
    apexUses,
    firstApexT,
    wipeouts,
    bySrc,
    byVeh,
    baseSrc,
    baseVeh,
    maxMult,
    gapBehind: res.gapBehind,
    segT,
    rawApex,
    counts,
    banks,
    vehT,
    finished: g.finished,
  };
}

function main() {
  const plans = (process.argv[2] || ALL_PLANS.join(',')).split(',');
  const seeds = SEEDS.slice(0, Number(process.argv[3] || 6));
  const balance = Number(process.env.BAL || 1);
  const mean = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
  const results = [];
  for (const p of plans) for (const s of seeds) results.push(runOne(s, p, balance));

  console.log(`balance v${balance}: plans x ${seeds.length} seeds, ${BASE_OPTS.packSize} riders, handling v2, air v2, bots v2 finish race`);
  console.log('plan               place  time  lead(s)   score  maxMult banks drop  apex(fill/use) 1st-apex wipe');
  for (const p of plans) {
    const r = results.filter((x) => x.plan === p);
    console.log(
      `${p.padEnd(18)} ${mean(r.map((x) => x.place)).toFixed(1).padStart(5)} ${mean(r.map((x) => x.time)).toFixed(1).padStart(6)} ${mean(r.map((x) => (x.place === 1 ? x.gapBehind || 0 : 0))).toFixed(1).padStart(6)} ${Math.round(mean(r.map((x) => x.score))).toString().padStart(9)} ${mean(r.map((x) => x.maxMult)).toFixed(0).padStart(5)} ${mean(r.map((x) => x.banks)).toFixed(0).padStart(5)} ${mean(r.map((x) => x.dropPoints)).toFixed(0).padStart(5)}   ${mean(r.map((x) => x.apexFills)).toFixed(1)}/${mean(r.map((x) => x.apexUses)).toFixed(1)}       ${mean(r.map((x) => x.firstApexT || 999)).toFixed(0).padStart(4)}  ${mean(r.map((x) => x.wipeouts)).toFixed(1)}`,
    );
  }
  console.log('\nBASE points by source (mean per race, before combo multipliers)');
  for (const p of plans) {
    const r = results.filter((x) => x.plan === p);
    const agg = {};
    for (const x of r) for (const [k, v] of Object.entries(x.baseSrc)) agg[k] = (agg[k] || 0) + v / r.length;
    const cnt = {};
    for (const x of r) for (const [k, v] of Object.entries(x.counts)) cnt[k] = (cnt[k] || 0) + v / r.length;
    const parts = Object.entries(agg).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round(v)} (${(cnt[k] || 0).toFixed(0)}x)`);
    console.log(`${p.padEnd(18)} ${parts.join(', ')}`);
  }
  console.log('\nBASE points per second on each vehicle (seconds ridden)');
  for (const p of plans) {
    const r = results.filter((x) => x.plan === p);
    const parts = [];
    for (const v of ['board', 'ski', 'bike', 'wing']) {
      const t = mean(r.map((x) => x.vehT[v] || 0));
      const pts = mean(r.map((x) => x.baseVeh[v] || 0));
      if (t > 0.5) parts.push(`${v} ${Math.round(pts / t)}/s (${t.toFixed(0)} s)`);
    }
    console.log(`${p.padEnd(18)} ${parts.join(', ')}`);
  }
  console.log('\nseconds per biome (3 cycles) and raw APEX income per race (1.0 = one full meter)');
  for (const p of plans) {
    const r = results.filter((x) => x.plan === p);
    const parts = ['alpine', 'canyon', 'chasm', 'sunset'].map((b) => `${b} ${mean(r.map((x) => x.segT[b] || 0)).toFixed(1)}`);
    console.log(`${p.padEnd(18)} ${parts.join('  ')}   apex income ${mean(r.map((x) => x.rawApex)).toFixed(1)}`);
  }
  if (process.env.BAL_JSON) writeFileSync(process.env.BAL_JSON, JSON.stringify(results, null, 1));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
