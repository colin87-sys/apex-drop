// Move variants, slice 5 (/mnt/project-files/move-variants/SLICE5-SPEC.md): the rail and ground windows the tests and
// the stills run. Shared by tests/slice5Variants.test.mjs and tools/variants/shots.html.
//
// Rails: the main line's first rail (WRR1: the hop at 3.32 s of ride time, the lock at 3.65 s, 1.09 s of rail at
// 13.6 m/s, off its end at 4.74 s). The stance is the finger's (steer -0.8: the boardslide column, +0.8: the lipslide
// column; pressDir up / down: the nose / tail row), held from the hop's air to the rail's end.
// Presses: 9.0 s of ride time, a flat run of snow. Today a thumb down on the snow is the crouch and a thumb up the
// brake (CROUCH.ANYWHERE, CROUCH.UP_BRAKE: presses happen on box and pad tops only), so these windows run inside
// snowPress(), which turns the two switches off for the run and puts them back: the pose animator's press branch is the
// same on a box top.
import { SCENARIOS } from './jank.mjs';
import { CROUCH } from '../src/config.js';

const once = (st, k, c) => !!c && !st[k] && (st[k] = true);
const onRail = (t, r) => r.mode === 'GRIND' || (t > 0.9 && t < 2.1);
const rail = (steer, pressDir, more = null) => ({ s5: true, ground: { at: 2.6, dur: 2.9,
  steer: (t, r) => (steer && onRail(t, r) ? steer : null),
  input: (t, r, st) => ({ ...(pressDir && onRail(t, r) ? { pressDir } : {}), ...(more ? more(t, r, st) : {}) }) } });
export const RAIL_SCENARIO = {
  '5050': 's5Rail5050', boardslide: 's5RailBoardslide', lipslide: 's5RailLipslide', nosepress: 's5RailNosepress', tailpress: 's5RailTailpress',
  noseslide: 's5RailNoseslide', tailslide: 's5RailTailslide', noseblunt: 's5RailNoseblunt', bluntslide: 's5RailBluntslide',
};
Object.assign(SCENARIOS, {
  s5Rail5050: rail(0, null), s5RailBoardslide: rail(-0.8, null), s5RailLipslide: rail(0.8, null),
  s5RailNosepress: rail(0, 'up'), s5RailTailpress: rail(0, 'down'),
  s5RailNoseslide: rail(-0.8, 'up'), s5RailTailslide: rail(-0.8, 'down'), s5RailNoseblunt: rail(0.8, 'up'), s5RailBluntslide: rail(0.8, 'down'),
  // a pop off the rail 0.75 s after the lock (the autopilot's line rides off the end: take-off kind 'rail-end')
  s5RailPop: rail(0, null, (t, r, st) => ({ pop: once(st, 'p', r.mode === 'GRIND' && t >= 1.8) })),
  // a 50-50 into a boardslide 0.45 s after the lock (a stance change on the rail)
  s5RailChange: { s5: true, ground: { at: 2.6, dur: 2.9, steer: (t, r) => (r.mode === 'GRIND' && t >= 1.5 ? -0.8 : null) } },
  // the presses (inside snowPress()): tail and nose held 1.4 s; a butter (a flick right 0.6 s in); a pop out of each
  s5PressTail: { s5: true, press: true, ground: { at: 8.5, dur: 2.2, steer: () => 0, input: (t) => (t >= 0.25 && t < 1.65 ? { pressDir: 'down' } : {}) } },
  s5PressNose: { s5: true, press: true, ground: { at: 8.5, dur: 2.4, steer: () => 0, input: (t) => (t >= 0.25 && t < 1.85 ? { pressDir: 'up' } : {}) } },
  s5ButterTail: { s5: true, press: true, ground: { at: 8.5, dur: 2.2, steer: () => 0, input: (t, r, st) => (t >= 0.25 && t < 1.65 ? { pressDir: 'down', butter: once(st, 'b', t >= 0.85) ? 'right' : null } : {}) } },
  s5ButterNose: { s5: true, press: true, ground: { at: 8.5, dur: 2.2, steer: () => 0, input: (t, r, st) => (t >= 0.25 && t < 1.65 ? { pressDir: 'up', butter: once(st, 'b', t >= 0.85) ? 'left' : null } : {}) } },
  s5ButterPop: { s5: true, press: true, ground: { at: 8.5, dur: 2.6, steer: () => 0, input: (t, r, st) => (t >= 0.25 && t < 1.4 ? { pressDir: 'up', butter: once(st, 'b', t >= 0.7) ? 'right' : null } : { pop: once(st, 'p', t >= 1.4) }) } },
});
export const S5_NAMES = Object.keys(SCENARIOS).filter((n) => SCENARIOS[n].s5);

/** Run fn with the snow press switches as they were before 7 Dec (a thumb down or up on the snow is a press). */
export function snowPress(fn) {
  const a = CROUCH.ANYWHERE, u = CROUCH.UP_BRAKE;
  CROUCH.ANYWHERE = false; CROUCH.UP_BRAKE = false;
  try { return fn(); } finally { CROUCH.ANYWHERE = a; CROUCH.UP_BRAKE = u; }
}
/** runScenario's caller for a slice-5 window: a press window runs inside snowPress(). */
export const runS5 = (runScenario, name, opt) => (SCENARIOS[name].press ? snowPress(() => runScenario(name, opt)) : runScenario(name, opt));
