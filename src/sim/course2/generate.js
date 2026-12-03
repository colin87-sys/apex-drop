// APEX DROP — Course 2 generator: terrain first, then jumps, then everything else
// (plans/terrain-course/PLAN.md, section 6).
//
// One ground biome at a time:
//   1. pick a recipe (lap 0 opens on alpineOpen), jitter it, solve the staircase skeleton to the
//      biome's exact length and drop (the deck, pitch and carry stretch with the speed scale);
//   2. lay it as terrain pieces with the existing PieceBuilder;
//   3. run the speed budget (the reference rider on that profile);
//   4. design every kicker's arc on the real profile at the speed the budget gives at its lip;
//   5. dress benches and faces, split the lanes and build the funnels;
//   6. hang hoops and park jump-over props on the designed arcs;
//   7. validate; on failure try the next salt, then a safe recipe, then give up (the caller falls
//      back to the classic act).
// Deterministic: every random draw comes from rngFor(seed, lap, b, 9000 + salt).

import { BEAT_INTENSITY } from '../grammar.js';
import { BIOMES } from '../constants.js';
import { Profile } from '../profile.js';
import { C2 } from './tuning.js';
import { RECIPES, OVER_SKINS, HOOP_SKINS, BENCH_KIT } from './biomes.js';
import { solveSkeleton } from './skeleton.js';
import { refSpeed, refCruise, paceMulForGrade } from './speed.js';
import { designArc, arcHeightAt } from './arc.js';
import { validateBiome } from './validate.js';
import { BOUNDARY_GRADE } from '../grammar.js';

const G = (off) => ({ k: 0, off });
const BEAT = { S: 'pop', M: 'hit-M', L: 'hit-L', XL: 'hit-XL' };
const INTENSITY = { S: 0.5, M: 0.65, L: 0.82, XL: 0.98 };

/** Extra lists a course-2 plan carries (course 1 plans never have them). */
export function course2Lists() {
  return { stunts: [], funnels: [] };
}

/** Move up to JITTER of nominal length between like slots (totals unchanged, so the scales hold). */
function jitter(recipe, rng) {
  const slots = recipe.slots.map((x) => x.slice());
  for (const cls of ['B', 'F']) {
    const idx = [];
    slots.forEach((x, i) => {
      if (x[0] === cls) idx.push(i);
    });
    if (idx.length < 2) continue;
    const i = idx[0];
    const j = idx[1];
    const d = rng.range(-1, 1) * C2.JITTER * Math.min(slots[i][1], slots[j][1]);
    slots[i][1] += d;
    slots[j][1] -= d;
  }
  return { ...recipe, slots };
}

/**
 * Factory: the planner hands in BiomeCtx and its helpers, so this module never imports the planner.
 * Returns realiseBiome2(seed, lap, b, biome, design, s0, len, drop) -> { ctx, solved } | null.
 */
