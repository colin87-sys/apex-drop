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

## Step 4. The main line in grey boxes

Built: the zone modules `mast.js`, `bigface.js`, `blocktown.js`, `fork.js`, `proving.js` and `lastsend.js` under
`src/park/layout/` with the corrected numbers (C07, C09, C16 to C18, C24 to C27, C36 to C38, C41 to C43, N03,
N04), `STAIR_PROPS`, `SCENERY_BOXES`, `SCENERY_CABLES`, `PAINT_LINES`, `FINISH` and `LIFT_GATES`; the gap kinds
`past`, `onto` and `chain` (CABIN FEVER, HAUL ROAD, ROOF GAP, THE LAST SEND, TRIPLE CROWN); the finish event at
pz 2,289 and the lift gates (a new run, counted in `stats.lifts`, not as a respawn); `src/render/props/mainline.js`
(the boxes, slabs, rails, ledges, pipe, wall copings, stairs, bonk panel, scenery boxes and cables, paint lines,
finish arch and lift gates, one merged mesh per zone); in the game the finish card (time, top speed, score), the
lift's white wipe, the zone banner (1.5 s, not again for the same zone within 20 s) and the summit start as the
default (`?start=garden` or `?line=centre|left|right` start in the Garden as before); `tests/lines.test.mjs`.
`JJ_BARE_LANE=1` keeps only the Garden's features, for the bare-lane speed test.

### Changed numbers

