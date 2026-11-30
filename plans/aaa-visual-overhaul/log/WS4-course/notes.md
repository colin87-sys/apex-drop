# WS4-course notes (course features + graffiti decals), graffiti round 2

## Direction (graffiti overhaul)
Street-graffiti cel shading x chunky stylised hero shapes. Lane code everywhere: rail cyan #22e6ff,
kicker signal yellow #ffd21f, rings lime #c6ff2e, smash burnt orange #d74f19, star wall hot pink
#ff2e88. Built things that are not lane coloured are violet-grey concrete with yellow/ink hazard
stripes. Graffiti (stencil chevrons, crown tags, bolts, stars, drips, splats, stickers, an
abstract wildstyle scribble) comes from ONE atlas; no readable words in decals (zone label cards
keep their text: gameplay meaning).

## Plumbing (kept from the toy build, see git history for the long version)
- `layer.js` merged layers (lit / decal / glow / label): fixed-capacity ring buffers, one draw
  each. `dynamic.js` instanced pools refilled per frame. `features.js` builders at the sim's
  exact positions; `ramp()` deck = t^2 * lip exactly (tested); wall face passes the wall-ride
  path (tested).
- **New: graffiti atlas** (`atlas.js`): 1024^2 canvas, 4x4 cells of 256 px, drawn once in code
  (seeded). Cells: SOLID, CHEVRON, CHEVRON2, CROWN, XMARK, BOLT, STAR, DRIPS, SPLAT, SMILEY,
  ZIGZAG, HAZARD, ARROW, WILD, STARSTICKER, BURST. White cells are tinted by vertex colour;
  stickers / hazard are pre-coloured (white vertex colour). Node: 1x1 white DataTexture.
- **Every course vertex has a uv** (Part always writes uv; plain geometry -> centre of SOLID).
  lit, decal and glow materials take `map: atlas, alphaTest: 0.5`; decals are small conforming
  grids 2-5 cm off a surface (`decals.js`: decal / planeDecal / boxFaceDecal / groundDecal).
  Zero extra draws and zero extra programs; shadow depth variant cuts the decals out too.
  Overlapping decals on one surface must use different lifts (z-fight otherwise).
- **New: course shade hook** (`index.js` COURSE_SHADE, replaces the old hue keep), course
  materials only, after the global toon hook:
  - hue keep (as before) + shade floors: saturated paint >= 0.85 x albedo, white/concrete
    >= 0.8 x albedo tinted 55% toward the biome shade hue;
  - saturated paint deepens toward its own hue in shade (yellow -> orange, pink -> magenta);
  - halftone: course mats set userData.noHalftone (WS2's global halftone skips them) and run
    their own dot screen ON WS2's GRID (shares HALFTONE.uApexDot; cell = uCourseHT.x x global
    cell), so there is one screen, no moire. Round 2: shade is a comic HUE SHIFT (HSV, csShift:
    yellow->orange, orange->red only slightly, pink->magenta, lime->green, cyan->blue), never a
    darken toward brown/grey; half shift in the shade band, full shift + a bit deeper in dots.
  - fog cap (round 2): 'courseFog' hook on lit / glow / paint mats rewrites the aerial line to
    mix(c, apexAerial(c), uCourseFog = 0.45): far features keep lane colour. Decal layer
    (ground paint) keeps full fog so it matches the terrain.
- **New: time-sliced repack** (`layer.js` step()): once a layer is >70% full and >=25% wasted
  (or holes >10%), live entries move down ~6k verts per frame (one layer per frame).
  Invariant: [packing.i, packing.deg) holds only degenerate triangles; each move fills the gap
  up to the next unmoved live entry, so dead head space never re-enters the draw range.
  Synchronous compact() is only the fallback when an add cannot fit. Test: every
  intermediate state is checked triangle by triangle.