export function makeRealiseBiome2({ BiomeCtx, rngFor, emptyLists }) {
  function attempt(seed, lap, b, biome, design, s0, len, drop, salt, safe) {
    const id = biome.id;
    const rng = rngFor(seed, lap, b, 9000 + salt);
    const opening = lap === 0 && b === 0 && id === 'alpine';
    let recipe = opening ? RECIPES.alpineOpen : RECIPES[id][(rng.int(0, 1) + lap) % 2];
    if (safe) recipe = RECIPES[id][0];
    if (!opening && !safe) recipe = jitter(recipe, rng);
    const mirror = rng.chance(0.5) ? -1 : 1;

    // Speed scale for this biome and lap: the deck, pitch and carry stretch with it
    const kFull = refCruise(id, lap) / (C2.V_HOME[id] || refCruise(id, lap));
    let sk = null;
    for (const f of [1, 0.75, 0.5, 0.25, 0]) {
      sk = solveSkeleton(id, recipe.slots, len, drop, 1 + (kFull - 1) * f);
      if (sk && sk.ok) break;
    }
    if (!sk || !sk.ok) return null;

    const out = { ...emptyLists(), ...course2Lists() };
    const ctx = new BiomeCtx(seed, lap, b, biome, design, s0, out);
    ctx.rng = rng;
    ctx.len = len;
    ctx.actId = `c2:${recipe.id}`;
    ctx.end = s0 + len - C2.EDGE_BLEND;
    // Lay the skeleton (all fixed grades: the closed-form solve already closes the drop)
    for (const p of sk.pieces) {
      if (p.kind === 'blend') ctx.blend(p.len);
      else if (p.kind === 'trans') ctx.ramp(p.len, G(p.g0), G(p.g1));
      else ctx.holdFixed(p.len, p.g0);
    }
    const solved = ctx.pb.solve(s0, drop);
    if (!solved.reachable) return null;
    ctx.gFlex = solved.gFlex;
    const prof = new Profile(solved.ks, solved.kg, 0);
    // Entry speed: what the previous biome hands over (alpine on lap 2+ is entered at sunset speed
    // and bleeds it off on its first bench), so the speed budget sizes every jump for the speed
    // the rider really has at its lip, not this biome's own cruise
    const prev = b > 0 ? { id: BIOMES[b - 1].id, lap } : { id: BIOMES[BIOMES.length - 1].id, lap: lap - 1 };
    const v0 = opening ? C2.START_SPEED : Math.max(refCruise(id, lap), refCruise(prev.id, Math.max(0, prev.lap))) * paceMulForGrade(BOUNDARY_GRADE);
    const speed = refSpeed((s) => prof.grade(s), s0, s0 + len, id, lap, v0);
    const W = (p) => ({ ...p, s0: s0 + p.s0, s1: s0 + p.s1 });
    const pieces = sk.pieces.map(W);
    const slots = sk.slots.map(W);
    const G2 = {
      id, lap, b, s0, s1: s0 + len, rng, prof, speed, pieces, slots, recipe, mirror, opening, safe,
      jumps: [], busy: [], lineBusy: { jump: [], jib: [] }, split: null, funnel: null,
    };
    ctx.c2 = G2;
    ctx.v = function v() {
      return this._vNow || this.design.designSpeed;
    };

    if (!placeArcs(ctx, G2)) return null;
    placeLanes(ctx, G2);
    dressSlots(ctx, G2);
    if (!safe) placeStunts(ctx, G2);
    ctx._vNow = 0;
    // Timeline: every slot is a segment (benches read as calm, faces as carve, decks as windups)
    const KIND = { B: 'Bench', F: 'Face', D: 'Deck', P: 'Pitch', K: 'Carry' };
    for (const p of pieces) if (p.kind === 'slot') ctx.segment(KIND[p.cls], p.s0, p.s1, p.cls === 'F' ? BEAT_INTENSITY.carve : p.cls === 'D' ? BEAT_INTENSITY.windup : BEAT_INTENSITY.rest, { c2: p.cls });
    ctx.anchor(`act${ctx.actId}`, 'act', s0, 0, len);
    ctx.scenery(s0 + 40, s0 + len - 40, 4);

    const report = validateBiome(out, G2);
    if (!report.ok) {
      if (typeof process !== 'undefined' && process.env && process.env.PLANNER_DEBUG) console.warn(`course2 ${id} lap ${lap} salt ${salt}:`, report.errors.slice(0, 4));
      return null;
    }
    ctx.c2Report = report;
    // Keep the plan serialisable and small: drop the generator's working state
    ctx.c2 = null;
    out.minDropsExtra = undefined;
    return { ctx, solved, recipe: recipe.id, report };
  }

  return function realiseBiome2(seed, lap, b, biome, design, s0, len, drop) {
    for (let salt = 0; salt < C2.RETRIES; salt++) {
      const r = attempt(seed, lap, b, biome, design, s0, len, drop, salt, false);
      if (r) return r;
    }
    return attempt(seed, lap, b, biome, design, s0, len, drop, 99, true);
  };
}

