// The typical-player bot of the animation port's census (/mnt/project-files/animation-port/PLAN_REV.md 6.9). A sim-level
// player: it writes the sim's `input` object, as the autopilot does (no gesture recogniser, no input file edited). The
// autopilot (createAutopilot({ line, railPops: true, tricks: false }), run by tests/jank.mjs runScenario) steers the line;
// this adds the actions below, fixed in B0 from MOVES-CHEAT-SHEET.md and FROZEN: batches may not change them (their
// rates are a reading of a typical player [inferred], set before any batch is measured).
//
//   kicker lip      tap pop 60% (half in the gold zone, half a late tap just after it), crouch-release 30% (thumb down
//                   from the kicker's run to the gold zone, let go there), ride off 10%
//   air >= 0.8 s    spin flick left / right on 50% at air 0.10-0.25 s (a second same-way flick for +180 on 30% of airs
//                   >= 1.2 s); flip up / down 10%; cork diagonal 5% (only after a pop)
//   air >= 0.8 s    grab on 70%, latched at 0.20-0.35 s: Indy 35%, nose / tail / mute / melon 10% each, stalefish 5%,
//                   the 4 diagonals (japan, method, crail, seatbelt) 5% each; held until 0.55 s before the landing
//                   (let go at 0.6 s left: a let-go inside the landing window is the landing tap)
//   spin airs       >= 1.2 s with the spin done: the opposite flick (shifty) 10%; the opposite flick while turning
//                   (check) 5%
//   landing         tap in the circle (0.06 s before touchdown) 50%, early (0.45 s before) or late (0.08 s after) 20%,
//                   none 30%
//   open snow       held brake (pressDir 'up', 0.5-1.5 s) every 20-30 s; flick slash every 30-45 s; a +-0.6 weave
//                   (0.65 s a side) on 30% of 4 s stretches (pumps on rollers); otherwise the autopilot's line
//   rails           the autopilot's slide; a press (pressDir up or down, 0.6-1.0 s) on 40% of rails
//
//   import { createTypicalBot, botScenario } from './typicalBot.mjs';
//   SCENARIOS.bot = botScenario({ seed, line, dur });  runScenario('bot', { anim, onFrame })
import { popZoneAt } from '../../src/sim/rider.js';

/** seeded [0, 1) */
function prng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }
const pickW = (u, table) => { let a = 0; for (const [v, w] of table) { a += w; if (u < a) return v; } return table[table.length - 1][0]; };
const GRAB_W = [['indy', 0.35], ['nose', 0.1], ['tail', 0.1], ['mute', 0.1], ['melon', 0.1], ['stalefish', 0.05], ['japan', 0.05], ['method', 0.05], ['crail', 0.05], ['seatbelt', 0.05]];
const OPP = { left: 'right', right: 'left' };

