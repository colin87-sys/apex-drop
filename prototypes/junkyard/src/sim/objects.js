// World object sensors (junkyard-proto/v2-objects/FABLE-WORLD-OBJECTS-PLAN.md 4.1 to 4.3, stage W1). Pure: no
// three.js. The rider calls three things:
//
//   ringFrom(id, perfect)             on a take-off: the ring that take-off arms (r.hoop), or null; a GOLD ring
//                                     (tier 'gold') arms only on a PERFECT POP take-off, and is preferred then
//   sense.magnet(r, dt)               in the air: the armed ring's magnet (H1 keeps AIR.HOOP_MAGNET)
//   sense.thread(r, oz)               in the air, after the move: the armed ring's plane crossed
//   sense.step(r, ox, oy, oz, ev0)    once per step after the position update: every other sensor, and the ring's
//                                     plane; `ev0` is the length of r.events before the step (to see its slashes)
//
// Events (score.js scores them, once each as stated):
//   hoop  { id, through, d, h1, label, points, rim }  a ring's plane crossed (H1 also emits its 'gap', THREADED);
//                                         a portal's opening passed (stage N2: `portal: true`, in the air or on snow)
//   bonk  { id, kind, obj, ground }       a tap target touched (once per air; a ground target once per pass)
//   graze { how: 'close', id, obj, clear } a pass object within its band at GRAZE_SPEED or more (once per pass)
//   gate  { id, set, n, of, clean }        ridden between the posts on the snow at GATE_SPEED or more; n counts the
//                                          set's gates in a row, in order (a missed gate restarts it); clean: the
//                                          set's last gate with all `of` of them in this pass (SLALOM CLEAN)
//   over  { id }                           flown over a scored over (the cable)
//   under { id, gap }                      ridden or flown under a beam, gap over the head
//   knock { id, piece, n, of }             a piece knocked (soft, no speed change); all of them: n === of
//   spray { id }                           a slash within reach of a target or a pass object (once per descent)
//   scrap { id, n, of }                    a token collected
//   hidden, line-step, line-run            the target layer (sim/targets.js)
// A GOLD target's events (`tier: 'gold'`, FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN.md 3.3, stage N1) carry `gold: true`
// and its `name`; scoring one in full (a ring threaded, a tap touched in the air, an over flown, a whole arc) adds
// OBJECTS.GOLD.METER to the boost meter through `addMeter`.
// Nothing here changes the rider's speed or path except the ring magnet. Solids stay passable until stage W3.
import { OBJECTS as OBJ_CFG, AIR } from '../config.js';
import { OBJECTS, OBJ, collidersOf, clearance, objectsNear, RING_ZONES, portalMiss } from '../park/objects.js';
import { HOOP_ZONE, BONK_TARGETS, laneAt } from '../park/zones.js';
import { GAPS } from '../park/layout.js';
import { snowAt } from '../park/terrain.js';
import { hyp } from './hyp.js';
import { createDiamondSense } from './diamonds.js';
import { createTargetSense } from './targets.js';

const H1 = HOOP_ZONE ? { ...HOOP_ZONE, id: HOOP_ZONE.id, via: HOOP_ZONE.from, magnet: AIR.HOOP_MAGNET, gap: GAPS.find((g) => g.through === HOOP_ZONE.id) || null } : null;

// rings: the first ring of each lane (by pz) pulls at RING_MAGNET_FIRST, the later ones at RING_MAGNET_LATER (D2)
const seenLane = new Set();
const OBJ_RINGS = RING_ZONES.slice().sort((a, b) => a.z - b.z).map((z) => {
  const lane = laneAt(z.x, z.z), o = OBJECTS.find((q) => q.id === z.id), gold = o.tier === 'gold';
  // a GOLD ring is not a lane's teaching ring: it pulls at GOLD.MAGNET, and only once armed by a PERFECT POP
  const first = !gold && !seenLane.has(lane);
  if (!gold) seenLane.add(lane);
  return { ...z, lane, gold, name: o.name, magnet: gold ? OBJ_CFG.GOLD.MAGNET : first ? OBJ_CFG.RING_MAGNET_FIRST : OBJ_CFG.RING_MAGNET_LATER, o };
});
/** H1 and the object rings. */
export const RINGS = H1 ? [H1, ...OBJ_RINGS] : [...OBJ_RINGS];
const RING_BY_VIA = new Map(), GOLD_BY_VIA = new Map();
for (const g of RINGS) { const by = g.gold ? GOLD_BY_VIA : RING_BY_VIA; if (!by.has(g.via)) by.set(g.via, g); }
// kickers with a GOLD target of another kind (stage N2: OVER THE CULVERT): a PERFECT POP off them goes for it, so
// their plain ring is not armed then (its magnet would pull the flight back down into the pipe)
const GOLD_OTHER = new Set(OBJECTS.filter((o) => o.tier === 'gold' && o.verb !== 'ring').map((o) => o.via));
/**
 * The ring a take-off from `id` arms, or null: its GOLD ring on a PERFECT POP (`perfect`), else its plain ring; on
 * a PERFECT POP off a kicker whose GOLD target is not a ring, none.
 */
