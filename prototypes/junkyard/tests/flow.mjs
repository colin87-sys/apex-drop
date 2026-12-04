// Flow measurement (FLOW-RULES 1, junkyard-proto/v2-dense/FABLE-REVIEW.md): ride a line with the autopilot and
// list its hits and the gaps between them.
//
// A hit is a take-off from a feature (a kicker, a quarter or wall, a spine or a terrain kicker entry that carries an
// id), a rail (from the hop onto it to its end), a wall ride, a bonk, a tow or a gate of a slalom set (no length). A gap runs from the end of one hit
// (the landing, the rail's end, the tow's release) to the start of the next (the take-off, the hop onto a rail).
// Terrain airs with no feature id are not hits: the score does not count them either.
//
// Used by tests/flow.test.mjs and tools/flow-report.mjs. Pure: no three.js.
import { createRider, MODE } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import * as L from '../src/park/layout.js';
import { mulberry32 } from '../src/park/layout.js';
import { PIPE } from '../src/config.js';
import { shapeInfo, snowAt, slopeAlong } from '../src/park/terrain.js';

// a take-off with no kicker id over a spine or a turned kicker (a hip) is that feature's: the rider's take-off
// names only kickers, and only by their unturned box (src/sim/rider.js kickerAt)
const SPINE_IDS = new Set([...L.SPINES, ...L.KICKERS, ...L.QUARTERS].map((s) => s.id));
const spineAt = (x, z) => { const id = shapeInfo(x, z)?.id; return SPINE_IDS.has(id) ? id : null; };

export const DT = 1 / 120;
export const KMH = 3.6;

export const zoneOf = (x, z) => (L.ZONES.find((q) => x >= q.px[0] && x < q.px[1] && z >= q.pz[0] && z < q.pz[1]) || { name: 'OUTSIDE' }).name;

/**
 * Declared rests (FLOW-RULES 1: at most one per zone, at most 6 s, on real terrain). [line or '*', pz from, pz to,
 * what]. A gap whose start lies in [from, to) is the rest. Kept short on purpose: every entry is a place the owner
 * can ride and judge.
 */
export const RESTS = [
  // [line regex, pz from, pz to, px from, px to, what]
  [/./, 1090, 1185, -35, 1e9, 'Proving Line: the 24 degree run-in to King One (FABLE-REVIEW 3.2, "the zone\'s rest")'],
  [/./, 1925, 2080, -1e9, 1e9, 'The Last Send: The Plunge, the steep chute to the giant ramp'],
  [/^(yard|forkLeft)$/, 1290, 1330, -1e9, -35, 'The Luge: the banked gully below Fence Hopper (pump share 45%)'],
];
export const restFor = (line, z, x = 0) => RESTS.find(([l, a, b, x0, x1]) => l.test(line) && z >= a && z < b && x >= x0 && x < x1) || null;

/**
 * Ride `line` from its first point to the arch (or `toZ`). `seed` adds a smooth steering wobble of up to 0.04, as in
 * tests/lines.test.mjs. Options: `rider` (a rider already placed) and `ap` (its autopilot) to ride from mid-line.
 * Returns { hits, gaps, time, z, respawns, airs }.
 */
