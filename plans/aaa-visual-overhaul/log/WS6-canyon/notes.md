# WS6-canyon notes (builder memory between rounds)

## Approach (round 1)
- Files: `src/render/next/biomes/canyon.js` (kit: streaming, layers, material),
  `biomes/canyon/mesh.js` (flat-faceted MeshBuilder, convex solids via three's ConvexHull,
  `sprayDecal` = decal grid PROJECTED onto convex solids along a spray direction, wraps facets),
  `biomes/canyon/props.js` (prop builders), `biomes/canyon/scatter.js` (deterministic 40 m
  chunks, layout, set pieces). Test: `tests/ws6-canyon.test.mjs`.
- No textures of our own: vertex colour (painted gradient light top -> deep foot, lighter
  up-facing facets, per-facet value jitter, hard tier bands) + the shared course graffiti atlas
  (`course/atlas.js`, cells CROWN/XMARK/STAR/ARROW/BOLT/CHEVRON2/DRIPS/SPLAT/WILD/stickers).
  Toon cel, plum halftone shade, rim, ink all come free from the shared pipeline.
- Draws: ONE `course/layer.js` MergedLayer ring for the whole kit (1 main draw) + one
  shadow-only ring (SHADOW_ONLY_LAYER, 1 draw per cascade: high 3, medium 2, low 0).
  Material: makeMaterial('standard', vertexColors, map = course atlas, alphaTest 0.5).
- Streaming: chunks [s-behind, s+ahead] (high 560 ahead / medium 460 / low 320), built by a
  core/assets sliceJob, one prop per generator step (warm worst step ~1.3 ms in node).
  setTerrain() starts building around `-ctx.camera.position.z` so shot staging's settle()
  includes the kit (the kit module loads during whenReady, before any update()).
- Placement uses WS3's `HeightModel` (own instance) so props sit on the drawn flanks.
  Corridor rule: nothing taller than ~1.5 m inside |u| < 20.6 (MIN_U); flowers from 19.5;
  WS4 crates at 17.4, gantry pillars at 19.2. The test checks every vertex (only the arch
  lintel may cross |u| < 18.4, and only > 14 m up).
- Layout: left = red-rock wall: trail-edge rocks, flowers, shrubs, cacti, tagged boulders
  (rust/ochre/plum), banded cliff modules (irregular chamfered slabs, cream band tier, tags,
  drips), hoodoo spires. Right = shoulder only low props (rocks, shrubs, cacti, flowers,
  ranch fence with stickers near the rim), hoodoos rising from the canyon floor below the
  rim (tops 10-35 m under the edge), banded mesas across the river. View into the drop open.
- Set pieces: rock arch at canyon local 372 (s=1212 first cycle) set DIAGONALLY
  (right leg at s-6 / u=+25.8, left leg s+10 / u=-28.2, lintel crown underside 22 m above
  the track), 5 voussoir blocks + stacked prism legs; pink bolt, cream chevrons, yellow drips
  on the lintel; crown + star on the left leg, crown + arrow on the right leg. Hero tagged
  rock stacks at arch-34 and arch-62 on the left. Water towers at local 192 (left) and 702
  (right, u=25.4; G-canyon-c sees it) with pink crown + cyan splat.
- Lighting facts that drive design: cel KEY comes from behind-left (lighting/params KEY
  az 105, elev 26), NOT from the visible sun. So left-flank faces turned to the trail are in
  shade -> their tags face (0.5, 0.2, 0.84) (toward riders); right-flank tags face the trail.
  Arch was turned so its front faces the key (lit). Big props on the left cast long shadows
  over the trail and killed the sunlit orange trail -> only small props (boulders > 1.5 m,
  one fence segment per run, towers) cast; blocks, spires, arch do NOT cast.

## Numbers (round 1, budget gate passed)
- Scenery category: high 1 main + 3 shadow, ~52k tris; medium 1 + 2, ~42k; low 1 + 0, ~15k.
- Whole canyon (21 chunks) high ~75k tris; worst chunk ~5.1k tris / 13.5k verts.
- Gated totals after kit (final r1): high 57-63/200 calls, max 586k; medium 47-53/140,
  max 495k/700k; low 31-37/100, max 303k/350k. Baseline before kit: high 53-59, medium
  44-50, low 30-36 calls.

## Tried / did not work
- Arch spanning straight across at s=1222/1212 with 21 m clearance and thick 9 m blocks:
  from H2 it read as a giant red roof over the WS4 gantry; lintel shadow put the whole
  foreground in plum shade. Slimmer lintel (5.6 m), 22 m crown, diagonal + no shadow is
  better but in H2 the lintel still fills the top band and the legs hide behind WS4's gantry
  pillars / crates. H2's composition is dominated by the fork gantry at s=1194.
- Arch before the gantry (s~1185) is impossible: at 20-25 m the lintel is above the frame
  and the legs are off-screen.

## Next (round 2 ideas)
- Read the critic's defects first. Likely: arch still reads as a slab -> add a visible
  opening/underside (plum halftone underside, more curvature, legs visible above crates),
  cream band across the left leg like the target; consider halftone-friendly colour split.
- Cliff modules: more strata lines (thin cream / plum bands), crack ink grooves, lighter
  top planes; more spires/mesas silhouettes on the left skyline (target has mesa tops).
- Shrubs read as small lime scraps on the plum wall; bigger, spikier, darker olive base.
- Tags in shade on left-flank props are darkened by the toon shade; consider a small own
  hook (like course 'courseShade') to keep decal paint saturated in shade.
- Medium has ~210k tris headroom, low ~50k: room for denser trail-edge dressing.
- Temporal: chunks pop in at 560 m ahead (high); check T-canyon for popping.
