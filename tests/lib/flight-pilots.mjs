// Flight test pilots (plans/flight-paths PLAN 12): seeded, no Math.random.
import { ApexGame } from '../../src/sim/game.js';
import { TICK } from '../../src/sim/constants.js';
import { flightCorridor, flightLine, flightSec, streamDu, balloonU, FLIGHT_DESIGN, FLIGHT_SPIRE, FLIGHT_DRIFT, flightDrift, tierLine } from '../../src/sim/flight.js';

/** mulberry32: a small seeded generator. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const VEH = ['board', 'ski', 'bike', 'wing'];

export const PILOTS = {
  HANDS_OFF: () => () => ({}),
  /** Random stick, random taps, swap presses, boost held at random. */
  SLOPPY: (seed) => {
    const r = rng(seed);
    let steer = 0, pitch = 0, boost = false, hold = 0;
    return () => {
      if (--hold <= 0) {
        steer = r() < 0.3 ? 0 : r() * 2 - 1;
        pitch = r() < 0.3 ? 0 : r() * 2 - 1;
        boost = r() < 0.4;
        hold = 6 + Math.floor(r() * 40);
      }
      const inp = { steer, pitch, boost };
      const x = r();
      if (x < 0.02) inp.deployPressed = inp.tapPressed = true;
      else if (x < 0.04) inp.jumpPressed = true;
      else if (x < 0.05) inp.stompPressed = true;
      else if (x < 0.06) inp.swapVehicle = VEH[Math.floor(r() * 4)];
      else if (x < 0.065) inp.smartSwap = true;
      else if (x < 0.07) inp.apexPressed = true;
      if (r() < 0.05) inp.grab = true;
      return inp;
    };
  },
  BOOST_HELD: () => () => ({ boost: true }),
  /** Steers at the next ring with a 150 ms input delay; the stick moves at most 6 per second. */
  RING_LINE: () => ringPilot(false),
  /** Rings plus the skim: dives onto the shard trails, rises through the rings. */
  ACE: () => ringPilot(true),
  // the ace line, and every spire kissed (VARIETY.md V5: a pilot that does the verb well)
  KISS: () => ringPilot(true, true),
  /** Holds dive through the face skim, hands off elsewhere. */
  LOW_LINE: () => (g) => {
    const fl = g.fl;
    if (!fl || fl.phase !== 'wing') return {};
    const x = g.s - fl.b0;
    return x > fl.F.sJoin - 40 && x < fl.F.sPull ? { pitch: -1 } : {};
  },
};