// =====================================================================================
// Arcs
// =====================================================================================
function placeArcs(ctx, G2) {
  const { recipe, slots, speed, prof, s0, s1, id, mirror } = G2;
  for (let i = 0; i < recipe.jumps.length; i++) {
    const jr = recipe.jumps[i];
    const slot = slots[jr.slot];
    let cls = jr.cls;
    let arc = null;
    const minRampS = G2.opening && jr.first ? s0 + C2.FIRST_M_MIN_S : null;
    while (cls) {
      arc = designArc(prof, speed, cls, slot, { biomeId: id, endS: s1, minRampS });
      if (arc) break;
      cls = C2.STEP_DOWN[cls];
    }
    if (!arc) {
      if (jr.first) return false; // the opening must open on its M
      continue;
    }
    if (jr.first && cls !== jr.cls) return false;
    const big = cls === 'L' || cls === 'XL';
    // Lines: a bench jump sits 4 m off centre, a deck jump 3 m; funnel and split jumps on the centre
    const funnel = !!jr.funnel && big;
    const split = !!jr.split && !G2.safe;
    const u = funnel || split ? 0 : mirror * (big ? -3 : -4);
    // Prop width decides the kicker width (every point of the prop inside the catch shadow)
    const over = !G2.safe && jr.stunts ? jr.stunts.map((k) => OVER_SKINS[k]).find(Boolean) : null;
    let width = split ? C2.KICKER_WIDTH_SPLIT : C2.KICKER_WIDTH[cls];
    if (funnel) width = Math.max(width, 12);
    if (over && !split) width = Math.max(width, over.w + 3);
    const v = arc.vRef;
    const landEnd = arc.targetS + C2.KEEPOUT_AFTER_T * v;
    const rec = {
      id: ctx.id_(), size: cls, u, rampS: arc.rampS, lipS: arc.lipS,
      knuckleS: arc.lipS + 0.5 * arc.X, landS: arc.lipS + 0.5 * arc.X,
      sweet0: arc.lipS + 0.85 * arc.X, sweet1: arc.lipS + 1.15 * arc.X, targetS: arc.targetS,
      landEnd, exitS: landEnd,
      band: [Math.round(C2.ARC_V_MIN * v), Math.round(C2.ARC_V_MAX * v)], biomeBand: [Math.round(C2.ARC_V_MIN * v), Math.round(C2.ARC_V_MAX * v)],
      vyRange: [arc.a * C2.ARC_V_MIN * v, arc.a * C2.ARC_V_MAX * v], vyDesign: arc.a * v,
      landingDeg: arc.landDeg, descentDeg: arc.landDeg + arc.delta, airTime: arc.T,
      approachGrade: arc.gA, lipH: arc.lipH, biomeId: id, arc, split, funnel,
      stuntKeys: G2.safe ? [] : jr.stunts || [], slot: jr.slot,
    };
    ctx.out.jumps.push(rec);
    const feat = ctx.feature('kicker', arc.rampS, u, {
      length: arc.rampLen, sEnd: arc.lipS, width, lipHeight: arc.lipH, launchVy: arc.a * v,
      hero: big, jump: rec, intensity: INTENSITY[cls], beat: BEAT[cls], size: cls, arc,
    });
    ctx.out.features.push(feat);
    rec.featId = feat.id;
    // Shards on the arc (clear of where a hoop hangs)
    for (const f of [0.22, 0.75]) {
      const x = arc.X * f;
      const h = arcHeightAt(arc, x);
      if (h > 1.5) ctx.out.pickups.push({ id: ctx.id_(), kind: 'shard', s: arc.lipS + x, u, h: Math.min(h + 0.4, 14), collected: false });
    }
    ctx.segment(BEAT[cls], arc.rampS, landEnd, INTENSITY[cls], { jumpId: rec.id });
    if (big) ctx.anchor(`build${cls}`, 'heroJump', arc.lipS, u, landEnd - arc.rampS, 0);
    // Busy: the apron and ramp belong to the jump line; the keep-out is full width
    const apron = C2.APRON_T * v;
    G2.lineBusy.jump.push([arc.rampS - apron, arc.lipS + 2]);
    G2.busy.push([arc.lipS, landEnd]);
    G2.busy.push([arc.targetS - C2.KEEPOUT_BEFORE, landEnd]);
    G2.jumps.push({ rec, feat, arc, jr, u, width, cls, over });
  }
  if (!G2.jumps.length) return false;
  return true;
}

