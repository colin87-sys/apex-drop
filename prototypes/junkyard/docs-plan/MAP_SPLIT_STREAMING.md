# Peak Park on its own, Maple & Petrov together, and streaming (plan, 9 Dec 2026)

Built on PR 231 (rideability), which carries PR 230 (visual pass 2). Measured with `tools/threelines/memory.mjs`: the production build in headless
Chromium as an iPhone 13 (390 x 844, scale 3). Headless Chromium draws on the CPU and runs on a laptop CPU, so load times compare builds; they are
not an iPhone's times. Memory is what the page holds.

## 1. What the game already does

| Technique | Today |
|---|---|
| Terrain streaming and detail levels | Yes. The snow is a tile tree: 256 m blocks built at load, 128 m blocks built behind the title, 64 m tiles streamed around the rider (at most 40 kept), each block picking its level by distance. Tiles are built in a worker and their arrays dropped after upload. |
| Tree detail levels | Yes (full tree to 45 m, low tree to 220 m, a card beyond), for the instanced forests. |
| Scenery culling | Partly. Three Lines' scenery (the dressing, the houses, rail bodies, paint, markers) is merged per 160 m cell; a cell past 320 m is hidden. But every cell is built at load and kept, on the GPU and again as a JavaScript copy, all ride long. |
| Lazy loading of maps | Yes per map: only the chosen map's data is downloaded and decoded. Inside a map, nothing is lazy. |
| Collider streaming | No. Every collider is built at load (and that is fine: see 3.3). |

## 2. Where the memory goes today (Three Lines, all three lines)

| | Three Lines | Glacier (for scale) |
|---|---|---|
| Time to the first playable frame | 6.0 s | 4.1 s |
| Downloaded | 20.8 MB | 11.5 MB |
| Page process memory (renderer) | 758 MB | 383 MB |
| of which the snow worker | about 180 MB | |
| JavaScript arrays | 325 MB | 87 MB |
| GPU geometry | 230 MB | 42 MB |
| Textures | 8 MB | 0 |

Scenery meshes are 204 MB of the 230 MB on the GPU (123 MB the meshes, 81 MB their ink-outline copies), and the same 204 MB again as JavaScript
copies. Peak Park is about half of it: two Tibetan houses alone are 152,000 triangles. The snow is only 10 MB. The snow worker builds the whole
map a second time (colliders, scenery, guidance) to read the snow height, about 180 MB.

## 3. The plan

### 3.1 Two maps

| Menu entry | Map id | Lines | Start | Ground kept |
|---|---|---|---|---|
| PEAK PARK | `peakpark` | Peak Park | Peak Park's start on the hub rim, facing down the line; the lift brings you back there | x -1562 to 300, z -1371 to 120 (2.9 M samples, was 4.3 M) |
| MAPLE & PETROV | `maplepetrov` | Maple Acres, Petrov | the hub, as now (the sign with two panels, two exit arches) | x -250 to 548, z -150 to 566 (0.6 M samples) |

THREE LINES leaves the menu but stays reachable by link (`?map=threelines`) for the tools, the tests and side-by-side checks. Each new map has its own
progress and best times. Each map downloads only its own data: a tool (`tools/threelines/split.mjs`) cuts the Three Lines data into per-map files
(heightfield crop on the same sample grid, the line's features, meshes, dressing and scenery), and a test fails if the cut files are stale.

Riding stays identical: same samples, same triangles per cell, same colliders. The checks that keep one line's scenery off another line's guide keep
reading all three guides, so no collider appears or disappears. Verified by comparing the split maps against Three Lines collider by collider and
height by height, and by the bot rides.

### 3.2 Streaming the scenery (the big one)

- Unit: the existing 160 m scenery cell (draw calls unchanged). A cell is a recipe (which dressing meshes, feature triangles and markers go in it),
  kept in memory; its meshes are built from the recipe when needed and thrown away when not.
- Load: a cell whose box is within 440 m of the rider (scenery is drawn to 320 m today, so 120 m ahead, about 4 s at 30 m/s). The reference point
  leads the rider by 2 s of travel, so the cells ahead come first. Unload past 560 m (120 m of slack, so a rider on the edge does not reload).
- Ink outlines fade to nothing by 70 m, so a cell's outline copy is built within 150 m and dropped past 250 m.
- Building is sliced: at most 3 ms a frame (5 ms when the last frame had room), the same budget as the snow tiles; a big cell is cut into pieces of
  at most 120,000 vertices and one new piece is shown a frame. The outline-normal pass gets a numeric hash instead of string keys (same result,
  about 10 times faster).
- After upload the JavaScript copy is dropped (the recipe rebuilds it), as the snow tiles already do.
- At load, the cells around the start are built behind the loading screen, so the first frame looks as today.

Estimate (from the cell sizes along each guide): Peak Park's scenery on the GPU from about 110 MB (all of it) to 60 MB on average and about 110 MB
at worst near the houses; Maple & Petrov is compact (most of it within 440 m of the hub), so its saving comes from the split and the outlines. The
JavaScript copies (about 200 MB today) go on both maps.

### 3.3 What is not streamed, and why

- Colliders (features, rails, roofs, solids, posts): kept whole. They are what the rider touches; streaming them is how collider gaps happen, and
  after the split each map holds about half of today's.
- Snow: already streamed; unchanged.
- Textures: 8 MB (sky, signs); nothing to gain.

### 3.4 The snow worker

The worker loads only what the snow needs (the heightfield, the ride meshes and the feature footprints), not the scenery, guidance and respawns.
Guarded by a test that the worker's tiles are byte-identical to the main thread's. Expected: most of its 180 MB.

## 4. Risks

| Risk | Mitigation |
|---|---|
| Hitches on phones when a big cell builds (the houses' cell took 150 ms in one go on a laptop) | Sliced building and pieces, one upload a frame, the lead point; measured with the CPU slowed 4x |
| A rider faster than the streaming | Load radius 120 m past the draw distance; a late cell just appears late, beyond 320 m; nothing waits on it |
| Collider gaps | Colliders are not streamed |
| The hub joining the lines | Both maps keep the hub pad. On Maple & Petrov, Peak Park's exit leads to the map's edge (closed 12 m inside it, as every edge) and its arch and sign panel go |
| Shader compile hitches | Streamed meshes share the two materials compiled at load |
| Split data going stale when Three Lines data changes | The split tool records the source hashes; a test fails when they differ |
| Conflicts with the surface-texture and Tripo backdrop threads | This work touches map selection, the Three Lines layout and data, the scenery builder and the props loop in lookScene.js; not the snow shader, the sky or the backdrop. look.js gets two profile keys only |

## 5. Order of work

1. The two maps and the menu (data cut, filtered build, spawns, hub sign), with the identical-riding checks.
2. Scenery streaming and dropping the JavaScript copies.
3. The snow worker diet.
4. Measure both maps at iPhone size (also with the CPU slowed 4x), publish both as tap-to-play builds.