const _cor = { uc: 0, w: 0 };
const _ln = { h: 0, slope: 0 };
const CLEAR_SPIRE = 1.2 + 1.8; // (the suit's half span and a margin)
function ringPilot(skim, kiss = false) {
  const DELAY = kiss ? 3 : 9; // ticks (150 ms; the kiss pilot is a sharp one, 50 ms)
  const queue = [];
  let steer = 0, pitch = 0, prevU = null, hug = false;
  const rate = 6 / 60;
  return (g) => {
    const fl = g.fl;
    let want = { steer: 0, pitch: 0 };
    if (fl && fl.phase === 'wing') {
      let p = null;
      for (let i = fl.pkNext; i < fl.pk.length; i++) {
        if (fl.got[i]) continue;
        const k = fl.pk[i].kind;
        if (k === 'race' || k === 'land' || k === 'overhang') continue;
        if (!skim && k === 'shard') continue;
        if (!kiss && k === 'spire') continue; // (spires are optional: only the kiss pilot goes for them)
        if (!skim && k === 'stream') continue; // (the stream too: the rings-only line stays on the trail)
        if (k === 'stream' && g.s - fl.b0 > fl.pk[i].x + fl.pk[i].len) continue;
        p = fl.pk[i];
        break;
      }
      // a ring within a second is the target; further off, the canyon's centre 0.35 s ahead
      // (a person looks down the canyon, not at a ring around the next bend)
      const x = g.s - fl.b0;
      let tu = null;
      // (a wall arch's centre is in the rock: aim just inside its rim, well off the wall)
      // (a wall arch: hold its line off that wall, following the canyon round to it, as a person
      // hugs a wall)
      hug = false;
      if (p && p.side && p.x - x < g.speed * 1.6) {
        hug = true;
        const rel = p.u - flightCorridor(p.x, fl.lap, _cor).uc - p.side * (p.r - 2.5);
        // (easing out to it over the run-up, not lunging for the wall)
        const ease = Math.min(1, 1.3 - (p.x - x) / (g.speed * 1.6));
        tu = flightCorridor(Math.min(p.x, x + g.speed * 0.35), fl.lap, _cor).uc + rel * ease;
      }
      // (under a bridge the kiss pilot is already crossing to the next spire's side: the bridge
      // spans the canyon, so only its height matters)
      const sp = kiss && p && p.kind === 'bridge' ? fl.pk.slice(fl.pk.indexOf(p) + 1).find((q) => q.kind === 'spire' && q.x - x < g.speed * 2.2) : null;
      if (tu !== null) {
        // (the wall arch above)
      } else if (p && ((p.kind === 'spire' && p.x - x < g.speed * 1.4) || sp)) {
        // (the kiss line, the suit's edge 2 m off the rock, held off the canyon's centre as it bends)
        const q = sp || p;
        const rel = q.u - flightCorridor(q.x, fl.lap, _cor).uc - q.sd * (q.r + 1.2 + 2.0);
        tu = flightCorridor(Math.min(q.x, x + g.speed * 0.35), fl.lap, _cor).uc + rel;
      } else if (p && p.kind === 'stream' && p.x - x < g.speed * 1.0) {
        tu = flightCorridor(x + g.speed * 0.35, fl.lap, _cor).uc + streamDu(p, x + g.speed * 0.35); // (its line, off the canyon's centre)
      } else if (p && p.kind === 'balloon' && p.x - x < g.speed * 1.6) {
        tu = balloonU(p, g.time + (p.x - x) / g.speed); // (where it will be when you get there, on the race clock)
      } else if (p && p.wallK !== undefined && p.x - x < g.speed * 1.0) {
        tu = p.u - flightCorridor(p.x, fl.lap, _cor).uc + flightCorridor(x + g.speed * 0.15, fl.lap, _cor).uc; // (the trail's line off the wall, round the bend)
      } else if (p && p.hole && p.x - x < g.speed * 1.6) {
        tu = p.u; // (a window you can see coming: line up for it early, as a person does)
      } else if (p && p.x - x < g.speed * 1.0) tu = p.u;
      else tu = flightCorridor(x + g.speed * 0.35, fl.lap, _cor).uc;
      // (a pilot not out to kiss them steers round a spire on its line, as a person does)
      let weave = false;
      if (!kiss && tu !== null) {
        // (the nearest one ahead within 1.6 s; they stagger either side of the centre, so a
        // person weaves: passes each on the centre's side, away from it, with room to spare)
        const q = fl.pk.find((q) => q.kind === 'spire' && q.x - x > -2 && q.x - x < g.speed * 1.6);
        if (q) {
          // (aimed at where it stands: beside it when you get there)
          // (its place off the canyon's centre, carried round the bend from 0.6 s ahead)
          const uq = q.u - flightCorridor(q.x, fl.lap, _cor).uc + flightCorridor(Math.min(q.x, x + g.speed * 0.6), fl.lap, _cor).uc;
          tu = uq - q.sd * (q.r + 1.2 + FLIGHT_SPIRE.kiss + 0.6); // (wide of it: no kiss, nothing risked)
          weave = true;
        }
      }
      // (a pilot not going under the overhang keeps to its open half)
      const oh = fl.pk.find((q) => q.kind === 'overhang');
      if (oh && tu !== null && x > oh.x - g.speed * 1.5 && x < oh.x + oh.len && !(skim && p && p.ohSide)) {
        const uc = flightCorridor(x + g.speed * 0.15, fl.lap, _cor).uc;
        const most = 3 - 1.2 - 1.5;
        if (oh.side * (tu - uc) > most) tu = uc + oh.side * most;
      }
      // (and never into the wall beside you on the way: a person steers round the bend)
      // (it reads the walls a beat further on too, so a canyon pinching in at speed is met early)
      // (only where it pinches in: round an open bend it keeps to the near walls)
      const { uc: uA, w: wA } = flightCorridor(x + g.speed * 0.3, fl.lap, _cor);
      flightCorridor(x + g.speed * 0.15, fl.lap, _cor);
      let lo = _cor.uc - _cor.w + 2.5, hi = _cor.uc + _cor.w - 2.5;
      if (wA < _cor.w - 0.5) { lo = Math.max(lo, uA - wA + 2.5); hi = Math.min(hi, uA + wA - 2.5); }
      if (lo > hi) lo = hi = (lo + hi) / 2;
      tu = Math.max(lo, Math.min(hi, tu));
      if (p || tu !== null) {
        // (the kiss pilot is sharp and damped: it eases off as it closes on its line)
        const vu = prevU === null ? 0 : (g.u - prevU) * 60;
        // (weaving, a person leads the swing: aims from where they will be once the input bites)
        want.steer = Math.max(-1, Math.min(1, kiss ? (tu - g.u) * 0.5 - vu * 0.06 : weave ? (tu - g.u - vu * 0.15) / (0.3 * 29) : (tu - g.u) * 0.35 - vu * 0.025));
        // (a bridge is flown under: dive for it, as for an arch)
        if (p) want.pitch = skim && p.kind === 'shard' && !p.wallK && !p.across && p.beat !== 'thread' ? -1 : Math.max(-1, Math.min(1, ((p.kind === 'bridge' ? p.off - 6 : p.kind === 'spire' ? 0 : p.off) - fl.off) * 0.35));
        // (a low line reads the snow ahead: over a drift it eases up to clear its crest)
        if (want.pitch < 0) {
          const lineN = flightLine(x, fl.lap, _ln).h / flightSec(x, fl.lap);
          let dr = 0;
          for (const a of [0.15, 0.3, 0.45, 0.6]) {
            // (anywhere along the swing it is in: crossing fast, it may be over the drift sooner or later)
            const uc = flightCorridor(x + g.speed * a, fl.lap, _cor).uc;
            for (const k of [0, 0.5, 1]) dr = Math.max(dr, flightDrift(x + g.speed * a, fl.lap, g.u + g.vu * a * k - uc));
          }
          if (dr > 0) {
            const want0 = dr + FLIGHT_DRIFT.clear + 0.8 - lineN; // (the offset that clears it)
            if (fl.off + (want.pitch * 0) < want0 + 2) want.pitch = Math.max(want.pitch, Math.max(-1, Math.min(1, (want0 - fl.off) * 0.6)));
          }
        }
      }
    }
    prevU = g.u;
    queue.push(want);
    const d = queue.length > DELAY ? queue.shift() : { steer: 0, pitch: 0 };
    steer += Math.max(-rate, Math.min(rate, d.steer - steer));
    pitch += Math.max(-rate, Math.min(rate, d.pitch - pitch));
    return { steer, pitch };
  };
}

