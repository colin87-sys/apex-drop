# WS3-terrain: open gaps for the integration pass

The loop ended with diminishing returns after 4 rounds. All four were LOSE, with forced choice "target clearly better".

| Round | Commit | Weighted |
|---|---|---|
| r1 | 0a61508 | 3.70 |
| r2 | **f97f2f5 (best, branch head)** | **4.05** |
| r3 | 7ed4506 | 3.82 |
| r4 | 657a3cf | 4.00 |

The branch now points at r2. The r3 and r4 work is on `aaa/archive/ws3-terrain-r4` (657a3cf). It was not
lost, but it is not on the branch. The r4 critic gave it a higher score than r3 on richness (4.0 against
2.5 in r2), atmosphere (5.0) and gameplay read (5.5). The parts worth looking at:

- ground graffiti from WS4's atlas
- three stroke values on the snow and speckle grain
- lane splats placed 21 m before each feature
- the sunset glow strokes
- the terraced canyon vista
- smaller ice facets

Below, defects come from the best round (r2) and the last round (r4). Ids are the critic's. "(r2)" or "(r4)" marks the round that raised a defect last; "(both)" means both rounds raised it.

## Owned by WS3-terrain (this piece)

### Snow surface (hero crop snow_surface_shadows)
- **r2-4 / r4-5 (major, both).** At r2 the snow is mostly blank pale periwinkle with soft lavender
  wedges and one royal-blue slash. It is not navy and the value range is tiny. At r4 the top third is
  a heavy royal-blue halftone slab and the bottom two thirds are still blank. Fixes:
  - Two lavender stroke values along the fall line.
  - Hard, tapered deep-navy slashes in clusters of 3 to 5 near the rider.
  - Pull the shadow hue to mid-lavender.
  - Add painted grain to the lit snow.
- **r2-5 / r4-10 (major, both).** There is no graphic layer on the hero surfaces: no splats, tags,
  stencils, drips or stickers. At r2 the terrain has none at all. At r4 they appear in gameplay
  frames only.
  - Start point: r4's `tGraffiti()` plus the lane splats. These are on the archive branch.
  - Snow, dirt berms and the kicker need a guaranteed density near the lane.

### Canyon dirt (trail_dirt_jumps, G-canyon-b)
- **r2-6 / r4-6 (major, both).** The dirt is a single orange with soft wedges and white hairlines.
  It has no hard cel band, ruts, berm lip, pebbles or grain. At r4 a dead-straight horizontal seam
  splits the purple halftone shadow from the orange, and the cyan puddles look like they float.
  Fixes:
  - A hard two-tone band that follows the terrain curvature.
  - An inked berm lip and twin narrower ruts.
  - Painted dirt grain.

### Canyon vista (canyon_vista_river)
- **r2-7 / r4-7 (major, both).**
  - The mesas are uninked soft blobs and striped slabs. They have no cliff faces, ledges or strata cracks.
  - The haze is pink.
  - The river at r4 is a flat ribbon with no banks.
  - Fix: stepped cliff silhouettes with gold tops, purple faces and vertical ink cracks, and less haze.
  - The terraced vista.bin and the crack shader from r4 are on the archive branch.
  - Shared: the crop has no sky, and the pink layered mesas on the horizon are WS1's skypano (see below).

### Sunset massif (alpenglow_massif_glacier, G-sunset-c)
- **r2-8 (major, r2).** The foreground is a flat brown dot-screened wedge. The glacier is a flat
  magenta slab. The peaks have no gold alpenglow rim.
  - r4's FRAG_GLOW put gold and orange rims on the peaks in G-sunset-c, which is the right direction.
- **r4-2 (blocker, r4).** The hero crop shows no massif: it is filled with flat orange, yellow and
  black bands.
  - The cause is an occluder or the camera placement. This may be a regression from r4's sunset
    glow or terrain changes, or from the H4 course flank walls.
  - Check that the hero camera sees the massif before any repainting.

