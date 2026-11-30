# WS5-alpine (snowpark scenery kit) — builder notes

## Where things are
- `src/render/next/biomes/alpine.js` — entry, `createKit(ctx)` -> `AlpineKit`.
- `biomes/alpine/kit.js` — runtime: streaming, layers, instanced pools, chair animation, per-tier table `TIER`.
- `biomes/alpine/scatter.js` — pure layout + deterministic scatter (node-testable). Set-piece positions
  (LODGE, CHALETS, LIFTS, SNOWCATS, HERO_PINES) in local s / u. `scatterAlpineGen` is a generator for sliceJob.
- `biomes/alpine/geo.js` — cached flat-shaded vertex-coloured geometry: pines (3 variants x LOD0/1/2),
  rocks (faces turned up = snow), drifts (smooth), chairs. `Soup` = tiny triangle-soup builder.
- `biomes/alpine/props.js` — writes scatter records into a Part (trees, rocks, drifts, poles+fence) + tags.
- `biomes/alpine/setpieces.js` — lodge/chalet, lift (towers, stations, sagging cables, chair path), snowcat.
  All are generators (yield between sections) so sliceJob steps stay short.
- `biomes/alpine/range.js` (r2) — massifGeo: vista-dressing mountains / forested hills (union of pyramid
  wedges on a polar grid, flat shaded, snow line + gold strata + pine cones). Layout RANGE in scatter.js.
- `tools/envgen/alpine-probe.mjs` (tint a named mesh red / hide top-level children in a staged shot) and
  `alpine-cam.mjs` (dump staged camera poses to JSON, for projecting candidate positions in node).
- `tests/ws5-alpine.test.mjs` — determinism, corridor clearance, geometry tri caps, draws/tris per tier.

## Approach (round 1)
- Reuse WS4 machinery: `course/Part`, `course/shapes` (bevelBox, cyl, cone...), `course/decals` +
  `course/atlas` (crown / X / chevron / drips / wildstyle / stickers), `course/layer.js` MergedLayer.
  No new textures. Kit material = MeshStandard vertexColors + course atlas map + alphaTest, made via
  makeMaterial so toon cel / indigo halftone / rim / CSM / aerial come from the shared hooks.
- Draws: near (merged chunks, casts on high+medium), pieces (merged set pieces, casts on high only),
  glow (unlit windows / lamps / pole caps), pineMid (instanced LOD1), pineFar (instanced LOD2),
  chairs (instanced, CPU matrices). Low: no chairs, nothing casts -> 5 draws.
  Measured scenery: high 5-6 main + 6 shadow; medium 5-6 + 2; low 5-6 + 0 (budget report, see below).
- Streaming: alpine instance per 4-biome cycle (local s 0..840). Scatter job per instance; near props
  bucketed in 30 m chunks inside [cam-50, cam+near]; set pieces load `marks` m ahead (1150/760/430).
  Flank trees (d < NEAR_D=50) are LOD0 in built chunks, instanced LOD1 in gaps / beyond; groves
  (d >= 50, up to d 480 on the valley walls) are LOD1 to `mid`, LOD2 to `far`.
  MultiBand concatenates index ranges from several sorted stores into one InstancedMesh.
  A chunk that does not fit the merged layer stays "unbuilt" so the mid pool draws its trees.
- Clearance: every prop |u| >= 20.9 (lip 18.3 + 2.6). WS4 flank walls stand at |u| 17.4..20.
  Left flank avoids the WS3 stream gully (streamD, copied from terrain/heights.js).
- H1 framing: lodge at ls 709, u -51 (front + uphill gable end carry tags: crown, wildstyle, chevrons,
  drips, zig-zag, sticker; glowing windows; deck with umbrellas + pink star banner; snow roof + icicles).
  Lift 0 runs u -33..-38.5 from ls 684 to 839 (tower right of the WS4 gantry pillar is visible);
  4 slim hero pines between the left wall and the stream (HERO_PINES).

