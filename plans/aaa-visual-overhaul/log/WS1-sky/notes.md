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

## Round 2 (this round)
- Merged aaa/best/ws2-light (WS2 now: renderer.toneMapping = None, own Neutral tone map + grade
  in post, procedural starburst in post). So sky/tonemap.js now only sRGB-decodes; colours are
  tuned BY EYE against WS2's grade (it boosts saturation: authored #1f74e4 came out #006eff, so
  alpine sky colours are authored desaturated, e.g. zenith #3d82d6 -> screen ~#1973eb).
- NEW far ranges baked into the dome (r1-1): tools/envgen/skypano.py (numpy, ~25 s/biome)
  column-raycasts an analytic heightfield per biome (ridged peaks / stepped mesas), 6-70 km, 2x2
  SS, earth curvature, normals by central differences scaled with distance, sun shadows + AO on a
  100 m grid, baked lighting with each biome's sun (KEEP IN SYNC with params.js sun az/el).
  Writes public/assets/env/<biome>/skypano.webp (2560x256 RGBA, lit*0.5 sRGB + coverage) and
  skypanod.png (1280x128 log distance, dilated). Strip: az -105..105, el -10..12 (PANO_AZ/EL in
  sky/pano.js must match). Inside 4.5-7 km the field drops to a valley floor (WS3's vista owns
  1-6 km: tools/envgen/terrain-vista.mjs on aaa/ws3-terrain, r1 = 5.6 km).
  sky/pano.js: SkyPano loads + binds current/next biome textures (cross-fade on blend), GLSL
  apexPano(): live aerial perspective (panoHaze per km x exp(-alt/panoHazeHeight), uFogRGB blue
  shift, fog colour = apexSkyBase + in-scatter), valley mist by altitude (panoMistTop/Soft/
  Amount/panoMist). 0 draws; ~16 MB texture memory for 4 biomes (with mips).
- Dome order now: sky -> cirrus/altocumulus -> cumulus bank -> far ranges -> cloud sea (only in
  front of ranges whose ground lies below the sea crowns) -> sun disc.
- Sun disc (r1-2): measured on the image plane (view-space tangent distance x cos), so it is
  round at any FOV; fwidth AA, limb darkening, warm golden halo (sunGlow, coronaTight). Dome
  starburst removed (WS2 post does it).
- Cloud sea: heightfield slab traced 7 (LQ 4) steps (seaThick, seaRelief, seaHaze); billows =
  sqrt(n - cover) domes + cauliflower fluff. Chasm seaDepth 600 (was 140: grazing view looked
  like water). The volume look comes mostly from the instanced cards (chasm cardDensity 0.85).
- Altocumulus for sunset: low stretch, low-frequency coverage noise (no repeating clumps), rim
  lighting from the density derivative toward the sun, dark cores. Alpine cirrus: one faint wisp.
- apexSkyBase: the warm horizon under the sun now also holds back the mid colour (warm*0.6), so
  the sun side of a low-sun sky stays orange/gold higher up (affects fog colour too).
- Cards off in alpine/sunset (read as mirrored clouds on water); mist sheets off in chasm and
  canyon (streaky slabs).

## Sun directions (azimuth from -Z, + right; elevation)
alpine 52/33 (front-right, shadows fall left toward camera), canyon -45/57, chasm 33/14.5
(lands at the target's 1455,40 in H3), sunset -47/10.5 (left, just above the kicker deck in H4;
-40 was hidden behind the legacy lane flag). Hero camera matrices: scratch script staged shots
and read gfx.camera; H4 camera is lower than the target's so the true horizon is hidden by deck.

## Budget (round 2)
sky = 2-3 main draws (dome incl. far ranges, mist, cards). Gate passed: gated high 40-71,
medium 35-66. No new programs (pano lives in the dome shader).

## Budget (round 1)
sky = 3 main draws (dome, mist, cards; 2 in canyon), ~3.7k tris. Gate passed high+medium.
Programs +7..9 (dome, env dome, mist, cards, PMREM internals, envmap variants of materials).

## Tried / did not work
- 4-octave fBm in (az, el) for cumulus looked like jagged snowy ridges; switched to low
  octaves (skyFbmLo) + clustering; still a bit ridge-like (looks like distant peaks).
- Cards drawn before mist were overdrawn by the mist sheets (transparent order) -> after.
- First card shape used q.y = 2*uv.y: dome only in the bottom third -> invisible.
- envIntensity 0.65-0.7 + HDR sky turned snow lavender/pink in chasm -> 0.35-0.55.

## Tried / did not work (round 2)
- Dome cloud sea with sharp billow plateaus (clamp then sqrt) or strong lit/shade relief read as
  rippling water at grazing angles; seen from 140 m above even worse. Kept it soft (seaRelief
  -0.3 in chasm) and let the cards carry the heaps.
- First panorama march started at 6 km: everything below the first sample became vertical
  streak walls -> start at 1.5 km over a low valley floor.

## Next
- Cloud sea still the weakest piece (cloud_sea_sun crop): try a second card band farther out
  (bigger cards on a coarser grid), card shading with warm crowns / violet bases, and darker
  abyss gaps between cards; maybe bake a cloud-sea strip into the panorama near the horizon.
- Once WS3's vista lands (1-6 km), re-check overlap: lower/haze my first layer if it competes;
  alpine/sunset pano peaks are kept <= ~6-8 deg so WS3's massifs lead.
- Canyon: mesas a bit pink/washed; target wants saturated red near, blue-violet far.
- Ask WS2 for a forward display curve (setDisplayCurve) so authored colours land exactly.

- Cumulus bank: rounder billows (abs-noise / worley channel), flatter bases, depth layering;
  the chasm cloud sea near the horizon still reads flat/streaky (plane projection at grazing
  angle) -> more card coverage, maybe a second card band farther out.
- Re-check everything once WS3 vista/mountains land (fog density, mist offsets, sea depth) and
  once WS2 picks the tone map/grade (colours re-solve, but tune skyIntensity/env).
- Sun disc looks elliptical near the frame corner (wide FOV); rely on WS2 bloom or shrink.
- Sunset: more orange near the sun is out of AgX gamut; revisit when WS2's curve lands.
- Biome kits could feed overrides via NextSky.setBiomeOverrides(id, params).