// =====================================================================================
// Lanes: the 3-way split (alpine) and funnels
// =====================================================================================
function placeLanes(ctx, G2) {
  const { id, speed } = G2;
  // Split: on the bench whose jump asks for it, side by side for 2.0 to 2.6 s before the apron
  const sj = G2.jumps.find((j) => j.rec.split);
  if (sj && id === 'alpine') {
    const slot = G2.slots[sj.jr.slot];
    const v = speed.at(sj.arc.rampS);
    const end = sj.arc.rampS - 2;
    const head = slot.s0 + C2.BENCH_HEAD_T * v;
    const want = G2.rng.range(C2.SPLIT_T[0], C2.SPLIT_T[1]) * v;
    const start = Math.max(head, end - want);
    if (end - start >= C2.SPLIT_T[0] * v * 0.9) {
      G2.split = { s0: start, s1: end, lanes: C2.SPLIT_LANES.slice() };
      ctx._vNow = v;
      const [L, , R] = C2.SPLIT_LANES;
      const rail = G2.mirror > 0 ? L : R;
      const gates = -rail;
      // rail lane: two boxes
      const half = (end - start) / 2;
      ctx.railPiece(start + 4, rail, { shape: 'straight', box: true, maxLen: Math.min(26, half - 6), lane: 'split' });
      ctx.railPiece(start + half + 2, rail, { shape: 'straight', box: true, maxLen: Math.min(26, half - 6), lane: 'split' });
      // centre: a roller into the kicker
      ctx.miniKicker(start + half * 0.6, 0, { lipHeight: 0.9, launchVy: C2.ROLLER_VY, length: 7, width: 5.4, roller: true, noHazard: true, intensity: 0.1, lane: 'split' });
      // gate lane: four slalom gates and a boost pad
      const gs = (end - start - 30) / 4;
      for (let i = 0; i < 4; i++) {
        const s = start + 6 + i * gs;
        const u = gates + (i % 2 === 0 ? -1.6 : 1.6);
        ctx.out.slalomGates.push({ id: ctx.id_(), s, u, width: 6.0, passed: false, color: '#ffd43b' });
        ctx.out.pickups.push({ id: ctx.id_(), kind: 'shard', s, u, h: 1.05, collected: false });
      }
      ctx.out.pads.push({ id: ctx.id_(), kind: 'turbo', s: end - 24, u: gates, length: 20, width: 6, triggered: false, butterAwarded: false, intensity: 0.2 });
      ctx.segment('split', start, end, 0.55, { lanes: 3 });
      ctx.anchor('split', 'split', start, 0, end - start);
      G2.busy.push([start - 4, end]);
    }
  }
  // Funnels: canyon and sunset squeeze the face above the deck into the big kicker's throat;
  // alpine funnels after its last landing, on the carry piece
  let fs = null;
  const fj = G2.jumps.find((j) => j.rec.funnel);
  if (fj) {
    const v = speed.at(fj.arc.rampS);
    const throatEnd = fj.arc.rampS - 0.3 * v;
    const throatS = throatEnd - C2.FUNNEL.throatT * v;
    const taper = C2.FUNNEL.taperT * v;
    fs = { s: throatS - taper, taperEnd: throatS, sEnd: throatEnd };
  } else if (id === 'alpine' && G2.jumps.length) {
    const last = G2.jumps.reduce((a, j) => (j.arc.targetS > a.arc.targetS ? j : a));
    const v = speed.at(last.arc.targetS);
    const s = last.rec.landEnd + 10;
    let taper = C2.FUNNEL.taperT * v;
    const throat = C2.FUNNEL.throatT * v;
    const room = G2.s1 - 30 - s - throat;
    if (room >= C2.FUNNEL.taperMinT * v) {
      taper = Math.min(taper, room);
      fs = { s, taperEnd: s + taper, sEnd: s + taper + throat };
    }
  }
  if (fs && fs.sEnd <= G2.s1 - 30 && fs.s > G2.s0 + 30) {
    const skin = id === 'canyon' ? 'rockFin' : id === 'sunset' ? 'sponsor' : 'fence';
    const f = { id: ctx.id_(), skin, s: fs.s, taperEnd: fs.taperEnd, sEnd: fs.sEnd, hw0: C2.FUNNEL.hw0, hw1: C2.FUNNEL.hw1, biomeId: id };
    ctx.out.funnels.push(f);
    ctx.segment('funnel', f.s, f.sEnd, 0.35);
    G2.funnel = f;
    G2.busy.push([f.s, f.sEnd]);
  }
}

