// Transfers (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN.md 4.1, stage N0): on each line's no-input ride (seed 0), every
// air that lands on a feature instead of the snow: onto a rail, onto a roof (a box top) or into a wall ride. Used by
// tests/transfer.test.mjs and tools/transfer-report.mjs. Pure: no three.js.
//
// A transfer is counted as rule T7 will score it: the air is 0.5 s or more and it is not a hop-on (the auto hop from
// the snow onto a box or rail). Its source is what the rider left: a kicker, a quarter, a roof, a rail (rail to rail
// by a pop), a spine or the terrain (a lip or bench with no feature). An air that lands back on the feature it left
// (a quarter's air into its own wall) is not one.
import * as L from '../src/park/layout.js';
import { inGarden } from '../src/park/terrain.js';
import { rideTrace } from './objects.mjs';

/** Rule T7: an air shorter than this onto a feature is a hop, not a transfer. */
export const TRANSFER_AIR_MIN = 0.5;
const HOP_KINDS = new Set(['hop', 'hop-on']);

/** Every line of LINES but the Garden's own short lines. */
export const TRANSFER_LINES = Object.keys(L.LINES).filter((l) => !/^garden/.test(l));

const KIND = {};
for (const k of L.KICKERS) KIND[k.id] = 'kicker';
for (const q of L.RAILS) KIND[q.id] = q.shape === 'wall' ? 'wall' : 'rail';
for (const q of L.QUARTERS) KIND[q.id] = 'quarter';
for (const b of [...L.BOXES, ...L.SCENERY_BOXES]) KIND[b.id] = 'roof';
for (const s of L.SPINES || []) KIND[s.id] = 'spine';
/** What a feature id is, for a transfer's ends. */
export const kindOf = (id) => (id ? KIND[id] || 'feature' : 'terrain');

const zoneOf = (x, z) => (L.ZONES.find((q) => x >= q.px[0] && x < q.px[1] && z >= q.pz[0] && z < q.pz[1]) || { name: 'OUTSIDE' }).name;

/**
 * The transfers on one ride (rideTrace's shape). Each is { from, fromKind, to, toKind, air, z0, z, x, zone, garden }:
 * toKind 'rail' (a grind starts from the air), 'roof' (lands on a box top) or 'wall' (lands into a wall ride).
 */
export function transfersOf(ride) {
  const out = [];
  let to = null;
  for (const e of ride.ev) {
    if (e.k === 'to') { to = e; continue; }
    if (e.k !== 'ld' || !to || HOP_KINDS.has(to.kind)) continue;
    if (!(e.air >= TRANSFER_AIR_MIN)) continue;
    let target = null, toKind = null;
    if (e.rail) { target = e.surface; toKind = kindOf(target) === 'wall' ? 'wall' : 'rail'; }
    else if (e.wall) { target = e.wall; toKind = 'wall'; }
    else if (e.surface && e.surface !== 'snow') { target = e.surface; toKind = 'roof'; }
    if (!toKind || target === to.id) continue; // an air out of a quarter back into it is not a transfer
    out.push({ from: to.id, fromKind: kindOf(to.id), to: target, toKind, air: e.air, z0: to.z, z: e.z, x: e.x, v: to.v, zone: zoneOf(e.x, e.z), garden: inGarden(e.x, e.z) });
  }
  return out;
}

/**
 * The plan's table 4.1 for one line: transfers by target (rail, roof, wall), on the mountain and in the Garden, and
 * rail to rail by a pop. Also the rail exits that run into a kicker's take-off within 1.5 s (rule T5's other side).
 */
export function transferStats(line, ride = rideTrace(line, 0)) {
  const tr = transfersOf(ride);
  const count = (pred) => tr.filter(pred).length;
  const exits = [];
  for (let i = 0; i < ride.ev.length; i++) {
    const e = ride.ev[i];
    if (e.k !== 'ld' || e.rail || (e.surface && e.surface !== 'snow') || kindOf(e.from) !== 'rail') continue;
    const nx = ride.ev.slice(i + 1).find((q) => q.k === 'to');
    if (nx && kindOf(nx.id) === 'kicker' && nx.t - e.t < 1.5) exits.push({ rail: e.from, kicker: nx.id, gap: nx.t - e.t });
  }
  return {
    line,
    transfers: tr,
    rail: count((t) => t.toKind === 'rail' && !t.garden && t.fromKind !== 'rail'),
    roof: count((t) => t.toKind === 'roof' && !t.garden),
    wall: count((t) => t.toKind === 'wall' && !t.garden),
    railToRail: count((t) => t.toKind === 'rail' && t.fromKind === 'rail'),
    garden: count((t) => t.garden),
    exits,
  };
}

/** transferStats for every line of TRANSFER_LINES. */
export const allTransferStats = () => TRANSFER_LINES.map((l) => transferStats(l));
