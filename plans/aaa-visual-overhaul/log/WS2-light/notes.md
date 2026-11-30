# WS2-light notes (lighting, shadows, post, grade): graffiti cel restyle

Direction (new, round 1): street-graffiti cel shading x chunky stylised hero shapes. Thick
weight-varied black ink, hard 2-tone cel, halftone dots in deep saturated coloured shade
(indigo snow / plum rock / violet sunset), hard coloured rim, bold saturated grade, pure white
lit snow. Targets: plans/aaa-visual-overhaul/targets/target_*.jpg. Baseline 2.6/10.

## Plumbing kept (from the earlier toy rounds)
- CSM (shadows.js) tiers 3x2048 / 2x1024 / 1x1024, staggered updates, deterministic PCF patch.
- Post chain (post.js): HalfFloat scene RT (MSAA 4 high) + DepthTexture, emissive-only bloom,
  ONE final pass. Display curve mirrored on the CPU (grade.js) and registered with the sky
  (sky/tonemap.js setDisplayCurve), so grade changes never alter the WS1 sky.
- Per-biome params blended with the WS11 weather-front swap; ?greykit=1, ?tonemap=agx.

## Round 1 (12ee1ad, scored 3.86 = best; round 3 builds on it)
1. Cel (toon.js 'toon' hook): hard 2-tone ramp (toonEdge 0.06, toonSoft 0.018, toonMid 1 =
   2-tone; set toonMid < 1 for a 3rd band) of N.L x cascade shadow; faint lit-side painted
   gradient (toonForm 0.1). Exposes apexToonLit / apexToonK for the halftone.
   Shade hue now MAX-normalised (no blue blow-up) on the albedo's value x ambient level, weight
   shadeAmt x (1 - 0.7 x albedo saturation): white snow / grey rock take the full hue, neon paint
   keeps most of its own.
2. Halftone (toon.js 'halftone' hook, NEW): every lit material incl. WS3's terrain/vista/water
   (TOON_LIGHT family). 45-degree screen-space dot grid, cell = dotCell px x (buffer h / 1080) x
   tier dotScale (stable on screen under the AutoScaler). Coverage dotCov in shade + dotFringe on
   the lit side near the terminator (comic gradient on curved forms); dots = shade colour x
   dotColor multiplier; whole shade band x shadeMul. Dots fade to 40% from 60 to 400 m view
   distance. Emissive surfaces exempt. For WS3 materials the mask is rebuilt from the sun term
   BEFORE TOON_LIGHT rewrites reflectedLight, with their own tBandE / tVis (in main scope), so
   dots start exactly at their terminator. Hook is chained on a microtask so it runs after the
   creator's own hooks. Opt out: userData.noHalftone.
   ** WS3 coordination: toon.js exports HALFTONE (uniforms), HALFTONE_PARS, HALFTONE_K,
   halftoneApply(lit, k, edge) if WS3 prefers to call it inside TOON_LIGHT themselves (then set
   noHalftone). Nothing in terrain/ was edited. **
3. Ink (post.js final pass): silhouette radius 3.4 px @1080 near, tapering to 0.38x between
   12 and 120 m (heavy near, thin far); high adds 1-texel crease taps (second difference of 1/z =
   normal change reconstructed from depth), creases only inside ~0.35-0.8 x inkNear. Ink fade
   90 -> 320 m. Low tier now has ink 1 (cross taps; was off).
