# WS3-terrain notes (track surface, mid-ground shell, vista, water, abyss): graffiti cel restyle

## Direction
Street-graffiti cel shading x chunky stylised hero shapes. Targets: plans/aaa-visual-overhaul/targets/
target_*.jpg. Snow = cool white lit, lavender painted mid tone, hard blue-violet shadow with halftone,
navy brush slashes; canyon dirt orange with cream / red-orange / plum bands, ruts; rock in strata
bands with broken ink; chasm ice electric blue facets with cyan bevels; abyss = painted cumulus sea.
Plumbing kept: ring-buffer streaming (track / shellNear / shellFar, one draw each), Rift wall warp,
shellNearDs low-tier knob, vista weather-front swap, water, abyss, CSM receive.

## Score history
- r1 3.70 (0a61508, = aaa/best/ws3-terrain): flat fills, blank snow, one-value dirt.

## Approach (all in-shader, no extra draws or passes)
- `material.js` TOON_LIGHT (shared by terrain, vista, water). Surfaces must declare
  tLit, tShd, tHi, tMidK, tBrush, tVis, tAO, tHT, tLevel, tBandE (see the doc comment).
  - tK = sun term (N.L x CSM shadow) / fully lit, x baked tVis. tKf = how lit FLAT ground is
    (view-space up . sun dir): mid / highlight bands are relative to it, so a low sun does not
    turn every slope mid-tone.
  - Bands: shadow (tK < tE), mid (tK < tKf - 0.15: lavender on snow, red-orange on dirt;
    colour = mix(lit, shadow, uTLook.z = 0.4)), lit, highlight (tK > max(tKf + 0.22, 0.8),
    albedo tHi: cream on dirt). NOTE: hi at tKf + 0.09 put the whole downhill piste (it faces the
    sun) in the hi band and erased every stroke; strokes are now painted into tHi too.
  - Brushy edges: tBrush (-1..1, uTNoise .r stretched down the fall line) shifts the terminator
    by 0.2 x tKf and the mid edge by 0.07.
  - Halftone tDots in shadow (radius grows with turned-away / AO / shadow core) + lit-side ramp.
  - Terrain / vista / water set userData.noHalftone (WS2's halftone hook would double the dot
    screen, it put fine dots over all lit snow); uTDot.x is copied from WS2's HALFTONE.uApexDot.x
    each frame (index.js frame()) so the whole frame shares one dot cell.
- Palette `TERRAIN_PALETTE`: 9 slots x (lit, shadow) per biome: ground, groomed, sweep, rock, veg,
  ice, streak, slash, hi. uTPal[72]. Index (biome*9 + slot)*2.
  Lit gain uTLook.x = 1.4 CLIPS light colours: a stroke colour must be well below white to read
  (lavender sweep #a3a0e8, not #c9c8f6).
- Strokes `tStroke()` in track (s,u) space: columns W wide, strokes L long with fat head, thin
  tail, wobbling edge, slant and gentle arc. Four fields: big mid-tone sweeps (W 8, hw 1.4-3.4,
  50%), deeper sweeps (mix toward slash), navy slashes (hw 0.22-0.55, fewer on the lane centre),
  light carve / dry-brush lines (canyon: wider, denser, curved). Fade with fwidth(u).
- Canyon: 4 tyre ruts (slash colour, 0.3-0.56 m wide) wandering down the trail with a cream lip,
  on/off along s, |u| < 16; sparse inked pebbles (2.3 x 2.9 m cells, 20%, cream cap) off-centre.
  Canyon veg is dry ochre now (olive read as mud). Terrain aerial haze distance x per biome
  uTHazeB (alpine .85, canyon .4, chasm .9, sunset .85) via fog_vertex (like the vista).
- Rock: strata bands everywhere (canyon: 4 band colours; others: 2 tones), ink only as broken,
  tapered dashes on band borders (chasm mostly off). Voronoi now only tilts big facet normals
  (30 x 36 m) - no crack net on rock (critic: read as procedural tile).
- Ice: 24 x 34 m facets, +-20% tone, cyan bevel highlight on ~45% of facet edges, thin ink on
  some others, vertical cyan light streaks inside faces.
- Splats / tags (`NextTerrain._splats`, uTSplat[16], z < 0 = tag): lane-colour splats 13 m before
  each lane feature + kicker landing / rail exit; crown tags (outline SDF + spike balls + drips,
  dark ink rim, stretched 2.6x along s) 5 m before each fork between the lanes. X sticker SDF
  exists (kind + 5) but is not placed: on the ground it read as a road marking.
- Abyss (abyss.js, non-Rift chasm gaps): crisp billows, pink lit caps, violet bodies with dots,
  dark ink rim, indigo deep layers. Terrain FRAG_ABYSS (Rift floors) has the same idea.
- Vista: firmer material edges (min width 0.06; a hard step draws grid teeth on the coarse polar
  mesh), ink on water and snow lines, crease ink from curvature per metre (rarely fires). Canyon
  haze 0.035; sunset rock gold-orange.

## Budget (gate PASSED r2, high + medium, H1-H4, G-chasm-a/b, G-canyon-b)
High gated 57-87/200, medium 53-70/140. No draws, passes, textures or triangles added.
Shader cost up: 4 stroke fields (~7 hashes each), 4 rut evaluations (canyon), pebble cell,
splat/tag loop <= 16. Low tier: uTDot.z = 0 skips slashes, carve lines, ruts, pebbles;
uTDot.w = 0 skips ink / Voronoi borders.

## Known issues / not mine
- Lavender straight band from the rider (critic r1-10) = WS10 carve trench (fx/trench.js).
- The pink layered mesas on the canyon horizon are WS1's skypano strips, not the vista.
- Dotted row of small squares over the left snow in G-chasm-c: not terrain (FX / course).
- H1 left hill shows canyon orange: the sim's 55 m biome blend at s 785-840 on the shell.
- Kicker / pickups / dust puffs (r1-1, r1-3, r1-11) are course / FX.

## Tried, did not work
- Lit-side dot ramp 0.4 wide: dotted all low-sun snow. Now 0.17.
- Small Voronoi cells with ink on every border: honeycomb tiles (r1 critic).
- Pale stroke colours (#c9c8f6): clipped to white by the 1.4 lit gain, invisible.
- Hard step on vista material masks: zigzag grid teeth along mesas.
- Crown / X tags 24-36 m before the fork: landed under the hero camera (H2) as a huge pink slab.

## Next
- Snow still lacks the big painted lavender SHADOW bands of the target at the hero camera; try a
  second, larger sweep field (6-10 m wide) driven by the shell's macro slope, or bigger hw.
- Canyon dirt: berm arcs on the trail edges, curvier cream strokes, magenta dots in the mid band.
- Sunset massif: painted alpenglow gold band on upper ridges (height + facing), regardless of
  the back-lit sun; hi band gold.
- Vista silhouettes: real ink (post ink stops at ~320 m); maybe a baked edge attribute in
  terrain-vista.mjs (crest flag per vertex) instead of curvature.
- Abyss: check the billows read as cumulus (not spots) from the H3 camera.