## Round 2 (critic r1: 2.68; fixFirst r1-1 crops empty, r1-3 kicker primitive, r1-2 H4 deck)
- Merged aaa/best/ws1-sky, ws2-light, ws3-terrain (no conflicts).
- FORK FLANKS (new, `buildFlank`, biggest win): the hero cameras are frozen and features sit
  43 m ahead at the sim's positions, so the rail / star wall / crate crops showed empty snow.
  Every fork now gets trackside set dressing at u = +-17.4 (sim banking lip, outside the 16.5
  playable half width; never collides) from fork.s-62 to fork.s+52: chunky bevelled wall
  panels (6.4 m) with coping, hazard foot band, drips under the coping, stencil chevrons that
  point downhill on both sides, crown / X / bolt / wildstyle tags. Panels level with an outer
  lane alternate a lane-colour mural (pink + 3 yellow stars + zigzag beside the star wall,
  cyan + yellow bolt beside the rail, yellow + ink chevrons beside the kicker, orange beside
  smash) with concrete carrying a big lane-coloured tag. Canyon: a row of chunky burnt-orange
  crates (2.5 m, 4 m pitch, every 4th stacked) with cream chevrons, plank bands and hazard
  stripes on the cliff edge. Sunset: orange / cream alternating panels. Chasm: none.
  Built as 4 pieces per fork (side x near/far half) under negative entity keys
  (flankKey), ONE PIECE PER FRAME (~2.5k verts, ~2.4 ms in node; a whole fork was ~13 ms).
  `NextCourse.buildAllNow(game)` builds every pending piece; backend.js whenReady calls it
  (one-line noted edit, mirrors terrainView.buildAllNow) so staged shots show them.
- Kicker: chunky side cheeks straddling both deck edges (ground to deck + 0.42 m, ink top),
  side tags moved onto the cheek faces, snow cap slab over the lip with drifts, 3 chevrons
  that each fill a third of the deck (dl = 0.235 x length; before they were 2.9 m and read
  as thin lines), fatter CHEVRON atlas stroke, five snow-dust splats on the upper deck.
- Rail: tube radius 0.3 -> 0.4, saturated cyan (no pale band), hard white specular stripe on
  top in the glow layer, longer drips, 0.5 m plum posts with a tag on all four faces.
- Star wall: plateau 2.4 -> 5.1 m with steep ends, stars higher and bigger, pink end caps.
- Rings: new unlit 'course:paint' material (basic, gain 1, same program family) for hoops
  and thermals. Band = 8 alternating lime / green panels per face with cream CHEVRON2 around
  the band, pink crown, ink outer chamfer (outline face-on), ink line inside the glow edge.
  Thermals: lime band with white up-chevrons and ink edges (were pale cream torus hoops).
- Sky target: cyan-white glow crystal in a yellow gyro with ink blocks (the pink star in a
  ring read as a floating star wall).
- Smash crates drawn 1.15x (collision unchanged). Tests updated (hoop <= 1200 tris; flank
  keys in the lap test).

## Budget (round 2)
- Gate PASSED high + medium, 8 shots: gated high 61-83/200, medium 57-66/140; tris high
  361k-593k, medium 359k-506k. Course: main 8-11, shadow 2-6, 10k-22k tris (18 / 8 / 120k).

## Round 1 feature summary (details in git history, d0e819c)
- Lane arches removed: lane splits get two spray splats in the lane colour + two white stencil
  chevrons on the snow. Pads: lane paint + 3 chevrons between hazard kerbs. Slalom gates: neon
  poles on hazard footings with a sagging chevron banner. Gantries (zone / chasm / record):
  concrete pillars, zone-colour beam with burst + wildstyle, plum poster label card.
- Crates: burnt orange in a deep plank frame, white CHEVRON2 + hazard foot, splat, bolt, crown.
  Gem: faceted yellow / pink crystal with a white facet. Obstacles: indigo spruce, plum rock,
  crystal ice pillar; chasm spires faceted hex crystals.

## Tried / did not work
- Halftone radius 0.6 of the cell merged the dots into a full screen and, with a 35% push to
  the (blue) shade hue, turned the lime ring grey-blue. Fixed: radius 0.46, multiply toward
  the paint's own hue instead of mixing to the shade colour.
- Debugging lighting: a temporary `#define` output switch (albedo / hkOut / spec / direct)
  found it in 5 renders; keep that approach (removed from the code).
- Round 2: lane-colour murals on EVERY near flank panel made solid cyan / pink corridors;
  now alternating mural / concrete-with-lane-tag. Hue-squared shade turned pink crimson and
  burnt orange red; replaced by the HSV comic shift.

## Next
- H4 camera sits ~3 m above the sunset kicker deck: the frame is mostly deck. Chevrons + snow
  dust help; the gate / crowd in the target are behind the lip (not reachable by course).
- Gameplay: features are bunched behind the rider pack and name tags (sim spacing + UI, not
  ours). Consider lane-colour beacons above features (glow layer) visible over the pack.
- Flank build is still ~2.4 ms per piece; split further (8 pieces) if a frame spike shows.
- Low tier: skip half the flank decals if triangles get tight (currently tiny: ~20k course).
- Ice spires in the chasm (r1-12) still plain cyl + cone; bevel + snow caps.
- Kicker in H1 still small (sim size); a taller painted backboard behind the lip was rejected
  (would read as a landing table the rider passes through).
