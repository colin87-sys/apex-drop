# Park v2: changes against the plan

`docs-plan/PLAN-v2.md` is the plan. This file lists every place where the build differs from it: changed
numbers (old value, new value, why), readings of an ambiguous sentence, and interim measures that a later
step removes. Newest step last.

## Step 1. Mountain data and height function

### Numbers and shapes

| What | Plan | Built | Why |
| --- | --- | --- | --- |
| Valley k between its ranges | "Blend k linearly" | Smoothstep between the same keys (`GROUND.VALLEY`) | A linear blend of k puts a crease in the slope at both ends of every blend (dk/dpz jumps), which the "slope continuous" test catches. The values at the keys are unchanged. |
| Valley k after the plunge | "0.003 from 1,860 to 2,229, 0.0008 after" | 0.003 at 2,229, blended to 0.0008 at 2,289 | The plan gives no blend length here. 2,289 is the next limit key and the start of the finish plaza. |
| Flank height F(pz) | Linear between keys | Smoothstep between the same keys | Same reason as the valley. |
| Flank start | `F (1 - exp(-d/90))` from the edge | The same times `smooth01(d / 8)` (`GROUND.FLANK_EASE` 8) | The plain formula starts with slope F/90 right at the edge (up to 1.0), a crease where the rider's clamp edge is. Easing it in over 8 m keeps the slope continuous; beyond 8 m it is the plan's formula. |
| Limits | "Linear between these keys" | The same keys joined like the lanes (straight between 3 m shoulders, rounded at the keys) | A corner in the edge outline is a corner in the edge-bank slope. Between shoulders the edge is exactly the linear one. `index.js` filters trees with the plain linear edge (3 m margin). |
| Ridge distance | `h(s) x cos^2` of the distance from the line | The distance is a Gaussian-smoothed distance to the curve (sigma 3 m): exact along straight runs, rounded where the nearest point jumps across a bend | Plain nearest distance has a crease on the inside of every bend (the Luge, the spur ends): slope breaks of up to 0.93 per 1 cm in the continuity test. With the smoothed distance there are none. Ridge centre lines are centripetal Catmull-Rom curves through the plan's points. |
| Pad downhill edge | "sharp" | Sharp (a step), listed as the only allowed slope break | As planned. |
| HAUL-ROAD | pad, h -1.0 | Levelled to profile + lateral at the centre of its uphill edge (px 0, pz 402), lowered 1 m, 2 m rims on the sides and the uphill edge | "Levelled to the base height at its uphill edge" read as the centre of that edge. |
| Rolling noise (+-0.8 m at 55 m) | Everywhere, weighted by feature distance 10 to 30 m | The same, plus faded out of the Scrap Garden rectangle over 20 m | Today's park must stay today's snow; the open snow beside the Garden's features is more than 10 m from them in places. |
| The two old noise layers | As today | Sampled at pz - 1,634 | So the Garden gets today's noise exactly. |
| Feature distance field | 2 m grid | 2 m grid over the mountain plus a 1 m grid over the Garden (px -74 to 74, pz 1,600 to 1,860) | The 3 m noise clearance in the Garden needs today's 1 m grid to reproduce today's snow within 2 cm. |
| Start pad distance | (not stated) | The summit pad S0 and the Garden deck GD measure distance as the larger of the two axis gaps (`cheb`) | Today's start pad did; with a round distance the deck's corners differ by 2.6 cm. |
| Garden deck valley | "0.0016 from 1,634 ... so the Garden is unchanged" | k blends from 0.0004 at 1,600 to 0.0016 at 1,634, so the deck (pz 1,620 to 1,634) sits in the blend | Planned, but it means the deck's sides (px 12) are up to 6 cm lower than today's and the Garden's outer banks at pz 1,620 differ by up to 1.9 m. The Garden test takes this planned difference out explicitly; it is zero from pz 1,634 on. |
| Garden bottom corners | Unchanged | Up to 3.5 cm different at px +-58, pz 1,824 to 1,829 | The rounded limits turn in toward The Edge 3 m before pz 1,829. No feature is there. |
| Today's start pad | S0 | `GD`, the Garden deck (px -12 to 12, pz 1,620 to 1,634) | S0 is the summit pad now. |
| Tow ropes | (not stated) | T1/T2 run from the bottom turn (+-50, 1,826) to the deck (+-22, 1,626), 227 m | The bottom turn sits above The Edge instead of in the old berm; the path is today's otherwise. |