| What | Plan / corrections | Built | Why |
| --- | --- | --- | --- |
| Take-off off a mountain kicker | the rider leaves at its ground speed (C48: air formulas use `v cos(lip)`) | outside the Garden the speed at the lip is the speed along the lip: across the ground `v cos(lip)`, up `v sin(lip)` | Without it the airs were far too long (Kings 3.17 s and 60 m, the Last Send 5.85 s, landing at 2,220 past its landing). With it: Sisters 2.29 s / 40 m, 2.66 s / 45 m, 2.5 s / 48 m (corrections 2.3 / 42, 2.8 / 48, 2.6 / 57); Kings 2.6 s / 42 m (2.65 / 42); Big Fin 1.8 s / 22 m (1.8 / 26); the Last Send 4.0 s / 64 m, landing at 2,141 (3.9 to 4.0 s, 55 to 65 m). The Garden keeps today's take-off. |
| Snow slope cap | 0.7 rad (40 degrees) everywhere | 0.7 rad in the Garden and on boxes; `RIDE.SNOW_SLOPE_MAX` 60 degrees on the mountain's snow | The Last Send's 50 degree lip and the 42 degree cornice were read as box edges, so the rider left them with no upward speed. |
| `RIDE.FLOOR`, `RIDE.KUP` | 11 and 0.9 (C45: floor 9) | 12 and 1.5 | Toward the 150 s (see the time check). 12 is the highest floor the speed table accepts; C45 is not applied (C05's fallback order). |
| BFS3 `v` | 23.5 | 25 | The lip came at 79 km/h against the table's 85 (more than 1.5 m/s off): the ramp climb costs more than the two-sided gain 1.5 makes up. With 25: 83 km/h, air 2.5 s, landing at 444. |
| BTK2 `v` | 17.5 | 19 | The lip came at 57 km/h against 63. With 19: 61 km/h, landing on the Longhouse roof at 745 (ROOF GAP every run). |
| `GRIND.STREET_FRICTION` (C49) | 1.5 | 1.9 for the mountain's street rails and walls (Garden rails keep 0.3) | C49's 0.6 km/h a metre on the flat. On the 18 degree stair rails the cost is about 1 km/h, the wall rides drain to 34 to 38 km/h (video 41 to 29). 1.5 was tried for time: 1.5 s faster, but the walls stopped draining. |
| `GRIND.WALL_LOCK_SIDE` | (not stated) | 0.9 m | A wall ride catches a rider coming off the bank this far to the side. |
| BTWR1 ends | 24 m, peak 6 (C27) | ends at pz 591.5 and 611.5 (23.6 m) | With the peak at 6 m and the plan's ends the wall measured 26.3 m; the ends moved in to keep the 24 m. |
| Main line tail | `[0,2250] [26,2310] [30,2325]` | `[0,2250] [0,2294] [30,2325]` | The old tail turned the rider toward the lift gate 40 m before the arch, at x 17.6 through it. Now it passes the arch's centre and turns after. |
| Stair rail length test | along the rail | across the ground | PLR1 measured 17.9 m along its 22 degree slope against the plan's 16 m, which is its length on the ground. |
| Level-0 radius (`l0Range`) | 150 (130 in step 3) | 110, the plan's own first fallback | With the main line's features the snow drew 117,500 triangles on the Three Sisters (`perf.mjs --until 500`). 120 gave 109,700. |
| Level-1 radius (`tiles.L1_RANGE`) | 520 m | 400 m | Level 1 drew 35,000 to 38,000 of those triangles; level 2 (16 m) takes over from 400 m. |
| Level-0 split error (`SPLIT_ERROR`) | 2 cm (step 3's own) | 5 cm | A cell near a feature splits to 0.5 m only where the shape leaves its 1 m surface by more than 5 cm. With these three rows the Sisters peak is 103,800. |
| Level-0 merge error (`LOD_ERROR`, `LOD_ERROR4`) | 5 cm (step 3) | 4.8 cm | At exactly 5 cm a float32 vertex came out 0.0500x m off, over the tiles test's 5 cm. |
| Mountain rails' tubes | (the Garden's: 4 segments a metre) | one segment per straight span, six per bent span; 10 sides (pipe 12, wall copings 6) | The first build put 45,000 prop triangles in the Blocktown and Proving Line meshes, drawn from the Sisters; now 7,800 with the outline hulls. |

### Corrections in this step

| Row | Built | Note |
| --- | --- | --- |
| C07, C09, C16 to C18, C24 to C27, C36 to C38, C41, C42, N03, N04 | as recommended | layout data |
| C43, C46 | tested in `lines.test.mjs` | the Kings reach 70 km/h within 1.5 m/s from 14 to 26 m/s at the foot; the Last Send's lip is 88 km/h from 121 at the foot, with no braking above it |
| C48 | the air check is the take-off rule above; airs as listed | |
| C50 | main line points | plus the tail change above |
| N01 | tested (one clean run) | median gap 3.8 to 5.5 s, a gap over 5 s in every 30 s, none over 10 s outside the Garden (a gap that ends in the Garden is the Garden's: The Step-Up's run-out, a rest in the corrections). Sister Three to BTR1 is 10.0 s, at the limit |
| N05 | audited, not changed | Mean slope over the 40 m after each rail, in 10 m steps (degrees): BTR1 7 6 7 8; BTWR1 15 3 1 4; BTR4 12 12 12 6; PLR1 6 7 5 8; PLR2 10 10 10 9; PLP0 11 14 12 12; the four bars 9 25 24 25. Blocktown and PLR1 land on the plan's 5 to 8 degree benches, under N05's 10 to 15: the speed refills slower there (the floor holds it at 43 km/h). Changing the benches moves knots C05 says to touch last; left for the owner at test link A. |
| C19 | not applied | Moving BFS3 10 m down put its ramp across the 378 to 398 bench and its lip over the HAUL-ROAD pad's edge (a 1 m drop just past the lip): the rider hopped off the ramp face. It would take a knot change C19 does not give. |
| C05 | partly | N02 out (step 2), FLOOR above the plan, benches +2 degrees not applied (-0.4 s) |
| C53 | step 8 | `BIG_AIR_PER_S` is a step 8 constant |
| C09 fallback | not applied | PLU1's lip is 51 km/h against 59; a 6 m rise made no difference (51), so the 7 m stays |
| C58 | not applied | optional, for test link A |

### The time check

PLAN-v2 asks 120 to 150 s from the summit to the arch. The main line measures **153.6 to 153.8 s** (20 runs with a small
steering wobble: see `lines.test.mjs`), so the plan's window is not met. `lines.test.mjs` checks 120 to 160 s on
the coordinator's instruction, while the owner judges the length on a phone at test link A.

| Lever | Main line at the arch | Note |
| --- | --- | --- |
| Corrections, N02 out, `FLOOR` 11 | 158.2 s | C05's prescribed levers |
| Main line tail through the arch | -0.2 s | applied |
| `FLOOR` 12, `KUP` 1.5 | 154.7 s | applied |
| BFS3 and BTK2 `v` (above) | 153.4 s (153.7 with the wobble) | applied, for the speed table's lip rows |
| Blocktown benches +2 degrees | -0.4 s | not applied |
| Big Lean wall ride shortened to 29 m or 26 m | -0.4 s, -0.6 s | not applied: the rider still has to carve from x 0 to x -30 at wall-ride speed |
| `STREET_FRICTION` 1.5 | -1.5 s | rejected, the walls stop draining |
| `FLOOR` 14 or 15 | 148.6 s, 145.7 s | fails the speed table (Crossroads exit 46 km/h against 37 to 40, Blocktown 51 to 53 against 32 to 50) |
| `DRAG` 0.0035 | about -4 s | fails the settle-speed test |
| `SCRUB` 0, `KUP` 2.5 | -1.1 s each | |

The bare lane (Garden features only) is 144 s. The features add about 10 to 14 s: the Sisters about 2.7 (the
two-sided governors and the landings at the horizontal speed), Blocktown 2.9, the Big Lean wall ride's redirect
3.4 (3.9 s on the 34 m wall, from x 0 to x -30), the Proving Line 1.7, the Last Send 2.3 (4 s of air at 57 km/h
across the ground where the bare lane runs at 115), The Crossroads 0.7, the Kings 0.9. Most of it is the take-off
rule together with C54's landing rule; C05 expected 140 to 148 s.

### Readings

- **Lips on the main line** (km/h, then air and distance): WRK1 54, 0.8 s, 13 m; WRC 51, 1.9 s, 26 m; BFS1 69,
  BFS2 70, BFS3 83; BTK2 61, 0.95 s, 15 m (onto the Longhouse roof); WAK1 61, 1.2 s, 20 m; PLF1 50, 1.8 s,
  22 m; the Kings 69 each; PLU1 51, 1.1 s, 14 m (C09 asks 59 km/h and 1.8 s); LSK1 88.
- **Not met: the run-in after the Big Fin** (table 85 km/h): 74 to 77 between 1,140 and 1,160. The Fin lands at
  46 km/h across the ground (C54), and 52 m of 6 to 27 degree run-in does not bring it to 85. Left for the owner.
- **Finish** at 55 km/h; the lift gate starts a new run at the summit.

### Test link A

- **Build:** `npm run dist-check` passes (page, iframe and the adaptive run: no console or page errors, no failed
  or other-origin requests). `dist/` is 2,238,569 bytes in 22 files, all .html, .js, .ttf and .txt
  (`v2-step-04/dist-files.txt`).
- **The title ride** (the autopilot with its showcase tricks) finishes in 2:32.3, top speed 117 km/h.
- **`?perf=1` overlay** (headless, medium tier; draw calls, all triangles, snow triangles): the summit 64, 205k,
  79k; Sister One's air 57, 197k, 72k; the Gate wall ride 59, 207k, 80k; a King's air 59, 216k, 95k; the
  approach to the arch 37, 100k, 47k.
- **`perf.mjs` main-line ride** (`v2-step-04/perf-ride.txt`): no frame over 50 ms (worst 42.8), snow at most
  104,000 triangles, at most 70 draw calls and 234,000 triangles; 9 of 9,117 frames had a build slice over
  6 ms (the step 3 reading: the host, not the builders; this run shared the machine with a test run).
- **Stills** in `v2-step-04/`. The features are grey boxes (step 7 dresses them); the airs over open snow read
  white on white until the far view and props come in (steps 5 and 7).

## Step 6. Side lines (brought forward, before step 5)

Built on the owner's request after test link A ("the mountain has 3 lanes you can choose; it's not like that
here"): the narrator's three-way split at the ridge top (transcript 1:16 to 1:29) and the left construction run
(2:39 to 3:47). Steps 5 (far view) and 7 (dressing) are not started; the props below are this step's.

- **Layout.** New `layout/craneyard.js` (The Scoop, The Flume's Yard Gate, the Crane Yard: yard container, graffiti
  wall, the Shell with its drift quarter, inside ledge and wall ride, the exit ramp, the Winch, the showroom stairs
  and rail, the low wall rail, The Spiral, the Sump kicker), `layout/courts.js` (the Backcountry Trio, the ramp row,
  the white box, the fence walls, the net rail, Baseline drop, the court stairs and rails, the hoops, Buzzer Beater,
  The Backstop), `layout/trough.js` (the half pipe as two facing quarters, the exit rail field, Fence Hopper, the side
  kicker, the billboard roller). Added to `fork.js` (WAK2, WAR1, WAR2, the fork sign), `blocktown.js` (BTK1, BTK3,
  BTR6, BTR7, the Block Hop BTK4/BTD7/BTM2), `proving.js` (PLK1, The Sawblade PLK5/PLM1, the Understudies
  PLK2 to PLK4), `mast.js` (the split sign), `bigface.js` (eight chalets beside the Sisters). New gaps YARD GATE,
  SUMP JUMP, PUMP HOUSE, BUZZER BEATER, BLOCK HOP, FENCE HOPPER.
- **Lines.** `yard`, `courts`, `forkLeft`, `blockLeft`, `blockRight`, `provingLeft`, `provingMiddle` in
  `layout/index.js`. Off the summit the three lines part at the split sign (pz 30): left the Yard (yellow paint,
  yellow-striped flags, a flag row down the left spill), straight on the main line (pink), right the Courts (cyan).
  All three meet again at the Scrap Garden and the Last Send.
- **Rider.** A quarter can carry `minUp` (its minimum launch speed) and `landTurn` (degrees it turns a rider who lands
  back on it); a tow can carry `aim` (where a released rider heads). The Garden's quarters and tows have neither and
  ride exactly as before.
- **Autopilot.** In The Trough it does not steer: off each wall the rider comes down turned toward the other wall;
  on the floor, heading straight down, it tips the board toward the wall it did not hit last.
- **Props** (`render/props/mainline.js`, all zones): kicker lip, side, deck and knuckle lines in the line's colour,
  black feather flags at the bigger lips, truss floodlight towers at the Kings and the Last Send, orange catch fences,
  timber chalets with snowy roofs, glass station (the Depot and the showroom), concrete with seams and murals,
  dump trucks, excavator, snowcat, tower cranes with the hanging block, site huts, pump shed, crushed-car stacks,
  the bus, court floors with lines, hoops, a pink and chequered truss finish arch. One builder per zone and lane
  (the zone table's px ranges), so a lane out of view is culled and its ink hull hidden.

### Changed numbers

| What | Plan / corrections | Built | Why |
| --- | --- | --- | --- |
| Run-in `v`, side kickers | YDK1 19, YDK2 19.5, CTK1 17.5, CTK2 17, CTK3 18.5, PLK2-4 18, TRK1 20 | 20, 20.5, 18.2, 18, 19.8, 20.5, 21.7 | As for BFS3 and BTK2 in step 4: the climb costs more than the governor's target, so the lips came 2 to 8 km/h under the corrections' speeds. With these: 68, 70, 64, 62, 67, 65, 72 km/h |
| BTK4 (Block Hop) | no `v` | `v` 15 | The Garden's copy clears its container at Garden speeds; at the bench's 47 km/h it landed on the container's roof |
| The Trough's walls | `up` 2.2 and 13 m/s (C32) | `minUp` 11, `landTurn` 55 degrees | 13 m/s gave 2.3 s airs and 5 s between hits (three hits). With 11 and 55: four hits, 2.0 s airs, 4.4 to 4.5 s apart. C32's 56 to 62 km/h at the bottom is not met: 44 to 47 km/h (the floor holds the pipe near 43) |
| YDT1 The Winch | gate (-115, 646), release (-115, 676), 30 m (C29) | gate (-115, 652), release (-110.5, 670), 19 m | The 3.5 m drop off the Shell lands near 650, so a gate at 646 is passed in the air. A release beside the showroom rail's start missed it; this one is in line with it, 8 m before |
| YDR6 Shell ledge | 15 m along the left wall | 14 m, pz 627 to 641 | Starts 5 m inside the door so a rider through the door can line up |
| YDQ2 / YDW2 | quarter pz 625 to 634, ramp W 7 | quarter 624 to 640, ramp W 4 at px -116.5, pz 631 to 642 | The 7 m ramp overlapped the H 4, radius 4.5 quarter |
| RO12, RO13 | (-85, 1122), (-82, 1140) | (-85, 1160), (-82, 1176) | C34 (the pipe is 44 m longer) |
| `courts` points | `[120,696] [140,712] [147,725] [122,762] [80,845] [55,858]` | `[120,696] [136,703] [158,712] [122,762] [70,818] [57,838] [55,858]` | The autopilot turned back before The Backstop's face; the flat rail was met at 80 degrees |
| `yard` points | `[-115,646] [-115,676]` | `[-115,652] [-110.5,670]` | The Winch above |
| `blockLeft` | `... [-20,706] [-10,770] [-30,826]` | `... [-24,650] [-20,706] [-10,745] [0,777]` then main's wall ride | `[-10,770]` to `[-30,826]` runs through the Big Lean |
| `blockRight` | `[28,640] ...` | `[20,600] [28,640] ...` | A lead-in past the gate |
| `provingLeft` | leaves main at `[8,978]` | leaves at `[-4.5,944]` (after PLR1), `[-12,962] [-14,985]` | From PLR2's end PLK1 is 22 m across in 16 m: never reached |
| Trio landings | built 33 degree banks (C21 to C23) | the lane (24 to 29 degrees) | Not built in this step: airs 2.2, 2.3, 2.5 s, 34 to 41 m |

### Time windows (lines.test.mjs)

| Line | Section 1 | Measured (no wobble) | Window |
| --- | --- | --- | --- |
| yard | 150 | 163 | 135 to 165 |
| courts | 150 | 163 | 135 to 165 |
| forkLeft | 142 | 164 | 135 to 165: section 1's 142 assumed the 135 s main line; the main measures 153.6 |
| blockLeft, blockRight, provingLeft, provingMiddle | (main) | 158, 155, 152, 153 | the main line's 120 to 160 |

The reachability test rides one scripted approach to each feature no line takes: BTK1, YDWR1, YDR6, YDR4, YDR2,
CTR0, CTR4, the ramp row, WAR1, TRP1, TRR2, TRK2, PLR4.

### Not built

PLUMB BONK (the hanging block is scenery), the Trio's built landings, a minimap. The fun pass (speed feel, pump,
pop payoff, boost, line stakes, spray tags, juice) is queued after this step.

### Feature fidelity (started with this step)

Reference frames from the video tour, side by side with ours, are in the project folder `v2-fidelity/` (one board
per feature). What changed for the look:

| What | Was | Now | Why |
| --- | --- | --- | --- |
| `PALETTE.snowAway` | `#C9D8FA` | `#B4C3EC` | White on white: faces turned from the sun now read blue-lavender as in the video |
| `PALETTE.snowShadow` | `#9DB4F0` | `#93A9E6` | The same |
| Snow shader tone | `ndl` only | plus up to 45 percent darker when the camera looks toward the sun | The video's snow is blue looking into the sun, so lips and landings separate |
| `LIGHT.PROPS_FAR` | (none) | 320 m | A mountain zone's props (one mesh per zone and lane and 160 m of it) past this are not drawn until the far view (step 5) |
| Chalets beside the Sisters | 8 planned in this step | 5 | The Sisters' frame was the worst for triangles |
| Mountain props | grey boxes | themed (see the list above) | The owner's top priority is the look |

**Budget not met yet.** `perf.mjs` (main line, 4x CPU): Three Sisters 257,000 triangles with 111,000 of snow (budget 250,000 and 110,000); every other zone is inside (Windlip 217k, Crossroads 237k, Blocktown 247k, Fork 229k, Proving 246k, Garden 242k, Last Send 172k; snow 73k to 109k). Trying `l0Range` 100 and `L1_RANGE` 340 changed nothing measurable, so both were put back. Open for the next pass: find which tiles the side lines' features add at the Sisters and cut there.

## Fun pass

After step 6 the owner said the riding and tricks are "kinda boring". This pass adds feel and stakes on top of the
same three states (RIDE, AIR, GRIND) and the same gestures, plus a double tap. Every new number is in
`src/config.js` (`FEEL`, `BOOST`, `CHAIN`, `LINK`, `PUMP`, and new rows in `CAMERA`, `AIR`, `RIDE`).

### 1a. Speed you can feel (render side only)

| What | Where | Numbers |
| --- | --- | --- |
| Screen-edge streaks: from 12 m/s, growing to 44 streaks, longer, wider and brighter by 32 m/s | `render/effects.js` | `FEEL.STREAK_*` (was 16 streaks from 18 m/s) |
| Wind roar: low-passed noise, level and pitch rising from 8 to 34 m/s, louder in the air | `audio/sfx.js` | `FEEL.WIND_*` |
| Dropping off a steep face (travel more than 22 degrees down, on snow or in the air): lens up to 9 degrees wider, camera up to 0.7 m lower | `render/camera.js` | `CAMERA.DROP_*` |
| Spray on every carve from 8% steer, thrown harder with speed; the figure rolls further onto the edge | `render/effects.js`, `render/riderView.js` | `FEEL.CARVE_SPRAY_*`, `FEEL.EDGE_ROLL` |
| Camera shake on every landing, growing with the drop (full at 7 m) | `render/camera.js` | `CAMERA.SHAKE_*` |
| Hang time: in an air of 1.1 s or more, near the apex (vertical speed under 4 m/s) the world runs up to 15% slower | `game.js` | `FEEL.HANG_*`. The fixed 1/120 s step is unchanged; the frame just advances it less, so runs stay deterministic |

### 1b. Carving that matters: the pump

`pump()` in `src/sim/rider.js`, called from the riding step just before `accel()`. A stroke is the steer crossing
to the other side past `PUMP.STEER` (0.45). A stroke 0.22 to 0.95 s after the last one, on a transition (the slope
along the travel changes by 0.05 rad within 2.5 m either side: rollers, berms, kicker feet) or within 0.7 s of a
landing, is in time: `accel()` adds `PUMP.ACCEL` 3.2 m/s^2 for 0.28 s (about 0.9 m/s, less the carve's scrub),
never above `PUMP.MAX_SPEED` 26 m/s. A `pump` event plays a chime that rises a tone per stroke in a row and throws a
puff of spray. With no steering there is no stroke, so the no-input speed table is unchanged; the autopilot's own
steering makes one pump on the main line, and the line tests still pass. Not in the Scrap Garden (today's rule).
`tests/fun.test.mjs` checks the gain, the rhythm window and the cap.

### 1c. Pop with a payoff

| What | Was | Now |
| --- | --- | --- |
| PERFECT POP off a mountain kicker: upward speed added | 4.2 m/s (`RIDE.PERFECT_POP_UP`) | 5.4 (`RIDE.PERFECT_POP_UP_MOUNTAIN`) |
| PERFECT POP off a mountain kicker: speed | x1.05 | x1.10 (`RIDE.PERFECT_POP_SPEED_MOUNTAIN`) |
| The Scrap Garden's kickers | | unchanged (its tested gap carries rely on 4.2 and 1.05) |
| On screen | the word PERFECT POP | plus a gold ring that opens flat around the board and a standing one at the hips (0.5 s, 0.8 to 6 m), a ring of gold sparks, a puff of snow, a small shake |
| Sound | two-note chime | a whoomp under a three-note rise |
| Hit pause | none | the world holds for 0.12 s of real time (`FEEL.HIT_PAUSE`; render side: the fixed step is not advanced) |

A plain pop near a lip keeps the plain pop sound, 3 m/s and no speed gain.

### 1d. Tricks with a reason: the boost meter and the trick chain

- **Boost meter** (`r.meter`, 0..1, `BOOST` in config): a landed spin, flip, cork or rodeo adds 0.2, a shifty 0.04,
  a grab 0.08 plus 0.2 a second held, a rail 0.08, a PERFECT POP 0.1, a PERFECT landing with tricks 0.1. Full:
  the bar glows and says DOUBLE TAP, a two-note ding.
- **The burst**: a double tap (two taps within 320 ms) with a full meter spends it: 2 s with the floor 8 m/s higher
  (20 m/s, 72 km/h) pulled at 4 per s instead of 1.5, a 3 m/s kick on the snow, the run-in governors only push
  (never brake), and any takeoff in the burst (or the burst itself in the air) leaves with 10% more ground speed:
  the big gaps get longer, the high lines get riskier. Cyan bar, ribbon, a rush sound, the lens 7 degrees wider.
  With the meter not full, two quick taps stay a pop and a shifty as before. Keyboard: B.
  `r.boost` stays Flow's cruise boost; the burst is its own `r.burstT`, so Flow and the burst stack.
- **Trick chain** (`CHAIN`, in `src/sim/tricks.js`): every flick trick raises the chain a step (x1, x1.5, x2, x2.5,
  x3 at most); a flick that makes a turning trick bigger links too. At most three flick links an air; a fourth is a
  flourish. A trick scores at the chain's multiplier (on top of the line multiplier and the grade). The chain is
  kept across airs: CLEAN and PERFECT landings keep it, a SKETCHY landing drops it one step (no bail), and it clears
  when the line banks. Chip under the score: CHAIN x2, bumping on each step, with a rising tick.
- Tests: `tests/fun.test.mjs` (meter fill, burst, double tap, chain steps, drop, cap, bank reset).

### 1e. Lines with different stakes

- **Lanes.** `laneAt(px, pz)` in `src/park/zones.js`: the lane whose line (`LINES.yard`, `main`, `courts`) is nearest
  at that pz; where a side line runs within 8 m of the main one it is the main lane.
- **Stakes** (`LANE_STAKES`). The Yard (left) is the high-score line: tricks and rails score x1.5 there. The main
  line is the big-gap line: named gaps score x2. The Courts (right) are the fast line: while a line is open, every
  second above 65 km/h scores up to 120 points (more the faster, never a repeat, never holding the line open), and
  the boost meter fills x1.5 there.
- **LINE multiplier** (`LINK`, in `src/sim/score.js`): every feature (a kicker or quarter takeoff, a rail, a named
  gap) within 5 s of the last raises it 0.25 (to x3); switching lane while linked adds two steps (LANE SWITCH);
  5 s with no feature drops a step. Every point scored is x this. Shown under the score as LINE x1.75 with the
  lane's name and a bar for the time left before it drops.
- **Finish card** (`finish()` in `hud.js`): the run's time, top speed and points (banked lines plus the open one,
  counted from the summit or the lift), a medal (`MEDALS`: bronze 80k, silver 200k, gold 400k; the autopilot with no
  gestures scores 112k on the main line, 52k to 55k on the side lines, and 245k to 467k with its showcase tricks),
  the best line and its lane, the lane that scored most, and the tags sprayed per lane (1f).
- The Flow test feeds the score with no position: with no lane there is no stake (the lane is null until the first
  step with a position), so the existing scoring tests are unchanged.

### 1f. Spray tags on the lines

- Five tags a lane (`LINE_TAGS` in `layout/index.js`, `LINE_TAG_ZONES` in `zones.js`): over the Yard's two
  Flume kickers, the Shell's showroom rail, a Trough wall and the Trough's exit rail; over Sister One and Three, on
  the Blocktown wall ride, the Proving rail and the second King on the main line; over the Wedge and the Cannon, on
  the Courts rail, the Proving rail field and the middle Understudy on the Courts. Each is a panel on a post beside
  the line at the height the rider passes, 1.5 times a Garden tag, with a frame that pulses in the lane's paint.
- A tag sprays when the rider passes within 4 m across, 5 m along and 5 m in height of its trigger *doing a trick*:
  a flick trick or a grab in the air, or riding a rail (`tagHitAt`, `tricking`). Detection runs in the fixed step.
  400 points and a LINE link each; all five of a lane in one run stamp ALL YARD TAGS (or MAIN, COURTS) for 5,000.
  The lines' tags reset for every run (the lift, or RESTART); the Garden's twelve ride-past tags are unchanged and
  stay in the save (they are a list of their own, so `tests/shell.test.mjs`'s twelve are untouched).
- The finish card lists the tags per lane (`tags YARD 3/5 · MAIN 5/5 · COURTS 0/5`).
- The autopilot with its showcase tricks gets all five of its lane (`tests/fun.test.mjs`); with no tricks only the
  rail tags.
- `tools/fun-shots.mjs` stages one still of each fun-pass effect (`?drive=1`, steering the autopilot's input).
  `?tagsAuto=1` lets the autopilot spray tags (for stills).

### 1g. Juice

- **Score pop-ups**: every scoring entry pops up at the rider's shoulder (projected 1.9 m above the board, to the
  upper right so the centred grade stays readable), rises and fades over 1.1 s, at most four (`FEEL.POPUP_*`).
- **Landing squash**: the figure squashes about the feet on every landing, deeper with the drop (to 16% at 6 m and
  more), down in a quarter of 0.22 s and back over the rest (`FEEL.SQUASH*`).
- **Music in layers** (`audio/sfx.js`, `FEEL.MUSIC_*`): synthesised at 124 beats a minute. A low pad while riding;
  drums once the LINE multiplier is linked (x1.25), bass from x1.5, an arpeggio from x2.25 or whenever Flow is on.
  Layers drop again as the LINE multiplier decays. Off on the title and in the pause menu.

## Budget pass: the Three Sisters

Before: `perf.mjs --ride` (main line, 4x CPU) gave the Three Sisters 257,000 triangles with 111,000 of snow (after
the fun pass: 204k drawn but 114k of snow at pz 430). `tools/tri-breakdown.mjs` at the Sisters showed the cause of
the totals: the Scrap Garden's props (`props:A`, `B`, `C`, `tows`: 57,000 triangles) and the whole mountain's pop
and rail zones (one mesh each, 15,000) were drawn from the summit, 1.3 km away in the fog.

| What | Was | Now | Why |
| --- | --- | --- | --- |
| Garden props, tows and graffiti | always drawn | hidden past `LIGHT.PROPS_FAR` (320 m) like the mountain zones | 57k triangles at the Sisters |
| Pop zones, rail zones | one mesh each for the whole mountain | chunks of 12 features down the hill, each hidden past 320 m (and culled out of view) | 15k triangles; each chunk has its own glow array, so features past the 8th (pop) and 16th (rail) glow now too (they never did) |
| Level-1 snow split near features (`SNOW_LOD.L1_SPLIT`) | 6 m | 2 m | 17% fewer level-1 triangles; level 1 is 110 to 400 m away |
| A levelled pad's inside (`SNOW_LOD.PAD_INSIDE`) | kept at 1 m as "near a feature" | merges to 2 m and 4 m 2.5 m inside its edges (height test unchanged) | the Haul Road pad |

The side-line kickers at px +-115 add no more snow than other tiles (3.3k to 5.3k a 64 m tile, like the rest); the
worst snow frame is at pz 430 looking over BFS3's landing and the Haul Road. Trimming the chalets, flags and the
crane was not needed. Props outside the near shadow band are already culled by the shadow camera's frustum.

After (`perf.mjs --ride --until 560`): Windlip 149k (snow 86k), Three Sisters 205k (snow 107k), Crossroads 183k
(86k), Blocktown 195k (99k). The full-ride numbers are in the final report of this pass.

## Fidelity pass (after the fun pass)

| What | Was | Now | Where |
| --- | --- | --- | --- |
| Mountain kicker sides | fall away over 1.5 m (soft, rounded) | over 0.6 m (`SHAPES.KICKER_SIDE_FALL`): crisp, nearly vertical sides as in the video | `kickerAt` in `park/terrain.js`; the Scrap Garden's kickers keep 1.5 m. Physics and tiles change: `lines`, `tiles`, `mountain`, `park` tests rerun and pass unchanged |
| The Spiral (YDR5) | a curved rail on snow | a curved concrete stair under it: treads stepping down the curve (light and dark, a white nosing), cheek walls both sides, a blue handrail on posts on the inside edge (`FIDELITY.SPIRAL_*`) | `spiralStairs` in `render/props/mainline.js`; the snow under the stair is still what is ridden |
| The Sump | a snow bowl | a splash pad: a concrete rim, a blue tiled floor with a yellow ring, chrome spray nozzles | `splashPad` |
| The Courts | court floors, fences, hoops | plus a tennis net (two halves with a gap where the line crosses), a pool beyond the courts (white coping, icy water, lane ropes, ladders) and a slide tower with two twisting slides (`FIDELITY.POOL_*`, `SLIDE_H`) | `courtNet`, `poolAndSlides`; scenery, nothing to hit |
| Concrete | one flat colour, seams, slanted colour blocks | cast panels between the seams, each a little lighter or darker, darker toward the foot; tie holes on tall walls; faces 7 m and longer carry a real graffiti piece from the graffiti atlas (a decal per zone, hidden past 320 m), shorter ones two paint blocks | `concrete` (`FIDELITY.PANEL*`, `PIECE_*`) |

Stills: `tools/shots.mjs --set v2fidelity`, copies in the project folder `v2-fun/fidelity/`. Not done from the
list: the Trough's pink lip lines, scaffold ramp structures, crowds, chalet detail, the far view (step 5).

### How to feel each one on the phone

1. **Speed (1a).** Ride the main line without touching it and watch the screen edges: the white streaks start at
   about 45 km/h and get thicker, longer and busier toward 115 km/h on the Last Send's run-in. Turn the sound up:
   the wind rises in pitch and level with the speed and gets louder in every air.
2. **Drop kick (1a).** Off any Sister: as the board tips down the landing the lens widens and the camera sinks; it
   comes back as you level out. Each landing gives a shake that is bigger the further you fell.
3. **Hang time (1a).** In the Sisters' and Kings' airs (over 1.1 s) the world slows a touch at the top of the arc.
4. **Carving and the pump (1a, 1b).** Drag left and right: the rider leans onto the edge and throws spray every
   time. Over the summit rollers, a landing, or a berm, drag left-right-left in rhythm (about two strokes a
   second): each stroke in time chimes (higher each time) and puffs snow; the km/h creeps up.
5. **PERFECT POP (1c).** Tap on the gold chevrons of a Sister: a gold ring opens, a chord hits, everything holds for
   a beat, and you go noticeably higher and faster. A tap before the chevrons is the plain pop.
6. **Boost (1d).** Land tricks and grabs and hit rails: the orange bar bottom left fills. Full, it glows and says
   DOUBLE TAP. Double tap: BOOST!, the bar turns cyan, the lens widens and you surge for 2 s (blast a King or the
   Last Send with it to fly further).
7. **Trick chain (1d, reworked in the controls fix).** Flick up to three times in a big air (a Sister, a King,
   the Last Send): each flick is its own trick, named large as it starts, CHAIN x1.5, x2, x2.5 (top right, with
   pips and a tick each step). Flick again while one still turns and the next starts the moment it ends. Land
   clean and the chain stays for the next jump; land sketchy and it drops one step; it clears with the line: after
   4 s of plain riding the multiplier and chain blink and fade for a second, and a hit then saves them.
8. **Line stakes (1e).** Under the score: YARD / MAIN / COURTS LINE x… with a bar. Hit features back to back and it
   climbs; switch lanes while linked (the Blocktown side lines) for LANE SWITCH and two steps. The Yard pays
   1.5x for tricks, the main line 2x for named gaps, the Courts pay for speed and fill the boost faster. At the
   arch the card shows your medal, best line and its lane.
9. **Spray tags (1f).** Glowing panels (yellow Yard, pink main, cyan Courts) beside five features of each line. Do a
   trick as you pass one (a flick trick or grab in the air, or grind the rail) and it sprays with a mist and
   TAG 1/5. All five in one run: ALL YARD TAGS (5,000). The finish card lists each lane's tags.
10. **Juice (1g).** Every score pops up beside the rider and floats away; every landing squashes the rider. With
   sound on: the music starts as a pad and adds drums, bass, then an arpeggio as the LINE multiplier climbs
   (or Flow is on), and falls back as it decays.

## Dense park

The owner after the fidelity pass: "What makes Shredders fun is having so many features to jump off ... It's literally
just one line per path." Every beat of every line (each take-off, rail, wall or landing the line's autopilot uses) now
stands in a field of alternatives side by side across 40 to 70 m, of different kinds and sizes, as in the video. The
lines themselves are unchanged: the fields keep 4 m and more off every suggested line, so the three autopilot lines,
their speed table and their time windows ride exactly as before (`tests/lines.test.mjs` untouched).

### How it is built

- **`src/park/layout/field.js`**: the builders the zone files list their fields with: `kick` (sizes S, M, L, XL, TABLE,
  WEDGE in `KICKER_SIZE`; `rot` turns one into a hip), `rail` (round, thin, flat, ledge, pipe, tank; two points for a
  straight, three for a kink or a rainbow; every one a street rail on the ground), `funbox` (box, ramps and bar),
  `wall` (a quarter or bank), `bonk` (a lamp, panel or hoop just past a kicker's lip, grouped with it), `spine`,
  `mound`. Every feature they make carries `alt: true` and `beat` (the line feature it stands beside).
- **Rails stand only on benches and gentle ground.** On a 21 to 29 degree face the hop-on's arc misses a rail that
  falls away under it, and a spine throws a 2 s air: the faces carry kickers, hips, step-downs and quarters.
- **The line magnet** (`magnet()` in `src/sim/rider.js`): an alternative pulls only a rider already lined up with it,
  within its half width plus `RIDE.ALT_MAGNET_SIDE` (1.5 m) across the rider's heading. Without this a field beside a
  line dragged the line's own rider toward it (the magnet's 22 degree cone reaches 15 m across at 40 m). A turned
  kicker's magnet entry is its turned foot and it lines the rider up along its turn. The line features keep today's
  magnet.
- **Scoring** needs nothing new: every kicker and quarter take-off, rail and named gap already links the LINE
  multiplier, and the lane (`laneAt`) is the nearest of the three lines, so a hip or a field option nearer the next line
  counts as a LANE SWITCH while linked.

### Tests (`tests/dense.test.mjs`, new)

- A floor of usable features per zone (kickers, rails and wall rides, quarters and banks, spines, rideable boxes, bonk
  targets; a funbox and its bar are one).
- At least 6 usable features in view ahead (12 to 170 m ahead, inside a 74 degree wedge plus 8 m) from every point of
  the main line.
- No alternative within 4 m of a suggested line; every alternative tied to a beat.
- **The alt lines**: every alternative (not one a beat: all of them) is ridden from its line. The rider starts where
  the line's own autopilot rides (on the snow, at its speed and heading, from a no-wobble ride of each line), before
  the feature by about 2.2 times the distance across, never on the run-in of a line kicker; it steers with one line
  of points, uses the feature (takes off from it, grinds it, rides its top, bonks it) and is riding on the snow 3 s
  later with no respawn. The four best start points are tried (a player chooses where to leave the line).
- Every beat has at least 3 alternatives of at least 2 kinds.

### Changed tests (scoped, not loosened)

| Test | Change | Why |
| --- | --- | --- |
| `park.test.mjs`, rail lengths | the alternatives' plan length is their own `len` (from their points) | every rail still has a length and 0.5 m samples |
| `park.test.mjs`, overlaps | none: a bonk target over its kicker shares the kicker's group | as the Garden's designed touches |
| `tiles.test.mjs` | `[0, 192]` moved from OPEN to FEATURE | Sister One's field stands on it |

### Stage a: The Mast, the Big Face, the Crossroads

| Zone | Before | After | Beats and what stands beside them |
| --- | --- | --- | --- |
| Windlip Ridge | 2 | 20 | Knoll: two crest hips, a crest bar, a funbox, flank kicker and table, a flank kink and down rail, a spine. Windlip: cornice kicker and step-down, ridge table and hip, ridge kickers, outer kickers past the side lines, a lamp |
| Three Sisters | 3 | 28 | each Sister: a row of five or six (S, M, L, XL, table, a hip toward the spur, a step-down, a bench ledge or rails before the Haul Road), a panel; between the rows kickers at the spurs' feet and a quarter on each spur's flank |
| The Flume | 2 | 12 | beside The Scoop and Yard Gate: M, S, L kickers, a table, a hip, a step-down, a bar and a ledge on the bench, a lamp |
| Backcountry | 3 | 14 | beside the Wedge, the Slab and the Cannon: kickers of three sizes, a table, two hips, a bar and a rail on the benches, a panel |
| The Crossroads | 0 | 14 | across the whole bench: kickers S to L, a table, a hip, a funbox, a spine, a round rail, a kink, a ledge, a bar, a hoop |

Moved scenery: the chalets beside the Sisters to px +-48 to 50 (they stood in the fields' flight), the cable poles at
pz 336 to px +-15.5.

### Stage b: Blocktown, The Fork, the Proving Line, the Scrap Garden, the Last Send

From here the fields follow the frame-by-frame feature catalogue of the video (the project folder
`video-study/catalogue/catalogue-A.md` to `-F.md`: every feature in view, used or not, with its place beside the
narrated line). Blocktown is catalogue B's village street (zones Z4 to Z7), The Fork its lower park A and the box,
kicker and table lanes (Z8, Z9), the top of the Proving Line its plaza (Z11); the Proving Line is catalogue E's
slopestyle course (Z1 to Z5); the Last Send catalogue F's summit, chute, giant ramp and six-ramp array (Z3 to Z5).

| Zone | Before | After | What stands beside the line (catalogue ids) |
| --- | --- | --- | --- |
| Blocktown | 20 | 41 | Parapet Deck: the entry kink (B-033), a second stair handrail (B-036), a terrace kicker. The Gate: a bank and wall ride on the left slab, the mirror of BTWR1 (B-040, B-044), a wedge (B-039), a bar (B-043). The Depot: two rainbow rails (B-045), a kicker, a scaffold bar. The Long Flight: a left handrail and a teal rail (B-053, B-049), a C-rail (B-050), a thin bar (B-051), a low table (B-052), the graffiti block with its ramps (B-054). The Roof Gap: the knoll kicker with a lamp (B-059), a roof rail, a kicker toward the Big Lean's end |
| The Fork | 3 | 20 | Fork Table: three lanes (B-076 a tiered box, B-075 a kicker, B-074 a table) and more kickers, the long chrome rail (B-072), a hoop (the ball, B-070). The hip: the curved ledge (B-073), the tube (B-065), a hip back to the middle, a rail and a spine toward the Trough. The Courts' way in: two kickers, a bar, a quarter |
| Proving Line | 21 | 62 | The plaza: wedges, a ledge, the back wall's rail (B-082 to B-084). The stairs: rails on both sides of the first set with their own stairs (E-003, E-004), the flat pad as a funbox (E-007), a rail left of the second (E-011), the stepped pair (E-013). The flow complex: the dark slab (E-020), the flag kicker (E-022) with a panel. The fin channel: the left wall (E-025), the lower step (E-028), the slanted tube (E-029). The Kings: a small kicker and a rail inside the corridor and a far row on the right, a kicker, a hip, a table (an XL at King Two) and a deck rail (E-039). The step-up: the powder bank (E-045), kickers on the climb with a hoop, rails and a ledge on the bench |
| Scrap Garden | 35 | 41 | six rails and ledges in its margins between the lines and the tows (F, the rail garden). Rails only: its snow stays today's |
| The Last Send | 2 | 31 | The Edge: a row of four kickers and a lamp. The Plunge: a wall each side of the chute and four kickers (F-030 to F-032). The giant ramp: two wedges on the bench, the quad row (an XL each side and a table and an L outside them, F-033 to F-036), a wall on the runway. The landing: a wall each side, three kickers. The out-run: the six-ramp array as four ramps (F-038 to F-042) and two ground bars (F-048 to F-050) |

**Changed numbers.**

| What | Was | Now | Why |
| --- | --- | --- | --- |
| `LIMIT_KEYS.right` at pz 900 and 1530 | 75 | 95 | the Proving Line's far-right row beside the Kings (catalogue E-039 is 40 to 70 m right of the line) |
| `LIMIT_KEYS` at pz 1860, 2099, 2120, 2229 | +-26, 22, 30, 30 | +-46, 58, 58, 50 | the rows beside The Edge, the quad row beside the giant ramp and its landing (catalogue F: the runway is 30 m wide between fences, the quad park four kickers wide). The main line's speed table and times are unchanged (`lines.test.mjs`) |

**Changed tests (scoped).**

| Test | Change | Why |
| --- | --- | --- |
| `mountain.test.mjs`, the Garden's absolute snow | points within 3.5 m of the Garden's new rails are skipped | the small noise layers fade out within 3 m of every feature (`GROUND.NOISE_CLEAR`); everywhere else the Garden's snow is still today's within 2 cm |
| `tiles.test.mjs` | `[64, 832]`, `[128, 448]`, `[0, 2176]` moved from OPEN to FEATURE; `[64, 704]` is OPEN | fields stand on all three; FEATURE checks the same 9,000 triangles and 5 cm on the 1 m grid. `[64, 704]` (the right spur) is the only level-0 tile inside the edges with nothing within 10 m |
| `dense.test.mjs`, beat kinds | a ledge, pipe or tank is a kind of its own, not a rail | the Garden's margin beat is rails and a ledge |

## Controls fix

The owner played the live build on an iPhone (landscape): flips and spins worked, diagonals did not, the shifty
was invisible, a grab on its own did nothing, three flicks did not make three tricks. `tools/touch-check.mjs`
(new) drives the built game with real touch events (DevTools `Input.dispatchTouchEvent` in an iPhone-landscape
context with touch: touchStart, touchMoves along a bowed, imprecise path, touchEnd) and checks every air gesture.
It runs the game on a virtual clock (`?drive=1` now gives the game the driven clock, and the recogniser times every
touch sample by it), so a 95 ms flick is 95 ms of game time however slow software GL is.

`node tools/touch-check.mjs [--only name,…] [--shots] [--out folder]` after `npm run build`.

### What the check found (before: 6 of 30 pass, the same check on the build without the fixes)

| Failure | Cause | Fix |
| --- | --- | --- |
| A grab on its own did nothing; flick then hold never went bigger; a finger kept down off a kicker never grabbed | the recogniser's `tick()` (which starts holds) was never called by the game: no hold ever started from a finger, only from the Shift key | `gestures.tick()` every frame. In the air a still finger holds after `AIR_HOLD_MS` (140 ms); a finger still down from the ride holds 140 ms after the take-off; the hold after a flick counts as that flick's hold for `FLICK_HOLD_WINDOW` (0.3 s), since it begins `HOLD_MS` after the flick (the director used to need both on the same step) |
| The grab-direction drag read as a flick (a 56 px drag over 220 ms passes 34 px in 150 ms) and the grab stayed indy | flicks counted during a hold; the director locked the grab once blended | while holding only a fast stroke (`FLICK_PX` in `HOLD_FLICK_MS`, 90 ms) is a flick, and it ends the hold; the grab follows the drag while held |
| Diagonals 20 to 25 degrees off read as straight (up-left at -104 degrees read up) | 45-degree sectors, and the direction was read at 34 px, where a thumb's arc bends it most | the diagonals' sectors are `DIAG_SECTOR` (55 degrees) wide, the straight ones 35 (this is what fixed the check's strokes: it read the same angles before and after); the direction is also read over more of the stroke (56 px or 24 ms after it qualifies on the snow, 70 px or 34 ms in the air), which takes most of a thumb's bow out of finely sampled strokes (`controlsfix.test.mjs`) |
| Short airs and sweeps missed flicks | 34 px in 150 ms everywhere | in the air 26 px in 180 ms (`FLICK_PX_AIR`, `FLICK_MS_AIR`); the snow keeps 34 / 150 for the steering |
| No trick was named until the landing | names came only with the points | the trick's name pops large the moment it starts (and as it goes bigger), with the chain it scores at |
| The shifty was a 39-degree, 0.3 s blink | `0.75 rad` sine over 0.3 s | out fast, held, back over 0.42 s at 1.15 rad (59 degrees of board), named SHIFTY, with a puff of snow; a tap while a trick turns makes the same twist |
| Three flicks made one big spin (FS 720 grown to 1080) | the director sized the first trick to the whole air, so later flicks only extended it | each flick trick takes at most `CHAIN_SHARE` (0.3) of the air at the take-off, 0.55 to 1.2 s; a flick while one turns is buffered (`trick-queued`) and starts the next the moment it ends; past `HURRY_AT` (70%) of its turn the current one finishes within `HURRY_TIME` (0.1 s). A diagonal is a cork or rodeo 360 from 0.45 s of air (`CORK_MIN_AIR`, was 0.7), at up to 880 degrees a second, tilted 70 degrees (was 40) so it reads as a cork |

A tap or flick that ends a fresh hold scores no grab: grabs count from `GRAB_MIN` (0.1 s) at full blend.

After: 30 of 30 pass. Sizes now: Sister One (2.27 s) and the Kings (2.65 s) give a 360 or a flip per flick and fit
three, plus a grab on the way down; the Last Send (4 s) a 720 per flick; K3 (1 s) a 360 and a 180.

### Changed numbers

| Constant | Old | New |
| --- | --- | --- |
| `GESTURE.FLICK_PX_AIR`, `FLICK_MS_AIR` | (34, 150) | 26 px, 180 ms |
| `GESTURE.FLICK_DIR_PX` / `_MS`, `_AIR` | — | 56 px / 24 ms, 70 px / 34 ms |
| `GESTURE.DIAG_SECTOR` | 45 | 55 degrees (straight: 35) |
| `GESTURE.AIR_HOLD_MS` | (200, never ran) | 140 ms |
| `GESTURE.HOLD_FLICK_MS` | — | 90 ms |
| `TRICK.CHAIN_SHARE`, `CHAIN_MIN`, `CHAIN_MAX` | — (the whole air) | 0.3, 0.55 s, 1.2 s |
| `TRICK.HURRY_AT`, `HURRY_TIME` | — | 0.7, 0.1 s |
| `TRICK.CORK_MIN_AIR` | 0.7 | 0.45 s |
| `TRICK.CORK_RATE_MAX` | (640) | 880 degrees/s |
| `TRICK.CORK_TILT` | 40 | 70 degrees |
| `TRICK.SHIFTY_TIME`, `SHIFTY_AMP` | 0.3 s, 0.75 rad | 0.42 s, 1.15 rad |
| `TRICK.GRAB_MIN` | — | 0.1 s |
| `TRICK.FLICK_HOLD_WINDOW` | — (same step) | 0.3 s |

### Changed tests

| Test | Change | Why |
| --- | --- | --- |
| `controls.test.mjs`, tap and flick told apart | in the air, a hold-start and hold-end around the tap or flick are allowed (the tap or flick must still be the only one, in the right direction, within 100 ms); the hold latency counts from 140 ms in the air | a still finger in the air now holds after 140 ms, so a 150 to 170 ms tap, or a flick after a 150 ms pause, comes after a hold-start; that hold scores no grab (`GRAB_MIN`). Still 100/100 each |
| `tricks.test.mjs`, 30 minutes of random flicks | `trick-queued` counts as a flick answered | a flick while a trick turns is buffered, not an extension; it starts its trick when that one ends (every buffered flick is still finished or absorbed: the started = finished + absorbed check is unchanged) |
| `fun.test.mjs`, the chain | the "flick while turning links the bigger trick" check is now "flick while turning is buffered: the second trick starts when the first ends, a step up" | the redesign the owner asked for: a second flick is a second trick |

New: `tests/controlsfix.test.mjs`: the eight sectors with imprecise angles (diagonals 25 degrees off, straight 15),
bowed thumb strokes 22 degrees off, the short in-air flick, an in-air hold for each grab drag, a finger kept down
through the take-off, a quick tap past the hold delay, three tricks plus a grab on a 2.65 s air, two on 1.9 s and
one on 0.9 s, the buffered flick and the hurry, the shifty's size and hold, two flicks off K6 in the rider.

### The combo window (owner decision)

The line, its multiplier, the trick chain and Flow now survive `SCORE.LINE_OPEN` = 4 s of plain riding after the
last hit (was 2 s), then fade over `SCORE.LINE_FADE` = 1 s: the multiplier, the CHAIN chip and the line bar dim and
blink and the bar turns orange; any hit in that second restores everything; at 5 s the line banks and the chain
clears with it. Flow already drains only once the line is gone. The LINE link keeps `LINK.WINDOW` = 5 s (= 4 + 1)
before it drops a step, and its bar now stays full for 4 s and empties over its last `LINK.FADE` = 1 s.

Score effect (one main-line run, the autopilot): 112k to 120k with no gestures, 541k to 1.31M with its showcase
tricks (the trick resizing alone: 541k to 538k). Lines are longer, so the multiplier counts more names. The medal
thresholds (gold 400k) are unchanged: a player who tricks most jumps now reaches gold more easily. Retuning them is
the owner's call.

| Test | Change | Why |
| --- | --- | --- |
| `tricks.test.mjs`, lines | "banks after 2 s" is now "whole at 3.9 s, open and fading at 4.9 s, banked at 5.1 s" | the new window |
| `tricks.test.mjs`, 30 minutes | lines banked `> 20` is now `>= 3` (it banks 4) | with a 5 s window the Garden's back-to-back laps make a handful of long lines instead of many short ones; the check still needs lines to bank |
| `fun.test.mjs`, the chain | the bank that clears the chain comes after 5.2 s of riding (was 2.2) | the new window |

New in `controlsfix.test.mjs`: the combo window (whole at 3.9 s with its multiplier, chain and Flow, half faded at
4.4 s, restored by a hit, banked after 4 + 1 s with the chain cleared; the LINE bar's fade).

### How to trick

HOW TO TRICK in the pause menu opens a card of the air gestures (tap to go back to the menu): the eight flick
arrows with their tricks (BS / FS SPIN, BACKFLIP, FRONTFLIP, CORK up the diagonals, RODEO down them), touch and hold
with the four grab drags (METHOD up, TAIL down, MUTE left, STALEFISH right, still for an indy), and tap = shifty,
three flicks = the chain, flick and keep down = bigger, hold 0.5 s = tweaked, double tap = boost, keep hitting within
4 s. The first time a player rides on a device it shows for 6 s on its own over the ride, not blocking any touch
(`localStorage` key `junkyard-jam-guide-seen`, read and written in try/catch: blocked storage shows it every
ride). Tools that drive the page (`?drive=1`) or fast-forward it (`&t=`) do not show it (`&guide=1` forces it).
`controlsfix.test.mjs` checks every arrow on the card gives the trick it names and every drag the grab it names.

| Tool | Change | Why |
| --- | --- | --- |
| `tools/shell-check.mjs` | the pause menu has 3 buttons (was 2) | HOW TO TRICK |

### What the check cannot cover

- Real iOS Safari: it is Chromium's touch emulation, so Safari's own pointer-event quirks, the edge back-swipe and
  the 60/120 Hz sampling of a real screen are not exercised (the paths are sampled every ~19 ms).
- How a real thumb moves: the strokes are modelled (eased, bowed 4 px toward the error, 72 px in 95 ms).
- How readable the names, the hint and the twist are on a 6-inch screen at speed, and feel tied to frame rate.
- The fast-forward start: each scenario takes over from the autopilot in the air, not after a player's own ride.


## Dense park, stage 2: the spine fills (FABLE-REVIEW)

The design review `junkyard-proto/v2-dense/FABLE-REVIEW.md` (project folder) measured stages a and b against the
owner's flow rules (`junkyard-proto/park-v2/FLOW-RULES.md`: "dead space is the death of this game", 1.5 to 3 s
between hits, never over 4 s, one rest a zone of 6 s at most): the fields stood in rows across the hill beside the
beats, and the lines rode up to 19.6 s with nothing to use. Stage 2 of its plan (section 3.2) fills each line's
spine: line features in sequence down every lane, built from its tables and then ridden and moved until every line
passes `tests/flow.test.mjs`. Stages 3 to 5 (field repairs, the new Courts and Crane Yard fields, the Funnel row,
the Garden props and the out-run field) follow on the same branch; section 2a (the contour half pipe) and the one
line timer (2d, an owner decision) are the sim side, not built here.

### How it is measured (`tests/flow.mjs`, `tools/flow-report.mjs`, `tools/flow-table.mjs`)

A hit is a take-off from a feature with an id (a kicker, a quarter or bank, a spine; a hip's take-off is named by
the shape under it, since `rider.js` names only unturned kickers), a rail from the hop onto it, or a tow. A gap runs
from the end of one hit (the landing, the rail's end, the tow's release) to the start of the next. On the review's
commit the harness gives the review's own numbers (main 25 hits, median 3.7 s, 20 / 11 / 8 / 5 gaps over 2 / 4 /
5 / 6 s; yard 15 / 9 / 9 / 8; courts 17 / 12 / 8 / 8). Declared rests (`RESTS`): the Proving Line's 24 degree
run-in to King One, The Plunge, the Luge's gully below Fence Hopper.

| Line | Before: median, gaps over 4 / 6 s, longest | After: median, gaps over 4 / 6 s, longest |
| --- | --- | --- |
| main | 3.3 s, 10 / 5, 8.9 s | 2.3 s, 2 / 0, 4.3 s (the King One run-in, a rest) |
| yard | 2.5 s, 9 / 8, 18.7 s | 1.8 s, 2 / 0, 4.2 s (the Luge, a rest) |
| courts | 4.1 s, 12 / 8, 19.6 s | 1.9 s, 2 / 0, 5.5 s (The Plunge, a rest) |
| forkLeft | 2.6 s, 10 / 7, 13.6 s | 2.2 s, 3 / 0, 4.6 s (the pipe's exit, waits on 2a) |
| blockLeft, blockRight | 3.7 s, 11 / 5, 9.3 s | 2.3 to 2.4 s, 2 / 0, 4.3 s |
| provingLeft, provingMiddle | 2.6 to 3.7 s, 11 / 5, 8.9 s | 2.0 to 2.3 s, 1 to 2 / 0, 4.3 s |

### What was built (ids as in the review; where the review's place did not ride, the place that does)

| Where | Line | Features |
| --- | --- | --- |
| Summit | all | WRD0 the drop-in lip; the Tee hips WRT1, WRT2 (the split is a choice of take-offs); main: WRR1 a crest bar (the review's rollers RO1a, RO1 left 5.0 s); yard spill: the spine WRA9, WRR2 a spill bar (in place of the roller RO2: 4.5 s), the spill kicker WRB5 turned -45 down the traverse; courts spill: the funbox WRA4 (12 m), the ridge hip WRB4, the spill kicker WRB6. WRA1, WRA2, WRA3, WRA7, WRA8 removed; the outer kickers moved in to px +-74 to 76 |
| Crossroads, Blocktown, Fork | main | CRK0 (W 8), BTR0 a deck bar onto the Parapet Deck (the review's roller left 4.5 s), BTK0 the Depot step with the lamp BTB-1 as its bonk, FKR0 a down rail after the Big Lean, WAR1 moved onto the line |
| The Flume, Crane Yard | yard | YDK1b the Flume lip (the roller RO4 with an id), YDK4, YDK5 the Plumb (the roller RO7 as a kicker, H 3.5 so it lands inside 1.2 s; its block as the bonk YDH1b), YDR7 the crate bar, YDR6 the Shell ledge on the line through the door, YDW2 the exit ramp widened |
| Top Park (`toppark.js`, new) | yard | TPR1, TPK1 the big table, TPH1 the hip, TPR2 the yellow kink, TPB1 the ball (a kicker, so it has an id), and beside them TPW1, TPK2, TPK3, TPK4, the bank TPQ1 and the rollers RO19, RO20, RO22 to RO24; TRB0 the roll-in wall (review 2a, D-065) |
| The Luge (`luge.js`, new) | yard, forkLeft | LUB1 to LUB4 banks on the bends' outsides (1 m: today a bank's top is a lip the rider airs; 2a's contour walls make them carves), LUK1, LUR1, LUT1, LUR2; GDA0 on the Garden deck |
| Crossroads, Courts, Fork | courts | CTK0, the ramp row CTK4a to d as a diagonal (the line takes CTK4d), the line on the fence wall CTR2, CTR3 moved (10 m, ends 10 m before CTK5), CTR7 the crossbar, CTK7a and b under the hoops (their `via`), CTK8 the Backstop hip, CTR8 the dark box, FKC3, FKC5, FKC1 (M, not L: an L landed 1.3 s onto 6 degrees) |
| Proving Line | courts | PLA7 (12 m), PLA8, PLA16 on the line, PLC1g and PLC2g deck-edge wedges, PLA24 moved (the review's PLR6), PLA22, PLT2 |
| Proving Line, Funnel | main | PLK6 the Crown hop, PLT1 the Funnel table (with PLT2 at 1578: the review's 1588 landed on the deck), GDR0 and GDR2 just above the Garden deck (on it, they stood in the deck's run-in and the right tow's release) |
| Last Send | main and all | LSK2 the chute wedge, LSB0 the array ramp as a face S on the 22 degree out-run at 2194 (an M at 2206 flew 2 s onto 8 degrees) |
| Branches | | blockLeft: from CRK0, around the left parapet, the rainbow BTA8 (the old line rode into the Depot's wall), BTR8, BTA19; blockRight: from CRK0, BTA5, BTA18; forkLeft: FKB6, FKR1, the Top Park's roll-in; provingLeft and provingMiddle: PLK7 the channel hop, PLK1 moved to 998 |
| Garden | yard, courts | the yard rides K5 straight, W5 onto D5's roof rails and The Edge row's LSA3; the courts P3, P4 and LSA4 |

Field features a line now uses carry `alt: false` (the `kick`, `rail`, `wall`, `bonk` helpers take it). Wall rides
BTWR1, BTWR2, BTA4 carry `friction: 0.6` (review 2b): BTWR1 left the main line at 30 km/h, now 36 and more. New
quarters and banks carry `contour: true` for the sim side's contour walls.

### Changed numbers

| What | Was | Now | Why |
| --- | --- | --- | --- |
| Powder at the Crossroads | px -170 to 170, pz 436 to 530 | px -58 to 58, pz 436 to 480 | review 3.2: the bench drained every lane |
| Powder after The Step-Up | to pz 1620 (centre and left) | to 1575 and 1552 | review 3.2: the Funnel row stands there |
| Rollers | RO1 at 56, RO2 at (-70, 110), RO4, RO7, RO9 | RO1 at 20, RO2 at (-52, 132); RO4 and RO7 are kickers; RO9 removed (FKR1 runs there); RO19, RO20, RO22 to RO24 new | |
| PLA20, the powder bank | lip px 20 | lip px 34, `contour` | the Funnel's pink bank (F-084); PLT2 stands at px 12 |

### Changed tests (scoped)

| Test | Change | Why |
| --- | --- | --- |
| `lines.test.mjs`, the main line | JUMPS and RAILS_RIDDEN list the spine fills | they are line features, landed in their zones in 20 of 20 runs |
| `lines.test.mjs`, the rhythm | N01's median 3.8 to 5.5 s and "a rest of 5 s in every 30 s" replaced by a median of 1.5 to 3.8 s; no gap over 10 s outside the Garden stays | FLOW-RULES (the owner's) supersede N01; the end-to-start gaps are `flow.test.mjs`'s |
| `lines.test.mjs`, the side lines | yard and courts jump lists with their fills and The Edge row's LSA3, LSA4 (not LSK0); windows yard and forkLeft 135 to 175 s, courts 135 to 180, the lane switches 120 to 165 | measured: yard 167 to 170, courts 173, forkLeft 166 to 168, blockLeft 161 to 162. The main line stays inside 120 to 160 (157 s) |
| `lines.test.mjs`, reachability | WAR1, YDR6, CTK4b at their new places | moved |
| `speed.test.mjs` (the bare lane) | leaving the Crossroads 60 to 66 km/h (was 37 to 40), Blocktown at 600 50 to 58 (was 32 to 50), the Funnel at 1595 48 to 56 (was powder, 35 to 47) | the powder trims; on the lines the Crossroads governors set the speed |
| `park.test.mjs`, rail lengths | the line rails of the fills listed; field rails on a line take their own `len` | new and moved rails |
| `dense.test.mjs` | the 4 m rule dropped (every alternative still has a beat) | review 3.1 rule 3: it kept the fields out of the gaps |

New: `tests/flow.test.mjs` (every line, four wobble seeds: no gap over 4 s outside a declared rest, rests 6 s at
most and one a zone, no respawn, never into a building's side; medians 1.5 to 3 s; 8% at most in gaps over 4 s; four
airs of 1.8 s and more per macro lane) and `tests/conflict.test.mjs` (footprints of different groups 2 m apart
outside the Garden, with the designed touches named; every air of every line keeps 1.5 m from solids and rails of
other groups while under 2.5 m, lands 3 m from them and 1.5 m from other kickers' ramps; an air of 1.2 s and more
lands on 12 degrees or more, with the exceptions named; wall rides and quarters leave at 36 km/h or more).

### Small moves the tests asked for

- FKR0 stands at (-35, 797) to (-33, 811): at (-32, 797) the hop off the rider's turn out of BTWR2 flew past it.
- The Smokestack PLP0 runs pz 1016 to 1035 (was 1009 to 1028, same 19 m): the Anvil's roll-off now lands at 1014, past
  the rail's old start, and the late hop-on missed it in 12 of 21 wobble runs; now 0.
- The yard's spray tag YT4 (on TRQL) is at pz 1032 (was 1049): with the roll-in wall the yard meets the left wall
  there.
- The bare lane (`JJ_BARE_LANE=1`) leaves out the Funnel bars GDA0, GDR0, GDR2, which stand on its centre.
- `lines.test.mjs`: forkLeft's pipe count is 3 walls after the roll-in (was 4: it now drops in off TRB0 and meets the
  right wall first; 2a rebuilds the entry); the rhythm counts any air of 0.6 s or more as a hit (hips, spines and
  banks have no id).

### Not done in stage 2

- forkLeft's last pipe wall to the rail field is 4.6 s (`flow.test.mjs` PENDING): the review's 2a rebuilds the pipe
  and its exit (TRK4, the exit rollers), the sim side.
- Rotated kickers, spines and banks take off with no `from` id in `rider.js`, so they do not name or score: the flow
  harness names them from the shape under the rider. The sim side should name them.
- The alternatives' part of the review's flow test (each field option ridden from its lane and timed to the next
  hit) waits for stage 3, the field repair.

## Dense park, stage 3: the field repair (FABLE-REVIEW 3.3)

Stage 3 measures every field option the way the review did (section 1.2): ridden from its line with dense.test's
method (now in `tests/alts.mjs`, shared), then from the end of its hit the nearest take-off ahead inside a 19 degree
cone, timed along the rider's own ride on (it speeds up on a face, slows on a bench). `tools/alt-report.mjs [zone]`
prints it; `tests/flow.test.mjs` fails any option whose next is over 4 s. Options a line rides (`ON_LINE`: WRA9,
WRA4, PLA7, PLA8 and so on) are the line's, measured by the line part. The finish line counts as the last row's next.

Measured with that harness on the stage 2 commit: 81 options over 4 s (Windlip 11 of 11, Proving Line 20, Last Send
19). Now 0, except six listed in `ALT_PENDING` with their reasons: PLA15 and PLA17 run into the declared rest (the
King One run-in), CRA15, PLA20, PLA21, PLA27 wait for stage 4 (the Crane Yard field, the Funnel row).

| Zone | Change |
| --- | --- |
| Windlip | WRB3 in line below the spine WRA9; WRB7, WRB8 moved in (off the yard and courts spills, which they had stood on); face wedges WRM1 to WRM5 half way down the face on each sub-lane (WRM5 a hip toward the Flume) |
| Three Sisters | BFC1, BFF5, BFF6 and the spur quarter BFF3 removed (litter, 1.4); BFF4 12 m down the face; BFM1 a wedge on the left spur's lane where BFF5 stood; BFM2, BFM3 wedges on the Haul Road between Three and the Crossroads; BFC6's hip turned 10 degrees (was 20, it threw the rider off every lane) |
| Flume, Backcountry | a take-off half way between the rows and one on the middle row on each sub-lane: FLM1 to FLM6, BCM1 to BCM4 |
| Crossroads | three benches: the lane features within 26 m of YDK4, CRK0, CTK0 in staggered rows at about 494 and 514; CRA5, CRA6 removed; CRA15 a table on the yard's bench (C-031) |
| Blocktown | BTA22 after the Knoll kicker, BTA23 after the Lean bar, BTA24 on the right sub-lane before the first wall ride (3.3's list) |
| The Fork | FKC2, FKC4, FKC6 removed (right of the courts' diagonal, 9 to 11 s to the next); FKA8 a wedge on the table's lane |
| Top Park | TPK2 in line below TPW1; TPK3 a hip toward the ball TPB1 (the left jump line ran 15 s to the pipe); TPQ1 nearer the pipe (lip -74, pz 922 to 940): it now turns the rider into the left wall |
| Proving Line | the far row in to px 35 and 46 (3.3: it landed beside the King planes; PLCid removed), the corridor rails 26 m ending 23 m before the corridor kicker, the deck rails half way between the rows (z + 56); PLA3, PLA4, PLA23 moved onto their lanes |
| Last Send | LSA5, LSA8, LSA9, LSA15, LSC1, LSC2 removed; LSA16 to LSA18 face wedges at 1930 to 1970; LSA19, LSA20, LSA21 in the chute; LSA22, LSA23 runway bars into the quads; LSC6, LSC7 wedges on the giant landing's flanks; the out-run staggered (LSC3 to LSC5, the bars at +-40, 2246) |
| Scrap Garden | GDA7, the post bar after the margin kink (F-081) |

Beats: BFF1, BFF2 now stand beside Sister Two and BFF4 beside Sister Three (their old beats FACE1 and FACE2 had only
kickers left); the landing kickers' beat is the array (ARRAY). `conflict.test.mjs`'s exit check names wall rides by
`/WR\d/` (it caught WRB8). Usable features: 378.

## Dense park, stage 4: the new fields (FABLE-REVIEW 3.3)

| Where | Built | Not built, and why |
| --- | --- | --- |
| The Funnel (C-082) | FNK1 (M, -28), FNK2 (S hip turned left, -16), FNK3 (S, 22) at pz 1580 to 1584, in a row with the tables PLT1, PLT2, the Luge's LUT1 and rail, and the pink bank PLA20 at its right edge; GDR3, a bar at the deck's right edge 8 m clear of the right tow's release (bare lane leaves it out) | the review's (-44, S): the yard line's rail LUR2 runs there |
| Crane Yard (C scenes C to F) | YDA1, YDA2 the tower and shed as roof rides with snow ramps; YDA4 the shell wall's bank; YDA5 a table; YDA6 the Plumb's bank; YDA7 the butterfly wall ride on the graffiti wall; YDA8 the crates rail; YDA9 a kicker beside the Shell; YDA10 the pavilion rail; YDA12 the slab wall's ledge; YDA13, YDA14 the Spiral's side rails (its straight first part: curved all the way they threw the rider off toward nothing); YDA15a to c the rail terrace; YDA16a, b the twin rails (one a ledge); YDA17, YDA18 a kicker and a bar from the terrace into the Top Park's table | the Shell's downhill wall ride (C-049: the exit ramp YDW2 stands there), the second stair rail (C-058: the line's YDR4), the roller C-027 (CRA15, the Crossroads table, stands there) |
| The Courts (D scenes C to F) | CTA1 the wide wedge table, CTA2 a small wedge, CTA4a, b the court side banks, CTA7 the deck's wedge, CTA8a, b the 40 m wall's halves as ledges ridden diagonally | the snow hip (D-033: on the bench it left the rider at 22 km/h with nothing in reach), the shed roof (D-020: the white box CTF1), the pool bowl (D-018, terrain), the kinked rail, the L-ledge, the lower handrail (D-040 to D-042: the line runs there) |
| Top Park | TPWR1 the wall ride on a 12 m, 3.3 m slab TPD1 past the wedge TPK4 (D-055) | |
| The Trough | | the deck tables reached by airing out of the pipe and the long down rail (D-072): out of the pipe today nothing reaches them (a down rail at -110 ran 120 s to the next hit); they wait for 2a |

`dense.test.mjs` floors: Crane Yard 22 (now 28), The Courts 24 (26), The Luge 8 (9); The Trough's 18 waits for
2a (11). `ALT_PENDING` now lists only PLA15 and PLA17 (the King One run-in rest).

## Dense park, stage 5: the bottom (FABLE-REVIEW 3.3)

The out-run's staggered field was built in stage 3 (LSC3 to LSC7, the array, the bars at +-40). In the Scrap Garden
(rails only; its snow and its tests stay): the twin tubes GDA9, GDA10 (F-070) beside the margin rail, and the post bar
GDA7 (F-081, stage 3). Not built: the hump rail (F-074) and the four-bar row (F-078), which at px 52 to 56 stood on and
behind the tank quarter Q1 (the Garden's place test caught it), and the exit bars at pz 1824 to 1838, which stood
across the laps' traverse to the tow gates at (+-50, 1826) (the random-gesture laps missed their gates and rode on
over The Edge). From pz 1555 to the arch no line has a gap over 4 s except The Plunge, the declared rest.

What remains of the review is not layout: 2a (the contour pipe, its exit and the Trough's deck tables), 2d (the one
line timer, the owner's decision), and stage 6 (instancing and the triangle budget: no perf run was made here).

## Dense park, stage 6: the budget (FABLE-REVIEW 3.4)

`tools/perf.mjs --ride` (medium tier, 4x CPU slowdown) on the main, yard and courts lines, after the merge of the
sim side's work. Before: the snow was over 110,000 triangles in seven zone rows (Three Sisters 134k and 255k in all,
the Flume 127k, Backcountry 125k, the Trough 121k, Blocktown 115k, Windlip 114k, the Proving Line 113k). Draw calls
were 56 to 87 of 120 everywhere.

| What | Was | Now | Why |
| --- | --- | --- | --- |
| Level-0 refinement | a 128 m level-1 block swaps to its four tiles at once | tile by tile: a refined block draws each 64 m quarter as its level-0 tile when that tile is within `L0_RANGE` and built, else as a level-1 quarter mesh (the 4 m grid cut to 64 m, built once the block is in queue range; `buildCoarse(..., { size })`) | The whole-block swap drew up to 16 level-0 tiles in view (77,000 triangles at pz 424). Lowering the radius alone moved the Sisters from 134k to 129k. Before a block's quarters exist it refines whole, as before |
| `l0Range` (medium, low) | 110 m | 90 m | With tile-by-tile refinement the Sisters went to 112k |
| `L1_RANGE` | 400 m | 340 m | The last 2,000 on the Sisters and Windlip (level 1 was 42 to 49k) |
| Instancing (3.4's list) | | not done | Draw calls peak at 87 of 120 and the props' triangles are inside the budget, so it buys nothing measurable now. It is the first fallback if the sim side's pipe sides or later props add calls |

After, worst per line: snow 109k (main), 98k (yard), 98k (courts); in all 233k, 218k, 214k; calls 87, 84, 81; worst
frame 42.7 ms. `perf.mjs` still reports `ok: false` for the build slice only (one to two frames over 6 ms in a few
zones, 9.4 to 15.6 ms), the host noise step 3 recorded; the 99th percentile is 2.3 to 8.8 ms.

### Merging the clusters, physics audit and flat-landing pass

Stages 4 and 5 had not gone into the main branch before it took the kicker clusters (stage B2), the world-object
moves, the physics audit (solid containers and buildings, the launch law) and the flat-landing pass (PR 60). Merged
both; the base's refits win (TPK4, GDR2, the Kings' deck rails) and its Funnel cluster replaces the stage 4 Funnel
row (the same ids FNK1 to FNK3). Taken out because they no longer worked with the rest:

- Crane Yard: YDA2 (the shed: 10.6 s to its next hit), YDA6 (lands on YDR7, out at 26 km/h), YDA7, YDA8 and YDA9 (each ran
  into the now solid Shell, YDD3). YDA10 and YDA12 tie to YDR5. YDA1 and CRA15 are back on flow.test's ALT_PENDING
  (6.8 s and 4.2 s to their next hit until the yard is refilled).
- The Courts field (CTA1, CTA2, CTA4a, CTA4b, CTA7, CTA8a, CTA8b): a bank had no approach, another left at 30 km/h,
  the two wedges broke the one-bare-kicker rule beside the cluster, and the ledges moved the line samples so that
  LSB1 lost its approach. The Courts floor is 20.
- Top Park: the slab TPD1 and its wall ride TPWR1 (TPK3's ride-away ran into it). GDR3 (the bar for the old FNK3).
- tests/rideall.test.mjs: GDA2's crash and TPK1's flat landing no longer happen (the twin tubes and the Top Park field),
  so they come off its known list.

### The Courts street field (lane theme: Courts = STREET)

Rebuilt on the audited physics, jib only (FABLE-LANE-THEMES-PLAN 3.1, 4.4): the bar CTA2 by the fence corridor, the
press box CTA1 (pad top) left of the court stairs outside the tennis court's fence, the bar CTA6 on the lower court
past the hoops' landings, and on the left below Buzzer Beater the bar CTA7, the ledge CTA8 and the kinked rail CTA9,
in a row that points at the Fork's rim hip FKC3. Tried and measured out: a manual ledge inside the tennis court and a
second stair set with its handrail (the chain-link fence, physics audit C3, stands between them and the line), ledges
on the flat courts (out at 22 and 32 km/h), and a press box after Buzzer Beater (7 s to the next hit). The Courts
counts 26 usable features (floor 26).

### Courts street lane: the line itself, the Crane Yard's east lot, the Top Park slab

On top of the street field above (FABLE-LANE-THEMES-PLAN 3.1, 4.4; recipe FABLE-FEATURE-PLAN R1 to R8). The field
gave the Courts its side jibs; this makes the courts line itself ride as a street lane, and puts back the Crane Yard
and Top Park pieces PR 59 took out.

- **The courts line** (`index.js`, `courts.js`): a gas main CTR9 (a steel pipe) on the Crossroads bench after the roller;
  the net rail CTR3 angled so the line runs on into the stair rail CTR5 (the line no longer takes the Baseline drop
  CTK5); a court kerb CTR11 on Buzzer Beater's landing (it ran 5 s to the Backstop); and the Backstop's return rides
  a kinked rail CTR10 in place of the snow hip CTK8 (wall, rail, box). The Fork: the Rim kicker FKC1 out for a rim
  rail FKC7 (`fork.js`); the Proving Line: the kicker PLA8 is a funbox (`proving.js`), and PLA16 a lower step (the
  variety rule R2 against WAK2). The courts line is now AIR 16 / JIB 19 / TRANS 1 (44 / 53 / 3 %), five rail kinds,
  173 s, no respawn; cosine main ~ courts 0.95 (was 1.00). `themes.js` L0 and L2 STREET bands move to JIB 50 % and
  up, AIR 48 % and down, to hold that.
- **More street pieces in the field**, where the field above left ground open: the bench handrail CTA10 by the white
  box, the picnic ledge CTA12 on court 1, the press pad CTA14 (`pad: true`) and the step ledge CTA18 right of the hoops
  before Buzzer Beater. The white box CTF1 is a pad too. The field's row CTA7 to CTA9 hangs off the court kerb CTR11
  now (its beat CTK8 is gone). Three more I had (a bank rail, a court kink, a bench kink) stood where the field's
  CTA2, CTA6 and CTA8/9 are, so they are not built.
- **The Crane Yard's east lot** (`craneyard.js`, px -90 to -63, pz 655 to 790): the site shed YDA2 (a roof ride with
  its ramp YDA2r), the crates rail YDA8, the butterfly wall YDA7 on the graffiti slab YDA7s, the lot bank YDA6, the lot
  kicker YDA9 (a 20 degree hip) and the lot bar YDA19. The yard's floor goes 21 to 27.
- **Top Park**: the slab TPD1 and its wall ride TPWR1 at (-110, 906), clear of TPK3's ride-away (why PR 59 took it
  out) and of FKB5's way back to the yard line.
- **Score stakes** (`score.js`, LANE_STAKES) are not changed: the plan ties the rail x2 to trick stage 1.

Ridden with `tools/ride-all.mjs` (three speeds, the line and 1.5 m either side): every new piece 9 of 9 except
the court kerb CTR11 (7 of 9: from 1.5 m left of the line at line and fast speed the rider lands Buzzer Beater past
its start; on the line itself 40 of 40 wobbled courts runs ride it) and the field's CTA6 (8 of 9, fast and 1.5 m
left). Next hit under 4 s for all but CTR11 (4.0 to 4.4 s, the harness counts its next hit as the dark box; the
Backstop and its kink come first on the line). Known-problem list (`rideall.test.mjs`): CTQ1's slow-out is fixed and
comes off; CTK7a's dead-after goes on (the harness's only clean start for it is on the main line; from the courts line
CTA6 follows in 1.6 s). `flow.test.mjs`: the Garden ledge GDA6 joins ALT_PENDING (3 of its 4 starts ran 63 s to the
ARCH on the base branch already; the fourth flips with a 0.2 m move of a courts sample), and the median gap check
leaves out transfers (gaps under 0.2 s). Floors (`dense.test.mjs`): Courts 30, Crane Yard 27.

## Pipe and take-off ids

The sim side of FABLE-REVIEW (sections 2a, 3.5): take-off identity, the contour half pipe and the scoring the
layout depends on.

### Take-off ids

`rider.js` named a take-off only by an unturned kicker's box (`kickerAt`), so hips, spines and banks left with no
`from`: they did not link the LINE or name the air. Now `kickerAt` tests a turned kicker in its own frame (so a
hip also gets the mountain kicker's launch along the lip, and the rail hop-on stays off on its run-up), and
`takeoffIdAt` names a take-off from a kicker, then a spine (either side of its ridge), then the quarter or bank
under the rider. Measured: all 23 hips name at 10 and 14 m/s (at 18 m/s on a face several are reached by a
terrain hop first, as before), WRA9 and FKB6 at 10 to 18 m/s, every bank that is aired.

New: `tests/takeoffs.test.mjs` (hips found in their turned frame; hips, spines and banks take off with their id;
a named take-off links). No existing test changed.

### The contour half pipe (FABLE-REVIEW 2a)

Before: The Trough's walls launched the rider at 40% of their height with a fixed 11 m/s up, so the run was 4 hits,
4.5 s apart, at 41 to 47 km/h, and nothing followed the wall. Now a quarter or bank with `contour` is ridden in
cross-section with the rider's own energy (`rider.js` `stepWall`, config `PIPE`):

- The rider keeps two speeds on the wall: up its profile (`ws`) and along the pipe (`va`). Gravity on the profile
  is the air's gravity times the slope's cosine, so what the wall takes the air gives back; the profile loses
  `FRICTION`; `va` follows the lane's speed rule.
- The rider rides up until `ws` runs out (a carve: event `wall` kind `carve` with its top) or reaches the lip. At
  the lip under `AIR_MIN` it rolls over and back (a lip slash, `wall` kind `lip`); above it, it takes off
  (`takeoff` kind `quarter` with the wall's id). A quarter's air drifts inward so it comes back down `REENTRY` m
  inside the lip; a re-entry projects the 3D speed onto the wall; a landing from the floor splits the speed into
  along and up the wall (its size kept).
- The push-off: a tap or flick in the gold zone (the last `POP_TIME` s before the lip, drawn as gold chevrons
  under each contour lip, `fx.js` `buildWallZones`) adds `POP_UP` up the wall and scores a perfect pop; earlier
  on the way up it adds `POP_UP_EARLY`. A flick starts its trick at the take-off, so it leaves the lip already
  turning. One pump a wall: a steer stroke on the lower half of the transition adds `PUMP_UP`.
- Steering on a wall carves (turns speed between along the pipe and up the wall, never past straight up or down).
- On the pipe floor with the finger still, the heading eases toward `ASSIST_ANGLE` to the wall ahead; above the
  roll-in wall TRB0 the assist aims at TRB0 (`ROLL_IN_LOOK`), so the first hit in the pipe is that wall.
- A pipe wall's `va` over `VA_MAX` eases back at `VA_RELAX`: the drop along the pipe in each air would otherwise
  feed the next wall and the airs would grow without end. Only `pipe` walls: banks and roll-ins keep the lane's
  speed.
- Where the wall's end taper leaves under `TAPER_EXIT` of its height, the rider leaves the wall; where another
  shape stands higher (two walls meeting) it rides on over it as snow; going up a wall it can still hop on a rail
  whose start is on it (YDWR1 off YDQ2).

Constants against the review, measured on the yard autopilot from the roll-in: ASSIST_ANGLE 54 degrees (review 48;
at 48 every wall is a carve under the lip, with FRICTION 0.45 or 0.8), FRICTION 0.45 (review: start at 0.8; at
0.8 with 54 degrees the airs are 0.8 to 1.3 s, at 0.45 they are 0.9 to 1.5 s, on the 11.3 degree floor), and
VA_MAX 13.5 m/s with VA_RELAX 3 (not in the review: it sets the floor speed and the air size). AIR_MIN 3,
POP_UP 2.5, POP_UP_EARLY 1.2, POP_TIME 0.30, REENTRY 0.3, CARVE 0.8, LINK_TOP 0.6 as the review gives them.

`contour` defaults to every quarter and bank outside the Scrap Garden (`q.contour ?? q.zone !== 'garden'`), so
the Garden's Q1 and Q2 keep their launch and the layout thread's quarters and banks need no edit here; a layout
can set `contour: false` to keep a launch.

Layout (only the pipe, as the plan allows):
- `trough.js`: TRQL and TRQR lips at px -97 and -73 (24 m apart, an 11 m floor), H 6, R 6.5, a 4 m deck
  (`deck`, read by `footprints.js` `quarterExtent`, default 1.5), `contour: true`; `minUp` and `landTurn` gone.
  `PIPE` is px -97 to -73. TRK4 (the pipe-exit kicker, D-068) at pz 1169, not the review's 1158, which stood on
  TRQL's end taper (to 1160). TRB0's lip moved from -99 to -97, in line with TRQL's lip: at -99 TRB0 stood on
  TRQL's deck and flung the rider off TRQL's upstream end. TRB0 is not in the plan's list of pipe pieces; it is the
  pipe's roll-in wall and could not stay where it was once TRQL moved out.
- `mountain.js`: TROUGH_KNOTS 920:-251.20, 962:-270.00 (was 960:-254.59, 972:-258.96): a 24 degree roll-in to the
  pipe and an 11.3 degree floor (was 15.2), so the walls set the speed, not the slope. The exit rollers (D-069)
  RO12 (-78, 1158), RO13 (-76, 1170) and a new RO12b (-78, 1182), all 7 by 5 m and 1.0 m high (were two 1.5 and
  1.8 m rollers at -85 and -82).

Score (`score.js`): a lip slash scores LIP SLASH (`SCORE.LIP_SLASH` 100) and a carve that tops out at LINK_TOP of
the wall's height or more scores WALL CARVE (`SCORE.WALL_CARVE` 50); both link the LINE as features.

Autopilot: hands off on the pipe's floor, its walls and the air over it (the assist and the walls make the
weave), except on the floor's last 12 m, where it steers for its line again toward what follows (TRR1 or TRK4).
On any other contour wall it lets the wall carry it up and steers for its line on the way down. With its showcase
tricks it pumps each pipe wall low on the way up and flicks a trick in the gold zone, not on the pipe's last 30 m
(a popped air there flies out of the end over TRR1).

Measured (autopilot, yard line from the roll-in): entry at 64 km/h, TRB0 then 5 alternating walls, a wall every
3.1 s, airs 0.5 to 1.8 m over the lip, floor 64 to 72 km/h. Idle at 17 m/s and 45 degrees: two lip slashes then
airs of 0.5, 0.8 and 1.7 m. A shallow 30 degree line only carves. Lines: yard 165.3 s (was about 168), forkLeft
163.3 s (was about 168); the forkLeft pipe exit is 3 s or less to TRR1 (was up to 5.5 s, a declared PENDING).

Test changes, and why:
- New `tests/pipe.test.mjs` (10 tests): the idle weave (walls alternate, cadence 2.5 to 3.5 s, take-offs only at
  the lip, floor 58 to 76 km/h, airs 0.2 to 2 m), energy (no wall tops out over its ideal, exit speed within 12% of
  entry), carves first at 13 m/s, carve then lip then air as speed rises, a tap in the zone adds 0.25 to 0.5 s of
  air and a flick's trick starts at the take-off, 200 steered airs all land on the wall or its deck, a shallow line
  only carves, 30 minutes of random gestures with no respawn, the Garden's quarters not contour, the yard
  autopilot's entry.
- `tests/flow.mjs`: a contour wall ride is a hit from the rider's entry onto the wall to its exit, when it is a
  lip slash, a carve to LINK_TOP or an air off the lip (before, only a take-off was a hit, and the wall ride before
  it counted as gap). A box wall met (`wall` with no `kind`) is still a crash.
- `tests/flow.test.mjs`: the PENDING forkLeft TRQR to TRR1 (5.5 s) is gone: the gap it waited on is fixed. No
  other change.
- `tests/lines.test.mjs`: a carve or lip slash on a wall is a wall hit; pipe walls raised, yard 4 to 5 and forkLeft
  3 to 4 (tighter: the contour pipe gives them). A stale comment (hips, spines and banks without an id) fixed.
- `tests/alts.mjs`: a contour wall's alternative is also hit by a carve or lip slash on it, and its approach rides
  the wall and back out onto the snow (an approach aimed past the lip steered the air out over the deck; LSA6).
  The exit is where the rider leaves the wall.
- `tests/takeoffs.test.mjs`: the bank case rides LUB1 at 18 m/s and BTB2 at 14 (was LUB1 and BTB1 at 18): BTB1 is
  now carved below its lip at that approach, a contour bank doing what it should. `firstTakeoff` also takes a
  named take-off under 0.5 s of air (a small hip). TRK4, a new hip, starts 6 m up its run, not 12 (12 m back is
  on TRQL's wall).

## Smooth trick animation

The build of `/mnt/project-files/junkyard-proto/v2-rider/FABLE-ANIM-ASSESSMENT.md` (the owner: "this animation looks
janky, quite awkward and glitchy. It should look smooth and flow"). Each stage is judged by the jank report.

### Stage 0. The jank report

- `src/render/riderFrame.js` (new, pure) holds what `game.frame()` did to turn the simulation into the drawn rider:
  interpolation, the slash twist, the animator, the landing squash and the trick rotation (now a quaternion,
  `out.q`, which `riderView.update` takes as `trickQ`). `game.js` calls it; so does the report. No visual change.
- `tests/jank.mjs` is the engine: the real simulation, `riderFrame` and the chase camera, repeating the game's frame
  (fixed 1/120 step, hang time, the PERFECT POP hit pause, real `dt` for the camera) on eight scripted airs of the
  `main` line: `cork1440`, `spin540`, `flip`, `plain`, `lateSpin`, `grabSwitch`, `perfectPop`, `rail`.
- `tools/rider-jank.mjs` (rewritten) prints the J1 to J14 table, per-scenario tables at any fps and jitter, and
  PNG frame strips (`--strip dir`, `?view=rider&set=strip` draws pushed frames with the real view and camera).
- `tests/riderJank.test.mjs` asserts the plan's pass marks. A metric whose stage is not built yet runs as a
  node:test `todo` (`DONE_STAGE` in the test): measured and printed, its failure does not fail the suite.
- Readings of the plan's metrics: J1's "must-finish and landing frames" are the frames the trick filter marks as
  forced and the first 0.25 s after touchdown (J1all, <= 6 deg, covers every frame). J2 is the step of the cork
  axis angle (before: of the sim's tilt). J10 is the rms of each frame's shown turn rate (per sim second) against
  the mean of the 9 frames around it, cork1440 0.4 to 1.9 s, so hang time and the hold's change of pace are not
  counted as unevenness (before, same measure: 35%, 44% with jitter, 50% at 120 fps; the assessment's global
  sd/mean gave 16, 28, 20). J11 compares at the same shown (interpolated) time. J13 is a standing 1.7 m figure at
  the rider projected on the screen, from 0.15 s after the take-off; before it measures 4.5 to 5.0%.

### Stage 1. Rotation continuity

- `src/render/trickPose.js` (new, pure) filters the sim's rotation into the shown one; `riderFrame` interpolates the
  sim's yaw and pitch by the step's alpha (not across a take-off or landing) and feeds it. `tricks.view()` gains
  `target` and `progress` (read-only; scoring untouched). The view ignores the sim's `tilt`.
- Built as planned except: `TRICK_POSE` lives in `trickPose.js`, not `config.js` (another build edits config.js at
  the same time; one place for the filter's numbers). `ACC_MAX` is 5000 deg/s2 (plan: about 6000), so a cork whose
  axis is still tilting in stays under J1's 2 deg. The follow is a critically damped tracker of the sim's angle
  and rate (time constant `LAG`), not the plan's first-order catch-up, which rings under an acceleration limit.
- Added numbers: `TAIL_DECEL` 3000 deg/s2 (the turn brakes into the trick's end at most this hard, from the
  remaining turn including the sim's own, so the last half turn eases out instead of the sim's dead stop; while
  the hold can still add a half turn it brakes late, at `ACC_MAX`, so a growing cork keeps an even pace),
  `FORCE_WITHIN` 0.5 s (must-finish looks at the whole turn left, sim's included, only this close to touchdown
  while the sim still turns), `ACC_LAND` 20000 deg/s2. The landing unwind is a critically damped spring from the
  shown rate (settles in about `SNAP_TIME`), not a cubic ease from rest, so an unfinished spin does not stop and
  reverse in one frame.
- The landing squash fades out while the landing still unwinds more than 5 deg (plan 1.5, the "skip" option).
- Switch flips: the plan's order puts the switch turn last, so a flip turns the same way in the world whether
  riding regular or switch (before, switch reversed it).
- J11's mean stays a todo until stage 2: body-space landmarks are the pose alone, which this stage does not touch.

### Stage 2. Grabs and IK

- The nine grab clips (`board_grab_*`, `board_uber_rocket`) are keyed in the video family (`riderAnimVideoData.js`
  `grab`, baked in `riderAnimClips.js`, dur 0.6, hold 0.3 to 0.6, two breathing keys) under the same names: still
  42 clip names. New key fields: `gH`/`gM` (a hand holds a mount), `kp` (the knees' pole).
- Changed from the plan: our figure's arms are 0.435 m against 0.65 m legs, and with hip-to-ankle kept over 0.34 m
  a hand cannot reach the board with the plan's shape (knees 95 to 105, board lifted 0.16). A grid search over
  the key's numbers found shapes that reach: knees 96 to 112 deg, hips bent up to 30 deg, the spine curled 90 deg,
  the board forward under the chest and turned up to 25 deg toward the hand, hip flexion under 130 deg, thigh twist
  under 50. The tail grab holds the toe edge behind the back foot (`toeBack`) and the rocket the toe edge in front
  (`toeFront`), both 45 deg of pitch for the rocket: the tips are out of reach. Mute and nose stop up to 5 cm short.
- The grab layer: each hand's reach is a critically damped spring (exact for any dt), the hand follows an arc
  through a point out and above the grip, the body shape weighs in as the reach squared, grabs cross-fade by
  `GRAB_BODY_MIX`, a same-hand change glides the grip, a change is taken after `GRAB_SWITCH_HOLD` and at most every
  `GRAB_SWITCH_GAP`, tweaks turn the board per grab (no japan/melon takeovers), the rocket needs a calm air.
  Springs are defined by the time to 80% (w = 3 / T). Numbers changed to keep a hand's travel under the per-frame
  limits: `GRAB_IN` 0.35, `GRAB_OUT` 0.35 (plan 0.22, 0.18), `GRAB_MOUNT_GLIDE` 0.2 (0.12). New: `GRAB_BODY_MIX`
  0.5 s, `GRAB_LET_GO` 0.7 s (the hands let go this long before touchdown so the body is open to spot the landing;
  the sim's grab still scores to `AUTO_LEVEL`), a soft reach limit at 88% of the arm.
- Arms on the board solve with a fixed pole (out, down, back in the chest's frame: upper-arm twist under 35 deg).
  In the air the knees' pole is fixed (over the toes and up, `legTo` in `riderAnimKeys.js`, a copy of the vendored
  solve with a given pole; `src/vendor/apex/` untouched), blended in over 0.15 s after take-off. The plan's "seed
  the thigh and knee" read as this pole: a written seed is relative to the hips, which the grab shapes bend 30 deg.
- `reach()` is `softReach()`: hip joint to ankle eases toward 0.34 m (soft 0.04). A trick-start fades the pop out
  over 0.10 s. One-shot fades are smoothstepped. The animator reads the turn rate from the shown rotation.
- Still open after stage 2 (todo in `tests/riderJank.test.mjs`): J3 to J6 (a grab's reach still moves a hand up to
  12 cm and a bone up to 18 deg a frame, and the take-off pop gives a 7 cm second difference), J11 (a grab starts on
  the first frame after the sim asks, so 30 fps starts its reach up to a frame off: mean 1.5 cm).

### Stage 3. Layers and phases

- The air's base clips weigh in from the shown turn rate (`tp.omega`, between `SPIN_FROM` 200 and `SPIN_FULL`
  600 deg/s): the tuck for every kind of rotation, the spin clips' arms at half weight, and over the last
  `SPOT_BEFORE` the body always opens for the landing.
- `layerAir()` in `riderAnim.js` spreads the rotation over the body: the chest (12 deg, 28 winding up) and head
  (25, 40) lead the turn, the chest counter-turns 15 deg as it slows, the board trails a wind-up 14 deg and swings
  10 deg past a stop (critically damped, settles in `BOARD_SETTLE` 0.2 s). Flips lead with the chin and chest
  (15 deg about the flip axis).
- The float: a trick done with more than `FLOAT_AFTER` 0.45 s of air left eases (over 0.25 s) into a slow board
  poke (12 deg, period 1.6 s) with the arms drifting out of phase, so a long air never freezes.
- The head spots the travel direction when it is within `SPOT_CONE` 100 deg of the chest (turn limit 80 deg,
  at most 6 rad/s), and always over the landing window; on the snow it lets go over 0.15 s instead of snapping
  to the landing clip's head (this was a 53 deg bone jump at touchdown).
- Landing: the land clip fades in over 0.05 s from a first key that is the spotting pose, the fold key moved from
  0.11 s to 0.07 + 0.04 x depth s (a softer fold for a big drop), and a 6% knee overshoot comes before the ride key.
- Result: J7 passes (move 6.9 cm, bone 8.5 to 9.3 deg, from 12.8 and 14), J12 passes (0.05 to 0.08 s from
  0.47 to 1.73). J3 to J6 and J11 stay open as after stage 2.

### Stage 4. Camera

- `src/config.js` `CAMERA`: `FOV_PORTRAIT` 74 (was 84), `AIR.toLanding` 0.25 (0.35). New `CAMERA.PORTRAIT`: riding
  4.8 m / 2.0 m, air 6.2 m / 2.2 m, speed lens add 5, drop kick 4 (landscape keeps 5.2/2.3, 6.8/3.1, 8, 9).
  New `POS_LEAD`, `LEAD_HALF_LIFE`, `TRICK_DIST` 0.88, `TRICK_FOV` -5, `TRICK_EASE` 0.35 s, `AIR_ELEV_MAX` 22 deg,
  `HIP_Y` 0.8.
- `camera.js`: the wanted position leads by `POS_LEAD` of the follow's lag (v x POS_HALF_LIFE / ln 2, vertical
  too, the velocity smoothed over `LEAD_HALF_LIFE`); the box rise is still found from the unled spot and the snow
  clearance from the led one. While a trick turns or a grab is held (sim's `grabBlend` over 0.5) the camera comes
  in to x0.88 and the lens narrows 5 deg, smoothstepped over 0.35 s. In the air the line to the hips is kept within
  22 deg of level (the snow clearance still wins on a steep landing).
- Changed from the plan: `POS_LEAD` 0.9 (plan 0.75) and `LEAD_HALF_LIFE` 0.05 s: with 0.75 the camera still trailed
  about 1 m at 20 m/s and the figure was 11.8% of the screen at touchdown; 0.9 gives 13.5%.
- `tests/camera.test.mjs`: the snow and box checks run in portrait too, and a new test proves the lead (riding over
  12 m/s, mean distance 5.0 m against 4.8 configured) and that a lap's 900 deg of spins never turn the view (at
  most 15 deg off the travel, the heading's own follow).
- Result: J13 portrait 13.5 to 15.1% (was 5.5), landscape 14.4 to 15.9%. Every other metric as after stage 3.

### Links from box tops, terrain rollers and pumps (FABLE-REVIEW 3.5; finished by the project lead after a restart)

- Riding a box's top `LINK.BOX_RIDE` 0.5 s emits `box-ride`, which links like a feature. A take-off off a terrain
  roller (`TERRAFORM` kind `roller`) now has its id, and counts as a feature only with `LINK.TERRAIN_AIR` 0.5 s of air
  or more. A pump holds the open line like a trick. The suite passed (171 pass, 6 todo, 0 fail) with these in.

## Feature plan, stage B1: sameness swaps and single features (FABLE-FEATURE-PLAN 5 and 4.1)

Layout only (zone files and layout tests); no sim, render or cluster code.

### Sameness swaps

- **Line kickers.** On every line, no two kickers in a row now share verb and size (verb: kicker, hip turned 10
  degrees or more, or table; size: heights within 30 percent and lips within 6 degrees; rails and walls between do
  not break a pair). The Kings and the Scrap Garden's own course are excepted. Swapped: BTK0 (depot step-down, W8 H1.0
  lip 6), BTK3 (mural step, H0.6 lip 10), WAK1 (a real table, deck 6), CRK0 (H2.4 lip 26: CL3 must keep its centre at
  H 2.3 or more, or BTK4's Block Hop after it is the same size), WRB4 (H2.6 lip 26), WRB5/WRB6 (low and long, H1.2
  lip 16), CTK0 (low wide roller, as the plan), CTK5 (H0.4 lip 6), FKC3 (H2.6 lip 26 hip), PLA8 (step), PLA16 (H1.4
  lip 20), PLK6 (Crown roller, W10 H0.5 lip 8), PLK7 (channel step), LSA3/LSA4 (hips turned out 12 degrees, H2.4),
  YDK4 (yard step-down, as the plan), TPH1 (true hip, H2.2 rot 15), LUK1 (W8 H2.2 lip 20: the plan's lip 24 landed
  1.2 s onto 12 degrees).
- **Alternatives.** At most one kicker per beat keeps a bare size key (its H and lip those of KICKER_SIZE); the rest
  have their own shape. Bare kickers went from 118 to 42, of which 16 are the kickers the cluster stages replace
  (`BARE_PENDING` in dense.test). Sister rows: left flanks low (BFC2 lip 8), right flanks taller and steeper (BFA4
  lip 16, BFC5 H3.0 lip 18); BFA3 stayed an L because a lower BFA3 sends the spur rider over BFF2. FLM3/FLM4 are small
  snow tables (C-012). The King rows' corridor kicker grows S, M, L down the hill. The chute's wedges alternate roll
  and step. BCB2 moved 8 m down (to 304) so the ridge hump's landing points at it.
- On a face, a lip under the face's own angle never takes off: the face kickers keep lips of 24 degrees or more.

### Single features (4.1)

- M1: the contour pipe branch brought its own TRK4 (c -97, 1169, H1.8 lip 22 rot -10); it is kept and the B1 one
  dropped. forkLeft has no pending gap.
- M3: CTK3b, the Cannon's left slab (c 100.5, 392, W9 H6 L24 lip 26 v 19.5), 5 m slot, in place of BCC1.
- M4: BFF5, BFF6 and a large BFF4 down the right spur below the chalet (B-018).
- M5: the ridge group BCM1, BCM5, BCM6 (D-007) in place of the face-wedge column BCM1, BCM3.
- M6: FLA6, a rail on the Scoop's left shoulder (C-008), in the Scoop's group.
- M7: chalet hump BFM1, pole lip BFM4, gate mounds BFM3 and BFM5 (F-057, F-059, F-062). The right-side road step
  BFM2 stays (moved to 474): without it the spur line and BFC6 ran 5 s to the Crossroads.
- M8: back wall rail on the left (PLA28) and two bench ledges (PLA29, PLA30).
- M10: the fourth bench bar PLA31 (F-078). GDR0's hump shape is left for the funnel cluster (CL7, stage B2).
- Not built: M13 and M14's bonks (a bonk is approached off a kicker; a bank or ground bonk has no approach in the
  sim) and M14's step pad (a terrain pad in mountain.js, outside B1's files).
- The deck rails PLC1e to PLC3e are 18 m (were 14): the hop onto them flew over a 14 m rail at the courts' speed.

### Tests

- flow.test: `variety: no line takes two kickers in a row of the same verb and size`.
- dense.test: `variety: at most one bare-size kicker per beat`, and the usable-feature count stays at 378 or more
  (389 now).
- Suite: 189 pass, 6 todo, 0 fail.

## Feature plan, stage B2: the ten kicker clusters (FABLE-FEATURE-PLAN 3.2, 3.5)

New `src/park/layout/clusters.js` holds the ten clusters (36 members) built with `field.js` `cluster`. Each one
replaces single kickers in its zone file (removed there). A member that sat on a line keeps its old id and landing
zone, so the line tests and governor rows still find it. Lip angles are plain numbers on each member, easy to retune if
the launch-physics audit changes the model.

| Cluster | Lip row | Members, left to right |
|---|---|---|
| TEE, The Tee | (0, 56) | WRT1 hip, WRT0 roll-over, WRT2 hip |
| SIS1, Sister One fan | (0, 212) | BFA1, BFS1, BFA2 |
| CRF, Crossroads fan | (0, 488) | CRK1 hip, CRK0, CRK2 hip |
| CTROW, Ramp row | (106, 548) | CTK4a to CTK4d, echelon |
| TPTRI, Top Park triple | (-113, 836) | TPK2 hip, TPK1 table, TPK5 hip |
| TRTWIN, Fence Hopper twins | (-82.5, 1250) | TRK1, TRK2 |
| FNL / FNR, Funnel row | (-28, 1580) / (6.5, 1578) | FNK2, FNK1, FNK4 / PLT1, PLT2, FNK3 |
| QUAD, Quad row | (0, 2077) | LSA12, LSA10, LSK1, LSA11, LSA13 |
| ARRAY, The Array | (0, 2192) | LSB1a, LSB2a, LSB0, LSB3a, LSB4a |
| TWIN, Out-run twins | (0, 2244) | LSB2, LSB3 |

### Where it differs from the plan

- WRT0 H 0.8 lip 8 (plan H 0.5 lip 4, the drop-in's twin on the line); flank lips 20.
- CRK0 stays H 2.4 (plan 2.0): the Block Hop after it is H 1.6 lip 24.
- TPK2 lip 20, FNK1 H 1.6 lip 16, LSB1a H 1.2 lip 10, LSB4a H 1.0 lip 4: the plan's numbers flew 1.2 s or more onto
  flat snow.
- LSB3 lip 12 (plan 8), so it differs from the Array ramp before it.
- FNK3 turned rot -8 toward the Funnel bar GDR2, so its next take-off comes within 4 s.
- CTK4a to CTK4c and TRK2 are not alternatives (the line rides past them); the beats kept enough alternatives.
- TRTWIN sits at x -82.5 (plan -81.5): at -81.5 one autopilot seed launched off the first luge bank and missed the next
  two (a 7.3 s rest). TR-FENCE follows (c x -83.5, 21 m).
- Moves to clear the clusters: WRR1 crest bar 21 to 35, TPW1 to x -125, BFA7 to (8.3, 211.5), LSA22 and LSA23 bars to
  x ∓16, the courts and garden line points near the Funnel, RO15 and RO16 removed.

### Tests

`tests/clusters.test.mjs`: shape and groups, each member launching with its own id at its lines' arrival speeds,
landings, and seam fuzz (264 diagonal runs). The fuzz found the rider landing on a table's back step from the air;
the engine fix (PR 53, side walls in the air) clears it.

## World-objects plan, stage W0b: ten small moves (FABLE-WORLD-OBJECTS-PLAN 5.5)

Layout and one prop drawing; the objects data file, colliders and lint (W0) are another stage.

- BF-CABLE down from 7.6 to 5.0 m, clear of Sister Two's flight. BT-LINTEL underside from 6.5 to 8.4 m, over the BTWR1
  wall ride's 6.0 m peak. BT-SNOWCAT to (4.6, 727). YD-CRANE1 to (-98, 323).
- WRB9 lamp to (1.1, 80) off the Knoll (WRK1), the main lane's first tap. A new lamp WRB10 takes its old place by WRB7,
  so the WRC beat keeps a tap among its kickers (the alt-lines test wants two kinds a beat).
- BTA20 lamp to (-17.4, 729), a ground tap on blockLeft with no via.
- Garden: drums B1 and B2 to px ∓3.2 on the container roof; the sign B4 to (20.6, 1758); the propane tank B6 to
  (5.4, 1801.5), not the plan's 1796, which sits on the L4 landing mound; the canopy to (-4.5, 1636).
- TR-FENCE reaches px -72 (c -83, 22 m), so TRK2 flies it too (plan 5.6, CL6).
- The hoop bonk props (CRA14, CTB1, CTB2, FKA7, PLA27) are drawn as a bell on a post, not a tyre on a board.
  `HOOP_ZONE` to `RING_ZONES` stays with W0.
- Tests: the Garden offset test in mountain.test skips the four moved bonks and the ground within 3.5 m of their old
  and new places (the small noise now clears around the new places); acceptance routes for B1, B2, B4 and B6 follow.

## Physics audit: launches and air contacts (FABLE-PHYSICS-AUDIT.md, stages L1 to L4 and C1 to C2)

- **Launch law** (`src/sim/launch.js`): every take-off from the snow goes through one law. Up to a knee at 1.1 times
  the feature's design speed it is a ramp (v sin theta up). Above the knee the upward speed grows only with
  (v / K)^0.25 and the rest goes forward, so more speed means a longer air, not a much higher one. The angle is capped
  at the kicker's lip (its measured last 2 m, plus 2 degrees), 25 degrees off anything else. The Scrap Garden keeps its
  tangent law and takes only the knee. `designSpeed(k)` is the one design speed (the cluster governor uses it too);
  eight kickers with no `v` got a `design` speed.
- **Snow walls**: a step steeper than 60 degrees into a kicker's side, 0.45 m or more high, is slid along, never
  climbed (one rule with the cluster side-wall rule, `sideWalls`). Event `wall` with `snow: true`.
- **Landings**: a landing into a face rising more than 25 degrees is a case: the part of the speed into the face is
  lost, SKETCHY at best, `land.cased`. Air steering turns the travel and no longer adds speed.
- **Pops** (RIDE-TEST.md items 1, 2, 6): a PERFECT POP pops by the kicker's size (WEDGE 3.0 to XL 5.4 m/s). A pop
  early on a mountain kicker's run is kept for its lip (0.8 s at most; set-piece kickers like the Plumb's YDK5 pop at
  once). A hop off a crease that would come down on the same run is glued. A tap up to 0.12 s after a kicker's lip
  is the PERFECT POP it meant to be. Ride-all ramp hops: 139 to 7 of about 4,470 rides.
- **Air contacts** (`src/sim/collide.js`, `src/park/colliders.js`): a 1.7 m body capsule that turns with the trick
  against 298 colliders (solid, overhead, thin, soft). Upside-down board tap on an overhead beam: UPSIDE-DOWN TAP
  (x2) and a CEILING SLIDE held under it (the Plumb, YDH1 over YDK5, is the set piece). Body into a solid: SMACK
  (pushed out, 0.2 restitution, slowed, trick cancelled, line link down a step, no respawn). WIRE TAP, ROOF TAP, CLOSE
  CALL. HUD stamps, hit pause, spray and sounds in game.js, effects.js, sfx.js; `tricks.smack()`.
- **Layout**: BFF2 to pz 304, the blockRight line carves BTQ2's face, the Garden gate containers to +-36, the hoop
  kickers CTK7a/b 1.5 m down the hill off the pad's crease.
- **Tests**: `tests/launch.test.mjs`, `tests/collide.test.mjs`. Re-tuned: flow (a relaunch off the face just landed on
  continues that hit; snow-wall slides are not crashes), the 30 minute flick count (smacks cancel tricks), the cluster
  seam fuzz (a long air off a flat roll-off over the falling face is the hill), ride-all KNOWN (11 fixed off, 15 new
  layout rows marked "physics audit L4"). Audit tools in `tools/physics/`.
- **Objects on the snow (C3)**: a solid collider standing on the snow (`GROUND_WALLS` in colliders.js: boxes, posts,
  masts, the catch and court fences along the hill) is a wall with no top. 1.8 m or lower is hopped, and the
  hop is a plain ollie over it (never more than 1.1 times what clears it); taller, the look-ahead turns the rider off it, and riding into its face slides along it. Into a face at more than 10 m/s: SMACK
  (stagger 0.45 s, speed kept 0.6, events `wall` + `smack` with `ground: true`).
- **Predictor and autopilot (C3)**: `predictAir(..., { colliders: true })` returns the first solid or overhead hit;
  the rider keeps it as `landing.hit`. The autopilot steers off a predicted hit in the air (set pieces exempt).
- **Layout (C3)**: the Last Send floodlight towers moved out to x +-33 and its catch fences start at 2115 (the Quad
  row's LSA10/11 landed into them); the catch fences end at 2180 (the Array's ramps behind); the tennis court's right
  fence has a gate from z 598 (the courts line leaves the court there); TR-BILLBOARD 7 to 9 m high (popped airs off
  TRK3 hit it).
- **Animation and HUD (C4)**: a smack plays the sketchy landing and a crouch, a tap or wire a small crouch; hung
  blocks swing when hit (the Plumb's YDH1 too); HEADS UP once an air when a predicted hit is 0.2 to 1.2 s away; the
  grind loop scrapes during a ceiling slide; a close call whooshes.
- **Tests (C3)**: `tests/collide.test.mjs` adds lines with PERFECT POPs (no object smacks off set pieces), riding into
  a truck on the snow, predictor agreement over 300 airs, the autopilot's steer. Ride-all KNOWN gains five rows
  marked "physics audit C3" (the harness's straight lines back to a line through trucks, the excavator and a crane
  mast) and loses LSA10's flat landing.
- **Open**: the 15 L4 ride-all rows and about 80 more flat landings in the full matrix (the airs are shorter); the
  Garden's non-kicker cap; rail tap timing and hop-on accuracy (RIDE-TEST.md 3, 4) wait on the trick-depth plan's
  gesture stage.

## Trick depth, stage 0: input and pure modules, dark (FABLE-TRICK-DEPTH-PLAN 7.3)

Nothing the rider reads changes, so the game plays as before (npm test, and touch-check 30 of 30 on the build).
Owner decisions taken as the plan's defaults: rail presses move to drag up and down (stage 1 wires it), a manual holds
the line open up to 2.5 s, a lift from a charged press pops.

- `config.js`: one insertion after `GRIND`, the `JIB` and `STYLE` blocks (2.10). Every threshold of this file is
  there, with the confirm gate's in one place to tune.
- `gestures.js`: `pressDir` ('up' 34 px, 'down' 30 px, 120 ms dwell, out under 18 px), a `release` event when the
  pressing finger lifts, `press` and `quiet` on each flick, `grabCell` (8-way, 40 degree diagonals past 28 px,
  8 degrees of hysteresis once the finger has slowed). `createRecognizer({ mode })`: with no `mode` (the game today)
  flicks are exactly today's. With it, a rail flick needs 40 px in 110 ms.
- Where it goes past the plan, for the main risk (a slow drag up read as a flick, popping the rider off): the
  **confirm gate**. A stroke that makes 40 px in 85 ms fires at once. A slower one that qualifies fires only if the
  finger lifts or carries on past 96 px; a finger that stops short is a stance drag. On the snow it guards up and down
  strokes against the presses. Measured with a smooth (minimum-jerk) thumb: a 57 px diagonal stance drag is safe down
  to 180 ms with the gate, 250 ms with the plan's speed gate alone (42 px: 115 against 145 ms). `JIB.FLICK_GATE: false`
  turns it off. The cost: a medium-speed flick with the finger kept down is read as a stance (a fast one still fires).
- Also past the plan: from a press, a stroke back to the anchor is a flick only once it crosses the anchor by 18 px, so
  a quick return from a tail manual is not an ollie. And on a rail, with the finger already a lean to the side, a press
  needs 18 px (and with a press on, a lean needs 0.17): the plan's grid made the diagonal stances 9 to 20 of 20 under
  the touch tool's 22 degree diagonal error; with this they are 20 of 20.
- `control.js`: `pressDir`, `switchUp` (alongside `flipPress`), `butter`, `preFlick` (not for a swipe inside a run of
  steering), `release`, `popPress`, `grabCell`. `grab` stays 4-way until stage 3.
- `sim/jib.js` (new): rail stances (lean hysteresis, SETTLE, LOCK_GRACE, COUNT_AFTER), switch-up and wall redirect,
  rail points and multiplier, spin on and out naming (quarter, PRETZEL), the ground press, manual and butter state
  machine with surfaces and flat pads, the charged pop, the pre-wind buffer and hop-on height, the wall tap, wall bonk
  and tapped bonk windows, `view()` (4.1), and `createLineGuard()` (manual freeze, ground refresh limit). Lip stalls
  wait for stage 5.
- `sim/style.js` (new): keys, the line multiplier by keys, the nine marks, the bonus.
- Tests: `jib.test.mjs`, `style.test.mjs` (the worked example to the point: 12,390, x4.5, 55,755, +11,151),
  `touchjib.test.mjs` with `thumb.mjs` (the plan's 6.2 rows stage 0 can answer, touch-check's thumb paths on a fake
  rider, 20 runs each: every row 19 or 20 of 20; steer-is-not-butter and pump-then-kicker 20 of 20), and additions to
  `gestures.test.mjs` and `controls.test.mjs` (the four new gestures told apart 98 to 100 times in 100).

## Flat landings after the physics audit (PR 57)

PR 57's launch law shortens airs. The full ride matrix (`tools/ride-all.mjs`) found 130 rides without a pop landing
1.2 s or more onto under 12 degrees, on 29 features, 15 of them on the main test's routes. Seven of the 15 are fixed:

| Feature | Change | Now |
|---|---|---|
| BFF1 spur kicker | lip moved up 16 m to pz 246 | lands on the 25 degree face above BFF2's run-up |
| BTA15 low table | L 8, H 1.8, lip 18, deck 5 (was the bare TABLE) | 1.1 s, under the limit |
| FKA4 lane kicker | H 2.0, lip 18 (was 2.6, 24) | 1.1 s |
| CRK0 Crossroads centre | lip 20 (was 26) | 1.1 s |
| TPK1 Top table | H 2.4, lip 20 (was 2.6, 22) | 1.1 s |
| LSB1, LSB4 Array ramps | LSB1 L 8 H 1.2 lip 12; LSB4 H 1.2 lip 14 | under 1.2 s; the out-run is 9 to 12 degrees everywhere |

The full matrix now has 81 such rides on 23 features. Tried and not kept (each broke a neighbour or another test),
listed in `tests/rideall.test.mjs` with the reason: BFF4 (a full-width bench; moving it crowds BFC5 or leaves BFF6
5 s from its next hit), BCM5 and BCM6 (moving them blocks the Pass bar BCB4), LSA18 (on the chute face its next hit is
over 4 s), the quad members LSA10 and LSA11 (a deeper echelon lands on the giant's flank and lets the fuzz rider into
it), BFB6 (turned to -12 it lands on the face, next hit 5.7 s). LSA16, LSA10 and BTA4 were added because the harness
now approaches them from another line. The popped airs (about 196 rides) are left: a pop adds air, and a landing long
enough for both is a larger change.

## Physics: phone test fixes (beam tap, overhead heights, the Last Send's pop)

- **Beam tap** (`collide.js`): an overhead object met from below is a ceiling. The body is pushed straight down out of
  it and only the upward speed is taken, so a touch never throws the rider back (an inverted board that met a beam's
  edge used to get its normal along the travel: a smack, reversed at 0.2). Any board contact, and the head or body
  rising slower than `COLLIDE.CEILING_SMACK` 6 m/s, is a tap (UPSIDE-DOWN TAP x2 inverted); faster, a smack that keeps
  the travel. A side face of a tap target never turns the travel back either.
- **Overhead heights**: every overhead box pulls an inverted board up from `COLLIDE.TAP_REACH` 0.5 m (a set piece from
  1.2 m), so a flip reaches the tap and an upright air does not. The trough billboard to 9.6 m. The Plumb (YDH1)
  stays: its plain airs clear it by 1.2 m or more, the yard line's PERFECT POP passes 0.25 m under it (a CLOSE CALL,
  the set piece's design), and the knock back there was the contact response above. Least clearance of the upright body (`node tools/physics/overhead-audit.mjs`, straight airs on
  the centre and 1.5 m each side):

  | overhead | kicker | off the lip | pop | PERFECT POP | lip 1.2x | pop 1.2x | PERFECT POP 1.2x |
  |---|---|---|---|---|---|---|---|
  | TR-BILLBOARD (was) | TRK3 | 1.13 | 0.42 | -0.44 | 0.05 | -0.49 | -0.50 |
  | TR-BILLBOARD | TRK3 | 1.66 | 0.96 | 0.07 | 0.61 | 0.01 | -0.50 (into its face) |
  | YDH1 | YDK5 | 1.71 | - | -0.15 | 1.24 | - | -0.40 |

  The other 13 overhead colliders (WR-SPLIT, BF-CABIN2, BT-LINTEL, both Yard crane jibs, WA-SIGN, PL-SIGN, the Garden
  jibs and canopy, the finish truss, the lift gate bars) come no closer than 4 m to any straight kicker air; on the
  named lines BF-CABIN2 is the closest at 3.2 m.
- **Pops by size** (`launch.js` `popLaunch`): a pop off a mountain kicker adds at most `LAUNCH.POP_GAIN` m of apex
  over the kicker's own launch (WEDGE 0.8 to XL 3.5, GIANT, 10 m and higher, 2.5; a pop out of the gold zone 0.4 of
  that), never more than adding its speed did, and a popped apex is at most `POP_APEX_MAX` (GIANT 18 m). The flat
  5.4 m/s on top of the Last Send's own 17 m/s launch added 8 m. Apex above the take-off (m), `pop-audit.mjs`:

  | kicker | plain | PERFECT POP | plain 1.2x | PERFECT POP 1.2x |
  |---|---|---|---|---|
  | LSK1, the Last Send (was) | 14.2 | 22.6 | 17.9 | 27.2 |
  | LSK1, the Last Send | 14.2 | 16.7 | 17.9 | 18.0 |
  | LSA10/11 quad XL (was) | 3.9 | 8.7 | 4.9 | 10.2 |
  | LSA10/11 quad XL | 3.9 | 7.4 | 4.9 | 8.4 |
  | LSA12/13 quad L (was) | 1.3 | 4.4 | 1.6 | 5.1 |
  | LSA12/13 quad L | 1.3 | 4.2 | 1.6 | 4.6 |

  Medians by size, PERFECT POP at design / 1.2x: WEDGE 1.0 / 1.1, S 1.6 / 1.6, M 2.8 / 3.0, TABLE 3.1 / 3.3,
  L 4.2 / 4.6, XL 6.4 / 7.2 (were XL 7.3 / 8.4).
- **Tests** (`collide.test.mjs`, "phone test"): taps under four beams at three rising speeds and edges; 500 random
  touches never turn the travel back; every overhead's clearance table; the pop apex by size.

## Trick depth, stage 1: rails (FABLE-TRICK-DEPTH-PLAN 2.1 to 2.3, 2.7; after control review C0, C1, L1)

- The rail stance pad is live: lean (steer past 0.35) and press (`pressDir`, drag up for the nose, down for the
  tail), nine stances, with the stage 0 settle, count and diagonal assist. The old "drag down alternates, flick down
  swaps" is gone (owner decision 1). Stances never change rail speed.
- Flick down on a rail is a SWITCH-UP (0.22 s, flips switch); with under 0.25 s of rail left it pops off with a 180.
  On a wall ride it is the REDIRECT (drops off with 1.5 m/s, turned up to 40 degrees toward the fall line).
- A grind scores from `jib.railEnd()`: named by the stance held longest, `(100 + 300 x weighted seconds + 150 a
  counted stance after the first + 200 a switch-up) x rail multiplier (to x1.75)`. A no-input grind is exactly
  `100 + 300 t`, so the autopilot's runs are unchanged. The HUD shows the stance and "RAIL x1.5".
- Spin OUT: a flick off a rail names its spin OUT; a 270 with a slide on the flick's side; PRETZEL the other way to
  the spin on. The pop off takes its set from the rail (the slide's lean counts as the carve when the flick goes the
  same way) and calls `tricks.touched()`.
- Spin ON: a pending pre-wind raises the auto hop-on to 0.38 s of air and starts the spin at the take-off; the
  last spin of an air that locks on is named ON, with the quarter credit and a quarter-aware landing error.
- `game.js` passes the rider's mode to the recogniser (rail flicks 40 px in 110 ms, the confirm gate, the diagonal
  assist), and `pressDir` off the snow only: on the snow it would also switch on C1's duck, which is stage 2.
- Not done here: the rail clips for the four new stances (they show the 50-50 clip until the animation thread adds
  the fallback rows of plan 4.3 rule 6); the touch-check rail rows (the Node harness in `touchjib.test.mjs` covers
  them).
- Tests: `railstage1.test.mjs` (real rider on the Garden's left line), `railnames.test.mjs`. touch-check: 26 of 30,
  the same 4 three-flick rows that fail on the base branch since C0 (a reversed spin is now a check).

## Trick depth, stage 2: the ground (FABLE-TRICK-DEPTH-PLAN 2.4 to 2.6, 2.9, 3.3)

- **Presses, manuals, butters.** The recogniser's `pressDir` now reaches the rider on the snow too (it fed rails
  only). `jib.groundStep` runs every RIDE step: a drag down holds a tail press, a drag up a nose press; named by
  where most of it was ridden (snow: MANUAL, box top or roof: PRESS, flat solid: x FLAT_MUL). A side flick while
  pressing butters 180 (up to 3 halves, 4 on a flat solid); an odd number of halves lands the rider switch.
  Scored as its own entry (`press` event) once it lasts PRESS_MIN or spins. Turn rate x PRESS_TURN while held.
- **Charged pop.** A press charges like C1's duck. A pop from it (a flick up, a tap, or the finger lifting once
  charged past CHARGE_NAMED, owner decision 3) goes POP_UP x (1 + CHARGE_GAIN x k) outside a kicker's run and
  scores OLLIE (tail) or NOLLIE (nose). On a kicker's run a held drag down stays C1's duck (no press), so tuned
  kicker launches are unchanged.
- **Pre-wind from a butter.** A butter still spinning at a take-off hands its side to the air as `r.prewind`.
- **Wall tap / wall bonk / tapped bonk.** A pop within WALL_TAP_AFTER of meeting a tall box side on the snow is a
  WALL TAP: the 15% speed cost is given back and the rider takes off along the wall. A tap (shifty) within
  WALL_BONK_BEFORE of hitting a box side in the air is a WALL BONK (no speed cost, a small lift). A tap within
  BONK_TAP of a bonk makes it a TAPPED BONK.
- **Line rules (3.3).** score.js keeps a `createLineGuard`: a held press stops the line clock (and the LINK
  window) for at most MANUAL_FREEZE s between features; a press that used it spends it. Only the first
  GROUND_REFRESH_MAX ground entries after a feature reset the clock, so butters alone cannot carry a line.

### Where it differs from the plan

- PRESS_DRAG is 0 (plan 0.6 m/s^2): with it, a duck held into a kicker's run lost launch speed and broke the
  tuned take-off test. The phone pass can turn it on with a kicker-run exception.
- A bare `press` boolean (old input, the animation test's random driver) is read as a tail press, so the view's
  butter clip (`r.pressT`) keeps working; `r.pressT` is now the jib press time.

### Tests

`tests/ground.test.mjs`: manual scored by time, short press scores nothing; NOLLIE / OLLIE higher than a plain pop,
release pop equal to the flick pop, uncharged lift no pop; butter 180 lands switch; wall tap keeps speed, late tap
is a plain pop; score freeze, spent freeze and the ground refresh limit. The full suite passes.

## Lane themes, stages L1, L2 (part) and L4 (FABLE-LANE-THEMES-PLAN 3.3 to 3.5, 4.1, 4.6)

One convention everywhere: **left = FLOW (yellow), centre = AIR (pink), right = STREET (cyan)**.

- **L1, stakes** (`config.js` `LANE_STAKES`, `score.js` `stakeOf()`): each lane pays only for its own verb. Yard (FLOW):
  walls x2 (wall rides, WALL CARVE, LIP SLASH are a new family `wall`), tricks off a quarter, bank, spine or The Scoop
  x1.5, speed 300 a second above 18 m/s, boost fill x1.5. Main (AIR): named gaps x2, flips, spins and grabs landed
  from 1.2 s of air or more x1.25. Courts (STREET): grinds and spins on or off a rail x2, BUTTER (family `ground`)
  x1.5; with trick stage 2, presses, manuals and ollies are `ground` too and wall taps and bonks pay the yard's `wall`. The yard's old x1.5 on every trick is gone. Speed points no longer fill Flow (with the yard's bigger speed
  stake they fed Flow's cruise boost and moved lap times past objects rule O8). Staked entries carry `staked` and
  the HUD shows the multiplier ("x2") in the lane's colour. Built on top of trick stages 1 (PR 58, merged) and 2 (PR 74).
- **Points** (`node tools/lane-stakes.mjs`, autopilot; was before L1):

  | line | no gestures | showcase | showcase points in its own lane |
  |---|---|---|---|
  | main | 225k (253k; the Sawblade route below) | 2.38M (2.34M) | 298k (293k) |
  | yard | 100k (70k) | 2.37M (2.40M) | 218k (233k) |
  | courts | 75k (68k) | 2.21M (2.04M) | 193k (206k) |

  Medals: no run crosses a threshold, so `MEDALS` is unchanged. Own-lane points are main +26%, yard -8%, courts -18%
  of their mean: outside the plan's 15% balance rule, which is stage L5's job once trick stage 3's showcase does rail
  and wall tricks.
  After merging trick stage 3 (its medals x1.9): no input main 217k, yard 100k, courts 115k, no medal; showcase main
  2.73M (1.44 x GOLD), yard 2.41M (1.27), courts 2.87M (1.51), all GOLD and inside stage 3's 1.2 to 1.6 rule, so its
  thresholds stand. Own-lane showcase points are main 342k, yard 226k, courts 266k (main +23%, yard -18%, courts -4% of
  their mean): the yard is the lane L5 still has to lift.
- **L2, re-routes that ride clean today** (`layout/index.js`): X1, the main line takes the Sawblade PLK5 in the flow
  section and the old main route (the pad PLP0) is the new line `provingRight` (`provingMiddle` is gone); X2,
  `blockRight` is Scaffold Alley (CRA2, BTA24 now `alt: false`, BTA5, BTR7, the Block Hop, BTA18), off the parapet
  BTQ2; Y2, The Scoop YDK1 carries `fam: 'TRANS'`. Not done: X4 (the yard on the Shell's wall ride YDWR1: its end hop
  lands into the exit ramp's face and pins the rider on YDD3e, the physics audit's L4), X5 (straight through the gate:
  a 5.1 s gap from BTR1 to BTK0 until L3a's First Flight stair gap) and X3 (the Courts' stair rail: the Courts are
  being rebuilt). The lane-identity ratchet gets a measured row **L2a** (yard TRANS 29%, main AIR 61.5% / JIB 31%,
  courts JIB 38% / AIR 59%), now the asserted stage.
- **L4, signs, paint and banners**: a lane sign (`kind: 'lanesign'`, an overhead board with one panel per way: the
  theme's colour, icon and word from the decal atlas, and an arrow) at every split, each passed at least 3 s before
  the split's last common point on the main line's ride: the top split (WR-SPLIT, moved from pz 30 to 16: 3.4 s),
  Blocktown (two boards at pz 428: 3.4 s), the Fork (WA-SIGN, moved from 70 m after the fork to (-24, 786): 3.2 s) and
  the flow section (pz 900: 3.2 s). Dashed lane lines painted in the lane colours from each sign to each way's first
  feature (`lanedress.js` `LANE_PAINT`, `PAINT_PATHS`). The crest bar WRR1 is white (before the choice). HUD: the LINE
  chip says FLOW / AIR / STREET in the lane colour; passing a sign shows its ways left to right ("THE WALLS ·
  ROOFTOPS · SCAFFOLD ALLEY"); entering a lane shows "FLOW LINE: WALLS x2 · SPEED PAYS" (`sim/laneCues.js`). No
  lane sound yet (A1).
- **Tests**: `fun.test` (the stake table, wall and rail entries through the score), `laneSigns.test` (signs, the 3 s
  rule ridden, paint, cues), `laneIdentity` at L2a; `lines.test`, the line lists and objects for `provingRight`; the
  objects refit (R-PL1, T-PL7), W4's G-BT7 and T-BT6 moved onto Scaffold Alley (blockRight's floor 19 to 18); two known ride-all problems no longer happen (BTA4 slow-out, BTB1 onto BTA5).

## Trick depth, stage 3: grabs by place, style, keys, medals, guide (plan 3.2, 3.4, 5.1, 5.3; control review C2)

- **Grabs by place (control review C2, owner decision 5).** A second finger put down in the air grabs where the
  hand goes: the screen is the board seen from behind, top row (above 55% of the height) the front hand, bottom the
  back hand, the toe edge on the right riding forward and on the left riding switch (frozen at the take-off). Top
  right MUTE, top left MELON (tweaked: METHOD), bottom right INDY, bottom left STALEFISH. A drag of GRAB_DIAG_PX from
  there changes it: up NOSE GRAB, down TAIL GRAB, and the cross-body CRAIL (bottom toe, up), SEATBELT (top heel,
  down), ROAST BEEF (bottom heel, toward the toe). One thumb (a flick then hold, or a finger held through the
  take-off) has no place: still is INDY and the drag picks by the same geometry. The recogniser reports `grabDir`
  and `grabPlace`; `tricks.js` `grabOf()` names it; a placed finger wins over a thumb held from the ride. The grab
  hint labels its four drags for the place and stance.
- **Fix: a hold ends when the last finger lifts.** The recogniser kept `holding` (and the grab) from the last
  finger until the next touch, so a grab ran on after the thumb left. With grabs by place that renamed the grab to
  the one-thumb pick; now nothing is held with no finger down. A flick-then-hold air holds its grab only while held.
- **Keys (3.2).** Repeats and the multiplier count keys (the name without ON, OUT, PRETZEL, REDIRECT); a ground key
  (press, manual, butter, OLLIE, NOLLIE, wall tap, wall bonk) adds half a step.
- **Style (3.4).** score.js collects the marks (GRABBED, STOMPED, IN AND OUT, LOCKED, SWITCH, LINKED, POPPED, ONE BIG
  ONE, FRESH at the bank) while a line is open; a SKETCHY landing takes one off. At the bank: +5% of the line total a
  mark, at most +50%. The bank event carries `line`, `style`, `marks`. HUD: "+STYLE" with the mark's name, "STYLE
  +20%" beside the multiplier, the bank reads "+LINE + STYLE N". GRABBED reads the grab's overlap with a rotation
  from the land event (`overlap`, from the director).
- **The showcase** (autopilot with tricks) slides each rail in two stances; without tricks it rides 50-50 as before.
- **Medals (the plan's re-measure rule).** `node tools/medals.mjs`: the main lane's showcase was already 2.34M (2.3 x
  GOLD) before this stage, from the take-off tiers and stomps, and is 2.46M with it; no input scores 253k (a bronze).
  Outside 1.2 to 1.6 x GOLD, so all three scale x1.9: GOLD 1.9M, SILVER 950k, BRONZE 380k. Showcase 1.29 / 1.41 /
  1.28 x GOLD on main / Yard / Courts; no input no medal again.
- **HOW TO TRICK** is three pages (a tap goes on, the last closes; the first-run glance shows page 1): IN THE AIR
  (the loop, swipe-to-spin, STOMP, the four grab places and the cross-body drags), ON A RAIL (the nine-stance pad,
  change slides, switch-up, pop off, spin out, spin on, 270), ON THE SNOW (manuals, butters, OLLIE / NOLLIE, wall
  tap, tapped bonk, style).
- **First-ride hints** (`src/ui/hints.js`): ten one-liners (stance, pop off, manual, butter, wall, grab, style, and
  the control review's swipe, carve and ring), at most twice per device each, never two within 10 s, never over the
  guide.

### Not done

- The grab bands (two faint bands at the screen edges while a hand is free in the air): the guide and the grab hint
  carry the places for now.
- The "rail 1 s ahead: FLICK SIDEWAYS NOW TO SPIN ON" hint (needs a rail look-ahead in game.js).
- The new grabs play the indy pose until the animation thread keys them (it confirmed the fallback).

### Tests

`tests/grabs.test.mjs` (the place and drag table, switch mirrored, the recogniser's place for a second finger and
none for a flicked or carried one, the settle threshold, control to director), `tests/stage3.test.mjs` (keys,
ground half step, every style mark, FRESH, the bank bonus, the hints' limits, the showcase's stances),
`tests/controlsfix.test.mjs` (the guide's places, drags and stance pad match the sim; rail and snow pages cover
their gestures), `tests/tricks.test.mjs` (a PERFECT landing now banks +5%). Touch table: the nine grab rows
(`hold-place-*`, `hold-drag-*`) pass.

## Rider animation: rail stances, the take-off set, the landing sink, idle arcs

- Rail stances: the four stances that showed the 50-50 now have clips (`board_rail_noseslide`, `tailslide`,
  `noseblunt`, `bluntslide`, keyed in `riderAnimVideoData.js` from the boardslide: the board across the rail, 12 deg
  onto one end for the slides, 25 deg and higher for the blunts, which play mirrored like the lipslide). The feet
  swap bindings by the summed weight of mirrored clips. `?view=rider&set=rails` shows all nine.
- The POPPED cork held to landing (new jank scenario `corkPopped`): J10 7.8% to 2.2%, J9 69; 62 to 44; 41, J3 48.6 to
  17.0. riderFrame's `hold` for the trick rotation is now `canGrow()` (the director's extend() caps: tier half turns
  and flips, the hold rate, checked, queued), and trickPose keeps braking on the TAIL_DECEL stop curve after the
  sim's trick is done instead of dropping to the floor rate. The method-to-rocket takeover is off (`ANIM.ROCKET`):
  its entry gave J3 126 and J9 71 on a method held over a calm air (new scenario `plainMethod`; now 20.7 and 45; 41).
- Control review, animation stage (`r.setView()`): a carve on a kicker's run winds the shoulders up to 25 deg against
  the spin it powers, released over 0.2 s after the take-off; the duck crouches 2 cm plus 4 cm with the charge into
  the preload, and a charged pop starts at its loaded key; a check opens the arms 0.15 s; a STOMP sinks 1.3x deeper.
- Feel plan 3.2: the landing sink is its own spring (depth from the drop, the kick 0.11 to 0.30 between 4 and 7 m,
  down over 0.22 s from rest, held 0.1 s, up over 0.5 s; at most 0.40 m). J7 6.9 to 7.5 cm (limit 8).
  `FEEL.SQUASH_TIME` 0.22 to 0.35 (arcade keeps 0.22).
- Feel plan F3: `src/render/flowMotion.js`, idle S arcs drawn only (M10 at 60 km/h: 0.75 m, 15 deg, 3.3 s, in
  `tests/flowMotion.test.mjs`). The camera follows `rf.cam` (half the arc, three quarters portrait) and the track map
  the drawn offset (game.js, 3 lines). Not done: the steering eases of 3.3 (lean spring, unweight on steer crossings,
  counter-rotation) and M8, which waits for the phone test.

## Active reload, stage R0: the response harness and the new jank airs (FABLE-ACTIVE-RELOAD-AND-ANIMATION-PLAN 4)

- `tests/response.mjs`: the plan's harness (`evidence/h.mjs`) in the repo: modelled thumb samples into the real
  recogniser and control, the rider on `main` and the displayed rider frame at 60 fps, against the same ride with no
  touch. `latency()` gives ms from the touch-down to the first frame the pose differs (1, 2, 5, 10 cm, or the figure
  turned 5 deg), the head's drop and the grab reach.
- `tests/response.test.mjs`: the table of plan 2.6 as 15 rows with their budgets. Today only `air-flick` meets its
  budget (92 ms against 95) and is asserted; the other 14 run as `todo` naming the stage that fixes them (A1, A2, A3).
  Measured now: the tap on the snow 100 ms (body only; budget 90), the duck on a kicker 1 cm at 183 ms and never
  5 cm, the head 5.1 cm lower at most (budget 20), the early kicker tap 533 ms, the grab tap 150 ms, the late grab
  reach 0.00, the landing tap 283 ms.
- Jank airs `tapGrabPeak`, `tapGrabLate`, `tapGrabShort` (CRK0, 1.06 s), `lateFlick`, `threeFlicks`: a quarter tap
  is `grabTap` for one step, the landing tap `land`. New metrics J15 (grab seconds the landing scored less the seconds
  a hand was at reach over 0.8; tapGrabPeak 0.75, tapGrabLate 0.55, tapGrabShort 0.43 s; pass 0.3) and J16 (the
  board nose per frame, body space; lateFlick 23.5, threeFlicks 16.3 cm; pass 8). Both run as `todo` until A3.
  The new airs pass J14 and are not judged on J1 to J13.

## Active reload, stage R1: the timing bar on the HUD (plan 1.2 to 1.5, 1.8)

- `LANDING.RING_STYLE` gains `'bar'`, the default: the ground landing ring, the ring around the rider, the grab ring
  and the STOMP shock ring are not drawn; `?ring=ground` (or `rider`, `both`) brings them back for a comparison on
  the phone, `?bar=land` picks `BAR.MODE 'land'` (owner decision 1's other option).
- The layout is pure and lives in `src/sim/timingBar.js` (not `src/ui/`, as the plan put it) so that R2's rules can
  judge with the same blocks the HUD draws. `src/ui/timingBar.js` holds the controller (pure: what to draw, the
  ticks, the rim) and the DOM view; `hud.timingBar(s)`.
- Guarantee 4 (bright blocks at least 21 px) does not hold for airs over about 4 s with the plan's formulas (5 s: the
  gold block would be 16 px). Built: `BAR.MIN_PX` 20.5, and a long air's bar starts later so the marker is slower (a
  5 s air: from 1.55 s, not 0.60). The tuning table's four columns are unchanged.
- Guarantee 3 needs a clamp the plan did not write: the lime block also ends `BAR.GAP` before the pale LAND block
  (a fast fall's wider W otherwise left 0.115 s on a 1.2 s air).
- Rules unchanged: the gold block is W, the pale block ARM (2 W), the lime block today's PEAKED window clamped to the
  bar (TOP_MIN 0.30 drops it on step-downs whose top is early, as on the first Sister: R2 raises TOP_MIN to 0.40).
- The rim: the whole rider's outline (`riderView.rim`, the ink colour) glows lime or gold, not the board's alone.
- The corner words (then ticks) show with the bar's grab block until the grab is taken. The touch ring is a 10 px
  dot for 0.2 s (owner decision 2). The FLICK hint moves from 18% to 31% of the height, under the bar.
- Not done: the tier word moving to the name line on airs under 1.2 s; the PERFECT POP lip ring (A4).
- Tests: `tests/timingBar.test.mjs` (the four guarantees for T 0.8 to 5 s, tops 0.3 to 0.55 T, both orientations,
  ARM 2 and 3 W, fast falls; the tuning table within 10 ms and 2 px; the controller: show, constant speed, fade,
  ticks, hits, rim). Touch rows `bar-shows`, `bar-none-short`, `bar-stomp` pass; `air-grab-ring-*` run with
  `?ring=ground`.
## Active reload, stage A1: touch response and the charge (FABLE-ACTIVE-RELOAD-AND-ANIMATION-PLAN 2.3 to 2.6)

The body follows the finger first and the rule second.

- **Pull and push** (`gestures.js`): `rec.pull` / `rec.push` 0..1, the steering finger's travel below / above its
  anchor, `(dy - 6) / 40`, from the first move sample, none while steering past 0.5 or while the steer guard holds a
  press back (`GESTURE.PULL_*`). Drawn only: `game.js` hands them to `riderFrame.frame({ pull, push })`. On a kicker's
  run the duck's dwell is 60 ms (`JIB.PRESS_DWELL_MS_KICKER`; a `kickerRun()` callback beside `mode()`).
- **The coil** (`riderAnim.js`): the root drops `COIL_PULL` 0.10 m x the pull on a 0.05 s spring, plus
  `CHARGE_CROUCH` 0.12 m x the charge (the full coil 0.22 m), and a new hand-keyed clip `board_coil` (the loaded pose
  over the tuck: knees 10 deg deeper, chest 18 deg forward, head down, hands low and back) blended on its own fast
  spring by max(0.5 pull, charge). It replaces the duck's `board_preload` (which stays for the gold zone with no duck).
  The push moves the hips 6 cm toward the nose.
- **The flinch**: every first finger down dips the rider 4 cm in two frames and recovers over 0.2 s; in the air the
  same dip is the legs setting (3 cm). A side flick on the snow winds the shoulders 15 deg out and back over 0.25 s.
- **pop-armed** (`rider.js`): a pop kept for a kicker's lip emits `pop-armed` at the input. The rider snaps to the
  bottom of the coil (0.04 s) and holds it to the lip; a spray burst off both edges, a `load` whoosh, a 6 ms haptic,
  the outline pulsing white. The PERFECT POP's 50 ms hit pause moved from the finger to the lip's take-off
  (`game.js`, and the harnesses `tests/jank.mjs`, `tests/response.mjs`). The pop clip starts at its loaded key after a coil.
- **The charge seen and heard**: the charge moves from the frame the duck starts (`SET.CHARGE_FROM` 0.15 to 0,
  `CHARGE_FULL` 0.6 to 0.45). At the loaded point the outline flashes white with a tick and 8 ms, at full it turns gold
  and stays, a higher tick and 12 ms (`riderView.glow`, the ink hull's colour and width). A low hum rises 90 to 140 Hz
  under the carve hiss. A twin spray off both edges while the pull is over 0.2 (`FX.COIL_SPRAY`). The camera sinks
  0.12 m and narrows 1.5 deg at full charge and opens 2 deg as a pop leaves the snow (`CAMERA.COIL_*`, `POP_FOV`).
- **The jump** (owner decisions 4 and 5 at their defaults): a pop in a gold zone or on a kicker's run goes up to
  `SET.CHARGE_GAIN_KICKER` 8% higher with the charge, applied after the kicker's size cap (first Sister: vy 13.09 to
  14.05, air 3.06 to 3.18 s). Off a kicker `SET.CHARGE_GAIN` 0.5 to 0.9. **The top tier needs the charge**
  (`SET.TIER_CHARGE_TOP`): without the duck a take-off from the snow reaches SET at most; with it WOUND. Note: the
  plan's rule (a point each for PERFECT and loaded) can only raise tiers, so it could not give its own stated result
  (a tapped PERFECT POP SET, duck + tap WOUND); the cap does, and leaves every lower tier as it was. A wall's lip pop
  keeps its point. On a wall a duck's release pops after `SET.RELEASE_DUCK` 0.15 s of duck (the old charge start), so a
  slide down is still no pop there.
- Not done: the board's nose and tail bending (the board is rigid in the mesh: plan section 9), the tier word's
  "LOADED ·" prefix, the tail flick at the lip.

### Tests

- `tests/response.test.mjs`: A1's 12 rows leave `todo` and pass (flinch 17 ms, duck 1 cm 17 ms and 5 cm 83 ms,
  the coil 22.4 cm, kicker taps 33 ms, side flick 17 ms, landing tap); the grab tap row passes on the legs set. Open:
  `air-grab-tap-late` (A2/A3).
- `tests/touchResponse.test.mjs` (new): the coil's budgets against the first movement, the pop-armed snap (2 cm more
  inside 20 ms of the lift, 8 cm or more held to the lip), the shoulder wind inside 20 ms of the flick being read, the
  push, and the first Sister's charged pop (x1.07, +0.12 s, SET against WOUND).
- Updated: `takeoff.test.mjs` (the duck on a kicker is a little higher; carve-set and flat-base flips add the duck for
  WOUND, and are SET without it), `set.test.mjs` (WOUND needs `loaded`), `riderAnim.test.mjs` (the clip count, the
  duck test drives the pull).

## Active reload, stage R2: the bar's rules (plan 1.5 to 1.7)

- `LANDING.ARM_K` 2 to 3 (GOOD is the pale block, owner decision 10); `AIRFLOW.MAX_GRABS` 2 to 1 (decision 8);
  `AIRFLOW.TOP_MIN` 0.30 to 0.40 (the first Sister gets its lime block back).
- PERFECT GRAB (PEAKED) is the bar's lime block: `rider.peakOf()` now also gives `block` (the layout's GRAB block,
  null on airs without one) and `cut`. A grab tap is judged at its finger's down (the lift is ~60 ms later).
  PERFECT GRAB adds `BAR.PERFECT_GRAB_METER` 0.05 to the boost meter. The sim lays the bar out as landscape; on
  airs over about 4 s portrait's bar starts later, so its drawn lime block can start a little after the sim's.
- The cut-off (`T - BAR.GRAB_LAST`): a grab tap after it with no grab on is `grab-jam` (no grab; the landing tap
  stays); a finger down after it with a grab on, or on an air with no lime block, is `land-jam` EARLY: spent, the
  landing grades as with no touch, no late STOMP. A tap after the STOMP window up to `BAR.LATE_JAM` 0.15 s after the
  touchdown (`LANDING.GUARD`, where taps do not pop already) is `land-jam` LATE. The plan's late window ran to 0.30
  s; past 0.15 s a tap pops, so it is not a jam. No jam changes a grade, the speed or the score.
- The difficulty factor d (`tricks.difficulty()`, `BAR.DIFF`): the gold block and the STOMP judgement use
  `Wd = max(W_FLOOR, W x d)`; ARM stays 3 W. `landWindow(T, vy, d)` and `landView()` give `d`, `Wd`, `jam`.
- With ARM 3 W and a fast fall's W the pale block often starts only a few hundredths after the grab cut-off (BFS1:
  0.03 s), so the grab-jam span is small in practice; the layout's GAP keeps the lime block 0.15 s clear of it.
- The jam's look: a grab jam greys the lime block and says LATE; a landing jam greys the bar with EARLY or LATE;
  the `jam` sound (new), two 8 ms buzzes; the arms make the check gesture (`riderAnim`, the `trick-check` path), not
  the plan's sketchy-landing wobble (A3 can refine it). PERFECT GRAB: `perfectgrab` (the chain voice an octave up),
  10 ms.
- The autopilot's tap grab is in the middle of the lime block. Not in R2: AUTO_LEVEL 0.22 (A3), the instant tweak
  (A3).
- Medals (`node tools/medals.mjs`): main showcase 3,210,311 (1.57 x GOLD) to 3,083,978 (1.51 x); yard 1.46 to 1.43;
  courts 1.68 to 1.57. Inside the standing rule (1.2 to 1.6 on main), so the thresholds stay.
- Tests: `tests/landing.test.mjs` (grab jam then STOMP, early jam keeps the grade and speed, late jam, PERFECT GRAB
  meter, d), `tests/airflow.test.mjs` (one grab an air, TOP_MIN), `tests/timingBar.test.mjs` (ticks follow Wd, jams).
  Touch rows `bar-grab-perfect`, `bar-grab-late-jam`, `bar-land-early-jam`, `bar-two-taps-only` pass; `bar-shows`
  now also needs the lime block.

## Active reload, stage A3 (part): grab reach, the air's rate limit (FABLE-ACTIVE-RELOAD-AND-ANIMATION-PLAN 3.4, 3.5)

- **The air's rate limit** (`limitPose` in riderAnim.js). In the air every bone the IK does not solve (hips,
  torso, chest, head, arms, elbows, hands, board) follows the blended pose through a critically damped follower
  whose turn speed and acceleration are capped per bone (`FILTER_V`, `FILTER_A`); the root's and the board's
  translations get the same (`FILTER_TV`, `FILTER_TA`). It is sub-stepped at 240 Hz with the target moving
  through the frame, so 30 and 120 fps lag alike. It blends in at once at the take-off and out over 0.6 s after
  the landing, so the absorb's start is eased too. The set, coil and flinch layer (A1) runs after it, so a touch
  still shows within 50 ms.
- **The grab reach.** Each hand moves along its arc at no more than `GRAB_V` (2 m/s) and `GRAB_A` (20 m/s²),
  so a long reach takes longer than a short one; it starts on the event clock (when the sim's blend began,
  or when a grab change's hold and gap were met, within the frame) and a let-go starts when the air left crossed
  `GRAB_LET_GO` between two frames. The double easing in `reachHand` is gone (it doubled the hand's peak speed).
- **The grab's body shape** follows the reach on its own clock (`GRAB_BODY_T`), so the hand's rest point no longer
  runs away from it as the reach fades.
- **Let-go** at 0.3 s of air left (was 0.7), so a grab is shown nearly as long as it scores.

| Metric (judged airs) | Before A3 | Now | Pass |
|---|---|---|---|
| J3 bone turn per frame | 16 to 21° | 9.9 to 12.8° | ≤ 12 |
| J4 landmark move per frame | 6 to 11 cm | 4.9 to 8.3 cm | ≤ 6 |
| J5 second difference, body | 5.9 to 6.8 | 1.5 to 6.8 (cork only fails) | ≤ 3 |
| J6 second difference, figure | 6.2 to 8.5 | 3.5 to 6.5 (cork only fails) | ≤ 5 |
| J7 landing | pass | pass (7.9; 10.5) | ≤ 8; ≤ 12 |
| J11 30 vs 120 fps | 1.03 / 17.4 cm | 1.07 / 9.3 cm | ≤ 0.5 / 3 |
| J15 grab scored but not shown | 0.43 to 0.75 s | 0.34 to 0.47 s | ≤ 0.3 |
| J16 board nose per frame | 16 to 23.5 cm | 6.1 cm | ≤ 8 (now required) |

### Not done

J3 to J6, J11 and J15 stay open (tests/riderJank.test.mjs OPEN, with the numbers above). What is left is a
trade: a faster reach shows the grab sooner (J15) and moves the hand further a frame (J4). The hand's rest point
in the air clips is up to 1 m from the grip, so the remaining reach is long; grab clips whose hands start nearer
the board, and A2's grab timing (the sim's grab ending with the shown one), are the next levers. Grab changes are
still decided per drawn frame, which is most of J11's remaining max.
## Active reload, stage A4: the pipe's bar and the rings deleted (plan 1.7, 1.8)

- Deleted: `src/render/landRing.js` and `tests/landRing.test.mjs` (the ground ring and its STOMP shock ring), the
  ring around the rider (`hud.landRing`, `hud.landFlash`, `.landring`), the grab ring (`hud.grabRing`, `.grabring`,
  the burst), `LANDING.RING_*` and `RING_STYLE` (so `?ring=ground` is gone), `AIRFLOW.RING_MIN_T`, `RING_FROM`,
  `RING_WORDS` and `shell.ringAir()`. `landView()` no longer gives `lead`. The corner words are `hud.grabCorners()`,
  shown with the bar's lime block. The owner's ring-against-bar comparison is the R1 build (PR 98).
- The pipe: a wall air of 0.8 s or more gets the bar (it did from R1, through `landView`); a push-off and a wall hop
  get none (`r.takeoffKind`, `landView().kind`). The lip marker keeps its bar on the lip (gold, cyan on an exit line,
  a white flash on the pop, thicker with the charge); its ring is gone (`state.close` replaces `state.scale`).
- The PERFECT POP ring (`fx:ring`, owner decision 2) is a gold streak across the lip (`fx:lipflash`, 3.6 m wide,
  0.3 s, across the rider's heading); the gold burst stays. `FEEL.RING_TIME` and `RING_SIZE` are no longer read.
- Text: the LAND beat "tap when the line hits gold" (its picture is the bar); page 1 "TAP WHEN THE LINE HITS GOLD"
  (early or late: a jam, just no bonus), "SLIDE DOWN TO LOAD, FLICK UP TO POP", PERFECT GRAB "with the line in the
  lime"; the pipe row "on the gold lip: PERFECT"; hints `ring` "TAP WHEN THE LINE HITS GOLD", `pipe` "SWIPE UP AT
  THE GOLD LIP".
- Touch rows: `air-grab-ring-shown` (covered by `bar-shows`) and `air-grab-ring-short-air` (now `bar-short-air-tap`)
  are replaced; new `pipe-bar` and `pipe-push-off-no-bar`; `bar-shows` checks that no ring element exists.

## Active reload, stage A2: the calm trick lifecycle (FABLE-ACTIVE-RELOAD-AND-ANIMATION-PLAN 3.3; decisions 6, 7, 9)

Behind `TRICK.FILL` (on); off, the director is the one before (the old-director tests run with it off, through
`tests/fill.mjs`).

- **Tricks fill the air.** A flick trick is sized to end where the descent starts (`TRICK.DESCENT` 0.55 s before
  touchdown, 0.45 s on airs under 1.2 s) at about 360 deg/s: the half turns that fit at `FILL_RATE`, rounded down,
  never under 240 deg/s or over the tier's cap. On the 2.27 s air a flick at 0.2 s is a 540 at about 355 deg/s
  (was a 360 at 529, then a float). Short airs are ruled by must-finish as before. Flips are sized to the air, 0.6
  to 1.4 s.
- **Going bigger.** A second flick the same way adds a half turn (a flip) to the same end, so the pace rises a
  little. Another flick waits, and the first re-sizes to end at half of what is left. A held finger still goes
  bigger (every half turn that fits by the end at the tier's hold pace, the turn speeding up over `HOLD_RAMP`). A
  latched grab no longer does (decision 7).
- **The descent.** In it no new trick or shifty starts (the grab cut-off is R2's). A flick there gets a soft tick
  (`trick-refused`, `sfx 'refuse'`) and the bar's marker blinks once. So does a flick over the chain's limit, a
  third tap, a flick the same way that no longer fits, and a run-in flick up to 0.5 s too early for the buffer.
- **The shifty** is only the opposite flick with nothing turning, never squeezed under 0.3 s (decision 9); a tap in
  the air no longer makes one. **The flourish** is off the board: the arms make the check gesture.
- **The run-in.** `JIB.PREWIND` 0.30 to 0.50 s. The flat base is spoiled only by a lean past `FLAT_PEAK` held for
  `FLAT_STROKE` (0.2 s) or more, so a buffered flick's swipe keeps it.
- **Medals** (`node tools/medals.mjs`): main showcase 1.51 to 1.30 x GOLD, yard 1.43 to 1.28, courts 1.57 to 1.46;
  "one trick an air" is GOLD / SILVER / SILVER, "pops and stomps" BRONZE everywhere. Inside the standing rule, so
  the thresholds stay.

### Tests

- New `tests/lifecycle.test.mjs`: on 2.27 s a flick at 0.2 s gives a 540 ending at T - 0.55 (within 0.05 s) at 330
  to 400 deg/s; on 1.06 s a 180 or 360; a flick at T - 0.4 starts nothing and is refused; a latch does not extend,
  a second flick the same way adds a half turn to the same end; a third tap is refused; a side flick 0.45 s before
  the lip starts at the take-off with the flat base kept.
- Moved to the old director (`TRICK.FILL` off), as they test it: the chain's share and buffering, the tap's
  shifty and flourish, the latch going bigger, COMMIT off equals the old director, the quarter-aware 180.
- Updated: the pre-wind window (0.5 s), the approach reading (a 0.05 s twitch keeps the flat base), the held
  carve-set spin (900 or more: it ends at the descent), the random soak (a refusal is an answer), the air-flick
  response row (the head and shoulders lead at once, the plan's 2.6), steer-is-not-butter (a later swipe arms no
  buffer).

## Active reload, stage A3 (rest): the grab shown as long as it scores (FABLE-ACTIVE-RELOAD-AND-ANIMATION-PLAN 3.4 to 3.6)

- **The grab shows while it scores (J15).** The hand lets go at `GRAB_LET_GO` 0.22 s before touchdown, and the sim's auto level moved with it (`TRICK.AUTO_LEVEL` 0.15 → 0.22), so the grab you see is the grab that counts.
- **The body shape unwinds on its own clock.** It starts `GRAB_BODY_LEAD` 0.35 s before the let-go over `GRAB_BODY_T_OUT` 0.5 s, and the tweak lets go in `TWEAK_OUT` 0.1 s, so the landing is square (J7 on the cork 1440).
- **A late grab reaches faster.** Each hand's reach-in speed is set by the time left (`GRAB_V_IN` 1.5 to `GRAB_V_IN_MAX` 3 m/s, keeping `GRAB_SHOW` 0.3 s of a held grab); a grab change waits `GRAB_SWITCH_GAP` 0.5 s and passes through `GRAB_VIA` 0.1 (J3, J4). The `air-grab-tap-late` response row now passes.
- **Take-off blends.** `GRAB_ARM_BLEND` 1, `FILTER_BLEND` 0.05 in and 0.6 out (J5, J6).
- **Marks.** J3 to J7, J15 and J16 pass and are held. J11 (the same motion at 30 and 120 fps) stays open at 0.84 / 6.2 cm (was 1.03 / 17.4): what is left is the take-off hand-over and a steady head offset.
- **Touch rows.** The five three-flicks rows and `chain-then-grab` now expect A2's lifecycle: left starts the spin, up queues a flip, right checks the spin (or, once the flip has started, is a flourish or a refusal tick). Each row prints what the game answered to every flick. 6 of 6 pass on the build.
- Medals: main showcase 1.39 × GOLD, yard 1.23, courts 1.45.

## Timing circles: two small circles by the rider instead of the bar (coin's phone feedback)

> "the issue with the gears of war reload is it means you stare at the bar and can't see anything while playing"

Presentation only: the rules, windows, scores and jams of active-reload R2 are unchanged and `src/sim/timingBar.js`
stays the truth. `src/ui/timingCircles.js` draws the same windows as circles (`CIRCLES` in `src/config.js`).

- **PEAK circle.** A border ring (34 px radius at 390 px tall, scaled 28 to 52) just above and ahead of the rider,
  eased with the head, kept in view and never in the top centre (it slides out beside the rider there). An inner disc
  grows from 8 px and fills the ring at the middle of the lime block; the lime band across the ring is the block
  itself, so it is wide on short airs and narrow on long ones. Only on airs with a lime block (1.2 s or more). Gold
  flash on PERFECT GRAB, white on a plain grab, a grey puff on a grab jam (unless the LAND circle is already up).
- **LAND circle.** A ring on the snow at the predicted landing point (the old L2 ground ring's placement, tilt and
  terrain check, `src/render/landCircle.js`), 1.6 m (1.1 m portrait, 0.6 x on a rail). The inner disc reaches the
  border at the touchdown; the gold band is the STOMP window, the pale band inside it GOOD. Last 0.6 s of airs of
  0.8 s or more, and never before the PEAK circle has gone (0.05 s gap). When the snow ring cannot be seen it is
  drawn on the HUD by the rider instead. STOMPED fills it gold and it opens out, GOOD flashes white, a jam greys it.
- **Reading of "just short or past is GOOD".** R2's rules have GOOD only before the gold band (a tap after the late
  window is a late jam). Kept as is, since the rules were not to change.
- **Unchanged.** Ticks, board rim glow, sounds and haptics; the pipe gets the same circles (wall airs; none on a
  push-off or a wall hop); the grab corner words show only while the PEAK circle is up.
- **`?bar=1`** (or `?bar=land`) brings the bar back for a comparison.
- Guide and hint text: "TAP WHEN THE CIRCLE FILLS THE RING"; the guide's LAND drawing is the circle.
- Tests: `tests/timingCircles.test.mjs` (8). Touch rows `peak-circle-shows`, `peak-circle-perfect`,
  `peak-circle-none-short`, `land-circle-shows`, `land-circle-stomp`; `pipe-bar` and `pipe-push-off-no-bar` now check
  the circles. Stills `peak-circle-medium`, `peak-circle-big`, `land-circle-medium`.

## Ride lean and flow (FABLE-RIDE-LEAN-AND-FLOW-PLAN, stages P0 to P6)

> "When you carve, the rider leans extremely far left and right ... make sure it flows with the other moves too so
> it's flowy and not janky"

Render only: the simulation, its `r.lean` (still 32 deg at full steer: the tracks, the spray and the sound) and the
scores are unchanged. The plan's seven owner decisions took their defaults.

- **One carve signal** (`src/render/carveLean.js`, `CARVE` in `src/config.js`). The whole figure rolls by
  `steer x K(speed) x M(mode)`, capped at `ROLL_MAX` 27 deg (hard clamp 30), 55% of it at walking pace, on
  critically damped springs in fixed 1/240 s sub-steps (the same roll at 30 and 120 fps). The mode changes the
  target, never the value: air 0.35, tricks and grabs 0, a 50-50 0.3, styled rails 0, the tow 0.4, a press 0.3.
  The roll sits outside the trick pivot (holder > lean > pivot > body), so switch leans into the turn too. Before:
  38.4 deg of whole-figure roll plus `ANIM.LEAN_BODY` and the carve keys, 74 deg of spine on screen toeside.
- **Posture (P2).** The torso counter-leans by `ANGULATE` 0.45 of the roll and the head levels; the hips slide in,
  the knees load with the edge and rise through an edge change, the head looks into the turn on a faster spring,
  the arms trail the roll's rate. The carve keys (`carveToe`, `carveHeel`) were rebuilt.
- **Hand-overs (P3).** Touchdowns bring the roll back over 0.4 s; the ride-out carve rolls the board; a slash leans
  6 deg further and plays `board_hockey_stop` softly; the lip and quarter ollies fade in over 0.1 s.
- **Rails (P4).** A mirrored stance's legs blend between the bindings over 0.22 s (the hop on a swap is gone); the
  rail entry no longer turns the board back; stance changes on the rail blend over 0.25 s; the exit eases the pose
  limits back over 0.4 s.
- **Pipe walls (P5, `CARVE.WALL_BANK`, on).** The figure banks with the face: 0.85 x the wall's angle, capped at
  70 deg, on 0.18 s, the steer's roll on top scaled down by up to half; half held through a wall air (up to 1.2 s);
  none on a lip stall, so the handplant's `PLANT_ROLL` is unchanged.
- **Removed (P6).** `FEEL.EDGE_ROLL`, the view's `LEAN_ROLL` and `ANIM.LEAN_BODY`.
- **Marks** (`tests/jank.mjs` ground windows, `node tools/rider-jank.mjs --ride`). J17 carve roll 27.0 deg (was
  38.4); J18 roll a frame 4.3 deg; J19 no snap 2.6 deg (was 19.2); J20 hand-overs 8.6 cm and J20b 7.6 cm (were 24
  to 46); J21 weave 9.4 cm; J22 switch hips +40 cm inside (was -38); J23 30 against 120 fps 0.41 / 2.2 cm; J24 rails
  7.7 and 7.5 cm (were 30.7 and 29.4); J24s slash 7.6 cm (was 26.2); J25 board to the pipe wall 11.1 deg (was 85).
- **Known gap.** Right after a push-off lands back on a pipe wall, the board meets it at up to 45 deg for a few
  frames while the bank returns from half to full (J25 gates `pipeCarve` only).
- **Test readings.** The 60 s feet-on-bindings test and J14 skip the frames of a stance swap (the legs move between
  the bindings on purpose); `landAnim`'s low-ride time is the longest stretch, as its comment says.

## Flow layer (FABLE-FLOW-LAYER-PORT-PLAN, stages F0 to F5)

Render only: the simulation, the scores, the timing windows, the controls, the sounds and the haptics are unchanged.
`?flowlayer=0` gives back the old body (J34 holds the old numbers to the stored baseline); `FLOWLAYER.STAGE` (now 5)
switches the stages off one by one. The ten owner decisions took the plan's defaults.

- **The module** (`src/render/flowLayer.js`, `FLOWLAYER` in `config.js`). Three second-order springs (stretch, spine
  pitch, arms) driven by phase targets: the layer owns the hips' height and the spine's pitch while on the snow or in a
  plain air, by an ownership weight; the clips keep the rest. It owns nothing on rails, wall rides, the tow, presses,
  lip stalls, knockbacks, staggers and flick tricks, and a grab owns `1 - bodyW`. No allocation in the step.
- **Landing (F2).** Load in the air's last 0.5 s, absorb by grade, hold, recover; the impact speed into the slope sets
  the HARD grade's depth; the landing sink and `land.low` come from the layer.
- **Crouch and pop (F3).** The finger's pull goes straight to the layer; the charge holds with no decay; the hips peak
  0.10 s after take-off with no dip; the coil and duck drops yield. Counter-lean 0.62 while the layer owns the height.
- **Carve (F4).** Low through light steering, taller at full lean, tall when straight; the gate reads the finger's
  steer only (the idle arcs keep their own small crouch).
- **Air and arms (F5).** The air stretch on plain airs (0.90), the speed-tuck trim, and the arms channel (lifted on the
  pop and in the air, relaxed on landing) are on; a shot clip or a grab takes the arms back.
- **Unchanged on purpose.** The landing squash, the camera sink and plume (decision 9: reviewed on the phone).
- **Marks** (`node tools/rider-jank.mjs`, `--flow`). J26 to J33 are the layer's rows (J27 to J30, J33 from F2, J31
  from F3, J32 from F1, J34 from F0). J4 5.9, J17b 0.38 and 65 / 36 head, J33 mean 0.12 and max 1.70 cm (limit 2.0).
  J11 stays open (0.85 / 6.3 cm, was 1.03 / 17.4 before the layer).
- **Known gaps.** J33's max is over the plan's 1.5 (the duck's pop at 30 against 120 fps); J4 is thin (5.9 of 6.0);
  nothing was looked at on a phone in landscape.

### Flow layer gain (coin's phone check: "not a huge difference")

`FLOWLAYER.GAIN` 1.25 (one knob, 1 is the study's numbers) scales the depth of the landing's absorb and the load before
it, the crouch, the carve and the arms' lift; the pop and the plain air are not scaled. The depth saturates at
`GAIN_MAX` 0.5 under neutral (a `tanh`, so the grades keep their order) and is floored at `GAIN_FLOOR`; `STRETCH_MIN`
is 0.50 (was 0.56) so the spring's bottom is not what the landings stop on. SKETCHY's depth is 0.09 (was 0.07) so it sags.
1.5 was tried: J28 (second difference 1.67 against 1.5) and J29 (the grades flattened onto the floor) failed. Marks: J4 5.8,
J28 1.41, J29 SKETCHY 2.5 cm deeper than CLEAN, J33 max 1.88 (limit 2.0), J27 0.399. `HOP_MIN` 0.28 (was 0.35) keeps a
short hop under the long landing by 0.2 s.

## Trick layer T3: the landing (stage 3)

The last 0.5 s of a long air reaches for the snow (legs to 0.97, hands up about 19 cm), the absorb is graded on four channels (bottom, speed, spine, squash), a STOMP rebounds, a landed rotation settles, `board_land_hard` is HARD's alone. Limits changed: J28 second difference 1.5 to 2.0, J33 max 2.0 to 2.5, J29 order is HARD < STOMPED < SKETCHY < GOOD < CLEAN (HARD asked 0.50, the plan's 0.56 sat above the big-air STOMP), J30 reads the load as the reach, J40's tail reads stillness.

## Visibility pass (coin saw no difference)

Defaults raised: flow gain 1.25 to 1.5, trick gain 1.0 to 1.4 (caps 1.6 to 3.0), POP_STRETCH 1.14 to 1.22, the figure's squash and stretch from the flow layer's stretch (`FLOWLAYER.FIGURE_SQ` 0.14, scaled about the feet, as the landing squash), portrait camera RIDE 3.1 to 2.85 m, AIR 3.6 to 3.3 m, HFOV_MIN 60 to 56 (rider about 1.2x bigger, J13 17.8 to 21 %). `?look=big` sets the strongest in one go (gains 2.4, FIGURE_SQ 0.3, pop 1.4, landing squash 0.3, camera 2.5 / 3.0 m, HFOV_MIN 50); `?flowgain=` and `?trickgain=` still win. `node tools/rider-beats.mjs [--look big]` measures each beat in px on a 390 x 844 phone. Limits moved (not the layers): J20b 8 to 9, J21 second difference 3 to 5, carve posture 8 to 9.5 cm, and both stored baselines (J13 rider size; the flow baseline for the new gain).

## Trick layer T4: the rotation (stage 4)

The layer's air targets own the body through a trick (flow ownership no longer yields to the old trick body): the tuck curve by kind, the open before the end with the arms out, the arm trail and the stop check. J42 to J45 hard (spin tuck 7.4 cm, flip 13.5, open 11.2 / 15.6, not a statue 9.2 / 18.8, drawn hips 0.6 cm from the asked). J4 and J6 hold (cork1440 J6 4.8 against 5).

## Move variants, slice 2 (9 Dec 2026)

- 9 Dec 2026: owner decision 8 (active reload R2) is reversed: `AIRFLOW.MAX_GRABS` 1 to 2 (move variants slice 2: a regrab, two different grabs an air).
