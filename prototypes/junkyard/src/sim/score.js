// Lines, multipliers, repeats, Flow and spots (docs-plan/PLAN.md, "Points" and "Spots"). Pure: no three.js, no
// DOM. Feed it the rider's events and step it with the rider; it never takes points away.
//
//   const s = createScore();
//   s.event(e, rider)  // every rider event, in order
//   s.step(dt, rider)  // once per simulation step: the line timer, Flow
//   s.out              // [{ type: 'entry' | 'bank' | 'flow' | 'spot', ... }] for the display, drained by it
import { SCORE } from '../config.js';

const GRADE_MUL = { PERFECT: SCORE.GRADE_PERFECT, CLEAN: 1, SKETCHY: SCORE.GRADE_SKETCHY };
const STYLE_NAMES = { '5050': '50-50', boardslide: 'BOARDSLIDE', lipslide: 'LIPSLIDE', nosepress: 'NOSE PRESS', tailpress: 'TAIL PRESS' };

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
  const s = {
    line: null, // { entries, names: Map, raw, timer, rails: Set, roofs: Set, bonks, perfects }
    banked: 0, best: 0, lines: 0,
    flow: 0, flowOn: false, flowT: 0,
    spots: Object.fromEntries(SPOTS.map((p) => [p.id, false])),
    recent: [], // the last four entries: { name, family, pts }
    out: [],
    rail: null, // the grind being scored: { rail, styles: Set, changes }
  };

  const multiplier = () => (s.line ? Math.min(SCORE.MULT_MAX, 1 + SCORE.MULT_STEP * (s.line.names.size - 1)) : 1);
  const lineTotal = () => (s.line ? Math.round(s.line.raw * multiplier()) : 0);

  function spot(id) {
    if (s.spots[id]) return;
    s.spots[id] = true;
    s.out.push({ type: 'spot', id, label: SPOTS.find((p) => p.id === id).label });
  }

  /** Add one scoring entry to the open line (opening one if needed). */
  function add(name, family, base) {
    if (!s.line) s.line = { entries: [], names: new Map(), raw: 0, timer: SCORE.LINE_OPEN, rails: new Set(), roofs: new Set(), bonks: 0, perfects: 0 };
    const L = s.line;
    const n = (L.names.get(name) || 0) + 1;
    L.names.set(name, n);
    const rep = n === 1 ? 1 : n === 2 ? SCORE.REPEAT_2 : SCORE.REPEAT_N;
    const pts = Math.round(base * rep * (s.flowOn ? SCORE.FLOW_MUL : 1));
    L.raw += pts;
    L.timer = SCORE.LINE_OPEN;
    const entry = { name, family, pts, repeat: n };
    L.entries.push(entry);
    s.recent.push(entry);
    if (s.recent.length > 4) s.recent.shift();
    // Flow fills by 1% per FLOW_PER_POINTS points
    if (!s.flowOn) {
      s.flow = Math.min(100, s.flow + pts / SCORE.FLOW_PER_POINTS);
      if (s.flow >= 100) { s.flowOn = true; s.flowT = SCORE.FLOW_TIME; s.out.push({ type: 'flow', on: true }); }
    }
    s.out.push({ type: 'entry', ...entry, total: lineTotal(), mult: multiplier() });
    return entry;
  }

  function bank() {
    const total = lineTotal();
    s.banked += total;
    s.best = Math.max(s.best, total);
    s.lines++;
    s.out.push({ type: 'bank', total, mult: multiplier(), count: s.line.entries.length });
    if (total >= 10000) spot('big');
    s.line = null;
    s.chainReset = true;
  }

  s.event = (e) => {
    switch (e.type) {
      case 'land': {
        const mul = GRADE_MUL[e.grade] || 1;
        for (const t of e.tricks || []) add(t.name, t.family, t.base * mul * (t.mult || 1)); // fun pass 1d: the chain
        if (e.tricks && e.tricks.length) s.out.push({ type: 'grade', grade: e.grade });
        break;
      }
      case 'pop':
        if (e.perfect) {
          add('PERFECT POP', 'other', e.rail ? SCORE.PERFECT_POP_RAIL : SCORE.PERFECT_POP_KICKER);
          s.line.perfects++;
          if (s.line.perfects >= 3) spot('perfects');
        }
        break;
      case 'grind':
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
        const base = SCORE.RAIL_LAND + SCORE.RAIL_PER_S * e.time + SCORE.RAIL_NEW_LEAN * s.rail.changes;
        const prefix = s.rail.shape === 'pipe' ? 'PIPE ' : '';
        add(prefix + STYLE_NAMES[s.rail.main], 'rail', base);
        const L = s.line;
        L.rails.add(e.rail);
        if (L.rails.has('P1') && L.rails.has('P2')) spot('pipes');
        if (e.rail === 'R7') spot('handrail');
        if (e.rail === 'R2' && L.roofs.size) spot('roof');
        s.rail = null;
        break;
      }
      case 'butter': add('BUTTER', 'other', SCORE.PRESS_PER_S * e.time); break;
      case 'slash': add('SLASH', 'other', SCORE.SLASH); break;
      case 'bonk':
        add('BONK', 'other', SCORE.BONK);
        s.line.bonks++;
        if (s.line.bonks >= 3) spot('bonks');
        break;
      case 'roof':
        add('ROOF RIDE', 'other', SCORE.ROOF_RIDE);
        s.line.roofs.add(e.solid);
        if (s.line.rails.has('R2')) spot('roof');
        break;
      case 'gap':
        add(e.label, 'gap', e.points);
        s.out.push({ type: 'gap', label: e.label });
        if (e.id === 'BUS_GAP') spot('bus');
        if (e.id === 'THREADED') spot('threaded');
        break;
      default: break;
    }
  };

  s.step = (dt, r) => {
    // the line stays open through air and grinds, and for LINE_OPEN seconds of plain riding after its last trick
    if (s.line && r.mode === 'RIDE') {
      s.line.timer -= dt;
      if (s.line.timer <= 0) bank();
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
  s.multiplier = multiplier;
  s.lineTimer = () => (s.line ? Math.max(0, s.line.timer / SCORE.LINE_OPEN) : 0);
  return s;
}