### Scrap Garden carry-over

- **Start wall.** The plan removes `WALL_START` and puts two upright containers at (-32, 1,616) and (32, 1,616).
  The wall's four graffiti pieces (YARD DOGS, POW, FROST, ICE) now go on the containers' broad faces:
  `WALL_WORDS.GATE` in `src/render/props/decals.js`. This keeps "the 14 graffiti pieces kept".
- **Trees.** Today's scatter moved with the Garden, less any tree within 3 m inside the new limits.
- **Berm.** There is no berm. The tests that used the berm now check The Edge knot. "Idle through the Garden"
  ends by riding out over The Edge instead of being turned by the berm. Laps (`gardenCentreLap`,
  `gardenLeftLap`, `gardenRightLap`) are a Garden line plus the nearer tow gate at pz 1,826.
- **Autopilot.** A named line now runs on past its last point (it used to circle the last point). Point
  arrays and the `...Lap` lines still steer for their last point. The tow-gate and berm hand-off is gone.

### Physics fixes needed by the slanted edges (before step 2)

| What | Before | Now | Trace |
| --- | --- | --- | --- |
| Quarter-pipe launch speed | `hypot(along, QP_RETURN)` | `max(RIDE.SPEED_MIN, ...)` | Ten-minute soak: riding uphill into Q2 launched at 2.9 m/s. |
| Air hit on a slanted edge | Across speed set to 0 | Velocity projected onto the edge tangent, floor `RIDE.SPEED_MIN` | Tricks soak: an air hit on the funnel edge above the Garden left 1.54 m/s. |
| Edge clamp on the ground | Heading set to straight downhill | Heading set along the edge (or along it uphill when moving uphill) | The funnel edges are not parallel to pz. |

### Interim measures (removed by later steps)

- **Rendering stays over the Garden** until the streaming tiles of step 3. The fine snow grid, the one-time
  shadow box, the track map (`TRACK.PZ0`), the sky centre and the props' regions are today's, moved by
  pz +1,634 and y -419.58. The skirt reaches 380 m, so the summit is not drawn yet (`summit.png` in the
  step 1 shots shows that).
- **The game starts on the Garden deck** (`GARDEN_SPAWN`) and the title ride laps the three Garden lines
  until the main line exists (step 4). `?line=centre|left|right` still works.
- **The debug map** (`?view=map`) shows the Garden only. `tools/map.mjs` draws the whole mountain.
- `PLAN-v2.md` line 3 (a link to the shared plan document) is replaced with a plain sentence in the repo copy.

## Step 2. Physics v2

Built: the speed rule of section 6 with surfaces and FLOW, the run-in governor (zones from every kicker with a
`v`), take-off gap 0.001 m, the fall-line turn, the line guide, `MAGNET_RANGE` max(28 m, 2 s), the kicker gold
zone max(3 m, 0.30 s x v), `HOP_ON_RANGE` max(5 m, 0.4 s), rail `friction`, `GRIND.SPEED_MAX` 26,
`TURN_SCALE_MIN` 0.35, `SPEED_MAX` 36, the predictor at 6 s, the slow push, and today's rule inside the Garden.
`LINES.main` is in `layout/index.js` (section 5), so the line guide has the main line to follow.

### Changed numbers

| Constant | Plan | Built | Trace |
| --- | --- | --- | --- |
| Powder drag | D x 2 | D x 3 (F 1.5 m/s^2 as planned) | The plan says powder "takes 85 km/h down to 40 in 50 m". On 5 degrees D x 2 gives 50 km/h after 50 m; D x 3 gives 39. With D x 2 the bare-lane rider left The Crossroads at 43 km/h (table 37); with D x 3, 33. |
| `SURFACES` | Powder and fast only as listed | Added powder over px -50 to 50, pz 2,250 to 2,289 (the last 39 m of the out-run) | The table's 60 km/h at the finish arch. On the bare out-run the rider reached the arch at 85 km/h: from 100 km/h at pz 2,229, an 8 degree slope with the plan's drag cannot shed 40 km/h in 60 m. With this strip the arch is 60 km/h and the plaza beyond it stays groomed. |