// =====================================================================================
// Dressing: benches get the biome's kit on two lines, faces get carve lines or gates
// =====================================================================================
function freeSpans(a, b, busy) {
  const list = busy.slice().sort((x, y) => x[0] - y[0]);
  const out = [];
  let at = a;
  for (const [x, y] of list) {
    if (y <= at) continue;
    if (x >= b) break;
    if (x > at) out.push([at, Math.min(x, b)]);
    at = Math.max(at, y);
  }
  if (at < b) out.push([at, b]);
  return out;
}

function dressSlots(ctx, G2) {
  const { id, speed, rng, mirror } = G2;
  const kit = BENCH_KIT[id] || BENCH_KIT.alpine;
  const jumpU = mirror * -4;
  const jibU = mirror * (id === 'canyon' ? 8 : 8.5);
  let kitIdx = rng.int(0, kit.length - 1);
  for (let si = 0; si < G2.slots.length; si++) {
    const slot = G2.slots[si];
    const v = speed.at((slot.s0 + slot.s1) / 2);
    ctx._vNow = v;
    if (slot.cls === 'F') {
      dressFace(ctx, G2, slot, v);
      continue;
    }
    if (slot.cls === 'P') continue; // landing pitch: keep-out and pickups only
    // Benches, decks and the carry: two lines of features, one beat every BEAT_T
    const head = slot.s0 + (si === 0 ? Math.max(C2.BENCH_HEAD_T * v, 40) : C2.BENCH_HEAD_T * v);
    const tail = slot.s1 - C2.RAIL_END_T * v;
    if (tail - head < 20) continue;
    const allBusy = G2.busy.slice();
    const jumpBusy = allBusy.concat(G2.lineBusy.jump);
    if (G2.split) jumpBusy.push([G2.split.s0, G2.split.s1]);
    // Jib line: the biome's kit
    for (const [a, b2] of freeSpans(head, tail, allBusy)) {
      let x = a + 2;
      let miss = 0;
      while (b2 - x > 22 && miss < kit.length) {
        const item = kit[kitIdx++ % kit.length];
        const used = dressItem(ctx, G2, item, x, jibU, b2 - x, v);
        if (!used) {
          miss++;
          continue;
        }
        miss = 0;
        x += used + C2.BEAT_T * v * rng.range(0.55, 0.85);
      }
    }
    // Jump line: a flow hit or two where the jump line is free (never in an apron, ramp or keep-out)
    for (const [a, b2] of freeSpans(head, tail, jumpBusy)) {
      if (b2 - a < 1.2 * v) continue;
      const item = id === 'sunset' ? 'shards' : rng.pick(['rollers', 'side', 'shards']);
      dressItem(ctx, G2, item, a + 4, jumpU * 0.5, b2 - a - 8, v);
    }
    // Aim line: shards converge on each kicker from its apron
    for (const j of G2.jumps) {
      if (j.arc.rampS < slot.s0 || j.arc.rampS > slot.s1) continue;
      const apron = C2.APRON_T * j.arc.vRef;
      ctx.flowLink(Math.max(slot.s0 + 4, j.arc.rampS - apron), j.u === 0 ? 0 : j.u * 0.2, j.arc.rampS - 6, j.u);
    }
  }
  // Pickups only on transitions (roll-overs carry landings; compressions build speed)
  for (const p of G2.pieces) {
    if (p.kind !== 'trans' || p.len < 30) continue;
    const s = (p.s0 + p.s1) / 2;
    if (G2.busy.some(([a, b2]) => s > a - 4 && s < b2 + 4)) continue;
    ctx.out.pickups.push({ id: ctx.id_(), kind: 'shard', s, u: 0, h: 1.0, collected: false });
  }
  // Boost pad at the bottom of each long face (alpine opening has one after the first pitch)
  ctx._vNow = 0;
}

