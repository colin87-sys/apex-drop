// Speed effects in a flight (FEEL 4.2 A): every one reads the sim's fl.rush (0 to 1), never the
// forward pace, so a 105 m/s dive at 24 m/s forward has its lines, and earned speed shows.
// Pure: the camera, particles, HUD and audio each call these.

const lerp = (a, b, t) => a + (b - a) * t;
const c01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

export const RUSH_FX = {
  fov: [62, 84], // vertical view width, degrees
  back: [7.4, 5.8], // camera behind the rider, m
  up: [2.3, 1.6], // and above
  streak: [0.1, 0.85], // streak strength
  streakN: [10, 34], // streak count
  vignette: [0.06, 0.22],
  wind: [0.08, 0.3], // wind gain
  windHz: [700, 2600], // wind filter
  trail: [0.25, 1], // wingtip trail length and brightness
  snowStretch: [0, 1], // airborne snow: dots (0) to lines from the centre (1)
};

/** The rush of a game in a flight (after the lip), or null outside one. */
export function rushOf(game) {
  return game && game.fl && typeof game.fl.rush === 'number' ? c01(game.fl.rush) : null;
}

export const rushFov = (r) => lerp(RUSH_FX.fov[0], RUSH_FX.fov[1], c01(r));
export const rushBack = (r) => lerp(RUSH_FX.back[0], RUSH_FX.back[1], c01(r));
export const rushUp = (r) => lerp(RUSH_FX.up[0], RUSH_FX.up[1], c01(r));
export const rushStreak = (r) => lerp(RUSH_FX.streak[0], RUSH_FX.streak[1], c01(r));
export const rushStreakN = (r) => Math.round(lerp(RUSH_FX.streakN[0], RUSH_FX.streakN[1], c01(r)));
export const rushVignette = (r) => lerp(RUSH_FX.vignette[0], RUSH_FX.vignette[1], c01(r));
export const rushWind = (r) => ({ gain: lerp(RUSH_FX.wind[0], RUSH_FX.wind[1], c01(r)), hz: lerp(RUSH_FX.windHz[0], RUSH_FX.windHz[1], c01(r)) });
export const rushTrail = (r) => lerp(RUSH_FX.trail[0], RUSH_FX.trail[1], c01(r));
export const rushSnow = (r) => lerp(RUSH_FX.snowStretch[0], RUSH_FX.snowStretch[1], c01(r));
