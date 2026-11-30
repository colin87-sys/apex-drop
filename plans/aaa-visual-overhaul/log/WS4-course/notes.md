# WS4-course notes (course features + graffiti decals), graffiti round 3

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

## Round 2 (critic r1 2.68 -> r2 4.86)
- Fork flanks (`buildFlank`, now flank.js): trackside walls at u = +-17.4 from fork.s-62 to the
  fork end, lane murals + tagged concrete, canyon crate rows; built under negative keys
  (flankKey) one piece per frame; `buildAllNow` (backend whenReady, one-line noted edit).
- Kicker cheeks, snow cap, deck-wide chevrons; fat cyan rail + white glow stripe; star wall
  plateau; unlit 'paint' rings with chevron band + glow edge; comic HSV shade shift.

## Round 3 (critic r2 4.86; fixFirst r2-1 H4 camera in kicker, r2-3 no kicker, r2-4 no rail)
- Merged aaa/best/ws1-sky, ws3-terrain (ws2-light already in). No conflicts.
- Geometry probe (tools/visual/_probe_tmp.mjs, deleted): H1 camera sits 47.5 m before the fork,
  so sim features are 43-60 m away (kicker lip ~60 px); H4 camera is 14 cm ABOVE the sunset
  kicker deck (the deck fills the frame); H2 gem was a pickup 1 m behind the rider.
- flank.js (new, moved out of features.js): pieces = 2 sides x 3 ranges (approach / quarter
  pipe zone / fork, cut on panel joints) + gantry = 7 per fork, each <= ~1.6 ms in node.
  - FORK LANE GANTRY (piece 6) at fork.s-9: concrete pillars at u=+-19.2 (outside play), plum
    beam with hazard ends + wildstyle, one banner per lane 5.9-9.5 m up: bevelled deep frame
    (lit) + flat neon face and art in the GLOW layer (exact lane colour against the sun):
    kicker = 3 stacked black chevrons, rail = yellow bolt, pipe = 3 yellow stars + zigzag,
    rings = pink crown, smash = cream chevrons. Fills the H1 kicker crop, lane read at 100 m+.
  - FLANK RAIL beside a rail lane: neon cyan tube R 0.5 at u=+-17.15, 1.45 m up, white glow
    stripe, plum sticker-bombed posts on hazard footings every 6.4 m, cyan drips, stickers;
    walls step back 2 m there; cyan splats on the snow under it. Fills the rail crop.
  - FLANK QUARTER PIPE beside a star wall lane: curved pink face (R 3.6, H 6) from fork.s-36.4
    to fork.s-13.4, coping, cream end posts with hazard bands, 3 big yellow stars (glow layer),
    cream zigzags, cyan crown, white drips, drifts. Fills the star_wall crop.
  - Canyon crates: 3.3 m, 5.6 m pitch, gap every 4th, stack every 3rd, light top slab + deep
    plank bands, 4 tag variants (bolt / splat / crown / X).
- NEAR-CAMERA DISSOLVE (index.js COURSE_NEAR, all course mats): fragments within 1.6-3.6 m of
  the camera break up on a 45-degree dot grid and vanish (no depth -> no ink). H4 now looks out
  through the kicker at the course and a zone gate; cheek inner faces got black chevrons + X.
- Sky targets hang from a cable between two masts (buildTargetRig, entity key = target id,
  skipped in chasm); gyro faces the flight path, spins in plane, no bob.
- Thermals: chunky lime chevron prisms with a white stroke, turned to face the camera (were
  flat horizontal bands that read as rings). No decal spray specks on them any more.
- Pickups the player has passed (s < game.s - 0.3) are not drawn. Gem 1.92 -> 1.12 m tall.
- Lane runway: two big lane-colour chevrons at fork.s-19 / -26.5 per lane (leadIn).
- Chasm gap crystals: faceted hex prisms with per-face painted gradient + white tip facet.
- Tests: FLANK_PIECES from flank.js, targets counted, course tri bound 40k -> 60k (budget 120k).

## Budget (round 2; round 3 below)
- Gate PASSED high + medium, 8 shots: gated high 61-83/200, medium 57-66/140; tris high
  361k-593k, medium 359k-506k. Course: main 8-11, shadow 2-6, 10k-22k tris (18 / 8 / 120k).

## Budget (round 3)
- Gate PASSED high + medium, 8 shots: gated high 61-83/200, medium 57-66/140; tris high
  361k-605k, medium 358k-515k. Course tris peak in the lap test ~47k (bound 60k, budget 120k).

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
- H2 crates crop: sim crates are 47 m away; nothing legal fits in front of the camera (the
  playable half width is 16.5 m). Only flank dressing and ground paint can reach it.
- H4: the dissolve band shows dots on the right cheek; try 2.4-3.4 m if the critic flags it.
- Hard coloured rim on flat features (r2-10): WS2's rim only hits curved silhouettes; a bevel
  highlight colour on bevelBox chamfers (vertex colour per face) would be the cheap fix.
- Low tier: skip flank decals / gantry back art if triangles get tight.
- Name tag clutter (r2-6) and puff spheres (r2-11) are UI / fx, not ours.