export const DEFAULT_FLAGS = { boss: true, bots: 2, handling: 1, air: 1, balance: 1 };

/** Flag matrix: handling, air, bots and balance each at 1 and 2. */
export function flagMatrix() {
  const out = [];
  for (const handling of [1, 2]) for (const air of [1, 2]) for (const bots of [1, 2]) for (const balance of [1, 2]) {
    out.push({ boss: true, handling, air, bots, balance });
  }
  return out;
}

/**
 * Fly one flight (course lap `lap`, 0-based). The rider is placed `before` m ahead of the lip at `speed` on `vehicle`
 * (ground, or the wingsuit at `wingH` m) and flown by `pilot` to touchdown + `after` m.
 * Returns per-tick records from the lip to touchdown, the events, and the flight record.
 */
export function flyFlight({
  seed = 1337, flags = DEFAULT_FLAGS, vehicle = 'board', speed = 50, before = 40, wingH = null,
  pilot = PILOTS.HANDS_OFF(), deployAt = null, packSize = 6, after = 30, setup = null, maxT = 90, lap = 0,
} = {}) {
  const g = new ApexGame({ seed, flight: true, massDrop: true, packSize, ...flags });
  const b0 = g.terrain.layout.biomeStart(lap, 2);
  const rift = g.terrain.flightAt(b0 + 10);
  const lip = rift.s0;
  g.s = lip - before;
  g.speed = speed;
  g.vehicle = vehicle;
  if (vehicle === 'wing') {
    g.chuteFrom = 'board';
    if (wingH !== null) { g.mode = 'air'; g.h = wingH; g.vy = 0; }
  }
  // keep the pack away from the player (bumps are not what these tests are about)
  for (const r of g.rivals) { r.s = g.s - 200 - r.id * 4; }
  if (setup) setup(g, { lip, rift });
  const ticks = [];
  const ev = [];
  const lineOut = { h: 0, slope: 0 };
  let deployed = null, lipSpeed = null;
  const frames = Math.round(maxT / TICK);
  for (let f = 0; f < frames; f++) {
    g.shields = 3;
    const inp = { ...pilot(g, f) };
    if (deployAt && g.fl && g.fl.phase === 'float' && deployAt(g)) inp.deployPressed = true;
    const s0 = g.s;
    g.step(TICK, inp);
    for (const e of g.consumeEvents()) {
      ev.push({ ...e, s: g.s, f, boost: g.boost, apex: g.apex });
      if (e.type === 'wingDeploy' && !deployed) deployed = { s: g.s, auto: e.auto, clean: e.clean };
    }
    if (lipSpeed === null && g.s >= lip) lipSpeed = g.speed;
    if (g.s >= lip && g.s <= rift.s1) {
      const local = g.s - rift.biomeS0;
      // (the line the rider flies: over the Out, their landing zone's, FEEL 6.2)
      const line = tierLine(local, rift.flight.lap, g.fl ? g.fl.tier : null, lineOut);
      const sec = flightSec(local, rift.flight.lap);
      ticks.push({
        f, s: g.s, ds: g.s - s0, y: g.terrain.baseY(g.s) + g.h, h: g.h, lineH: line.h, sec,
        off: (g.h - line.h) / sec, lineN: line.h / sec, u: g.u, mode: g.mode, vehicle: g.vehicle,
        phase: g.fl ? g.fl.phase : null, t: g.fl ? g.fl.t : null, speed: g.speed,
      });
    }
    if (g.s > rift.s1 + after) break;
  }
  return { g, lip, rift, ticks, ev, deployed, lipSpeed, touchS: rift.s1, design: FLIGHT_DESIGN };
}
