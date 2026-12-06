// The pose animator's visibility beats (rider animation overhaul, PLAN.md 3.3): how far each beat moves the rider's
// outline on a 390 x 844 phone in portrait, in px, measured from the same scripted airs as the jank rows. Body space
// (the board's frame, as the chase camera sees it: X across the screen, Y up), with the figure's own squash and
// stretch applied about the feet as the view draws it. px per cm from the portrait ride camera (as tools/rider-beats.mjs).
import { runScenario } from './jank.mjs';
import { CAMERA } from '../src/config.js';

export function pxPerCm() {
  const aspect = 390 / 844, h = (CAMERA.PORTRAIT.HFOV_MIN * Math.PI) / 360;
  const fov = Math.min(CAMERA.PORTRAIT.VFOV_MAX, (2 * Math.atan(Math.tan(h) / aspect) * 180) / Math.PI);
  return 844 / (2 * CAMERA.PORTRAIT.RIDE.dist * Math.tan((fov * Math.PI) / 360)) / 100;
}

const top = (f) => Math.max(f.body.head[1] + 0.12, f.body.handL[1], f.body.handR[1]) * (1 - (f.view.squash || 0)); // (the beanie's top over the head joint)
const span = (f) => (Math.max(f.body.handL[0], f.body.handR[0], f.body.head[0]) - Math.min(f.body.handL[0], f.body.handR[0], f.body.head[0])) * (1 + 0.5 * (f.view.squash || 0));

/** { name: px } for the plain air's beats: pop (the outline's top rises), air (the outline widens), landing (the top drops). */
export function poseBeats(scenario = 'plain') {
  const run = runScenario(scenario, { fps: 60, portrait: true, keep: true });
  const F = run.frames;
  const to = F.findIndex((f) => f.mode === 'AIR');
  const land = F.findIndex((f, i) => i > to && F[i - 1].mode === 'AIR' && f.mode !== 'AIR');
  const ride = F.slice(Math.max(0, to - 8), to - 2);
  const rideTop = ride.reduce((a, f) => a + top(f), 0) / ride.length, rideSpan = ride.reduce((a, f) => a + span(f), 0) / ride.length;
  const pop = F.slice(to, to + 15), air = F.slice(to + 20, land - 10), after = F.slice(land, land + 25);
  const k = pxPerCm() * 100;
  return {
    pop: (Math.max(...pop.map(top)) - rideTop) * k,
    air: (Math.max(...air.map(span)) - rideSpan) * k,
    land: (rideTop - Math.min(...after.map(top))) * k,
  };
}