function dressFace(ctx, G2, slot, v) {
  const { id, rng } = G2;
  const busy = G2.busy;
  if (id === 'sunset' && slot.s1 - slot.s0 > 0.9 * v) {
    // Giant-slalom: two mirrored gate lines at u = -6 and +6, eight gates each, 0.45 s apart
    const gap = 0.45 * v;
    const n = Math.min(8, Math.floor((slot.s1 - slot.s0 - 10) / gap));
    for (let i = 0; i < n; i++) {
      const s = slot.s0 + 6 + i * gap;
      if (busy.some(([a, b]) => s > a && s < b)) continue;
      const row = ctx.id_();
      for (const c of [-6, 6]) {
        const u = c + (i % 2 === 0 ? -1.8 : 1.8) * Math.sign(c);
        ctx.out.slalomGates.push({ id: ctx.id_(), s, u, width: 5.6, passed: false, color: c < 0 ? '#ffd43b' : '#ff5ab0', row, line: c });
        ctx.out.pickups.push({ id: ctx.id_(), kind: 'shard', s, u, h: 1.05, collected: false });
      }
    }
    ctx.segment('gates', slot.s0, slot.s1, 0.45, { lines: 2 });
    return;
  }
  if (slot.s1 - slot.s0 >= 30 && !busy.some(([a, b]) => slot.s0 + 10 < b && slot.s0 + 50 > a)) ctx.carveLine(slot.s0 + 8, rng.sign(), 0, 5);
}

/** One bench item at x on line u; returns metres used (0 if it did not fit). */
function dressItem(ctx, G2, item, x, u, room, v) {
  const r = G2.rng;
  if (item === 'rail' || item === 'box' || item === 'logRail') {
    if (room < 24) return 0;
    const f = ctx.railPiece(x, u, { maxLen: Math.min(room - 4, 40), ...(item === 'logRail' ? { shape: 'straight', log: true } : item === 'box' ? { shape: 'straight', box: true } : {}) });
    return f.length + 6;
  }
  if (item === 'rollers') {
    const n = G2.id === 'canyon' ? (room > 1.2 * v ? 4 : 3) : 2;
    let at = x;
    for (let i = 0; i < n; i++) {
      if (at - x + 10 > room) break;
      const lip = r.range(0.7, 1.1);
      ctx.miniKicker(at, u, { lipHeight: lip, launchVy: C2.ROLLER_VY + r.range(0, 1), length: 7, width: 7, roller: true, rollerLead: i === 0, noHazard: true, intensity: BEAT_INTENSITY.flow * 0.5 });
      at += r.range(0.28, 0.42) * v;
    }
    return at - x;
  }
  if (item === 'side') {
    if (room < 20) return 0;
    const su = Math.max(-10, Math.min(10, u + Math.sign(u || 1) * 2));
    ctx.miniKicker(x, su, { lipHeight: 1.4, launchVy: C2.SIDEHIT_VY, length: 8, width: 5.6, sideHit: true, noHazard: true, intensity: BEAT_INTENSITY.flow });
    return 18;
  }
  if (item === 'crate') {
    if (room < 34) return 0;
    const c = ctx.feature('smash', x, u, { intensity: BEAT_INTENSITY.flow, count: 3 });
    ctx.out.features.push(c);
    return c.length + 4;
  }
  if (item === 'turbo' || item === 'butter') {
    if (room < 24) return 0;
    ctx.out.pads.push({ id: ctx.id_(), kind: item, s: x, u, length: 20, width: item === 'turbo' ? 7.5 : 7.2, triggered: false, butterAwarded: false, intensity: 0.2 });
    return 22;
  }
  // shards: a short carve line
  if (room < 40) return 0;
  ctx.carveLine(x, r.sign(), u * 0.5, 3.5);
  return 44;
}

