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

## Round 1 (12ee1ad, 3.86) / Round 2 (bd32ed6, 3.64, reverted)
- Cel (toon.js 'toon'): hard 2-tone ramp of N.L x cascade shadow (toonEdge 0.06, toonSoft
  0.018, toonMid 1). Shade hue max-normalised on the albedo's value x ambient level, weight
  shadeAmt x (1 - 0.7 sat). Exposes apexToonLit / apexToonK (and apexToonN since r4).
- Halftone (toon.js 'halftone'): 45-degree screen dot grid, cell = dotCell px x (buffer h /
  1080) x tier dotScale; dots ONLY in shade; far fade 60 -> 400 m. Opt out noHalftone.
  Exports HALFTONE / HALFTONE_PARS / HALFTONE_K / halftoneApply for WS3.
- Ink (post.js final pass): one-sided second difference of 1/z, radius tapers with distance
  (inkTaper0/1, inkFarW), fade inkNear -> inkFar; creases 1-texel (high).
- Rim: post screen-space band inside silhouettes (rim class = scene alpha 0 via the 'rim'
  hook) + material hard band in the biome rim colour.
- Grade: near-white sun, exposure ~1.15-1.28, Neutral tone w/ white point, split tone.
- r2 lost with: shade-masked varied halftone, all-round rider rim + halo, ink 5 px + far keep,
  sat 1.4 / contrast 1.38 (critic: "global print screen", "uniform glow").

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


## Round 4 (on 8bb759a + merged aaa/best/ws1-sky, ws3-terrain, ws4-course)
Critic r3 fixFirst r3-1 (H4 kicker blobs), r3-6 (flat big forms), r3-2 (chasm rings). Checked
H4 with ?greykit=1: the black blobs are WS4's deck chevron/drip decals seen from 0.5 m, NOT
shadow fragments (r3-1 and r3-2 are WS4's). The big flat blue mountain right of H1 is WS1's sky
far range (the form hook does not touch it).
1. FORM hook (toon.js injectForm, chained in late() BEFORE rim/halftone, every lit non-rider
   material incl. WS3 TOON_LIGHT family via tBandE/tVis + a FORM_K sun-term rebuild, and WS4
   course): multiplies outgoingLight by a painted gradient graded relative to FLAT ground's
   N.L (kf), so a flat lane keeps its pure paint value: lit band -> cool formLo toward the
   terminator (r = k/kf < 0.95), warm formHi on faces turned to the key (r 1.05..1.7) and on lit
   faces above eye level; shade band -> core formCoreCol on faces turned away (ndl < 0), less
   where it faces the sky; ground ramp: fragments seen steeply DOWN from the camera (elevation
   sine -0.5..-0.14, pitch independent) take formLo at formGnd (illustrator's foreground:
   lavender snow / red-orange dirt at the player's feet, white mid-ground). Saturated paint
   grades in its OWN hue (fHue^2: yellow->orange, orange->red), never lavender/indigo (= grey /
   brown). Emissive exempt. Opt out: userData.noForm. Params formLit/Core/Warm/Amt/Gnd/GndAt/GndTo
   (KEY_DEFAULTS) + per-biome formLo/formHi/formCoreCol.
2. Rider: 'heroKey' hook (toon.js injectHeroKey, after 'toon'): the rider's ramp reads a VIEW-
   space key (HERO.uApexHeroKey = (side x 0.85, 0.55, 0.3), side = sign of the world key's
   screen x, smooth) -> lit side + cel shade side seen from behind. The local rider no longer
   RECEIVES cascade shadows (re-applied each frame in update(): rebuilt meshes): with the world
   key in front of the camera its own body put the whole back in shade.
3. Rim on the KEY side (critic r3-9): hero material rim toward uApexHeroKey (lit edge only,
   not on up faces: the board went pink), course/prop material rim weighted toward the key,
   post screen-space rim direction flipped toward the key, rimTop 0 (no all-round outline).
4. Ink weight split (post.js INK_INNER): full width (5.8 px @1080, was 4.4) only on strong
   silhouettes (e/w0 0.2..0.36: surface behind >= ~1.4x farther), a line uInkThr2.z (0.5) as
   wide on every other depth step; crease lines only on rim-class surfaces (never terrain:
   r3-12). Tiers: ink 3 high (8 full + 4 thin + 4 crease + 2 rim taps), 2 medium (4+4+1),
   1 low (4+1, single width x0.62). Draw counts unchanged.
5. Grade: saturation 1.24 -> 1.28, contrast 1.12 -> 1.18 (sky unaffected: display curve).

## Budget (round 3, gate PASSED)
- gated high 76-86 / 200, medium 61-71 / 140. Post draws high 8, medium 5, low 1. No new pass;
  halftone does less work than before (skipped on terrain/course/riders).

## Shared-file / cross-stream notes
- None edited outside lighting/ (+ tests/ws2-toon.test.mjs).
- WS3/WS4: my 'form' hook multiplies your outgoingLight (before opaque_fragment) on TOON_LIGHT
  (tBandE/tVis) and course materials; set userData.noForm to opt a material out.
- ALL: the cascade light is now the cel KEY, not the sky sun. Shading from
  directionalLights[0] follows the key; anything reading atmosphere.uSunDir keeps the sun.
- WS3/WS4 own their dot screens; mine stays off their materials (no double grid).

## Next
- Canyon rider cast shadow (r3-11) is a scribble from the spoked wheels at keyElev 26: try a
  hero-only higher key for the near cascade, or exclude thin wheel meshes from casting.
- Remote riders still receive world-key self-shadow (only the local rider is adopted).
- Form: tune formLit/formWarm per biome against the critic; maybe a world-space low-frequency
  value wash on lit snow (painted mottling) if WS3 does not add one.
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
