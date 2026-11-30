# WS6-canyon notes (builder memory between rounds)

## Approach
- Files: `src/render/next/biomes/canyon.js` (kit: streaming, layers, material),
  `biomes/canyon/mesh.js` (flat-faceted MeshBuilder + `bend`, convex solids via ConvexHull,
  `sprayDecal` = atlas decal grid PROJECTED onto convex solids), `biomes/canyon/props.js`
  (prop builders), `biomes/canyon/scatter.js` (deterministic 40 m chunks, layout, set pieces).
  Test: `tests/ws6-canyon.test.mjs`.
- No textures of our own: vertex colour + the shared course atlas (`course/atlas.js`).
- Draws: ONE MergedLayer ring (1 main draw) + one shadow-only ring (1 per cascade, none on low).
- Streaming: chunks [s-behind, s+ahead] (high 560 / medium 460 / low 320) via core/assets
  sliceJob, one prop per generator step.
- Corridor: nothing taller than ~1.5 m inside |u| < 20.6 except the arch; test bands:
  |u|<18.4 only > 14 m up (arch), 18.4-20 < 2 m. Track centre drifts ~0.12 m/m in x near the
  arch, so leg positions need margin (uR 32.5).

## Lighting facts
- Cel KEY (lighting/params az 105, elev 26, canyon sun on the left) = world dir about
  (-0.87, 0.44, 0.23): faces turned to the trail on the LEFT flank and faces toward the chase
  camera from the left are in shade. Faces toward +z (riders) are weakly lit.
- r3: `MeshBuilder.bend(dir, k)` used ONLY on the hero stacks (HERO_BEND, k 1.2) so their
  camera faces are lit. r2 bent everything and scored lower (not proven causal).

## Round 3 (reverted r2 8b40551 -> r1 cd8a21c, then rebuilt on top)
- Reason for revert: r2's arch at s~1205 was flat shards cropped at the frame top; its left
  wall read as stacked cubes. r1's base was cleaner. r2 code kept in my scratch only; agave +
  bend were re-ported.
- NEW ARCH (biggest change): ARCH_LOCAL 410 (s=1250, ~82 m ahead of H2), legs u -34 / +32.5,
  crown underside 33 m above track, thick 11, depth 12. `rockArch` = chunky chamfered WEDGE
  voussoirs along a squared semi-arch centre line (pow(sin, 0.42)), N ~ arc/10.5 stones,
  overlap 6%, random in/out shift. Whole silhouette sits upper-middle of H2 (crown y~25,
  feet behind the gantry signs) and frames the vanishing point; in G-canyon-b it is a
  complete inked arch. Paint: radial gradient (plum toward the opening, light toward sky),
  cream band stones at k=1 and N-2, CYAN RIM inlay strip along the outer edge of every
  front face (reads as the key art's sky-side rim; a chamfer-only cyan was invisible from
  below). Graffiti relative to the crown stone (highest centre): pink bolt on crown-left,
  cream chevrons + yellow drips on the right shoulder, cream crown + orange X on the left
  leg, yellow crown + pink arrow on the right leg; zig-zag cracks + plum grunge on others.
- `rockCol` (all rocks): gradCol + cream top planes (n.y>0.42), deep plum undersides, plum
  cast on faces turned from the key, optional lilac haze (far mesas 0.18-0.6 by distance,
  canyon hoodoos 0.12).
- `crack` = atlas ZIGZAG tinted near-black plum, long + thin (w*1.3 x w*0.2), mostly running
  down the face (short fat ones looked like bats). `grunge` = SPLAT in plum.
- Cliff modules: slabs tilted (pitch/roll +-0.11, yaw jitter 0.8) to break the grid, cracks
  on ~half the tiers, placed at 7 + size*0.95 (tilt pushed slabs into the lip band).
- `heroStack`: base rust slab, cream band slab, red slab, ochre cap, crown + orange X + drips
  + cracks + grunge; HERO at canyon local 358 (u -29, fills H2 top-left), 300, 560 (low: first
  only), agave + rocks at the foot.
- `agave` (ported from r2): blade wedges; on shoulders (3.5 left / 2.5 right per chunk, r 1.3-2.2,
  20% yucca on the left), next to 55% of trail-edge rocks, at arch feet and hero feet.

## Numbers (round 3, gate passed)
- Gated: high 63-70/200 calls, max 647k/1500k; medium 53-59/140, max 524k/700k;
  low 34-42/100, max 312k/350k. Kit ring tris (node): high ~72-79k, medium ~60k, low ~24k.
- Worst chunk (the arch chunk): ~5.6k medium, ~4.3k low (test caps 8000/6500/5000).

## Tools
- Projection helper (rebuild if lost): PerspectiveCamera(60, 1672/941) at H2 camera
  (31.214, -295.048, -1163.496) looking at T.toDeckWorld(1186, -1.5, 0) + 1 up; project
  (T.centerX(s)+u, hm.heightAt(s,u)+h, -s). H2 ground lip u=-18 leaves the frame at y~316 on
  the left: the crops cliff_vegetation [0,400,360,860] and foreground_rocks_flowers
  [0,560,420,941] (crops.json at plans/.../targets/crops.json, NOT the photoreal one) are lane
  + WS4 crates + fx dust in H2; nothing of mine can legally go there.
- compare: `npm run compare -- --target target_mtb_canyon --ours <png> --out <dir> --crops ..`

## Not mine (checked)
- Dust balls (fx/), striped cone in G-c and blue mound (WS4 course), trail plane + horizon
  wall (WS3), crystal spires at the vanishing point / G-c (WS7 chasm kit at s>=1680), gantry.

## Tried / did not work
- r1: arch straight across at 21-22 m clearance (red roof over the gantry); r2: arch at
  s~1205 (lintel cut by the frame top, shards). Arch must be >= ~80 m ahead of H2.
- Chamfer-only cyan rim: too thin seen from below.

## Next
- Left arch leg is hidden behind the yellow sign / left gantry pillar in H2; try uL -40.
- Left flank modules in G-a/G-c are mostly plum shade; maybe a mild bend (0.4) on left props.
- Far buttes: check visibility; a lilac silhouette layer beyond WS3's wall may help r2-7.
- Water tower / fence: not reviewed this round.
