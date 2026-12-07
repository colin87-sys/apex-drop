// Lines, multipliers, repeats, Flow and spots (docs-plan/PLAN.md, "Points" and "Spots"). Pure: no three.js, no
// DOM. Feed it the rider's events and step it with the rider; it never takes points away.
//
//   const s = createScore();
//   s.event(e, rider)  // every rider event, in order
//   s.step(dt, rider)  // once per simulation step: the line timer, Flow
//   s.out              // [{ type: 'entry' | 'bank' | 'flow' | 'spot', ... }] for the display, drained by it
import { SCORE, LINK, LANE_STAKES, MEDALS, TAGS, PIPE, OBJECTS, LANDING, JIB, STYLE, TRANSFER, DEFLECT, TARGETS } from '../config.js';
import { laneAt, zoneAt } from '../park/zones.js';
import { NAT_BY_ID, NAT_NAME } from '../park/natural.js';
import { QUARTERS, SPINES, KICKERS, RAILS, PARAMS } from '../park/layout.js';
// the finish card's medal thresholds: a map's own (PARAMS.medals, 540 INDY) or the shared ones (config MEDALS, set on map 1's main run)
const MEDAL_AT = PARAMS?.medals || MEDALS;

// Transfers (stage N3): every rail by id, for its transfer banner and tier; wall rides are not transfer targets
const RAIL_BY_ID = new Map(RAILS.map((q) => [q.id, q]));
const isRail = (id) => !!id && RAIL_BY_ID.has(id);

// Lane stakes (FABLE-LANE-THEMES-PLAN.md 3.3, stage L1): the take-offs whose airs are the yard's `wallAir` (quarters,
// banks, pipe walls, spines, and a kicker whose layout family is TRANS: The Scoop)
// Pipe plan P6: the pipe's walls (the wall chain and PIPE AIR)
const PIPE_WALLS = new Set(QUARTERS.filter((q) => q.pipe).map((q) => q.id));
const TRANS_TAKEOFFS = new Set([...QUARTERS, ...SPINES, ...KICKERS.filter((k) => k.fam === 'TRANS')].map((f) => f.id));
/** The lane's stake on one entry: a stake multiplies only its own family (rule 1 of the plan's 3.3).
 *  ctx: { air: s of air the trick was landed from, from: the take-off's feature id, on, out: a spin onto or off a
 *  rail }. Speed, objects and other entries are never staked. */
export function stakeOf(lane, family, ctx = {}) {
  const st = LANE_STAKES[lane];
  if (!st) return 1;
  switch (family) {
    case 'gap': return st.gap || 1;
    case 'rail': return st.rail || 1;
    case 'wall': return st.wall || 1;
    case 'ground': return st.ground || 1;
    case 'flip': case 'spin': case 'grab': {
      if (ctx.on || ctx.out) return st.rail || 1; // a spin on or off a rail is a rail trick
      let k = 1;
      if (st.air && ctx.air >= LANE_STAKES.AIR_MIN - 1e-9) k = Math.max(k, st.air);
      if (st.wallAir && ctx.from && TRANS_TAKEOFFS.has(ctx.from)) k = Math.max(k, st.wallAir);
      return k;
    }
    default: return 1;
  }
}
import { STANCE_NAMES as STYLE_NAMES, createLineGuard } from './jib.js'; // trick depth: the nine rail stances, the line rules
import { keyOf, lineMultiplier, createStyle, isGrabbed, isStomped, isInAndOut, isLocked, isSwitch, isLinked, isPopped, isOneBigOne } from './style.js';

// controls fix: plain riding a line survives (LINE_OPEN, then a LINE_FADE it can be saved in)
const LINE_LIFE = SCORE.LINE_OPEN + SCORE.LINE_FADE;
const GRADE_MUL = { PERFECT: SCORE.GRADE_PERFECT, CLEAN: 1, SKETCHY: SCORE.GRADE_SKETCHY };
const STOMP_MUL = { STOMPED: LANDING.STOMP_MUL, GOOD: LANDING.GOOD_MUL };

export const SPOTS = [
  { id: 'bus', label: 'Clear the BUS GAP' },
  { id: 'threaded', label: 'Get THREADED through the tyre' },
  { id: 'pipes', label: 'Slide both pipes at the top in one line' },
  { id: 'roof', label: 'Ride a container roof and grind its edge' },
  { id: 'handrail', label: 'Take the handrail down the dock stairs' },
  { id: 'bonks', label: 'Bonk three targets in one line' },
  { id: 'perfects', label: 'Land three PERFECT POPs in one line' },
  { id: 'big', label: 'Bank a line of 10,000' },
];