## Round 2 (critic r1: 5.2; fixFirst r1-1 vista triangle, r1-3 snow surface, r1-8 walls)
- Found with the probe: the flat blue triangle (right of H1/G-c) and the peach "dunes" are the WS3 VISTA
  mesh (vista:alpine, camera-relative, ring starts at r 900 m), not terrain or kit. Not my file, so I
  dress in front of it instead: `alpine:range` layer (+1 draw high/medium, no shadow), 13 peaks + 5
  hills at local s 950..1500, |u| 175..600, base on the deep canyon floor (-300..-680), 230..660 m tall.
  Must stay < ~880 m from the camera to beat the vista depth. Own material (rangeMat) with the vista's
  trick: aerial haze sees it at 0.5x distance. Hidden unless transition.farId === 'alpine', sinks with
  farVis (like the vista), and rises 700 m from below while the camera goes local s 150 -> 380 (else
  the right spires poke through the vista hills in G-alpine-a). Low tier: range goes into the
  set-piece layer (5 draws kept), dropped for good once farId leaves alpine.
- Course clearance: every massif's footprint (1.2 R) >= 38 m from the centreline (tested). That rule
  limits the right side: the H1 triangle sits straight over the course into the canyon, so only its
  lower part gets covered (spires at u 200..280). Still visible in H1 x 1000-1300.
- Lift 0 relaid for H1: station at ls 598 (behind G-c / H1 cams), towers 655 / 712 (hero, 26.5 m) /
  762 / 810, end station 839; tower height 24. Chairs 1.6x, orange wood bench + dark frame (target).
  Towers: dark painted column, A-frame head, heavy crossarm, 4-sheave trains, crown + drips + chevrons.
- Lodge: crown 5.8 x 4.6 m on the uphill end + front, pink drips/zigzag, white wildstyle; fat eave snow
  roll with icosa lumps on the slope; dense long icicles.
- Snow berms (r1-3 partial): lumpy drift chain every 5.5-9 m at d 3.9-5.3 on both flanks, 2.9-4.2 m
  tall so they heap over the WS4 wall tops (walls 3-4.4 m).
- Pines (r1-12): LOD0 snow-load clumps on bough tips; mid/far instances get width/height jitter and a
  depth fade toward blue-violet + teal/indigo hue jitter via instanceColor.

## Budget (round 2 end, gated)
- high: H1 67/200 833k, G-a 76 999k, G-b 72 1029k, G-c 74 874k.
- medium: 54..63/140, 530k..561k/700k. low: 38..44/100, 322k..334k/350k (low is the tight one).
- Kit draws: high/medium 7 main (near, pieces, glow, mid, far, chairs, range) + casts; low 5.
- `npm test`: ws6-canyon "sliced build steps are small" is timing-flaky under the parallel suite
  (12 ms warm step once; passes alone and on rerun). Not my test.

## Tried / learned
- Round 1: near trees to d 64 at LOD0 overflowed the 260k merged cap; NEAR_D 50 + set pieces in their
  own layer fixed it. Lodge at ls 709 / u -51 frames H1. trees_rocks crop needs ~25 m tall things in
  the corridor's left sky: now the hero lift tower + chairs land there.
- Range r2: per-face random rock colours looked like a low-poly gem; strata by height bands + fewer
  spokes (NA 4) + almost no radial wobble gives bigger planes. Giant left massifs dominated H1 (the H1
  camera pitches down ~14 deg, so anything 10 deg above the horizon lands at the top of frame) ->
  lowered left peaks to 230..380 m. Hills placed low are hidden behind the lodge/walls in G-c.
- Right-side massifs mostly show their shadow side (sun is upper right, behind them): they read as
  pale lavender spires. Can't change the sun; a lit face toward camera would need the ridge layout
  turned so a big face points south-east.

## Next (ideas, highest value first)
1. Read the critic. If the vista triangle still costs us, ask the lead to route r1-1/r1-2 to WS3
   (vista colours / near-hill forms are theirs), or add a forested foothill band nearer the course end.
2. Right spires: wider shoulders (sub-peaks) so they read as massifs, not needles.
3. Hill forest cones are hidden in G-c; move a forested foothill where it is seen (G-b centre?).
4. Browser jobStats check (load.mjs) for the range slice steps (one massif per step, ~1.6k tris).
5. Drifts: spray stripes (pink) / tagged drifts like the kit sheet; berm ink reads only at the silhouette.
6. Snowcat near the lodge is at ls 764 u -55 (not seen in shots); move into a G shot view.
