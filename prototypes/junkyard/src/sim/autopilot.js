// The autopilot: a scripted rider that follows one of the park's suggested lines with steer input only, the
// way a person would with a finger. Used by tests, the screenshots, the title screen and an idle player.
// Pure: no three.js, no DOM.
//
// Where a line passes a rail's first point, the autopilot lines up on the rail a few metres early (a lead-in
// point) and follows the rail to its end, so the auto hop-on takes it. A line that ends at a tow gate rides into
// it. With `railPops` it taps in a rail's gold zone when the rail starts a named gap.
import { LINES, GARDEN_LAP_GATE, PIPE, PARAMS } from '../park/layout.js';
import { pipeFloorAt } from './rider.js';
import { RAILS_Q, railAt } from './railQuery.js';
import { inGarden } from '../park/terrain.js';
import { COLLIDERS } from '../park/colliders.js';
import { hyp } from './hyp.js';

const SET_PIECES = new Set(COLLIDERS.filter((c) => c.setPiece).map((c) => c.id));

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
// The pipe between its decks (in the air over it the autopilot leaves the air alone too)
const inPipe = (r) => PIPE && r.mode === 'AIR' && r.z > PIPE.pz0 && r.z < PIPE.pz1 && r.x > PIPE.px0 - 5 && r.x < PIPE.px1 + 5;
// the pipe floor's last 12 m (and the air over it): the autopilot steers for its line again, toward what follows
const pipeOut = (r) => PIPE && r.z > PIPE.pz1 - 12 && r.z < PIPE.pz1 + 30;
const LEAD_IN = 8; // metres of straight run before a rail
const LINE_ONLY = !!PARAMS?.hopOnLineOnly;
const NEAR_RAIL = 3.2; // a line point this close to a rail's first point means the line takes that rail

/** The line with lead-in points before the rails it takes and the rails' ends after them. */
function withRails(pts) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    // (PARAMS.hopOnLineOnly, Three Lines: only the line's own rails; a neighbour whose start lies by the line is the player's to take)
    const q = RAILS_Q.find((rq) => { if (LINE_ONLY && rq.rail?.alt) return false; const a = railAt(rq, 0); return hyp(a.x - p[0], a.z - p[1]) < NEAR_RAIL; });
    if (!q || i === 0) { out.push(p); continue; }
    const a = railAt(q, 0), b = railAt(q, q.length);
    const th = hyp(a.tx, a.tz) || 1, ux = a.tx / th, uz = a.tz / th;
    const lead = [a.x - ux * LEAD_IN, a.z - uz * LEAD_IN];
    const prev = out[out.length - 1];
    // only when the lead-in lies after the previous point (never send the rider back up the hill)
    if ((lead[0] - prev[0]) * ux + (lead[1] - prev[1]) * uz > 1) out.push(lead);
    out.push([a.x, a.z], [b.x, b.z]);
    // drop the line's own end-of-rail point if it is the next one
    const n = pts[i + 1];
    if (n && hyp(n[0] - b.x, n[1] - b.z) < NEAR_RAIL) i++;
  }
  return out;
}

/**
 * createAutopilot({ line, lookAhead, gain, pops, railPops }) -> { input(rider) -> { steer, pop }, line }
 * Steers toward the point `lookAhead` metres further along the line than the rider's projection onto it.
 */
// The showcase tricks the title ride throws, in turn: a flick direction, and whether to hold after it (a grab).
const SHOW = [['left', false], ['up', false], ['right', true], ['up-left', false], [null, true], ['down', false], ['right', false], ['down-left', true]];

// Trick depth stage 3: the rail stances it shows, as (lean, press) pairs for the stance pad (jib.js): TAIL SLIDE,
// NOSE PRESS, LIPSLIDE, BOARDSLIDE, NOSE BLUNT, TAIL PRESS.
const SHOW_RAIL = [[-0.5, 'down'], [0, 'up'], [0.5, null], [-0.5, null], [0.5, 'up'], [0, 'down']];
const SHOW_RAIL_IN = 0.15, SHOW_RAIL_SWAP = 0.6;
// air plan G1: the quarters its tapped grabs use, in turn
const GRAB_TAPS = [{ row: 'top', col: 'right' }, { row: 'bottom', col: 'right' }, { row: 'top', col: 'left' }, { row: 'bottom', col: 'left' }];

/** A line by name: a LINES entry, or '<garden line>Lap' for that line then into the nearer tow gate. */
export function resolveLine(line) {
  if (typeof line !== 'string') return line;
  if (LINES[line]) return LINES[line];
  const base = line.replace(/Lap$/, '');
  if (line.endsWith('Lap') && LINES[base]) return [...LINES[base], GARDEN_LAP_GATE[base]];
  throw new Error(`no line ${line}`);
}

