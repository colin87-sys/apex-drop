# WS4-course notes (course features + graffiti decals), graffiti round 1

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
  - halftone: screen-space 45-degree dot screen in the shaded band (1 - apexToonLit); inside a
    dot the paint goes deeper (x0.6) and multiplies toward its own hue squared (keeps
    saturation); whites toward the shade hue. Per tier cell px / amount / depth: high 6.5/1/0.6,
    medium 7.5/1/0.62, low 9.5/0.85/0.66. `uCourseHT.y = 0` turns it off (if WS2 adds a
    global halftone, set it to 0 or share the uniform to avoid double dots).
- **New: time-sliced repack** (`layer.js` step()): once a layer is >70% full and >=25% wasted
  (or holes >10%), live entries move down ~6k verts per frame (one layer per frame).
  Invariant: [packing.i, packing.deg) holds only degenerate triangles; each move fills the gap
  up to the next unmoved live entry, so dead head space never re-enters the draw range.
  Synchronous compact() is only the fallback when an add cannot fit. Test: every
  intermediate state is checked triangle by triangle.

## What changed this round (features)
- Lane arches with icon boards REMOVED: features carry the read. Lane splits get two big
  spray splats in the lane colour + two white stencil chevrons on the snow (decal layer).
- Kicker / mini kicker / ring ramp / chasm deck: painted gradient deck (deep at toe -> light at
  lip), snow (dirt in canyon) dusting at the toe + drift lumps along the base, big ink stencil
  chevrons (CHEVRON cell, 5 m wide on the mega kicker), side tags fitted under the curved edge
  by aspect (WILD/ZIGZAG/BURST/BOLT + splat/sticker), pink drips from the top edge near the lip.
- Rail: 0.3 m painted cyan tube (light top, deep joint bands), wrapped stickers (star sticker,
  smiley, X) both sides, cyan drips hanging under the tube, square deep-cyan posts with sticker,
  concrete footings with hazard stripes on 4 faces.
- Star wall: pink face gradient, plateau top (reads as a wall, not a hump), concrete coping and
  end blocks, 3 yellow STAR cells with drips, white ZIGZAG band, crown + cyan splat, white drips
  under the coping, WILD + crown on the back, hazard + star sticker on the approach end.
- Rings: wide flat chamfered lime band (ri 0.94r, ro 1.3r, unit radius scaled), 8 white stencil
  chevron panels per face + pink crown, glowing inner wall + thin glow line on both faces.
- Crates: burnt orange in a deep plank frame, white CHEVRON2 + hazard foot on 4 faces, cyan
  splat, yellow bolt, crown on top. Repair crate lime with white plus.
- Pickups: gem = tall faceted crystal (yellow / light yellow top, one white highlight facet,
  orange / pink below). Star = yellow faces, pink sides. Sky target core = glow pink star.
- Pads: lane paint + 3 stencil chevrons, concrete kerbs with hazard strips (one cell / 1.4 m).
- Slalom gates: neon poles (cyan / pink by id, lime when passed) on hazard footings carrying a
  two-sided sagging banner with chevrons + starburst.
- Gantries (zone / chasm / record): concrete pillars + hazard footings + crown/X/bolt tags,
  zone-colour beam with BURST + WILD + drips, plum card. Label atlas restyled to a street poster
  (plum card, white type with ink edge and colour drop, hazard ends).
- Obstacles: indigo spruce with snow tiers, plum rock with snow cap, crystal ice pillar.
  Chasm spires are faceted hex crystals.

## Budget
- Gate PASSED (high, medium; 8 shots): gated calls high 61-83/200, medium 57-66/140; tris high
  357k-568k, medium 354k-487k. Course category: main 7-11, shadow 2-6, ~7k-12k tris (budget 18
  / 8 / 120k). Medium shadow is 5 on some shots vs the planned medium split of 4 (gate is on
  totals; the low tier turns course casting off). Programs 72-85 (not gated; mostly others).
- Course remains 4 merged layers + pools with instances (no new draws). Lit layer capacity
  raised to 110k verts (decals add verts).
- Builders: rail ~0.6 ms, kicker ~0.4-1.1 ms, wall ~1.5 ms in node (spawn time only).

## Tried / did not work
- Halftone radius 0.6 of the cell merged the dots into a full screen and, with a 35% push to
  the (blue) shade hue, turned the lime ring grey-blue. Fixed: radius 0.46, multiply toward
  the paint's own hue instead of mixing to the shade colour.
- Debugging lighting: a temporary `#define` output switch (albedo / hkOut / spec / direct)
  found it in 5 renders; keep that approach (removed from the code).

## Next
- Look at the critic's list first. Likely: features still small in H1 (camera fixed; consider
  taller wall / chunkier kicker sides within "visual may extend slightly"), ring white chevrons
  read lavender in shade, H4 camera sits on the kicker deck (only the deck shows).
- Low tier: fewer decals (skip side tags / stickers) if triangles get tight.
- PR #7 entities (`course.arches`, `course.jumps`) still not drawn.
- Consider a rim colour per lane (WS2 owns the rim hook; could add lane-coloured rim in the
  course shade hook cheaply).
