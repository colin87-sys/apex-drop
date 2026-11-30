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

## Budget (round 1 end, gated)
- high: H1 65/200 733k, G-a 75/200 910k, G-b 70 919k, G-c 72 766k. scenery G-a ~210k tris.
- medium: 52..62/140, 494k..534k/700k. low: 37..44/100, 312k..322k/350k (low is the tight one).
- Programs reported 85-100 per shot; the gate does not fail on that (not added by much by the kit:
  lit, lit instanced, basic glow + depth variants).

## Tried / learned
- First version had near trees to d 64 at LOD0 in one merged layer with the set pieces: 290k verts on
  high (overflowed 260k cap -> holes) and ~214k scenery tris on medium (over 700k total). Fixed by
  NEAR_D 50, set pieces in their own layer (no cast on medium), LOD1 near trees on medium/low.
- Lodge first at ls 726 / u -47 was small and hidden behind the gantry in H1; ls 709 / u -51 reads
  like the target's top-left lodge.
- Lift towers at 11 m were invisible in H1; 15.5 m + chairs at 1.3x scale read in H1 / G-alpine-c.
- Far groves were too sparse (cell grew 0.052*d); cell = 6.2 + 0.03*d, steep limit 1.7 past d 90,
  out to d 480 -> forested valley walls in G-alpine-a/b.
- The trees_rocks crop (440..700 x 60..340) is mostly WS1 sky/mountain in our chase framing: a tower or
  pine would need to be ~30 m tall within the corridor to land there. Hero pines reach its bottom edge.
- Node-measured slice steps are 2-15 ms (GC/JIT noise); lodge build was 35 ms in one step before it was
  made a generator. Check in browser with tools/visual/load.mjs next round.

## Next (ideas, highest value first)
1. Read the critic's defects first. Likely: trees_rocks crop emptiness, lift/chairs too small, snow
   drifts barely visible, no tags on trees at range, far LOD2 trees maybe too spiky/small.
2. Browser jobStats check (load.mjs) — make sure no alpine step > 8 ms; split chunk commit further
   (MergedLayer.add of ~20k verts) if needed.
3. Richer lodge: stone plinth rarely visible (behind WS4 walls); more snow chunks on roof edges, more
   icicles / drips, a second chimney, people/umbrella colour pop. Chalet variants.
4. Pine look: maybe a lit-side gradient colour, stronger saw-tooth, bigger snow clumps (kit sheet).
5. Drifts with spray stripes (pink) and berms along the flanks; tagged drifts like the kit sheet.
6. Snowcat near the lodge is at ls 764 u -55 (not seen in shots); move into a G shot view.
7. Chairs could move in the vertex shader instead of CPU matrices (cheap already: ~60 matrices/frame).