export const ringFrom = (id, perfect = false) => {
  if (perfect && GOLD_OTHER.has(id) && !GOLD_BY_VIA.has(id)) return null;
  const g = (id && ((perfect && GOLD_BY_VIA.get(id)) || RING_BY_VIA.get(id))) || null;
  return g && (g === H1 || OBJ_CFG.ON) ? g : null;
};

// a tap object standing where a layout bonk already stands is that bonk (the BONKS table scores it)
const BONK_IDS = new Set(BONK_TARGETS.map((b) => b.id));
const bonkTwin = (o) => (o.existing && BONK_IDS.has(o.existing) ? o.existing : (BONK_TARGETS.find((b) => hyp(b.x - o.at[0], b.z - o.at[1]) < 0.5) || {}).id || null);
/** Tap objects served by a layout bonk: object id -> bonk id. */
export const BONK_TWINS = Object.fromEntries(OBJECTS.filter((o) => o.verb === 'tap').map((o) => [o.id, bonkTwin(o)]).filter(([, b]) => b));

// what each object needs, once
const PREP = new Map();
for (const o of OBJECTS) {
  if (o.verb === 'ring') continue;
  // a tap on a layout bonk: the bonk scores it in the air; a ground target's touch on the snow is sensed here
  if (o.verb === 'tap' && BONK_TWINS[o.id] && !o.ground) continue;
  if (o.verb === 'over' && (o.quiet || !o.points)) continue; // the bodies under gaps score through their GAPS rows
  const p = { o, cols: collidersOf(o) };
  if (o.verb === 'tap') { const y = snowAt(o.at[0], o.at[1]); p.y0 = y + o.h0; p.y1 = y + o.h1; }
  if (o.verb === 'spray' || o.verb === 'pass') p.spray = { x: o.at[0], z: o.at[1], reach: o.reach || 4 };
  PREP.set(o.id, p);
}

// slalom sets (round 2 N4, FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 5.3): each set's gates in pz order, so a gate
// crossed after a missed one restarts the count
const SET_ORDER = new Map();
{
  const sets = new Map();
  for (const o of OBJECTS) if (o.verb === 'gate' && o.set) { if (!sets.has(o.set)) sets.set(o.set, []); sets.get(o.set).push(o); }
  for (const list of sets.values()) list.sort((a, b) => a.at[1] - b.at[1]).forEach((o, i) => SET_ORDER.set(o.id, { i, of: list.length }));
}

const MODE_AIR = 'AIR', MODE_RIDE = 'RIDE';
const crosses = (ox, oz, nx, nz, a, b) => {
  const d = (nx - ox) * (b[1] - a[1]) - (nz - oz) * (b[0] - a[0]);
  if (Math.abs(d) < 1e-12) return false;
  const s = ((a[0] - ox) * (b[1] - a[1]) - (a[1] - oz) * (b[0] - a[0])) / d;
  const u = ((a[0] - ox) * (nz - oz) - (a[1] - oz) * (nx - ox)) / d;
  return s >= 0 && s <= 1 && u >= 0 && u <= 1;
};