### Readings and additions

- **The speed table on the bare lane.** The step 2 test checks every row the bare lane decides: the summit,
  the Windlip lip, between the Sisters, leaving The Crossroads, the Blocktown benches, the Proving Line rails,
  after The Step-Up, the Garden, the foot of The Plunge, the finish arch. The rows at a kicker's lip (the
  Sisters, the roof kicker, the Fork Table, the Kings, the Last Send) and the run-in after the Big Fin are set
  by those kickers' governors, which arrive with the kickers in step 4; `tests/lines.test.mjs` checks them
  there. On the bare lane those rows read: Sisters 78, 86, 89 km/h (table 79, 82, 81), roof kicker 50 (51),
  Fork Table 52 (62), after the Big Fin 77 (85), Kings 68, 66, 65 (81), Last Send lip 111 (104).
- **Settling speeds.** By the plan's own constants a 24 degree slope settles at 27.4 m/s, not 26; 12 and 30
  degrees match. The test allows 1.5 m/s, as the speed table does.
- **The Garden keeps today's steering and look-ahead.** No fall-line turn and no line guide inside the Garden
  rectangle (the plan only says "zero inside the Garden" for the fall-line turn; the guide would steer the
  Garden's tuned idle lines off their features). The autopilot looks 0.6 s ahead at mountain speeds and keeps
  today's 10 m inside the Garden.
- **Starting on a slope.** A rider spawned or respawned outside the Garden starts with the ground's vertical
  speed, so a respawn on a steep face rides on instead of taking off at once (with the 1 mm take-off gap any
  slope steeper than a few degrees did). Inside the Garden it starts with none, as today.
- **The slow push** pushes along the rider's heading (which the line guide is already turning toward the
  nearest line). Note that the RIDE speed is still clamped at `SPEED_MIN` 6 m/s, so on the snow the push only
  matters for a rider slowed in the air or on a wall.
- **Garden gaps, 20 of 20.** The rail gaps already run 20 of 20 in `rails.test.mjs`; `speed.test.mjs` adds the
  container hop, the bus gap and the threaded hoop, 20 runs each with a spread of line, speed and tap timing.
- **Deferred to their steps** (section 6 rows that belong to later steps in section 8): quarter `up` and
  `ret: 'mirror'`, the pipe weave and `shape: 'wall'` (step 6); the camera rows, the trick scale with air time
  and `BIG_AIR_PER_S` (step 8).

## Corrections from the dense video pass (`V2-CORRECTIONS.md`)

`V2-CORRECTIONS.md` (rows C01 to C60, N01 to N08, conflicts O1 to O12) arrived during step 3. Its recommended
values are the plan's numbers from then on. Steps 1 and 2 were built on the old numbers and are re-tuned here
(layout data and constants only); the rows that belong to later steps are applied there and listed under them.

### Applied to steps 1 and 2