// =====================================================================================
// Stunts: hoops on the arc, props under it (PLAN section 5)
// =====================================================================================
function placeStunts(ctx, G2) {
  const { lap, id, rng } = G2;
  for (const j of G2.jumps) {
    const { arc, u, width, cls, rec } = j;
    const keys = rec.stuntKeys;
    // Jump-over prop: 20 to 42% of the gap, where the ground is still the bench or deck
    const over = j.over && !rec.split ? j.over : null;
    if (over) {
      const top = cls === 'S' && over.topS ? over.topS : over.top;
      const need = top + (cls === 'S' ? C2.OVER.clearS : C2.OVER.clear);
      const slot = G2.slots[rec.slot];
      let placed = null;
      for (let f = C2.OVER.frac[0]; f <= C2.OVER.frac[1] + 1e-9; f += 0.02) {
        const x = arc.X * f;
        const s = arc.lipS + x;
        if (s + over.len / 2 > slot.s1 + 0.5 * (G2.pieces.find((p) => p.s0 >= slot.s1 - 0.01)?.len || 0)) break;
        let ok = true;
        for (let dx = -over.len / 2; dx <= over.len / 2; dx += 0.5) if (arcHeightAt(arc, x + dx) < need) ok = false;
        if (ok) {
          placed = { x, s };
          break;
        }
      }
      if (placed) {
        const key = Object.keys(OVER_SKINS).find((k) => OVER_SKINS[k] === over);
        ctx.out.stunts.push({
          id: ctx.id_(), kind: 'over', skin: key, s: placed.s - over.len / 2, sEnd: placed.s + over.len / 2, sc: placed.s, u,
          w: over.w, len: over.len, top, jumpId: rec.id, frac: placed.x / arc.X, name: over.name,
          points: top < 2.2 ? C2.POINTS.overLow : C2.POINTS.overHigh, smashable: !!over.smashable, biomeId: id,
          done: false, clipped: false,
        });
      }
    }
    // Fly-through: M always (a line hoop on lap 0, offset from lap 1); L and XL from their skins
    const hoopKey = keys.find((k) => HOOP_SKINS[k]);
    if (!hoopKey) continue;
    const skin = HOOP_SKINS[hoopKey];
    const H = C2.HOOP[cls];
    if (!H) continue;
    if (id === 'alpine' && cls === 'L' && lap === 0) continue; // the first big air stays clean
    let offset = 0;
    if (lap >= 1 && id === 'alpine') offset = H.offset * (rng.chance(0.5) ? 1 : -1);
    if (rec.split) offset = 0;
    const frac = skin.box ? 0.45 : cls === 'XL' || cls === 'L' ? 0.42 : G2.opening && j.jr.first ? 0.42 : rng.range(H.frac[0], H.frac[1]);
    const x = arc.X * frac;
    const ah = arcHeightAt(arc, x);
    if (ah < H.minArcH) continue;
    const hu = Math.max(-11, Math.min(11, u + offset));
    const hc = ah + C2.HOOP_BODY;
    if (skin.box) {
      ctx.out.stunts.push({
        id: ctx.id_(), kind: 'hoop', skin: hoopKey, box: { w: 7, h0: 3.5, h1: 10 }, s: arc.lipS + x - 1, sEnd: arc.lipS + x + 1, sc: arc.lipS + x,
        u: hu, h: hc, r: 3.5, tube: 0.5, jumpId: rec.id, frac, offset, name: skin.name, tier: offset ? 'skill' : 'line',
        points: offset ? C2.POINTS.hoopOffset : C2.POINTS.hoop, biomeId: id, done: false, clipped: false,
      });
    } else {
      ctx.out.stunts.push({
        id: ctx.id_(), kind: 'hoop', skin: hoopKey, s: arc.lipS + x - 1, sEnd: arc.lipS + x + 1, sc: arc.lipS + x,
        u: hu, h: hc, r: H.r, tube: H.tube, jumpId: rec.id, frac, offset, name: skin.name, tier: offset ? 'skill' : 'line',
        points: offset ? C2.POINTS.hoopOffset : C2.POINTS.hoop, biomeId: id, done: false, clipped: false,
      });
    }
  }
}
