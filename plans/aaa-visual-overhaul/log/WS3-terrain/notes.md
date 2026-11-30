# WS3-terrain notes (track surface, mid-ground shell, vista, water, abyss): graffiti cel restyle

## Direction
Street-graffiti cel shading x chunky stylised hero shapes. Targets: plans/aaa-visual-overhaul/targets/
target_*.jpg. Snow = cool white lit, lavender mid strokes, deep blue-violet shadow with halftone,
navy slashes, neon lane splats; canyon dirt orange with red-orange bands, ruts, dark dry-brush
streaks; rock strata; chasm ice electric blue facets with cyan lips; abyss = painted cumulus sea.
Plumbing kept: ring-buffer streaming (track / shellNear / shellFar, one draw each), Rift wall warp,
shellNearDs low-tier knob, vista weather-front swap, water, abyss, CSM receive.

## Score history
- r1 3.70 (0a61508): flat fills. r2 4.05 (f97f2f5 = aaa/best/ws3-terrain): "no graphic layer".
- r3 3.82 (7ed4506): ground graffiti from WS4's atlas etc. Most of the r3 drop was non-terrain
  (kicker moire, eyeball spray, pickups); critic r3-10 asked for MORE of the r3 decal direction,
  so r4 KEPT r3 (no revert) and built on it.

## Approach (all in-shader, no extra draws or passes)
- `material.js` TOON_LIGHT (terrain, vista, water) needs tLit, tShd, tHi, tMidK, tBrush, tVis,
  tAO, tHT, tLevel, tBandE. tK = sun term x tVis; tKf = flat-ground light; bands: shadow / mid
  (tK < tKf - .15) / lit / highlight. Halftone tDots in shadow + lit-side ramp. tHT > 1 = bigger
  dots (r4: dirt 1.3). r4: shadow dots shrink with distance (tFar), far shadows read flat.
- Palette `TERRAIN_PALETTE` 9 slots x (lit, shadow) per biome, uTPal[72], (biome*9+slot)*2.
  Lit gain uTLook.x = 1.4 clips light colours: stroke colours must sit well below white.
- Strokes `tStroke()` in track (s,u) space; fields: mid sweeps (x), deeper sweeps (y, r4: 62% of
  the way to the slash colour), navy slashes (z, r4: p .2, hw .24-.62; slash clusters 85% of
  cells), carve arcs, light streak lines (w). `tSpeckle()` (r4): tapered dabs 0.04-0.1 m x 5
  long, 30% of 1.5 x 0.5 m cells (mid / dark), fade < ~1 px = snow grain / dirt grit.
- Canyon: 4 ruts (r4: almost always on, .36 m, cream lip), forced into the shadow band (purple
  halftone in the grooves); r4 dense thin dark-red dry-brush streaks that bend (tStroke W .8).
  Pebbles REMOVED r4 (critic r3-11: read as flat "coins" from the chase cam).
- Painted shadow patches (tPaintVis), dirt berm bands + red-orange pigment (tPatchC).
- Rock strata + broken ink dashes; ice / chasm rock: Voronoi tone facets (r4: ice cells 11 x 19
  m, tone +-32%, shadow colour follows the facet tone), vertical cracks with cyan lip, cyan rim.
- Splats (`NextTerrain._splats`, uTSplat[16], z < 0 = crown tag): r4 lane splat R 6.0 at
  ft.s - 21 (was 5.2 at -13: foreshortened to a sliver under the feature from the hero cams),
  kicker landing R 5, rail exit R 4.2. Crown tags 5 m before each fork between lanes.
  NOTE: ft.s - 34 put a giant cyan pool under the H2 camera (H2 rider is 35 m before its fork).