4. Rim: (a) post screen-space rim: one depth tap along the screen direction AWAY from the sun
   (+ a top tap on high); a band (inkWidth+rimWidth) px inside silhouettes takes the biome rim
   colour (alpine magenta #ff3cc8, canyon cyan #22e6ff, chasm lime #c6ff2e, sunset pink
   #ff2e88), fade 45 -> 110 m. Rim class from scene alpha: the 'rim' hook writes alpha 0 for
   OPAQUE non-premultiplied rim materials (riders, course, props); terrain (noRim) writes 1 and
   gets rimTerrain (0 now). (b) material rim: hard band smoothstep(0.66,0.70) on 1-N.V in the rim
   colour, stronger on the anti-sun side, strength 0.5.
5. Grade/light: near-white sun (alpine #f6f8ff), exposure up (alpine 1.28) -> lit snow ~(234,
   229,252); saturation 1.24, contrast 1.12 pivot 0.42, highlight desat 0, split-tone shadows
   blue/violet, vignette 0.12. shadowSoftness 1.0.


## Round 2 (bd32ed6, scored 3.64 < 3.86: REVERTED to 12ee1ad at round 3 start)
Tried: shade after aomap + chroma-up shade albedo, shade-masked varied halftone, rider wide
all-round rim + outer post halo, ink 5 px + far keep, sat 1.4 / contrast 1.38. Critic r2:
halftone still a global print screen (r2-3), rider halo "uniform, not a key-side rim" and dots
muddy the rider's cloth (r2-10). Lessons are in Tried / rejected.

## Round 3 (on 12ee1ad + merged aaa/best/ws1-sky, ws3-terrain, ws4-course)
Root causes: (a) WS3 terrain (TOON_LIGHT tDots) and WS4 course (uCourseHT) now print their
OWN dot screens; my hook ran on top -> two grids of different cell size beat into a cross-hatch
moire on kicker, ring and snow shadows. (b) The sky's sun is low and DOWN the track in every
biome (az -45..+33, el 6..57): every feature, ring and the rider face the camera back-lit, so
kicker and ring sat entirely in the dotted shade band ("dot filter, no light drama").
1. Halftone (toon.js): skips shaders containing tDots( or uCourseHT (WS3/WS4 own their dots;
   mine now covers props/scenery); skips riders (hero = adopted with no registry family, or
   userData.apexHero); lit-side fringe REMOVED, dots only in shade (dotFringe now = how much
   coverage thins toward the terminator, 0.6).
2. Cel KEY light (index.js _keyDir, params.js KEY_DEFAULTS): cascades + cel ramp + WS3
   TOON_LIGHT (reads the cascade light) + rims use a cheated key at a FIXED WORLD direction up
   the track on the sun's side (keyAz 105 deg from -Z, keyElev 26, keySwing 1; side blends
   smoothly across sun.x = 0, no camera dependence). Visible sun, sky, cloud rims, aerial glow
   and starburst keep atmosphere.uSunDir. Kicker lit yellow, lime ring lit, rider lit with a
   shade side, shadows fall forward/across as blue halftone shapes on the snow.
3. Hero rim (index.js rimHook(true)): riders get a hard band (1-N.V > rimHeroStart 0.42) ONLY
   on the side away from the key (screen side x dot(N, key) < 0), strength 0.95. No halo.
4. Ink 4.4 px @1080 near (was 3.4), inkFarW 0.5 (was 0.38).
5. Painted gradient (toon END, toonGrad 0.9): lit saturated paint goes albedo/max (chroma up)
   toward grazing view. Weak on course paint: WS4's shade floor (max(hkOut, albedo*0.85)) runs
   after my END on indirectDiffuse, so only the direct term changes.
6. tests/ws2-toon.test.mjs: the WS3-band halftone test now asserts the skip (WS3 + WS4).

## Budget (round 3, gate PASSED)
- gated high 76-86 / 200, medium 61-71 / 140. Post draws high 8, medium 5, low 1. No new pass;
  halftone does less work than before (skipped on terrain/course/riders).

## Shared-file / cross-stream notes
- None edited outside lighting/ (+ tests/ws2-toon.test.mjs).
- ALL: the cascade light is now the cel KEY, not the sky sun. Shading from
  directionalLights[0] follows the key; anything reading atmosphere.uSunDir keeps the sun.
- WS3/WS4 own their dot screens; mine stays off their materials (no double grid).

## Next
- Snow is mostly lit white now (H1, G-sunset): try keyElev ~20 / keyAz ~95 for more terrain
  in shade, or ask WS3 for lit-band painted gradient / carve lines on snow.
- H4 kicker reads as a flat lit yellow plane: form needs WS4 geometry (lip, side wall); the
  gradient could move to a late hook after WS4's shade floor if WS4 agrees.
- Rider shade side is small seen from behind: a hero-only key offset (more side-on) in the
  toon hook could give bigger 2-tone blocks.
- Remote riders: thinner rim than the local rider (class split via adoptRider).
- God rays: left to WS1's painted sky (a shafts pass would make high 9 post draws).

## Tried / rejected
- Hue weight 0.45 on saturated albedos: red jacket went purple; 0.3 keeps it red.
- Shade hues '#4a3cf0' / '#4a48f8' at 0.8-0.85: electric pure blue; now '#6a5cf4' / '#6a6cf4' 0.65-0.7.
- Material rim 0.9 at smoothstep(0.6,0.64): cyan rail turned magenta along its length.
- r2: all-round hero rim + outer post halo read as a uniform glow (critic r2-10). One-sided only.
- r2: dots on riders muddy the cloth (r2-10). Riders are dot-free now.
- r1/r2: lit-side dot fringe made lit snow and lit faces look screened (r2-3). Removed.
- r2: shade pull as a MULTIPLY by the shade hue: gold -> brown. Shade level without a floor:
  orange at 42% value = brown.