### Chasm ice and abyss (abyss_fog, G-chasm-c)
- **r2-9 (major, r2).** Every wall is one indigo with a Voronoi ink net and an even halftone.
  The G-chasm-c left wall is big flat cyan planes.
  - Fix: vertical crack strokes of varied ink weight and a cyan rim band.
  - r3 and r4 did part of this; it is on the archive branch.
- **r4-9 (major, r4).**
  - The fog floor is a flat magenta plane with contour ink. It needs stacked scalloped cloud layers with halftone undersides.
  - The G-chasm-c left wall is still flat cyan planes.

### Shadows on long slopes
- **r2-11 / r4-11 (major in r2, minor in r4).** On the G-sunset-c slope the violet left half meets
  pale pink along a hard seam that runs into the lane.
  - Bend the seam to follow the bank crest, or blend it with a halftone ramp, and soften the violet toward lavender.
  - Check the CSM cascade split as well.
  - The G-alpine-a flat blue quad and brown box face are shared with WS4 (see below).

## Owned by other work streams

### WS4-course (props, pickups, kicker, crates)
- **r2-1 / r4-1 (blocker, both). Kicker.**
  - r2: an untextured indigo and brown two-plane primitive.
  - r4: a flat yellow plane with lilac holes and black blobs, probably the camera clipping into the
    kicker or a depth fight with the snow.
  - Needs, in this order:
    1. Frame the hero camera from outside the kicker's volume.
    2. Fix the depth fight.
    3. Give the deck a lane-yellow base, a bevelled lip with heavy ink, a cel band and a
       chevron, drip and tag decal set.
  - Note: the H4 orange banks beside the kicker may be course flank walls.
- **r2-2 / r4-3 (blocker, both). Pickups.**
  - The pickups are bare octahedra and pyramids. The canyon pyramid covers half the vista.
    Diamonds and shurikens float over the snow and the fog.
  - Replace them with a designed token, cap its screen size, and keep it out of the vista cameras.
- **r2-10 (major, r2). Abyss props.** The cyan diamond stack and the plain corner spike cones need
  to become faceted, inked ice shards.
- **r4-8 (major, r4). Crate walls.**
  - The crate walls in the canyon repeat identically, and their ink outline sits offset from the geometry.
  - Vary the decals, rotation and height, and fix the outline offset. The outline part may be WS2's.
- **r4-12 (minor, r4). Block and tree props.**
  - The G-alpine-a lime slab clips the frame edge.
  - The orange block has no bevel.
  - The sunset tree is a stack of blue cones.
- **r4-14 (minor, r4).** A cyan crystal spike sits in the desert canyon.
- **r2-12 (minor, r2).** A maroon gate post in the canyon vista. The critic marked it fixed in r3.

### WS10 (FX: spray, dust, trench)
- **r2-3 / r4-4 (blocker, both). Spray and dust.**
  - Snow spray is chains of spheres that read as eyeballs. Dirt dust is smooth balls.
  - Replace them with scalloped, ink-outlined puff cards with a cel band and halftone, plus spiky shard sprites.
- The straight lavender band behind the rider is WS10's carve trench (fx/trench.js), from r1 notes.
- **r2-13 / r4-13 (minor, both), shared.** The dotted row of tiny squares in G-chasm-c and the specks
  at the edges of G-sunset-c and in the canyon vista are not terrain. They come from the FX or course
  layers.

### WS2-light (post ink)
- **r2-13 / r4-13 (minor, both).** The horizon silhouette ink is a thin, uniform line. It needs to
  taper by depth and curvature.
  - The post ink stops at about 320 m, so the vista silhouettes may need ink from WS3 as well.

### WS1-sky
- The pink layered mesas on the canyon horizon and the big peach dome in H4 and G-sunset-c are
  WS1's skypano strips. They feed into r2-7 and r4-7.
- The canyon vista crop shows no sky (r4-7). Fixing this involves the WS1 sky and the camera framing.