- Ground graffiti `tGraffiti()` samples WS4's course atlas (one candidate per 32 x 15 m cell).
  r4: splat cells 7.5-10 m wide; the fade uses the footprint AREA (sqrt(|gx||gy|)), not the max
  axis (the max axis faded every decal past ~25 m at the chase cam's grazing angle).
- r4 biome hold: vBio = tBiomeW(min(s, uTCamS + 40)) (uTCamS = game.s each frame): ground far
  ahead keeps the biome found just ahead of the rider, so H1's left hill is no longer canyon
  orange; the next biome's colours arrive with the WS11 weather front.
- r4 terrain sets userData.noForm (WS2's 'form' hook: its foreground ground ramp tinted all near
  snow lilac; critic wants white lit snow). Vista + water keep WS2's form hook.
- r4 FRAG_GLOW (terrain, after TOON_LIGHT, sunset only): faces turned to the REAL sun
  (atmosphere uSunDir, not WS2's cel key) + backlit crests get hard gold / orange diagonal
  brush strokes, solid hot band near the crest, rock / steep ground only.
- Abyss (abyss.js + FRAG_ABYSS on Rift floors): inked billows, pink caps, violet dots.
- Vista: firm material edges (min width 0.06), ink on water / snow lines, crease ink.
  r4 canyon: terrain-vista.mjs canyon floor is TERRACED (fbm x 4.2 steps of 42 m, risers at
  .78-.94 of each step), near buttes 140-240 m with 3 tiers (+2 hero mesas), cliff bands
  steeper (smoothstep .06). Shader: harder gold tops, vertical plum cracks on cliff faces (in
  metres around the camera), ink lip where each top breaks into its cliff.
  r4 FRAG_GLOW (vista): glow threshold -0.12, laid as diagonal brush strokes, solid where hot.

## Budget (gate PASSED r4, high + medium, H1-H4, G-chasm-a/b, G-canyon-b)
High gated 57-87/200, medium 53-70/140, programs unchanged.
No draws, passes, textures or triangles added (atlas is WS4's; vista.bin same size). Low:
uTDot.z = 0 skips slashes / carves / ruts / specks / dirt streaks / sunset glow, uTDot.w = 0
skips ink, uTGraf.x 0.35.

## Known issues / not mine
- Lavender straight band from the rider = WS10 carve trench (fx/trench.js).
- Eyeball spray / dust spheres = WS10; pickups, kicker deck (H4 foreground), H3 corner shards,
  canyon blue crystals (course dynamic.js / features.js) = WS4.
- Silhouette ink taper = WS2 post. Pink layered mesas on the canyon horizon + the big peach dome
  in H4 / G-sunset-c = WS1's skypano strips.
- Dotted row of small squares in G-chasm-c left: not terrain (FX / course).
- H4 orange banks left / right of the kicker look like course flank walls (not checked).

## Tried, did not work
- Lit-side dot ramp 0.4 wide: dotted all low-sun snow (now 0.17).
- Small Voronoi cells with ink on every border: honeycomb tiles. Pale stroke colours: clipped.
- Hard step on vista material masks: grid teeth. Crown / X tags 24-36 m before the fork: H2 slab.
- Mid-band patches on dirt: muddy brown; use pigment. Pure-yellow mesa tops: lemon valley.
- r4: speckles as round dots r .05-.12 m: polka-dot cow spots near the camera. Now thin dabs.
- r4: a second lane splat at ft.s - 34: giant cyan pool filling the H2 foreground.

## Next
- H1 snow near camera still mostly lit white + lavender wedges; consider rider-relative carve
  slashes (from uniforms) and more navy strokes right in the foreground.
- Canyon trail: the ruts read as broad purple bands near the camera; try 6-8 narrower grooves.
- Sunset flank glow strokes can look like regular hatching in places: vary stroke angle / length.
- Vista silhouettes: real ink (post ink stops at ~320 m); maybe a baked crest flag per vertex.
- Canyon vista terraces can read as wobbly contour lines from above: fewer, bigger steps.

## Loop end (diminishing)
The critic loop stopped with diminishing returns. Best round: r2 4.05 (f97f2f5). aaa/ws3-terrain and
aaa/best/ws3-terrain were reset to f97f2f5, so the r3/r4 code described above (ground graffiti,
speckle, biome hold, noForm, FRAG_GLOW, terraced canyon vista, small ice facets) is NOT on the
branch. It is kept on aaa/archive/ws3-terrain-r4 (657a3cf) to cherry-pick from. Remaining defects
for the integration pass are in open-gaps.md.