| Row | What | Old | New |
| --- | --- | --- | --- |
| C06 | Cornice knot, lanes `main` and `ridge` | `150:-49.63` | `156:-55.02` (cornice 30 m at 42 degrees, first pitch 59 m at 24). Zone 1 now ends at 156 (zone table, ridge powder rect) |
| C08 | Blocktown steps | `572:-204.14`, `692:-218.23` | `572:-203.15`, `692:-217.28` (18 degrees) |
| C09 | Step-Up rise | `1542:-404.93`, `1550:-404.93` | `1542:-403.00`, `1550:-403.00` (7 m) |
| C10 | Kings cells | knots 1160 to 1468 | `1156 1196 1250 1262 1308 1362 1374 1420 1474 1486` as listed (lips 1182, 1294, 1406) |
| C11 | The Plunge | one 33 degree face | `1895:-481.00`, `1945:-513.50` (36, 33, 29.8 degrees) |
| C12 | Compression, flat, landing | `2035 2065 2099` | `2017:-543.60`, `2101:-543.60`, `2181:-595.55` |
| C13, C33 | Trough lane (pipe) | `1110:-297.60`, `1160:-304.62` | `972:-258.96`, `1152:-307.80` |
| C14 | RO7 roller | H 3.0 | H 5.0 (the block is step 6) |
| C15 | SUMP bowl | r 9, depth 2.6 | r 5, depth 1.8 |
| C44 | `fast` surface | pz 1,845 to 2,065 | 1,845 to 2,037 |
| C55 | Crossroads powder | starts 440 | starts 436 |
| C45 | `RIDE.FLOOR` | 11 | 9. Spawns and respawns outside the Garden still start at 11 m/s (`RIDE.SPAWN_SPEED`, "spawn at 40 is fine") |
| C46 | Run-in governor | gain 1.5, both ways, from 25 m before the run-up | gain 1.5 under H 6, `GOV_TALL` 3.0 at H 6 and over; only pushes on ramps taller than 6 m; from 25 m before the ramp foot (`kickerSpan().z0`, which is the foot); a kicker may set `gov`, `oneSided`, `govBefore` |
| C47 | `RIDE.SPEED_MAX` | 36 | 38 |
| C50, C52 | `LINES.main` and respawns | `[6,678] [6,694]`, `[0,759]`, `[8,955] [8,978]`, Kings `1288 1394`, tail `2065`; respawns `(-85,1150) (0,1262) (0,1368) (0,1480)` | `[6,676] [6,696]`, `[0,755]`, `[8,966] [8,989]`, Kings `1294 1406`, tail `2077`; `(-85,1172) (0,1275) (0,1387) (0,1497)` |
| C04 | Run length test | none | `mountain.test.mjs`: path of the main lane from pz 0 to the arch 2,350 to 2,500 m. Measured 2,447 m (the knot polyline is 2,418; the test samples the ground, with rollers and noise) |
| 2i | Speed table in `speed.test.mjs` | plan rows | corrected rows (see below) |

### Changed or rejected, with the trace

| Row | Recommended | Built | Why |
| --- | --- | --- | --- |
| N02 | Powder over Sister One's landing (-14 to 14, 245 to 285) | Left out | C05's first fallback. With it the bare-lane rider reached pz 2,339 at 152.5 s (over the 150 s limit of the step 2 test); without it 149.8 s. The bare lane is slower than the corrections' 138.6 s centre-line figure: the rider leaves the ground at every convex knot (the cornice, the Sisters' landings, the Kings' decks, The Edge) and lands at its horizontal speed, and the line guide carves through Blocktown and The Fork. Revisit at step 4 when the kickers carry the rider over those knots. |
| C45 fallback | Then restore `FLOOR` 11 (0.7 s) | Not used yet | With N02 out the bare lane is inside 150 s. Restoring the floor gave 148.5 s; kept as the next lever for step 4. |
| Powder drag (step 2 change) | Corrections use the plan's D x 2 throughout (N02, 2i "Leaving The Crossroads 37 to 40") | D x 2 again (was D x 3 in step 2) | With the floor at 9 and D x 3 the rider left The Crossroads at 27 km/h; with D x 2, 42 (table 37 to 40, within the 1.5 m/s tolerance). The step 2 test's "85 to 40 in 50 m" check is replaced by the Crossroads row of the speed table, which is what that sentence describes, and an exact check of the powder constants. |
| 2i, foot of The Plunge | 125 to 130 km/h | Test keeps the plan's 121 | The corrections integrate the speed rule along the slope (path metres). The rider's speed is its speed across the ground (it moves `speed x dt` in px and pz), so on a 33 degree face it gains less per metre of pz; the same entry speed gives 129 km/h by the corrections' method and 118 in the game. The game's 118 is 0.8 m/s from the plan's 121. Changing the rider's speed to a path speed would change every tuned feature, the Garden included. |
| 2i, Windlip lip | 52 km/h with `v 14.5` | Moved to step 4 | It is a governed lip row, like the other kickers'. |
| C58 | The Edge at 2 degrees (optional) | Not applied | Optional, "skip if it reads as nothing"; it moves the Garden's last knot that today's Garden tests ride over. Decide at test link A. |
| C32 | Pipe `up` 2.2, minimum upward 13 m/s | Step 6 | The quarter `up` was already deferred to step 6 with the pipe. |
| C49 | Rail friction tuned to 0.6 km/h per metre | Step 4 | Needs the main-line rails; Garden rails keep `GRIND.FRICTION`. |

