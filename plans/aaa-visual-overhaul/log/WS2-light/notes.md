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


## Round 4 (f47d8c2, best 4.80)
1. FORM hook (toon.js injectForm, chained in late() before rim/halftone on every lit non-rider
   material incl. WS3 TOON_LIGHT (tBandE/tVis + FORM_K) and WS4 course): painted gradient graded
   relative to FLAT ground's N.L (flat lane keeps pure paint value): cool formLo toward the
   terminator, warm formHi on faces turned to the key, formCoreCol core on faces turned away,
   ground ramp formGnd at the player's feet. Saturated paint grades in its own hue. Opt out
   userData.noForm. H4 black blobs (r3-1) were WS4 deck decals, not shadows (checked greykit).
2. Rider 'heroKey' hook: ramp reads a VIEW-space key (HERO.uApexHeroKey, side-on, side = sign of
   the world key's screen x). Local rider does not RECEIVE cascade shadows (own body shaded it).
3. Rim on the KEY side: hero material rim toward uApexHeroKey; post screen rim toward the key.
4. Ink weight split (post.js INK_INNER): full width 5.8 px @1080 only on strong silhouettes,
   uInkThr2.z as wide elsewhere, creases only on rim class (never terrain). Tiers ink 3/2/1.
5. Grade: saturation 1.28, contrast 1.18 (sky unaffected: display curve).

## Round 5 (fc3fc99, 4.45 < best 4.80): REVERTED in round 6 (reset to f47d8c2)
Critic r5: "looks almost the same as round 4"; riders still no cel/rim; puffs still inked balls.
Its hero shade / puff light were too timid to register; round 6 re-adds them stronger.

## Round 6 (on f47d8c2 + merged aaa/best/ws1-sky, ws4-course; ws3 already in)
Critic r5 fixFirst: r5-1 kicker deck, r5-2 rings/plates (WS4); r5-4 puffs (lighting side mine).
1. Puffs -> painted cloud billows (toon.js injectPuff + PUFF uniform, chained in late() on
   'fx:puff*', WS10's material, no edit to fx/): scalloped outline in the fragment (5-7 round
   lobes = sqrt|sin| cusps, flatter base; lobe count/phase from a per-puff seed = the puff's
   squash ratio read from instanceMatrix column lengths, stable although the pool compacts
   instances); key-driven cel normal (height on the billow + belly + per-lobe bump) -> lit cap,
   hard terminator, shade + halftone underneath (shared toon/halftone hooks); soft ink class
   (scene alpha 0.25, post neighbour test: one outline per cluster); vertex shrink when the
   puff centre projects into the bottom ~15% (NDC y -0.86..-0.6: no snowballs behind the rider).
   No 'form' on puffs. Canyon dust now reads as orange cumulus billows.
2. Rider cel (r5-6): HERO_SHADE (shade band = fully lit colour x heroShade per biome, saturated
   cloth keeps hue; coarse dots in the core, heroDotCov 0.3) + HERO_FLOOR (new): near-black
   cloth (value < 0.18 linear) lifted toward heroFloor (alpine #4a2478 purple, canyon #5a2470,
   chasm #2c3490, sunset #5a2490) so black pants show the cel split + dots instead of a black
   cut-out. Hero key side never 0 (lerp to +0.7 near screen centre), heroUp 0.6, heroFront -0.05.
3. Rim: rider material rim at full rimColor (uApexRim x2), rimHeroStart 0.42; post rim band
   4.5 px @1080 (was 3). Alpine formGnd 0.35 (whiter foreground snow).

## Shared-file / cross-stream notes
- None edited outside lighting/ (+ tests/ws2-toon.test.mjs). WS10 puffs restyled from lighting/
  by material name (fx:puff*), opt out userData.noPuffLight; scene alpha 0.25 = soft ink class.
- WS3/WS4: my 'form' hook multiplies your outgoingLight (before opaque_fragment) on TOON_LIGHT
  (tBandE/tVis) and course materials; set userData.noForm to opt a material out.
- ALL: the cascade light is now the cel KEY, not the sky sun. Shading from
  directionalLights[0] follows the key; anything reading atmosphere.uSunDir keeps the sun.
- WS3/WS4 own their dot screens; mine stays off their materials (no double grid).

## Next
- Round 6 budget: gate PASSED high 76-86/200, medium 61-71/140; post draws unchanged (8/5/1).
- Puffs: try a lighter dust tint for canyon (key art: cream-ochre with darker orange dots) if
  WS10 palette stays saturated orange; maybe flicked debris chips via a 2nd lobe pattern.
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
