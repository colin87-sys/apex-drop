# WS1-sky notes (sky and atmosphere)

## Approach (round 1)
- `sky/params.js`: SKY_DEFAULTS schema + per-biome overrides. Colours in DISPLAY_KEYS are
  display-referred (hex picked from the targets); `sky/tonemap.js` numerically inverts the active
  tone map (renderer.toneMapping: AgX / Neutral / Linear; exposure ignored) at load to get the
  linear radiance. Under three's AgX the targets' saturated blues/oranges are out of gamut, so the
  solver lands on the nearest reachable colour (e.g. #1a7ce7 -> #467ce5). If WS2 changes the tone
  map, colours re-solve automatically (compile cache keyed on renderer.toneMapping). WS2 can
  register a custom curve with `setDisplayCurve(fn)` if the post chain uses its own.
- `sky/index.js` NextSky: blends compiled biome params per frame (only when biome/blend changes,
  no allocation), writes shared atmosphere uniforms + dome/mist/card uniforms, sets
  `atmosphere.uDeck` (track deck Y under the camera from terrain.baseY, rise 0.26/m toward +Z),
  fog base, abyss top. PMREM env (256 cube) regenerated in update() only when the biome or the
  quantised blend (quarters) changes; assigned to scene.environment, scene.environmentIntensity =
  envIntensity (0.35-0.55: the display-calibrated sky is HDR-bright, so keep it low).
- `sky/dome.js` (1 draw): apexSkyBase gradient (shared with fog), cloud sea / valley haze below
  the horizon (ray-plane at seaDepth below camera, world anchored), cumulus bank on the horizon
  in (azimuth, elevation) noise with clustering + sun-derivative lighting + under-light, cirrus
  streaks (plane projection, wind-stretched), sun disc + tight halo + starburst. SKY_LQ define on
  medium/low (fewer taps), SKY_ENV for the env capture (no disc, envBelow lower hemisphere).
- `sky/noise.js`: 256^2 RGBA tileable gradient noise (one octave per channel) built at load;
  one tap = 4-octave fBm. All sky shaders use texture taps, no hash noise.
- `sky/mist.js` (1 draw): 3 (high) / 2 (medium) stacked sheets in one geometry under the deck,
  tilted with the track descent near the camera, flat beyond 450 m, world-anchored noise, near
  fade (mistNear/mistFar), aerial chunk applied. renderOrder -5.
- `sky/cards.js` (1 draw): instanced cumulus billboards on an 8x8 (6x6 medium) grid of world
  cells around the camera cell; the vertex shader hashes each cell (presence, jitter, size), so no
  CPU per frame; fade at grid edge and near camera. Fragment paints a 3-heap dome eroded by noise,
  pseudo-normal lighting, under-light, silver lining. renderOrder -4 (after mist: the mist sheets
  are huge planes and would otherwise overdraw cards in front of them).
- `sky/aerial.js`: AERIAL_SKY_PARS (uniforms + apexSkyBase) and AERIAL_PARS (+ apexAerial):
  analytic height fog, per-channel extinction (fogR/G/B: blue shift), fog colour = sky gradient
  in the view direction (horizon for downward rays) + sun in-scatter, abyss tint below the deck
  plane (abyssAmount/Depth/Range, chasm only).
- `core/atmosphere.js` additive uniforms: uSkyZenith/Mid/Horizon/HorizonSun/Below, uSkyShape,
  uSkyGlow (w = sky intensity), uFogRGB (w = max fog), uInscatterStrength, uDeck, uAbyssRange,
  uAbyssAmount. Old ones unchanged (uFogColor now = horizon colour).

## Sun directions (azimuth from -Z, + right; elevation)
alpine 52/33 (front-right, shadows fall left toward camera), canyon -45/57, chasm 33/14.5
(lands at the target's 1455,40 in H3), sunset -47/10.5 (left, just above the kicker deck in H4;
-40 was hidden behind the legacy lane flag). Hero camera matrices: scratch script staged shots
and read gfx.camera; H4 camera is lower than the target's so the true horizon is hidden by deck.

## Budget (round 1)
sky = 3 main draws (dome, mist, cards; 2 in canyon), ~3.7k tris. Gate passed high+medium.
Programs +7..9 (dome, env dome, mist, cards, PMREM internals, envmap variants of materials).

## Tried / did not work
- 4-octave fBm in (az, el) for cumulus looked like jagged snowy ridges; switched to low
  octaves (skyFbmLo) + clustering; still a bit ridge-like (looks like distant peaks).
- Cards drawn before mist were overdrawn by the mist sheets (transparent order) -> after.
- First card shape used q.y = 2*uv.y: dome only in the bottom third -> invisible.
- envIntensity 0.65-0.7 + HDR sky turned snow lavender/pink in chasm -> 0.35-0.55.

## Next
- Cumulus bank: rounder billows (abs-noise / worley channel), flatter bases, depth layering;
  the chasm cloud sea near the horizon still reads flat/streaky (plane projection at grazing
  angle) -> more card coverage, maybe a second card band farther out.
- Re-check everything once WS3 vista/mountains land (fog density, mist offsets, sea depth) and
  once WS2 picks the tone map/grade (colours re-solve, but tune skyIntensity/env).
- Sun disc looks elliptical near the frame corner (wide FOV); rely on WS2 bloom or shrink.
- Sunset: more orange near the sun is out of AgX gamut; revisit when WS2's curve lands.
- Biome kits could feed overrides via NextSky.setBiomeOverrides(id, params).