### Readings

- **Bare-lane speeds after the corrections** (`v2-step-02/corrections/bare-lane-trace.txt`): summit 40, between
  the Sisters 82 and 84, leaving The Crossroads 42, Blocktown 45, 39, 45, Proving Line rails 51, after The Step-Up
  43 and 44, Garden 43 and 46, foot of The Plunge 118, finish arch 64 km/h; pz 2,339 at 149.8 s, no respawn.
- **The 30-minute tricks soak** (`tricks.test.mjs`) now runs to the end of the air in progress at 30 minutes. With
  the new constants the random run ended in the air one frame after a trick started, and the test counted that
  trick as never ended. Every trick still has to end; the run is longer, not the check looser.

## Step 3. Streaming snow

Built: `src/render/tilebuild.js` (the three builders as generators, skirts, merging), `src/render/tiles.js` (the
tree, the switching with hysteresis, the time-sliced queue ordered along the direction of travel, the cache,
`prebuild` behind a wipe), the snow material's `surface` attribute, the moving near shadow map
(`createNearShadow` in `shadows.js`), the sky, clouds and mountain rings following the camera, fog 0.0014,
camera near 0.3 and far 5,000, the `?perf=1` overlay (`src/debug/perfOverlay.js`, also a 0.7 s press on the
pause button), `?drive=1` frame-by-frame driving for tools, the hole check (`src/debug/holeCheck.js`,
`tools/shots.mjs --set v2step03ride`) and the main-line ride in `tools/perf.mjs`. `?start=summit` (or
`?line=main`) starts on the summit pad with the autopilot on `main` until step 4 makes that the default.

### Changed numbers