export function rideFlow(line, { seed = 0, toZ = 2290, rider = null, ap = null, maxT = 260, boxes = false } = {}) {
  const r = rider || createRider();
  const pilot = ap || createAutopilot({ line });
  const rnd = mulberry32(seed || 1);
  let wobble = 0, target = 0, t = 0, seen = r.events.length;
  const hits = [], airs = [];
  let cur = null; // the hit in progress
  // the last finished hit: the start gate counts as one (FABLE-REVIEW 1.1 measures from the start)
  let last = rider ? null : { id: 'START', t1: 0, z1: r.z, x1: r.x };
  let speedSum = 0, speedN = 0, respawns = 0, finish = null;
  const crashes = []; // the rider ran into a building or a slab's side (rider.js 'wall' events)
  let onWall = null; // on a contour wall since { t, z, x }
  // a hit on a contour wall starts where the rider rode onto the wall
  const fromWall = () => {
    if (!onWall || !cur) return;
    Object.assign(cur, { t0: onWall.t, z0: onWall.z, x0: onWall.x, onWall: true });
    if (cur.gap) Object.assign(cur.gap, { t1: onWall.t, dt: onWall.t - cur.gap.t0, z1: onWall.z, x1: onWall.x });
  };
  const startHit = (id, kind, e) => {
    if (cur) return; // a hit inside a hit (a hop at a rail's end onto the next) runs on
    cur = { id, kind, t0: t, z0: r.z, x0: r.x, path: [], v0: r.speed };
    if (last) {
      const g = { from: last.id, to: id, t0: last.t1, t1: t, dt: t - last.t1, z0: last.z1, z1: r.z, x0: last.x1, x1: r.x, kmh: speedN ? (speedSum / speedN) * KMH : r.speed * KMH };
      g.zone = zoneOf(g.x0, g.z0);
      g.rest = restFor(line, g.z0, g.x0);
      hits.gaps.push(g);
      cur.gap = g;
    }
  };
  const endHit = () => {
    if (!cur) return;
    cur.t1 = t; cur.z1 = r.z; cur.x1 = r.x;
    hits.push(cur);
    last = cur; cur = null;
    speedSum = 0; speedN = 0;
  };
  hits.gaps = [];
  while (t < maxT && finish === null && r.z < toZ) {
    if (seed && Math.floor(t * 2) !== Math.floor((t - DT) * 2)) target = (rnd() * 2 - 1) * 0.04;
    wobble += (target - wobble) * 0.05;
    const inp = pilot.input(r);
    r.step(DT, { ...inp, steer: Math.max(-1, Math.min(1, (inp.steer || 0) + (seed ? wobble : 0))) });
    t += DT;
    if (!cur && r.mode === MODE.RIDE) { speedSum += r.speed; speedN++; }
    if (cur && r.mode === MODE.AIR && Math.round(t / DT) % 3 === 0) cur.path.push([r.x, r.z, r.y - snowAt(r.x, r.z), t - cur.t0]);
    if (r.wallRide && !onWall) onWall = { t, z: r.z, x: r.x };
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'takeoff') {
        if (e.kind === 'hop-on') startHit('rail', 'rail', e);
        else if (e.from) { const was = cur; startHit(e.from, e.kind === 'quarter' ? 'wall' : 'air', e); if (!was && e.kind === 'quarter') fromWall(); }
        else {
          const sp = spineAt(e.x, e.z) || spineAt(e.x - Math.sin(r.heading) * 2, e.z - Math.cos(r.heading) * 2);
          if (sp) startHit(sp, 'air', e);
          // (physics audit L3) thrown again by the face it just landed on (a bank's crest): that feature's hit runs on
          else if (!cur && last && last.id !== 'START' && t - last.t1 < 0.1) { cur = hits.pop(); last = hits[hits.length - 1] || null; }
        }
        if (cur) cur.air = e.air;
      } else if (e.type === 'grind') { startHit(e.rail, 'rail', e); if (cur && cur.id === 'rail') { cur.id = e.rail; if (cur.gap) cur.gap.to = e.rail; } }
      else if (e.type === 'hop' && e.rail) { if (cur && cur.id === 'rail') { cur.id = e.rail; if (cur.gap) cur.gap.to = e.rail; } }
      else if (e.type === 'wall' && e.kind) {
        // a contour wall (FABLE-REVIEW 2a): a lip slash, or a carve that tops out high enough to score, makes the
        // wall ride a hit, from the rider's entry onto the wall to its exit
        if (cur === null && onWall && (e.kind === 'lip' || e.top >= PIPE.LINK_TOP * e.height)) {
          startHit(e.id, 'wall', e);
          fromWall();
        }
      } else if (e.type === 'wall' && !e.air && !e.snow) crashes.push({ solid: e.solid, x: r.x, z: r.z });
      else if (e.type === 'tow' && e.phase === 'on') startHit(e.tow, 'tow', e);
      // round 2 N4 (plan 5.3): a gate of a slalom set is a hit of zero length (a carve, family TRANS)
      else if (e.type === 'gate' && e.set && !cur) { startHit(e.id, 'gate', e); endHit(); }
      else if (e.type === 'box-ride' && boxes && !cur) { startHit(e.solid, 'box', e); endHit(); }
      else if (e.type === 'land' && e.rail) { /* landed on a rail: the grind runs on */ }
      else if (e.type === 'land') {
        if (cur) {
          cur.airTime = e.airTime;
          const slope = slopeAlong(r.x, r.z, r.heading, 1.5) / (Math.PI / 180);
          cur.land = { x: r.x, z: r.z, surface: e.surface, slope, heading: r.heading, speed: r.speed };
          airs.push({ id: cur.id, air: e.airTime, z: r.z, x: r.x, slope, surface: e.surface, path: cur.path, v0: cur.v0, kind: cur.kind });
        }
        endHit();
      } else if (e.type === 'grind-end') {
        // the rail's end hop is still part of the rail; the hit ends when the rider is down
        if (cur && r.mode !== MODE.AIR) endHit();
      } else if (e.type === 'tow' && (e.phase === 'release' || e.phase === 'pop')) {
        if (r.mode !== MODE.AIR) endHit();
      } else if (e.type === 'respawn') { respawns++; cur = null; last = null; }
      else if (e.type === 'finish') finish = e.time;
    }
    // off a contour wall: a wall hit that ended riding (a carve or a lip slash back to the floor) ends here
    if (onWall && !r.wallRide) { onWall = null; if (cur && cur.kind === 'wall' && cur.onWall && r.mode === MODE.RIDE) endHit(); }
    // a rail or tow that ended with an air: the landing above ends it; one that ended riding ends here
    if (cur && (cur.kind === 'rail' || cur.kind === 'tow' || cur.kind === 'wallride') && r.mode === MODE.RIDE && t - cur.t0 > 0.05) {
      const busy = r.mode === MODE.GRIND || r.tow;
      if (!busy) endHit();
    }
  }
  // the arch is the line's last hit
  if (last && finish !== null) {
    hits.gaps.push({ from: last.id, to: 'ARCH', t0: last.t1, t1: t, dt: t - last.t1, z0: last.z1, z1: r.z, x0: last.x1, x1: r.x, kmh: speedN ? (speedSum / speedN) * KMH : 0, zone: zoneOf(last.x1, last.z1), rest: restFor(line, last.z1, last.x1) });
  }
  return { hits, gaps: hits.gaps, time: finish, z: r.z, respawns, airs, crashes };
}

/** Summary numbers for a ride: gaps over 2 / 4 / 5 / 6 s, the median, the time inside gaps over 4 s. */
export function summary(o) {
  const d = o.gaps.map((g) => g.dt).sort((a, b) => a - b);
  const over = (s) => o.gaps.filter((g) => g.dt > s).length;
  const dead = o.gaps.filter((g) => g.dt > 4).reduce((s, g) => s + g.dt, 0);
  return { n: o.gaps.length, hits: o.hits.length, median: d[Math.floor(d.length / 2)] || 0, over2: over(2), over4: over(4), over5: over(5), over6: over(6), dead, time: o.time };
}

export const fmtGap = (g) => `${g.zone} pz ${g.z0.toFixed(0)} to ${g.z1.toFixed(0)}: ${g.dt.toFixed(1)} s, ${g.from} to ${g.to}, ${g.kmh.toFixed(0)} km/h${g.rest ? ' (rest)' : ''}`;