// `runOn`: past the end of the line keep going the way its last leg goes (named lines); otherwise (a scripted
// approach given as points, or a Garden lap ending at a tow gate) keep steering for the last point, as today.
const _rail0 = { x: 0.5, y: 0.5, z: 0.5, tx: 0.5, ty: 0.5, tz: 0.5 }; // (its own literal shape holding doubles: see _ra in rider.js)
export function createAutopilot({ line = 'gardenCentre', lookAhead = 10, gain = 2.0, pops = null, railPops = false, tricks = false, lands = false, runOn = typeof line === 'string' && !line.endsWith('Lap') } = {}) {
  let railFor = null, railN = 0;
  let lastTakeoff = -1, show = 0, cur = null, showWall = null, strokeUntil = -1, flicked = false, landedFor = -1, holdsShown = 0, wallN = 0, planting = null, planted = false;
  const pts = withRails(resolveLine(line));
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = cum[cum.length - 1];

  function project(x, z) {
    let best = 0, bd = Infinity;
    for (let i = 0; i + 1 < pts.length; i++) {
      const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1]; // (no destructuring: stage 3.4)
      const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz || 1;
      // the last leg runs on past its end, so a rider beyond the line keeps going the same way
      const t = clamp(((x - ax) * vx + (z - az) * vz) / L2, 0, runOn && i + 2 === pts.length ? Infinity : 1);
      const d = hyp(ax + vx * t - x, az + vz * t - z);
      if (d < bd) { bd = d; best = cum[i] + t * Math.sqrt(L2); }
    }
    return { s: best, d: bd };
  }
  function pointAt(s) {
    if (s > total && runOn) {
      // past the end: keep going the way the last leg goes
      const n = pts.length, [ax, az] = pts[n - 2], [bx, bz] = pts[n - 1], L = hyp(bx - ax, bz - az) || 1;
      return [bx + (bx - ax) / L * (s - total), bz + (bz - az) / L * (s - total)];
    }
    s = clamp(s, 0, total);
    let i = 0;
    while (i + 2 < cum.length && cum[i + 1] < s) i++;
    const t = (s - cum[i]) / ((cum[i + 1] - cum[i]) || 1);
    return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t];
  }

  const ap = {
    line: pts,
    total,
    progress(r) { return project(r.x, r.z).s / total; },
    // control review L1: with `lands`, the landing touch W / 2 before the predicted touchdown, once an air
    input(r) {
      const o = ap.ride(r);
      if (lands && r.mode === 'AIR' && r.landView) {
        if (r.stats.takeoffs !== landedFor) {
          const v = r.landView();
          if (v && v.left <= v.W / 2) { o.land = true; landedFor = r.stats.takeoffs; }
        }
      }
      return o;
    },
    ride(r) {
      const pop = (pops ? !!pops(r) : false)
        || (railPops && r.mode === 'GRIND' && r.grind && r.grind.kind === 'rail' && r.grind.q.gapTo && r.railZone);
      // showcase tricks: one per air longer than 0.6 s, a few hundredths after takeoff
      let flick = null, hold = false, grab = null, grabTap = null;
      if (tricks && r.mode === 'AIR') {
        if (r.stats.takeoffs !== lastTakeoff) { lastTakeoff = r.stats.takeoffs; cur = flicked && showWall && r.takeoffFrom === showWall.g.q.id ? [null, false] : null; }
        if (!cur && r.airTime > 0.06 && r.landing && r.landing.time > 0.6) {
          cur = SHOW[show++ % SHOW.length];
          flick = cur[0];
        }
        if (cur && cur[1]) {
          // air plan G1: every other held showcase grab is a tap at the top of the air instead (both paths exercised)
          if (cur.tapGrab === undefined) cur = Object.assign([...cur], { tapGrab: (holdsShown++ % 2) === 1, tapped: false });
          if (!cur.tapGrab) { hold = true; grab = ['method', 'indy', 'tail', 'mute', 'stalefish'][show % 5]; }
          else if (!cur.tapped && r.peakOf) {
            const pk = r.peakOf();
            // (active-reload plan R2: inside the timing bar's lime block when this air has one)
            const at = pk && pk.block ? (pk.block[0] + pk.block[1]) / 2 : pk ? pk.top - pk.w * 0.5 : Infinity;
            if (pk && r.airTime >= at && r.airTime < pk.cut) { cur.tapped = true; grabTap = GRAB_TAPS[show % 4]; }
          }
        }
      }
      // trick depth stage 3: with its showcase tricks it slides each rail in two stances (the second after
      // SHOW_RAIL_SWAP s), straight 50-50 for the first SHOW_RAIL_IN s; the lean never sets a pop (no flick)
      if (r.mode === 'GRIND' && tricks && r.grind && r.grind.kind === 'rail') {
        const g = r.grind;
        if (g !== railFor) { railFor = g; railN++; }
        if (g.t < SHOW_RAIL_IN) return { steer: 0, pop };
        const [lean, press] = SHOW_RAIL[(railN * 2 + (g.t >= SHOW_RAIL_SWAP ? 1 : 0)) % SHOW_RAIL.length];
        return { steer: lean, pressDir: press, pop };
      }
      if (r.mode === 'GRIND') return { steer: 0, pop };
      // The Trough (FABLE-REVIEW 2a): no steering on the pipe's floor or its walls; the floor assist and the walls'
      // own shape make the weave (rider.js pipeAssist, stepWall). On any other contour wall (a bank) it lets the
      // wall carry it up and steers for its line again on the way down.
      // With its showcase tricks it also pumps each wall low on the way up (a short steer stroke up the wall) and
      // flicks a trick in the gold zone before the lip, so it pops off the lip already turning.
      // (not on the pipe's last 30 m: a popped air there flies out of its end, over the exit rail)
      if (tricks && r.wallRide && !(r.wallRide.g.q.pipe && PIPE && r.z > PIPE.pz1 - 30)) {
        const w = r.wallRide;
        if (w !== showWall && w.ws > 0 && w.d < w.g.xr * 0.4) { showWall = w; strokeUntil = r.time + 0.12; flicked = false; wallN++; }
        if (r.time < strokeUntil && w === showWall) return { steer: (w.va < 0 ? -1 : 1) * w.g.sR * 0.7, pop };
        // pipe plan P3 (2.12): every second wall, in the ring, a pop with popDir, alternating sides (the walls between
        // are lip slashes until P4's push-off)
        if (r.wallZone && !flicked && w === showWall && wallN % 2 === 1) {
          flicked = true;
          return { steer: 0, pop: true, popDir: (wallN >> 1) % 2 ? 'up-right' : 'up-left' };
        }
        // pipe plan P4 (2.12): on the walls between, a push-off away from the wall, and once a handplant (the duck
        // kept through the lip, 0.7 s on it) on the first of them slow enough at the lip to plant
        if (w === showWall && wallN % 2 === 0) {
          if (w.plant) return { steer: 0, pop, pressDir: w.plant.t < 0.7 ? 'down' : null };
          if (!planted && planting === w) return { steer: 0, pop, pressDir: 'down' };
          if (!flicked && w.d > w.g.xr * 0.85) {
            flicked = true;
            if (!planted && w.ws < 8) { planting = w; return { steer: 0, pop, pressDir: 'down' }; }
            return { steer: 0, pop, push: w.g.side < 0 ? 'right' : 'left' };
          }
        }
        if (planting && planting !== r.wallRide) { planted = planted || !!planting.plantDone; planting = null; }
      }
      if ((r.wallRide && (r.wallRide.g.q.pipe || r.wallRide.ws > 0)) || (!pipeOut(r) && (pipeFloorAt(r.x, r.z) || inPipe(r)))) return { steer: 0, pop, flick, hold, grab, grabTap };
      const { s } = project(r.x, r.z);
      // a shorter look-ahead while lining up on a rail
      const near = RAILS_Q.some((q) => { const a = railAt(q, 0, _rail0); return hyp(a.x - r.x, a.z - r.z) < 14 && a.z > r.z; }); // (a scratch out: stage 3.4)
      // at mountain speeds look further ahead (0.6 s of travel), so a fast rider is not steered on a twitch;
      // the Scrap Garden keeps today's look-ahead
      const look = inGarden(r.x, r.z) ? lookAhead : Math.max(lookAhead, 0.6 * (r.speedNow ?? r.speed));
      const [tx, tz] = pointAt(s + (near ? look * 0.6 : look));
      const err = wrap(Math.atan2(tx - r.x, tz - r.z) - r.heading);
      let steer = r.mode === 'AIR' ? clamp(err * gain * 0.5, -1, 1) : clamp(err * gain, -1, 1);
      // physics audit C3: in the air, a predicted hit on a solid or overhead object (not a set piece): steer hard away
      // from the side of the travel it lies on
      const h = r.mode === 'AIR' && r.landing && r.landing.hit;
      if (h && (h.cls === 'solid' || h.cls === 'overhead') && !SET_PIECES.has(h.id)) {
        const dx = h.x - r.x, dz = h.z - r.z, side = Math.cos(r.heading) * dx - Math.sin(r.heading) * dz;
        steer = side > 0 ? -1 : 1;
      }
      return { steer, pop, flick, hold, grab, grabTap };
    },
  };
  return ap;
}