| What | Plan | Built | Why |
| --- | --- | --- | --- |
| Skirt depth | 1.5 m on every piece | 1.5 m on level 0, 3 m on level 1, 6 m on level 2, 10 m on the far blocks | The hole check found cracks 2 to 5 m deep at 400 to 900 m where a 16 m or 32 m block met a finer neighbour over the flanks (the coarse chord sits metres below the snow on a crest). A deeper skirt costs no triangles. |
| Skirt faces | (not stated) | One side, facing out | A crack shows only where a piece's edge is higher than its neighbour's, and it is seen from the neighbour's side. Halves the skirt triangles. |
| Level 2 off the mountain | 16 m grid | 32 m grid on the blocks that never refine (more than 40 m outside the limits), merged four rows to a mesh | The 64 level-2 blocks at 16 m drew 44,000 triangles in 20 calls from the summit. These blocks are flanks and valley, dressed in step 5. |
| Level 1 grid | 4 m, split to 2 m within 6 m of a feature | The same, plus 2 x 2 cells merged into one 8 m cell where the four cells' inner points are within 12 cm of it (no split cell next to it) | Level 1 drew 50,000 to 62,000 triangles along the ride (18 to 22 blocks at about 2,800 each), which put the snow at 140,000. With the merge the blocks average 1,900 and the snow peaks at 107,600. Level 0 does the same at 1 m. |
| Draw calls | Level 2 per block | Rideable level-2 blocks of one row merged while none of them refines; level 1 and level 0 drawn one piece per call | Merging a refined block's four level-1 children (also tried, `MERGE_L1`) saved 10 calls but drew 40% more triangles, since a 256 m mesh is culled as a whole. The snow is 14 to 43 calls; the frame is at most 66 of 120. |
| Tile samples | at most 12,000 per tile | 7,500 to 9,200 on open mountain; 13,700 to 20,400 on the Scrap Garden's tiles and the Luge and Flume gullies | The split test reads five half-metre points in every cell within 4.7 m of a feature, and in the Garden and the gullies that is most cells. Normals and the crease shadow off the grid now come from the shared half-metre lattice (today: four and eight new samples per vertex), which halved the worst tiles. Every tile still yields every 400 samples; the slice and frame limits are what `perf.mjs` checks. |
| Snow normals on split cells | today's: over 0.3 m | over 0.5 m (the half-metre lattice) | The sample change in the row above; the crease shadow's ring is on the same lattice (four points 1 m out, four 0.71 m out, scaled to today's 0.9 m ring). |
| Near map re-render | "when the rider is more than 50 m from the last centre" | when the rider is 50 m from where they were at the last render; the box is centred 60 m ahead of that point | Read as the rider's distance travelled; the box is ahead, so measuring from its centre would re-render as soon as the rider passed it. |
| Snow as a near-map caster | level-0 snow casts | the snow does not cast (as today) | At the 22 degree sun the banks throw long stair-stepped shadows across the run (why today's park stopped it). Props and trees cast. |
| Level-0 radius (`l0Range`, `tiles.L0_RANGE`) | 150 m | 130 m on every tier | `perf.mjs` (4x slowdown, main-line ride): at 150 the snow drew 128,000 triangles on the Three Sisters. At 130 (and at 120, the same tiles at that spot) it drew 110,576 at pz 294 (14 level-0 tiles 62,774, level 1 32,058, level 2 15,744): see the next row. The plan's own fallback for a phone that misses is 110. |
| Level-0 merge error (`LOD_ERROR`, `LOD_ERROR4`) | (step 3's own: 4 cm) | 5 cm | Merged 2 m and 4 m blocks may now stand 5 cm off the snow at their edge midpoints and centre (the tiles test's limit for open level-0 tiles is 5 cm and still passes). Takes the Sisters peak to 107,900 in the same view (`snowpeak` probe), under the 110,000 limit. |
| Build garbage | (not stated) | Builders write into pooled typed buffers (returned on `finish`), the half-metre heights and the level-0 vertex ids live in typed lattices (no maps), and the geometry's arrays are dropped after upload to the GPU (`onUpload`) | The long build slices in the first ride (up to 14.3 ms at 4x) were garbage-collector pauses landing inside a slice, not the work between yields. A tile now allocates 1.4 MB instead of 2.5 MB. |
| Mountain rings | 2,500 m and 4,000 m | as planned, heights scaled with the distance (x 5.95 and x 4.21) and depth 600 and 750 m, so the far ring ends inside the 5,000 m far plane | From the summit the near ring now lies below the eye (the cloud tops are below too), from the finish both rise above it. |

### Readings

- **Fog.** The plan gives `FOG_DENSITY` 0.0014 "so the finish is still faintly visible from the summit (8% at
  1.8 km)". three.js's exponential-squared fog at 0.0014 leaves 0.2% at 1.8 km; 8% needs 0.00088. Built with the
  plan's number, 0.0014; the screenshots show both (see the step 3 outputs) for the owner to choose at test
  link A.
- **Adaptive resolution with streaming.** The render scale is fed the frame time less the time that frame spent
  building tiles and re-rendering the shadow (CPU work a lower resolution would not save), so streaming does
  not push the scale down.
- **The perf overlay** is a window event (`jj:perf`), so the pause long press and `?perf=1` share one switch.
  `?fog=<density>` overrides the fog for the comparison stills.
- **`perf.mjs` at 4x slowdown, the main-line ride** (`v2-step-03/perf-ride-final.txt`, bare snow): no frame over
  50 ms after the title (worst 23.5 ms, p95 6.9 to 8.4 ms); the snow at most 108,000 triangles (Three Sisters),
  so under 110,000; at most 68 draw calls and 227,000 triangles in all. **The longest build slice is not under
  6 ms**: 4 of 8,817 frames went over (15.6 ms in Blocktown, 12.1 on the Proving Line, 20.7 and one more on the
  Last Send), and the 99th percentile of the slices is 2.0 to 6.2 ms by zone (3.0 to 5.0 in all but the Last
  Send). The check is kept as it is. This host is noisy: in plain Node with nothing else to do, a fixed 0.42 ms
  loop measured up to 5 ms (99th percentile 0.9 ms), and the long slices land on different tiles and different
  steps of a build from run to run. The work between two yields is about 0.5 ms unthrottled (99th percentile of
  every builder step over the whole mountain), so a long slice is a pause from outside the build (the scheduler
  or the garbage collector). The phone's own figure is for test link A's overlay. `perf.mjs` now also prints
  the count of frames over the slice limit and the 99th percentile per zone, and `--until <pz>` for a partial
  ride (which never passes).
