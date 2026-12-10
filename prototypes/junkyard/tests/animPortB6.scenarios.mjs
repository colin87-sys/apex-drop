// The animation port, batch B6 (/mnt/project-files/animation-port/PLAN_REV.md section 7, B6): its scenarios, added to
// tests/jank.mjs SCENARIOS (as poseVariants.test.mjs does). Ground windows on the main line, the autopilot's line around
// them. tools/variants/census.mjs, rigged-check.mjs and extShots.mjs load this file.
//   xCheckFlick       a flick slash riding straight (steer 0): the straight check
//   xCheckFlip        a toe carve, then a flick slash with the stick to the heels: a check turned against the edge
//   xBrakeHeld        the thumb kept up 1.2 s at about 14 m/s, the stick a little to the toes: the held brake on the toe edge
//   xBrakeHeel        the same with the stick a little to the heels
//   xBrakeSlow        the thumb kept up 1.2 s at about 12.6 m/s (near the 12 m/s floor): the hard brake can fit
//   xPump             a weave in rhythm (0.45 s strokes) over the rollers below the first kicker: pumps
//   xCheckFlickSwitch, xBrakeHeldSwitch   the same, ridden switch
//   xGrindNose, xGrindTail   the main line's first rail (WRR1) held in a nose / tail press (tests/slice5Scenarios.mjs
//                     s5RailNosepress / s5RailTailpress, copied so this file stands alone)
//   xGrindNoseFast, xGrindTailFast   the same rail ridden in at 15 m/s, pressed at about 14.2 m/s (the .fast grinds)
import { SCENARIOS } from './jank.mjs';

const once = (st, k, c) => (c && !st[k] ? (st[k] = true) : false);
const brake = (from, to) => (t) => (t >= from && t < to ? { pressDir: 'up' } : {});
const onRail = (t, r) => r.mode === 'GRIND' || (t > 0.9 && t < 2.1);
const railPress = (pressDir) => ({ ground: { at: 2.6, dur: 2.9, steer: () => null, input: (t, r) => (onRail(t, r) ? { pressDir } : {}) } });
// (faster: spawned at 15 m/s, the lock comes at 3.12 s; the press from 3.65 s, at about 14.2 m/s)
const railPressFast = (pressDir) => ({ ground: { at: 2.6, dur: 2.9, speed: 15, steer: () => null, input: (t, r) => (r.mode === 'GRIND' && t > 1.05 ? { pressDir } : {}) } });

export const B6_SCENARIOS = {
  xCheckFlick: { ground: { at: 9.0, dur: 1.4, steer: () => 0, input: (t, r, st) => ({ slash: once(st, 's', t >= 0.5) }) } },
  xCheckFlip: { ground: { at: 9.6, dur: 1.8, steer: (t) => (t < 0.8 ? 1 : -1), input: (t, r, st) => ({ slash: once(st, 's', t >= 0.8) }) } },
  xBrakeHeld: { ground: { at: 10.2, dur: 1.6, steer: () => 0.5, input: brake(0.1, 1.3) } },
  xBrakeHeel: { ground: { at: 10.2, dur: 1.6, steer: () => -0.5, input: brake(0.1, 1.3) } },
  xBrakeSlow: { ground: { at: 9.0, dur: 1.8, steer: () => 0.5, input: brake(0.2, 1.4) } },
  xPump: { ground: { at: 8.8, dur: 3.2, steer: (t) => (Math.floor(t / 0.45) % 2 ? -0.8 : 0.8) } },
  xCheckFlickSwitch: { ground: { at: 9.0, dur: 1.4, steer: () => 0, sw: true, input: (t, r, st) => ({ slash: once(st, 's', t >= 0.5) }) } },
  xBrakeHeldSwitch: { ground: { at: 10.2, dur: 1.6, steer: () => 0.5, sw: true, input: brake(0.1, 1.3) } },
  xGrindNose: railPress('up'),
  xGrindTail: railPress('down'),
  xGrindNoseFast: railPressFast('up'),
  xGrindTailFast: railPressFast('down'),
};
Object.assign(SCENARIOS, B6_SCENARIOS);