export function createScore() {
  const guard = createLineGuard();
  // trick depth 3.4: style marks collected during a line, paid at the bank (+5% each, at most +50%)
  const style = createStyle((e) => s.out.push({ type: 'style', mark: e.mark, marks: e.marks }));
  const markIf = (ok, name) => { if (ok && s.line) style.mark(name); };
  const s = {
    line: null, // { entries, names: Map, raw, timer, rails: Set, roofs: Set, bonks, perfects }
    banked: 0, best: 0, lines: 0,
    flow: 0, flowOn: false, flowT: 0,
    spots: Object.fromEntries(SPOTS.map((p) => [p.id, false])),
    recent: [], // the last four entries: { name, family, pts }
    out: [],
    rail: null, // the grind being scored: { rail, styles: Set, changes }
    // fun pass 1e: the clock, the lane, the LINE link multiplier and this run's tally per lane
    time: 0, lane: null, // null until the first step with a position: no lane stake
    link: { steps: 0, at: -1e9 },
    walls: { n: 0, at: -1e9 }, // pipe plan P6: the wall chain
    run: newRun(),
  };
  // air plan S1: the run's numbers for the finish card (best entry, tricks and names, the peak multiplier, what was used)
  function newRun() { return { banked: 0, lanes: { yard: 0, main: 0, courts: 0 }, bestLine: 0, bestLane: 'main', tags: {}, best: null, tricks: 0, names: new Set(), peak: 1, used: {}, hits: 0, arcs: new Set(), found: new Set() }; }
  const TRICK_FAMILIES = new Set(['spin', 'flip', 'grab', 'rail', 'ground', 'wall']);
  /** Air plan S1: the one multiplier the HUD shows, the line multiplier times the LINK, to the nearest half. */
  const shownMul = () => Math.round(multiplier() * linkMul() * 2) / 2;
  /** A rise of the shown multiplier: `mult-up { why, mult }` for the HUD (why: NEW TRICK, FEATURE, LANE SWITCH). */
  function multCheck(before, why) {
    const m = shownMul();
    if (m > s.run.peak) s.run.peak = m;
    if (m > before + 1e-9) s.out.push({ type: 'mult-up', why, mult: m });
  }
  const linkMul = () => 1 + LINK.STEP * s.link.steps;
  /** Pipe plan P6: the walls in the current run of walls (0 once CHAIN_GAP s have passed since the last). */
  const wallsNow = () => (s.time - s.walls.at <= PIPE.CHAIN_GAP + 1e-9 ? s.walls.n : 0);
  const wallChainMul = () => 1 + PIPE.CHAIN_STEP * Math.max(0, Math.min(wallsNow(), PIPE.CHAIN_WALLS) - 1);
  /** A pipe wall counted for the chain: an air, a push-off, a hop, a plant or a lip slash. */
  function wallHit(id) {
    if (!PIPE_WALLS.has(id)) return false;
    s.walls.n = Math.min(PIPE.CHAIN_WALLS, wallsNow() + 1);
    s.walls.at = s.time;
    s.out.push({ type: 'walls', n: s.walls.n, mult: wallChainMul() });
    return true;
  }
  const maxSteps = Math.round((LINK.MAX - 1) / LINK.STEP);
  /** A feature hit: within LINK.WINDOW of the last, the LINE multiplier rises a step. */
  function feature() {
    guard.feature(); // trick depth 3.3: the manual freeze and the ground refresh count start again
    if (s.time - s.link.at <= LINK.WINDOW && s.link.steps < maxSteps) {
      const m0 = shownMul();
      s.link.steps++; s.out.push({ type: 'link', steps: s.link.steps, mult: linkMul() });
      multCheck(m0, 'FEATURE');
    }
    s.link.at = s.time;
  }

  // trick depth 3.2: the multiplier counts keys (a name without ON, OUT, PRETZEL, REDIRECT); a ground key (press,
  // manual, butter, ollie, wall tap) adds half a step
  const multiplier = () => (s.line ? lineMultiplier(s.line.keyList, { step: SCORE.MULT_STEP, max: SCORE.MULT_MAX }) : 1);
  const lineTotal = () => (s.line ? Math.round(s.line.raw * multiplier()) : 0);

  function spot(id) {
    if (s.spots[id]) return;
    s.spots[id] = true;
    s.out.push({ type: 'spot', id, label: SPOTS.find((p) => p.id === id).label });
  }

  /** Add one scoring entry to the open line (opening one if needed). */
  /** opts.ground (trick depth: presses, manuals, butters, ollies, wall taps): only the first JIB.GROUND_REFRESH_MAX
   *  since the last feature hold the line open, so a butter every few seconds cannot carry a line for ever.
   *  Lane themes L1: opts.stake names the stake when it is not the family (a wall tap pays the yard's `wall`), and
   *  opts.air, opts.from, opts.on, opts.out pick an air trick's stake (stakeOf). */
  function add(name, family, base, opts = {}) {
    if (!s.line) s.line = { entries: [], names: new Map(), keyList: [], raw: 0, timer: LINE_LIFE, rails: new Set(), roofs: new Set(), bonks: 0, perfects: 0 };
    const L = s.line;
    // repeats count the key, so a suffix (ON, OUT, PRETZEL, REDIRECT) cannot dodge the repeat rule
    const key = keyOf(name);
    const m0 = shownMul();
    const n = (L.names.get(key) || 0) + 1;
    L.names.set(key, n);
    if (n === 1) L.keyList.push({ key, family: opts.ground ? 'ground' : family });
    // speed points (the yard's stake) never count as repeats and do not hold the line open
    // (air plan S2: opts.noRepeat, a PERFECT POP: a skill, not a trick name)
    const rep = n === 1 || family === 'speed' || opts.noRepeat ? 1 : n === 2 ? SCORE.REPEAT_2 : SCORE.REPEAT_N;
    // the lane's stake (lane themes L1: only its own family) and the LINE link multiplier
    const stake = stakeOf(s.lane, opts.stake || family, opts);
    // (pipe plan P6: opts.pipe, an entry from a pipe wall, takes the wall chain)
    const pts = Math.round(base * rep * (s.flowOn ? SCORE.FLOW_MUL : 1) * stake * linkMul() * (opts.pipe ? wallChainMul() : 1));
    L.raw += pts;
    if (family !== 'speed' && (!opts.ground || guard.groundEntry())) L.timer = LINE_LIFE;
    s.run.lanes[s.lane || 'main'] += pts;
    const entry = { name, family, pts, repeat: n, key, ...(stake !== 1 ? { staked: stake, lane: s.lane } : {}) };
    L.entries.push(entry);
    s.recent.push(entry);
    if (s.recent.length > 4) s.recent.shift();
    // Flow fills by 1% per FLOW_PER_POINTS points (lane themes L1: not from speed points, so the yard's speed stake
    // cannot feed itself through Flow's cruise boost)
    if (!s.flowOn && family !== 'speed') {
      s.flow = Math.min(100, s.flow + pts / SCORE.FLOW_PER_POINTS);
      if (s.flow >= 100) { s.flowOn = true; s.flowT = SCORE.FLOW_TIME; s.out.push({ type: 'flow', on: true }); }
    }
    s.out.push({ type: 'entry', ...entry, total: lineTotal(), mult: multiplier() });
    // air plan S1: the run's tally, and the multiplier's rise with its reason
    const R = s.run;
    if (!R.best || pts > R.best.pts) R.best = { name, pts };
    if (TRICK_FAMILIES.has(family)) { R.tricks++; R.names.add(key); R.used[family] = true; }
    if (n === 1) multCheck(m0, 'NEW TRICK'); else if (shownMul() > R.peak) R.peak = shownMul();
    return entry;
  }

  /**
   * World objects (FABLE-WORLD-OBJECTS-PLAN.md 4.1, stage W1): a smaller kind of entry, so the objects pay the line
   * without reshaping it (the plan's balance limit: the autopilot's banked total per line rises 15% at most, and
   * rule O8: lap times within 0.3 s, which the Flow cruise boost would break). An object entry joins the open line's
   * points (and its multiplier at the bank) but adds no key to the multiplier, does not hold the line open, does not
   * link and does not fill Flow; with no line open its points bank at once. Repeats within a line as add().
   */
  function addObject(name, base, family = 'other', key = name) {
    const L = s.line;
    let rep = 1, n = 1;
    if (L) { L.objNames = L.objNames || new Map(); n = (L.objNames.get(key) || 0) + 1; L.objNames.set(key, n); rep = n === 1 ? 1 : n === 2 ? SCORE.REPEAT_2 : SCORE.REPEAT_N; }
    const pts = Math.round(base * rep * (s.flowOn ? SCORE.FLOW_MUL : 1));
    s.run.lanes[s.lane || 'main'] += pts;
    if (L) L.raw += pts;
    else { s.banked += pts; s.run.banked += pts; }
    const entry = { name, family, pts, repeat: n, object: true };
    s.recent.push(entry);
    if (s.recent.length > 4) s.recent.shift();
    s.out.push({ type: 'entry', ...entry, total: lineTotal(), mult: multiplier(), loose: !L });
    return entry;
  }

  /** A GOLD target scored in full (N1, FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN.md 3.4): its kind's points x GOLD.MUL,
   *  family `gap`, and the GOLD LINE banner with the target's name under it, in place of the plain THREAD, OVER or
   *  SCRAP LINE. Repeats count per target, so two GOLD targets in one line both pay in full. */
  function goldLine(e, base) {
    addObject('GOLD LINE', Math.round(base * OBJECTS.GOLD.MUL), 'gap', `GOLD:${e.id}`);
    s.out.push({ type: 'gold', label: 'GOLD LINE', name: e.name || '' });
  }

  /** Air plan S2: a plain air's points and name by its air time T (s). */
  function airPoints(T) { return Math.min(SCORE.AIR_MAX, SCORE.AIR_K * T * T); }
  function airName(T, from) { const n = from && NAT_BY_ID[from]; return n ? NAT_NAME[n.kind] : T >= SCORE.HUGE_AIR ? 'HUGE AIR' : T >= SCORE.BIG_AIR ? 'BIG AIR' : 'AIR'; } // (S4: an air off a natural hit is named for it)

  function bank({ zone = null } = {}) {
    // trick depth 3.4: FRESH (6 or more trick entries, no key repeated), then the style bonus on the line total
    const keys = s.line.entries.filter((e) => e.family !== 'speed').map((e) => e.key);
    const line = lineTotal(), st = style.bank(line, keys);
    const total = line + st.bonus;
    s.banked += total;
    s.best = Math.max(s.best, total);
    s.lines++;
    s.out.push({ type: 'bank', total, line, style: st.bonus, marks: st.marks, mult: multiplier(), count: s.line.entries.length, ...(zone ? { zone } : {}) });
    s.run.banked += total;
    if (total > s.run.bestLine) { s.run.bestLine = total; s.run.bestLane = s.lane || 'main'; }
    if (total >= 10000) spot('big');
    s.line = null;
    s.chainReset = true;
  }

  // ---- trick depth 3.4: the style marks (rules in style.js)
  const ROT = new Set(['spin', 'flip', 'cork', 'rodeo']);
  /** LINKED: a press, manual or butter that ended within LINKED_WITHIN s of this take-off or rail lock (once). */
  function linked() {
    if (s.pressEndAt == null) return;
    markIf(isLinked(s.time - s.pressEndAt), 'LINKED');
    s.pressEndAt = null;
  }
  function styleOnLand(e) {
    const tr = e.tricks || [];
    const rots = tr.filter((t) => ROT.has(t.family));
    const grabT = tr.filter((t) => t.family === 'grab').reduce((a, t) => a + (t.time || 0), 0);
    markIf(tr.length && isGrabbed(e.overlap || 0), 'GRABBED');
    markIf(isStomped({ grade: e.grade, tricks: tr }), 'STOMPED');
    markIf(tr.some((t) => t.peaked), 'PEAKED'); // air plan G1
    markIf(rots.some((t) => /^(SW |CAB)/.test(t.name)) && isSwitch({ fromSwitch: true, rotation: true, grade: e.grade }), 'SWITCH');
    if (s.popped && !e.rail) { markIf(isPopped({ named: true, tricks: tr.length }), 'POPPED'); s.popped = false; }
    markIf(isOneBigOne({ air: e.airTime || 0, rotations: rots.length, grabT, grade: e.grade }), 'ONE BIG ONE');
    // IN AND OUT: this air spun out of a grind that was spun onto
    if (s.lastGrind && rots.some((t) => /\bOUT\b/.test(t.name))) { markIf(isInAndOut({ on: s.lastGrind.sum.on, out: true }), 'IN AND OUT'); s.lastGrind = null; }
    if (e.grade === 'SKETCHY' && s.line) style.sketchy(); // a SKETCHY landing takes a mark off (never below 0)
  }

  /** Rule T7 (stage N3): an air of TRANSFER.AIR_MIN s or more off anything but a rail, landed straight on a rail. */
  function transfer(e) {
    const to = s.lastTakeoff, q = RAIL_BY_ID.get(e.surface);
    s.lastTakeoff = null;
    if (!to || !q || q.shape === 'wall' || !(e.airTime >= TRANSFER.AIR_MIN)) return;
    if (to.kind === 'hop' || to.kind === 'hop-on' || isRail(to.from)) return; // a hop-on, or rail to rail (a gap)
    const gold = to.perfect && q.transfer && q.transfer.tier === 'gold';
    const label = (q.transfer && q.transfer.name) || TRANSFER.NAME;
    add(gold ? `GOLD ${label}` : label, 'jib', (gold ? TRANSFER.GOLD : TRANSFER.POINTS) * (1 + e.airTime / TRANSFER.AIR_DIV));
    s.out.push({ type: 'gap', label: gold ? `GOLD ${label}` : label, transfer: true, ...(gold ? { gold: true } : {}) });
  }

  s.event = (e) => {
    switch (e.type) {
      // fun pass 1e: features link, the run's tally starts over at the summit
      case 'takeoff':
        s.lastTakeoff = { from: e.from || null, kind: e.kind, perfect: !!e.perfect };
        if (e.from && e.kind !== 'hop' && e.kind !== 'hop-on') feature();
        linked();
        // pipe plan P6: an air off a pipe wall counts for the wall chain, and its height over the lip scores PIPE AIR
        if (e.kind === 'quarter' && wallHit(e.from) && e.over >= PIPE.AIR_FROM - 1e-9) {
          add('PIPE AIR', 'wall', Math.min(PIPE.AIR_MAX, PIPE.AIR_PER_M * e.over), { pipe: true, noRepeat: true });
        }
        break;
      case 'lift': s.run = newRun(); break;
      // fun pass 1f: a line tag sprayed with a trick, and the lane's full set in one run
      case 'tag':
        feature();
        add('TAG', 'other', TAGS.POINTS);
        if (e.lane) s.run.tags[e.lane] = (s.run.tags[e.lane] || 0) + 1;
        if (e.set) { add(`ALL ${e.lane.toUpperCase()} TAGS`, 'gap', TAGS.SET); s.out.push({ type: 'tagset', lane: e.lane }); }
        break;
      case 'respawn': if (e.reason === 'restart') s.run = newRun(); break;
      case 'finish': s.lastFinish = s.finishCard(); break;
      case 'land': {
        // control review L1: a landing touch multiplies the grade's own multiplier (STOMPED x1.25, GOOD x1.1)
        const mul = (GRADE_MUL[e.grade] || 1) * (STOMP_MUL[e.stomp] || 1);
        // fun pass 1d: the chain; lane themes L1: the air time and the take-off pick the stake
        const pipe = PIPE_WALLS.has(e.from); // (pipe plan P6: tricks off a pipe wall take the wall chain)
        for (const t of e.tricks || []) add(t.name, t.family, t.base * mul * (t.mult || 1), { air: e.airTime, from: e.from, on: t.on, out: t.out, pipe });
        if (e.tricks && e.tricks.length) s.out.push({ type: 'grade', grade: e.grade, ...(e.stomp ? { stomp: e.stomp } : {}) });
        s.lastLand = { sum: (e.tricks || []).reduce((a, t) => a + t.base * (t.mult || 1), 0), mul };
        // air plan S2: a plain air pays AIR (graded and stomped like a trick), and its STOMP its own entry
        if (!(e.tricks && e.tricks.length) && !e.rail && e.airTime >= SCORE.AIR_MIN) {
          const base = airPoints(e.airTime);
          add(airName(e.airTime, e.from), 'air', base * mul, { air: e.airTime, from: e.from, stake: 'spin', pipe });
          if (e.stomp === 'STOMPED') add('STOMPED', 'other', SCORE.STOMP_PLAIN);
          s.lastLand = { sum: base, mul, plain: true };
        }
        styleOnLand(e);
        if (e.rail) transfer(e);
        break;
      }
      case 'stomp': {
        // a STOMP up to LANDING.AFTER s after the touchdown: the difference to a stomped landing, as its own entry
        if (!e.late || !s.lastLand || !s.lastLand.sum) break;
        const extra = s.lastLand.sum * ((GRADE_MUL[e.grade] || 1) * LANDING.STOMP_MUL - s.lastLand.mul);
        if (s.lastLand.plain) add('STOMPED', 'other', SCORE.STOMP_PLAIN + Math.max(0, extra)); // air plan S2: a plain air's late STOMP
        else if (extra > 0) add('STOMPED', 'other', extra);
        s.lastLand = null;
        break;
      }
      case 'pop':
        // LOCKED: a slide other than 50-50 held LOCKED_HOLD s, then a PERFECT POP off the rail
        if (e.perfect && e.rail && s.lastGrind && s.time - s.lastGrind.t < 0.05) {
          const g = s.lastGrind.sum;
          markIf(isLocked({ stance: g.last, stanceT: (g.held || {})[g.last] || 0, perfect: true }), 'LOCKED');
        }
        if (e.perfect) {
          add('PERFECT POP', 'other', e.rail ? SCORE.PERFECT_POP_RAIL : SCORE.PERFECT_POP_KICKER, { noRepeat: SCORE.POP_NO_REPEAT, pipe: PIPE_WALLS.has(e.wall) });
          s.line.perfects++;
          if (s.line.perfects >= 3) spot('perfects');
        }
        break;
      case 'grind':
        feature();
        linked();
        s.rail = { rail: e.rail, shape: e.shape, styles: new Set(['5050']), changes: 0, main: '5050' };
        break;
      case 'grind-style':
        if (s.rail) {
          if (!s.rail.styles.has(e.style)) s.rail.changes++;
          s.rail.styles.add(e.style);
          if (e.style !== '5050') s.rail.main = e.style;
        }
        break;
      case 'grind-end': {
        if (!s.rail) break;
        const prefix = s.rail.shape === 'pipe' ? 'PIPE ' : '';
        // trick-depth stage 1: a grind summary from jib.js (named by the stance held longest, its points with the
        // rail multiplier); without one, the rule before it (a no-input grind scores the same either way)
        // lane themes L1: a wall ride is the yard's family `wall`, every other grind the courts' `rail`
        const fam = s.rail.shape === 'wall' ? 'wall' : 'rail';
        if (e.sum) add(prefix + e.sum.name, fam, e.sum.points);
        else add(prefix + STYLE_NAMES[s.rail.main], fam, SCORE.RAIL_LAND + SCORE.RAIL_PER_S * e.time + SCORE.RAIL_NEW_LEAN * s.rail.changes);
        s.lastGrind = e.sum ? { sum: e.sum, t: s.time } : null; // trick depth 3.4: IN AND OUT, LOCKED
        const L = s.line;
        L.rails.add(e.rail);
        if (L.rails.has('P1') && L.rails.has('P2')) spot('pipes');
        if (e.rail === 'R7') spot('handrail');
        if (e.rail === 'R2' && L.roofs.size) spot('roof');
        s.rail = null;
        break;
      }
      // lane themes L1: butters, presses, manuals and ollies are the family `ground` (the courts' stake); wall taps
      // and bonks pay the yard's `wall`
      case 'butter': add('BUTTER', 'ground', SCORE.PRESS_PER_S * e.time); break;
      // trick-depth stage 2 (plan 3.1): presses, manuals and butter spins, the charged pop, wall taps
      case 'press': guard.pressEnded(); add(e.name, 'ground', e.points, { ground: true }); s.pressEndAt = s.time; break;
      case 'ollie': add(e.name, 'ground', e.name === 'NOLLIE' ? JIB.NOLLIE : JIB.OLLIE, { ground: true }); s.popped = true; break;
      case 'wall-tap': {
        // collisions stage C6: a tap after a SMACK on the snow saves it: the LINE step back, and it is not a hit
        const h = s.lastHit;
        if (e.saved === 'smack' && !e.air && h && h.id === e.solid && s.time - h.at <= JIB.WALL_TAP_AFTER + 0.05) {
          if (h.d) { s.link.steps = Math.min(maxSteps, s.link.steps + h.d); s.out.push({ type: 'link', steps: s.link.steps, mult: linkMul() }); }
          s.run.hits = Math.max(0, s.run.hits - 1);
          s.lastHit = null;
        }
        // a wall tap on a solid new to this line is a feature (once per solid per line)
        const fresh = !(s.line && s.line.wallTaps && s.line.wallTaps.has(e.solid));
        if (fresh) feature();
        add(e.air ? 'WALL BONK' : 'WALL TAP', 'other', e.points, { ground: true, stake: 'wall' });
        (s.line.wallTaps ||= new Set()).add(e.solid);
        break;
      }
      case 'bonk-tapped': add('BONK', 'other', JIB.BONK_TAPPED - SCORE.BONK); break;
      case 'slash': add('SLASH', 'other', SCORE.SLASH); break;
      // pipe plan P4: a push-off, a cutback, a wall hop, a handplant or a lip stall: a feature, family `wall`
      case 'wall-trick': { feature(); const p = wallHit(e.id); add(e.name, 'wall', e.points, { pipe: p }); break; }
      // FABLE-REVIEW 2a: on a contour wall, a lip slash and a high carve are hits (a box wall met has no `kind`)
      // FABLE-REVIEW 3.5: riding a box's top LINK.BOX_RIDE s links (ROOF RIDE scores its landing as before)
      case 'box-ride': feature(); break;
      // a pump (a stroke in rhythm on a roller or transition, or a wall's one pump) holds the open line, as a trick
      // does (FABLE-REVIEW 3.5: one line timer, re-armed by pumps, carves and lip slashes)
      case 'pump': if (s.line) s.line.timer = LINE_LIFE; break;
      case 'wall':
        // lane themes L1: family `wall` (the yard's stake)
        if (e.kind === 'lip') { feature(); const p = wallHit(e.id); add('LIP SLASH', 'wall', SCORE.LIP_SLASH, { pipe: p }); }
        else if (e.kind === 'carve' && e.top >= PIPE.LINK_TOP * e.height) { feature(); add('WALL CARVE', 'wall', SCORE.WALL_CARVE); }
        break;
      case 'bonk':
        if (e.obj && e.gold && !e.ground) goldLine(e, OBJECTS.TAP);
        else if (e.obj) addObject(e.ground ? 'GROUND TAP' : 'BONK', e.ground ? OBJECTS.GROUND_TAP : OBJECTS.TAP);
        else add(e.tapped ? 'TAPPED BONK' : 'BONK', 'other', e.tapped ? JIB.BONK_TAPPED : SCORE.BONK);
        if (s.line) { s.line.bonks++; if (s.line.bonks >= 3) spot('bonks'); }
        break;
      // physics audit C.4: air contacts with the park's objects (sim/collide.js)
      case 'graze':
        if (e.how === 'tap') {
          feature();
          add(e.inverted ? 'UPSIDE-DOWN TAP' : e.glance ? 'BALL TAP' : 'BEAM TAP', 'other', SCORE.BEAM_TAP * (e.inverted ? 2 : 1));
          s.line.bonks++; // counts for the spot "bonk three targets"
          if (s.line.bonks >= 3) spot('bonks');
        } else if (e.how === 'wire') add('WIRE TAP', 'other', SCORE.WIRE_TAP);
        else if (e.how === 'roof') { feature(); add('ROOF TAP', 'other', SCORE.ROOF_TAP); }
        else if (e.how === 'close' && e.obj) addObject('CLOSE CALL', e.points);
        else if (e.how === 'close') add('CLOSE CALL', 'other', SCORE.CLOSE_CALL * (e.inverted || e.trick ? 2 : 1));
        break;
      case 'graze-end': if (e.time > 0.05) add('CEILING SLIDE', 'other', SCORE.CEILING_PER_S * e.time); break;
      // a smack scores nothing and drops the LINE link a step (the trick chain drops in the trick director)
      // (collisions stage C6: a KNOCKBACK drops it DEFLECT.KNOCK_LINE steps; every hit counts on the finish card's HITS)
      case 'smack': {
        const d = Math.min(s.link.steps, e.knockback ? DEFLECT.KNOCK_LINE : 1);
        if (d > 0) { s.link.steps -= d; s.out.push({ type: 'link', steps: s.link.steps, mult: linkMul(), drop: true }); }
        s.run.hits++;
        s.lastHit = { id: e.id, d, at: s.time };
        s.out.push({ type: 'smack', id: e.id, knockback: !!e.knockback });
        break;
      }
      // world objects (sim/objects.js, FABLE-WORLD-OBJECTS-PLAN.md 4.1): H1 scores through 'gap' (THREADED)
      case 'hoop':
        if (e.through && !e.h1 && e.gold) goldLine(e, e.points ?? OBJECTS.THREAD);
        else if (e.through && !e.h1) addObject(e.label || 'THREAD', e.points ?? OBJECTS.THREAD, 'gap');
        else if (e.rim) addObject('RIM', OBJECTS.RIM_POINTS);
        break;
      // the diamond run (sim/diamonds.js): each frame threaded, then the whole run in one air
      case 'diamond': if (e.through) addObject('DIAMOND', OBJECTS.DIAMOND, 'other', `DIAMOND:${e.id}:${e.i}`); break;
      case 'diamond-run':
        addObject(e.label || 'DIAMOND RUN', OBJECTS.DIAMOND_RUN, 'gap');
        s.out.push({ type: 'diamond-run', label: e.label || 'DIAMOND RUN' });
        break;
      case 'gate':
        addObject('GATE', OBJECTS.GATE + OBJECTS.GATE_SET * ((e.n || 1) - 1));
        // round 2 N4 (plan 5.3): SLALOM CLEAN, every gate of a set in one pass, and its banner
        if (e.clean) { addObject('SLALOM CLEAN', OBJECTS.SLALOM_CLEAN + OBJECTS.SLALOM_PER_GATE * e.of); s.out.push({ type: 'slalom', label: `SLALOM ${e.of}/${e.of}` }); }
        break;
      case 'over': if (e.gold) goldLine(e, OBJECTS.OVER); else addObject('OVER', OBJECTS.OVER, 'gap'); break;
      case 'under': addObject('LIMBO', OBJECTS.LIMBO + (e.gap < OBJECTS.LIMBO_LOW_GAP ? OBJECTS.LIMBO_LOW : 0)); break;
      case 'knock':
        addObject('SMASH', OBJECTS.SMASH);
        if (e.n === e.of && e.of > 1) addObject('STRIKE', OBJECTS.STRIKE);
        break;
      case 'spray': addObject('SPRAYED', OBJECTS.SPRAYED); break;
      case 'scrap':
        if (e.n === e.of) { s.run.arcs.add(e.id); s.out.push({ type: 'arc', id: e.id }); } // (target layer 2.3: the save's "arc done once")
        if (e.gold) {
          addObject('GOLD SCRAP', Math.round(OBJECTS.SCRAP * OBJECTS.GOLD.MUL), 'gap');
          if (e.n === e.of) goldLine(e, OBJECTS.SCRAP_LINE);
          break;
        }
        addObject('SCRAP', OBJECTS.SCRAP);
        if (e.n === e.of) addObject('SCRAP LINE', OBJECTS.SCRAP_LINE);
        break;
      // the target layer (sim/targets.js, TARGET_LAYER_PLAN.md 2.5 and 2.6), family `gap`
      case 'hidden':
        addObject(`FOUND: ${(e.name || '').toUpperCase()}`, e.first ? TARGETS.HIDDEN.FIRST : TARGETS.HIDDEN.AGAIN, 'gap');
        s.run.found.add(e.id);
        s.out.push({ type: 'hidden', id: e.id, label: `FOUND: ${(e.name || '').toUpperCase()}`, first: !!e.first });
        break;
      case 'line-step': addObject('THREAD', TARGETS.LINE.GATE + TARGETS.LINE.GATE_SET * ((e.n || 1) - 1), 'other', `LINE:${e.id}:${e.n}`); break;
      case 'line-run':
        addObject(e.label || 'THREAD LINE', TARGETS.LINE.CLEAN + TARGETS.LINE.PER_STEP * e.of, 'gap');
        s.out.push({ type: 'slalom', label: `${e.label || 'THREAD LINE'} ${e.of}/${e.of}` });
        break;
      case 'roof':
        add('ROOF RIDE', 'other', SCORE.ROOF_RIDE);
        s.line.roofs.add(e.solid);
        if (s.line.rails.has('R2')) spot('roof');
        break;
      case 'gap':
        feature();
        add(e.label, 'gap', e.points);
        s.out.push({ type: 'gap', label: e.label });
        if (e.id === 'BUS_GAP') spot('bus');
        if (e.id === 'THREADED') spot('threaded');
        break;
      default: break;
    }
  };

  s.step = (dt, r) => {
    s.time += dt;
    // fun pass 1e: the lane (a switch while linked adds LINK.SWITCH steps), the link's decay, the yard's speed points
    if (Number.isFinite(r.x) && Number.isFinite(r.z)) {
      const lane = laneAt(r.x, r.z);
      if (lane !== s.lane) {
        if (s.lane && s.link.steps > 0 && s.time - s.link.at <= LINK.WINDOW) {
          const m0 = shownMul();
          s.link.steps = Math.min(maxSteps, s.link.steps + LINK.SWITCH); s.link.at = s.time;
          s.out.push({ type: 'link', steps: s.link.steps, mult: linkMul(), lane, switched: true });
          multCheck(m0, 'LANE SWITCH');
        }
        s.lane = lane;
      }
      const sp = r.speedNow || 0, per = (LANE_STAKES[lane] || {}).speed || 0;
      if (per && s.line && sp > LANE_STAKES.SPEED_FROM) {
        s.speedAcc = (s.speedAcc || 0) + dt * per * sp / LANE_STAKES.SPEED_FROM;
        if (s.speedAcc >= per) { add('SPEED', 'speed', s.speedAcc); s.speedAcc = 0; }
      }
    }
    if (s.link.steps > 0 && s.time - s.link.at > LINK.WINDOW) { s.link.steps--; s.link.at = s.time; s.out.push({ type: 'link', steps: s.link.steps, mult: linkMul(), drop: true }); }
    // the line stays open through air and grinds, and for LINE_OPEN seconds of plain riding after its last trick,
    // then fades for LINE_FADE seconds (controls fix) before it banks
    // trick depth decision 2: a manual or butter stops the clock, at most MANUAL_FREEZE s once between features
    const frozen = s.line && r.mode === 'RIDE' && r.jib && guard.frozen(dt, !!r.jib.ground);
    if (frozen) s.link.at += dt; // and the LINK window with it
    if (s.line && r.mode === 'RIDE' && !frozen) {
      s.line.timer -= dt;
      if (s.line.timer <= 0) bank();
    }
    // air plan S2: entering a zone banks a line of BANK_AT_ZONE entries or more (once on the snow), so a run is
    // several lines: a payout each zone, and the repeats, the multiplier and the chain start again
    if (SCORE.BANK_AT_ZONE && r.x !== undefined) {
      const z = zoneAt(r.x, r.z);
      if (z && z.name !== s.zoneName) { if (s.zoneName) s.zoneBank = true; s.zoneName = z.name; }
      if (s.zoneBank && r.mode === 'RIDE') {
        s.zoneBank = false;
        if (s.line && s.line.entries.length >= SCORE.BANK_AT_ZONE) bank({ zone: s.zoneName });
      }
    }
    if (s.flowOn) {
      s.flowT -= dt;
      s.flow = Math.max(0, (s.flowT / SCORE.FLOW_TIME) * 100);
      if (s.flowT <= 0) { s.flowOn = false; s.flow = 0; s.out.push({ type: 'flow', on: false }); }
    } else if (!s.line) s.flow = Math.max(0, s.flow - SCORE.FLOW_DRAIN * dt);
    r.boost = s.flowOn ? SCORE.FLOW_CRUISE_BOOST : 0;
    // fun pass 1d: a banked line clears the trick chain
    if (s.chainReset) { s.chainReset = false; if (r.tricks && r.tricks.resetChain) r.tricks.resetChain(); }
  };

  s.lineTotal = lineTotal;
  /** Fun pass 1e: the finish card: this run's points (with the open line), medal, the lane that scored most, the
   *  best banked line and its lane, and the tags sprayed per lane. `lanes` counts each lane's points before the
   *  line multiplier (where they were scored). */
  s.finishCard = () => {
    const t = s.run.banked + lineTotal();
    const medal = (MEDAL_AT.find(([, at]) => t >= at) || [null])[0];
    const lanes = s.run.lanes, top = Object.keys(lanes).reduce((a, b) => (lanes[b] > lanes[a] ? b : a), 'main');
    const best = Math.max(s.run.bestLine, lineTotal());
    const R = s.run;
    // air plan S1: one tip from what this run did not use
    const tip = !R.used.grab ? 'NO GRABS THIS RUN: TAP A CORNER IN THE AIR'
      : !R.used.spin && !R.used.flip ? 'NO SPINS THIS RUN: FLICK SIDEWAYS IN THE AIR'
        : !R.used.rail ? 'NO RAILS THIS RUN: RIDE ONTO ONE AND LEAN'
          : !R.used.ground ? 'NO MANUALS THIS RUN: SLIDE DOWN AND KEEP ON THE SNOW'
            : R.names.size < 6 ? 'NEW TRICKS RAISE THE MULTIPLIER: MIX THEM UP' : null;
    return { total: t, medal, lane: top, bestLine: best, bestLane: best > s.run.bestLine ? (s.lane || 'main') : s.run.bestLane, lanes: { ...lanes }, tags: { ...s.run.tags },
      bestEntry: R.best ? { ...R.best } : null, tricks: R.tricks, different: R.names.size, peak: R.peak, tip, hits: R.hits, arcs: R.arcs.size, found: R.found.size };
  };
  /** Air plan S1: the run so far (banked plus the open line). */
  s.runTotal = () => s.run.banked + lineTotal();
  /** Air plan S1: the next medal and the share of the way to it from the one below: { medal, k } (null past GOLD). */
  s.pace = () => {
    const t = s.runTotal(), up = [...MEDAL_AT].reverse(); // BRONZE, SILVER, GOLD
    for (let i = 0; i < up.length; i++) if (t < up[i][1]) { const lo = i ? up[i - 1][1] : 0; return { medal: up[i][0], k: (t - lo) / (up[i][1] - lo) }; }
    return null;
  };
  s.shownMul = shownMul;
  s.linkMul = linkMul;
  /** The LINE bar: the share of LINK.WINDOW left before the multiplier drops a step (0 with no link). */
  // controls fix: full while the link holds, then down to empty over its last LINK.FADE seconds
  s.linkTimer = () => (s.link.steps > 0 ? Math.max(0, Math.min(1, (LINK.WINDOW - (s.time - s.link.at)) / LINK.FADE)) : 0);
  s.multiplier = multiplier;
  s.walls = wallsNow; // pipe plan P6: the walls in the current run of walls (0: none), for the WALLS chip
  /** Trick depth 3.4: the open line's style marks and the bonus they would add at the bank. */
  s.styleMarks = () => style.marks;
  s.styleBonus = () => (s.line ? style.bonus(lineTotal()) : 0);
  /** The line bar: the share of the plain-riding time left (0..1). */
  s.lineTimer = () => (s.line ? Math.max(0, s.line.timer / LINE_LIFE) : 0);
  /** Controls fix: 0 while the line holds, rising to 1 over its LINE_FADE (it banks at 1). */
  s.lineFade = () => (s.line ? Math.max(0, Math.min(1, 1 - s.line.timer / SCORE.LINE_FADE)) : 0);
  return s;
}
