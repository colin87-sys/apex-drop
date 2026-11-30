# WS4-course notes (course features + graffiti decals), graffiti round 5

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
- **Graffiti atlas** (`atlas.js`): 1024x1536 canvas (r4; was 1024^2), 4 cols x 6 rows of 256 px,
  drawn once in code (seeded). Cells: SOLID, CHEVRON, CHEVRON2, CROWN, XMARK, BOLT, STAR, DRIPS,
  SPLAT, SMILEY, ZIGZAG, HAZARD, ARROW, WILD, STARSTICKER, BURST + (r4) PLANKS, STREAK, DOTS,
  PANEL (crate chevron plate, chevrons cut out), ZIGARROW, XSPRAY, STRIPES, SPRAYBURST. White cells are tinted by vertex colour;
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

## Rounds 2-3 (r1 2.68 -> r2 4.86 -> r3 5.27; details in git history 0a4806d, 965e614)
- Fork flanks (flank.js, built one piece per frame under negative keys, buildAllNow for shots):
  walls at u +-17.4 from fork.s-62, lane murals / tagged concrete; canyon crate rows.
- Flank rail beside a rail lane (cyan tube R 0.5, u 17.15, 1.45 m up, white glow stripe);
  flank star quarter pipe beside a star wall lane (R 3.6, H 6, fork.s-36.4 .. fork.s-13.4).
- Kicker cheeks, snow cap, deck-wide chevrons; unlit 'paint' rings, chevron band + glow edge;
  comic HSV shade shift. Near-camera dot dissolve 1.6-3.6 m (COURSE_NEAR). Pickups behind the
  player hidden. Lane runway chevrons at fork.s-19 / -26.5. Chasm crystals faceted.
- Geometry: H1 camera 47.5 m before the fork (features 43-60 m away); H4 camera sits inside
  the sunset kicker (now cut, r4); H2 sim crates 47+ m away on the right.

## Round 4 (r3 5.27 -> r4 5.10, commit 90c4bc5; kept in r5, see below)
- Fork gantry removed (r3: "signs stand in for features"). Edge rim on bevelBox chamfers / kicker
  deck edges (EDGE_UV flag -> course shade hook paints a hard rim). Camera-inside-ramp cut
  (index.js rampCut, uCourseCut). Striped zone gates (sunset orange/cream). Canyon flank crates
  (CRATE_SETS, 5 graffiti sets). Flank rail wood posts. QP plank seams, zigzag, end-post tags.
  Sky target = crane mast + arm, gyro clamped under the arm. Thermals culled < 20 m.

## Round 5 (critic r4 5.10 < best 5.27; KEPT r4, did not revert: its defects were framing /
## unfinished items, the critic credited the gantry removal and the sunset kicker)
- Ground paint (r4-3): my lane-colour splats are gone (leadIn splats, kicker toe streaks, smash
  lane splats, flank rail DOTS band + STREAK + splats, QP splats). leadIn keeps one small
  violet/white spray burst beside the lane; runway chevrons are WHITE (were lane colour).
  The BIG pools in G-alpine-b / G-sunset-b are WS3's terrain splats (terrain/index.js _splats,
  r 5.2 in lane colours at ft.s-13): not ours, flagged for the lead.
- Smash lead-in crates (r4-1, index.js SMASH_LEAD / _smashLead): 4 loose hero crates (one
  stacked) in a row on the approach to every smash lane (ds -30..-16, du -3.6..-2.4), drawn
  from the crate pool (no new draw), chevron panel turned to the riders. Decoration: any rider
  (player or game.rivals) touching one breaks it for the rest of the run (bitmask per lane id,
  cleared on reset). In H2 they now fill the right third of the frame like the key art.
- Canyon flank crates (r4-12): per-group seed, 22% gaps, single / pair / stack / stack of 3,
  sizes 3-5.2 m, turns +-0.4.
- Flank rail (r4-6): rail 1.85 m up, slimmer taller posts with lean / colour jitter, 6 tag
  variants (POST_TAGS, no M-like zigzag), cyan drips down each post and under every span.
- Star QP (r4-7): cream zigzag + zigarrow in the GLOW layer over a fatter ink copy (was shaded to
  purple); plank seams rotated to run along the wall (faceDecal rot); lumpy snow lip on the deck.
- Kicker: flared side buttresses (ramp deco.wings = 0.32 x height; trapezoid silhouette of the
  key art); side tags / drips sit on the sloped skin (sideAt), toe drifts moved out.
- Rim (r4-5): every upright chamfer takes the hot cyan rim (cream rim vanished on yellow/cream),
  top edges warm white; strength 1.0.
- Zone gate (r4-10): moved to 65 m past a kicker / ring ramp lip that lies within 55 m before it
  (zoneGateAt: never stands in a landing). H4's gate now sits in the course_midground crop.
  Sunset gate ochre/orange; cream stripes + white chevrons on gates in the GLOW layer.
- Sky target drawn at TARGET_SCALE 0.62 (r4-14), rig arm lowered to match.
- Chasm crystals (r4-8): white glint slash + jagged ink crack facets, two extra shards / cluster.
- Gems culled beyond 38 m (r4-13: far gems were black ink diamonds in the sky).

## Budget (round 5)
- Gate PASSED high + medium, 8 shots: gated high 61-83/200, medium 57-66/140. Course main
  8-11, shadow 2-6 draws (18 / 8 budget), course tris <= 32k in the 8 shots.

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
- H1 kicker crop: the sim kicker is 48-65 m away and sits BELOW the crop (crop y 60-470, kicker
  base y ~490). Probed: only a ~40 m tall off-course landmark at s~850 u~+35 would reach the
  crop (and only its bottom-right corner): rejected as a fake feature. Accept; make the real
  kicker read harder.
- H2 crates crop is y 440-820 = ground 3-10 m ahead of a 2.3 m eye: crates can only fill its
  top third (now done). H4 kicker_deck_foreground: the camera sits UNDER the kicker deck.
- WS3 terrain lane splats (r 5.2) still swamp the snow in gameplay: needs WS3 / lead.
- Next ring glow halo (r4-9) would need a pool (+1 draw): consider.
- Global rim (WS2) turns whole grazing crate faces pale blue (flat normals): ask WS2 or opt out.
- Low tier: skip flank decals if triangles get tight.