/** The sensors' state for one rider. */
export function createObjectSense(emit, addMeter = null) {
  const gold = (o) => (o.tier === 'gold' ? { gold: true, name: o.name } : null);
  const goldScored = (o) => { if (o.tier === 'gold' && addMeter) addMeter(OBJ_CFG.GOLD.METER); };
  const st = {
    air: new Set(), // once per air (taps)
    near: new Map(), // id -> inside the band now (passes, ground taps, unders): fires on entry
    knocked: new Map(), // id -> Set of pieces (reset on a respawn or a lift)
    scrap: new Map(),
    sprayed: new Set(),
    gates: { set: null, n: 0, last: null },
    mode: null, lastZ: -Infinity,
  };
  const targets = createTargetSense(emit); // the target layer's hidden targets and thread-through lines (sim/targets.js)
  const diamonds = createDiamondSense((e) => { emit(e); targets.event(e); });
  const reset = () => { st.knocked.clear(); st.scrap.clear(); st.sprayed.clear(); st.near.clear(); st.gates = { set: null, n: 0, last: null }; };

  /** The armed ring's magnet: pull toward its centre where the rider crosses its plane. */
  function magnet(r, dt) {
    const g = r.hoop;
    if (!g || !(r.vz > 0.5) || r.z >= g.z) return;
    const T = (g.z - r.z) / r.vz;
    const ex = g.x - (r.x + r.vx * T);
    const ey = g.y - (r.y + OBJ.CENTRE + r.vy * T - 0.5 * AIR.GRAVITY * T * T);
    // an object ring pulls only on the miss beyond RING_DEAD m: a line that already threads it is left alone (rule O8)
    const d = hyp(ex, ey), T2 = Math.max(0.1, T), dead = g === H1 ? 0 : OBJ_CFG.RING_DEAD;
    if (d <= dead) return;
    const a = Math.min(g.magnet, (2 * (d - dead)) / (T2 * T2));
    r.vx += (ex / d) * a * dt; r.vy += (ey / d) * a * dt;
  }

  function thread(r, oz) {
    const g = r.hoop;
    if (!g || !(oz < g.z && r.z >= g.z)) return;
    r.hoop = null;
    const d = hyp(r.x - g.x, r.y + OBJ.CENTRE - g.y), through = d < g.innerR;
    // H1 scores through its GAPS row (THREADED) as before; an object ring scores THREAD, or its own name (SWISH)
    if (through && g === H1 && g.gap) { r.stats.gaps++; emit({ type: 'gap', id: g.gap.id, label: g.gap.label, points: g.gap.points }); }
    else if (through) r.stats.gaps++;
    emit({ type: 'hoop', id: g.id, through, d, h1: g === H1, label: g.label || null, points: g.points ?? null, rim: !through && d - g.innerR < OBJ_CFG.RIM, ...(g.o && gold(g.o)) });
    if (through && g.o) goldScored(g.o);
  }

  function step(r, ox, oy, oz, ev0 = r.events.length) {
    if (!OBJ_CFG.ON) return;
    diamonds.step(r, ox, oy, oz); // the diamond run's frames (sim/diamonds.js)
    targets.step(r, ox, oy, oz);
    // a new air, a respawn or a lift (the rider jumps back up the hill)
    if (r.mode === MODE_AIR && st.mode !== MODE_AIR) st.air.clear();
    if (r.z < st.lastZ - 30) reset();
    st.mode = r.mode; st.lastZ = r.z;
    // the slashes of this step
    let slash = false;
    for (let i = ev0; i < r.events.length; i++) if (r.events[i].type === 'slash') slash = true;
    const air = r.mode === MODE_AIR, ride = r.mode === MODE_RIDE, sp = r.speedNow ?? r.speed;
    for (const o of objectsNear(r.z)) {
      const p = PREP.get(o.id);
      if (!p) continue;
      switch (o.verb) {
        case 'tap': {
          if (!((air && !BONK_TWINS[o.id]) || (o.ground && ride))) { st.near.delete(o.id); break; }
          const d = hyp(o.at[0] - r.x, o.at[1] - r.z) - o.r;
          const inside = d < OBJ.BONK_RANGE && r.y + 1.2 > p.y0 && r.y < p.y1 + 0.4;
          if (air) { if (inside && !st.air.has(o.id)) { st.air.add(o.id); r.stats.bonks++; emit({ type: 'bonk', id: o.id, kind: o.kind, obj: true, ground: false, ...gold(o) }); goldScored(o); } }
          else {
            if (inside && !st.near.get(o.id)) { r.stats.bonks++; emit({ type: 'bonk', id: o.id, kind: o.kind, obj: true, ground: true }); }
            st.near.set(o.id, inside);
          }
          break;
        }
        case 'pass': {
          const d = clearance(p.cols[0], r.x, r.y, r.z), band = d > 0 && d <= OBJ.GRAZE;
          const was = st.near.get(o.id);
          if (band && sp >= OBJ.GRAZE_SPEED) {
            if (!was) st.near.set(o.id, { d });
            else was.d = Math.min(was.d, d);
          } else if (was && d > OBJ.GRAZE) {
            // the pass ends outside the band: a CLOSE CALL at its smallest clearance
            st.near.delete(o.id);
            emit({ type: 'graze', how: 'close', id: o.id, obj: true, clear: was.d, mode: r.mode, points: Math.round(OBJ_CFG.CLOSE_CALL + OBJ_CFG.CLOSE_CALL_NEAR * (1 - was.d / OBJ.GRAZE)) });
          }
          break;
        }
        case 'portal': {
          // stage N2: the opening's plane crossed this step, the rider's centre inside it (no arming, no magnet)
          const z = o.at[1];
          if (!(oz < z && r.z >= z)) break;
          const f = (z - oz) / (r.z - oz || 1), x = ox + (r.x - ox) * f, y = oy + (r.y - oy) * f, d = portalMiss(o, x, y);
          if (d <= 0) { r.stats.gaps++; emit({ type: 'hoop', id: o.id, through: true, portal: true, d: 0, h1: false, label: o.label || null, points: o.points ?? null, rim: false }); }
          break;
        }
        case 'gate': {
          if (r.y - snowAt(r.x, r.z) >= OBJ_CFG.GATE_BELOW || sp < OBJ_CFG.GATE_SPEED || !crosses(ox, oz, r.x, r.z, o.a, o.b)) break;
          const set = o.set || null, gs = st.gates, ord = SET_ORDER.get(o.id) || null;
          gs.n = ord && gs.set === set && gs.last === ord.i - 1 ? gs.n + 1 : 1;
          gs.set = set; gs.last = ord ? ord.i : null;
          const clean = !!ord && ord.of > 1 && gs.n === ord.of;
          emit({ type: 'gate', id: o.id, set, n: gs.n, of: ord ? ord.of : 1, clean });
          break;
        }
        case 'over': {
          const c = p.cols[0];
          if (air && oz < c.z1 && r.z >= c.z0 && r.x >= c.x0 - 0.3 && r.x <= c.x1 + 0.3 && r.y >= c.y1 && !st.air.has(o.id)) { st.air.add(o.id); emit({ type: 'over', id: o.id, ...gold(o) }); goldScored(o); }
          break;
        }
        case 'under': {
          const c = p.cols[0], inside = r.x >= c.x0 && r.x <= c.x1 && r.z >= c.z0 && r.z <= c.z1;
          const gap = c.y0 - (r.y + OBJ.BODY_H), ok = inside && gap >= 0 && gap <= OBJ.UNDER_GAP;
          if (ok && !st.near.get(o.id)) emit({ type: 'under', id: o.id, gap });
          st.near.set(o.id, ok);
          break;
        }
        case 'knock': {
          let got = st.knocked.get(o.id);
          p.cols.forEach((c, k) => {
            if (got && got.has(k)) return;
            if (clearance(c, r.x, r.y, r.z) <= 0) {
              if (!got) st.knocked.set(o.id, (got = new Set()));
              got.add(k);
              emit({ type: 'knock', id: o.id, piece: k, n: got.size, of: p.cols.length });
            }
          });
          break;
        }
        case 'scrap': {
          let got = st.scrap.get(o.id);
          o.pts.forEach(([x, z, h], k) => {
            if (got && got.has(k)) return;
            if (hyp(r.x - x, r.z - z, r.y + OBJ.SCRAP_CENTRE - (snowAt(x, z) + h)) < OBJ.SCRAP_R) {
              if (!got) st.scrap.set(o.id, (got = new Set()));
              got.add(k);
              emit({ type: 'scrap', id: o.id, n: got.size, of: o.pts.length, ...gold(o) });
              if (got.size === o.pts.length) goldScored(o);
            }
          });
          break;
        }
        default: break;
      }
      // a slash on the snow near a spray target or a pass object
      if (slash && ride && p.spray && !st.sprayed.has(o.id) && hyp(r.x - p.spray.x, r.z - p.spray.z) <= p.spray.reach) {
        st.sprayed.add(o.id);
        emit({ type: 'spray', id: o.id });
      }
    }
  }

  return { step, magnet, thread, reset, state: st, targets };
}