/** The bot: { input(r) -> extra input, steer(r) -> steer or null, stats } (one per run, seeded). */
export function createTypicalBot({ seed = 1 } = {}) {
  const R = prng(seed);
  const stats = { takeoffs: 0, airs08: 0, spins: 0, spin2: 0, flips: 0, corks: 0, grabs: {}, shifty: 0, check: 0, landTaps: { circle: 0, early: 0, late: 0, none: 0 },
    lips: { tapZone: 0, tapLate: 0, crouch: 0, rideOff: 0 }, brakes: 0, slashes: 0, weaves: 0, rails: 0, railPress: 0 };
  let seen = 0, air = null, lip = null, lastKick = false, ride = null, rail = null, wasGrind = false, landLate = null;
  let nextBrake = 20 + R() * 10, nextSlash = 30 + R() * 15, brakeUntil = -1, stretchAt = 0, weave = false;
  const plans = (e, r) => {
    const T = e.air || 0, pop = e.kind === 'pop' || e.kind === 'perfect-pop';
    const a = { t0: r.time, T, fl: [], grab: null, grabAt: 0, land: null, spin: null, after: null };
    stats.takeoffs++;
    if (T >= 0.8) {
      stats.airs08++;
      const u = R();
      if (u < 0.5) {
        const dir = R() < 0.5 ? 'left' : 'right', at = 0.1 + R() * 0.15; a.spin = dir; a.fl.push([at, dir]); stats.spins++;
        if (T >= 1.2 && R() < 0.3) { a.fl.push([at + 0.3, dir]); stats.spin2++; }
        if (T >= 1.2) { const v = R(); if (v < 0.1) { a.after = 'shifty'; stats.shifty++; } else if (v < 0.15) { a.after = 'check'; a.fl.push([at + 0.15, OPP[dir]]); stats.check++; } }
      } else if (u < 0.6) { a.fl.push([0.1 + R() * 0.15, R() < 0.5 ? 'up' : 'down']); stats.flips++; }
      else if (u < 0.65 && pop) { a.fl.push([0.1 + R() * 0.15, R() < 0.5 ? 'up-left' : 'up-right']); stats.corks++; }
      if (R() < 0.7) { a.grab = pickW(R(), GRAB_W); a.grabAt = 0.2 + R() * 0.15; stats.grabs[a.grab] = (stats.grabs[a.grab] || 0) + 1; }
    }
    const l = R(); a.land = l < 0.5 ? 'circle' : l < 0.6 ? 'early' : l < 0.7 ? 'late' : 'none'; stats.landTaps[a.land]++;
    return a;
  };
  return {
    stats,
    /** the bot's steer over the autopilot's (null: the autopilot's) */
    steer(r) {
      if (r.mode !== 'RIDE' || !weave) return null;
      return Math.floor((r.time - stretchAt) / 0.65) % 2 ? -0.6 : 0.6;
    },
    input(r) {
      const inp = {};
      let landed = false;
      for (; seen < r.events.length; seen++) {
        const e = r.events[seen];
        if (e.type === 'takeoff') air = plans(e, r);
        if (e.type === 'land' && !e.rail) landed = true;
        if (e.type === 'respawn') { air = null; lip = null; }
      }
      if (landed && air && air.land === 'late') landLate = r.time;
      if (landed) air = null;
      if (landLate !== null && r.time - landLate >= 0.08) { inp.land = true; landLate = null; }
      // the air
      if (r.mode === 'AIR' && air) {
        const ta = r.time - air.t0, lv = r.landView ? r.landView() : null, left = lv ? lv.left : (r.landing ? r.landing.time - (r.time - (r.landingAt ?? air.t0)) : 9);
        for (const f of air.fl) if (!f.done && ta >= f[0]) { inp.flick = f[1]; f.done = true; break; }
        if (air.after === 'shifty' && !air.shiftyDone && ta > 0.4 && left > 0.7) {
          const tv = r.tricks && r.tricks.view ? r.tricks.view() : null;
          if (tv && !tv.active) { inp.flick = OPP[air.spin]; air.shiftyDone = true; }
        }
        if (air.grab && ta >= air.grabAt && left > 0.6) { inp.hold = true; inp.grab = air.grab; }
        if (air.land === 'circle' && !air.tapped && left <= 0.06) { inp.land = true; air.tapped = true; }
        if (air.land === 'early' && !air.tapped && left <= 0.45) { inp.land = true; air.tapped = true; }
        return inp;
      }
      // rails
      const grind = r.mode === 'GRIND' && r.grind && r.grind.kind === 'rail';
      if (grind && !wasGrind) { stats.rails++; rail = R() < 0.4 ? { t0: r.time, dir: R() < 0.5 ? 'up' : 'down', dur: 0.6 + R() * 0.4 } : null; if (rail) stats.railPress++; }
      wasGrind = grind;
      if (grind) { if (rail && r.time - rail.t0 >= 0.1 && r.time - rail.t0 < 0.1 + rail.dur) inp.pressDir = rail.dir; return inp; }
      if (r.mode !== 'RIDE') return inp;
      // the kicker's lip
      const kick = !!r.kickerRun, zone = !!popZoneAt(r.x, r.z);
      if (kick && !lastKick) { const u = R(); lip = { how: u < 0.3 ? 'tapZone' : u < 0.6 ? 'tapLate' : u < 0.9 ? 'crouch' : 'rideOff', zoneSeen: false }; stats.lips[lip.how]++; }
      lastKick = kick;
      if (lip) {
        if (zone) lip.zoneSeen = true;
        if (lip.how === 'tapZone' && zone && !lip.done) { inp.pop = true; lip.done = true; }
        if (lip.how === 'tapLate' && lip.zoneSeen && !zone && !lip.done) { inp.pop = true; lip.done = true; }
        if (lip.how === 'crouch' && !lip.done) { if (zone) { inp.release = 'down'; lip.done = true; } else inp.pressDir = 'down'; }
        if (!kick && !zone && (lip.done || lip.zoneSeen || lip.how === 'rideOff')) lip = null;
        return inp;
      }
      // open snow
      if (r.time - stretchAt >= 4) { stretchAt = r.time; weave = R() < 0.3; if (weave) stats.weaves++; }
      if (r.time < brakeUntil) { inp.pressDir = 'up'; return inp; }
      if (r.time >= nextBrake && !kick && !zone) { brakeUntil = r.time + 0.5 + R(); nextBrake = r.time + 20 + R() * 10; stats.brakes++; inp.pressDir = 'up'; return inp; }
      if (r.time >= nextSlash && !kick && !zone) { inp.slash = true; nextSlash = r.time + 30 + R() * 15; stats.slashes++; }
      return inp;
    },
  };
}

/** A tests/jank.mjs ground scenario that rides `line` for `dur` s from the spawn with the bot: { scenario, bot }. */
export function botScenario({ seed = 1, line = 'main', dur = 180 } = {}) {
  const bot = createTypicalBot({ seed });
  return { bot, scenario: { ground: { at: 0, dur, line, steer: (t, r) => bot.steer(r), input: (t, r) => bot.input(r) } } };
}
